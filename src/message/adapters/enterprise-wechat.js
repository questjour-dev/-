import crypto from "node:crypto";
import xml2js from "xml2js";

export class EnterpriseWechatCallbackVerifier {
  constructor(config) {
    this.config = config;
    this.token = config.token || "";
    this.encodingAesKey = config.encodingAesKey || "";
  }

  verifySignature(signature, timestamp, nonce) {
    const sorted = [this.token, timestamp, nonce].sort();
    const str = sorted.join("");
    const hash = crypto.createHash("sha1").update(str).digest("hex");
    return hash === signature;
  }

  decryptMessage(encryptedMsg) {
    if (!this.encodingAesKey) {
      return null;
    }

    try {
      const aesKey = Buffer.from(`${this.encodingAesKey}=`, "base64");
      const decipher = crypto.createDecipheriv("aes-256-cbc", aesKey, aesKey.slice(0, 16));
      let decrypted = decipher.update(encryptedMsg, "base64", "utf8");
      decrypted += decipher.final("utf8");

      const content = decrypted.slice(16, -decrypted.slice(-16).readUInt32BE(0));
      const xml = content.slice(content.indexOf("<"));
      return xml;
    } catch {
      return null;
    }
  }
}

export class EnterpriseWechatClient {
  constructor(config, logger) {
    this.config = config;
    this.logger = logger.child({ component: "wecom-client" });
    this.accessToken = null;
    this.tokenExpireAt = 0;
  }

  async getAccessToken() {
    if (this.accessToken && Date.now() < this.tokenExpireAt - 300000) {
      return this.accessToken;
    }

    const url = `https://qyapi.weixin.qq.com/cgi-bin/gettoken?corpid=${this.config.corpId}&corpsecret=${this.config.secret}`;
    const response = await fetch(url);
    const data = await response.json();

    if (data.errcode !== 0) {
      throw new Error(`Failed to get access token: ${data.errmsg}`);
    }

    this.accessToken = data.access_token;
    this.tokenExpireAt = Date.now() + (data.expires_in || 7200) * 1000;

    this.logger.debug("Got access token");
    return this.accessToken;
  }

  async sendMessage(userIds, content, agentId = null) {
    const token = await this.getAccessToken();
    const targetAgentId = agentId || this.config.agentId;
    const url = `https://qyapi.weixin.qq.com/cgi-bin/message/send?access_token=${token}`;
    const body = {
      touser: Array.isArray(userIds) ? userIds.join("|") : userIds,
      msgtype: "text",
      agentid: targetAgentId,
      text: {
        content
      }
    };

    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(body)
    });

    const data = await response.json();
    if (data.errcode !== 0) {
      throw new Error(`Failed to send message: ${data.errmsg}`);
    }

    this.logger.debug("Sent message to user(s)", { userIds });
    return data;
  }

  async sendGroupMessage(chatId, content) {
    const token = await this.getAccessToken();
    const url = `https://qyapi.weixin.qq.com/cgi-bin/appchat/send?access_token=${token}`;
    const body = {
      chatid: chatId,
      msgtype: "text",
      text: {
        content
      }
    };

    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(body)
    });

    const data = await response.json();
    if (data.errcode !== 0) {
      throw new Error(`Failed to send group message: ${data.errmsg}`);
    }

    this.logger.debug("Sent group message", { chatId });
    return data;
  }

  async createChat(name, userIds) {
    const token = await this.getAccessToken();
    const url = `https://qyapi.weixin.qq.com/cgi-bin/appchat/create?access_token=${token}`;
    const body = {
      name,
      owner: userIds[0],
      userlist: userIds
    };

    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(body)
    });

    const data = await response.json();
    if (data.errcode !== 0) {
      throw new Error(`Failed to create chat: ${data.errmsg}`);
    }

    this.logger.debug("Created chat", { chatId: data.chatid });
    return data.chatid;
  }

  async getChatList() {
    const token = await this.getAccessToken();
    const url = `https://qyapi.weixin.qq.com/cgi-bin/appchat/list?access_token=${token}`;
    const response = await fetch(url);
    const data = await response.json();

    if (data.errcode !== 0) {
      throw new Error(`Failed to get chat list: ${data.errmsg}`);
    }

    return data.chatid || [];
  }

  async parseCallbackRequest(query, body) {
    const { msg_signature, timestamp, nonce, echostr } = query;
    const verifier = new EnterpriseWechatCallbackVerifier(this.config);

    if (!verifier.verifySignature(msg_signature, timestamp, nonce)) {
      throw new Error("Invalid signature");
    }

    let content = echostr || body;
    if (!echostr && body?.encrypted) {
      content = verifier.decryptMessage(body.encrypted);
    }

    if (typeof content === "string" && content.includes("<")) {
      const parser = new xml2js.Parser({ explicitArray: false });
      return parser.parseStringPromise(content);
    }

    return content;
  }
}

export default {
  EnterpriseWechatCallbackVerifier,
  EnterpriseWechatClient
};
