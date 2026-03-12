/**
 * Environment Configuration Utility
 * Loads sensitive configuration from environment variables.
 */

const ENV_PREFIX = "TIANJI_";

const ENV_MAPPING = {
  AUTH_TOKEN: "cloudRelay.authToken",
  SAFEKEY: "qianxun.safekey",
  ACCOUNT_WXID: "qianxun.accountWxid",
  API_AUTH_TOKEN: "controlPanel.apiAuthToken",
  ADMIN_PASSWORD: "auth.adminPassword",
  SHARED_TOKEN: "relay.sharedToken",
  DEEPSEEK_API_KEY: "ai.apiKey",
  FEISHU_APP_ID: "integrations.feishu.appId",
  FEISHU_APP_SECRET: "integrations.feishu.appSecret",
  FEISHU_WEBHOOK_URL: "integrations.feishu.webhookUrl",
  WECOM_WEBHOOK_URL: "integrations.wecomGroupWebhook.webhookUrl",
  WECOM_SECRET: "integrations.wecomGroupWebhook.secret",
  EW_CORP_ID: "channels.enterpriseWechat.corpId",
  EW_AGENT_ID: "channels.enterpriseWechat.agentId",
  EW_SECRET: "channels.enterpriseWechat.secret",
  EW_TOKEN: "channels.enterpriseWechat.token",
  EW_ENCODING_AES_KEY: "channels.enterpriseWechat.encodingAesKey",
  OFFICIAL_APP_ID: "channels.officialAccount.appId",
  OFFICIAL_APP_SECRET: "channels.officialAccount.appSecret",
  OFFICIAL_TOKEN: "channels.officialAccount.token",
  OFFICIAL_ENCODING_AES_KEY: "channels.officialAccount.encodingAesKey"
};

const CONFIG_PATH_TO_ENV_KEY = Object.fromEntries(
  Object.entries(ENV_MAPPING).map(([envKey, configPath]) => [configPath, envKey])
);

const PLACEHOLDER_PATTERNS = [
  "replace-with-",
  "your-",
  "xxx",
  "CHANGE_ME",
  "SET_ME"
];

function isPlaceholder(value) {
  if (typeof value !== "string") {
    return false;
  }

  const lower = value.toLowerCase();
  return PLACEHOLDER_PATTERNS.some((pattern) => lower.includes(pattern.toLowerCase()));
}

function getEnvVar(key, defaultValue = null) {
  const envKey = `${ENV_PREFIX}${key}`;
  return process.env[envKey] || defaultValue;
}

function hasEnvVar(key) {
  const envKey = `${ENV_PREFIX}${key}`;
  return envKey in process.env && process.env[envKey] !== "";
}

export function applyEnvConfig(config, options = {}) {
  const { warnPlaceholders = true } = options;

  for (const [envKey, configPath] of Object.entries(ENV_MAPPING)) {
    if (hasEnvVar(envKey)) {
      setNestedValue(config, configPath, getEnvVar(envKey));
    }
  }

  if (warnPlaceholders) {
    warnAboutPlaceholders(config);
  }

  return config;
}

function setNestedValue(obj, path, value) {
  const keys = path.split(".");
  let current = obj;

  for (let i = 0; i < keys.length - 1; i += 1) {
    const key = keys[i];
    if (!(key in current)) {
      current[key] = {};
    }
    current = current[key];
  }

  current[keys[keys.length - 1]] = value;
}

function warnAboutPlaceholders(obj, path = "") {
  if (typeof obj !== "object" || obj === null) {
    return;
  }

  for (const [key, value] of Object.entries(obj)) {
    const currentPath = path ? `${path}.${key}` : key;

    if (typeof value === "object" && value !== null) {
      warnAboutPlaceholders(value, currentPath);
      continue;
    }

    if (typeof value === "string" && isPlaceholder(value)) {
      const mappedEnvKey = CONFIG_PATH_TO_ENV_KEY[currentPath];
      const envKey = mappedEnvKey ? `${ENV_PREFIX}${mappedEnvKey}` : `${ENV_PREFIX}${key.toUpperCase()}`;
      console.warn(`[WARN] Config "${currentPath}" contains placeholder value: "${value}"`);
      console.warn(`[WARN] Set environment variable ${envKey} to override`);
    }
  }
}

export function validateEnvVars(required = []) {
  const missing = [];

  for (const key of required) {
    if (!hasEnvVar(key)) {
      missing.push(`${ENV_PREFIX}${key}`);
    }
  }

  return {
    valid: missing.length === 0,
    missing
  };
}

export function listEnvVars() {
  const vars = [];

  for (const key of Object.keys(process.env)) {
    if (key.startsWith(ENV_PREFIX)) {
      vars.push(key);
    }
  }

  return vars;
}

export function redactConfig(
  config,
  sensitiveKeys = ["password", "token", "key", "secret", "apiKey", "authToken"]
) {
  if (typeof config !== "object" || config === null) {
    return config;
  }

  const redacted = Array.isArray(config) ? [] : {};

  for (const [key, value] of Object.entries(config)) {
    const isSensitive = sensitiveKeys.some((sensitiveKey) =>
      key.toLowerCase().includes(sensitiveKey.toLowerCase())
    );

    if (isSensitive && typeof value === "string" && value.length > 0) {
      redacted[key] = value.length > 12
        ? `${value.substring(0, 4)}...${value.substring(value.length - 4)}`
        : "****";
    } else if (typeof value === "object" && value !== null) {
      redacted[key] = redactConfig(value, sensitiveKeys);
    } else {
      redacted[key] = value;
    }
  }

  return redacted;
}

export default {
  applyEnvConfig,
  validateEnvVars,
  listEnvVars,
  redactConfig,
  getEnvVar,
  hasEnvVar
};
