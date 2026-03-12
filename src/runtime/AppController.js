import { networkInterfaces } from "node:os";
import { normalizeConfig, saveRawConfig } from "../config.js";
import { CloudRelayClient } from "../cloud/CloudRelayClient.js";
import { GroupDirectory } from "../group/GroupDirectory.js";
import { normalizeQianxunEvent } from "../protocol/normalize.js";
import { QianxunBridgeServer } from "../qianxun/QianxunBridgeServer.js";
import { MessageCenter, ChannelType, RouteTargetType } from "../message/index.js";
import { PrinterEnumerator } from "../printer/PrinterEnumerator.js";
import { prepareMessageForQianxun } from "../utils/qianxun-text.js";

function trimText(value, length = 72) {
  const text = String(value ?? "").replace(/\s+/g, " ").trim();
  if (text.length <= length) {
    return text;
  }

  return `${text.slice(0, length - 3)}...`;
}

function summarizeEvent(eventType, payload) {
  if (eventType === "wechat.group_message") {
    return `${payload.senderName || payload.senderWxid} -> ${payload.groupName || payload.groupWxid}: ${trimText(payload.content, 80)}`;
  }

  if (eventType === "wechat.direct_message") {
    return `${payload.senderName || payload.senderWxid}: ${trimText(payload.content, 80)}`;
  }

  if (eventType === "wechat.login_success") {
    return `${payload.nickname || payload.accountWxid || "wechat_account"} login success`;
  }

  if (eventType === "wechat.group_member_changed") {
    const action = Number(payload.changeType) === 1 ? "joined" : "left";
    return `${payload.memberName || payload.memberWxid} ${action} ${payload.groupName || payload.groupWxid}`;
  }

  return eventType;
}

function sortErrors(errors) {
  return errors.slice(0, 40);
}

function isMessageEvent(eventType) {
  return eventType === "wechat.group_message" || eventType === "wechat.direct_message";
}

function mapQianxunMsgType(msgType) {
  switch (Number(msgType)) {
    case 3:
      return "image";
    case 34:
      return "voice";
    case 43:
      return "video";
    default:
      return "text";
  }
}

function buildMessageCenterWechatEvent(normalized) {
  if (!normalized || !isMessageEvent(normalized.eventType)) {
    return null;
  }

  const payload = normalized.payload || {};
  const isGroup = normalized.eventType === "wechat.group_message";

  return {
    type: isGroup ? "group" : "direct",
    data: {
      roomid: isGroup ? payload.groupWxid || "" : "",
      roomname: isGroup ? payload.groupName || payload.groupWxid || "" : "",
      groupWxid: isGroup ? payload.groupWxid || "" : "",
      wxid: payload.senderWxid || "",
      fromWxid: payload.senderWxid || "",
      nickname: payload.senderName || payload.senderWxid || "",
      robot_wxid: payload.accountWxid || "",
      msg: payload.content || "",
      content: payload.content || "",
      msgId: payload.messageId || "",
      msgtype: mapQianxunMsgType(payload.msgType)
    },
    timestamp: payload.receivedAt || Date.now()
  };
}

function normalizeHttpHost(host) {
  if (!host || host === "0.0.0.0" || host === "::") {
    return null;
  }

  return host;
}

function normalizeWsPath(pathname) {
  if (!pathname) {
    return "/";
  }

  return pathname.startsWith("/") ? pathname : `/${pathname}`;
}

function formatUrlHost(host) {
  if (host.includes(":") && !host.startsWith("[")) {
    return `[${host}]`;
  }

  return host;
}

function dedupe(values) {
  return [...new Set(values.filter(Boolean))];
}

function getLocalIpv4() {
  const interfaces = networkInterfaces();
  const addresses = [];

  for (const items of Object.values(interfaces)) {
    for (const item of items || []) {
      if (item.family === "IPv4" && !item.internal) {
        addresses.push(item.address);
      }
    }
  }

  return dedupe(addresses);
}

function buildControlPanelUrls(config) {
  const directHost = normalizeHttpHost(config.bindHost);
  const hosts = directHost ? [directHost] : ["127.0.0.1", ...getLocalIpv4()];

  return dedupe(hosts).map((host) => `http://${formatUrlHost(host)}:${config.port}`);
}

function buildQianxunReverseUrls(config) {
  const path = normalizeWsPath(config.path);
  const directHost = normalizeHttpHost(config.bindHost);
  const hosts = directHost ? [directHost] : ["127.0.0.1", ...getLocalIpv4()];

  return dedupe(hosts).map((host) => `ws://${formatUrlHost(host)}:${config.port}${path}`);
}

function buildWechatAccountSnapshot(qianxunBridge) {
  const accountWxid = qianxunBridge?.getPrimaryAccountWxid?.() || "";

  if (!accountWxid) {
    return {
      connected: Boolean(qianxunBridge?.getSnapshot?.().connected),
      currentAccountWxid: "",
      accounts: []
    };
  }

  return {
    connected: Boolean(qianxunBridge?.getSnapshot?.().connected),
    currentAccountWxid: accountWxid,
    accounts: [
      {
        accountWxid,
        wxid: accountWxid,
        nickname: "",
        wechatNumber: ""
      }
    ]
  };
}

function buildGroupDirectorySnapshot(groupDirectory) {
  if (!groupDirectory?.getSnapshot) {
    return {
      updatedAt: "",
      groups: [],
      aliases: {
        global: {},
        groups: {}
      }
    };
  }

  return groupDirectory.getSnapshot();
}

async function resolveWechatAccountDetails(qianxunBridge, accountWxid) {
  // If no accountWxid provided, try to get it from Qianxun bridge state or query
  if (!accountWxid) {
    // First try to get from bridge state
    const primaryWxid = qianxunBridge.getPrimaryAccountWxid?.();
    if (primaryWxid) {
      accountWxid = primaryWxid;
    } else {
      // Try to query current logged-in WeChat account
      try {
        const checkResult = await qianxunBridge.callApi("checkWeChat", {}, {});
        const result = checkResult?.result || {};
        if (result.wxid) {
          return {
            accountWxid: String(result.wxid || "").trim(),
            nickname: String(result.nick || "").trim(),
            wechatNumber: String(result.wxNum || "").trim()
          };
        }
      } catch {
        // Best effort only; try getSelfInfo as fallback
      }

      try {
        const selfInfoResult = await qianxunBridge.callApi("getSelfInfo", { type: "1" }, {});
        const result = selfInfoResult?.result || {};
        if (result.wxid || result.wxNum || result.nick) {
          return {
            accountWxid: String(result.wxid || "").trim(),
            nickname: String(result.nick || "").trim(),
            wechatNumber: String(result.wxNum || "").trim(),
            avatarUrl: String(result.avatarUrl || "").trim(),
            phone: String(result.phone || "").trim()
          };
        }
      } catch {
        // Ignore
      }

      return null;
    }
  }

  if (!qianxunBridge?.getSnapshot?.().connected) {
    return null;
  }

  try {
    const checkResult = await qianxunBridge.callApi(
      "checkWeChat",
      {},
      {
        accountWxid
      }
    );
    const result = checkResult?.result || {};
    if (result.wxid || result.wxNum || result.nick) {
      return {
        accountWxid: String(result.wxid || accountWxid).trim(),
        nickname: String(result.nick || "").trim(),
        wechatNumber: String(result.wxNum || "").trim()
      };
    }
  } catch {
    // Best effort only; fall through to getSelfInfo.
  }

  try {
    const selfInfoResult = await qianxunBridge.callApi(
      "getSelfInfo",
      {
        type: "1"
      },
      {
        accountWxid
      }
    );
    const result = selfInfoResult?.result || {};
    if (result.wxid || result.wxNum || result.nick) {
      return {
        accountWxid: String(result.wxid || accountWxid).trim(),
        nickname: String(result.nick || "").trim(),
        wechatNumber: String(result.wxNum || "").trim(),
        avatarUrl: String(result.avatarUrl || "").trim(),
        phone: String(result.phone || "").trim()
      };
    }
  } catch {
    // Ignore and keep fallback wxid-only snapshot.
  }

  return null;
}

export class AppController {
  constructor(configBundle, logger) {
    this.configBundle = configBundle;
    this.logger = logger.child({ component: "app-controller" });
    this.runtime = null;
    this.state = {
      status: "stopped",
      startedAt: "",
      stoppedAt: "",
      counters: {
        eventsReceived: 0,
        commandsFromCloud: 0,
        commandsSucceeded: 0,
        commandsFailed: 0,
        localTests: 0
      },
      recentEvents: [],
      recentErrors: []
    };
  }

  get config() {
    return this.configBundle.config;
  }

  get rawConfig() {
    return this.configBundle.rawConfig;
  }

  get runtimeServices() {
    return this.runtime;
  }

  getAccessSnapshot() {
    return {
      localIpv4: getLocalIpv4(),
      controlPanelUrls: buildControlPanelUrls(this.config.controlPanel),
      qianxunReverseUrls: buildQianxunReverseUrls(this.config.qianxun)
    };
  }

  async startRuntime() {
    if (this.runtime) {
      this.logger.warn("Runtime already started, skipping");
      return;
    }

    this.logger.info("Starting runtime...", {
      bridgeId: this.config.bridgeId,
      controlPanelPort: this.config.controlPanel?.port,
      qianxunPort: this.config.qianxun?.port
    });

    this.state.status = "starting";

    const groupDirectory = new GroupDirectory(this.config.groupDirectory, this.logger);
    await groupDirectory.initialize();

    const qianxunBridge = new QianxunBridgeServer(this.config.qianxun, this.logger);
    const cloudRelay = new CloudRelayClient(
      {
        ...this.config.cloudRelay,
        bridgeId: this.config.bridgeId
      },
      this.logger
    );

    // Initialize printer enumerator if enabled in config
    let printerEnumerator = null;
    let printerRefreshTimer = null;
    if (this.config.printers?.enabled) {
      printerEnumerator = new PrinterEnumerator(this.logger);
      await printerEnumerator.getPrinters();

      const refreshInterval = this.config.printers.refreshIntervalMs || 300000;
      printerRefreshTimer = setInterval(async () => {
        try {
          await printerEnumerator.getPrinters();
          if (this.runtime?.cloudRelay) {
            this.syncPrinterSnapshot(this.runtime.cloudRelay, printerEnumerator);
          }
        } catch (error) {
          this.logger.error("Failed to refresh printer list", { error: error.message });
        }
      }, refreshInterval);
    }

    // Create the shared message center used for routing and AI handling.
    const messageCenter = new MessageCenter({
      logger: this.logger,
      pushConfig: {
        defaultAccountWxid: this.config.qianxun.accountWxid
      }
    });

    // Forward outbound pushes through the active Qianxun bridge.
    messageCenter.setQianxunBridge(qianxunBridge);

    messageCenter.setCloudHandler(async (message) => {
      // Forward routed cloud messages to the relay server.
      cloudRelay.sendEvent(message.eventType || "message", message.payload || message);
      return { success: true };
    });

    // Load optional routing rules from config.
    if (this.config.messageRoutes) {
      messageCenter.setRouteRules(this.config.messageRoutes);
    }

    qianxunBridge.setEventHandler(async (event) => {
      try {
        await this.handleQianxunEvent(event, groupDirectory, qianxunBridge, cloudRelay, messageCenter);
      } catch (error) {
        this.recordError("event_handler", error, {
          eventType: event?.type || "unknown"
        });
      }
    });

    cloudRelay.setCommandHandler(async (message) => {
      this.state.counters.commandsFromCloud += 1;

      try {
        const result = await this.executeBridgeCommand(message.command, message.data || {}, {
          source: "cloud"
        });
        this.state.counters.commandsSucceeded += 1;
        cloudRelay.sendCommandResult(message.commandId, true, result);
      } catch (error) {
        this.state.counters.commandsFailed += 1;
        this.recordError("cloud_command", error, {
          command: message.command,
          commandId: message.commandId
        });
        cloudRelay.sendCommandResult(message.commandId, false, {
          message: error.message
        });
      }
    });

    cloudRelay.setConnectionStateHandler(({ connected }) => {
      if (!connected) {
        return;
      }

      // Best effort snapshot sync after relay reconnect. Use Promise.resolve so .catch is never called on undefined (e.g. in packaged Electron context).
      Promise.resolve(this.syncWechatAccountSnapshot(cloudRelay, qianxunBridge)).catch((err) => {
        this.logger.error("Failed to sync account snapshot", { error: err?.message });
      });
      Promise.resolve(this.syncGroupDirectorySnapshot(cloudRelay, groupDirectory)).catch((err) => {
        this.logger.error("Failed to sync group directory", { error: err?.message });
      });
    });

    this.runtime = {
      groupDirectory,
      qianxunBridge,
      cloudRelay,
      messageCenter,
      printerEnumerator,
      printerRefreshTimer
    };

    try {
      await qianxunBridge.start();
      this.logger.info("Qianxun bridge started", { port: this.config.qianxun?.port });

      await cloudRelay.start();
      this.logger.info("Cloud relay started", { url: this.config.cloudRelay?.url });

      this.state.status = "running";
      this.state.startedAt = new Date().toISOString();
      this.state.stoppedAt = "";

      this.logger.info("Runtime started successfully", {
        bridgeId: this.config.bridgeId,
        uptime: process.uptime()
      });

      Promise.resolve(this.syncWechatAccountSnapshot(cloudRelay, qianxunBridge)).catch((err) => {
        this.logger.error("Failed to sync account snapshot", { error: err?.message });
      });
      Promise.resolve(this.syncGroupDirectorySnapshot(cloudRelay, groupDirectory)).catch((err) => {
        this.logger.error("Failed to sync group directory", { error: err?.message });
      });

      // Sync printer snapshot after startup
      if (printerEnumerator) {
        Promise.resolve(this.syncPrinterSnapshot(cloudRelay, printerEnumerator)).catch((err) => {
          this.logger.error("Failed to sync printer snapshot", { error: err?.message });
        });
      }
    } catch (error) {
      this.recordError("runtime_start", error);
      this.state.status = "error";
      throw error;
    }
  }

  async stopRuntime() {
    if (!this.runtime) {
      this.logger.warn("Runtime not running, nothing to stop");
      this.state.status = "stopped";
      return;
    }

    this.logger.info("Stopping runtime...");

    this.state.status = "stopping";
    const { cloudRelay, qianxunBridge, groupDirectory, printerRefreshTimer } = this.runtime;

    // Stop printer refresh timer
    if (printerRefreshTimer) {
      clearInterval(printerRefreshTimer);
    }

    this.runtime = null;

    await Promise.allSettled([
      cloudRelay.stop(),
      qianxunBridge.stop(),
      groupDirectory.flush()
    ]);

    this.state.status = "stopped";
    this.state.stoppedAt = new Date().toISOString();
    this.logger.info("Runtime stopped");
  }

  async restartRuntime(nextConfigBundle = this.configBundle) {
    this.state.status = "restarting";
    this.configBundle = nextConfigBundle;
    await this.stopRuntime();
    await this.startRuntime();
  }

  async updateConfig(nextRawConfig) {
    const currentConfig = this.config;
    const nextConfig = normalizeConfig(nextRawConfig, this.configBundle.configDir);
    const currentPanelConfig = JSON.stringify(currentConfig.controlPanel);
    const nextPanelConfig = JSON.stringify(nextConfig.controlPanel);

    const nextBundle = {
      ...this.configBundle,
      rawConfig: nextRawConfig,
      config: nextConfig
    };

    await saveRawConfig(this.configBundle.configPath, nextRawConfig);

    const changes = this.detectConfigChanges(currentConfig, nextConfig);
    const previousBundle = this.configBundle;
    this.configBundle = nextBundle;

    try {
      await this.applyConfigChanges(changes);
    } catch (error) {
      this.configBundle = previousBundle;
      throw error;
    }

    return {
      requiresControlPanelRestart: currentPanelConfig !== nextPanelConfig,
      controlPanel: nextConfig.controlPanel,
      changes
    };
  }

  detectConfigChanges(currentConfig, nextConfig) {
    const changes = {
      qianxun: false,
      cloudRelay: false,
      groupDirectory: false
    };

    if (JSON.stringify(currentConfig.qianxun) !== JSON.stringify(nextConfig.qianxun)) {
      changes.qianxun = true;
    }

    if (JSON.stringify(currentConfig.cloudRelay) !== JSON.stringify(nextConfig.cloudRelay)) {
      changes.cloudRelay = true;
    }

    if (JSON.stringify(currentConfig.groupDirectory) !== JSON.stringify(nextConfig.groupDirectory)) {
      changes.groupDirectory = true;
    }

    return changes;
  }

  async applyConfigChanges(changes) {
    const requiresRuntimeRestart = changes.qianxun || changes.cloudRelay || changes.groupDirectory;

    if (!requiresRuntimeRestart) {
      this.logger.info("No runtime components need restart");
      return;
    }

    this.logger.info("Restarting runtime due to config change", { changes });

    if (!this.runtime) {
      await this.startRuntime();
      return;
    }

    await this.stopRuntime();
    await this.startRuntime();
  }

  async updateAliases(nextAliases) {
    if (!this.runtime?.groupDirectory) {
      throw new Error("Bridge runtime is not available");
    }

    await this.runtime.groupDirectory.setAliases(nextAliases);
    return this.runtime.groupDirectory.getSnapshot();
  }

  getBootstrapPayload() {
    return {
      config: this.rawConfig,
      state: this.getStateSnapshot(),
      groupDirectory: this.getGroupDirectorySnapshot()
    };
  }

  getStateSnapshot() {
    return {
      bridgeId: this.config.bridgeId,
      status: this.state.status,
      startedAt: this.state.startedAt,
      stoppedAt: this.state.stoppedAt,
      access: this.getAccessSnapshot(),
      controlPanel: this.config.controlPanel,
      counters: this.state.counters,
      qianxun: this.runtime?.qianxunBridge?.getSnapshot() ?? {
        connected: false,
        primaryAccountWxid: this.config.qianxun.accountWxid || ""
      },
      cloudRelay: this.runtime?.cloudRelay?.getSnapshot() ?? {
        connected: false,
        url: this.config.cloudRelay.url,
        queueLength: 0,
        reconnectDelayMs: this.config.cloudRelay.reconnectBaseMs
      },
      printers: this.runtime?.printerEnumerator?.getSnapshot() ?? {
        printers: [],
        lastRefresh: null,
        count: 0
      },
      recentEvents: this.state.recentEvents,
      recentErrors: this.state.recentErrors
    };
  }

  getGroupDirectorySnapshot() {
    return this.runtime?.groupDirectory?.getSnapshot() ?? {
      updatedAt: "",
      groups: [],
      aliases: {}
    };
  }

  async executeBridgeCommand(command, data = {}, { source = "local" } = {}) {
    if (!this.runtime) {
      this.logger.error("Bridge runtime is not running");
      throw new Error("Bridge runtime is not running");
    }

    const { qianxunBridge, groupDirectory } = this.runtime;

    if (source === "local") {
      this.state.counters.localTests += 1;
    }

    this.logger.info("Executing bridge command", { command, source, targetWxid: data.wxid || data.targetWxid, msgPreview: data.msg?.slice(0, 30) });

    if (command === "wechat.send_text") {
      const targetWxid = data.wxid || data.targetWxid;
      const msgId = data.msgId ? String(data.msgId).trim() : "";
      const useRefer = msgId.length > 0;
      const hasEncoded = data.msgEncoded !== undefined && data.msgEncoded !== null;
      const apiData = hasEncoded
        ? (useRefer ? { wxid: targetWxid, msgEncoded: data.msgEncoded, msgId } : { wxid: targetWxid, msgEncoded: data.msgEncoded })
        : (useRefer ? { wxid: targetWxid, msg: prepareMessageForQianxun(data.msg || ""), msgId } : { wxid: targetWxid, msg: prepareMessageForQianxun(data.msg || "") });
      this.logger.debug("Executing wechat.send_text", {
        targetWxid,
        useRefer: !!useRefer,
        fromCloud: hasEncoded
      });

      const apiType = useRefer ? "sendReferText" : "sendText";
      const result = await qianxunBridge.callApi(apiType, apiData, {
        accountWxid: data.accountWxid
      });

      this.logger.info("wechat.send_text completed", { targetWxid, success: result?.success, usedRefer: useRefer });
      return result;
    }

    if (command === "wechat.refresh_group_members") {
      this.logger.info("Refreshing group members", { groupWxid: data.groupWxid, force: data.force });
      const result = await groupDirectory.refreshGroupMembers(data.groupWxid, qianxunBridge, {
        force: data.force !== false,
        accountWxid: data.accountWxid || ""
      });
      this.syncGroupDirectorySnapshot(this.runtime?.cloudRelay, groupDirectory);
      this.logger.info("Group members refreshed", { groupWxid: data.groupWxid });
      return result;
    }

    if (command === "wechat.refresh_group_list") {
      this.logger.info("Refreshing group list", { force: data.force });
      const result = await groupDirectory.refreshGroupList(qianxunBridge, {
        force: data.force !== false,
        accountWxid: data.accountWxid || ""
      });
      this.syncGroupDirectorySnapshot(this.runtime?.cloudRelay, groupDirectory);
      this.logger.info("Group list refreshed", { groupCount: result?.groups?.length });
      return result;
    }

    if (command === "wechat.sync_account") {
      this.logger.info("Syncing WeChat account info");
      await this.syncWechatAccountSnapshot(this.runtime?.cloudRelay, qianxunBridge);
      this.logger.info("WeChat account synced");
      return { success: true };
    }

    if (command === "wechat.lookup_member_name") {
      const displayName = groupDirectory.resolveDisplayName(data.groupWxid, data.memberWxid);
      this.logger.debug("Lookup member name", { groupWxid: data.groupWxid, memberWxid: data.memberWxid, displayName });
      return {
        groupWxid: data.groupWxid,
        memberWxid: data.memberWxid,
        displayName
      };
    }

    if (command === "wechat.qianxun_api") {
      this.logger.debug("Executing qianxun_api", { apiType: data.apiType });
      return qianxunBridge.callApi(data.apiType, data.payload || {}, {
        accountWxid: data.accountWxid
      });
    }

    this.logger.warn("Unsupported bridge command", { command });
    throw new Error(`Unsupported bridge command: ${command}`);
  }

  async handleQianxunEvent(event, groupDirectory, qianxunBridge, cloudRelay, messageCenter) {
    this.logger.debug("Received Qianxun event", { type: event?.type, fromWxid: event?.data?.fromWxid });

    if (event?.type === "loginSuccess") {
      const accountWxid = event.data?.wxid || event.wxid || null;
      if (accountWxid) {
        qianxunBridge.setPrimaryAccountWxid(accountWxid);
        this.logger.info("Wechat login success", { accountWxid, nickname: event.data?.nick });
      }

      if (this.config.qianxun.refreshGroupListOnLogin) {
        try {
          await groupDirectory.refreshGroupList(qianxunBridge, { force: true });
          this.syncGroupDirectorySnapshot(cloudRelay, groupDirectory);
        } catch (error) {
          this.recordError("group_list_refresh_after_login", error);
        }
      }

      cloudRelay.sendStatus("wechat.login_success", {
        accountWxid,
        nickname: event.data?.nick || "",
        wechatNumber: event.data?.wxNum || "",
        avatarUrl: event.data?.avatarUrl || "",
        phone: event.data?.phone || ""
      });
      // Best effort account snapshot sync after login.
      Promise.resolve(
        this.syncWechatAccountSnapshot(cloudRelay, qianxunBridge, {
          accountWxid,
          nickname: event.data?.nick || "",
          wechatNumber: event.data?.wxNum || "",
          avatarUrl: event.data?.avatarUrl || "",
          phone: event.data?.phone || ""
        })
      ).catch((err) => {
        this.logger.error("Failed to sync account snapshot after login", { error: err?.message });
      });
    }

    if (event?.type === "groupMemberChanges" && event.data?.fromWxid) {
      this.logger.info("Group member changed", { groupWxid: event.data.fromWxid, changeType: event.data.changeType });
      try {
        await groupDirectory.refreshGroupMembers(event.data.fromWxid, qianxunBridge, {
          force: true
        });
        this.syncGroupDirectorySnapshot(cloudRelay, groupDirectory);
      } catch (error) {
        this.recordError("group_member_refresh_after_change", error, {
          groupWxid: event.data.fromWxid
        });
      }
    }

    const normalized = await normalizeQianxunEvent(event, groupDirectory, qianxunBridge);
    if (!normalized) {
      return;
    }

    this.state.counters.eventsReceived += 1;
    this.pushRecentEvent(normalized.eventType, normalized.payload);

    this.logger.info("Normalized event", { eventType: normalized.eventType, summary: summarizeEvent(normalized.eventType, normalized.payload).slice(0, 50) });

    // Preserve the original relay event stream for the cloud platform.
    cloudRelay.sendEvent(normalized.eventType, normalized.payload);

    const messageCenterEvent = buildMessageCenterWechatEvent(normalized);
    if (messageCenter && messageCenterEvent) {
      try {
        await messageCenter.handleInboundMessage(ChannelType.PERSONAL_WECHAT, messageCenterEvent);
      } catch (error) {
        this.logger.warn("Message center routing failed", {
          error: error.message,
          eventType: normalized.eventType
        });
      }
    }
  }

  pushRecentEvent(eventType, payload) {
    const entry = {
      at: new Date().toISOString(),
      eventType,
      summary: summarizeEvent(eventType, payload),
      payload
    };

    this.state.recentEvents.unshift(entry);
    this.state.recentEvents = this.state.recentEvents.slice(0, 40);
  }

  async syncWechatAccountSnapshot(cloudRelay, qianxunBridge, accountOverride = null) {
    if (!cloudRelay) {
      return Promise.resolve();
    }

    const snapshot = buildWechatAccountSnapshot(qianxunBridge);
    const resolvedAccount =
      accountOverride?.accountWxid && accountOverride?.nickname
        ? accountOverride
        : await resolveWechatAccountDetails(qianxunBridge, snapshot.currentAccountWxid);

    if (accountOverride?.accountWxid) {
      snapshot.currentAccountWxid = accountOverride.accountWxid;
      snapshot.accounts = [
        {
          accountWxid: accountOverride.accountWxid,
          wxid: accountOverride.accountWxid,
          nickname: accountOverride.nickname || "",
          wechatNumber: accountOverride.wechatNumber || "",
          avatarUrl: accountOverride.avatarUrl || "",
          phone: accountOverride.phone || ""
        }
      ];
    } else if (resolvedAccount?.accountWxid) {
      snapshot.currentAccountWxid = resolvedAccount.accountWxid;
      snapshot.accounts = [
        {
          accountWxid: resolvedAccount.accountWxid,
          wxid: resolvedAccount.accountWxid,
          nickname: resolvedAccount.nickname || "",
          wechatNumber: resolvedAccount.wechatNumber || "",
          avatarUrl: resolvedAccount.avatarUrl || "",
          phone: resolvedAccount.phone || ""
        }
      ];
    }

    cloudRelay.sendStatus("wechat.account_snapshot", snapshot);
  }

  async syncGroupDirectorySnapshot(cloudRelay, groupDirectory) {
    if (!cloudRelay) {
      return Promise.resolve();
    }

    cloudRelay.sendStatus("wechat.group_directory_snapshot", {
      groupDirectory: buildGroupDirectorySnapshot(groupDirectory)
    });
  }

  async syncPrinterSnapshot(cloudRelay, printerEnumerator) {
    if (!cloudRelay || !printerEnumerator) {
      return Promise.resolve();
    }

    const snapshot = printerEnumerator.getSnapshot();
    cloudRelay.sendStatus("local.printers", snapshot);
  }

  recordError(source, error, meta = {}) {
    const entry = {
      at: new Date().toISOString(),
      source,
      message: error instanceof Error ? error.message : String(error),
      meta
    };

    this.state.recentErrors.unshift(entry);
    this.state.recentErrors = sortErrors(this.state.recentErrors);
    this.logger.error(`Runtime error: ${source}`, {
      message: entry.message,
      ...meta
    });
  }
}
