import { randomUUID } from "node:crypto";
import { ChannelType, MessageDirection, MessageType } from "./types.js";

/**
 */
function generateMessageId() {
  return `msg_${Date.now()}_${randomUUID().slice(0, 8)}`;
}

/**
 * @returns {import('./types.js').UnifiedMessage|null}
 */
export function normalizePersonalWechatEvent(event) {
  if (!event) {
    return null;
  }

  const isGroup = event.type === "group" || event.data?.roomid;
  const groupWxid = event.data?.roomid || event.data?.groupWxid || "";
  const senderWxid = event.data?.wxid || event.data?.fromWxid || "";
  const content = event.data?.msg || event.data?.content || "";

  let messageType = MessageType.TEXT;
  if (event.data?.msgtype === "image") {
    messageType = MessageType.IMAGE;
  } else if (event.data?.msgtype === "voice") {
    messageType = MessageType.VOICE;
  } else if (event.data?.msgtype === "video") {
    messageType = MessageType.VIDEO;
  } else if (event.data?.msgtype === "file") {
    messageType = MessageType.FILE;
  }

  return {
    id: generateMessageId(),
    channel: ChannelType.PERSONAL_WECHAT,
    direction: MessageDirection.INBOUND,
    type: messageType,
    content: content,
    sender: {
      id: senderWxid,
      name: event.data?.nickname || senderWxid,
      avatar: ""
    },
    receiver: {
      id: event.data?.robot_wxid || "",
      name: ""
    },
    group: isGroup
      ? {
          id: groupWxid,
          name: event.data?.roomname || groupWxid
        }
      : undefined,
    extra: {
      msgId: event.data?.msgId || event.data?.msgid || "",
      createTime: event.data?.createTime || Date.now()
    },
    timestamp: Date.now(),
    raw: event
  };
}

/**
 * @returns {import('./types.js').UnifiedMessage|null}
 */
export function normalizeEnterpriseWechatCallback(callback) {
  if (!callback || !callback.xml) {
    return null;
  }

  const xml = callback.xml;
  const msgType = xml.MsgType?.[0] || "text";

  let messageType = MessageType.TEXT;
  switch (msgType) {
    case "image":
      messageType = MessageType.IMAGE;
      break;
    case "voice":
      messageType = MessageType.VOICE;
      break;
    case "video":
      messageType = MessageType.VIDEO;
      break;
    case "file":
      messageType = MessageType.FILE;
      break;
    case "link":
      messageType = MessageType.LINK;
      break;
    case "location":
      messageType = MessageType.LOCATION;
      break;
    default:
      messageType = MessageType.TEXT;
  }

  const isGroup = msgType === "event" || xml.Event?.[0] === "enter_agent" || xml.ChatId;

  return {
    id: generateMessageId(),
    channel: ChannelType.ENTERPRISE_WCHAT,
    direction: MessageDirection.INBOUND,
    type: messageType,
    content: xml.Content?.[0] || xml.Content || "",
    sender: {
      id: xml.FromUserName?.[0] || "",
      name: xml.FromUserName?.[0] || ""
    },
    receiver: {
      id: xml.ToUserName?.[0] || "",
      name: xml.ToUserName?.[0] || ""
    },
    group: isGroup
      ? {
          id: xml.ChatId?.[0] || xml.GroupId?.[0] || "",
          name: xml.GroupId?.[0] || ""
        }
      : undefined,
    extra: {
      msgId: xml.MsgId?.[0] || "",
      createTime: parseInt(xml.CreateTime?.[0] || "0", 10) * 1000,
      agentId: xml.AgentID?.[0] || "",
      event: xml.Event?.[0] || "",
      eventKey: xml.EventKey?.[0] || ""
    },
    timestamp: parseInt(xml.CreateTime?.[0] || "0", 10) * 1000 || Date.now(),
    raw: callback
  };
}

/**
 */
export function normalizeOfficialAccountCallback(callback) {
  if (!callback || !callback.xml) {
    return null;
  }

  const xml = callback.xml;
  const msgType = xml.MsgType?.[0] || "text";

  let messageType = MessageType.TEXT;
  switch (msgType) {
    case "image":
      messageType = MessageType.IMAGE;
      break;
    case "voice":
      messageType = MessageType.VOICE;
      break;
    case "video":
      messageType = MessageType.VIDEO;
      break;
    case "shortvideo":
      messageType = MessageType.VIDEO;
      break;
    case "file":
      messageType = MessageType.FILE;
      break;
    case "link":
      messageType = MessageType.LINK;
      break;
    case "location":
      messageType = MessageType.LOCATION;
      break;
    default:
      messageType = MessageType.TEXT;
  }

  return {
    id: generateMessageId(),
    channel: ChannelType.OFFICIAL_ACCOUNT,
    direction: MessageDirection.INBOUND,
    type: messageType,
    content: xml.Content?.[0] || xml.Content || "",
    sender: {
      id: xml.FromUserName?.[0] || "",
      name: xml.FromUserName?.[0] || ""
    },
    receiver: {
      id: xml.ToUserName?.[0] || "",
      name: xml.ToUserName?.[0] || ""
    },
    group: undefined,
    extra: {
      msgId: xml.MsgId?.[0] || "",
      createTime: parseInt(xml.CreateTime?.[0] || "0", 10) * 1000,
      event: xml.Event?.[0] || "",
      eventKey: xml.EventKey?.[0] || ""
    },
    timestamp: parseInt(xml.CreateTime?.[0] || "0", 10) * 1000 || Date.now(),
    raw: callback
  };
}

/**
 * @returns {import('./types.js').UnifiedMessage|null}
 */
export function normalizeFeishuEvent(event) {
  if (!event) {
    return null;
  }

  const eventType = event.type || "";
  const chatId = event.chat_id || event.schema || "";
  const senderId = event.operator_id?.operator_id || event.user_id || "";

  if (eventType === "im.message.received" || eventType === "im.message") {
    const message = event.message || event;
    const msgType = message.msg_type || "text";

    let messageType = MessageType.TEXT;
    switch (msgType) {
      case "image":
        messageType = MessageType.IMAGE;
        break;
      case "voice":
        messageType = MessageType.VOICE;
        break;
      case "video":
        messageType = MessageType.VIDEO;
        break;
      case "file":
        messageType = MessageType.FILE;
        break;
      case "share_card":
        messageType = MessageType.LINK;
        break;
      default:
        messageType = MessageType.TEXT;
    }

    const content = message.content || {};
    let textContent = "";
    if (typeof content === "string") {
      try {
        const parsed = JSON.parse(content);
        textContent = parsed.text || "";
      } catch {
        textContent = content;
      }
    } else if (content.text) {
      textContent = content.text;
    }

    return {
      id: message.message_id || generateMessageId(),
      channel: ChannelType.FEISHU,
      direction: MessageDirection.INBOUND,
      type: messageType,
      content: textContent,
      sender: {
        id: senderId,
        name: event.sender_id?.operator_id?.name || senderId
      },
      receiver: {
        id: chatId,
        name: ""
      },
      group: chatId
        ? {
            id: chatId,
            name: ""
          }
        : undefined,
      extra: {
        msgType: msgType,
        chatType: event.chat_type || "",
        rootId: message.root_id || "",
        parentId: message.parent_id || ""
      },
      timestamp: Date.now(),
      raw: event
    };
  }

  return {
    id: generateMessageId(),
    channel: ChannelType.FEISHU,
    direction: MessageDirection.INBOUND,
    type: MessageType.TEXT,
    content: JSON.stringify(event),
    sender: {
      id: senderId,
      name: ""
    },
    receiver: {
      id: chatId,
      name: ""
    },
    group: chatId
      ? {
          id: chatId,
          name: ""
        }
      : undefined,
    extra: {
      eventType: eventType
    },
    timestamp: Date.now(),
    raw: event
  };
}

/**
 * @returns {import('./types.js').UnifiedMessage|null}
 */
export function normalizeMessage(channel, rawData) {
  switch (channel) {
    case ChannelType.PERSONAL_WECHAT:
      return normalizePersonalWechatEvent(rawData);
    case ChannelType.ENTERPRISE_WCHAT:
      return normalizeEnterpriseWechatCallback(rawData);
    case ChannelType.OFFICIAL_ACCOUNT:
      return normalizeOfficialAccountCallback(rawData);
    case ChannelType.FEISHU:
      return normalizeFeishuEvent(rawData);
    default:
      return null;
  }
}

/**
 * @returns {Object}
 */
export function createOutboundMessage(options) {
  const { channel, receiverId, receiverName, content, type = MessageType.TEXT, extra = {} } = options;

  return {
    id: generateMessageId(),
    channel: channel || ChannelType.PERSONAL_WECHAT,
    direction: MessageDirection.OUTBOUND,
    type,
    content,
    sender: {
      id: "",
      name: "System"
    },
    receiver: {
      id: receiverId,
      name: receiverName || receiverId
    },
    group: undefined,
    extra,
    timestamp: Date.now()
  };
}
