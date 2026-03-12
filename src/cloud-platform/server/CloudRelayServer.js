import { randomUUID } from "node:crypto";
import { WebSocket, WebSocketServer } from "ws";

function parseBearerToken(headerValue) {
  const value = String(headerValue || "");
  if (!value.startsWith("Bearer ")) {
    return "";
  }

  return value.slice("Bearer ".length).trim();
}

export class CloudRelayServer {
  constructor(config, logger) {
    this.config = config;
    this.logger = logger.child({ component: "cloud-relay-server" });
    this.wss = null;
    this.bridgeSockets = new Map();
    this.eventHandler = null;
    this.pingTimer = null;
  }

  setEventHandler(handler) {
    this.eventHandler = handler;
  }

  async start() {
    this.wss = new WebSocketServer({
      host: this.config.bindHost,
      port: this.config.port,
      path: this.config.path
    });

    this.wss.on("connection", (socket, request) => {
      const token = parseBearerToken(request.headers.authorization);
      if (token !== this.config.sharedToken) {
        socket.close(4001, "unauthorized");
        return;
      }

      const remoteAddress = request.socket.remoteAddress || "";
      this.logger.info("Cloud relay socket opened", { remoteAddress });

      socket.on("message", async (buffer) => {
        try {
          const raw = buffer.toString("utf8");
          const preview = raw.length > 300 ? raw.slice(0, 300) + "…" : raw;
          this.logger.info("Cloud relay raw message", { remoteAddress, bridgeId: socket.bridgeId || "(none)", preview });
          await this.handleSocketMessage(socket, raw, remoteAddress);
        } catch (error) {
          this.logger.error("Failed to handle cloud relay payload", error);
        }
      });

      socket.on("close", (code, reasonBuffer) => {
        const reason = reasonBuffer?.toString?.("utf8") ?? "";
        const bridgeId = socket.bridgeId || "";
        if (bridgeId && this.bridgeSockets.get(bridgeId)?.socket === socket) {
          this.bridgeSockets.delete(bridgeId);
          this.emit("bridge_disconnected", {
            bridgeId,
            remoteAddress,
            code,
            reason
          });
        }

        this.logger.warn("Cloud relay socket closed", {
          bridgeId,
          remoteAddress,
          code,
          reason
        });
      });

      socket.on("error", (error) => {
        this.logger.error("Cloud relay socket error", error);
      });
    });

    await new Promise((resolve, reject) => {
      this.wss.once("listening", resolve);
      this.wss.once("error", reject);
    });

    this.startPingLoop();
    this.logger.info("Cloud relay server listening", {
      bindHost: this.config.bindHost,
      port: this.config.port,
      path: this.config.path
    });
  }

  async stop() {
    this.stopPingLoop();

    for (const entry of this.bridgeSockets.values()) {
      entry.socket.close(1000, "cloud relay shutting down");
    }

    this.bridgeSockets.clear();

    if (!this.wss) {
      return;
    }

    await new Promise((resolve) => this.wss.close(resolve));
    this.wss = null;
  }

  updateConfig(nextConfig) {
    const pingChanged = nextConfig.pingIntervalMs !== this.config.pingIntervalMs;
    this.config = nextConfig;

    if (pingChanged) {
      this.startPingLoop();
    }
  }

  sendCommandToBridge(bridgeId, command, data = {}) {
    const entry = this.bridgeSockets.get(bridgeId);
    if (!entry || entry.socket.readyState !== WebSocket.OPEN) {
      throw new Error(`Bridge ${bridgeId} is not connected`);
    }

    const commandId = randomUUID();
    entry.socket.send(
      JSON.stringify({
        op: "command",
        bridgeId,
        commandId,
        command,
        data
      })
    );

    return commandId;
  }

  startPingLoop() {
    this.stopPingLoop();

    this.pingTimer = setInterval(() => {
      for (const [bridgeId, entry] of this.bridgeSockets.entries()) {
        if (entry.socket.readyState !== WebSocket.OPEN) {
          continue;
        }

        entry.socket.send(
          JSON.stringify({
            op: "ping",
            bridgeId
          })
        );
      }
    }, this.config.pingIntervalMs);
  }

  stopPingLoop() {
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  isKnownBridge(bridgeId) {
    return this.config.knownBridges.some((item) => item.bridgeId === bridgeId);
  }

  async handleSocketMessage(socket, rawMessage, remoteAddress) {
    const message = JSON.parse(rawMessage);

    if (message.op === "hello") {
      const bridgeId = String(message.bridgeId || "").trim();
      if (!bridgeId) {
        socket.close(4002, "bridgeId is required");
        return;
      }

      if (!this.config.allowUnknownBridges && !this.isKnownBridge(bridgeId)) {
        socket.close(4003, "bridgeId is not allowed");
        return;
      }

      const previous = this.bridgeSockets.get(bridgeId);
      if (previous?.socket && previous.socket !== socket && previous.socket.readyState === WebSocket.OPEN) {
        previous.socket.close(1000, "replaced by new bridge session");
      }

      socket.bridgeId = bridgeId;
      this.bridgeSockets.set(bridgeId, {
        socket,
        remoteAddress,
        connectedAt: new Date().toISOString()
      });

      this.emit("bridge_connected", {
        bridgeId,
        remoteAddress,
        role: message.role || ""
      });
      return;
    }

    const bridgeId = socket.bridgeId || message.bridgeId;
    if (!bridgeId) {
      socket.close(4004, "bridge is not registered");
      return;
    }

    if (message.op === "pong") {
      this.emit("bridge_pong", {
        bridgeId,
        remoteAddress
      });
      return;
    }

    this.emit("bridge_message", {
      bridgeId,
      remoteAddress,
      message
    });
  }

  emit(type, payload) {
    if (typeof this.eventHandler === "function") {
      this.eventHandler(type, payload);
    }
  }
}
