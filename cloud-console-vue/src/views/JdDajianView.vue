<template>
  <div class="jd-root">

    <!-- ── Top Bar ── -->
    <div class="jd-topbar">
      <div class="jd-topbar-left">
        <div class="jd-topbar-icon">
          <svg viewBox="0 0 24 24"><path d="M20 8h-3V4H3c-1.1 0-2 .9-2 2v11h2c0 1.7 1.3 3 3 3s3-1.3 3-3h6c0 1.7 1.3 3 3 3s3-1.3 3-3h2v-5l-3-4ZM6 18.5c-.8 0-1.5-.7-1.5-1.5s.7-1.5 1.5-1.5 1.5.7 1.5 1.5-.7 1.5-1.5 1.5Zm13.5-9 1.96 2.5H17V9.5h2.5ZM18 18.5c-.8 0-1.5-.7-1.5-1.5s.7-1.5 1.5-1.5 1.5.7 1.5 1.5-.7 1.5-1.5 1.5Z"/></svg>
        </div>
        <span class="jd-topbar-title">京东大件</span>
        <StatusPill label="运营中" tone="success" />
        <StatusPill :label="`${implementedCount} 条指令已上线`" tone="info" />
        <StatusPill :label="`${pendingCount} 条待开发`" tone="neutral" />
      </div>
      <div class="jd-topbar-right">
        <span class="jd-topbar-hint">通过微信发送指令名称即可触发</span>
      </div>
    </div>

    <!-- ── Tab Strip ── -->
    <div class="jd-tabs">
      <button
        v-for="tab in tabs"
        :key="tab.key"
        type="button"
        :class="['jd-tab', { 'is-active': activeTab === tab.key }]"
        @click="activeTab = tab.key"
      >
        <svg viewBox="0 0 24 24"><path :d="tab.icon" /></svg>
        <span>{{ tab.label }}</span>
        <span v-if="tab.badge" class="jd-tab-badge">{{ tab.badge }}</span>
      </button>
    </div>

    <!-- ── 指令中心 ── -->
    <div v-if="activeTab === 'commands'" class="jd-content">
      <div class="jd-cmd-grid">
        <div v-for="group in commandGroups" :key="group.id" class="jd-cmd-card">
          <div class="jd-cmd-card-head">
            <div class="jd-cmd-card-icon" :style="{ background: group.iconBg }">
              <svg viewBox="0 0 24 24" :style="{ stroke: group.iconColor }"><path :d="group.icon" /></svg>
            </div>
            <div>
              <div class="jd-cmd-card-title">{{ group.title }}</div>
              <div class="jd-cmd-card-sub">{{ group.description }}</div>
            </div>
            <div class="jd-cmd-card-count">
              <span class="jd-cmd-count-done">{{ group.commands.filter(c => c.done).length }}</span>
              <span class="jd-cmd-count-sep">/</span>
              <span class="jd-cmd-count-total">{{ group.commands.length }}</span>
            </div>
          </div>
          <div class="jd-cmd-list">
            <div v-for="cmd in group.commands" :key="cmd.name" :class="['jd-cmd-item', { 'is-done': cmd.done }]">
              <div class="jd-cmd-item-left">
                <span :class="['jd-cmd-dot', cmd.done ? 'jd-cmd-dot--done' : 'jd-cmd-dot--pending']"></span>
                <div>
                  <div class="jd-cmd-name">{{ cmd.name }}</div>
                  <div class="jd-cmd-desc">{{ cmd.description }}</div>
                </div>
              </div>
              <div class="jd-cmd-item-right">
                <span v-if="cmd.done" class="jd-cmd-pill jd-cmd-pill--done">已上线</span>
                <span v-else class="jd-cmd-pill jd-cmd-pill--pending">待开发</span>
                <span v-if="cmd.aliases" class="jd-cmd-aliases">{{ cmd.aliases.join(' · ') }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- ── 其他 Tab (Placeholder) ── -->
    <div v-else class="jd-placeholder">
      <div class="jd-placeholder-icon">
        <svg viewBox="0 0 24 24"><path :d="tabs.find(t => t.key === activeTab)?.icon || ''" /></svg>
      </div>
      <div class="jd-placeholder-title">{{ tabs.find(t => t.key === activeTab)?.label }} — 建设中</div>
      <div class="jd-placeholder-text">此功能模块正在开发，指令中心已上线，请优先使用指令触发业务流程。</div>
    </div>

  </div>
</template>

<script setup>
import { computed, ref } from "vue";
import StatusPill from "@/components/StatusPill.vue";

const activeTab = ref("commands");

const tabs = [
  { key: "commands", label: "指令中心", icon: "M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" },
  { key: "waybill", label: "运单管理", icon: "M20 8h-3V4H3c-1.1 0-2 .9-2 2v11h2c0 1.7 1.3 3 3 3s3-1.3 3-3h6c0 1.7 1.3 3 3 3s3-1.3 3-3h2v-5l-3-4Z" },
  { key: "print", label: "打印中心", icon: "M6 9V2h12v7M6 18H4a2 2 0 01-2-2v-5a2 2 0 012-2h16a2 2 0 012 2v5a2 2 0 01-2 2h-2M6 14h12v8H6z" },
  { key: "delivery", label: "配送管理", icon: "M1 3h15v13H1zM16 8h4l3 3v5h-7V8zM5.5 21a1.5 1.5 0 100-3 1.5 1.5 0 000 3zM18.5 21a1.5 1.5 0 100-3 1.5 1.5 0 000 3z" },
  { key: "dashboard", label: "数据看板", icon: "M18 20V10M12 20V4M6 20v-6" }
];

const commandGroups = [
  {
    id: "waybill-query",
    title: "运单查询",
    description: "通过运单号查询各类运单信息",
    icon: "M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2",
    iconBg: "#dbeafe",
    iconColor: "#2563eb",
    commands: [
      { name: "查查详情", description: "查询运单完整详情：状态、客户、商品、操作记录", aliases: ["查详情", "运单详情", "查运单"], done: true },
      { name: "查查轨迹", description: "查询运单物流轨迹和位置信息", aliases: ["查轨迹", "运单轨迹"], done: false },
      { name: "查查凭证", description: "查询取件/签收凭证图片", aliases: ["查凭证", "取件凭证"], done: false }
    ]
  },
  {
    id: "print",
    title: "打印",
    description: "向已连接的 Agent 发送打印指令",
    icon: "M6 9V2h12v7M6 18H4a2 2 0 01-2-2v-5a2 2 0 012-2h16a2 2 0 012 2v5a2 2 0 01-2 2h-2M6 14h12v8H6z",
    iconBg: "#f3f4f6",
    iconColor: "#374151",
    commands: [
      { name: "打印运单", description: "打印指定运单的快递单", aliases: ["印运单"], done: false },
      { name: "热敏打印", description: "通过热敏打印机输出单据", aliases: ["热敏"], done: false },
      { name: "今日打印", description: "批量打印今日待取运单", aliases: ["打今天", "今日单"], done: false },
      { name: "打印退货", description: "打印退货单据", aliases: ["印退货"], done: false },
      { name: "打印清单", description: "打印今日运单清单汇总", aliases: ["印清单"], done: false },
      { name: "打印取件", description: "打印取件任务单", aliases: ["印取件"], done: false }
    ]
  },
  {
    id: "delivery",
    title: "配送管理",
    description: "配送调度与异常处理",
    icon: "M1 3h15v13H1zM16 8h4l3 3v5h-7V8zM5.5 21a1.5 1.5 0 100-3 1.5 1.5 0 000 3zM18.5 21a1.5 1.5 0 100-3 1.5 1.5 0 000 3z",
    iconBg: "#dcfce7",
    iconColor: "#16a34a",
    commands: [
      { name: "指派配送", description: "将运单指派给指定配送员", aliases: ["指派"], done: false },
      { name: "配送进度", description: "查询今日整体配送进度", aliases: ["今日进度"], done: false },
      { name: "货量预测", description: "查询明日/未来货量预测", aliases: ["货量预估"], done: false },
      { name: "再投运单", description: "将异常运单重新投递", aliases: ["重新投递"], done: false },
      { name: "取消订单", description: "取消指定运单", aliases: ["取消"], done: false },
      { name: "异常取件", description: "处理取件异常并上报", aliases: ["取件异常"], done: false }
    ]
  },
  {
    id: "system",
    title: "系统",
    description: "指令管理与系统维护",
    icon: "M12 3v3M12 18v3M4.93 4.93l2.12 2.12M16.95 16.95l2.12 2.12M3 12h3M18 12h3M4.93 19.07l2.12-2.12M16.95 7.05l2.12-2.12M12 16a4 4 0 100-8 4 4 0 000 8z",
    iconBg: "#f1f5f9",
    iconColor: "#475569",
    commands: [
      { name: "指令清单", description: "列出所有可用指令及其说明", aliases: ["帮助", "指令列表", "help"], done: false },
      { name: "CK 更新", description: "提示更新京东 Cookie 凭证", aliases: ["更新CK", "刷新CK"], done: false }
    ]
  },
  {
    id: "reminder",
    title: "提醒",
    description: "定时任务与主动推送",
    icon: "M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 01-3.46 0",
    iconBg: "#fef3c7",
    iconColor: "#d97706",
    commands: [
      { name: "定时提醒", description: "设置定时推送提醒消息", aliases: ["定时"], done: false },
      { name: "强提醒", description: "立即发送强制提醒（@全员）", aliases: ["急提醒"], done: false },
      { name: "运单催件", description: "批量催促超时未取运单", aliases: ["催件"], done: false }
    ]
  }
];

const allCommands = commandGroups.flatMap(g => g.commands);
const implementedCount = computed(() => allCommands.filter(c => c.done).length);
const pendingCount = computed(() => allCommands.filter(c => !c.done).length);
</script>

<style scoped>
.jd-root{display:flex;flex-direction:column;gap:10px;max-width:1440px;width:100%;margin:0 auto;padding:12px 16px 32px}

/* ── Topbar ── */
.jd-topbar{display:flex;align-items:center;gap:12px;border:1px solid #e2e8f0;border-radius:8px;background:#fff;padding:10px 16px;box-shadow:0 1px 3px rgba(15,23,42,.04);flex-wrap:wrap}
.jd-topbar-left{display:flex;align-items:center;gap:10px;flex:1;min-width:0;flex-wrap:wrap}
.jd-topbar-icon{width:32px;height:32px;flex-shrink:0;border-radius:6px;background:#e1261c;display:grid;place-items:center}
.jd-topbar-icon svg{width:16px;height:16px;stroke:#fff;stroke-width:2;fill:none;stroke-linecap:round;stroke-linejoin:round}
.jd-topbar-title{font-size:14px;font-weight:700;color:#1e293b;white-space:nowrap}
.jd-topbar-right{display:flex;align-items:center;gap:8px;flex-shrink:0}
.jd-topbar-hint{font-size:11.5px;color:#94a3b8;font-style:italic}

/* ── Tabs ── */
.jd-tabs{display:flex;gap:4px;border:1px solid #e2e8f0;border-radius:8px;background:#f8fafc;padding:4px;overflow-x:auto}
.jd-tab{display:flex;align-items:center;gap:6px;height:34px;padding:0 14px;border-radius:6px;border:none;background:transparent;font-size:13px;font-weight:600;color:#64748b;cursor:pointer;white-space:nowrap;transition:all .15s;flex-shrink:0}
.jd-tab svg{width:15px;height:15px;stroke:currentColor;stroke-width:2;fill:none;stroke-linecap:round;stroke-linejoin:round}
.jd-tab:hover{background:#fff;color:#334155}
.jd-tab.is-active{background:#fff;color:#1d4ed8;box-shadow:0 1px 3px rgba(15,23,42,.08)}
.jd-tab-badge{display:inline-flex;align-items:center;justify-content:center;min-width:18px;height:18px;border-radius:999px;background:#dbeafe;color:#1d4ed8;font-size:10px;font-weight:800;padding:0 4px}

/* ── Command Grid ── */
.jd-content{flex:1}
.jd-cmd-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:12px}

.jd-cmd-card{border:1px solid #e2e8f0;border-radius:8px;background:#fff;overflow:hidden;box-shadow:0 1px 3px rgba(15,23,42,.04)}
.jd-cmd-card-head{display:flex;align-items:flex-start;gap:12px;padding:16px;border-bottom:1px solid #f1f5f9}
.jd-cmd-card-icon{width:36px;height:36px;flex-shrink:0;border-radius:8px;display:grid;place-items:center}
.jd-cmd-card-icon svg{width:18px;height:18px;stroke-width:2;fill:none;stroke-linecap:round;stroke-linejoin:round}
.jd-cmd-card-title{font-size:15px;font-weight:700;color:#0f172a}
.jd-cmd-card-sub{font-size:12px;color:#64748b;margin-top:2px}
.jd-cmd-card-count{margin-left:auto;display:flex;align-items:baseline;gap:1px;flex-shrink:0;font-size:12px;color:#94a3b8}
.jd-cmd-count-done{font-size:16px;font-weight:800;color:#059669}
.jd-cmd-count-sep{margin:0 1px}
.jd-cmd-count-total{font-weight:600}

.jd-cmd-list{display:flex;flex-direction:column}
.jd-cmd-item{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 16px;border-bottom:1px solid #f8fafc;transition:background .1s}
.jd-cmd-item:last-child{border-bottom:none}
.jd-cmd-item:hover{background:#fafbfc}
.jd-cmd-item-left{display:flex;align-items:flex-start;gap:10px;min-width:0;flex:1}
.jd-cmd-dot{width:7px;height:7px;border-radius:50%;flex-shrink:0;margin-top:5px}
.jd-cmd-dot--done{background:#059669;box-shadow:0 0 4px rgba(5,150,105,.25)}
.jd-cmd-dot--pending{background:#cbd5e1}
.jd-cmd-name{font-size:13px;font-weight:600;color:#1e293b}
.jd-cmd-item.is-done .jd-cmd-name{color:#0f172a}
.jd-cmd-desc{font-size:11.5px;color:#94a3b8;margin-top:1px;line-height:1.4}
.jd-cmd-item-right{display:flex;flex-direction:column;align-items:flex-end;gap:4px;flex-shrink:0}
.jd-cmd-pill{display:inline-flex;align-items:center;height:20px;padding:0 8px;border-radius:999px;font-size:10px;font-weight:700;white-space:nowrap}
.jd-cmd-pill--done{background:#dcfce7;color:#15803d}
.jd-cmd-pill--pending{background:#f1f5f9;color:#64748b}
.jd-cmd-aliases{font-size:10.5px;color:#94a3b8;font-family:ui-monospace,SFMono-Regular,Menlo,monospace}

/* ── Placeholder ── */
.jd-placeholder{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;min-height:320px;border:1px dashed #e2e8f0;border-radius:8px;background:#fafbfc;text-align:center;padding:40px}
.jd-placeholder-icon{width:56px;height:56px;border-radius:12px;background:#f1f5f9;display:grid;place-items:center}
.jd-placeholder-icon svg{width:28px;height:28px;stroke:#94a3b8;stroke-width:1.5;fill:none;stroke-linecap:round;stroke-linejoin:round}
.jd-placeholder-title{font-size:16px;font-weight:700;color:#475569}
.jd-placeholder-text{font-size:13px;color:#94a3b8;max-width:380px;line-height:1.6}

/* ── Responsive ── */
@media(max-width:1279px){
  .jd-cmd-grid{grid-template-columns:1fr}
}
</style>
