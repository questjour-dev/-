import { access, copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { applyEnvConfig, validateEnvVars } from "./utils/env-config.js";

const DEFAULTS = {
  logLevel: "info",
  controlPanel: {
    bindHost: "0.0.0.0",
    port: 8090,
    requestTimeoutMs: 30000
  },
  cloudRelay: {
    reconnectBaseMs: 1000,
    reconnectMaxMs: 30000,
    queueLimit: 1000,
    pingIntervalMs: 20000,
    // Rate limiting
    rateLimitWindowMs: 10000,
    maxRequestsPerWindow: 100,
    // Message deduplication cache
    messageCacheTtlMs: 60000,
    messageCacheMaxSize: 1000
  },
  qianxun: {
    bindHost: "0.0.0.0",
    port: 8799,
    path: "/",
    safekey: "",
    accountWxid: "",
    requestTimeoutMs: 15000,
    refreshGroupListOnLogin: true
  },
  groupDirectory: {
    cacheFile: "./data/group-members.json",
    aliasFile: "./data/group-aliases.json",
    staleMs: 6 * 60 * 60 * 1000
  },
  printers: {
    enabled: false,
    refreshIntervalMs: 300000
  }
};

function ensureObject(value, label) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`${label} must be an object`);
  }

  return value;
}

function ensureString(value, label, { optional = false } = {}) {
  if (value === undefined || value === null || value === "") {
    if (optional) {
      return "";
    }

    throw new Error(`${label} is required`);
  }

  if (typeof value !== "string") {
    throw new Error(`${label} must be a string`);
  }

  return value;
}

function ensureInteger(value, label, { min = 0 } = {}) {
  if (!Number.isInteger(value) || value < min) {
    throw new Error(`${label} must be an integer >= ${min}`);
  }

  return value;
}

function ensureBoolean(value, label) {
  if (typeof value !== "boolean") {
    throw new Error(`${label} must be a boolean`);
  }

  return value;
}

function resolveLocalPath(configDir, filePath) {
  if (!filePath) {
    return filePath;
  }

  if (path.isAbsolute(filePath)) {
    return filePath;
  }

  return path.resolve(configDir, filePath);
}

export function parseCliArgs(argv) {
  let configPath = path.resolve("config", "local.json");
  let checkOnly = false;

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];

    if (arg === "--config") {
      const next = argv[index + 1];
      if (!next) {
        throw new Error("--config requires a file path");
      }

      configPath = path.resolve(next);
      index += 1;
      continue;
    }

    if (arg === "--check") {
      checkOnly = true;
      continue;
    }

    throw new Error(`Unknown argument: ${arg}`);
  }

  return {
    checkOnly,
    configPath
  };
}

export async function ensureConfigFile(configPath, { exampleConfigPath } = {}) {
  try {
    await access(configPath);
    return;
  } catch (error) {
    if (error.code !== "ENOENT") {
      throw error;
    }
  }

  const configDir = path.dirname(configPath);
  const examplePath = exampleConfigPath ? path.resolve(exampleConfigPath) : path.join(configDir, "example.config.json");
  await mkdir(configDir, { recursive: true });
  await copyFile(examplePath, configPath);
}

export function normalizeConfig(rawConfig, configDir) {
  const parsed = ensureObject(rawConfig, "root config");
  const controlPanelInput = ensureObject(parsed.controlPanel ?? DEFAULTS.controlPanel, "controlPanel");
  const cloudRelayInput = ensureObject(parsed.cloudRelay, "cloudRelay");
  const qianxunInput = ensureObject(parsed.qianxun, "qianxun");
  const groupDirectoryInput = ensureObject(parsed.groupDirectory, "groupDirectory");
  const cloudRelayUrl = new URL(ensureString(cloudRelayInput.url, "cloudRelay.url"));

  return {
    bridgeId: ensureString(parsed.bridgeId, "bridgeId"),
    logLevel: ensureString(parsed.logLevel ?? DEFAULTS.logLevel, "logLevel"),
    controlPanel: {
      bindHost: ensureString(controlPanelInput.bindHost ?? DEFAULTS.controlPanel.bindHost, "controlPanel.bindHost"),
      port: ensureInteger(controlPanelInput.port ?? DEFAULTS.controlPanel.port, "controlPanel.port", { min: 1 }),
      requestTimeoutMs: ensureInteger(
        controlPanelInput.requestTimeoutMs ?? DEFAULTS.controlPanel.requestTimeoutMs,
        "controlPanel.requestTimeoutMs",
        { min: 1000 }
      ),
      apiAuthToken: ensureString(controlPanelInput.apiAuthToken ?? "", "controlPanel.apiAuthToken", { optional: true })
    },
    cloudRelay: {
      url: cloudRelayUrl.toString(),
      authToken: ensureString(cloudRelayInput.authToken, "cloudRelay.authToken"),
      reconnectBaseMs: ensureInteger(
        cloudRelayInput.reconnectBaseMs ?? DEFAULTS.cloudRelay.reconnectBaseMs,
        "cloudRelay.reconnectBaseMs",
        { min: 100 }
      ),
      reconnectMaxMs: ensureInteger(
        cloudRelayInput.reconnectMaxMs ?? DEFAULTS.cloudRelay.reconnectMaxMs,
        "cloudRelay.reconnectMaxMs",
        { min: 1000 }
      ),
      queueLimit: ensureInteger(
        cloudRelayInput.queueLimit ?? DEFAULTS.cloudRelay.queueLimit,
        "cloudRelay.queueLimit",
        { min: 1 }
      ),
      pingIntervalMs: ensureInteger(
        cloudRelayInput.pingIntervalMs ?? DEFAULTS.cloudRelay.pingIntervalMs,
        "cloudRelay.pingIntervalMs",
        { min: 1000 }
      ),
      // Rate limiting
      rateLimitWindowMs: ensureInteger(
        cloudRelayInput.rateLimitWindowMs ?? DEFAULTS.cloudRelay.rateLimitWindowMs,
        "cloudRelay.rateLimitWindowMs",
        { min: 1000 }
      ),
      maxRequestsPerWindow: ensureInteger(
        cloudRelayInput.maxRequestsPerWindow ?? DEFAULTS.cloudRelay.maxRequestsPerWindow,
        "cloudRelay.maxRequestsPerWindow",
        { min: 1 }
      ),
      // Message deduplication cache
      messageCacheTtlMs: ensureInteger(
        cloudRelayInput.messageCacheTtlMs ?? DEFAULTS.cloudRelay.messageCacheTtlMs,
        "cloudRelay.messageCacheTtlMs",
        { min: 1000 }
      ),
      messageCacheMaxSize: ensureInteger(
        cloudRelayInput.messageCacheMaxSize ?? DEFAULTS.cloudRelay.messageCacheMaxSize,
        "cloudRelay.messageCacheMaxSize",
        { min: 10 }
      )
    },
    qianxun: {
      bindHost: ensureString(qianxunInput.bindHost ?? DEFAULTS.qianxun.bindHost, "qianxun.bindHost"),
      port: ensureInteger(qianxunInput.port ?? DEFAULTS.qianxun.port, "qianxun.port", { min: 1 }),
      path: ensureString(qianxunInput.path ?? DEFAULTS.qianxun.path, "qianxun.path"),
      safekey: ensureString(qianxunInput.safekey ?? DEFAULTS.qianxun.safekey, "qianxun.safekey"),
      accountWxid: ensureString(
        qianxunInput.accountWxid ?? DEFAULTS.qianxun.accountWxid,
        "qianxun.accountWxid",
        { optional: true }
      ),
      requestTimeoutMs: ensureInteger(
        qianxunInput.requestTimeoutMs ?? DEFAULTS.qianxun.requestTimeoutMs,
        "qianxun.requestTimeoutMs",
        { min: 1000 }
      ),
      refreshGroupListOnLogin: ensureBoolean(
        qianxunInput.refreshGroupListOnLogin ?? DEFAULTS.qianxun.refreshGroupListOnLogin,
        "qianxun.refreshGroupListOnLogin"
      )
    },
    groupDirectory: {
      cacheFile: resolveLocalPath(
        configDir,
        ensureString(groupDirectoryInput.cacheFile ?? DEFAULTS.groupDirectory.cacheFile, "groupDirectory.cacheFile")
      ),
      aliasFile: resolveLocalPath(
        configDir,
        ensureString(groupDirectoryInput.aliasFile ?? DEFAULTS.groupDirectory.aliasFile, "groupDirectory.aliasFile")
      ),
      staleMs: ensureInteger(
        groupDirectoryInput.staleMs ?? DEFAULTS.groupDirectory.staleMs,
        "groupDirectory.staleMs",
        { min: 1000 }
      )
    },
    printers: {
      enabled: ensureBoolean(parsed.printers?.enabled ?? DEFAULTS.printers.enabled, "printers.enabled"),
      refreshIntervalMs: ensureInteger(
        parsed.printers?.refreshIntervalMs ?? DEFAULTS.printers.refreshIntervalMs,
        "printers.refreshIntervalMs",
        { min: 60000 }
      )
    }
  };
}

export async function loadRawConfig(configPath, { ensureExists = true, exampleConfigPath } = {}) {
  if (ensureExists) {
    await ensureConfigFile(configPath, { exampleConfigPath });
  }

  const raw = await readFile(configPath, "utf8");
  return JSON.parse(raw);
}

export async function loadConfigBundle(configPath, { ensureExists = true, exampleConfigPath } = {}) {
  const rawConfig = await loadRawConfig(configPath, { ensureExists, exampleConfigPath });
  const configDir = path.dirname(configPath);

  // Apply environment variable overrides to raw config
  applyEnvConfig(rawConfig);

  // Validate critical environment variables
  const validation = validateEnvVars(["AUTH_TOKEN", "SAFEKEY"]);
  if (!validation.valid) {
    console.warn(`[WARN] Missing recommended environment variables: ${validation.missing.join(", ")}`);
  }

  return {
    configPath,
    configDir,
    rawConfig,
    config: normalizeConfig(rawConfig, configDir)
  };
}

export async function loadConfig(configPath, options = {}) {
  const bundle = await loadConfigBundle(configPath, options);
  return bundle.config;
}

export async function saveRawConfig(configPath, rawConfig) {
  await mkdir(path.dirname(configPath), { recursive: true });
  await writeFile(configPath, JSON.stringify(rawConfig, null, 2), "utf8");
}
