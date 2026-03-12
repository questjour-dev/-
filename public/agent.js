const state = {
  config: null,
  runtime: null,
  clientLogs: { qianxun: [], cloud: [] }
};

const MAX_CLIENT_LOGS = 30;
function pushClientLog(side, eventType, summary) {
  const arr = state.clientLogs[side];
  arr.unshift({ at: new Date().toISOString(), eventType, summary });
  state.clientLogs[side] = arr.slice(0, MAX_CLIENT_LOGS);
}

const elements = {
  toastContainer: document.querySelector("#toastContainer"),
  agentStatusBadge: document.querySelector("#agentStatusBadge"),
  bridgeIdValue: document.querySelector("#bridgeIdValue"),
  runtimeDurationValue: document.querySelector("#runtimeDurationValue"),
  qianxunStatusBadge: document.querySelector("#qianxunStatusBadge"),
  qianxunListenInput: document.querySelector("#qianxunListenInput"),
  qianxunAccountWxidInput: document.querySelector("#qianxunAccountWxidInput"),
  qianxunDurationValue: document.querySelector("#qianxunDurationValue"),
  qianxunLogContent: document.querySelector("#qianxunLogContent"),
  copyQianxunBtn: document.querySelector("#copyQianxunBtn"),
  cloudStatusBadge: document.querySelector("#cloudStatusBadge"),
  cloudUrlInput: document.querySelector("#cloudUrlInput"),
  cloudTokenInput: document.querySelector("#cloudTokenInput"),
  cloudDurationValue: document.querySelector("#cloudDurationValue"),
  cloudLogContent: document.querySelector("#cloudLogContent"),
  copyCloudUrlBtn: document.querySelector("#copyCloudUrlBtn")
};

function formatDuration(startedAt) {
  if (!startedAt) return "-";
  const started = new Date(startedAt);
  if (Number.isNaN(started.valueOf())) return "-";
  const totalSeconds = Math.max(Math.floor((Date.now() - started.getTime()) / 1000), 0);
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  if (h > 0) return `${h}小时${m}分`;
  if (m > 0) return `${m}分${s}秒`;
  return `${s}秒`;
}

function safeText(v) { return v ? String(v) : "-"; }
function normalizeTone(t) { return t === "error" ? "danger" : (t || "neutral"); }
function normalizeToast(t) { return t === "error" ? "danger" : (t || "info"); }

function setBadge(el, text, tone) {
  el.textContent = text;
  el.className = `status-pill status-pill--${normalizeTone(tone)}`;
}

function showToast(msg, type = "info", dur = 2500) {
  // Toast disabled - events shown in log boxes instead
}

async function apiFetch(url, opts = {}) {
  const res = await fetch(url, { headers: { "Content-Type": "application/json" }, ...opts });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "请求失败");
  return data;
}

function renderState(runtime) {
  state.runtime = runtime;
  // 顶部状态
  const isRunning = runtime.status === "running";
  elements.agentStatusBadge.innerHTML = `<span class="status-dot status-dot--${isRunning ? "success" : "danger"}"></span><span>${isRunning ? "运行中" : "异常"}</span>`;
  elements.bridgeIdValue.textContent = safeText(runtime.bridgeId);
  elements.runtimeDurationValue.textContent = formatDuration(runtime.startedAt);
  // 左侧微信
  const qxConnected = runtime.qianxun?.connected;
  setBadge(elements.qianxunStatusBadge, qxConnected ? "已连接" : "未连接", qxConnected ? "success" : "warning");
  elements.qianxunListenInput.value = runtime.access?.qianxunReverseUrls?.[0] || "";
  elements.qianxunDurationValue.textContent = qxConnected ? formatDuration(runtime.qianxun?.connectedAt) : "-";
  // 右侧云端
  const cloudConnected = runtime.cloudRelay?.connected;
  const cloudDisabled = runtime.cloudRelay?.disabledReason;
  const cloudText = cloudConnected ? "已连接" : cloudDisabled ? "未配置" : "未连接";
  const cloudTone = cloudConnected ? "success" : cloudDisabled ? "neutral" : "warning";
  setBadge(elements.cloudStatusBadge, cloudText, cloudTone);
  elements.cloudDurationValue.textContent = cloudConnected ? formatDuration(runtime.cloudRelay?.connectedAt) : cloudDisabled ? "等待配置" : "-";

  // 执行日志：合并服务端事件与本地操作日志
  const events = runtime.recentEvents || [];
  const wechatEvents = [...state.clientLogs.qianxun, ...events.filter(e => (e.eventType || "").startsWith("wechat."))];
  const cloudEvents = [...state.clientLogs.cloud, ...events.filter(e => !(e.eventType || "").startsWith("wechat."))];
  elements.qianxunLogContent.textContent = formatLogLines(wechatEvents);
  elements.cloudLogContent.textContent = formatLogLines(cloudEvents);
}

function formatLogLines(events) {
  if (!events.length) return ":-";
  return events
    .slice(0, 50)
    .map(e => {
      const t = e.at ? new Date(e.at).toLocaleTimeString("zh-CN", { hour12: false }) : "";
      return `[${t}] ${e.eventType || ""} ${e.summary || ""}`.trim();
    })
    .join("\n");
}

function renderConfig(cfg) {
  state.config = cfg;
  elements.qianxunAccountWxidInput.value = cfg.qianxun?.accountWxid || "";
  elements.cloudUrlInput.value = cfg.cloudRelay?.url || "";
}

async function loadBootstrap() {
  const data = await apiFetch("/api/bootstrap");
  renderConfig(data.config);
  renderState(data.state);
}

async function refreshState() {
  const data = await apiFetch("/api/state");
  renderState(data);
}

async function saveQianxun() {
  const wxid = elements.qianxunAccountWxidInput.value.trim();
  if (!wxid) { showToast("请输入微信 ID", "warning"); return; }
  const next = structuredClone(state.config);
  next.qianxun.accountWxid = wxid;
  try {
    const data = await apiFetch("/api/config", { method: "PUT", body: JSON.stringify({ config: next }) });
    state.config = next;
    pushClientLog("qianxun", "config.saved", "微信 ID 已保存");
    renderConfig(next);
    renderState(data.state);
  } catch (e) {
    pushClientLog("qianxun", "config.error", e.message || "保存失败");
    renderState(state.runtime || {});
  }
}

async function saveCloud() {
  const url = elements.cloudUrlInput.value.trim();
  if (!url) { showToast("请输入服务器地址", "warning"); return; }
  const next = structuredClone(state.config);
  next.cloudRelay.url = url;
  const token = elements.cloudTokenInput.value.trim();
  if (token) next.cloudRelay.authToken = token;
  try {
    const data = await apiFetch("/api/config", { method: "PUT", body: JSON.stringify({ config: next }) });
    state.config = next;
    pushClientLog("cloud", "config.saved", "云服务器配置已保存");
    renderConfig(next);
    renderState(data.state);
    elements.cloudTokenInput.value = "";
  } catch (e) {
    pushClientLog("cloud", "config.error", e.message || "保存失败");
    renderState(state.runtime || {});
  }
}

async function copyAddr() {
  try {
    await navigator.clipboard.writeText(elements.qianxunListenInput.value);
    pushClientLog("qianxun", "action", "反向地址已复制");
    renderState(state.runtime || {});
  } catch {
    pushClientLog("qianxun", "action.error", "复制失败");
    renderState(state.runtime || {});
  }
}

async function copyCloudUrl() {
  try {
    await navigator.clipboard.writeText(elements.cloudUrlInput.value);
    pushClientLog("cloud", "action", "服务器地址已复制");
    renderState(state.runtime || {});
  } catch {
    pushClientLog("cloud", "action.error", "复制失败");
    renderState(state.runtime || {});
  }
}

function attachEvents() {
  const qxBtn = elements.qianxunAccountWxidInput.nextElementSibling;
  if (qxBtn) qxBtn.onclick = () => saveQianxun();
  const cloudBtn = elements.cloudTokenInput.nextElementSibling;
  if (cloudBtn) cloudBtn.onclick = () => saveCloud();
  elements.copyQianxunBtn.onclick = () => copyAddr();
  if (elements.copyCloudUrlBtn) elements.copyCloudUrlBtn.onclick = () => copyCloudUrl();
  elements.qianxunAccountWxidInput.onkeypress = e => { if (e.key === "Enter") saveQianxun(); };
  elements.cloudUrlInput.onkeypress = e => { if (e.key === "Enter") saveCloud(); };
  elements.cloudTokenInput.onkeypress = e => { if (e.key === "Enter") saveCloud(); };
}

async function boot() {
  attachEvents();
  await loadBootstrap();
  setInterval(() => { refreshState().catch(() => {}); }, 2500);
}

boot().catch(() => {
  elements.agentStatusBadge.innerHTML = `<span class="status-dot status-dot--danger"></span><span>加载失败</span>`;
});
