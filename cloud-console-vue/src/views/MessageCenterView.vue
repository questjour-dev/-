<template>
  <!-- ==================== Mobile Message Center ==================== -->
  <div class="hidden">
    <div class="m-page-body" :class="mcMobileDirty && 'm-page-body--pad-bottom'">
      <div v-if="!modules.length" class="m-empty">
        <div class="m-empty-icon">📋</div>
        <p class="m-empty-title">暂无模块数据</p>
        <p class="m-empty-text">当前工作区还没有可维护的信息模块。</p>
      </div>

      <MobileAccordionCard
        v-for="item in modules" :key="item.id"
        icon="📋" :icon-bg="item.enabled ? 'bg-blue-500' : 'bg-slate-400'"
        :title="item.name"
        :status-text="item.enabled ? '启用' : '停用'"
        :status-tone="item.enabled ? 'success' : 'warning'"
        :snippet="`${item.routeKey} · ${item.channel}`"
        :metrics="[
          { label: '路由键', value: item.routeKey || '--' },
          { label: '通道', value: item.channel || '--' },
          { label: '范围', value: item.scope || '--' }
        ]"
        :expanded="mcExpandedId === item.id"
        @toggle="mcToggle(item.id)"
      >
        <div class="space-y-4">
          <MobileToggleRow label="启用状态" :model-value="item.enabled" @update:model-value="item.enabled = $event" />
          <MobileFieldRow label="模块名称" :model-value="item.name" @update:model-value="item.name = $event" />
          <MobileFieldRow label="路由键" :model-value="item.routeKey" @update:model-value="item.routeKey = $event" />
          <MobileFieldRow label="模块 ID" :model-value="item.moduleId" @update:model-value="item.moduleId = $event" />
          <MobileFieldRow label="超时策略" :model-value="item.timeout" @update:model-value="item.timeout = $event" />
          <MobileFieldRow label="执行通道" :model-value="item.channel" @update:model-value="item.channel = $event" />
          <MobileFieldRow label="业务范围" :model-value="item.scope" @update:model-value="item.scope = $event" />
          <MobileFieldRow label="摘要说明" type="textarea" :model-value="item.summary" @update:model-value="item.summary = $event" />
          <div class="flex gap-3 pt-1">
            <button class="m-btn m-btn--outline flex-1" type="button" @click="resetModuleById(item.id)">重置</button>
            <button class="m-btn m-btn--primary flex-1" type="button" @click="saveModuleById(item.id)">保存</button>
          </div>
        </div>
      </MobileAccordionCard>
    </div>
  </div>

  <!-- ==================== Desktop / Tablet Layout ==================== -->
  <section class="hidden sm:flex mx-auto w-full max-w-[1440px] flex-col gap-3 px-3 pb-20 pt-3 sm:px-4">
    <div class="grid gap-3 xl:grid-cols-[300px_minmax(0,1fr)]">
      <ConsoleSectionCard eyebrow="Module List" title="模块列表" description="选择模块后进入右侧表单编辑。" class="hidden xl:block xl:min-h-[620px]">
        <div v-if="modules.length" class="space-y-1.5">
          <button v-for="item in modules" :key="item.id" type="button"
            :class="['w-full rounded-[10px] border px-3 py-2 text-left transition', item.id === activeModuleId ? 'border-blue-300 bg-blue-50/70 shadow-[0_6px_16px_rgba(37,99,235,0.12)]' : 'border-slate-200 bg-slate-50/70 hover:border-slate-300 hover:bg-white']"
            @click="activeModuleId = item.id">
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                <p :class="['truncate text-[13px] font-semibold leading-tight', item.id === activeModuleId ? 'text-blue-700' : 'text-slate-950']">{{ item.name }}</p>
                <p class="mt-0.5 truncate text-[11px] font-medium text-slate-500">{{ item.routeKey }}</p>
              </div>
              <StatusPill :label="item.enabled ? '启用' : '停用'" :tone="item.enabled ? 'success' : 'warning'" />
            </div>
            <p class="mt-1.5 line-clamp-2 text-[12px] leading-[1.45] text-slate-500">{{ item.summary || '暂无摘要说明' }}</p>
          </button>
        </div>
        <div v-else class="rounded-[10px] border border-dashed border-slate-200 bg-slate-50/80 px-4 py-6 text-center">
          <p class="text-sm font-semibold text-slate-950">暂无模块数据</p>
        </div>
      </ConsoleSectionCard>

      <!-- Desktop: Module selector strip (tablet) -->
      <div class="xl:hidden">
        <div v-if="modules.length" class="mc-module-strip -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          <button v-for="item in modules" :key="item.id" type="button"
            :class="['flex shrink-0 items-center gap-2 rounded-xl border px-3.5 py-2 text-left transition-all', item.id === activeModuleId ? 'border-blue-300 bg-blue-50' : 'border-slate-200 bg-white shadow-sm']"
            @click="activeModuleId = item.id">
            <span :class="['block h-2 w-2 shrink-0 rounded-full', item.enabled ? 'bg-emerald-500' : 'bg-amber-400']" />
            <span :class="['whitespace-nowrap text-[13px] font-bold', item.id === activeModuleId ? 'text-blue-700' : 'text-slate-800']">{{ item.name }}</span>
          </button>
        </div>
      </div>

      <section class="min-w-0 rounded-[14px] border border-slate-200/80 bg-white p-3.5 shadow-[0_8px_22px_rgba(15,23,42,0.04)]">
        <div class="space-y-3">
          <div class="rounded-[10px] bg-slate-50/70 p-3">
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                <div class="flex flex-wrap items-center gap-2">
                  <h2 class="text-[20px] font-semibold text-slate-900">{{ activeModule.name }}</h2>
                  <StatusPill :label="activeModule.enabled ? '已启用' : '停用中'" :tone="activeModule.enabled ? 'success' : 'warning'" />
                </div>
                <p class="mt-0.5 truncate text-[13px] text-slate-500">{{ activeModule.moduleId }} · {{ activeModule.routeKey }}</p>
              </div>
            </div>
            <div class="mt-2 grid gap-2 rounded-[10px] border border-slate-200/80 bg-white/75 p-2.5 xl:grid-cols-[minmax(180px,1.1fr)_repeat(3,minmax(0,1fr))]">
              <div class="rounded-[8px] border border-slate-200/80 bg-slate-50/80 px-3 py-2.5">
                <p class="text-[13px] font-semibold text-slate-900">{{ activeModule.name }}</p>
                <p class="mt-1 text-[12px] leading-[1.45] text-slate-500">快速确认执行通道、业务范围和超时策略。</p>
              </div>
              <article v-for="item in desktopSummaryCards" :key="item.label" class="rounded-[8px] border border-slate-200/80 bg-white px-3 py-2.5">
                <p class="text-[12px] font-semibold text-slate-500">{{ item.label }}</p>
                <p class="mt-1 text-[15px] font-semibold leading-6 text-slate-950">{{ item.value }}</p>
                <p class="mt-1 text-[12px] leading-[1.45] text-slate-500">{{ item.note }}</p>
              </article>
            </div>
          </div>
          <div class="space-y-3 rounded-[10px] border border-slate-200 bg-slate-50/70 p-3">
            <section class="rounded-[10px] border border-slate-200 bg-slate-50/70 p-3">
              <h3 class="mb-2 font-semibold text-slate-950">基础配置</h3>
              <div class="grid gap-2.5 xl:grid-cols-2">
                <label class="space-y-1"><span class="text-xs font-medium text-slate-600">模块名称</span><input v-model="activeModule.name" class="mc-input" type="text" /></label>
                <label class="space-y-1"><span class="text-xs font-medium text-slate-600">路由键</span><input v-model="activeModule.routeKey" class="mc-input" type="text" /></label>
                <label class="space-y-1"><span class="text-xs font-medium text-slate-600">模块 ID</span><input v-model="activeModule.moduleId" class="mc-input" type="text" /></label>
                <label class="space-y-1"><span class="text-xs font-medium text-slate-600">超时策略</span><input v-model="activeModule.timeout" class="mc-input" type="text" /></label>
              </div>
            </section>
            <section class="rounded-[10px] border border-slate-200 bg-slate-50/70 p-3">
              <h3 class="mb-2 font-semibold text-slate-950">工作参数</h3>
              <div class="grid gap-2.5 xl:grid-cols-2">
                <label class="space-y-1"><span class="text-xs font-medium text-slate-600">执行通道</span><input v-model="activeModule.channel" class="mc-input" type="text" /></label>
                <label class="space-y-1"><span class="text-xs font-medium text-slate-600">业务范围</span><input v-model="activeModule.scope" class="mc-input" type="text" /></label>
              </div>
              <label class="mt-3 block space-y-1"><span class="text-xs font-medium text-slate-600">摘要说明</span><textarea v-model="activeModule.summary" class="mc-textarea" /></label>
            </section>
          </div>
        </div>
      </section>
    </div>
    <ConsoleStickyActionBar v-if="moduleDirty" title="当前模块有未保存修改" description="保存会更新当前模块的基础配置、工作参数和摘要说明。">
      <button class="mc-btn-reset" type="button" @click="resetActiveModule">重置草稿</button>
      <button class="mc-btn-save" type="button" @click="saveActiveModule">保存模块配置</button>
    </ConsoleStickyActionBar>
  </section>
</template>

<script setup>
import { computed, ref, watch } from "vue";
import ConsoleSectionCard from "@/components/console/ConsoleSectionCard.vue";
import ConsoleStickyActionBar from "@/components/console/ConsoleStickyActionBar.vue";
import StatusPill from "@/components/StatusPill.vue";
import MobileAccordionCard from "@/components/mobile/MobileAccordionCard.vue";
import MobileToggleRow from "@/components/mobile/MobileToggleRow.vue";
import MobileFieldRow from "@/components/mobile/MobileFieldRow.vue";
import { useToast } from "@/composables/useToast";
import { useAppStore } from "@/stores/app";

const mcExpandedId = ref("");

const STORAGE_KEY = "tj-cloud-message-modules";

const toast = useToast();
const store = useAppStore();

const fallbackModules = [
  {
    id: "message-center",
    name: "信息中枢",
    moduleId: "message-center",
    routeKey: "message.center",
    enabled: true,
    timeout: "15s",
    scope: "消息归档、命令回执、状态广播",
    channel: "Cloud Queue",
    summary: "负责接收主消息流，并把运行状态和操作回执回写到云端。"
  },
  {
    id: "official-account",
    name: "公众号投递",
    moduleId: "official-account",
    routeKey: "channels.official-account",
    enabled: true,
    timeout: "8s",
    scope: "模板消息派发、菜单回调、用户触达",
    channel: "Official Account",
    summary: "负责公众号模板消息、菜单回调和用户触达策略。"
  },
  {
    id: "ops-alert",
    name: "运维告警",
    moduleId: "ops-alert",
    routeKey: "system.ops-alert",
    enabled: false,
    timeout: "20s",
    scope: "异常聚合、群组推送、日志桥接",
    channel: "Ops Bridge",
    summary: "负责把高优先级系统事件汇总后推给群组和运维负责人。"
  }
];

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function normalizeModule(item, index) {
  const id = String(item?.id || item?.moduleId || item?.name || `module-${index + 1}`).trim();
  const timeoutValue =
    item?.timeout ||
    (Number.isFinite(Number(item?.timeoutMs)) && Number(item.timeoutMs) > 0
      ? `${Math.max(1, Math.round(Number(item.timeoutMs) / 1000))}s`
      : "15s");

  return {
    id,
    name: String(item?.name || item?.title || `模块 ${index + 1}`).trim(),
    moduleId: String(item?.moduleId || item?.id || id).trim(),
    routeKey: String(item?.routeKey || item?.route || `module.${index + 1}`).trim(),
    enabled: Boolean(item?.enabled),
    timeout: String(timeoutValue).trim(),
    scope: String(item?.scope || item?.scene || "待补充业务范围").trim(),
    channel: String(item?.channel || item?.transport || "待配置通道").trim(),
    summary: String(item?.summary || item?.description || "暂无摘要说明").trim()
  };
}

function bootstrapModules() {
  const bootstrapList = store.bootstrap?.config?.modules;
  if (!Array.isArray(bootstrapList) || !bootstrapList.length) {
    return clone(fallbackModules);
  }
  return bootstrapList.map((item, index) => normalizeModule(item, index));
}

function readStoredModules() {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return null;
    }

    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map((item, index) => normalizeModule(item, index)) : null;
  } catch (error) {
    console.warn("Failed to read stored message modules", error);
    return null;
  }
}

const modules = ref(readStoredModules() || bootstrapModules());
const baselineModules = ref(clone(modules.value));
const activeModuleId = ref(modules.value[0]?.id || "");

const activeModule = computed(() => {
  return (
    modules.value.find((item) => item.id === activeModuleId.value) ||
    modules.value[0] || {
      id: "",
      name: "未选择模块",
      moduleId: "-",
      routeKey: "-",
      enabled: false,
      timeout: "-",
      scope: "-",
      channel: "-",
      summary: ""
    }
  );
});

const activeModuleBaseline = computed(() => {
  return baselineModules.value.find((item) => item.id === activeModuleId.value) || baselineModules.value[0] || clone(activeModule.value);
});

const moduleDirty = computed(() => JSON.stringify(activeModule.value) !== JSON.stringify(activeModuleBaseline.value));

const desktopSummaryCards = computed(() => [
  {
    label: "执行通道",
    value: activeModule.value.channel,
    note: "当前模块沿用这条处理链路。"
  },
  {
    label: "业务范围",
    value: activeModule.value.scope,
    note: "界定消息和通知边界。"
  },
  {
    label: "超时策略",
    value: activeModule.value.timeout,
    note: "排查超时和回执等待。"
  }
]);

watch(
  () => store.bootstrap?.config?.modules,
  (nextModules) => {
    if (!Array.isArray(nextModules) || !nextModules.length) {
      return;
    }

    const stored = readStoredModules();
    if (stored?.length) {
      return;
    }

    const next = nextModules.map((item, index) => normalizeModule(item, index));
    modules.value = next;
    baselineModules.value = clone(next);

    if (!next.some((item) => item.id === activeModuleId.value)) {
      activeModuleId.value = next[0]?.id || "";
    }
  },
  { deep: true }
);

function persistModules() {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(modules.value));
}

function resetActiveModule() {
  Object.assign(activeModule.value, clone(activeModuleBaseline.value));
  toast.info("已恢复当前模块的上次保存内容");
}

function saveActiveModule() {
  const index = baselineModules.value.findIndex((item) => item.id === activeModuleId.value);
  if (index === -1) {
    return;
  }

  baselineModules.value[index] = clone(activeModule.value);
  persistModules();
  toast.success("模块配置已保存");
}

function mcToggle(id) {
  mcExpandedId.value = mcExpandedId.value === id ? "" : id;
}

const mcMobileDirty = computed(() => JSON.stringify(modules.value) !== JSON.stringify(baselineModules.value));

function resetModuleById(id) {
  const target = modules.value.find((m) => m.id === id);
  const base = baselineModules.value.find((m) => m.id === id);
  if (target && base) Object.assign(target, clone(base));
  toast.info("已重置");
}

function saveModuleById(id) {
  const target = modules.value.find((m) => m.id === id);
  const index = baselineModules.value.findIndex((m) => m.id === id);
  if (target && index !== -1) {
    baselineModules.value[index] = clone(target);
    persistModules();
    toast.success("已保存");
  }
}
</script>

<style scoped>
.mc-input {
  height: 34px;
  width: 100%;
  border-radius: 8px;
  border: 1px solid rgb(226 232 240);
  background: rgb(255 255 255);
  padding: 0 10px;
  font-size: 13px;
  color: rgb(15 23 42);
  outline: none;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}
.mc-input:focus {
  border-color: rgb(59 130 246);
  box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
}
.mc-textarea {
  min-height: 88px;
  width: 100%;
  border-radius: 8px;
  border: 1px solid rgb(226 232 240);
  background: rgb(255 255 255);
  padding: 8px 10px;
  font-size: 13px;
  line-height: 1.6;
  color: rgb(15 23 42);
  outline: none;
  resize: vertical;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}
.mc-textarea:focus {
  border-color: rgb(59 130 246);
  box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
}
.mc-btn-reset {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 36px;
  padding: 0 16px;
  border-radius: 10px;
  border: 1px solid #e2e8f0;
  background: #fff;
  font-size: 13px;
  font-weight: 600;
  color: #475569;
  white-space: nowrap;
  cursor: pointer;
  transition: all 0.2s;
}
.mc-btn-reset:hover {
  border-color: #cbd5e1;
  background: #f8fafc;
}
.mc-btn-save {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 36px;
  padding: 0 18px;
  border-radius: 10px;
  border: none;
  background: #2563eb;
  font-size: 13px;
  font-weight: 700;
  color: #fff;
  white-space: nowrap;
  cursor: pointer;
  box-shadow: 0 4px 14px rgba(37, 99, 235, 0.25);
  transition: all 0.2s;
}
.mc-btn-save:hover {
  background: #1d4ed8;
}
.mc-module-strip {
  scrollbar-width: none;
  -ms-overflow-style: none;
}
.mc-module-strip::-webkit-scrollbar {
  display: none;
}

@media (max-width: 980px) {
  .mc-input {
    height: 44px;
    font-size: 15px;
    padding: 0 14px;
    border-radius: 12px;
    border-color: #d1d5db;
    background: #f9fafb;
  }
  .mc-input:focus {
    background: #fff;
    border-color: #3b82f6;
    box-shadow: 0 0 0 4px rgba(59, 130, 246, 0.12);
  }
  .mc-textarea {
    min-height: 100px;
    font-size: 15px;
    padding: 12px 14px;
    border-radius: 12px;
    border-color: #d1d5db;
    background: #f9fafb;
  }
  .mc-textarea:focus {
    background: #fff;
    border-color: #3b82f6;
    box-shadow: 0 0 0 4px rgba(59, 130, 246, 0.12);
  }
  .mc-btn-reset,
  .mc-btn-save {
    min-height: 44px;
    font-size: 14px;
    border-radius: 12px;
    flex: 1;
  }
}
</style>
