export { ChannelType, MessageDirection, MessageType, RouteTargetType } from "./types.js";

export {
  normalizePersonalWechatEvent,
  normalizeEnterpriseWechatCallback,
  normalizeOfficialAccountCallback,
  normalizeFeishuEvent,
  normalizeMessage,
  createOutboundMessage
} from "./normalize.js";

export { MessageRouter } from "./router.js";

export {
  EnterpriseWechatCallbackVerifier,
  EnterpriseWechatClient,
  OfficialAccountCallbackVerifier,
  OfficialAccountClient,
  FeishuEventVerifier,
  FeishuClient,
  createChannelAdapter,
  createCallbackVerifier
} from "./adapters/index.js";

export { LocalAgentPusher } from "./local-agent-pusher.js";

export { CommandRegistry } from "./command-registry.js";
export { SessionManager, SessionState } from "./session-manager.js";
export { AIHandler, AIProvider } from "./ai-handler.js";

import { MessageRouter } from "./router.js";
import { LocalAgentPusher } from "./local-agent-pusher.js";
import { normalizeMessage } from "./normalize.js";
import { RouteTargetType, ChannelType } from "./types.js";
import { CommandRegistry } from "./command-registry.js";
import { SessionManager } from "./session-manager.js";
import { AIHandler } from "./ai-handler.js";

export class MessageCenter {
  constructor(options = {}) {
    this.logger = options.logger || console;
    this.config = options.config || {};

    this.router = new MessageRouter({
      logger: this.logger
    });

    this.pusher = new LocalAgentPusher({
      logger: this.logger,
      pushConfig: options.pushConfig || {}
    });

    this.messageHandlers = new Map();
    this.commandRegistry = null;
    this.sessionManager = null;
    this.aiHandler = null;
    this.aiEnabled = options.aiEnabled || false;

    this.registerDefaultHandlers();
    this.logger.info("MessageCenter initialized");
  }

  async initializeAI(aiConfig = {}) {
    if (!this.aiEnabled) {
      this.logger.info("AI is not enabled");
      return;
    }

    this.sessionManager = new SessionManager({
      logger: this.logger,
      storagePath: aiConfig.storagePath || "./data/ai-sessions",
      timeoutMs: aiConfig.timeoutMs || 5 * 60 * 1000
    });
    await this.sessionManager.initialize();

    this.commandRegistry = new CommandRegistry({
      logger: this.logger,
      executor: async (command, data, context) => this.executeCommand(command, data, context)
    });

    this.aiHandler = new AIHandler({
      logger: this.logger,
      config: {
        provider: aiConfig.provider || "deepseek",
        baseUrl: aiConfig.baseUrl || "https://api.deepseek.com",
        apiKey: aiConfig.apiKey || "",
        model: aiConfig.model || "deepseek-chat",
        systemPrompt: aiConfig.systemPrompt || ""
      }
    });

    this.aiHandler.setCommandRegistry(this.commandRegistry);
    this.aiHandler.setSessionManager(this.sessionManager);

    this.logger.info("AI modules initialized");
  }

  async executeCommand(command, data, context) {
    if (this.commandExecutor) {
      return this.commandExecutor(command, data, context);
    }

    throw new Error("Command executor not configured");
  }

  setCommandExecutor(executor) {
    this.commandExecutor = executor;
  }

  registerBusinessCommand(command) {
    if (this.commandRegistry) {
      this.commandRegistry.register(command);
    }
  }

  registerDefaultHandlers() {
    this.router.registerHandler(RouteTargetType.LOCAL_AGENT, async (target, message) => this.pusher.push(target, message));

    this.router.registerHandler(RouteTargetType.SPECIFIC_GROUP, async (target, message) =>
      this.pusher.push(
        {
          type: RouteTargetType.SPECIFIC_GROUP,
          config: target.config
        },
        message
      )
    );

    this.router.registerHandler(RouteTargetType.SPECIFIC_USER, async (target, message) =>
      this.pusher.push(
        {
          type: RouteTargetType.SPECIFIC_USER,
          config: target.config
        },
        message
      )
    );

    this.router.registerHandler(RouteTargetType.CLOUD, async (_target, message) => {
      if (!this.cloudHandler) {
        this.logger.debug("Cloud handler not set, message not sent");
        return {
          success: false,
          error: "Cloud handler not configured"
        };
      }

      return this.cloudHandler(message);
    });
  }

  setQianxunBridge(qianxunBridge) {
    this.pusher.setQianxunBridge(qianxunBridge);
  }

  setCloudHandler(handler) {
    this.cloudHandler = handler;
  }

  setFeishuClient(client) {
    this.pusher.setFeishuClient(client);
  }

  setWechatClient(channelId, client) {
    this.pusher.setWechatClient(channelId, client);
  }

  addRouteRule(rule) {
    this.router.addRule(rule);
  }

  setRouteRules(rules) {
    this.router.setRules(rules);
  }

  async handleInboundMessage(channel, rawData) {
    const message = normalizeMessage(channel, rawData);
    if (!message) {
      this.logger.warn("Failed to normalize message", { channel });
      return [];
    }

    this.logger.debug("Handling inbound message", {
      channel: message.channel,
      type: message.type,
      from: message.sender?.id,
      hasGroup: !!message.group
    });

    const handlers = [
      ...(this.messageHandlers.get(channel) || []),
      ...(this.messageHandlers.get("all") || [])
    ];

    for (const handler of handlers) {
      try {
        await handler(message);
      } catch (error) {
        this.logger.error("Message handler error", {
          channel,
          error: error.message
        });
      }
    }

    return this.router.route(message);
  }

  async sendMessage(options) {
    const { channel, target, content, type = "text" } = options;

    const message = {
      id: `msg_${Date.now()}`,
      channel: channel || ChannelType.PERSONAL_WECHAT,
      direction: "outbound",
      type,
      content,
      sender: {
        id: "system",
        name: "System"
      },
      receiver: {
        id: target?.id || "",
        name: target?.name || ""
      },
      timestamp: Date.now()
    };

    return this.pusher.push(target, message);
  }

  onMessage(channel, handler) {
    const key = channel || "all";

    if (!this.messageHandlers.has(key)) {
      this.messageHandlers.set(key, []);
    }

    this.messageHandlers.get(key).push(handler);
  }

  async processAIMessage(userId, channel, message, context = {}) {
    if (!this.aiHandler || !this.sessionManager) {
      return {
        success: false,
        error: "AI not initialized"
      };
    }

    try {
      const session = this.sessionManager.getActiveSession(userId, channel);
      const isWaitingParams = session && session.state === "waiting_params";

      const result = isWaitingParams
        ? await this.aiHandler.processParamInput(userId, channel, message, context)
        : await this.aiHandler.processMessage(userId, channel, message, context);

      if (result.executed && result.execResult) {
        await this.replyToUser(userId, channel, result.message, context);
      } else if (result.needMoreInfo) {
        await this.replyToUser(userId, channel, result.message, context);
      } else if (!result.hasCommand) {
        await this.replyToUser(userId, channel, result.message, context);
      }

      return result;
    } catch (error) {
      this.logger.error("AI message processing failed", {
        userId,
        error: error.message
      });

      return {
        success: false,
        error: error.message
      };
    }
  }

  async replyToUser(userId, channel, content, context = {}) {
    const channelMap = {
      personal_wechat: ChannelType.PERSONAL_WECHAT,
      enterprise_wechat: ChannelType.ENTERPRISE_WCHAT,
      official_account: ChannelType.OFFICIAL_ACCOUNT,
      feishu: ChannelType.FEISHU
    };

    const msgChannel = channelMap[channel] || ChannelType.PERSONAL_WECHAT;
    if (this.replyHandler) {
      await this.replyHandler(userId, content, msgChannel, context);
    }
  }

  setReplyHandler(handler) {
    this.replyHandler = handler;
  }

  async endAISession(userId, channel) {
    if (this.aiHandler) {
      await this.aiHandler.endSession(userId, channel);
    }
  }

  getAIStatus() {
    if (!this.aiHandler) {
      return { enabled: false };
    }

    return {
      enabled: true,
      handlerStatus: this.aiHandler.getStatus(),
      sessionStats: this.sessionManager ? this.sessionManager.getStats() : null,
      commandsCount: this.commandRegistry ? this.commandRegistry.getCommands().length : 0
    };
  }

  getSnapshot() {
    return {
      router: this.router.getSnapshot(),
      pusher: this.pusher.getSnapshot()
    };
  }
}

export default MessageCenter;
