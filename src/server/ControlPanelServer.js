import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { redactConfig } from "../utils/env-config.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.resolve(__dirname, "../../public");

const DEFAULT_REQUEST_TIMEOUT_MS = 30000; // 30s default timeout
const CONTENT_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8"
};

function json(response, statusCode, payload) {
  response.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });
  response.end(JSON.stringify(payload));
}

async function readJsonBody(request) {
  const chunks = [];

  for await (const chunk of request) {
    chunks.push(chunk);
  }

  if (chunks.length === 0) {
    return {};
  }

  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function getStaticFilePath(urlPathname) {
  const requestedPath = urlPathname === "/" ? "/index.html" : urlPathname;
  const filePath = path.join(PUBLIC_DIR, requestedPath);
  const resolvedPath = path.resolve(filePath);

  if (!resolvedPath.startsWith(PUBLIC_DIR)) {
    return null;
  }

  return resolvedPath;
}

export class ControlPanelServer {
  constructor(config, controller, logger) {
    this.config = {
      ...config,
      requestTimeoutMs: config.requestTimeoutMs || DEFAULT_REQUEST_TIMEOUT_MS,
      apiAuthToken: config.apiAuthToken || ""
    };
    this.controller = controller;
    this.logger = logger.child({ component: "control-panel-server" });
    this.server = null;
    this.isShuttingDown = false;
  }

  authenticate(token) {
    if (!this.config.apiAuthToken) {
      return true;
    }

    return token === this.config.apiAuthToken;
  }

  requiresAuth(pathname) {
    const publicEndpoints = ["/healthz", "/health", "/ready", "/favicon.ico"];
    if (publicEndpoints.includes(pathname)) {
      return false;
    }

    if (!pathname.startsWith("/api/")) {
      return false;
    }

    return true;
  }

  async start() {
    this.server = createServer(async (request, response) => {
      const abortController = new AbortController();
      const timeoutId = setTimeout(() => {
        abortController.abort();
        response.writeHead(408, { "Content-Type": "application/json" });
        response.end(JSON.stringify({ error: "Request timeout" }));
      }, this.config.requestTimeoutMs);

      try {
        if (this.isShuttingDown) {
          response.writeHead(503, { "Content-Type": "application/json" });
          response.end(JSON.stringify({ error: "Server is shutting down" }));
          return;
        }

        await this.handleRequest(request, response);
      } catch (error) {
        this.logger.error("Control panel request failed", error);
        const statusCode = error.statusCode || 500;
        json(response, statusCode, {
          error: error.message
        });
      } finally {
        clearTimeout(timeoutId);
      }
    });

    await new Promise((resolve, reject) => {
      this.server.once("error", reject);
      this.server.listen(this.config.port, this.config.bindHost, resolve);
    });

    this.logger.info("Control panel listening", {
      bindHost: this.config.bindHost,
      port: this.config.port,
      requestTimeoutMs: this.config.requestTimeoutMs
    });
  }

  async stop() {
    if (!this.server) {
      return;
    }

    this.isShuttingDown = true;

    await new Promise((resolve) => {
      this.server.close(resolve);
    });

    this.logger.info("Control panel server stopped");
    this.server = null;
  }

  async handleRequest(request, response) {
    const url = new URL(request.url, `http://${request.headers.host || "127.0.0.1"}`);
    const { pathname } = url;

    if (pathname === "/favicon.ico") {
      response.writeHead(204);
      response.end();
      return;
    }

    if (this.requiresAuth(pathname)) {
      const authHeader = request.headers.authorization;
      const token = authHeader?.startsWith("Bearer ") ? authHeader.substring(7) : "";

      if (!this.authenticate(token)) {
        this.logger.warn("Authentication failed", {
          pathname,
          ip: request.socket.remoteAddress
        });
        response.writeHead(401, { "Content-Type": "application/json" });
        response.end(JSON.stringify({ error: "Unauthorized" }));
        return;
      }
    }

    this.logger.debug("HTTP request", { method: request.method, pathname });

    if (pathname === "/healthz" || pathname === "/health") {
      const state = this.controller.getStateSnapshot();
      const isHealthy = state.status === "running";
      const qianxunState = state.qianxun || {};
      const cloudRelayState = state.cloudRelay || {};

      const health = {
        status: isHealthy ? "ok" : "degraded",
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        checks: {
          runtime: {
            status: state.status,
            healthy: isHealthy
          },
          qianxun: {
            connected: qianxunState.connected || false,
            primaryAccountWxid: qianxunState.primaryAccountWxid || ""
          },
          cloudRelay: {
            connected: cloudRelayState.connected || false,
            url: cloudRelayState.url || ""
          }
        }
      };

      json(response, isHealthy ? 200 : 503, health);
      return;
    }

    if (pathname === "/ready") {
      const state = this.controller.getStateSnapshot();
      const isReady = state.status === "running" && state.cloudRelay?.connected;
      json(response, isReady ? 200 : 503, { ready: isReady });
      return;
    }

    if (pathname === "/api/bootstrap" && request.method === "GET") {
      json(response, 200, this.controller.getBootstrapPayload());
      return;
    }

    if (pathname === "/api/state" && request.method === "GET") {
      json(response, 200, this.controller.getStateSnapshot());
      return;
    }

    if (pathname === "/api/config" && request.method === "GET") {
      json(response, 200, {
        config: redactConfig(this.controller.rawConfig)
      });
      return;
    }

    if (pathname === "/api/config" && request.method === "PUT") {
      this.logger.info("API: Updating config");
      const body = await readJsonBody(request);
      const result = await this.controller.updateConfig(body.config);
      this.logger.info("API: Config updated successfully");
      json(response, 200, {
        ok: true,
        ...result,
        state: this.controller.getStateSnapshot()
      });
      return;
    }

    if (pathname === "/api/group-directory" && request.method === "GET") {
      json(response, 200, this.controller.getGroupDirectorySnapshot());
      return;
    }

    if (pathname === "/api/printers" && request.method === "GET") {
      const state = this.controller.getStateSnapshot();
      json(response, 200, state.printers || { printers: [], lastRefresh: null, count: 0 });
      return;
    }

    if (pathname === "/api/printers/refresh" && request.method === "POST") {
      this.logger.info("API: Refreshing printer list");
      if (this.controller.runtime?.printerEnumerator) {
        await this.controller.runtime.printerEnumerator.getPrinters();
        this.controller.syncPrinterSnapshot(this.controller.runtime.cloudRelay, this.controller.runtime.printerEnumerator);
      }
      const state = this.controller.getStateSnapshot();
      json(response, 200, {
        ok: true,
        printers: state.printers || { printers: [], lastRefresh: null, count: 0 }
      });
      return;
    }

    if (pathname === "/api/group-directory/aliases" && request.method === "PUT") {
      this.logger.info("API: Updating group aliases");
      const body = await readJsonBody(request);
      const snapshot = await this.controller.updateAliases(body.aliases);
      this.logger.info("API: Group aliases updated");
      json(response, 200, {
        ok: true,
        groupDirectory: snapshot
      });
      return;
    }

    if (pathname === "/api/runtime/restart" && request.method === "POST") {
      this.logger.info("API: Restarting runtime");
      await this.controller.restartRuntime();
      this.logger.info("API: Runtime restarted");
      json(response, 200, {
        ok: true,
        state: this.controller.getStateSnapshot()
      });
      return;
    }

    if (pathname === "/api/test/send-text" && request.method === "POST") {
      this.logger.info("API: Testing send-text");
      const body = await readJsonBody(request);
      const result = await this.controller.executeBridgeCommand("wechat.send_text", body, {
        source: "local"
      });
      this.logger.info("API: send-text completed", { success: result?.success });
      json(response, 200, {
        ok: true,
        result
      });
      return;
    }

    if (pathname === "/api/test/refresh-group-list" && request.method === "POST") {
      this.logger.info("API: Refreshing group list");
      const body = await readJsonBody(request);
      const result = await this.controller.executeBridgeCommand("wechat.refresh_group_list", body, {
        source: "local"
      });
      this.logger.info("API: Group list refreshed");
      json(response, 200, {
        ok: true,
        result,
        groupDirectory: this.controller.getGroupDirectorySnapshot()
      });
      return;
    }

    if (pathname === "/api/test/refresh-group-members" && request.method === "POST") {
      const body = await readJsonBody(request);
      const result = await this.controller.executeBridgeCommand("wechat.refresh_group_members", body, {
        source: "local"
      });
      json(response, 200, {
        ok: true,
        result,
        groupDirectory: this.controller.getGroupDirectorySnapshot()
      });
      return;
    }

    if (pathname === "/api/test/lookup-member-name" && request.method === "POST") {
      const body = await readJsonBody(request);
      const result = await this.controller.executeBridgeCommand("wechat.lookup_member_name", body, {
        source: "local"
      });
      json(response, 200, {
        ok: true,
        result
      });
      return;
    }

    if (pathname === "/api/test/qianxun-api" && request.method === "POST") {
      const body = await readJsonBody(request);
      const result = await this.controller.executeBridgeCommand(
        "wechat.qianxun_api",
        {
          apiType: body.apiType,
          payload: body.payload,
          accountWxid: body.accountWxid
        },
        {
          source: "local"
        }
      );
      json(response, 200, {
        ok: true,
        result
      });
      return;
    }

    if (pathname.startsWith("/api/")) {
      this.logger.warn("API route not found", { method: request.method, pathname });
      json(response, 404, {
        error: "API route not found"
      });
      return;
    }

    const staticFilePath = getStaticFilePath(pathname);
    if (!staticFilePath) {
      this.logger.warn("Static file not found", { pathname });
      json(response, 404, {
        error: "Static file not found"
      });
      return;
    }

    try {
      const content = await readFile(staticFilePath);
      const extension = path.extname(staticFilePath);

      response.writeHead(200, {
        "Content-Type": CONTENT_TYPES[extension] || "application/octet-stream",
        "Cache-Control": "no-store"
      });
      response.end(content);
    } catch (error) {
      if (error.code === "ENOENT") {
        json(response, 404, {
          error: "Static file not found"
        });
        return;
      }

      throw error;
    }
  }
}
