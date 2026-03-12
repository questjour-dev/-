import crypto from "node:crypto";
import xml2js from "xml2js";

export class OfficialAccountCallbackVerifier {
  constructor(config) {
    this.config = config;
    this.token = config.token || "";
    this.appId = config.appId || "";
    this.encodingAesKey = config.encodingAesKey || "";
  }

  verifySignature(signature, timestamp, nonce) {
    const sorted = [this.token, timestamp, nonce].sort();
    const str = sorted.join("");
    const hash = crypto.createHash("sha1").update(str).digest("hex");
    return hash === signature;
  }

  async decryptMessage(encryptedMsg) {
    if (!this.encodingAesKey) {
      return null;
    }

    try {
      const aesKey = Buffer.from(`${this.encodingAesKey}=`, "base64");
      const decipher = crypto.createDecipheriv("aes-256-cbc", aesKey, aesKey.slice(0, 16));

      let decrypted = decipher.update(encryptedMsg, "base64", "utf8");
      decrypted += decipher.final("utf8");

      const content = decrypted.slice(20, -decrypted.slice(-16).readUInt32BE(0));
      const xml = content.slice(content.indexOf("<"));
      return xml2js.parseStringPromise(xml);
    } catch {
      return null;
    }
  }

  buildReplyMessage(message, content) {
    const timestamp = Math.floor(Date.now() / 1000);

    return `
      <xml>
        <ToUserName><![CDATA[${message.FromUserName}]]></ToUserName>
        <FromUserName><![CDATA[${message.ToUserName}]]></FromUserName>
        <CreateTime>${timestamp}</CreateTime>
        <MsgType><![CDATA[text]]></MsgType>
        <Content><![CDATA[${content}]]></Content>
      </xml>
    `;
  }
}

export class OfficialAccountClient {
  constructor(config, logger) {
    this.config = config;
    this.logger = logger.child({ component: "oa-client" });
    this.accessToken = null;
    this.tokenExpireAt = 0;
  }

  async getAccessToken() {
    if (this.accessToken && Date.now() < this.tokenExpireAt - 300000) {
      return this.accessToken;
    }

    const url = `https://api.weixin.qq.com/cgi-bin/token?grant_type=client_credential&appid=${this.config.appId}&secret=${this.config.appSecret}`;
    const response = await fetch(url);
    const data = await response.json();

    if (data.errcode) {
      throw new Error(`Failed to get access token: ${data.errmsg}`);
    }

    this.accessToken = data.access_token;
    this.tokenExpireAt = Date.now() + (data.expires_in || 7200) * 1000;

    this.logger.debug("Got access token");
    return this.accessToken;
  }

  async sendCustomerServiceMessage(openId, message) {
    const token = await this.getAccessToken();
    const url = `https://api.weixin.qq.com/cgi-bin/message/custom/send?access_token=${token}`;
    const body = {
      touser: openId,
      msgtype: message.type || "text",
      text: message.type === "text" ? { content: message.content } : undefined,
      image: message.type === "image" ? { media_id: message.mediaId } : undefined,
      voice: message.type === "voice" ? { media_id: message.mediaId } : undefined,
      video: message.type === "video"
        ? {
            media_id: message.mediaId,
            thumb_media_id: message.thumbMediaId,
            title: message.title,
            description: message.description
          }
        : undefined,
      news: message.type === "news" ? { articles: message.articles } : undefined,
      mpnews: message.type === "mpnews" ? { articles: message.articles } : undefined,
      wxcard: message.type === "wxcard" ? { card_id: message.cardId } : undefined
    };

    Object.keys(body).forEach((key) => {
      if (body[key] === undefined) {
        delete body[key];
      }
    });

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

    this.logger.debug("Sent customer service message", { openId });
    return data;
  }

  async sendText(openId, content) {
    return this.sendCustomerServiceMessage(openId, {
      type: "text",
      content
    });
  }

  async sendImage(openId, mediaId) {
    return this.sendCustomerServiceMessage(openId, {
      type: "image",
      mediaId
    });
  }

  async uploadMedia(type, filePath) {
    void type;
    void filePath;
    await this.getAccessToken();
    this.logger.warn("uploadMedia needs FormData implementation");
    throw new Error("uploadMedia not implemented - requires FormData");
  }

  async createMenu(buttons) {
    const token = await this.getAccessToken();
    const url = `https://api.weixin.qq.com/cgi-bin/menu/create?access_token=${token}`;

    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ button: buttons })
    });

    const data = await response.json();
    if (data.errcode !== 0) {
      throw new Error(`Failed to create menu: ${data.errmsg}`);
    }

    this.logger.debug("Created menu");
    return data;
  }

  async getUserInfo(openId) {
    const token = await this.getAccessToken();
    const url = `https://api.weixin.qq.com/cgi-bin/user/info?access_token=${token}&openid=${openId}&lang=zh_CN`;
    const response = await fetch(url);
    const data = await response.json();

    if (data.errcode) {
      throw new Error(`Failed to get user info: ${data.errmsg}`);
    }

    return data;
  }
}

export default {
  OfficialAccountCallbackVerifier,
  OfficialAccountClient
};
