import { randomUUID } from "node:crypto";
import { WebSocket, WebSocketServer } from "ws";
import { serializeMsgValueForJson } from "../utils/qianxun-text.js";

function rejectPendingRequests(pendingRequests, error) {
  for (const pending of pendingRequests.values()) {
    clearTimeout(pending.timer);
    pending.reject(error);
  }

  pendingRequests.clear();
}

export class QianxunBridgeServer {
  constructor(config, logger) {
    this.config = config;
    this.logger = logger.child({ component: "qianxun-server" });
    this.wss = null;
    this.socket = null;
    this.pendingRequests = new Map();
    this.eventHandler = null;
    this.primaryAccountWxid = config.accountWxid || null;
    this.state = {
      connected: false,
      remoteAddress: "",
      connectedAt: "",
      disconnectedAt: "",
      lastMessageAt: "",
      lastApiRequestAt: "",
      lastApiResponseAt: ""
    };
  }

  setEventHandler(handler) {
    this.eventHandler = handler;
  }

  setPrimaryAccountWxid(wxid) {
    if (wxid) {
      this.primaryAccountWxid = wxid;
    }
  }

  getPrimaryAccountWxid() {
    return this.primaryAccountWxid || null;
  }

  getSnapshot() {
    return {
      ...this.state,
      primaryAccountWxid: this.getPrimaryAccountWxid()
    };
  }

  async start() {
    this.wss = new WebSocketServer({
      host: this.config.bindHost,
      port: this.config.port,
      path: this.config.path
    });

    this.wss.on("connection", (socket, request) => {
      if (this.socket && this.socket.readyState === WebSocket.OPEN) {
        this.logger.warn("Replacing existing Qianxun connection", {
          remoteAddress: request.socket.remoteAddress
        });
        this.socket.close(1000, "replaced by new Qianxun connection");
      }

      this.socket = socket;
      this.state.connected = true;
      this.state.remoteAddress = request.socket.remoteAddress || "";
      this.state.connectedAt = new Date().toISOString();
      this.logger.info("Qianxun reverse WebSocket connected", {
        remoteAddress: request.socket.remoteAddress
      });

      socket.on("message", async (buffer) => {
        try {
          await this.handleSocketMessage(buffer.toString("utf8"));
        } catch (error) {
          this.logger.error("Failed to handle Qianxun payload", error);
        }
      });

      socket.on("close", (code, reasonBuffer) => {
        const reason = reasonBuffer?.toString?.("utf8") ?? "";
        this.logger.warn("Qianxun reverse WebSocket disconnected", { code, reason });

        if (this.socket === socket) {
          this.socket = null;
        }

        this.state.connected = false;
        this.state.disconnectedAt = new Date().toISOString();

        rejectPendingRequests(this.pendingRequests, new Error("Qianxun reverse WebSocket disconnected"));
      });

      socket.on("error", (error) => {
        this.logger.error("Qianxun reverse WebSocket error", error);
      });
    });

    await new Promise((resolve, reject) => {
      this.wss.once("listening", resolve);
      this.wss.once("error", reject);
    });

    this.logger.info("Qianxun reverse WebSocket server listening", {
      bindHost: this.config.bindHost,
      port: this.config.port,
      path: this.config.path
    });
  }

  async stop() {
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      this.socket.close(1000, "bridge shutting down");
    }

    rejectPendingRequests(this.pendingRequests, new Error("Bridge shutting down"));

    if (this.wss) {
      await new Promise((resolve) => this.wss.close(resolve));
      this.wss = null;
    }
  }

  async callApi(type, data, options = {}) {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) {
      throw new Error("Qianxun reverse WebSocket is not connected");
    }

    const accountWxid = options.accountWxid || this.getPrimaryAccountWxid();
    if (!accountWxid) {
      throw new Error("No active WeChat account wxid is known yet");
    }

    const requestId = options.requestId || randomUUID();
    const payload = {
      type,
      data,
      requestId,
      wxid: accountWxid,
      safekey: this.config.safekey
    };
    this.state.lastApiRequestAt = new Date().toISOString();

    this.logger.debug("Qianxun API call", { type, data, accountWxid, requestId });

    const resultPromise = new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pendingRequests.delete(requestId);
        reject(new Error(`Qianxun API timeout for ${type}`));
      }, this.config.requestTimeoutMs);

      this.pendingRequests.set(requestId, {
        resolve,
        reject,
        timer
      });
    });

    try {
      let wire;
      const hasMsgEncoded = data?.msgEncoded !== undefined;
      const msgInner = hasMsgEncoded ? data.msgEncoded : (data?.msg !== undefined ? serializeMsgValueForJson(data.msg) : undefined);
      if (type === "sendText" && msgInner !== undefined) {
        wire =
          '{"type":"sendText","data":{"wxid":' +
          JSON.stringify(data.wxid) +
          ',"msg":"' +
          msgInner +
          '"},"requestId":' +
          JSON.stringify(requestId) +
          ',"wxid":' +
          JSON.stringify(accountWxid) +
          ',"safekey":' +
          JSON.stringify(this.config.safekey) +
          "}";
      } else if (type === "sendReferText" && msgInner !== undefined && data?.msgId) {
        wire =
          '{"type":"sendReferText","data":{"wxid":' +
          JSON.stringify(data.wxid) +
          ',"msg":"' +
          msgInner +
          '","msgId":' +
          JSON.stringify(String(data.msgId)) +
          '},"requestId":' +
          JSON.stringify(requestId) +
          ',"wxid":' +
          JSON.stringify(accountWxid) +
          ',"safekey":' +
          JSON.stringify(this.config.safekey) +
          "}";
      } else {
        wire = JSON.stringify(payload);
      }
      this.socket.send(wire);
    } catch (error) {
      const pending = this.pendingRequests.get(requestId);
      if (pending) {
        clearTimeout(pending.timer);
        this.pendingRequests.delete(requestId);
        pending.reject(error);
      }
    }

    return resultPromise;
  }

  async handleSocketMessage(rawMessage) {
    let payload;

    try {
      payload = JSON.parse(rawMessage);
    } catch (error) {
      throw new Error(`Invalid JSON from Qianxun: ${error.message}`);
    }

    const discoveredWxid = payload?.data?.wxid || payload?.wxid || null;
    if (discoveredWxid) {
      this.setPrimaryAccountWxid(discoveredWxid);
    }

    this.state.lastMessageAt = new Date().toISOString();

    if (payload.requestId && this.pendingRequests.has(payload.requestId)) {
      const pending = this.pendingRequests.get(payload.requestId);
      this.pendingRequests.delete(payload.requestId);
      clearTimeout(pending.timer);
      this.state.lastApiResponseAt = new Date().toISOString();

      this.logger.debug("Qianxun API response", { requestId: payload.requestId, code: payload.code, msg: payload.msg });

      if (payload.code && Number(payload.code) >= 400) {
        pending.reject(new Error(payload.msg || `Qianxun API returned code ${payload.code}`));
        return;
      }

      pending.resolve(payload);
      return;
    }

    if (typeof this.eventHandler === "function") {
      await this.eventHandler(payload);
    }
  }
}
