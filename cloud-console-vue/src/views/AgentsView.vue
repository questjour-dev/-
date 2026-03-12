<template>
  <!-- ==================== Mobile Agent Management ==================== -->
  <div class="sm:hidden" style="max-width:100vw;overflow-x:hidden">
    <div class="ag-m-page">

      <!-- ── Relay 状态卡 ── -->
      <section class="ag-m-relay" @click="mobileRelayOpen = !mobileRelayOpen">
        <div class="ag-m-relay-head">
          <div class="ag-m-relay-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20V10M18 20V4M6 20v-4"/></svg>
          </div>
          <span class="ag-m-relay-title">Relay 接入</span>
          <span class="ag-m-relay-badge">{{ relayConfig.mode }}</span>
        </div>
        <div class="ag-m-relay-addr">
          <span class="ag-m-relay-addr-text">{{ relayConfig.address }}</span>
          <button class="ag-m-relay-copy" type="button" @click.stop="handleCopyRelayAddress" title="复制">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>
          </button>
        </div>
        <div class="ag-m-relay-tags">
          <span class="ag-m-relay-tag ag-m-relay-tag--green">{{ relayConfig.allowUnknown ? '开放接入' : '白名单模式' }}</span>
          <span class="ag-m-relay-tag ag-m-relay-tag--blue">心跳 {{ relayConfig.pingInterval }}</span>
          <span class="ag-m-relay-tag">{{ relayConfig.healthCheck }}</span>
        </div>
        <div class="ag-m-relay-foot">
          <span class="ag-m-relay-foot-text">上次连接: 刚刚</span>
          <svg :class="['ag-m-relay-chevron', mobileRelayOpen && 'is-open']" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>
        </div>
      </section>

      <!-- Relay 展开配置 -->
      <section v-if="mobileRelayOpen" class="ag-m-relay-detail">
        <MobileFieldRow label="Relay 地址" :model-value="relayConfig.address" :copyable="true" @update:model-value="relayConfig.address = $event" />
        <MobileFieldRow label="共享 Token" :model-value="relayConfig.token" :secret="true" @update:model-value="relayConfig.token = $event" />
        <MobileFieldRow label="接入模式" type="select" :model-value="relayConfig.mode" @update:model-value="relayConfig.mode = $event">
          <option value="Cloud Relay">Cloud Relay</option>
          <option value="Edge Relay">Edge Relay</option>
        </MobileFieldRow>
        <MobileFieldRow label="Ping 周期" :model-value="relayConfig.pingInterval" @update:model-value="relayConfig.pingInterval = $event" />
        <div v-if="relayDirty" class="ag-m-save-row">
          <button class="ag-m-btn-outline" type="button" @click="resetRelayConfig">重置</button>
          <button class="ag-m-btn-primary" type="button" @click="saveRelayConfig">保存 Relay</button>
        </div>
      </section>

      <!-- ── 节点概况信息栏 ── -->
      <section class="ag-m-infobar">
        <h2 class="ag-m-infobar-title">节点概况</h2>
        <div class="ag-m-infobar-grid">
          <div class="ag-m-infobar-cell">
            <span class="ag-m-infobar-label">总节点</span>
            <span class="ag-m-infobar-value ag-m-infobar-value--blue">{{ registry.length }}</span>
          </div>
          <div class="ag-m-infobar-cell">
            <span class="ag-m-infobar-label">在线</span>
            <span class="ag-m-infobar-value ag-m-infobar-value--green">{{ onlineRegistryCount }}</span>
          </div>
          <div class="ag-m-infobar-cell">
            <span class="ag-m-infobar-label">离线</span>
            <span class="ag-m-infobar-value ag-m-infobar-value--amber">{{ offlineRegistryCount }}</span>
          </div>
          <div class="ag-m-infobar-cell">
            <span class="ag-m-infobar-label">打印机</span>
            <span class="ag-m-infobar-value">{{ mobilePrinterCount }}</span>
          </div>
        </div>
        <div class="ag-m-infobar-bar">
          <div class="ag-m-infobar-bar-fill" :style="{ width: mobileOnlinePercent + '%' }" />
        </div>
        <div class="ag-m-infobar-footer">
          <span>在线率 {{ mobileOnlinePercent }}%</span>
        </div>
      </section>

      <!-- ── Agent 卡片列表 ── -->
      <div v-if="registry.length" class="ag-m-list">
        <MobileAccordionCard
          v-for="item in registry" :key="item.bridgeId"
          :icon="item.name.slice(0,1).toUpperCase()"
          :icon-bg="item.connected ? 'bg-emerald-500' : 'bg-slate-400'"
          :title="item.name"
          :status-text="item.connected ? '在线' : '离线'"
          :status-tone="item.connected ? 'success' : 'warning'"
          :metrics="[
            { label: '范围', value: item.scope || '--' },
            { label: '活动', value: item.lastSeen || '--' },
            { label: '打印机', value: mobileAgentPrinterCount(item) + '台' }
          ]"
          :expanded="mobileAgentId === item.bridgeId"
          @toggle="mobileToggleAgent(item)"
        >
          <div class="ag-m-detail">
            <!-- 基础信息 -->
            <div class="ag-m-section-title">基础信息</div>
            <MobileFieldRow label="节点名称" :model-value="registryDraft.name" @update:model-value="registryDraft.name = $event" />
            <MobileFieldRow label="业务范围" :model-value="registryDraft.scope" @update:model-value="registryDraft.scope = $event" />
            <div class="ag-m-readonly-row">
              <span class="ag-m-readonly-label">最近活动</span>
              <span class="ag-m-readonly-value">{{ registryDraft.lastSeen || '--' }}</span>
            </div>
            <MobileFieldRow label="备注说明" type="textarea" :model-value="registryDraft.note" :rows="2" @update:model-value="registryDraft.note = $event" />

            <!-- 打印机配置 -->
            <div class="ag-m-section-title">打印机配置</div>
            <MobileFieldRow label="A4 打印机" type="select" :model-value="registryDraft.printers.a4" @update:model-value="registryDraft.printers.a4 = $event">
              <option value="">未指定</option>
              <option v-for="p in availablePrinters" :key="p" :value="p">{{ p }}</option>
            </MobileFieldRow>
            <MobileFieldRow label="A5 打印机" type="select" :model-value="registryDraft.printers.a5" @update:model-value="registryDraft.printers.a5 = $event">
              <option value="">未指定</option>
              <option v-for="p in availablePrinters" :key="p" :value="p">{{ p }}</option>
            </MobileFieldRow>
            <MobileFieldRow label="热敏打印机" type="select" :model-value="registryDraft.printers.thermal" @update:model-value="registryDraft.printers.thermal = $event">
              <option value="">未指定</option>
              <option v-for="p in availablePrinters" :key="p" :value="p">{{ p }}</option>
            </MobileFieldRow>

            <!-- 操作 -->
            <div class="ag-m-action-row">
              <button class="ag-m-btn-danger" type="button" @click="deleteRegistryItem(item.bridgeId)">删除</button>
              <div class="ag-m-action-spacer" />
              <button class="ag-m-btn-outline" type="button" @click="mobileAgentId = ''">取消</button>
              <button class="ag-m-btn-primary" type="button" @click="saveExpandedRegistryItem()">保存</button>
            </div>
          </div>
        </MobileAccordionCard>
      </div>

      <!-- Empty state -->
      <div v-else class="ag-m-empty">
        <div class="ag-m-empty-icon">🤖</div>
        <p class="ag-m-empty-title">当前没有可编辑的 Agent</p>
        <p class="ag-m-empty-text">新增桥接节点后会显示在这里。</p>
      </div>
    </div>
  </div>

  <!-- ==================== Desktop Agent Management ==================== -->
  <section class="hidden sm:flex agd-root">

    <!-- ── Compact Relay Toolbar ── -->
    <div class="agd-relay-bar">
      <div class="agd-relay-bar-left">
        <div class="agd-relay-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20V10M18 20V4M6 20v-4"/></svg>
        </div>
        <span class="agd-relay-bar-title">Relay 接入</span>
        <StatusPill :label="relayConfig.mode" tone="info" />
        <StatusPill
          :label="relayConfig.allowUnknown ? '开放接入' : '白名单模式'"
          :tone="relayConfig.allowUnknown ? 'warning' : 'success'"
        />
      </div>
      <div class="agd-relay-bar-center">
        <code class="agd-relay-addr">{{ relayConfig.address }}</code>
        <button class="agd-relay-copy" type="button" @click="handleCopyRelayAddress" title="复制地址">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>
        </button>
      </div>
      <div class="agd-relay-bar-right">
        <span class="agd-relay-bar-tag">心跳 {{ relayConfig.pingInterval }}</span>
        <button
          :class="['agd-bar-btn', relayEditing && 'agd-bar-btn--active']"
          type="button"
          @click="relayEditing = !relayEditing"
        >
          {{ relayEditing ? '收起' : '编辑' }}
        </button>
        <button
          class="agd-bar-btn agd-bar-btn--primary"
          type="button"
          :disabled="!relayDirty"
          @click="saveRelayConfig"
        >保存</button>
      </div>
    </div>

    <!-- ── Relay Edit Panel (expandable) ── -->
    <Transition name="agd-slide">
      <div v-if="relayEditing" class="agd-relay-edit">
        <div class="agd-relay-edit-grid">
          <label class="agd-field">
            <span class="agd-field-label">Relay 地址</span>
            <input v-model="relayConfig.address" class="agd-input" type="text" />
          </label>
          <label class="agd-field">
            <span class="agd-field-label">共享 Token</span>
            <input v-model="relayConfig.token" class="agd-input" type="text" />
          </label>
          <label class="agd-field">
            <span class="agd-field-label">接入模式</span>
            <select v-model="relayConfig.mode" class="agd-input">
              <option value="Cloud Relay">Cloud Relay</option>
              <option value="Edge Relay">Edge Relay</option>
            </select>
          </label>
          <label class="agd-field">
            <span class="agd-field-label">Ping 周期</span>
            <input v-model="relayConfig.pingInterval" class="agd-input" type="text" />
          </label>
        </div>
        <div class="agd-relay-edit-foot">
          <div class="agd-relay-edit-info">
            <span>监听: {{ relayDisplay }}</span>
            <span>·</span>
            <span>{{ relayConfig.healthCheck }}</span>
            <span>·</span>
            <span>{{ relayConfig.allowUnknown ? "允许新 Agent 自动接入" : "仅允许已登记 Agent" }}</span>
          </div>
          <div class="agd-relay-edit-actions">
            <button class="agd-bar-btn" type="button" :disabled="!relayDirty" @click="resetRelayConfig">重置</button>
            <button class="agd-bar-btn agd-bar-btn--primary" type="button" :disabled="!relayDirty" @click="saveRelayConfig">保存 Relay</button>
          </div>
        </div>
      </div>
    </Transition>

    <!-- ── Two-Column Layout ── -->
    <div class="agd-layout">

      <!-- Left: Agent Sidebar -->
      <aside class="agd-sidebar">
        <div class="agd-sidebar-head">
          <h2 class="agd-sidebar-title">Agent 节点</h2>
          <span v-if="registry.length" class="agd-count">{{ registry.length }}</span>
        </div>

        <div class="agd-sidebar-stats">
          <div class="agd-stat agd-stat--green">
            <span class="agd-stat-num">{{ onlineRegistryCount }}</span>
            <span class="agd-stat-lbl">在线</span>
          </div>
          <div class="agd-stat agd-stat--amber">
            <span class="agd-stat-num">{{ offlineRegistryCount }}</span>
            <span class="agd-stat-lbl">离线</span>
          </div>
        </div>

        <div v-if="registry.length" class="agd-sidebar-list">
          <button
            v-for="item in registry"
            :key="item.bridgeId"
            type="button"
            :class="['agd-item', { 'is-active': item.bridgeId === expandedBridgeId }]"
            @click="selectRegistryItem(item)"
          >
            <div class="agd-item-top">
              <div :class="['agd-item-avatar', item.connected ? 'agd-item-avatar--online' : 'agd-item-avatar--offline']">
                {{ item.name.slice(0, 1).toUpperCase() }}
              </div>
              <div class="agd-item-copy">
                <div class="agd-item-name">{{ item.name }}</div>
                <div class="agd-item-scope">{{ item.scope }}</div>
              </div>
              <StatusPill :label="item.connected ? '在线' : '离线'" :tone="item.connected ? 'success' : 'warning'" />
            </div>
            <div class="agd-item-meta">
              <span>{{ item.bridgeId }}</span>
              <span>{{ item.lastSeen }}</span>
            </div>
          </button>
        </div>

        <div v-else class="agd-empty-sidebar">
          <p class="agd-empty-title">暂无 Agent</p>
          <p class="agd-empty-text">新增桥接节点后会出现在这里。</p>
        </div>
      </aside>

      <!-- Right: Agent Detail -->
      <section class="agd-main">
        <template v-if="selectedRegistryItem">
          <!-- Header -->
          <div class="agd-main-head">
            <div class="agd-main-head-left">
              <div :class="['agd-main-avatar', selectedRegistryItem.connected ? 'agd-main-avatar--online' : 'agd-main-avatar--offline']">
                {{ selectedRegistryItem.name.slice(0, 1).toUpperCase() }}
              </div>
              <h2 class="agd-main-title">{{ selectedRegistryItem.name }}</h2>
              <StatusPill :label="selectedRegistryItem.connected ? '在线' : '离线'" :tone="selectedRegistryItem.connected ? 'success' : 'warning'" />
              <StatusPill :label="registryDraftDirty ? '待保存' : '已同步'" :tone="registryDraftDirty ? 'warning' : 'success'" />
            </div>
            <div class="agd-main-head-actions">
              <button class="agd-bar-btn agd-bar-btn--danger" type="button" @click="deleteRegistryItem(selectedRegistryItem.bridgeId)">删除</button>
              <button class="agd-bar-btn" type="button" :disabled="!registryDraftDirty" @click="resetRegistryDraft">重置</button>
              <button class="agd-bar-btn agd-bar-btn--primary" type="button" :disabled="!registryDraftDirty" @click="saveExpandedRegistryItem({ collapse: false })">保存配置</button>
            </div>
          </div>

          <!-- Metrics Strip -->
          <div class="agd-metrics">
            <article class="agd-metric">
              <div class="agd-metric-label">业务范围</div>
              <div class="agd-metric-value">{{ selectedRegistryItem.scope }}</div>
            </article>
            <article class="agd-metric">
              <div class="agd-metric-label">最近活动</div>
              <div class="agd-metric-value">{{ selectedRegistryItem.lastSeen }}</div>
            </article>
            <article class="agd-metric">
              <div class="agd-metric-label">Bridge ID</div>
              <div class="agd-metric-value agd-metric-value--mono">{{ selectedRegistryItem.bridgeId }}</div>
            </article>
            <article class="agd-metric">
              <div class="agd-metric-label">打印机</div>
              <div class="agd-metric-value">{{ [registryDraft.printers.a4, registryDraft.printers.a5, registryDraft.printers.thermal].filter(Boolean).length }} 台</div>
            </article>
          </div>

          <!-- Form Sections -->
          <div class="agd-forms">
            <section class="agd-form-panel">
              <div class="agd-form-panel-head">
                <h3 class="agd-form-panel-title">基础信息</h3>
                <p class="agd-form-panel-desc">维护 Agent 的显示名称、业务范围与备注说明。</p>
              </div>
              <div class="agd-form-grid-2">
                <label class="agd-field">
                  <span class="agd-field-label">节点名称</span>
                  <input v-model="registryDraft.name" class="agd-input" type="text" />
                </label>
                <label class="agd-field">
                  <span class="agd-field-label">业务范围</span>
                  <input v-model="registryDraft.scope" class="agd-input" type="text" />
                </label>
              </div>
              <label class="agd-field">
                <span class="agd-field-label">备注说明</span>
                <textarea v-model="registryDraft.note" class="agd-textarea" rows="3"></textarea>
              </label>
            </section>

            <section class="agd-form-panel">
              <div class="agd-form-panel-head">
                <h3 class="agd-form-panel-title">打印机配置</h3>
                <p class="agd-form-panel-desc">将常用纸型与热敏设备映射到当前 Agent。</p>
              </div>
              <div class="agd-form-grid-3">
                <label class="agd-field">
                  <span class="agd-field-label">A4 打印机</span>
                  <select v-model="registryDraft.printers.a4" class="agd-input">
                    <option value="">未指定</option>
                    <option v-for="p in availablePrinters" :key="p" :value="p">{{ p }}</option>
                  </select>
                </label>
                <label class="agd-field">
                  <span class="agd-field-label">A5 打印机</span>
                  <select v-model="registryDraft.printers.a5" class="agd-input">
                    <option value="">未指定</option>
                    <option v-for="p in availablePrinters" :key="p" :value="p">{{ p }}</option>
                  </select>
                </label>
                <label class="agd-field">
                  <span class="agd-field-label">热敏打印机</span>
                  <select v-model="registryDraft.printers.thermal" class="agd-input">
                    <option value="">未指定</option>
                    <option v-for="p in availablePrinters" :key="p" :value="p">{{ p }}</option>
                  </select>
                </label>
              </div>
            </section>
          </div>
        </template>

        <div v-else class="agd-empty-main">
          <svg class="agd-empty-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/></svg>
          <p class="agd-empty-title">请选择一个 Agent</p>
          <p class="agd-empty-text">从左侧列表选中后，这里会显示该 Agent 的详细配置。</p>
        </div>
      </section>
    </div>
  </section>
</template>

<script setup>
import { computed, onMounted, onUnmounted, reactive, ref, watch } from "vue";
import StatusPill from "@/components/StatusPill.vue";
import MobileAccordionCard from "@/components/mobile/MobileAccordionCard.vue";
import MobileFieldRow from "@/components/mobile/MobileFieldRow.vue";
import { useToast } from "@/composables/useToast";
import { useAppStore } from "@/stores/app";
import { apiPost } from "@/lib/api";

const mobileRelayOpen = ref(false);
const mobileAgentId = ref("");
const relayEditing = ref(false);
const REGISTRY_STORAGE_KEY = "tj-cloud-agent-registry";

const clone = (value) => JSON.parse(JSON.stringify(value));
const store = useAppStore();
const toast = useToast();

function createFallbackRegistry() {
  return [
    {
      bridgeId: "bridge-office-01",
      name: "Office Agent",
      scope: "运维值班",
      connected: false,
      lastSeen: "5 分钟前",
      note: "负责办公号与运维群的指令执行和状态回传。",
      printers: { a4: "", a5: "", thermal: "" }
    },
    {
      bridgeId: "bridge-sales-02",
      name: "Sales Agent",
      scope: "业务转发",
      connected: true,
      lastSeen: "刚刚",
      note: "负责销售侧会话接入与消息转发。",
      printers: { a4: "", a5: "", thermal: "" }
    }
  ];
}

function createRelayFromBootstrap(payload) {
  const relay = payload?.config?.relay;

  if (!relay) {
    return {
      address: "ws://127.0.0.1:9081/relay/local-bridge",
      mode: "Cloud Relay",
      token: "shared-token-demo",
      pingInterval: "30s",
      allowUnknown: false,
      healthCheck: "心跳 + 回执"
    };
  }

  const pingSeconds = Number.isFinite(Number(relay.pingIntervalMs))
    ? `${Math.max(1, Math.round(Number(relay.pingIntervalMs) / 1000))}s`
    : "30s";

  return {
    address: relay.publicUrl || "ws://127.0.0.1:9081/relay/local-bridge",
    mode: relay.allowUnknownBridges ? "Cloud Relay" : "Edge Relay",
    token: relay.sharedToken || "",
    pingInterval: pingSeconds,
    allowUnknown: Boolean(relay.allowUnknownBridges),
    healthCheck: "心跳 + 回执"
  };
}

const relayConfig = reactive(createRelayFromBootstrap(store.bootstrap));
const baselineRelayConfig = ref(clone(relayConfig));
const registry = ref(createFallbackRegistry());
const hasStoredRegistry = ref(false);
const expandedBridgeId = ref("");
const registryDraft = reactive({
  name: "",
  scope: "",
  connected: false,
  lastSeen: "",
  note: "",
  printers: { a4: "", a5: "", thermal: "" }
});
const availablePrinters = ref([]);

function toRegistryDraft(item) {
  return {
    name: item?.name || "",
    scope: item?.scope || "",
    connected: Boolean(item?.connected),
    lastSeen: item?.lastSeen || "",
    note: item?.note || "",
    printers: {
      a4: item?.printers?.a4 || "",
      a5: item?.printers?.a5 || "",
      thermal: item?.printers?.thermal || ""
    }
  };
}

function toEditableRegistrySnapshot(item) {
  return JSON.stringify({
    name: String(item?.name || "").trim(),
    scope: String(item?.scope || "").trim(),
    note: String(item?.note || "").trim(),
    printers: {
      a4: String(item?.printers?.a4 || "").trim(),
      a5: String(item?.printers?.a5 || "").trim(),
      thermal: String(item?.printers?.thermal || "").trim()
    }
  });
}

const relayDisplay = computed(() => relayConfig.address.replace(/^ws:\/\//, ""));
const relayDirty = computed(() => JSON.stringify(relayConfig) !== JSON.stringify(baselineRelayConfig.value));
const selectedRegistryItem = computed(() => registry.value.find((item) => item.bridgeId === expandedBridgeId.value) || null);
const onlineRegistryCount = computed(() => registry.value.filter((item) => item.connected).length);
const offlineRegistryCount = computed(() => Math.max(0, registry.value.length - onlineRegistryCount.value));
const mobilePrinterCount = computed(() => registry.value.reduce((sum, item) => sum + [item.printers?.a4, item.printers?.a5, item.printers?.thermal].filter(Boolean).length, 0));
const mobileOnlinePercent = computed(() => registry.value.length ? Math.round((onlineRegistryCount.value / registry.value.length) * 100) : 0);
function mobileAgentPrinterCount(item) { return [item.printers?.a4, item.printers?.a5, item.printers?.thermal].filter(Boolean).length; }
const registryDraftDirty = computed(() => {
  if (!selectedRegistryItem.value) return false;
  return toEditableRegistrySnapshot(registryDraft) !== toEditableRegistrySnapshot(selectedRegistryItem.value);
});

function loadAvailablePrinters() {
  if (typeof window === "undefined") return;

  try {
    const raw = window.localStorage?.getItem("tj-available-printers");
    if (raw) {
      const printers = JSON.parse(raw);
      if (Array.isArray(printers)) availablePrinters.value = printers;
    }
  } catch (error) {
    console.warn("Failed to load cached printers", error);
  }

  fetch("/api/printers")
    .then((res) => res.json())
    .then((data) => {
      if (Array.isArray(data.printers)) {
        const printerNames = data.printers.map((printer) => printer.name || printer);
        availablePrinters.value = printerNames;
        try {
          window.localStorage?.setItem("tj-available-printers", JSON.stringify(printerNames));
        } catch {
          // ignore cache write failure
        }
      }
    })
    .catch((error) => console.warn("Failed to fetch printers from API", error));
}

function normalizeRegistryItem(item) {
  const bridgeId = String(item?.bridgeId || item?.id || "").trim();
  if (!bridgeId) return null;

  return {
    bridgeId,
    name: String(item?.name || item?.title || bridgeId).trim(),
    scope: String(item?.scope || item?.scene || "未分组").trim(),
    connected: Boolean(item?.connected),
    lastSeen: String(item?.lastSeen || item?.lastHeartbeat || item?.updatedAt || "待同步").trim(),
    note: String(item?.note || item?.summary || item?.description || "").trim(),
    printers: {
      a4: String(item?.printers?.a4 || "").trim(),
      a5: String(item?.printers?.a5 || "").trim(),
      thermal: String(item?.printers?.thermal || "").trim()
    }
  };
}

function buildRegistryFromBootstrap(payload) {
  const merged = new Map();
  const liveBridges = payload?.bridges || [];
  const knownBridges = payload?.config?.relay?.knownBridges || [];

  liveBridges.forEach((bridge) => {
    const normalized = normalizeRegistryItem({
      bridgeId: bridge.bridgeId,
      name: bridge.title || bridge.name,
      scope: bridge.scope,
      connected: bridge.connected,
      lastSeen: bridge.connected ? "刚刚" : bridge.lastSeen || bridge.updatedAt || "最近离线",
      note: bridge.note || bridge.summary || "已接入当前工作区"
    });

    if (normalized) merged.set(normalized.bridgeId, normalized);
  });

  knownBridges.forEach((bridge) => {
    const existing = merged.get(bridge.bridgeId);
    const normalized = normalizeRegistryItem({
      bridgeId: bridge.bridgeId,
      name: bridge.title || bridge.name,
      scope: bridge.scope || existing?.scope,
      connected: existing?.connected ?? bridge.connected,
      lastSeen: existing?.lastSeen || bridge.lastSeen || "待同步",
      note: existing?.note || bridge.note || bridge.summary || "已登记到 Registry"
    });

    if (normalized) merged.set(normalized.bridgeId, { ...normalized, ...existing });
  });

  return merged.size ? Array.from(merged.values()) : createFallbackRegistry();
}

function readStoredRegistry() {
  if (typeof window === "undefined") return { found: false, data: [] };

  try {
    const raw = window.localStorage?.getItem(REGISTRY_STORAGE_KEY);
    if (raw === null) return { found: false, data: [] };

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return { found: true, data: [] };

    return {
      found: true,
      data: parsed.map((item) => normalizeRegistryItem(item)).filter(Boolean)
    };
  } catch (error) {
    console.warn("Failed to read stored registry", error);
    return { found: false, data: [] };
  }
}

function persistRegistry() {
  if (typeof window === "undefined") return;

  try {
    window.localStorage?.setItem(REGISTRY_STORAGE_KEY, JSON.stringify(registry.value));
    hasStoredRegistry.value = true;
  } catch {
    toast.warning("本地存储不可用，当前改动仅保留在本次会话。");
  }
}

function syncRegistryFromSources() {
  const stored = readStoredRegistry();

  if (stored.found) {
    registry.value = stored.data;
    hasStoredRegistry.value = true;
    return;
  }

  hasStoredRegistry.value = false;
  registry.value = buildRegistryFromBootstrap(store.bootstrap);
}

function populateRegistryDraft(item) {
  Object.assign(registryDraft, toRegistryDraft(item));
}

function validateRegistryDraft() {
  if (!registryDraft.name.trim()) {
    toast.warning("请先填写 Agent 名称。");
    return false;
  }

  if (!registryDraft.scope.trim()) {
    toast.warning("请先填写业务范围。");
    return false;
  }

  return true;
}

function selectRegistryItem(item) {
  if (!item || item.bridgeId === expandedBridgeId.value) return;

  if (registryDraftDirty.value && typeof window !== "undefined") {
    const confirmed = window.confirm("当前 Agent 有未保存修改，切换后会丢失这些改动，是否继续？");
    if (!confirmed) return;
  }

  expandedBridgeId.value = item.bridgeId;
  populateRegistryDraft(item);
}

function collapseRegistryItem() {
  expandedBridgeId.value = "";
}

function resetRegistryDraft() {
  if (!selectedRegistryItem.value) return;
  populateRegistryDraft(selectedRegistryItem.value);
}

function saveExpandedRegistryItem(options = {}) {
  const { collapse = true } = options;

  if (!expandedBridgeId.value || !validateRegistryDraft()) return;

  const target = registry.value.find((item) => item.bridgeId === expandedBridgeId.value);
  if (!target) {
    collapseRegistryItem();
    return;
  }

  Object.assign(target, {
    ...clone(registryDraft),
    name: registryDraft.name.trim(),
    scope: registryDraft.scope.trim(),
    lastSeen: registryDraft.lastSeen.trim(),
    note: registryDraft.note.trim(),
    printers: {
      a4: registryDraft.printers?.a4 || "",
      a5: registryDraft.printers?.a5 || "",
      thermal: registryDraft.printers?.thermal || ""
    }
  });

  persistRegistry();
  toast.success(`${target.name} 已保存`);

  if (collapse) {
    mobileAgentId.value = "";
    collapseRegistryItem();
    return;
  }

  populateRegistryDraft(target);
}

function deleteRegistryItem(bridgeId) {
  const target = registry.value.find((item) => item.bridgeId === bridgeId);
  if (!target) return;

  if (typeof window !== "undefined") {
    const confirmed = window.confirm(`确认删除 Agent “${target.name}” 吗？`);
    if (!confirmed) return;
  }

  const index = registry.value.findIndex((item) => item.bridgeId === bridgeId);
  if (index === -1) return;

  registry.value.splice(index, 1);
  persistRegistry();

  if (expandedBridgeId.value === bridgeId) expandedBridgeId.value = "";
  if (mobileAgentId.value === bridgeId) mobileAgentId.value = "";

  toast.success(`${target.name} 已删除`);
}

function resetRelayConfig() {
  Object.assign(relayConfig, clone(baselineRelayConfig.value));
}

async function saveRelayConfig() {
  const relayConfigData = {
    publicUrl: relayConfig.address,
    sharedToken: relayConfig.token,
    allowUnknownBridges: relayConfig.allowUnknown,
    pingIntervalMs: Number.parseInt(relayConfig.pingInterval, 10) * 1000 || 30000
  };

  try {
    await apiPost("/api/config/relay", { relay: relayConfigData });
    baselineRelayConfig.value = clone(relayConfig);
    toast.success("Relay 配置已保存到服务端");
  } catch (error) {
    toast.error(`保存失败: ${error.message}`);
  }
}

function mobileToggleAgent(item) {
  if (mobileAgentId.value === item.bridgeId) {
    mobileAgentId.value = "";
    if (expandedBridgeId.value === item.bridgeId) expandedBridgeId.value = "";
    return;
  }

  mobileAgentId.value = item.bridgeId;
  expandedBridgeId.value = item.bridgeId;
  populateRegistryDraft(item);
}

async function handleCopyRelayAddress() {
  if (!navigator.clipboard?.writeText) {
    toast.warning("当前环境不支持自动复制。");
    return;
  }

  try {
    await navigator.clipboard.writeText(relayConfig.address);
    toast.success("Relay 地址已复制");
  } catch {
    toast.error("复制失败，请手动复制。");
  }
}

let bridgeRefreshTimer = null;
let refreshInFlight = false;

async function refreshBridges() {
  if (refreshInFlight) return;
  refreshInFlight = true;
  try {
    await store.hydrateBootstrap();
    const bridges = store.bootstrap?.bridges || [];
    if (!bridges.length || !registry.value.length) return;

    let changed = false;
    registry.value.forEach((item) => {
      const bridge = bridges.find((c) => c.bridgeId === item.bridgeId);
      if (!bridge) return;
      const nextConnected = bridge.connected;
      const nextLastSeen = bridge.connected ? "刚刚" : bridge.lastSeen || item.lastSeen;
      if (item.connected !== nextConnected || item.lastSeen !== nextLastSeen) {
        item.connected = nextConnected;
        item.lastSeen = nextLastSeen;
        changed = true;
      }
    });

    if (changed && selectedRegistryItem.value && !registryDraftDirty.value) {
      populateRegistryDraft(selectedRegistryItem.value);
    }
  } finally {
    refreshInFlight = false;
  }
}

function syncRelayFromBootstrap() {
  if (relayDirty.value) return;
  const relay = store.bootstrap?.config?.relay;
  if (!relay) return;
  const nextRelay = createRelayFromBootstrap(store.bootstrap);
  const keys = Object.keys(nextRelay);
  const same = keys.every((k) => relayConfig[k] === nextRelay[k]);
  if (same) return;
  Object.assign(relayConfig, nextRelay);
  baselineRelayConfig.value = clone(nextRelay);
}

onMounted(() => {
  syncRegistryFromSources();
  syncRelayFromBootstrap();
  loadAvailablePrinters();
  bridgeRefreshTimer = setInterval(refreshBridges, 30000);
});

onUnmounted(() => {
  if (bridgeRefreshTimer) {
    clearInterval(bridgeRefreshTimer);
    bridgeRefreshTimer = null;
  }
});

watch(
  () => store.bootstrap?.config?.relay,
  () => syncRelayFromBootstrap(),
  { immediate: true }
);

watch(
  () => store.bootstrap?.bridges?.map((b) => `${b.bridgeId}:${b.connected}`).join(","),
  () => {
    if (hasStoredRegistry.value) return;
    registry.value = buildRegistryFromBootstrap(store.bootstrap);
  },
  { immediate: true }
);

watch(
  () => registry.value.map((item) => item.bridgeId).join("|"),
  () => {
    if (!registry.value.length) {
      expandedBridgeId.value = "";
      return;
    }

    const current = registry.value.find((item) => item.bridgeId === expandedBridgeId.value);
    if (current) return;

    expandedBridgeId.value = registry.value[0].bridgeId;
    populateRegistryDraft(registry.value[0]);
  },
  { immediate: true }
);
</script>

<style scoped>
/* ═══════════════════════════════════════════
   Desktop Agent Management — agd-* namespace
   ═══════════════════════════════════════════ */

.agd-root{
  flex-direction:column;
  gap:10px;
  max-width:1440px;
  width:100%;
  margin:0 auto;
  padding:12px 16px 32px;
}

/* ── Relay Toolbar ── */
.agd-relay-bar{
  display:flex;
  align-items:center;
  gap:12px;
  border:1px solid #e2e8f0;
  border-radius:8px;
  background:#fff;
  padding:10px 16px;
  box-shadow:0 1px 3px rgba(15,23,42,.04);
}
.agd-relay-bar-left{display:flex;align-items:center;gap:10px;flex-shrink:0}
.agd-relay-icon{width:32px;height:32px;flex-shrink:0;border-radius:6px;background:#2563eb;display:grid;place-items:center}
.agd-relay-icon svg{width:16px;height:16px}
.agd-relay-bar-title{font-size:14px;font-weight:700;color:#1e293b;white-space:nowrap}
.agd-relay-bar-center{flex:1;min-width:0;display:flex;align-items:center;gap:6px;background:#f8fafc;border:1px solid #f1f5f9;border-radius:6px;padding:6px 10px;margin:0 8px}
.agd-relay-addr{flex:1;min-width:0;font-size:12.5px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-weight:600;color:#334155;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;background:none;border:none;padding:0}
.agd-relay-copy{width:28px;height:28px;flex-shrink:0;display:grid;place-items:center;border:none;background:none;color:#64748b;cursor:pointer;border-radius:4px;padding:0;transition:background .15s}
.agd-relay-copy:hover{background:#e2e8f0}
.agd-relay-copy svg{width:14px;height:14px}
.agd-relay-bar-right{display:flex;align-items:center;gap:8px;flex-shrink:0}
.agd-relay-bar-tag{font-size:12px;font-weight:600;color:#64748b;white-space:nowrap;padding:4px 10px;border:1px solid #e2e8f0;border-radius:5px;background:#f8fafc}

/* ── Shared Button (toolbar + form) ── */
.agd-bar-btn{
  display:inline-flex;align-items:center;justify-content:center;
  height:32px;border-radius:6px;border:1px solid #d7dee8;background:#fff;
  padding:0 14px;font-size:12px;font-weight:600;color:#334155;
  white-space:nowrap;cursor:pointer;transition:all .15s;
}
.agd-bar-btn:hover:not(:disabled){border-color:#c2d0de;background:#f8fbff}
.agd-bar-btn:disabled{cursor:not-allowed;opacity:.4}
.agd-bar-btn--active{border-color:#93c5fd;background:#eff6ff;color:#2563eb}
.agd-bar-btn--primary{border-color:#2563eb;background:#2563eb;color:#fff;box-shadow:0 2px 8px rgba(37,99,235,.18)}
.agd-bar-btn--primary:hover:not(:disabled){background:#1d4ed8;border-color:#1d4ed8}
.agd-bar-btn--danger{border-color:#fecaca;background:#fff5f5;color:#dc2626}
.agd-bar-btn--danger:hover:not(:disabled){background:#fee2e2;border-color:#fca5a5}

/* ── Relay Edit Panel ── */
.agd-relay-edit{
  border:1px solid #e2e8f0;border-radius:8px;background:#fff;
  padding:16px;box-shadow:0 1px 3px rgba(15,23,42,.04);
}
.agd-relay-edit-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}
.agd-relay-edit-foot{display:flex;align-items:center;justify-content:space-between;margin-top:12px;padding-top:12px;border-top:1px solid #f1f5f9}
.agd-relay-edit-info{display:flex;align-items:center;gap:8px;font-size:12px;color:#94a3b8;flex-wrap:wrap}
.agd-relay-edit-actions{display:flex;gap:8px}

.agd-slide-enter-active,.agd-slide-leave-active{transition:all .2s ease;overflow:hidden}
.agd-slide-enter-from,.agd-slide-leave-to{opacity:0;max-height:0;padding-top:0;padding-bottom:0;margin-top:-10px}
.agd-slide-enter-to,.agd-slide-leave-from{opacity:1;max-height:200px}

/* ── Shared Input ── */
.agd-input{
  height:36px;width:100%;border-radius:6px;border:1px solid #d9e2ec;
  background:#fff;padding:0 12px;font-size:13px;color:#0f172a;
  outline:none;transition:border-color .15s,box-shadow .15s;
}
.agd-input:focus{border-color:#3b82f6;box-shadow:0 0 0 3px rgba(59,130,246,.1)}
.agd-input:disabled{cursor:not-allowed;opacity:.55}

.agd-textarea{
  width:100%;min-height:80px;resize:vertical;border-radius:6px;
  border:1px solid #d9e2ec;background:#fff;padding:10px 12px;
  font-size:13px;line-height:1.6;color:#0f172a;outline:none;
  transition:border-color .15s,box-shadow .15s;
}
.agd-textarea:focus{border-color:#3b82f6;box-shadow:0 0 0 3px rgba(59,130,246,.1)}

.agd-field{display:grid;gap:5px;min-width:0}
.agd-field-label{font-size:12px;font-weight:600;color:#64748b}

/* ── Two-Column Layout ── */
.agd-layout{
  display:grid;
  grid-template-columns:300px minmax(0,1fr);
  gap:10px;
  min-height:calc(100vh - 200px);
}

/* ── Sidebar ── */
.agd-sidebar{
  display:flex;flex-direction:column;gap:12px;
  border:1px solid #e2e8f0;border-radius:8px;background:#fff;
  padding:16px;box-shadow:0 1px 3px rgba(15,23,42,.04);
  overflow:hidden;
}
.agd-sidebar-head{display:flex;align-items:center;justify-content:space-between;gap:8px}
.agd-sidebar-title{font-size:16px;font-weight:700;color:#0f172a;margin:0}
.agd-count{
  display:inline-flex;min-width:26px;height:26px;align-items:center;
  justify-content:center;border-radius:999px;background:#eff6ff;
  padding:0 8px;font-size:12px;font-weight:700;color:#2563eb;
}
.agd-sidebar-stats{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.agd-stat{
  display:flex;align-items:center;gap:8px;
  border:1px solid #e2e8f0;border-radius:6px;background:#f8fafc;padding:10px 12px;
}
.agd-stat-num{font-size:20px;font-weight:800;line-height:1;color:#0f172a}
.agd-stat-lbl{font-size:11px;font-weight:600;color:#94a3b8;text-transform:uppercase;letter-spacing:.05em}
.agd-stat--green .agd-stat-num{color:#059669}
.agd-stat--amber .agd-stat-num{color:#d97706}

.agd-sidebar-list{
  display:flex;flex-direction:column;gap:6px;
  flex:1;overflow-y:auto;overflow-x:hidden;
  margin:0 -4px;padding:0 4px;
}

/* ── Sidebar Item ── */
.agd-item{
  display:flex;flex-direction:column;gap:8px;width:100%;
  border:1px solid #e2e8f0;border-left:3px solid transparent;
  border-radius:8px;background:#fff;padding:10px 12px;
  text-align:left;cursor:pointer;
  transition:border-color .15s,background .15s,box-shadow .15s;
}
.agd-item:hover{border-color:#cbd5e1;background:#fafbfc}
.agd-item.is-active{
  border-left-color:#2563eb;background:#f0f6ff;
  box-shadow:0 2px 8px rgba(37,99,235,.08);
}
.agd-item-top{display:flex;align-items:center;gap:10px}
.agd-item-avatar{
  width:34px;height:34px;flex-shrink:0;border-radius:8px;
  display:grid;place-items:center;font-size:13px;font-weight:700;color:#fff;
}
.agd-item-avatar--online{background:linear-gradient(135deg,#059669,#34d399)}
.agd-item-avatar--offline{background:linear-gradient(135deg,#94a3b8,#cbd5e1)}
.agd-item-copy{flex:1;min-width:0}
.agd-item-name{font-size:13px;font-weight:600;color:#1e293b;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.agd-item-scope{font-size:11px;color:#94a3b8;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin-top:1px}
.agd-item-meta{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:11px;color:#94a3b8}
.agd-item-meta span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}

/* ── Main Detail Panel ── */
.agd-main{
  display:flex;flex-direction:column;gap:12px;
  border:1px solid #e2e8f0;border-radius:8px;background:#fff;
  padding:20px;box-shadow:0 1px 3px rgba(15,23,42,.04);
}

.agd-main-head{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
.agd-main-head-left{display:flex;align-items:center;gap:10px;min-width:0;flex-wrap:wrap}
.agd-main-avatar{
  width:40px;height:40px;flex-shrink:0;border-radius:10px;
  display:grid;place-items:center;font-size:16px;font-weight:700;color:#fff;
}
.agd-main-avatar--online{background:linear-gradient(135deg,#059669,#34d399)}
.agd-main-avatar--offline{background:linear-gradient(135deg,#94a3b8,#cbd5e1)}
.agd-main-title{font-size:20px;font-weight:700;color:#0f172a;margin:0}
.agd-main-head-actions{display:flex;align-items:center;gap:8px;flex-shrink:0}

/* ── Metrics Strip ── */
.agd-metrics{
  display:grid;grid-template-columns:repeat(4,1fr);gap:10px;
}
.agd-metric{
  border:1px solid #e2e8f0;border-radius:6px;background:#f8fafc;
  padding:12px 14px;min-width:0;
}
.agd-metric-label{font-size:11px;font-weight:700;color:#94a3b8;text-transform:uppercase;letter-spacing:.06em}
.agd-metric-value{margin-top:4px;font-size:14px;font-weight:600;color:#0f172a;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.agd-metric-value--mono{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12.5px}

/* ── Form Sections ── */
.agd-forms{display:grid;grid-template-columns:repeat(2,1fr);gap:12px}
.agd-form-panel{
  display:flex;flex-direction:column;gap:12px;
  border:1px solid #e2e8f0;border-radius:8px;background:#f8fafc;padding:16px;
}
.agd-form-panel-head{display:grid;gap:3px}
.agd-form-panel-title{font-size:15px;font-weight:700;color:#0f172a;margin:0}
.agd-form-panel-desc{font-size:12px;color:#64748b;line-height:1.5}
.agd-form-grid-2{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.agd-form-grid-3{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}

/* ── Empty States ── */
.agd-empty-sidebar,.agd-empty-main{
  display:flex;flex-direction:column;align-items:center;justify-content:center;
  gap:6px;flex:1;min-height:200px;text-align:center;padding:20px;
}
.agd-empty-icon{width:48px;height:48px;color:#cbd5e1;margin-bottom:8px}
.agd-empty-title{font-size:15px;font-weight:700;color:#334155;margin:0}
.agd-empty-text{font-size:13px;color:#94a3b8;margin:0}

/* ── Responsive ── */
@media (max-width:1279px){
  .agd-relay-edit-grid{grid-template-columns:repeat(2,1fr)}
  .agd-metrics{grid-template-columns:repeat(2,1fr)}
  .agd-forms{grid-template-columns:1fr}
  .agd-form-grid-3{grid-template-columns:1fr 1fr}
}

@media (max-width:1023px){
  .agd-layout{grid-template-columns:260px minmax(0,1fr)}
  .agd-relay-bar{flex-wrap:wrap}
  .agd-relay-bar-center{order:10;flex-basis:100%;margin:0}
}

/* ═══ Mobile Agent Page ═══ */
.ag-m-page{display:flex;flex-direction:column;gap:8px;padding:1px;max-width:100%;overflow-x:hidden;box-sizing:border-box}

/* Relay card */
.ag-m-relay{background:#fff;border:1px solid #e8ecf1;border-left:3px solid #2563eb;border-radius:8px;padding:12px 14px;cursor:pointer;-webkit-tap-highlight-color:transparent}
.ag-m-relay-head{display:flex;align-items:center;gap:8px}
.ag-m-relay-icon{width:28px;height:28px;flex-shrink:0;border-radius:6px;background:#2563eb;display:flex;align-items:center;justify-content:center}
.ag-m-relay-icon svg{width:15px;height:15px}
.ag-m-relay-title{font-size:14px;font-weight:700;color:#1e293b;flex:1;min-width:0}
.ag-m-relay-badge{font-size:11px;font-weight:600;color:#2563eb;background:#eff6ff;border-radius:4px;padding:2px 8px;white-space:nowrap;flex-shrink:0}
.ag-m-relay-addr{margin-top:8px;display:flex;align-items:center;gap:6px;background:#f8fafc;border:1px solid #f1f5f9;border-radius:6px;padding:7px 10px}
.ag-m-relay-addr-text{flex:1;min-width:0;font-size:12px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-weight:600;color:#334155;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ag-m-relay-copy{width:28px;height:28px;flex-shrink:0;display:flex;align-items:center;justify-content:center;border:none;background:none;color:#64748b;cursor:pointer;padding:0;border-radius:4px}
.ag-m-relay-copy:active{background:#e2e8f0}
.ag-m-relay-copy svg{width:14px;height:14px}
.ag-m-relay-tags{margin-top:8px;display:flex;flex-wrap:wrap;gap:6px}
.ag-m-relay-tag{display:inline-flex;align-items:center;gap:4px;font-size:11px;font-weight:600;color:#475569;white-space:nowrap}
.ag-m-relay-tag::before{content:'';width:6px;height:6px;border-radius:50%;background:#94a3b8;flex-shrink:0}
.ag-m-relay-tag--green::before{background:#059669}
.ag-m-relay-tag--green{color:#059669}
.ag-m-relay-tag--blue::before{background:#2563eb}
.ag-m-relay-tag--blue{color:#2563eb}
.ag-m-relay-foot{margin-top:8px;padding-top:8px;border-top:1px solid #f1f5f9;display:flex;align-items:center;justify-content:space-between}
.ag-m-relay-foot-text{font-size:11px;font-weight:500;color:#94a3b8}
.ag-m-relay-chevron{width:16px;height:16px;color:#94a3b8;transition:transform .2s;flex-shrink:0}
.ag-m-relay-chevron.is-open{transform:rotate(180deg)}

/* Relay expanded detail */
.ag-m-relay-detail{background:#fff;border:1px solid #e8ecf1;border-left:3px solid #2563eb;border-radius:8px;padding:12px 14px;display:flex;flex-direction:column;gap:10px}

/* Info bar */
.ag-m-infobar{background:#fff;border:1px solid #e8ecf1;border-radius:8px;padding:12px 14px;overflow:hidden}
.ag-m-infobar-title{font-size:13px;font-weight:700;color:#1e293b;margin:0 0 8px}
.ag-m-infobar-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:0;border:1px solid #f1f5f9;border-radius:6px;overflow:hidden}
.ag-m-infobar-cell{display:flex;flex-direction:column;align-items:center;gap:2px;padding:8px 4px;position:relative}
.ag-m-infobar-cell+.ag-m-infobar-cell{border-left:1px solid #f1f5f9}
.ag-m-infobar-label{font-size:10px;font-weight:600;color:#94a3b8;white-space:nowrap}
.ag-m-infobar-value{font-size:18px;font-weight:800;color:#334155}
.ag-m-infobar-value--blue{color:#2563eb}
.ag-m-infobar-value--green{color:#059669}
.ag-m-infobar-value--amber{color:#d97706}
.ag-m-infobar-bar{height:3px;background:#e8ecf1;border-radius:2px;margin-top:10px;overflow:hidden}
.ag-m-infobar-bar-fill{height:100%;background:#059669;border-radius:2px;transition:width .3s}
.ag-m-infobar-footer{margin-top:6px;font-size:11px;font-weight:600;color:#94a3b8}

/* Agent list */
.ag-m-list{display:flex;flex-direction:column;gap:8px}

/* Expanded detail */
.ag-m-detail{display:flex;flex-direction:column;gap:10px}
.ag-m-section-title{font-size:12px;font-weight:700;color:#475569;padding-top:4px;border-top:1px solid #f1f5f9;margin-top:2px}
.ag-m-readonly-row{display:flex;align-items:center;justify-content:space-between;padding:6px 0}
.ag-m-readonly-label{font-size:12px;font-weight:600;color:#94a3b8}
.ag-m-readonly-value{font-size:13px;font-weight:600;color:#64748b}

/* Action buttons */
.ag-m-action-row{display:flex;align-items:center;gap:8px;padding-top:4px}
.ag-m-action-spacer{flex:1}
.ag-m-save-row{display:flex;gap:8px;padding-top:4px}
.ag-m-btn-outline{flex:1;height:38px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;font-size:13px;font-weight:600;color:#334155;cursor:pointer}
.ag-m-btn-outline:active{background:#f1f5f9}
.ag-m-btn-primary{flex:1;height:38px;border:none;border-radius:6px;background:#2563eb;font-size:13px;font-weight:700;color:#fff;cursor:pointer;box-shadow:0 2px 8px rgba(37,99,235,.2)}
.ag-m-btn-primary:active{background:#1d4ed8}
.ag-m-btn-danger{height:38px;border:1px solid #fecaca;border-radius:6px;background:#fff5f5;font-size:12px;font-weight:600;color:#dc2626;cursor:pointer;padding:0 14px;white-space:nowrap}
.ag-m-btn-danger:active{background:#fee2e2}

/* Empty state */
.ag-m-empty{text-align:center;padding:40px 20px}
.ag-m-empty-icon{font-size:40px;margin-bottom:12px}
.ag-m-empty-title{font-size:15px;font-weight:700;color:#1e293b}
.ag-m-empty-text{font-size:12px;color:#94a3b8;margin-top:4px}
</style>
