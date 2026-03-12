import crypto from "node:crypto";

export class FeishuEventVerifier {
  constructor(config) {
    this.config = config;
    this.appSecret = config.appSecret || "";
  }

  verifySignature(signature, timestamp, body) {
    if (!this.appSecret) {
      return true;
    }

    const signString = `${timestamp}\n${body}`;
    const hmac = crypto.createHmac("sha256", this.appSecret);
    hmac.update(signString);
    const expectedSignature = hmac.digest("base64");

    const signatureBuffer = Buffer.from(signature || "");
    const expectedBuffer = Buffer.from(expectedSignature);
    if (signatureBuffer.length !== expectedBuffer.length) {
      return false;
    }

    return crypto.timingSafeEqual(signatureBuffer, expectedBuffer);
  }

  buildVerificationResponse(_url, verificationCode) {
    return {
      challenge: verificationCode
    };
  }
}

export class FeishuClient {
  constructor(config, logger) {
    this.config = config;
    this.logger = logger.child({ component: "feishu-client" });
    this.appId = config.appId || "";
    this.appSecret = config.appSecret || "";
    this.accessToken = null;
    this.tokenExpireAt = 0;
  }

  async getAccessToken() {
    if (this.accessToken && Date.now() < this.tokenExpireAt - 300000) {
      return this.accessToken;
    }

    const url = "https://open.feishu.cn/open-apis/auth/v3/tenant_access_token/internal";
    const body = {
      app_id: this.appId,
      app_secret: this.appSecret
    };

    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(body)
    });

    const data = await response.json();
    if (data.code !== 0) {
      throw new Error(`Failed to get access token: ${data.msg}`);
    }

    this.accessToken = data.tenant_access_token;
    this.tokenExpireAt = Date.now() + (data.expire || 7200) * 1000;

    this.logger.debug("Got Feishu access token");
    return this.accessToken;
  }

  async sendMessage(receiveId, receiveIdType, message) {
    const token = await this.getAccessToken();
    const url = `https://open.feishu.cn/open-apis/im/v1/messages?receive_id_type=${receiveIdType}`;
    const body = {
      receive_id: receiveId,
      msg_type: message.msg_type || "text",
      content: JSON.stringify(message.content || { text: "" })
    };

    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(body)
    });

    const data = await response.json();
    if (data.code !== 0) {
      throw new Error(`Failed to send message: ${data.msg}`);
    }

    this.logger.debug("Sent message", { receiveId, msgType: message.msg_type });
    return data;
  }

  async sendText(receiveId, receiveIdType, text) {
    return this.sendMessage(receiveId, receiveIdType, {
      msg_type: "text",
      content: {
        text
      }
    });
  }

  async sendRichText(receiveId, receiveIdType, content) {
    return this.sendMessage(receiveId, receiveIdType, {
      msg_type: "post",
      content: {
        post: {
          zh_cn: {
            title: "",
            content
          }
        }
      }
    });
  }

  async sendImage(receiveId, receiveIdType, imageKey) {
    return this.sendMessage(receiveId, receiveIdType, {
      msg_type: "image",
      content: {
        image_key: imageKey
      }
    });
  }

  async uploadImage(imageType, imagePath) {
    void imageType;
    void imagePath;
    await this.getAccessToken();
    this.logger.warn("uploadImage needs FormData implementation");
    throw new Error("uploadImage not implemented - requires FormData");
  }

  async replyMessage(messageId, message) {
    const token = await this.getAccessToken();
    const url = `https://open.feishu.cn/open-apis/im/v1/messages/${messageId}/reply`;
    const body = {
      msg_type: message.msg_type || "text",
      content: JSON.stringify(message.content || { text: "" })
    };

    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(body)
    });

    const data = await response.json();
    if (data.code !== 0) {
      throw new Error(`Failed to reply message: ${data.msg}`);
    }

    this.logger.debug("Replied to message", { messageId });
    return data;
  }

  async getUserInfo(userId, userIdType = "open_id") {
    const token = await this.getAccessToken();
    const url = `https://open.feishu.cn/open-apis/contact/v3/users/${userId}?user_id_type=${userIdType}`;

    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });

    const data = await response.json();
    if (data.code !== 0) {
      throw new Error(`Failed to get user info: ${data.msg}`);
    }

    return data.data;
  }

  async getChatInfo(chatId) {
    const token = await this.getAccessToken();
    const url = `https://open.feishu.cn/open-apis/im/v1/chats/${chatId}`;

    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });

    const data = await response.json();
    if (data.code !== 0) {
      throw new Error(`Failed to get chat info: ${data.msg}`);
    }

    return data.data;
  }

  async sendWebhookMessage(webhookUrl, message) {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(message)
    });

    const data = await response.json();
    if (data.code !== 0 && data.code !== "ok") {
      throw new Error(`Failed to send webhook message: ${data.msg || "Unknown error"}`);
    }

    this.logger.debug("Sent webhook message");
    return data;
  }

  async sendWebhookText(webhookUrl, text) {
    return this.sendWebhookMessage(webhookUrl, {
      msg_type: "text",
      content: {
        text
      }
    });
  }
}

export default {
  FeishuEventVerifier,
  FeishuClient
};
