import { normalizeCloudConfig, saveRawCloudConfig } from "../config.js";
import { CloudRelayServer } from "../server/CloudRelayServer.js";
import { MessageCenter, ChannelType, RouteTargetType } from "../../message/index.js";
import { registerJdCommands } from "../../business/jd-dajian/jd-commands.js";
import { prepareMessageForQianxun, serializeMsgValueForJson } from "../../utils/qianxun-text.js";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function trimText(value, length = 96) {
  const text = String(value ?? "").replace(/\s+/g, " ").trim();
  if (text.length <= length) {
    return text;
  }

  return `${text.slice(0, length - 3)}...`;
}

function summarizeRelayEvent(eventType, payload) {
  if (eventType === "wechat.group_message") {
    return `${payload.senderName || payload.senderWxid || "member"} -> ${
      payload.groupName || payload.groupWxid || "group"
    }: ${trimText(payload.content, 80)}`;
  }

  if (eventType === "wechat.direct_message") {
    return `${payload.senderName || payload.senderWxid || "member"}: ${trimText(payload.content, 80)}`;
  }

  if (eventType === "wechat.login_success") {
    return `${payload.nickname || payload.accountWxid || "wechat_account"} login success`;
  }

  if (eventType === "wechat.group_member_changed") {
    return `${payload.memberName || payload.memberWxid || "member"} updated group membership`;
  }

  return eventType;
}

function sortRecent(items, limit = 40) {
  return items.slice(0, limit);
}

function normalizeWechatAccount(account) {
  const accountWxid = String(account?.accountWxid || account?.wxid || "").trim();
  if (!accountWxid) {
    return null;
  }

  return {
    accountWxid,
    nickname: String(account?.nickname || "").trim(),
    wechatNumber: String(account?.wechatNumber || "").trim(),
    avatarUrl: String(account?.avatarUrl || "").trim(),
    phone: String(account?.phone || "").trim()
  };
}

function mergeWechatAccounts(currentAccounts = [], incomingAccounts = [], currentAccountWxid = "") {
  const registry = new Map();

  for (const rawAccount of currentAccounts) {
    const account = normalizeWechatAccount(rawAccount);
    if (!account) {
      continue;
    }

    registry.set(account.accountWxid, account);
  }

  for (const rawAccount of incomingAccounts) {
    const account = normalizeWechatAccount(rawAccount);
    if (!account) {
      continue;
    }

    const existing = registry.get(account.accountWxid) || {
      accountWxid: account.accountWxid,
      nickname: "",
      wechatNumber: "",
      avatarUrl: "",
      phone: ""
    };

    registry.set(account.accountWxid, {
      ...existing,
      nickname: account.nickname || existing.nickname,
      wechatNumber: account.wechatNumber || existing.wechatNumber,
      avatarUrl: account.avatarUrl || existing.avatarUrl,
      phone: account.phone || existing.phone
    });
  }

  return [...registry.values()].sort((left, right) => {
    if (left.accountWxid === currentAccountWxid) {
      return -1;
    }

    if (right.accountWxid === currentAccountWxid) {
      return 1;
    }

    return left.accountWxid.localeCompare(right.accountWxid);
  });
}

function buildLoginAccount(message) {
  const accountWxid = String(message?.payload?.accountWxid || "").trim();
  if (!accountWxid) {
    return null;
  }

  return {
    accountWxid,
    nickname: message?.payload?.nickname || "",
    wechatNumber: message?.payload?.wechatNumber || "",
    avatarUrl: message?.payload?.avatarUrl || "",
    phone: message?.payload?.phone || ""
  };
}

function parseAIUserId(userId) {
  const value = String(userId || "").trim();
  if (!value.includes("::")) {
    return {
      isGroup: false,
      groupWxid: "",
      senderWxid: value
    };
  }

  const [groupWxid = "", senderWxid = ""] = value.split("::");
  return {
    isGroup: true,
    groupWxid,
    senderWxid
  };
}

function buildAIReplyCommandData(userId, content, context = {}, fallbackAccountWxid = "") {
  const parsedUser = parseAIUserId(userId);
  const isGroup = context.isGroup ?? parsedUser.isGroup;
  const targetWxid = String(
    context.targetWxid ||
      (isGroup
        ? context.groupWxid || parsedUser.groupWxid
        : context.senderWxid || parsedUser.senderWxid)
  ).trim();

  if (!targetWxid) {
    return null;
  }

  const msg = String(content || "");
  const out = {
    targetWxid,
    wxid: targetWxid,
    msg,
    accountWxid: String(context.accountWxid || fallbackAccountWxid || "").trim()
  };
  const msgId = String(context.messageId || context.msgId || "").trim();
  if (msgId) out.msgId = msgId;
  // 云端统一做千寻编码，本地 Agent 只做收发，无需再打包即可支持新指令
  out.msgEncoded = serializeMsgValueForJson(prepareMessageForQianxun(msg));
  return out;
}

function hasMentionedMember(payload, targetWxid) {
  const mentionTarget = String(targetWxid || "").trim();
  if (!mentionTarget) {
    return false;
  }

  const mentionedWxids = new Set(
    [
      ...(Array.isArray(payload?.mentionedUsers)
        ? payload.mentionedUsers.map((item) => item?.memberWxid || item?.wxid || "")
        : []),
      ...(Array.isArray(payload?.raw?.data?.atWxidList) ? payload.raw.data.atWxidList : [])
    ]
      .map((value) => String(value || "").trim())
      .filter(Boolean)
  );

  return mentionedWxids.has(mentionTarget);
}

export class CloudPlatformController {
  constructor(configBundle, logger) {
    this.configBundle = configBundle;
    this.logger = logger.child({ component: "cloud-platform-controller" });
    this.runtime = null;
    this.messageCenter = null;
    this.aiEnabled = false;
    this.aiInitialized = false;

    this.state = {
      status: "stopped",
      startedAt: "",
      stoppedAt: "",
      counters: {
        bridgesConnected: 0,
        eventsReceived: 0,
        commandsIssued: 0,
        commandResults: 0,
        commandFailures: 0
      },
      recentEvents: [],
      recentErrors: [],
      recentCommandResults: []
    };
    this.bridges = new Map();
    this.pendingCommands = new Map();
  }

  get config() {
    return this.configBundle.config;
  }

  get rawConfig() {
    return this.configBundle.rawConfig;
  }

  getGroupStrategy(groupWxid) {
    const key = String(groupWxid || "").trim();
    if (!key) {
      return null;
    }

    return this.config.groupManagement?.groupStrategies?.[key] || null;
  }

  isGroupCallbackEnabled(groupWxid) {
    const strategy = this.getGroupStrategy(groupWxid);
    if (!strategy) {
      return false;
    }

    if (typeof strategy.callbackEnabled === "boolean") {
      return strategy.callbackEnabled;
    }

    return Boolean(String(strategy.callbackMode || "").trim());
  }

  isGroupPushEnabled(groupWxid) {
    const strategy = this.getGroupStrategy(groupWxid);
    if (!strategy) {
      return false;
    }

    if (typeof strategy.pushEnabled === "boolean") {
      return strategy.pushEnabled;
    }

    return false;
  }

  shouldProcessGroupCallback(payload, bridgeState) {
    const groupWxid = String(payload?.groupWxid || payload?.wxid || "").trim();
    if (!groupWxid || !this.isGroupCallbackEnabled(groupWxid)) {
      return false;
    }

    const strategy = this.getGroupStrategy(groupWxid) || {};
    const callbackMode = String(strategy.callbackMode || "at_bot").trim() || "at_bot";
    if (callbackMode !== "at_bot") {
      return true;
    }

    const accountWxid = String(payload?.accountWxid || bridgeState?.currentAccountWxid || "").trim();
    if (!accountWxid) {
      return false;
    }

    return hasMentionedMember(payload, accountWxid);
  }

  async startRuntime() {
    if (this.runtime) {
      return;
    }

    this.state.status = "starting";

    // Initialize AI services before accepting relay traffic.
    await this.initializeMessageCenter();

    const relayServer = new CloudRelayServer(this.config.relay, this.logger);
    relayServer.setEventHandler((type, payload) => {
      this.handleRelayEvent(type, payload);
    });

    await relayServer.start();

    this.runtime = {
      relayServer
    };

    this.state.status = "running";
    this.state.startedAt = new Date().toISOString();
    this.state.stoppedAt = "";
  }

  /**
   * Initialize MessageCenter and AI services when configuration enables them. */
  async initializeMessageCenter() {
    this.resetMessageCenter();

    const aiConfig = this.config.ai;
    if (!aiConfig || !aiConfig.apiKey || aiConfig.apiKey === "replace-with-deepseek-key") {
      this.logger.info("AI not configured, skipping MessageCenter initialization");
      return;
    }
    const aiModule = this.config.modules?.find((m) => m.id === "deepseek-dialog");
    if (!aiModule || !aiModule.enabled) {
      this.logger.info("AI module (deepseek-dialog) not enabled in config");
      return;
    }

    // Resolve a stable project root for AI session storage.
    const projectRoot = path.resolve(__dirname, "../../..");
    this.messageCenter = new MessageCenter({
      logger: this.logger,
      pushConfig: {
        defaultAccountWxid: ""
      },
      aiEnabled: true
    });
    await this.messageCenter.initializeAI({
      provider: aiConfig.provider || "deepseek",
      baseUrl: aiConfig.baseUrl || "https://api.deepseek.com",
      apiKey: aiConfig.apiKey,
      model: aiConfig.model || "deepseek-chat",
      systemPrompt: aiConfig.systemPrompt || "You are the Tianji AI intent assistant. Convert natural-language requests into structured commands.",
      storagePath: path.join(projectRoot, "./data/ai-sessions"),
      timeoutMs: 5 * 60 * 1000
    });
    this.messageCenter.setCommandExecutor(async (command, data, context) => {
      return this.executeAIBridgeCommand(command, data, context);
    });
    this.messageCenter.setReplyHandler(async (userId, content, channel, context) => {
      await this.sendAIReplyToUser(userId, content, channel, context);
    });

    // Register JD 大件 business commands when cookie is configured.
    if (this.config.jd?.enabled && this.config.jd?.cookie) {
      try {
        registerJdCommands(this.messageCenter, this.config);
        this.logger.info("JD 大件 commands registered", { siteNo: this.config.jd.siteNo });
      } catch (error) {
        this.logger.warn("Failed to register JD commands", { error: error.message });
      }
    }

    this.aiEnabled = true;
    this.aiInitialized = true;
    this.logger.info("MessageCenter and AI initialized successfully", {
      provider: aiConfig.provider,
      model: aiConfig.model
    });
  }

  resetMessageCenter() {
    this.messageCenter = null;
    this.aiEnabled = false;
    this.aiInitialized = false;
  }

  shouldReloadMessageCenter(previousConfig, nextConfig) {
    return (
      JSON.stringify(previousConfig.ai) !== JSON.stringify(nextConfig.ai) ||
      JSON.stringify(previousConfig.modules) !== JSON.stringify(nextConfig.modules) ||
      JSON.stringify(previousConfig.jd) !== JSON.stringify(nextConfig.jd)
    );
  }

  async reloadMessageCenter() {
    this.resetMessageCenter();
    await this.initializeMessageCenter();
  }

  /**
   * Execute an AI-generated bridge command against a specific local agent. */
  async executeAIBridgeCommand(command, data, context) {
    const { bridgeId, accountWxid } = context;
    const groupWxid = String(
      context?.groupWxid ||
        (String(data?.targetWxid || "").trim().endsWith("@chatroom") ? data.targetWxid : "")
    ).trim();

    if (!bridgeId) {
      return {
        success: false,
        error: "No bridge specified"
      };
    }

    if (command === "wechat.send_text" && groupWxid && !this.isGroupPushEnabled(groupWxid)) {
      return {
        success: false,
        error: "Group push disabled"
      };
    }

    try {
      const result = this.issueCommand(bridgeId, command, {
        ...data,
        accountWxid
      });
      return {
        success: true,
        commandId: result.commandId
      };
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Send an AI reply using direct bridge context or bridge discovery. */
  async sendAIReplyToUser(userId, content, channel, context = {}) {
    let targetBridgeId = null;
    let targetAccountWxid = "";
    const parsedUser = parseAIUserId(userId);
    const isGroup = context.isGroup ?? parsedUser.isGroup;
    const groupWxid = context.groupWxid || parsedUser.groupWxid;

    if (isGroup && !this.isGroupPushEnabled(groupWxid)) {
      this.logger.info("Skipped AI group reply because push is disabled", {
        userId,
        groupWxid
      });
      return;
    }

    if (context.bridgeId) {
      const commandData = buildAIReplyCommandData(userId, content, context, context.accountWxid);
      if (!commandData) {
        this.logger.warn("Unable to resolve AI reply target", { userId, channel });
        return;
      }

      this.issueCommand(context.bridgeId, "wechat.send_text", commandData);
      this.logger.info("AI reply sent", { userId, bridgeId: context.bridgeId });
      return;
    }

    for (const [bridgeId, bridgeState] of this.bridges) {
      if (!bridgeState.connected) {
        continue;
      }

      if (isGroup) {
        const group = bridgeState.groupDirectory?.groups?.find((item) => item.groupWxid === groupWxid);
        if (!group) {
          continue;
        }

        targetBridgeId = bridgeId;
        targetAccountWxid = bridgeState.currentAccountWxid;
        break;
      }

      targetBridgeId = bridgeId;
      targetAccountWxid = bridgeState.currentAccountWxid;
      break;
    }

    if (!targetBridgeId) {
      this.logger.warn("No bridge found for AI reply", { userId, channel });
      return;
    }

    try {
      const commandData = buildAIReplyCommandData(userId, content, { ...context, isGroup }, targetAccountWxid);
      if (!commandData) {
        this.logger.warn("Unable to resolve AI reply target", { userId, channel });
        return;
      }

      this.issueCommand(targetBridgeId, "wechat.send_text", commandData);
      this.logger.info("AI reply sent", { userId, bridgeId: targetBridgeId });
    } catch (error) {
      this.logger.error("Failed to send AI reply", { userId, error: error.message });
    }
  }

  async stopRuntime() {
    if (!this.runtime) {
      this.resetMessageCenter();
      this.state.status = "stopped";
      return;
    }

    this.state.status = "stopping";
    const { relayServer } = this.runtime;
    this.runtime = null;
    await relayServer.stop();
    for (const bridge of this.bridges.values()) {
      bridge.connected = false;
    }
    this.pendingCommands.clear();
    this.state.counters.bridgesConnected = 0;
    this.resetMessageCenter();
    this.state.status = "stopped";
    this.state.stoppedAt = new Date().toISOString();
  }

  async updateSection(section, value) {
    return this.updateSections({
      [section]: value
    });
  }

  async updateSections(sections) {
    const definedSections = Object.fromEntries(
      Object.entries(sections).filter(([, value]) => value !== undefined)
    );
    const previousConfig = this.config;
    const nextRawConfig = {
      ...this.rawConfig,
      ...definedSections
    };
    const nextConfig = normalizeCloudConfig(nextRawConfig);

    await saveRawCloudConfig(this.configBundle.configPath, nextRawConfig);
    this.configBundle = {
      ...this.configBundle,
      rawConfig: nextRawConfig,
      config: nextConfig
    };

    if (this.runtime?.relayServer) {
      this.runtime.relayServer.updateConfig(nextConfig.relay);
    }

    if (this.runtime && this.shouldReloadMessageCenter(previousConfig, nextConfig)) {
      await this.reloadMessageCenter();
    }

    return this.getConfigPayload();
  }

  authenticate(email, password) {
    return email === this.config.auth.adminEmail && password === this.config.auth.adminPassword;
  }

  getLoginHint() {
    return {
      email: this.config.auth.adminEmail
    };
  }

  getConfigPayload() {
    return {
      relay: this.config.relay,
      channels: this.config.channels,
      ai: this.config.ai,
      integrations: this.config.integrations,
      groupManagement: this.config.groupManagement,
      modules: this.config.modules,
      auth: {
        adminEmail: this.config.auth.adminEmail
      }
    };
  }

  getBridgeSnapshots() {
    const registry = new Map(
      this.config.relay.knownBridges.map((item) => [
        item.bridgeId,
        {
          bridgeId: item.bridgeId,
          title: item.title,
          scope: item.scope
        }
      ])
    );

    for (const bridgeId of this.bridges.keys()) {
      if (!registry.has(bridgeId)) {
        registry.set(bridgeId, {
          bridgeId,
          title: "",
          scope: ""
        });
      }
    }

    return [...registry.values()]
      .map((item) => {
        const live = this.bridges.get(item.bridgeId);

        return {
          bridgeId: item.bridgeId,
          title: item.title || item.bridgeId,
          scope: item.scope || "",
          connected: Boolean(live?.connected),
          remoteAddress: live?.remoteAddress || "",
          connectedAt: live?.connectedAt || "",
          lastSeenAt: live?.lastSeenAt || "",
          lastStatus: live?.lastStatus || "",
          lastEventSummary: live?.lastEventSummary || "",
          currentAccountWxid: live?.currentAccountWxid || "",
          wechatAccounts: live?.wechatAccounts || [],
          groupDirectory: live?.groupDirectory || {
            updatedAt: "",
            groups: [],
            aliases: {
              global: {},
              groups: {}
            }
          },
          eventsReceived: live?.eventsReceived || 0,
          commandsIssued: live?.commandsIssued || 0,
          commandResults: live?.commandResults || 0,
          lastError: live?.lastError || ""
        };
      })
      .sort((left, right) => {
        if (left.connected !== right.connected) {
          return left.connected ? -1 : 1;
        }

        return left.bridgeId.localeCompare(right.bridgeId);
      });
  }

  getDashboardSnapshot() {
    const bridges = this.getBridgeSnapshots();
    const connectedCount = bridges.filter((item) => item.connected).length;
    const enabledModuleCount = this.config.modules.filter((item) => item.enabled).length;
    let aiStatus = {
      enabled: false,
      provider: "",
      model: ""
    };
    if (this.messageCenter) {
      const aiInfo = this.messageCenter.getAIStatus();
      aiStatus = {
        enabled: aiInfo.enabled,
        provider: aiInfo.handlerStatus?.provider || "",
        model: aiInfo.handlerStatus?.model || "",
        commandsCount: aiInfo.commandsCount || 0,
        activeSessions: aiInfo.sessionStats?.activeUsers || 0
      };
    }

    return {
      platformId: this.config.platformId,
      status: this.state.status,
      startedAt: this.state.startedAt,
      relay: {
        publicUrl: this.config.relay.publicUrl,
        path: this.config.relay.path,
        port: this.config.relay.port,
        allowUnknownBridges: this.config.relay.allowUnknownBridges
      },
      ai: aiStatus,
      stats: {
        connectedAgents: connectedCount,
        registeredAgents: bridges.length,
        eventsReceived: this.state.counters.eventsReceived,
        commandsIssued: this.state.counters.commandsIssued,
        enabledModules: enabledModuleCount
      }
    };
  }

  getLogsSnapshot() {
    return {
      recentEvents: this.state.recentEvents,
      recentErrors: this.state.recentErrors,
      recentCommandResults: this.state.recentCommandResults
    };
  }

  getBootstrapPayload() {
    return {
      dashboard: this.getDashboardSnapshot(),
      bridges: this.getBridgeSnapshots(),
      config: this.getConfigPayload(),
      logs: this.getLogsSnapshot(),
      user: {
        email: this.config.auth.adminEmail
      }
    };
  }

  issueCommand(bridgeId, command, data = {}) {
    if (!this.runtime?.relayServer) {
      throw new Error("Cloud relay server is not running");
    }

    const commandId = this.runtime.relayServer.sendCommandToBridge(bridgeId, command, data);
    const bridge = this.ensureBridgeState(bridgeId);
    bridge.commandsIssued += 1;
    bridge.lastSeenAt = new Date().toISOString();

    this.state.counters.commandsIssued += 1;
    this.pendingCommands.set(commandId, {
      bridgeId,
      command,
      issuedAt: new Date().toISOString()
    });

    this.state.recentCommandResults.unshift({
      at: new Date().toISOString(),
      bridgeId,
      command,
      commandId,
      status: "issued",
      summary: `Issued ${command} to ${bridgeId}`
    });
    this.state.recentCommandResults = sortRecent(this.state.recentCommandResults);

    return {
      commandId
    };
  }

  ensureBridgeState(bridgeId) {
    if (!this.bridges.has(bridgeId)) {
      this.bridges.set(bridgeId, {
        bridgeId,
        connected: false,
        remoteAddress: "",
        connectedAt: "",
        lastSeenAt: "",
        lastStatus: "",
        lastEventSummary: "",
        currentAccountWxid: "",
        wechatAccounts: [],
        groupDirectory: {
          updatedAt: "",
          groups: [],
          aliases: {
            global: {},
            groups: {}
          }
        },
        eventsReceived: 0,
        commandsIssued: 0,
        commandResults: 0,
        lastError: ""
      });
    }

    return this.bridges.get(bridgeId);
  }

  updateBridgeWechatAccounts(bridge, accounts, currentAccountWxid = "") {
    bridge.currentAccountWxid = currentAccountWxid || bridge.currentAccountWxid || "";
    bridge.wechatAccounts = mergeWechatAccounts(
      bridge.wechatAccounts,
      accounts,
      bridge.currentAccountWxid
    );
  }

  handleRelayEvent(type, payload) {
    if (type === "bridge_connected") {
      const bridge = this.ensureBridgeState(payload.bridgeId);
      bridge.connected = true;
      bridge.connectedAt = new Date().toISOString();
      bridge.lastSeenAt = bridge.connectedAt;
      bridge.remoteAddress = payload.remoteAddress || "";
      bridge.lastError = "";
      this.state.counters.bridgesConnected = this.getBridgeSnapshots().filter((item) => item.connected).length;
      this.pushEvent("bridge.lifecycle", payload.bridgeId, `Local agent ${payload.bridgeId} connected to relay`);
      return;
    }

    if (type === "bridge_disconnected") {
      const bridge = this.ensureBridgeState(payload.bridgeId);
      bridge.connected = false;
      bridge.lastSeenAt = new Date().toISOString();
      bridge.lastError = payload.reason || "";
      this.state.counters.bridgesConnected = this.getBridgeSnapshots().filter((item) => item.connected).length;
      this.pushEvent("bridge.lifecycle", payload.bridgeId, `Local agent ${payload.bridgeId} disconnected`);
      return;
    }

    if (type === "bridge_pong") {
      const bridge = this.ensureBridgeState(payload.bridgeId);
      bridge.lastSeenAt = new Date().toISOString();
      return;
    }

    if (type !== "bridge_message") {
      return;
    }

    const bridge = this.ensureBridgeState(payload.bridgeId);
    bridge.lastSeenAt = new Date().toISOString();

    const message = payload.message || {};
    if (message.op === "status") {
      bridge.lastStatus = message.status || "";

      if (message.status === "wechat.account_snapshot") {
        this.updateBridgeWechatAccounts(
          bridge,
          Array.isArray(message.payload?.accounts) ? message.payload.accounts : [],
          String(message.payload?.currentAccountWxid || "").trim()
        );
      }

      if (message.status === "wechat.group_directory_snapshot") {
        bridge.groupDirectory = {
          updatedAt: String(message.payload?.groupDirectory?.updatedAt || "").trim(),
          groups: Array.isArray(message.payload?.groupDirectory?.groups)
            ? message.payload.groupDirectory.groups
            : [],
          aliases: message.payload?.groupDirectory?.aliases || {
            global: {},
            groups: {}
          }
        };
      }

      if (message.status === "wechat.login_success") {
        const loginAccount = buildLoginAccount(message);
        if (loginAccount) {
          this.updateBridgeWechatAccounts(bridge, [loginAccount], loginAccount.accountWxid);
        }
      }

      this.pushEvent("bridge.status", payload.bridgeId, `${payload.bridgeId} status updated: ${message.status || "-"}`);
      return;
    }

    if (message.op === "event") {
      bridge.eventsReceived += 1;
      this.state.counters.eventsReceived += 1;

      if (message.eventType === "wechat.login_success") {
        const loginAccount = buildLoginAccount(message);
        if (loginAccount) {
          this.updateBridgeWechatAccounts(bridge, [loginAccount], loginAccount.accountWxid);
        }
      }

      // Packaged Electron bridge may send raw千寻 events as wechat.unknown;
      // detect recvMsg inside and normalize on the fly so AI pipeline works.
      if (message.eventType === "wechat.unknown") {
        const normalized = this._tryNormalizeRawEvent(message, payload.bridgeId);
        if (normalized) {
          message.eventType = normalized.eventType;
          message.payload = { ...message.payload, ...normalized.payload };
        }
      }

      if (message.eventType === "wechat.group_message" || message.eventType === "wechat.direct_message") {
        this.handleAIMessage(message, payload.bridgeId, bridge);
      }

      bridge.lastEventSummary = summarizeRelayEvent(message.eventType, message.payload || {});
      this.pushEvent(message.eventType || "event", payload.bridgeId, bridge.lastEventSummary);
      return;
    }

    if (message.op === "command_result") {
      bridge.commandResults += 1;
      this.state.counters.commandResults += 1;
      if (!message.success) {
        this.state.counters.commandFailures += 1;
      }

      const pending = this.pendingCommands.get(message.commandId);
      this.pendingCommands.delete(message.commandId);

      const summary = message.success
        ? `${payload.bridgeId} executed ${pending?.command || message.commandId} successfully`
        : `${payload.bridgeId} failed to execute ${pending?.command || message.commandId}`;

      this.state.recentCommandResults.unshift({
        at: new Date().toISOString(),
        bridgeId: payload.bridgeId,
        commandId: message.commandId,
        command: pending?.command || "",
        status: message.success ? "success" : "failed",
        summary,
        payload: message.payload || {}
      });
      this.state.recentCommandResults = sortRecent(this.state.recentCommandResults);
    }
  }

  pushEvent(type, bridgeId, summary) {
    this.state.recentEvents.unshift({
      at: new Date().toISOString(),
      type,
      bridgeId,
      summary
    });
    this.state.recentEvents = sortRecent(this.state.recentEvents);
  }

  /**
   * Attempt to normalize a wechat.unknown raw event from the packaged Electron bridge.
   * The packaged build wraps千寻 raw events differently — the recvMsg data is nested
   * under payload.raw.data.data instead of being pre-normalized.
   */
  _tryNormalizeRawEvent(message, bridgeId) {
    const raw = message.payload?.raw;
    if (!raw) return null;

    const innerType = raw.data?.type || raw.type;
    const innerData = raw.data?.data || raw.data;
    if (innerType !== "recvMsg" || !innerData) return null;

    const fromType = Number(innerData.fromType ?? -1);
    const isGroup = fromType === 2;
    const groupWxid = isGroup ? (innerData.fromWxid || "") : "";
    const senderWxid = isGroup ? (innerData.finalFromWxid || "") : (innerData.fromWxid || "");
    const content = innerData.msg || "";

    if (!content) return null;

    const eventType = isGroup ? "wechat.group_message" : "wechat.direct_message";
    this.logger.info(`Normalized raw ${innerType} → ${eventType}`, {
      groupWxid, senderWxid, contentLength: content.length
    });

    const messageId =
      String(innerData.msgId || innerData.id || innerData.messageId || "").trim();
    return {
      eventType,
      payload: {
        accountWxid: raw.wxid || message.payload?.accountWxid || null,
        channelType: isGroup ? "group" : "direct",
        groupWxid,
        groupName: "",
        senderWxid,
        senderName: senderWxid,
        mentionedUsers: Array.isArray(innerData.atWxidList)
          ? innerData.atWxidList.map((wxid) => ({ wxid, name: wxid }))
          : [],
        msgType: Number(innerData.msgType ?? -1),
        msgSource: Number(innerData.msgSource ?? -1),
        messageId,
        content,
        receivedAt: innerData.timeStamp || "",
        raw
      }
    };
  }

  /**
   * Forward inbound WeChat relay messages into the AI pipeline. */
  async handleAIMessage(message, bridgeId, bridgeState) {
    if (!this.aiEnabled || !this.messageCenter) {
      return;
    }

    const payload = message.payload || {};
    const content = String(payload.content || "").trim();

    if (!content) {
      return;
    }
    const isGroup = message.eventType === "wechat.group_message";
    const senderWxid = payload.senderWxid || "";
    const groupWxid = isGroup ? (payload.groupWxid || payload.wxid || "") : "";
    const accountWxid = bridgeState.currentAccountWxid || "";

    if (isGroup && !this.shouldProcessGroupCallback(payload, bridgeState)) {
      this.logger.debug("Skipped group callback message", {
        bridgeId,
        groupWxid
      });
      return;
    }

    // Use groupWxid::senderWxid for group sessions and senderWxid for direct chats.
    const userId = isGroup ? `${groupWxid}::${senderWxid}` : senderWxid;
    const channel = isGroup ? "group" : "personal";

    this.logger.info("Processing AI message", {
      eventType: message.eventType,
      userId,
      content: content.substring(0, 50),
      bridgeId
    });

    try {
      const result = await this.messageCenter.processAIMessage(userId, channel, content, {
        bridgeId,
        accountWxid,
        isGroup,
        groupWxid,
        senderWxid,
        targetWxid: isGroup ? groupWxid : senderWxid,
        messageId: payload.messageId || ""
      });

      if (!result.success) {
        this.logger.error("AI message processing failed", {
          userId,
          error: result.error
        });
        await this.sendAIReplyToUserByBridge(
          userId,
          "AI processing failed. Please try again later.",
          bridgeId,
          isGroup,
          accountWxid
        );
        return;
      }

      this.logger.info("AI message processed", {
        userId,
        hasCommand: result.hasCommand,
        executed: result.executed
      });
    } catch (error) {
      this.logger.error("AI message processing error", {
        userId,
        error: error.message
      });
      await this.sendAIReplyToUserByBridge(
        userId,
        "An error occurred while processing your message.",
        bridgeId,
        isGroup,
        accountWxid
      );
    }
  }

  /**
   * Send an AI reply through a specific bridge. */
  async sendAIReplyToUserByBridge(userId, content, bridgeId, isGroup, accountWxid = "") {
    try {
      let receiverWxid = userId;
      let groupWxid = "";
      if (isGroup && userId.includes("::")) {
        // Group replies use the groupWxid portion of groupWxid::senderWxid.
        groupWxid = userId.split("::")[0];
        receiverWxid = groupWxid;
      }

      if (groupWxid && !this.isGroupPushEnabled(groupWxid)) {
        this.logger.info("Skipped AI group reply because push is disabled", {
          groupWxid,
          bridgeId
        });
        return;
      }

      const commandData = {
        targetWxid: receiverWxid,
        wxid: receiverWxid,
        msg: content,
        msgEncoded: serializeMsgValueForJson(prepareMessageForQianxun(String(content || ""))),
        accountWxid: accountWxid || ""
      };
      await this.issueCommand(bridgeId, "wechat.send_text", commandData);

      this.logger.info("AI reply sent via bridge", {
        targetWxid: commandData.targetWxid,
        bridgeId,
        isGroup
      });
    } catch (error) {
      this.logger.error("Failed to send AI reply via bridge", {
        userId,
        bridgeId,
        error: error.message
      });
    }
  }

  recordError(source, error, meta = {}) {
    this.state.recentErrors.unshift({
      at: new Date().toISOString(),
      source,
      message: error instanceof Error ? error.message : String(error),
      meta
    });
    this.state.recentErrors = sortRecent(this.state.recentErrors);
    this.logger.error("Cloud platform error", {
      source,
      message: error instanceof Error ? error.message : String(error),
      ...meta
    });
  }
}
