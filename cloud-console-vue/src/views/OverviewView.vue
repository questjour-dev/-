<template>
  <!-- ==================== Mobile Overview ==================== -->
  <div class="hidden">
    <div class="m-page-body">
      <!-- Platform status banner -->
      <section class="m-card">
        <div class="flex items-center gap-3">
          <span :class="['block h-3 w-3 rounded-full', store.authenticated ? 'bg-emerald-500' : 'bg-amber-400']" />
          <span class="text-[15px] font-bold text-slate-900">{{ store.authenticated ? '平台运行中' : '等待登录' }}</span>
          <span class="ml-auto text-[12px] text-slate-400">{{ store.platformId || '--' }}</span>
        </div>
      </section>

      <!-- KPI metrics -->
      <div class="grid grid-cols-3 gap-3">
        <MobileMetricCard v-for="(item, idx) in focusBlocks" :key="item.label"
          :label="item.label" :value="item.value" :sub="item.text"
          :accent="idx === 0 ? 'bg-blue-500' : idx === 1 ? 'bg-emerald-500' : 'bg-violet-500'" />
      </div>

      <!-- Service health accordion -->
      <MobileAccordionCard
        v-for="(item, index) in statusBlocks" :key="'svc-'+item.title"
        :icon="['☁','📋','⚡'][index]" :icon-bg="statusIconBg(item.tone)"
        :title="item.title" :status-text="item.badge" :status-tone="item.tone"
        :snippet="item.detail" :metrics="item.metrics" :expanded="mobileExpandedSvc === index"
        @toggle="mobileExpandedSvc = mobileExpandedSvc === index ? -1 : index"
      >
        <p class="text-[13px] leading-relaxed text-slate-600">{{ item.detail }}</p>
      </MobileAccordionCard>

      <!-- Recent activity feed -->
      <section class="m-card">
        <h3 class="m-section-title">最近动态</h3>
        <div class="space-y-2.5">
          <div v-for="item in recentMessages" :key="item.id" class="m-feed-item">
            <div :class="['m-feed-accent', statusAccentColor(item.tone)]" />
            <div class="flex items-start gap-3 pl-2">
              <span :class="['mt-[6px] block h-2 w-2 shrink-0 rounded-full', item.tone === 'success' ? 'bg-emerald-500' : item.tone === 'warning' ? 'bg-amber-500' : item.tone === 'info' ? 'bg-blue-500' : 'bg-slate-400']" />
              <div class="min-w-0 flex-1">
                <div class="flex items-center justify-between gap-2">
                  <p class="truncate text-[14px] font-bold text-slate-900">{{ item.title }}</p>
                  <span :class="['m-acc-status', `m-acc-status--${item.tone}`]">{{ item.badge }}</span>
                </div>
                <p class="mt-1 text-[13px] leading-relaxed text-slate-500">{{ item.text }}</p>
              </div>
            </div>
          </div>
          <div v-if="!recentMessages.length" class="m-empty">
            <div class="m-empty-icon"><svg class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg></div>
            <p class="m-empty-title">暂无工作区动态</p>
          </div>
        </div>
      </section>
    </div>
  </div>

  <!-- ==================== Desktop / Tablet Layout ==================== -->
  <section class="hidden sm:flex mx-auto w-full max-w-[1440px] flex-col gap-3 px-3 pb-20 pt-3 sm:px-4">
    <!-- Status Blocks -->
    <div v-if="isLoading" class="grid grid-cols-3 gap-2.5">
      <div v-for="n in 3" :key="n" class="animate-pulse rounded-[10px] border border-slate-200/60 bg-slate-50/70 p-3">
        <div class="h-3 w-16 rounded-full bg-slate-200" />
        <div class="mt-3 h-6 w-24 rounded-lg bg-slate-200" />
        <div class="mt-2 h-3 w-full rounded-full bg-slate-100" />
      </div>
    </div>
    <div v-else class="grid grid-cols-3 gap-2.5">
      <article v-for="item in statusBlocks" :key="item.title"
        :class="['rounded-[10px] border bg-white px-3 py-2.5 shadow-sm', item.tone === 'success' ? 'border-emerald-200/80' : item.tone === 'warning' ? 'border-amber-200/80' : 'border-slate-200']">
        <div class="flex items-center justify-between gap-2">
          <p class="text-[13px] font-semibold">{{ item.title }}</p>
          <StatusPill :label="item.badge" :tone="item.tone" />
        </div>
        <p class="mt-1.5 text-[12px] leading-[1.45] text-slate-500">{{ item.detail }}</p>
      </article>
    </div>

    <div class="grid gap-3 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <ConsoleSectionCard eyebrow="Recent" title="最近消息" description="从模块、Agent 与群组同步状态里提炼当前工作区动态。">
        <div class="space-y-1.5">
          <div v-for="item in recentMessages" :key="item.id"
            :class="['rounded-[8px] border bg-white px-3 py-2.5 shadow-[0_1px_3px_rgba(0,0,0,0.04)]', item.tone === 'success' ? 'border-emerald-200/70' : item.tone === 'warning' ? 'border-amber-200/70' : item.tone === 'info' ? 'border-blue-200/70' : 'border-slate-200/70']">
            <div class="flex items-start gap-2.5">
              <span :class="['mt-1.5 block h-2 w-2 shrink-0 rounded-full', item.tone === 'success' ? 'bg-emerald-500' : item.tone === 'warning' ? 'bg-amber-500' : item.tone === 'info' ? 'bg-blue-500' : 'bg-slate-400']" />
              <div class="min-w-0 flex-1">
                <div class="flex items-center justify-between gap-2">
                  <p class="truncate text-[13px] font-semibold text-slate-950">{{ item.title }}</p>
                  <StatusPill :label="item.badge" :tone="item.tone" />
                </div>
                <p class="mt-0.5 text-[12px] leading-[1.45] text-slate-500">{{ item.text }}</p>
              </div>
            </div>
          </div>
          <div v-if="!recentMessages.length" class="rounded-[8px] border border-dashed border-slate-200 bg-slate-50/80 px-3 py-5 text-center">
            <p class="text-sm font-semibold text-slate-500">暂无工作区动态</p>
          </div>
        </div>
      </ConsoleSectionCard>
      <ConsoleSectionCard eyebrow="Focus" title="工作区焦点" description="把当前最值得先处理的运行面向收在一处。">
        <div class="grid gap-2 sm:grid-cols-3 xl:grid-cols-1">
          <article v-for="item in focusBlocks" :key="item.label" class="rounded-[8px] border border-slate-200 bg-white px-3 py-2.5 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
            <p class="text-[12px] font-semibold text-slate-500">{{ item.label }}</p>
            <p class="mt-1 text-[18px] font-semibold leading-7 text-slate-950">{{ item.value }}</p>
            <p class="mt-1 text-[12px] leading-[1.45] text-slate-500">{{ item.text }}</p>
          </article>
        </div>
      </ConsoleSectionCard>
    </div>
  </section>
</template>

<script setup>
import { computed, ref } from "vue";
import StatusPill from "@/components/StatusPill.vue";
import ConsoleSectionCard from "@/components/console/ConsoleSectionCard.vue";
import MobileAccordionCard from "@/components/mobile/MobileAccordionCard.vue";
import MobileMetricCard from "@/components/mobile/MobileMetricCard.vue";
import { useAppStore } from "@/stores/app";

const mobileExpandedSvc = ref(-1);

const store = useAppStore();

const isLoading = computed(() => store.booting);
const modules = computed(() => store.bootstrap?.config?.modules || []);
const bridges = computed(() => store.bootstrap?.bridges || []);
const groups = computed(() => bridges.value.flatMap((bridge) => bridge.groupDirectory?.groups || []));
const registeredBridges = computed(() => store.bootstrap?.config?.relay?.knownBridges || []);

const statusBlocks = computed(() => [
  {
    title: "云服务",
    badge: store.authenticated ? "平台在线" : "等待登录",
    tone: store.authenticated ? "success" : "warning",
    detail: "登录态、平台健康和首屏摘要已经收口到同一工作区。",
    metrics: [
      { label: "平台", value: store.platformId || "--" },
      { label: "状态", value: store.authenticated ? "已登录" : "未登录", tone: store.authenticated ? "success" : "warning" },
      { label: "模块", value: `${store.summary.modules}个` }
    ]
  },
  {
    title: "信息模块",
    badge: `${store.summary.enabledModules}/${store.summary.modules} 已启用`,
    tone: store.summary.enabledModules > 0 ? "success" : "warning",
    detail: "当前可直接检查模块启用情况，并进入配置表单继续编辑。",
    metrics: [
      { label: "总数", value: `${store.summary.modules}` },
      { label: "已启用", value: `${store.summary.enabledModules}`, tone: store.summary.enabledModules > 0 ? "success" : "muted" },
      { label: "群组", value: `${groups.value.length}个` }
    ]
  },
  {
    title: "Agent 接入",
    badge: `${store.summary.connectedAgents}/${store.summary.registeredAgents} 在线`,
    tone: store.summary.connectedAgents > 0 ? "success" : "warning",
    detail: "Relay、Registry 与群目录接入状态已经同步到当前控制台。",
    metrics: [
      { label: "注册", value: `${store.summary.registeredAgents}个` },
      { label: "在线", value: `${store.summary.connectedAgents}个`, tone: store.summary.connectedAgents > 0 ? "success" : "warning" },
      { label: "群组", value: `${groups.value.length}个` }
    ]
  }
]);

const recentMessages = computed(() => {
  if (!store.authenticated) {
    return [
      {
        id: "login-required",
        title: "等待登录控制台",
        badge: "待处理",
        tone: "warning",
        text: "登录后会在这里看到模块、Agent 与群组的最近动态。"
      }
    ];
  }

  const feed = [
    {
      id: "workspace-sync",
      title: `工作区 ${store.platformId} 已同步`,
      badge: store.status === "warning" ? "注意" : "在线",
      tone: store.status === "warning" ? "warning" : "success",
      text: "控制台已经拉取平台状态、模块摘要与基础接入信息。"
    }
  ];

  const liveBridge = bridges.value.find((item) => item.connected) || bridges.value[0];
  if (liveBridge) {
    const bridgeName = liveBridge.name || liveBridge.bridgeId || "Bridge 节点";
    feed.push({
      id: "bridge-sync",
      title: `${bridgeName} 已进入 Registry`,
      badge: liveBridge.connected ? "在线" : "离线",
      tone: liveBridge.connected ? "success" : "warning",
      text: liveBridge.connected
        ? "节点正在保持连接，可以继续查看群目录与接入说明。"
        : "节点已记录在 Registry 中，但当前还没有活动连接。"
    });
  }

  const latestGroup = groups.value[0];
  if (latestGroup) {
    const groupName = latestGroup.name || latestGroup.id || "群组";
    feed.push({
      id: "group-sync",
      title: `${groupName} 已进入群策略工作区`,
      badge: `${groups.value.length} 个群组`,
      tone: groups.value.length > 0 ? "info" : "neutral",
      text: "群成员预览、策略说明和同步状态已经可以在群组管理页继续排查。"
    });
  }

  const disabledModule = modules.value.find((item) => item.enabled === false);
  if (disabledModule) {
    feed.push({
      id: "module-warning",
      title: `${disabledModule.name || disabledModule.id || "模块"} 当前未启用`,
      badge: "需确认",
      tone: "warning",
      text: "建议先检查路由键、超时和执行通道，再决定是否恢复启用。"
    });
  } else {
    feed.push({
      id: "module-health",
      title: "模块工作区已就绪",
      badge: `${store.summary.enabledModules} 个模块`,
      tone: "success",
      text: "当前启用模块已经可以直接进入信息模块页继续编辑和保存。"
    });
  }

  if (registeredBridges.value.length > 0) {
    feed.push({
      id: "registry-summary",
      title: `Registry 已登记 ${registeredBridges.value.length} 个节点`,
      badge: "Registry",
      tone: "neutral",
      text: "白名单节点、接入范围和备注说明可以在 Agent 管理页统一维护。"
    });
  }

  return feed.slice(0, 4);
});

function statusAccentColor(tone) {
  if (tone === "success") return "bg-emerald-500";
  if (tone === "warning") return "bg-amber-500";
  if (tone === "info") return "bg-blue-500";
  return "bg-slate-400";
}

function statusIconBg(tone) {
  if (tone === "success") return "bg-emerald-500";
  if (tone === "warning") return "bg-amber-500";
  return "bg-blue-500";
}

function statusIconPath(index) {
  const paths = [
    "M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064",
    "M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z",
    "M13 10V3L4 14h7v7l9-11h-7z"
  ];
  return paths[index] || paths[0];
}

const focusBlocks = computed(() => [
  {
    label: "模块可用率",
    value: store.summary.modules ? `${store.summary.enabledModules}/${store.summary.modules}` : "0/0",
    text: "优先确认当前可接入的消息模块是否已经全部启用。"
  },
  {
    label: "在线 Agent",
    value: `${store.summary.connectedAgents}`,
    text: "节点在线数会直接影响 Relay、群同步和命令链路。"
  },
  {
    label: "群策略规模",
    value: `${store.summary.groups}`,
    text: "群组数量已经进入当前工作区，可继续检查同步和回调。"
  }
]);
</script>
