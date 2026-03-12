import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

/**
 * Conversation states used by the AI workflow.
 */
export const SessionState = {
  INITIAL: "initial",
  WAITING_PARAMS: "waiting_params",
  EXECUTING: "executing",
  COMPLETED: "completed",
  TIMEOUT: "timeout",
  CANCELLED: "cancelled"
};

export class SessionManager {
  constructor(options = {}) {
    this.logger = options.logger || console;
    this.storagePath = options.storagePath || "./data/sessions";
    this.defaultTimeoutMs = options.timeoutMs || 5 * 60 * 1000;
    this.sessions = new Map();
  }

  async initialize() {
    try {
      await fs.mkdir(this.storagePath, { recursive: true });
      await this.loadSessionsFromDisk();
      this.logger.info("Session manager initialized", { storagePath: this.storagePath });
    } catch (error) {
      this.logger.error("Failed to initialize session manager", error);
    }
  }

  async loadSessionsFromDisk() {
    try {
      const files = await fs.readdir(this.storagePath);

      for (const file of files) {
        if (!file.endsWith(".json")) {
          continue;
        }

        const filePath = path.join(this.storagePath, file);
        const content = await fs.readFile(filePath, "utf8");
        const session = JSON.parse(content);

        if (this.isSessionExpired(session)) {
          await this.deleteSession(session.id);
          continue;
        }

        this.sessions.set(session.id, session);
      }

      this.logger.debug(`Loaded ${this.sessions.size} sessions from disk`);
    } catch {
      // Best effort only. Missing storage directory is acceptable.
    }
  }

  isSessionExpired(session) {
    const timeoutMs = session.timeoutMs || this.defaultTimeoutMs;
    return Date.now() - session.updatedAt > timeoutMs;
  }

  async createSession(options = {}) {
    const sessionId = randomUUID();
    const now = Date.now();

    const session = {
      id: sessionId,
      userId: options.userId || "",
      channel: options.channel || "",
      state: SessionState.INITIAL,
      command: null,
      commandId: null,
      params: {},
      missingParams: [],
      messages: [],
      createdAt: now,
      updatedAt: now,
      timeoutMs: options.timeoutMs || this.defaultTimeoutMs,
      metadata: options.metadata || {}
    };

    this.sessions.set(sessionId, session);
    await this.saveSession(session);

    this.logger.debug("Created new session", { sessionId, userId: session.userId });
    return session;
  }

  getSession(sessionId) {
    const session = this.sessions.get(sessionId);

    if (session && this.isSessionExpired(session)) {
      void this.updateSessionState(sessionId, SessionState.TIMEOUT);
      return null;
    }

    return session;
  }

  getActiveSession(userId, channel) {
    for (const session of this.sessions.values()) {
      const isActiveUser = session.userId === userId && session.channel === channel;
      const isTerminalState = (
        session.state === SessionState.COMPLETED ||
        session.state === SessionState.TIMEOUT ||
        session.state === SessionState.CANCELLED
      );

      if (!isActiveUser || isTerminalState) {
        continue;
      }

      if (this.isSessionExpired(session)) {
        void this.updateSessionState(session.id, SessionState.TIMEOUT);
        return null;
      }

      return session;
    }

    return null;
  }

  async updateSessionState(sessionId, state, updates = {}) {
    const session = this.sessions.get(sessionId);
    if (!session) {
      return null;
    }

    session.state = state;
    session.updatedAt = Date.now();
    Object.assign(session, updates);

    await this.saveSession(session);
    return session;
  }

  async addUserMessage(sessionId, content) {
    const session = this.sessions.get(sessionId);
    if (!session) {
      return null;
    }

    session.messages.push({
      role: "user",
      content,
      timestamp: Date.now()
    });
    session.updatedAt = Date.now();

    await this.saveSession(session);
    return session;
  }

  async addAssistantMessage(sessionId, content) {
    const session = this.sessions.get(sessionId);
    if (!session) {
      return null;
    }

    session.messages.push({
      role: "assistant",
      content,
      timestamp: Date.now()
    });
    session.updatedAt = Date.now();

    await this.saveSession(session);
    return session;
  }

  async setSessionCommand(sessionId, commandName, commandId) {
    return this.updateSessionState(sessionId, SessionState.WAITING_PARAMS, {
      command: commandName,
      commandId,
      missingParams: [],
      params: {}
    });
  }

  async updateSessionParams(sessionId, params, missingParams = []) {
    return this.updateSessionState(sessionId, SessionState.WAITING_PARAMS, {
      params,
      missingParams
    });
  }

  async completeSession(sessionId, result = {}) {
    return this.updateSessionState(sessionId, SessionState.COMPLETED, {
      result
    });
  }

  async cancelSession(sessionId) {
    return this.updateSessionState(sessionId, SessionState.CANCELLED);
  }

  async saveSession(session) {
    try {
      const filePath = path.join(this.storagePath, `${session.id}.json`);
      await fs.writeFile(filePath, JSON.stringify(session, null, 2), "utf8");
    } catch (error) {
      this.logger.error("Failed to save session", { sessionId: session.id, error });
    }
  }

  async deleteSession(sessionId) {
    this.sessions.delete(sessionId);

    try {
      const filePath = path.join(this.storagePath, `${sessionId}.json`);
      await fs.unlink(filePath);
    } catch {
      // Missing session files are safe to ignore.
    }
  }

  async cleanupExpiredSessions() {
    const expiredIds = [];

    for (const [id, session] of this.sessions.entries()) {
      if (!this.isSessionExpired(session)) {
        continue;
      }

      expiredIds.push(id);
      await this.updateSessionState(id, SessionState.TIMEOUT);
    }

    if (expiredIds.length > 0) {
      this.logger.debug("Cleaned up expired sessions", { count: expiredIds.length });
    }

    return expiredIds;
  }

  getStats() {
    const stats = {
      total: this.sessions.size,
      byState: {},
      activeUsers: new Set()
    };

    for (const session of this.sessions.values()) {
      stats.byState[session.state] = (stats.byState[session.state] || 0) + 1;

      const isActive = (
        session.state !== SessionState.COMPLETED &&
        session.state !== SessionState.TIMEOUT &&
        session.state !== SessionState.CANCELLED
      );

      if (isActive) {
        stats.activeUsers.add(session.userId);
      }
    }

    stats.activeUsers = stats.activeUsers.size;
    return stats;
  }

  getAllSessions() {
    return Array.from(this.sessions.values());
  }
}

export default SessionManager;
