const state = {
  config: null,
  groupDirectory: null,
  runtimeState: null,
  mobileSection: "overview"
};

const elements = {
  runtimeStatusBadge: document.querySelector("#runtimeStatusBadge"),
  bridgeIdStat: document.querySelector("#bridgeIdStat"),
  eventsCountStat: document.querySelector("#eventsCountStat"),
  commandsCountStat: document.querySelector("#commandsCountStat"),
  localTestsStat: document.querySelector("#localTestsStat"),
  qianxunBadge: document.querySelector("#qianxunBadge"),
  qianxunListenValue: document.querySelector("#qianxunListenValue"),
  qianxunAccountValue: document.querySelector("#qianxunAccountValue"),
  qianxunLastMessageValue: document.querySelector("#qianxunLastMessageValue"),
  cloudBadge: document.querySelector("#cloudBadge"),
  cloudUrlValue: document.querySelector("#cloudUrlValue"),
  cloudQueueValue: document.querySelector("#cloudQueueValue"),
  cloudLastOutboundValue: document.querySelector("#cloudLastOutboundValue"),
  controlPanelUrls: document.querySelector("#controlPanelUrls"),
  qianxunReverseUrls: document.querySelector("#qianxunReverseUrls"),
  readinessChecklist: document.querySelector("#readinessChecklist"),
  configForm: document.querySelector("#configForm"),
  configMessage: document.querySelector("#configMessage"),
  aliasesEditor: document.querySelector("#aliasesEditor"),
  aliasesMessage: document.querySelector("#aliasesMessage"),
  groupsList: document.querySelector("#groupsList"),
  groupDirectoryMeta: document.querySelector("#groupDirectoryMeta"),
  eventsList: document.querySelector("#eventsList"),
  errorsList: document.querySelector("#errorsList"),
  testResult: document.querySelector("#testResult"),
  refreshBootstrapBtn: document.querySelector("#refreshBootstrapBtn"),
  restartRuntimeBtn: document.querySelector("#restartRuntimeBtn"),
  refreshGroupDirectoryBtn: document.querySelector("#refreshGroupDirectoryBtn"),
  refreshGroupListBtn: document.querySelector("#refreshGroupListBtn"),
  clearResultBtn: document.querySelector("#clearResultBtn"),
  saveAliasesBtn: document.querySelector("#saveAliasesBtn"),
  sendTextForm: document.querySelector("#sendTextForm"),
  refreshGroupForm: document.querySelector("#refreshGroupForm"),
  lookupMemberForm: document.querySelector("#lookupMemberForm"),
  rawApiForm: document.querySelector("#rawApiForm"),
  mobileFlowButtons: document.querySelectorAll("[data-mobile-section-button]"),
  mobileFlowCards: document.querySelectorAll("[data-mobile-section]"),
  mobileFlowTitle: document.querySelector("#mobileFlowTitle"),
  mobileFlowText: document.querySelector("#mobileFlowText")
};

const mobileFlowSections = {
  overview: {
    title: "概览",
    text: "先看地址、待办检查和当前运行状态，确认桥接是否已经可联调。"
  },
  config: {
    title: "配置",
    text: "优先填写桥接参数、云端地址、Safekey 和别名映射。"
  },
  test: {
    title: "测试",
    text: "完成关键配置后，再发消息、刷新群成员和执行原始接口。"
  },
  logs: {
    title: "日志",
    text: "最后回看最近事件和错误追踪，确认消息流是否正常。"
  }
};

const mobileFlowQuery = window.matchMedia("(max-width: 760px)");

function normalizeTone(tone) {
  if (tone === "warn") {
    return "warning";
  }

  if (tone === "error") {
    return "danger";
  }

  return tone || "neutral";
}

function mapRuntimeStatus(status) {
  switch (status) {
    case "running":
      return {
        text: "运行中",
        tone: "success"
      };
    case "error":
      return {
        text: "异常",
        tone: "danger"
      };
    case "starting":
      return {
        text: "启动中",
        tone: "warning"
      };
    case "restarting":
      return {
        text: "重启中",
        tone: "warning"
      };
    default:
      return {
        text: "未运行",
        tone: "neutral"
      };
  }
}

function setBadge(element, text, status) {
  element.textContent = text;
  element.className = `badge badge--${normalizeTone(status)}`;
}

function toLocale(value) {
  if (!value) {
    return "-";
  }

  const date = new Date(value);
  return Number.isNaN(date.valueOf()) ? String(value) : date.toLocaleString("zh-CN");
}

function safeString(value) {
  return value || "-";
}

function setMessage(element, message, tone = "muted") {
  element.textContent = message;
  const normalizedTone = normalizeTone(tone);
  element.className = `form-message form-message--${normalizedTone === "muted" ? "neutral" : normalizedTone}`;
}

function setTestResult(payload) {
  elements.testResult.textContent =
    typeof payload === "string" ? payload : JSON.stringify(payload, null, 2);
}

function renderMobileFlow() {
  const activeSection = mobileFlowSections[state.mobileSection] ? state.mobileSection : "overview";
  const isMobileFlow = mobileFlowQuery.matches;
  document.body.classList.toggle("mobile-flow-enabled", isMobileFlow);

  elements.mobileFlowButtons.forEach((button) => {
    const isActive = button.dataset.mobileSectionButton === activeSection;
    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  });

  elements.mobileFlowCards.forEach((card) => {
    const shouldHide = isMobileFlow && card.dataset.mobileSection !== activeSection;
    card.classList.toggle("is-hidden-mobile-flow", shouldHide);
  });

  if (elements.mobileFlowTitle) {
    elements.mobileFlowTitle.textContent = mobileFlowSections[activeSection].title;
  }

  if (elements.mobileFlowText) {
    elements.mobileFlowText.textContent = mobileFlowSections[activeSection].text;
  }
}

function setMobileFlowSection(section) {
  if (!mobileFlowSections[section]) {
    return;
  }

  state.mobileSection = section;
  renderMobileFlow();
}

function formDataToObject(form) {
  return Object.fromEntries(new FormData(form).entries());
}

function parseInteger(value) {
  return Number.parseInt(value, 10);
}

function cloneJson(value, fallback = {}) {
  if (value === undefined || value === null) {
    return fallback;
  }

  return JSON.parse(JSON.stringify(value));
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function normalizeAliases(aliases) {
  return aliases && typeof aliases === "object" ? aliases : { global: {}, groups: {} };
}

function renderLinkList(target, links, emptyMessage) {
  if (!links.length) {
    target.innerHTML = `<div class="empty-state">${escapeHtml(emptyMessage)}</div>`;
    return;
  }

  target.innerHTML = links
    .map(
      (link) => `
        <div class="link-chip">
          <a href="${escapeHtml(link)}" target="_blank" rel="noreferrer">${escapeHtml(link)}</a>
        </div>
      `
    )
    .join("");
}

function isPlaceholder(value) {
  const text = String(value || "").trim();
  if (!text) {
    return true;
  }

  return (
    text.includes("replace-with-") ||
    text.includes("example.com") ||
    text === "wss://example.com/relay/local-bridge"
  );
}

function buildReadinessItems(config, runtimeState) {
  const reverseWs =
    runtimeState?.access?.qianxunReverseUrls?.[0] ||
    `ws://127.0.0.1:${config.qianxun.port}${config.qianxun.path}`;

  return [
    {
      ok: !isPlaceholder(config.cloudRelay?.url),
      label: "云端 WebSocket 地址",
      detail: safeString(config.cloudRelay?.url)
    },
    {
      ok: !isPlaceholder(config.cloudRelay?.authToken),
      label: "云端 Token",
      detail: isPlaceholder(config.cloudRelay?.authToken) ? "还没有填写" : "已填写"
    },
    {
      ok: !isPlaceholder(config.qianxun?.safekey),
      label: "千寻 Safekey",
      detail: isPlaceholder(config.qianxun?.safekey) ? "还没有填写" : "已填写"
    },
    {
      ok: Boolean(runtimeState?.qianxun?.connected),
      label: "千寻已连接到本地桥",
      detail: runtimeState?.qianxun?.connected ? "已建立反向 WebSocket" : `待在千寻中配置 ${reverseWs}`
    },
    {
      ok: Boolean(runtimeState?.qianxun?.primaryAccountWxid),
      label: "主微信账号 wxid",
      detail: safeString(runtimeState?.qianxun?.primaryAccountWxid)
    },
    {
      ok: Boolean(runtimeState?.cloudRelay?.connected),
      label: "云服务器已连通",
      detail: runtimeState?.cloudRelay?.connected ? "云端连接正常" : "云端尚未连通，可先填 key 后再联调"
    }
  ];
}

function renderReadiness(config, runtimeState) {
  const items = buildReadinessItems(config, runtimeState);

  elements.readinessChecklist.innerHTML = items
    .map(
      (item) => `
        <div class="check-item">
          <span class="check-item__dot check-item__dot--${item.ok ? "ok" : "pending"}"></span>
          <div>
            <strong>${escapeHtml(item.label)}</strong>
            <div class="check-item__detail">${escapeHtml(item.detail)}</div>
          </div>
        </div>
      `
    )
    .join("");
}

function readConfigForm() {
  const form = elements.configForm;
  const nextConfig = cloneJson(state.config);

  nextConfig.bridgeId = form.elements["bridgeId"].value.trim();
  nextConfig.logLevel = form.elements["logLevel"].value;
  nextConfig.controlPanel = {
    ...(nextConfig.controlPanel || {}),
    bindHost: form.elements["controlPanel.bindHost"].value.trim(),
    port: parseInteger(form.elements["controlPanel.port"].value)
  };
  nextConfig.cloudRelay = {
    ...(nextConfig.cloudRelay || {}),
    url: form.elements["cloudRelay.url"].value.trim(),
    authToken: form.elements["cloudRelay.authToken"].value,
    reconnectBaseMs: parseInteger(form.elements["cloudRelay.reconnectBaseMs"].value),
    reconnectMaxMs: parseInteger(form.elements["cloudRelay.reconnectMaxMs"].value),
    queueLimit: parseInteger(form.elements["cloudRelay.queueLimit"].value),
    pingIntervalMs: parseInteger(form.elements["cloudRelay.pingIntervalMs"].value)
  };
  nextConfig.qianxun = {
    ...(nextConfig.qianxun || {}),
    bindHost: form.elements["qianxun.bindHost"].value.trim(),
    port: parseInteger(form.elements["qianxun.port"].value),
    path: form.elements["qianxun.path"].value.trim(),
    safekey: form.elements["qianxun.safekey"].value,
    accountWxid: form.elements["qianxun.accountWxid"].value.trim(),
    requestTimeoutMs: parseInteger(form.elements["qianxun.requestTimeoutMs"].value),
    refreshGroupListOnLogin: form.elements["qianxun.refreshGroupListOnLogin"].checked
  };
  nextConfig.groupDirectory = {
    ...(nextConfig.groupDirectory || {}),
    cacheFile: form.elements["groupDirectory.cacheFile"].value.trim(),
    aliasFile: form.elements["groupDirectory.aliasFile"].value.trim(),
    staleMs: parseInteger(form.elements["groupDirectory.staleMs"].value)
  };

  return nextConfig;
}

function populateConfigForm(config) {
  const form = elements.configForm;
  form.elements["bridgeId"].value = config.bridgeId || "";
  form.elements["logLevel"].value = config.logLevel || "info";
  form.elements["controlPanel.bindHost"].value = config.controlPanel?.bindHost || "";
  form.elements["controlPanel.port"].value = config.controlPanel?.port || 8090;
  form.elements["cloudRelay.url"].value = config.cloudRelay?.url || "";
  form.elements["cloudRelay.authToken"].value = config.cloudRelay?.authToken || "";
  form.elements["cloudRelay.reconnectBaseMs"].value = config.cloudRelay?.reconnectBaseMs ?? 1000;
  form.elements["cloudRelay.reconnectMaxMs"].value = config.cloudRelay?.reconnectMaxMs ?? 30000;
  form.elements["cloudRelay.queueLimit"].value = config.cloudRelay?.queueLimit ?? 1000;
  form.elements["cloudRelay.pingIntervalMs"].value = config.cloudRelay?.pingIntervalMs ?? 20000;
  form.elements["qianxun.bindHost"].value = config.qianxun?.bindHost || "";
  form.elements["qianxun.port"].value = config.qianxun?.port ?? 8799;
  form.elements["qianxun.path"].value = config.qianxun?.path || "";
  form.elements["qianxun.safekey"].value = config.qianxun?.safekey || "";
  form.elements["qianxun.accountWxid"].value = config.qianxun?.accountWxid || "";
  form.elements["qianxun.requestTimeoutMs"].value = config.qianxun?.requestTimeoutMs ?? 15000;
  form.elements["qianxun.refreshGroupListOnLogin"].checked = Boolean(config.qianxun?.refreshGroupListOnLogin);
  form.elements["groupDirectory.cacheFile"].value = config.groupDirectory?.cacheFile || "";
  form.elements["groupDirectory.aliasFile"].value = config.groupDirectory?.aliasFile || "";
  form.elements["groupDirectory.staleMs"].value = config.groupDirectory?.staleMs ?? 21600000;
}

function renderFeed(target, entries, mapper) {
  if (!entries.length) {
    target.innerHTML = `<div class="empty-state">当前没有记录。</div>`;
    return;
  }

  target.innerHTML = entries
    .map((entry) => {
      const mapped = mapper(entry);
      return `
        <article class="feed-item">
          <div class="feed-item__head">
            <strong>${escapeHtml(mapped.title)}</strong>
            <span class="feed-item__meta">${escapeHtml(mapped.meta)}</span>
          </div>
          <div class="feed-item__body">${escapeHtml(mapped.body)}</div>
        </article>
      `;
    })
    .join("");
}

function renderState(runtimeState) {
  state.runtimeState = runtimeState;

  elements.bridgeIdStat.textContent = runtimeState.bridgeId || "-";
  elements.eventsCountStat.textContent = runtimeState.counters.eventsReceived;
  elements.commandsCountStat.textContent = runtimeState.counters.commandsFromCloud;
  elements.localTestsStat.textContent = runtimeState.counters.localTests;

  const runtimeStatus = mapRuntimeStatus(runtimeState.status);
  setBadge(elements.runtimeStatusBadge, runtimeStatus.text, runtimeStatus.tone);

  setBadge(
    elements.qianxunBadge,
    runtimeState.qianxun.connected ? "已连接" : "未连接",
    runtimeState.qianxun.connected ? "success" : "warning"
  );
  elements.qianxunListenValue.textContent = `${state.config.qianxun.bindHost}:${state.config.qianxun.port}${state.config.qianxun.path}`;
  elements.qianxunAccountValue.textContent = safeString(runtimeState.qianxun.primaryAccountWxid);
  elements.qianxunLastMessageValue.textContent = toLocale(runtimeState.qianxun.lastMessageAt);

  setBadge(
    elements.cloudBadge,
    runtimeState.cloudRelay.connected ? "已连接" : "等待中",
    runtimeState.cloudRelay.connected ? "success" : "warning"
  );
  elements.cloudUrlValue.textContent = safeString(runtimeState.cloudRelay.url);
  elements.cloudQueueValue.textContent = String(runtimeState.cloudRelay.queueLength ?? 0);
  elements.cloudLastOutboundValue.textContent = toLocale(runtimeState.cloudRelay.lastOutboundAt);

  renderLinkList(elements.controlPanelUrls, runtimeState.access?.controlPanelUrls || [], "当前没有可展示的地址");
  renderLinkList(elements.qianxunReverseUrls, runtimeState.access?.qianxunReverseUrls || [], "当前没有可展示的地址");
  renderReadiness(state.config, runtimeState);

  renderFeed(elements.eventsList, runtimeState.recentEvents, (entry) => ({
    title: entry.eventType,
    meta: toLocale(entry.at),
    body: entry.summary
  }));

  renderFeed(elements.errorsList, runtimeState.recentErrors, (entry) => ({
    title: entry.source,
    meta: toLocale(entry.at),
    body: `${entry.message}${entry.meta ? `\n${JSON.stringify(entry.meta)}` : ""}`
  }));
}

function renderGroups(groupDirectory) {
  elements.groupDirectoryMeta.textContent = groupDirectory.updatedAt
    ? `上次更新：${toLocale(groupDirectory.updatedAt)}，共 ${groupDirectory.groups.length} 个群`
    : "尚未建立群目录缓存";

  if (!groupDirectory.groups.length) {
    elements.groupsList.innerHTML = `<div class="empty-state">当前还没有缓存到任何群。先登录千寻，再执行“刷新全部群聊”或等待实际群消息进入。</div>`;
    return;
  }

  elements.groupsList.innerHTML = groupDirectory.groups
    .map((group) => {
      const memberPreview = group.members
        .slice(0, 12)
        .map(
          (member) => `
            <span class="member-tag">
              <strong>${escapeHtml(member.displayName)}</strong>
              <span>${escapeHtml(member.wxid)}</span>
            </span>
          `
        )
        .join("");

      return `
        <article class="group-card">
          <div class="group-card__head">
            <div>
              <h3>${escapeHtml(group.groupName)}</h3>
              <div class="group-card__meta">${escapeHtml(group.groupWxid)}</div>
            </div>
            <div class="group-card__meta">成员 ${group.memberCount} 人 · ${escapeHtml(toLocale(group.updatedAt))}</div>
          </div>
          <div class="member-tags">${memberPreview || '<span class="empty-state">暂无成员缓存</span>'}</div>
        </article>
      `;
    })
    .join("");
}

async function apiFetch(url, options = {}) {
  const response = await fetch(url, {
    headers: {
      "Content-Type": "application/json"
    },
    ...options
  });

  const payload = await response.json();
  if (!response.ok) {
    throw new Error(payload.error || "请求失败");
  }

  return payload;
}

async function loadBootstrap() {
  const payload = await apiFetch("/api/bootstrap");
  state.config = payload.config;
  state.groupDirectory = payload.groupDirectory;
  populateConfigForm(payload.config);
  elements.aliasesEditor.value = JSON.stringify(normalizeAliases(payload.groupDirectory.aliases), null, 2);
  renderState(payload.state);
  renderGroups(payload.groupDirectory);
}

async function refreshState() {
  const payload = await apiFetch("/api/state");
  renderState(payload);
}

async function refreshGroupDirectory() {
  const payload = await apiFetch("/api/group-directory");
  state.groupDirectory = payload;
  elements.aliasesEditor.value = JSON.stringify(normalizeAliases(payload.aliases), null, 2);
  renderGroups(payload);
}

function attachSecretToggles() {
  document.querySelectorAll(".toggle-secret").forEach((button) => {
    button.addEventListener("click", () => {
      const input = button.parentElement.querySelector("input");
      if (!input) {
        return;
      }

      const visible = input.type === "text";
      input.type = visible ? "password" : "text";
      button.textContent = visible ? "显示" : "隐藏";
    });
  });
}

async function runUiAction(action, onErrorMessage = "操作失败") {
  try {
    await action();
  } catch (error) {
    setTestResult(`${onErrorMessage}: ${error.message}`);
    console.error(error);
  }
}

function attachEvents() {
  elements.mobileFlowButtons.forEach((button) => {
    button.addEventListener("click", () => {
      setMobileFlowSection(button.dataset.mobileSectionButton);
    });
  });

  if (typeof mobileFlowQuery.addEventListener === "function") {
    mobileFlowQuery.addEventListener("change", renderMobileFlow);
  } else if (typeof mobileFlowQuery.addListener === "function") {
    mobileFlowQuery.addListener(renderMobileFlow);
  }

  elements.refreshBootstrapBtn.addEventListener("click", () => {
    void runUiAction(loadBootstrap, "刷新失败");
  });

  elements.restartRuntimeBtn.addEventListener("click", () => {
    void runUiAction(async () => {
      setMessage(elements.configMessage, "正在重启桥接...");
      await apiFetch("/api/runtime/restart", { method: "POST", body: "{}" });
      setMessage(elements.configMessage, "桥接已重启。", "success");
      await loadBootstrap();
    }, "重启失败");
  });

  elements.configForm.addEventListener("submit", (event) => {
    event.preventDefault();
    void runUiAction(async () => {
      setMessage(elements.configMessage, "正在保存配置并重启桥接...");

      const nextConfig = readConfigForm();
      const payload = await apiFetch("/api/config", {
        method: "PUT",
        body: JSON.stringify({
          config: nextConfig
        })
      });

      state.config = nextConfig;
      const message = payload.requiresControlPanelRestart
        ? "配置已保存，桥接已重启。控制面板监听地址或端口已修改，下次手动重启程序后生效。"
        : "配置已保存，桥接已自动重启。";
      setMessage(elements.configMessage, message, "success");
      await loadBootstrap();
    }, "保存配置失败");
  });

  elements.saveAliasesBtn.addEventListener("click", () => {
    void runUiAction(async () => {
      setMessage(elements.aliasesMessage, "正在保存别名映射...");
      const aliases = JSON.parse(elements.aliasesEditor.value || "{}");
      const payload = await apiFetch("/api/group-directory/aliases", {
        method: "PUT",
        body: JSON.stringify({ aliases })
      });
      state.groupDirectory = payload.groupDirectory;
      renderGroups(payload.groupDirectory);
      setMessage(elements.aliasesMessage, "别名映射已保存。", "success");
    }, "保存别名失败");
  });

  elements.refreshGroupDirectoryBtn.addEventListener("click", () => {
    void runUiAction(refreshGroupDirectory, "刷新群目录失败");
  });

  elements.sendTextForm.addEventListener("submit", (event) => {
    event.preventDefault();
    void runUiAction(async () => {
      const data = formDataToObject(elements.sendTextForm);
      const payload = await apiFetch("/api/test/send-text", {
        method: "POST",
        body: JSON.stringify(data)
      });
      setTestResult(payload);
    }, "发送文本失败");
  });

  elements.refreshGroupForm.addEventListener("submit", (event) => {
    event.preventDefault();
    void runUiAction(async () => {
      const data = formDataToObject(elements.refreshGroupForm);
      const payload = await apiFetch("/api/test/refresh-group-members", {
        method: "POST",
        body: JSON.stringify({
          ...data,
          force: true
        })
      });
      state.groupDirectory = payload.groupDirectory;
      renderGroups(payload.groupDirectory);
      setTestResult(payload);
    }, "刷新群成员失败");
  });

  elements.refreshGroupListBtn.addEventListener("click", () => {
    void runUiAction(async () => {
      const payload = await apiFetch("/api/test/refresh-group-list", {
        method: "POST",
        body: JSON.stringify({
          force: true
        })
      });
      state.groupDirectory = payload.groupDirectory;
      renderGroups(payload.groupDirectory);
      setTestResult(payload);
    }, "刷新全部群聊失败");
  });

  elements.lookupMemberForm.addEventListener("submit", (event) => {
    event.preventDefault();
    void runUiAction(async () => {
      const data = formDataToObject(elements.lookupMemberForm);
      const payload = await apiFetch("/api/test/lookup-member-name", {
        method: "POST",
        body: JSON.stringify(data)
      });
      setTestResult(payload);
    }, "查询成员显示名失败");
  });

  elements.rawApiForm.addEventListener("submit", (event) => {
    event.preventDefault();
    void runUiAction(async () => {
      const data = formDataToObject(elements.rawApiForm);
      let parsedPayload = {};

      try {
        parsedPayload = JSON.parse(data.payload || "{}");
      } catch (error) {
        setTestResult(`Payload JSON 解析失败: ${error.message}`);
        return;
      }

      const payload = await apiFetch("/api/test/qianxun-api", {
        method: "POST",
        body: JSON.stringify({
          apiType: data.apiType,
          accountWxid: data.accountWxid,
          payload: parsedPayload
        })
      });
      setTestResult(payload);
    }, "执行原始接口失败");
  });

  elements.clearResultBtn.addEventListener("click", () => {
    setTestResult("");
  });
}

async function boot() {
  attachSecretToggles();
  attachEvents();
  renderMobileFlow();
  await loadBootstrap();
  setInterval(async () => {
    try {
      await refreshState();
    } catch (error) {
      console.error(error);
    }
  }, 3000);
}

boot().catch((error) => {
  setTestResult(`控制面板初始化失败：${error.message}`);
  console.error(error);
});
