import { createHash } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { WebSocket } from "ws";

function hasPlaceholderConfig(config) {
  const url = String(config.url || "").trim();
  const token = String(config.authToken || "").trim();

  if (!url || !token) {
    return true;
  }

  return (
    url.includes("example.com") ||
    token.startsWith("replace-with-")
  );
}

function normalizeForHash(value) {
  if (Array.isArray(value)) {
    return value.map((item) => normalizeForHash(item));
  }

  if (value && typeof value === "object") {
    return Object.keys(value)
      .sort()
      .reduce((result, key) => {
        result[key] = normalizeForHash(value[key]);
        return result;
      }, {});
  }

  return value ?? null;
}

function hashPayload(payload) {
  return createHash("sha1")
    .update(JSON.stringify(normalizeForHash(payload ?? null)))
    .digest("hex")
    .slice(0, 12);
}

class MessageCache {
  constructor(ttlMs = 60000, maxSize = 1000) {
    this.cache = new Map();
    this.ttlMs = ttlMs;
    this.maxSize = maxSize;
  }

  set(key, value) {
    if (this.cache.size >= this.maxSize) {
      const firstKey = this.cache.keys().next().value;
      this.cache.delete(firstKey);
    }

    this.cache.set(key, {
      value,
      expiresAt: Date.now() + this.ttlMs
    });
  }

  has(key) {
    const entry = this.cache.get(key);
    if (!entry) {
      return false;
    }

    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return false;
    }

    return true;
  }

  clear() {
    this.cache.clear();
  }
}

class RateLimiter {
  constructor(maxRequests, windowMs) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
    this.requests = [];
  }

  tryAcquire() {
    const now = Date.now();
    this.requests = this.requests.filter((time) => now - time < this.windowMs);

    if (this.requests.length >= this.maxRequests) {
      return false;
    }

    this.requests.push(now);
    return true;
  }

  getWaitTime() {
    if (this.requests.length === 0) {
      return 0;
    }

    const oldestRequest = this.requests[0];
    const waitTime = this.windowMs - (Date.now() - oldestRequest);
    return Math.max(0, waitTime);
  }
}

class CircuitBreaker {
  constructor(failureThreshold = 5, resetTimeoutMs = 30000) {
    this.failureThreshold = failureThreshold;
    this.resetTimeoutMs = resetTimeoutMs;
    this.failureCount = 0;
    this.lastFailureTime = 0;
    this.state = "closed";
  }

  recordFailure() {
    this.failureCount += 1;
    this.lastFailureTime = Date.now();

    if (this.failureCount >= this.failureThreshold) {
      this.state = "open";
      this.logger?.info("Circuit breaker opened", {
        failureCount: this.failureCount,
        threshold: this.failureThreshold
      });
    }
  }

  recordSuccess() {
    if (this.state === "half-open") {
      this.reset();
    }
  }

  canAttempt() {
    if (this.state === "closed") {
      return true;
    }

    if (this.state === "open") {
      if (Date.now() - this.lastFailureTime > this.resetTimeoutMs) {
        this.state = "half-open";
        this.logger?.info("Circuit breaker half-open, allowing test request");
        return true;
      }

      return false;
    }

    return true;
  }

  reset() {
    this.failureCount = 0;
    this.state = "closed";
    this.logger?.info("Circuit breaker reset");
  }

  getState() {
    return {
      state: this.state,
      failureCount: this.failureCount,
      lastFailureTime: this.lastFailureTime
    };
  }
}

export class CloudRelayClient {
  constructor(config, logger) {
    this.config = config;
    this.logger = logger.child({ component: "cloud-relay" });
    this.ws = null;
    this.queue = [];
    this.commandHandler = null;
    this.connectionStateHandler = null;
    this.stopped = false;
    this.reconnectDelayMs = config.reconnectBaseMs;
    this.reconnectAttempt = 0;
    this.pingTimer = null;
    this.flushTimer = null;
    this.disabledReason = null;
    this.pendingDeduplicationKeys = new Set();

    this.circuitBreaker = new CircuitBreaker(5, 30000);
    this.circuitBreaker.logger = this.logger;

    this.messageCache = new MessageCache(
      config.messageCacheTtlMs || 60000,
      config.messageCacheMaxSize || 1000
    );

    this.rateLimiter = new RateLimiter(
      config.maxRequestsPerWindow || 100,
      config.rateLimitWindowMs || 10000
    );

    this.state = {
      connected: false,
      connectedAt: "",
      disconnectedAt: "",
      lastMessageAt: "",
      lastOutboundAt: "",
      queueLength: 0,
      messagesDeduplicated: 0,
      rateLimited: 0
    };
  }

  setCommandHandler(handler) {
    this.commandHandler = handler;
  }

  setConnectionStateHandler(handler) {
    this.connectionStateHandler = handler;
  }

  notifyConnectionState(connected) {
    if (typeof this.connectionStateHandler === "function") {
      this.connectionStateHandler({
        connected,
        snapshot: this.getSnapshot()
      });
    }
  }

  async start() {
    this.stopped = false;
    if (hasPlaceholderConfig(this.config)) {
      this.disabledReason = "Cloud relay is not configured yet";
      this.state.connected = false;
      this.state.disconnectedAt = new Date().toISOString();
      this.state.queueLength = 0;
      this.logger.warn("Cloud relay disabled until configuration is filled", {
        url: this.config.url
      });
      return;
    }

    this.disabledReason = null;
    await this.connect();
  }

  async stop() {
    this.stopped = true;
    this.stopPingLoop();
    this.stopFlushLoop();

    if (this.ws) {
      this.ws.close(1000, "bridge shutting down");
      this.ws = null;
    }

    this.state.connected = false;
    this.state.disconnectedAt = new Date().toISOString();
  }

  async drain(timeoutMs = 5000) {
    this.stopped = true;
    this.stopPingLoop();
    this.stopFlushLoop();

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      const startTime = Date.now();
      while (this.queue.length > 0 && Date.now() - startTime < timeoutMs) {
        await new Promise((resolve) => setTimeout(resolve, 100));
      }

      this.ws.close(1000, "bridge draining completed");
      this.ws = null;
    }

    this.state.connected = false;
    this.state.disconnectedAt = new Date().toISOString();

    this.logger.info("Cloud relay drained", {
      remainingQueueLength: this.queue.length
    });
  }

  getSnapshot() {
    return {
      ...this.state,
      url: this.config.url,
      reconnectDelayMs: this.reconnectDelayMs,
      disabledReason: this.disabledReason
    };
  }

  async connect() {
    if (this.stopped) {
      return;
    }

    this.logger.info("Connecting to cloud relay", { url: this.config.url });

    const ws = new WebSocket(this.config.url, {
      headers: {
        Authorization: `Bearer ${this.config.authToken}`
      }
    });

    this.ws = ws;

    ws.on("open", () => {
      this.logger.info("Connected to cloud relay");
      this.messageCache.clear();
      this.reconnectDelayMs = this.config.reconnectBaseMs;
      this.resetRetryCount();
      this.state.connected = true;
      this.state.connectedAt = new Date().toISOString();
      this.state.disconnectedAt = "";
      this.sendEnvelope({
        op: "hello",
        role: "local_bridge",
        bridgeId: this.config.bridgeId
      });
      this.flushQueue();
      this.startPingLoop();
      this.notifyConnectionState(true);
    });

    ws.on("message", async (buffer) => {
      try {
        this.state.lastMessageAt = new Date().toISOString();
        await this.handleIncomingMessage(buffer.toString("utf8"));
      } catch (error) {
        this.logger.error("Failed to handle cloud message", error);
      }
    });

    ws.on("close", async (code, reasonBuffer) => {
      const reason = reasonBuffer?.toString?.("utf8") ?? "";
      this.logger.warn("Cloud relay disconnected", { code, reason });
      this.stopPingLoop();
      this.stopFlushLoop();
      this.state.connected = false;
      this.state.disconnectedAt = new Date().toISOString();
      this.notifyConnectionState(false);

      if (this.stopped || this.ws !== ws) {
        return;
      }

      await this.scheduleReconnect();
    });

    ws.on("error", (error) => {
      this.logger.error("Cloud relay socket error", error);
    });
  }

  async scheduleReconnect() {
    const waitMs = this.calculateRetryDelay();
    this.reconnectDelayMs = Math.min(this.reconnectDelayMs * 2, this.config.reconnectMaxMs);
    this.logger.info("Scheduling cloud relay reconnect", {
      waitMs,
      attempt: this.reconnectAttempt || 1,
      maxDelay: this.config.reconnectMaxMs
    });
    await delay(waitMs);
    await this.connect();
  }

  calculateRetryDelay() {
    const baseDelay = this.reconnectDelayMs;
    const maxDelay = this.config.reconnectMaxMs || 30000;
    const jitter = 0.5 + Math.random();
    const delayWithJitter = Math.min(baseDelay * jitter, maxDelay);

    this.reconnectAttempt = (this.reconnectAttempt || 0) + 1;

    if (this.reconnectAttempt > 5) {
      const extraDelay = Math.min((this.reconnectAttempt - 5) * 1000, 10000);
      return delayWithJitter + extraDelay;
    }

    return delayWithJitter;
  }

  resetRetryCount() {
    if (this.reconnectAttempt > 0) {
      this.logger.info("Resetting retry count after successful connection", {
        previousAttempts: this.reconnectAttempt
      });
    }
    this.reconnectAttempt = 0;
  }

  startPingLoop() {
    this.stopPingLoop();
    this.pingTimer = setInterval(() => {
      if (this.ws?.readyState === WebSocket.OPEN) {
        this.ws.ping();
      }
    }, this.config.pingIntervalMs);
  }

  stopPingLoop() {
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  stopFlushLoop() {
    if (this.flushTimer) {
      clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }
  }

  scheduleFlush(waitMs = 0) {
    if (this.flushTimer || this.stopped) {
      return;
    }

    this.flushTimer = setTimeout(() => {
      this.flushTimer = null;
      this.flushQueue();
    }, Math.max(0, waitMs));
  }

  sendStatus(status, payload = {}) {
    this.sendEnvelope({
      op: "status",
      status,
      payload
    });
  }

  sendEvent(eventType, payload) {
    this.sendEnvelope({
      op: "event",
      eventType,
      payload
    });
  }

  sendCommandResult(commandId, success, payload) {
    this.sendEnvelope({
      op: "command_result",
      commandId,
      success,
      payload
    });
  }

  sendEnvelope(envelope) {
    if (this.disabledReason) {
      return;
    }

    const message = JSON.stringify({
      bridgeId: this.config.bridgeId,
      ...envelope
    });

    const deduplicationKey = this.generateDeduplicationKey(envelope);
    if (deduplicationKey && this.isDuplicate(deduplicationKey)) {
      this.state.messagesDeduplicated = (this.state.messagesDeduplicated || 0) + 1;
      this.logger.debug("Message deduplicated", { key: deduplicationKey });
      return;
    }

    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      this.enqueueMessage(message, deduplicationKey);
      return;
    }

    if (this.queue.length > 0) {
      this.enqueueMessage(message, deduplicationKey);
      this.flushQueue();
      return;
    }

    if (!this.rateLimiter.tryAcquire()) {
      const waitTime = this.rateLimiter.getWaitTime();
      this.state.rateLimited = (this.state.rateLimited || 0) + 1;
      this.logger.warn("Rate limited, message queued", {
        waitTime,
        queueLength: this.queue.length
      });
      this.enqueueMessage(message, deduplicationKey);
      this.scheduleFlush(waitTime);
      return;
    }

    this.sendRawMessage(message, deduplicationKey);
  }

  generateDeduplicationKey(envelope) {
    if (envelope.op === "event") {
      const payload = envelope.payload || {};
      const messageId = payload.messageId || payload.msgId;

      if (!envelope.eventType || !messageId) {
        return null;
      }

      return `event:${envelope.eventType}:${messageId}`;
    }

    if (envelope.op === "status") {
      if (!envelope.status) {
        return null;
      }

      return `status:${envelope.status}:${hashPayload(envelope.payload || {})}`;
    }

    return null;
  }

  isDuplicate(deduplicationKey) {
    return (
      this.pendingDeduplicationKeys.has(deduplicationKey) ||
      this.messageCache.has(deduplicationKey)
    );
  }

  flushQueue() {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      this.state.queueLength = this.queue.length;
      return;
    }

    while (this.queue.length > 0) {
      if (!this.rateLimiter.tryAcquire()) {
        const waitTime = this.rateLimiter.getWaitTime();
        this.state.rateLimited = (this.state.rateLimited || 0) + 1;
        this.scheduleFlush(waitTime);
        break;
      }

      const entry = this.queue.shift();
      this.sendRawMessage(entry.message, entry.deduplicationKey);
    }

    this.state.queueLength = this.queue.length;
  }

  enqueueMessage(message, deduplicationKey) {
    if (this.queue.length >= this.config.queueLimit) {
      const droppedEntry = this.queue.shift();
      if (droppedEntry?.deduplicationKey) {
        this.pendingDeduplicationKeys.delete(droppedEntry.deduplicationKey);
      }
      this.logger.warn("Cloud relay queue full, dropping oldest message");
    }

    this.queue.push({ message, deduplicationKey });
    if (deduplicationKey) {
      this.pendingDeduplicationKeys.add(deduplicationKey);
    }
    this.state.queueLength = this.queue.length;
  }

  sendRawMessage(message, deduplicationKey) {
    this.state.lastOutboundAt = new Date().toISOString();
    this.ws.send(message);

    if (deduplicationKey) {
      this.pendingDeduplicationKeys.delete(deduplicationKey);
      this.messageCache.set(deduplicationKey, true);
    }
  }

  async handleIncomingMessage(rawMessage) {
    const message = JSON.parse(rawMessage);

    if (message.op === "ping") {
      this.sendEnvelope({ op: "pong" });
      return;
    }

    if (message.op !== "command" || typeof this.commandHandler !== "function") {
      return;
    }

    await this.commandHandler(message);
  }
}
