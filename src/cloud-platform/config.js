import { access, copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { applyEnvConfig, validateEnvVars } from "../utils/env-config.js";

const DEFAULTS = {
  logLevel: "info",
  http: {
    bindHost: "0.0.0.0",
    port: 9080,
    sessionTtlMs: 24 * 60 * 60 * 1000
  },
  auth: {
    adminEmail: "admin@demo.com",
    adminPassword: "admin"
  },
  relay: {
    bindHost: "0.0.0.0",
    port: 9081,
    path: "/relay/local-bridge",
    publicUrl: "ws://127.0.0.1:9081/relay/local-bridge",
    sharedToken: "replace-with-cloud-token",
    pingIntervalMs: 20000,
    allowUnknownBridges: true,
    knownBridges: []
  },
  channels: {
    personalWechat: {
      enabled: true,
      accessMode: "local_agent",
      note: "Connected via local Agent + Qianxun reverse WebSocket"
    },
    enterpriseWechat: {
      enabled: false,
      corpId: "",
      agentId: "",
      secret: "",
      token: "",
      encodingAesKey: ""
    },
    officialAccount: {
      enabled: false,
      appId: "",
      appSecret: "",
      token: "",
      encodingAesKey: ""
    }
  },
  ai: {
    provider: "deepseek",
    baseUrl: "https://api.deepseek.com",
    apiKey: "",
    model: "deepseek-chat",
    systemPrompt: ""
  },
  integrations: {
    feishu: {
      enabled: false,
      appId: "",
      appSecret: "",
      webhookUrl: ""
    },
    wecomGroupWebhook: {
      enabled: false,
      webhookUrl: "",
      secret: "",
      mentionAll: false,
      keyword: ""
    }
  },
  groupManagement: {
    groupStrategies: {},
    memberAliases: {},
    memberProfiles: {}
  },
  modules: [],
  jd: {
    enabled: false,
    cookie: "",
    siteNo: "",
    baseUrl: "https://djzd.jdl.com"
  }
};

function ensureObject(value, label) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`${label} must be an object`);
  }

  return value;
}

function ensureArray(value, label) {
  if (!Array.isArray(value)) {
    throw new Error(`${label} must be an array`);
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

function normalizeKnownBridges(value) {
  return ensureArray(value ?? [], "relay.knownBridges").map((item, index) => {
    const input = ensureObject(item, `relay.knownBridges[${index}]`);

    return {
      bridgeId: ensureString(input.bridgeId, `relay.knownBridges[${index}].bridgeId`),
      title: ensureString(input.title ?? "", `relay.knownBridges[${index}].title`, { optional: true }),
      scope: ensureString(input.scope ?? "", `relay.knownBridges[${index}].scope`, { optional: true })
    };
  });
}

function normalizeModules(value) {
  return ensureArray(value ?? [], "modules").map((item, index) => {
    const input = ensureObject(item, `modules[${index}]`);

    return {
      id: ensureString(input.id, `modules[${index}].id`),
      title: ensureString(input.title, `modules[${index}].title`),
      routeKey: ensureString(input.routeKey, `modules[${index}].routeKey`),
      enabled: ensureBoolean(input.enabled, `modules[${index}].enabled`),
      timeoutMs: ensureInteger(input.timeoutMs, `modules[${index}].timeoutMs`, { min: 100 }),
      summary: ensureString(input.summary ?? "", `modules[${index}].summary`, { optional: true })
    };
  });
}

function ensurePlainRecord(value, label) {
  return ensureObject(value ?? {}, label);
}

function normalizeGroupManagement(value) {
  const input = ensureObject(value ?? DEFAULTS.groupManagement, "groupManagement");
  const strategies = ensurePlainRecord(input.groupStrategies ?? {}, "groupManagement.groupStrategies");
  const aliases = ensurePlainRecord(input.memberAliases ?? {}, "groupManagement.memberAliases");
  const profiles = ensurePlainRecord(input.memberProfiles ?? {}, "groupManagement.memberProfiles");
  const normalizedStrategies = {};
  const normalizedAliases = {};
  const normalizedProfiles = {};

  for (const [groupKey, rawStrategy] of Object.entries(strategies)) {
    const strategy = ensureObject(rawStrategy, `groupManagement.groupStrategies.${groupKey}`);
    normalizedStrategies[groupKey] = {
      enabled: ensureBoolean(strategy.enabled ?? false, `groupManagement.groupStrategies.${groupKey}.enabled`),
      pushEnabled: ensureBoolean(
        strategy.pushEnabled ?? false,
        `groupManagement.groupStrategies.${groupKey}.pushEnabled`
      ),
      callbackEnabled: ensureBoolean(
        strategy.callbackEnabled ?? false,
        `groupManagement.groupStrategies.${groupKey}.callbackEnabled`
      ),
      callbackMode: ensureString(
        strategy.callbackMode ?? "at_bot",
        `groupManagement.groupStrategies.${groupKey}.callbackMode`
      )
    };
  }

  for (const [groupKey, rawAliases] of Object.entries(aliases)) {
    const aliasRecord = ensurePlainRecord(rawAliases ?? {}, `groupManagement.memberAliases.${groupKey}`);
    normalizedAliases[groupKey] = Object.fromEntries(
      Object.entries(aliasRecord)
        .map(([memberWxid, alias]) => [
          memberWxid,
          ensureString(alias ?? "", `groupManagement.memberAliases.${groupKey}.${memberWxid}`, { optional: true }).trim()
        ])
        .filter(([, alias]) => Boolean(alias))
    );
  }

  for (const [groupKey, rawProfiles] of Object.entries(profiles)) {
    const profileRecord = ensurePlainRecord(rawProfiles ?? {}, `groupManagement.memberProfiles.${groupKey}`);
    normalizedProfiles[groupKey] = Object.fromEntries(
      Object.entries(profileRecord)
        .map(([memberWxid, profile]) => {
          const inputProfile = ensureObject(profile ?? {}, `groupManagement.memberProfiles.${groupKey}.${memberWxid}`);
          const aliasName = ensureString(
            inputProfile.aliasName ?? "",
            `groupManagement.memberProfiles.${groupKey}.${memberWxid}.aliasName`,
            { optional: true }
          ).trim();
          const mobile = ensureString(
            inputProfile.mobile ?? "",
            `groupManagement.memberProfiles.${groupKey}.${memberWxid}.mobile`,
            { optional: true }
          ).trim();

          return [
            memberWxid,
            {
              aliasName,
              mobile
            }
          ];
        })
        .filter(([, profile]) => Boolean(profile.aliasName || profile.mobile))
    );
  }

  return {
    groupStrategies: normalizedStrategies,
    memberAliases: normalizedAliases,
    memberProfiles: normalizedProfiles
  };
}

export function parseCloudCliArgs(argv) {
  let configPath = path.resolve("config", "cloud.local.json");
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
  const examplePath = exampleConfigPath ? path.resolve(exampleConfigPath) : path.join(configDir, "cloud.example.json");
  await mkdir(configDir, { recursive: true });
  await copyFile(examplePath, configPath);
}

export function normalizeCloudConfig(rawConfig) {
  const parsed = ensureObject(rawConfig, "root config");
  const httpInput = ensureObject(parsed.http ?? DEFAULTS.http, "http");
  const authInput = ensureObject(parsed.auth ?? DEFAULTS.auth, "auth");
  const relayInput = ensureObject(parsed.relay ?? DEFAULTS.relay, "relay");
  const channelsInput = ensureObject(parsed.channels ?? DEFAULTS.channels, "channels");
  const personalWechatInput = ensureObject(channelsInput.personalWechat ?? DEFAULTS.channels.personalWechat, "channels.personalWechat");
  const enterpriseWechatInput = ensureObject(channelsInput.enterpriseWechat ?? DEFAULTS.channels.enterpriseWechat, "channels.enterpriseWechat");
  const officialAccountInput = ensureObject(channelsInput.officialAccount ?? DEFAULTS.channels.officialAccount, "channels.officialAccount");
  const aiInput = ensureObject(parsed.ai ?? DEFAULTS.ai, "ai");
  const integrationsInput = ensureObject(parsed.integrations ?? DEFAULTS.integrations, "integrations");
  const groupManagementInput = ensureObject(parsed.groupManagement ?? DEFAULTS.groupManagement, "groupManagement");
  const feishuInput = ensureObject(integrationsInput.feishu ?? DEFAULTS.integrations.feishu, "integrations.feishu");
  const wecomGroupWebhookInput = ensureObject(
    integrationsInput.wecomGroupWebhook ?? DEFAULTS.integrations.wecomGroupWebhook,
    "integrations.wecomGroupWebhook"
  );
  const publicRelayUrl = new URL(ensureString(relayInput.publicUrl ?? DEFAULTS.relay.publicUrl, "relay.publicUrl"));

  return {
    platformId: ensureString(parsed.platformId, "platformId"),
    logLevel: ensureString(parsed.logLevel ?? DEFAULTS.logLevel, "logLevel"),
    http: {
      bindHost: ensureString(httpInput.bindHost ?? DEFAULTS.http.bindHost, "http.bindHost"),
      port: ensureInteger(httpInput.port ?? DEFAULTS.http.port, "http.port", { min: 1 }),
      sessionTtlMs: ensureInteger(httpInput.sessionTtlMs ?? DEFAULTS.http.sessionTtlMs, "http.sessionTtlMs", { min: 60 * 1000 })
    },
    auth: {
      adminEmail: ensureString(authInput.adminEmail ?? DEFAULTS.auth.adminEmail, "auth.adminEmail"),
      adminPassword: ensureString(authInput.adminPassword ?? DEFAULTS.auth.adminPassword, "auth.adminPassword")
    },
    relay: {
      bindHost: ensureString(relayInput.bindHost ?? DEFAULTS.relay.bindHost, "relay.bindHost"),
      port: ensureInteger(relayInput.port ?? DEFAULTS.relay.port, "relay.port", { min: 1 }),
      path: ensureString(relayInput.path ?? DEFAULTS.relay.path, "relay.path"),
      publicUrl: publicRelayUrl.toString(),
      sharedToken: ensureString(relayInput.sharedToken ?? DEFAULTS.relay.sharedToken, "relay.sharedToken"),
      pingIntervalMs: ensureInteger(relayInput.pingIntervalMs ?? DEFAULTS.relay.pingIntervalMs, "relay.pingIntervalMs", { min: 1000 }),
      allowUnknownBridges: ensureBoolean(relayInput.allowUnknownBridges ?? DEFAULTS.relay.allowUnknownBridges, "relay.allowUnknownBridges"),
      knownBridges: normalizeKnownBridges(relayInput.knownBridges ?? DEFAULTS.relay.knownBridges)
    },
    channels: {
      personalWechat: {
        enabled: ensureBoolean(personalWechatInput.enabled ?? DEFAULTS.channels.personalWechat.enabled, "channels.personalWechat.enabled"),
        accessMode: ensureString(personalWechatInput.accessMode ?? DEFAULTS.channels.personalWechat.accessMode, "channels.personalWechat.accessMode"),
        note: ensureString(personalWechatInput.note ?? DEFAULTS.channels.personalWechat.note, "channels.personalWechat.note", { optional: true })
      },
      enterpriseWechat: {
        enabled: ensureBoolean(enterpriseWechatInput.enabled ?? DEFAULTS.channels.enterpriseWechat.enabled, "channels.enterpriseWechat.enabled"),
        corpId: ensureString(enterpriseWechatInput.corpId ?? DEFAULTS.channels.enterpriseWechat.corpId, "channels.enterpriseWechat.corpId", { optional: true }),
        agentId: ensureString(enterpriseWechatInput.agentId ?? DEFAULTS.channels.enterpriseWechat.agentId, "channels.enterpriseWechat.agentId", { optional: true }),
        secret: ensureString(enterpriseWechatInput.secret ?? DEFAULTS.channels.enterpriseWechat.secret, "channels.enterpriseWechat.secret", { optional: true }),
        token: ensureString(enterpriseWechatInput.token ?? DEFAULTS.channels.enterpriseWechat.token, "channels.enterpriseWechat.token", { optional: true }),
        encodingAesKey: ensureString(enterpriseWechatInput.encodingAesKey ?? DEFAULTS.channels.enterpriseWechat.encodingAesKey, "channels.enterpriseWechat.encodingAesKey", { optional: true })
      },
      officialAccount: {
        enabled: ensureBoolean(officialAccountInput.enabled ?? DEFAULTS.channels.officialAccount.enabled, "channels.officialAccount.enabled"),
        appId: ensureString(officialAccountInput.appId ?? DEFAULTS.channels.officialAccount.appId, "channels.officialAccount.appId", { optional: true }),
        appSecret: ensureString(officialAccountInput.appSecret ?? DEFAULTS.channels.officialAccount.appSecret, "channels.officialAccount.appSecret", { optional: true }),
        token: ensureString(officialAccountInput.token ?? DEFAULTS.channels.officialAccount.token, "channels.officialAccount.token", { optional: true }),
        encodingAesKey: ensureString(officialAccountInput.encodingAesKey ?? DEFAULTS.channels.officialAccount.encodingAesKey, "channels.officialAccount.encodingAesKey", { optional: true })
      }
    },
    ai: {
      provider: ensureString(aiInput.provider ?? DEFAULTS.ai.provider, "ai.provider"),
      baseUrl: ensureString(aiInput.baseUrl ?? DEFAULTS.ai.baseUrl, "ai.baseUrl"),
      apiKey: ensureString(aiInput.apiKey ?? DEFAULTS.ai.apiKey, "ai.apiKey", { optional: true }),
      model: ensureString(aiInput.model ?? DEFAULTS.ai.model, "ai.model"),
      systemPrompt: ensureString(aiInput.systemPrompt ?? DEFAULTS.ai.systemPrompt, "ai.systemPrompt", { optional: true })
    },
    integrations: {
      feishu: {
        enabled: ensureBoolean(feishuInput.enabled ?? DEFAULTS.integrations.feishu.enabled, "integrations.feishu.enabled"),
        appId: ensureString(feishuInput.appId ?? DEFAULTS.integrations.feishu.appId, "integrations.feishu.appId", { optional: true }),
        appSecret: ensureString(
          feishuInput.appSecret ?? DEFAULTS.integrations.feishu.appSecret,
          "integrations.feishu.appSecret",
          { optional: true }
        ),
        webhookUrl: ensureString(
          feishuInput.webhookUrl ?? DEFAULTS.integrations.feishu.webhookUrl,
          "integrations.feishu.webhookUrl",
          { optional: true }
        )
      },
      wecomGroupWebhook: {
        enabled: ensureBoolean(
          wecomGroupWebhookInput.enabled ?? DEFAULTS.integrations.wecomGroupWebhook.enabled,
          "integrations.wecomGroupWebhook.enabled"
        ),
        webhookUrl: ensureString(
          wecomGroupWebhookInput.webhookUrl ?? DEFAULTS.integrations.wecomGroupWebhook.webhookUrl,
          "integrations.wecomGroupWebhook.webhookUrl",
          { optional: true }
        ),
        secret: ensureString(
          wecomGroupWebhookInput.secret ?? DEFAULTS.integrations.wecomGroupWebhook.secret,
          "integrations.wecomGroupWebhook.secret",
          { optional: true }
        ),
        mentionAll: ensureBoolean(
          wecomGroupWebhookInput.mentionAll ?? DEFAULTS.integrations.wecomGroupWebhook.mentionAll,
          "integrations.wecomGroupWebhook.mentionAll"
        ),
        keyword: ensureString(
          wecomGroupWebhookInput.keyword ?? DEFAULTS.integrations.wecomGroupWebhook.keyword,
          "integrations.wecomGroupWebhook.keyword",
          { optional: true }
        )
      }
    },
    groupManagement: normalizeGroupManagement(groupManagementInput),
    modules: normalizeModules(parsed.modules ?? DEFAULTS.modules),
    jd: (function () {
      const jdInput = ensureObject(parsed.jd ?? DEFAULTS.jd, "jd");
      return {
        enabled: ensureBoolean(jdInput.enabled ?? DEFAULTS.jd.enabled, "jd.enabled"),
        cookie: ensureString(jdInput.cookie ?? DEFAULTS.jd.cookie, "jd.cookie", { optional: true }),
        siteNo: ensureString(jdInput.siteNo ?? DEFAULTS.jd.siteNo, "jd.siteNo", { optional: true }),
        baseUrl: ensureString(jdInput.baseUrl ?? DEFAULTS.jd.baseUrl, "jd.baseUrl")
      };
    })()
  };
}

export async function loadRawCloudConfig(configPath, { ensureExists = true, exampleConfigPath } = {}) {
  if (ensureExists) {
    await ensureConfigFile(configPath, { exampleConfigPath });
  }

  const raw = await readFile(configPath, "utf8");
  return JSON.parse(raw);
}

export async function loadCloudConfigBundle(configPath, { ensureExists = true, exampleConfigPath } = {}) {
  const rawConfig = await loadRawCloudConfig(configPath, { ensureExists, exampleConfigPath });

  // Apply environment variable overrides to raw config
  applyEnvConfig(rawConfig);

  // Validate critical environment variables
  const validation = validateEnvVars(["ADMIN_PASSWORD", "SHARED_TOKEN"]);
  if (!validation.valid) {
    console.warn(`[WARN] Missing recommended environment variables: ${validation.missing.join(", ")}`);
  }

  return {
    configPath,
    rawConfig,
    config: normalizeCloudConfig(rawConfig)
  };
}

export async function saveRawCloudConfig(configPath, rawConfig) {
  await mkdir(path.dirname(configPath), { recursive: true });
  await writeFile(configPath, JSON.stringify(rawConfig, null, 2), "utf8");
}
