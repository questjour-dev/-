import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.resolve(__dirname, "../../../cloud-public");
const SESSION_COOKIE = "tianji_cloud_session";

const CONTENT_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".ico": "image/x-icon"
};

function json(response, statusCode, payload, headers = {}) {
  response.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...headers
  });
  response.end(JSON.stringify(payload));
}

function parseCookies(request) {
  const raw = String(request.headers.cookie || "");
  const pairs = raw
    .split(";")
    .map((part) => part.trim())
    .filter(Boolean);
  const cookies = {};

  for (const pair of pairs) {
    const splitIndex = pair.indexOf("=");
    if (splitIndex === -1) {
      continue;
    }

    const key = pair.slice(0, splitIndex);
    const value = pair.slice(splitIndex + 1);
    cookies[key] = decodeURIComponent(value);
  }

  return cookies;
}

function buildCookie(name, value, maxAgeSeconds = 0) {
  const parts = [`${name}=${encodeURIComponent(value)}`, "Path=/", "HttpOnly", "SameSite=Lax"];
  parts.push(`Max-Age=${maxAgeSeconds}`);
  return parts.join("; ");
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
  let requestedPath = urlPathname === "/" ? "/index.html" : urlPathname;
  if (requestedPath.endsWith("/")) {
    requestedPath = `${requestedPath}index.html`;
  }
  const filePath = path.join(PUBLIC_DIR, requestedPath);
  const resolvedPath = path.resolve(filePath);

  if (!resolvedPath.startsWith(PUBLIC_DIR)) {
    return null;
  }

  return resolvedPath;
}

function getStaticCacheControl(urlPathname, extension) {
  if (extension === ".html") {
    return "no-store";
  }

  if (urlPathname.startsWith("/vendor/") || urlPathname.startsWith("/assets/")) {
    return "public, max-age=2592000";
  }

  if (extension === ".css" || extension === ".js") {
    return "public, max-age=300";
  }

  return "public, max-age=86400";
}

function getSpaFallbackPath(urlPathname) {
  if (!path.extname(urlPathname)) {
    return path.join(PUBLIC_DIR, "index.html");
  }

  return null;
}

export class CloudControlPanelServer {
  constructor(config, controller, logger) {
    this.config = config;
    this.controller = controller;
    this.logger = logger.child({ component: "cloud-control-panel-server" });
    this.server = null;
    this.sessions = new Map();
  }

  async start() {
    this.server = createServer(async (request, response) => {
      try {
        await this.handleRequest(request, response);
      } catch (error) {
        this.controller.recordError("control_panel_request", error, {
          method: request.method,
          url: request.url
        });
        json(response, 500, {
          error: error.message
        });
      }
    });

    await new Promise((resolve, reject) => {
      this.server.once("error", reject);
      this.server.listen(this.config.port, this.config.bindHost, resolve);
    });

    this.logger.info("Cloud control panel listening", {
      bindHost: this.config.bindHost,
      port: this.config.port
    });
  }

  async stop() {
    if (!this.server) {
      return;
    }

    await new Promise((resolve) => this.server.close(resolve));
    this.server = null;
    this.sessions.clear();
  }

  createSession(email) {
    const sessionId = randomUUID();
    const expiresAt = Date.now() + this.config.sessionTtlMs;
    this.sessions.set(sessionId, {
      email,
      expiresAt
    });
    return sessionId;
  }

  getSession(request) {
    const cookies = parseCookies(request);
    const sessionId = cookies[SESSION_COOKIE];
    if (!sessionId) {
      return null;
    }

    const session = this.sessions.get(sessionId);
    if (!session) {
      return null;
    }

    if (session.expiresAt <= Date.now()) {
      this.sessions.delete(sessionId);
      return null;
    }

    return {
      id: sessionId,
      ...session
    };
  }

  requireSession(request, response) {
    const session = this.getSession(request);
    if (!session) {
      json(response, 401, {
        error: "Authentication required",
        authenticated: false,
        loginHint: this.controller.getLoginHint()
      });
      return null;
    }

    return session;
  }

  async handleRequest(request, response) {
    const url = new URL(request.url, `http://${request.headers.host || "127.0.0.1"}`);
    const { pathname } = url;

    if (pathname === "/favicon.ico") {
      response.writeHead(204);
      response.end();
      return;
    }

    // Keep a single canonical console entry during development.
    if (pathname === "/vue" || pathname.startsWith("/vue/")) {
      response.writeHead(302, {
        Location: "/"
      });
      response.end();
      return;
    }

    if (pathname === "/healthz") {
      json(response, 200, {
        ok: true,
        status: this.controller.getDashboardSnapshot().status
      });
      return;
    }

    if (pathname === "/api/bootstrap" && request.method === "GET") {
      const session = this.getSession(request);
      if (!session) {
        json(response, 200, {
          authenticated: false,
          loginHint: this.controller.getLoginHint()
        });
        return;
      }

      json(response, 200, {
        authenticated: true,
        ...this.controller.getBootstrapPayload()
      });
      return;
    }

    if (pathname === "/api/auth/login" && request.method === "POST") {
      const body = await readJsonBody(request);
      if (!this.controller.authenticate(body.email, body.password)) {
        json(response, 401, {
          error: "Invalid email or password"
        });
        return;
      }

      const sessionId = this.createSession(body.email);
      json(
        response,
        200,
        {
          ok: true,
          authenticated: true,
          ...this.controller.getBootstrapPayload()
        },
        {
          "Set-Cookie": buildCookie(SESSION_COOKIE, sessionId, Math.floor(this.config.sessionTtlMs / 1000))
        }
      );
      return;
    }

    if (pathname === "/api/auth/logout" && request.method === "POST") {
      const session = this.getSession(request);
      if (session) {
        this.sessions.delete(session.id);
      }

      json(
        response,
        200,
        {
          ok: true
        },
        {
          "Set-Cookie": buildCookie(SESSION_COOKIE, "", 0)
        }
      );
      return;
    }

    if (pathname.startsWith("/api/")) {
      const session = this.requireSession(request, response);
      if (!session) {
        return;
      }

      if (pathname === "/api/dashboard" && request.method === "GET") {
        json(response, 200, this.controller.getDashboardSnapshot());
        return;
      }

      if (pathname === "/api/bridges" && request.method === "GET") {
        json(response, 200, {
          bridges: this.controller.getBridgeSnapshots()
        });
        return;
      }

      if (pathname === "/api/bridges/command" && request.method === "POST") {
        const body = await readJsonBody(request);
        const result = this.controller.issueCommand(body.bridgeId, body.command, body.data || {});
        json(response, 200, {
          ok: true,
          result,
          logs: this.controller.getLogsSnapshot()
        });
        return;
      }

      if (pathname === "/api/config" && request.method === "GET") {
        json(response, 200, {
          config: this.controller.getConfigPayload()
        });
        return;
      }

      if (pathname === "/api/config" && request.method === "PUT") {
        const body = await readJsonBody(request);
        const config = await this.controller.updateSections(body);
        json(response, 200, {
          ok: true,
          config
        });
        return;
      }

      if (pathname === "/api/config/relay" && request.method === "PUT") {
        const body = await readJsonBody(request);
        const config = await this.controller.updateSection("relay", body.relay);
        json(response, 200, {
          ok: true,
          config
        });
        return;
      }

      if (pathname === "/api/config/channels" && request.method === "PUT") {
        const body = await readJsonBody(request);
        const config = await this.controller.updateSection("channels", body.channels);
        json(response, 200, {
          ok: true,
          config
        });
        return;
      }

      if (pathname === "/api/config/ai" && request.method === "PUT") {
        const body = await readJsonBody(request);
        const config = await this.controller.updateSection("ai", body.ai);
        json(response, 200, {
          ok: true,
          config
        });
        return;
      }

      if (pathname === "/api/config/system" && request.method === "PUT") {
        const body = await readJsonBody(request);
        const config = await this.controller.updateSections({
          channels: body.channels,
          ai: body.ai,
          integrations: body.integrations
        });
        json(response, 200, {
          ok: true,
          config
        });
        return;
      }

      if (pathname === "/api/config/groups" && request.method === "PUT") {
        const body = await readJsonBody(request);
        const config = await this.controller.updateSection("groupManagement", body.groupManagement);
        json(response, 200, {
          ok: true,
          config
        });
        return;
      }
      if (pathname === "/api/config/modules" && request.method === "PUT") {
        const body = await readJsonBody(request);
        const config = await this.controller.updateSection("modules", body.modules);
        json(response, 200, {
          ok: true,
          config
        });
        return;
      }

      if (pathname === "/api/config/jd" && request.method === "PUT") {
        const body = await readJsonBody(request);
        const config = await this.controller.updateSection("jd", body.jd);
        json(response, 200, {
          ok: true,
          config
        });
        return;
      }

      if (pathname === "/api/logs" && request.method === "GET") {
        json(response, 200, this.controller.getLogsSnapshot());
        return;
      }

      json(response, 404, {
        error: "API route not found"
      });
      return;
    }

    const staticFilePath = getStaticFilePath(pathname);
    if (!staticFilePath) {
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
        "Cache-Control": getStaticCacheControl(pathname, extension)
      });
      response.end(content);
    } catch (error) {
      if (error.code === "ENOENT" || error.code === "EISDIR") {
        const spaFallbackPath = getSpaFallbackPath(pathname);
        if (spaFallbackPath) {
          try {
            const fallbackContent = await readFile(spaFallbackPath);
            response.writeHead(200, {
              "Content-Type": CONTENT_TYPES[".html"],
              "Cache-Control": "no-store"
            });
            response.end(fallbackContent);
            return;
          } catch (fallbackError) {
            if (fallbackError.code !== "ENOENT") {
              throw fallbackError;
            }
          }
        }

        json(response, 404, {
          error: "Static file not found"
        });
        return;
      }

      throw error;
    }
  }
}
