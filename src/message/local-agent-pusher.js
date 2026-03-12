import { ChannelType, RouteTargetType } from "./types.js";
import { prepareMessageForQianxun } from "../utils/qianxun-text.js";

/**
 * Pushes routed messages to local-agent-backed channels.
 */
export class LocalAgentPusher {
  constructor(options = {}) {
    this.logger = options.logger || console;
    this.qianxunBridge = null;
    this.wechatClients = new Map();
    this.feishuClient = null;
    this.pushConfig = options.pushConfig || {
      defaultAccountWxid: ""
    };
  }

  setQianxunBridge(qianxunBridge) {
    this.qianxunBridge = qianxunBridge;
    this.logger.debug("Set Qianxun bridge for LocalAgentPusher");
  }

  setWechatClient(channelId, client) {
    this.wechatClients.set(channelId, client);
    this.logger.debug(`Set Wechat client for channel: ${channelId}`);
  }

  setFeishuClient(client) {
    this.feishuClient = client;
    this.logger.debug("Set Feishu client");
  }

  async pushToGroup(target, message) {
    const groupId = target.config?.groupId || target.groupId;
    const accountWxid = target.config?.accountWxid || this.pushConfig.defaultAccountWxid;

    if (!this.qianxunBridge) {
      throw new Error("Qianxun bridge not configured");
    }

    if (!groupId) {
      throw new Error("Target group ID is required");
    }

    let content = this.formatMessageForPush(message);
    content = prepareMessageForQianxun(content || "");

    try {
      const result = await this.qianxunBridge.callApi(
        "sendText",
        {
          wxid: groupId,
          msg: content
        },
        {
          accountWxid
        }
      );

      this.logger.debug("Pushed message to group via Qianxun", {
        groupId,
        messageId: message.id
      });

      return {
        success: true,
        result
      };
    } catch (error) {
      this.logger.error("Failed to push message to group", {
        groupId,
        error: error.message
      });
      throw error;
    }
  }

  async pushToUser(target, message) {
    const userId = target.config?.userId || target.userId;
    const accountWxid = target.config?.accountWxid || this.pushConfig.defaultAccountWxid;

    if (!this.qianxunBridge) {
      throw new Error("Qianxun bridge not configured");
    }

    if (!userId) {
      throw new Error("Target user ID is required");
    }

    let content = this.formatMessageForPush(message);
    content = prepareMessageForQianxun(content || "");

    try {
      const result = await this.qianxunBridge.callApi(
        "sendText",
        {
          wxid: userId,
          msg: content
        },
        {
          accountWxid
        }
      );

      this.logger.debug("Pushed message to user via Qianxun", {
        userId,
        messageId: message.id
      });

      return {
        success: true,
        result
      };
    } catch (error) {
      this.logger.error("Failed to push message to user", {
        userId,
        error: error.message
      });
      throw error;
    }
  }

  async pushViaEnterpriseWechat(target, message) {
    const channelId = target.config?.channelId || "default";
    const client = this.wechatClients.get(channelId);

    if (!client) {
      throw new Error(`Enterprise Wechat client not found: ${channelId}`);
    }

    const content = this.formatMessageForPush(message);

    if (target.config?.chatId) {
      return client.sendGroupMessage(target.config.chatId, content);
    }

    if (target.config?.userIds) {
      return client.sendMessage(target.config.userIds, content);
    }

    throw new Error("Invalid Enterprise Wechat target config");
  }

  async pushViaFeishu(target, message) {
    if (!this.feishuClient) {
      throw new Error("Feishu client not configured");
    }

    const receiveId = target.config?.receiveId;
    const receiveIdType = target.config?.receiveIdType || "chat_id";

    if (!receiveId) {
      throw new Error("Feishu receive ID is required");
    }

    const content = this.formatMessageForPush(message);
    return this.feishuClient.sendText(receiveId, receiveIdType, content);
  }

  async pushViaFeishuWebhook(target, message) {
    const webhookUrl = target.config?.webhookUrl;

    if (!webhookUrl) {
      throw new Error("Feishu webhook URL is required");
    }

    if (!this.feishuClient) {
      throw new Error("Feishu client not configured");
    }

    const content = this.formatMessageForPush(message);
    return this.feishuClient.sendWebhookText(webhookUrl, content);
  }

  formatMessageForPush(message) {
    const parts = [];
    const channelNames = {
      [ChannelType.PERSONAL_WECHAT]: "Personal WeChat",
      [ChannelType.ENTERPRISE_WCHAT]: "Enterprise WeChat",
      [ChannelType.OFFICIAL_ACCOUNT]: "Official Account",
      [ChannelType.FEISHU]: "Feishu"
    };
    const channelName = channelNames[message.channel] || message.channel;

    if (message.group) {
      parts.push(`[${message.group.name || message.group.id}] `);
    }

    if (message.sender?.name) {
      parts.push(`${message.sender.name}: `);
    }

    parts.push(message.content);

    const time = new Date(message.timestamp).toLocaleString("zh-CN");
    parts.push(`\n\n${time} Source: ${channelName}`);

    return parts.join("");
  }

  async push(target, message) {
    const targetType = target.type;

    switch (targetType) {
      case RouteTargetType.SPECIFIC_GROUP:
        return this.pushToGroup(target, message);
      case RouteTargetType.SPECIFIC_USER:
        return this.pushToUser(target, message);
      case "enterprise_wechat":
        return this.pushViaEnterpriseWechat(target, message);
      case "feishu":
        return this.pushViaFeishu(target, message);
      case "feishu_webhook":
        return this.pushViaFeishuWebhook(target, message);
      default:
        throw new Error(`Unknown push target type: ${targetType}`);
    }
  }

  getSnapshot() {
    return {
      qianxunConnected: this.qianxunBridge?.getSnapshot?.()?.connected || false,
      wechatClientsCount: this.wechatClients.size,
      feishuConfigured: !!this.feishuClient,
      defaultAccountWxid: this.pushConfig.defaultAccountWxid
    };
  }
}

export default LocalAgentPusher;
