/**
 * Supported inbound and outbound channels.
 */
export const ChannelType = {
  PERSONAL_WECHAT: "personal_wechat",
  ENTERPRISE_WCHAT: "enterprise_wechat",
  OFFICIAL_ACCOUNT: "official_account",
  FEISHU: "feishu"
};

/**
 * Message direction.
 */
export const MessageDirection = {
  INBOUND: "inbound",
  OUTBOUND: "outbound"
};

/**
 * Unified message content types.
 */
export const MessageType = {
  TEXT: "text",
  IMAGE: "image",
  VOICE: "voice",
  VIDEO: "video",
  FILE: "file",
  LINK: "link",
  LOCATION: "location"
};

/**
 * @typedef {Object} UnifiedMessage
 * @property {string} id
 * @property {ChannelType} channel
 * @property {MessageDirection} direction
 * @property {MessageType} type
 * @property {string} content
 * @property {{ id: string, name: string, avatar?: string }} sender
 * @property {{ id: string, name: string }} receiver
 * @property {{ id: string, name: string }} [group]
 * @property {Object} [extra]
 * @property {number} timestamp
 * @property {Object} [raw]
 */

/**
 * Route destinations supported by the message router.
 */
export const RouteTargetType = {
  LOCAL_AGENT: "local_agent",
  CLOUD: "cloud",
  SPECIFIC_GROUP: "specific_group",
  SPECIFIC_USER: "specific_user"
};

/**
 * @typedef {Object} RouteRule
 * @property {string} id
 * @property {string} name
 * @property {boolean} enabled
 * @property {Object} conditions
 * @property {ChannelType} [conditions.channel]
 * @property {string} [conditions.senderId]
 * @property {string} [conditions.groupId]
 * @property {string} [conditions.contentContains]
 * @property {RegExp} [conditions.contentRegex]
 * @property {boolean} [conditions.isGroup]
 * @property {string} [conditions.messageType]
 * @property {RouteTargetType} target.type
 * @property {Object} [target.config]
 * @property {number} [priority]
 * @property {boolean} [continue]
 */

export default {
  ChannelType,
  MessageDirection,
  MessageType,
  RouteTargetType
};
