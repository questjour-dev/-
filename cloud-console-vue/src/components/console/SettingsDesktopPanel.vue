<template>
  <!-- ==================== Mobile Settings Page ==================== -->
  <div class="sm:hidden" style="max-width:100vw;overflow-x:hidden">
    <div class="st-m-page" :class="sectionDirty && 'pb-28'">

      <!-- ── Overview Card ── -->
      <section class="st-m-overview">
        <div class="flex items-center justify-between">
          <h2 class="text-[16px] font-bold text-slate-900">系统概览</h2>
          <svg class="st-m-donut" viewBox="0 0 44 44">
            <circle cx="22" cy="22" r="18" fill="none" stroke="#e8ecf1" stroke-width="3"/>
            <circle cx="22" cy="22" r="18" fill="none" stroke="#2563eb" stroke-width="3" stroke-linecap="round"
              :stroke-dasharray="`${overviewPercent * 1.131} 113.1`" transform="rotate(-90 22 22)"/>
            <text x="22" y="24" text-anchor="middle" font-size="11" font-weight="700" fill="#2563eb">{{ overviewPercent }}%</text>
          </svg>
        </div>
        <div class="mt-3 space-y-1.5">
          <div v-for="row in overviewStatusRows" :key="row.label" class="st-m-overview-row">
            <span :class="['block h-[6px] w-[6px] shrink-0 rounded-full', row.tone === 'success' ? 'bg-emerald-500' : row.tone === 'warning' ? 'bg-amber-500' : row.tone === 'info' ? 'bg-blue-500' : 'bg-slate-300']" />
            <span class="shrink-0 text-[12.5px] font-medium text-slate-700">{{ row.label }}</span>
            <span :class="['shrink-0 text-[11px] font-semibold', row.tone === 'success' ? 'text-emerald-600' : row.tone === 'warning' ? 'text-amber-600' : row.tone === 'info' ? 'text-blue-600' : 'text-slate-400']">{{ row.status }}</span>
            <span class="st-m-overview-meta">{{ row.meta }}</span>
          </div>
        </div>
        <div class="mt-3 border-t border-slate-100 pt-2 text-right text-[10px] text-slate-400">
          最后同步 {{ new Date().toLocaleString("zh-CN", { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }) }}
        </div>
      </section>

      <!-- ── 微信公众号 ── -->
      <MobileAccordionCard
        title="微信公众号"
        :status-text="drafts['official-account'].enabled === '启用' ? '已启用' : '已停用'"
        :status-tone="drafts['official-account'].enabled === '启用' ? 'success' : 'warning'"
        :metrics="wechatMetrics"
        :expanded="mobileExpandedKey === 'official-account'"
        @toggle="mobileToggleSection('official-account')"
      >
        <template #icon>
          <div class="m-acc-icon" style="background:#07C160">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="#fff"><path d="M9.5 4C5.36 4 2 6.69 2 10c0 1.85 1.14 3.5 2.9 4.55L4.2 17l2.7-1.35c.8.25 1.68.35 2.6.35.34 0 .67-.02 1-.06A5.47 5.47 0 0110 14c0-3.31 3.13-6 7-6 .34 0 .67.02 1 .06C17.34 5.65 13.72 4 9.5 4Zm-2 4a1 1 0 110-2 1 1 0 010 2Zm5 0a1 1 0 110-2 1 1 0 010 2ZM22 14c0-2.76-2.69-5-6-5s-6 2.24-6 5 2.69 5 6 5c.73 0 1.43-.11 2.07-.3L20.5 20l-.5-2.1C21.27 16.9 22 15.54 22 14Zm-7.5-1a.75.75 0 110-1.5.75.75 0 010 1.5Zm3 0a.75.75 0 110-1.5.75.75 0 010 1.5Z"/></svg>
          </div>
        </template>
        <div class="space-y-4">
          <MobileToggleRow label="启用状态" :model-value="drafts['official-account'].enabled === '启用'" @update:model-value="drafts['official-account'].enabled = $event ? '启用' : '停用'" />
          <MobileFieldRow label="默认模式" :model-value="drafts['official-account'].mode" @update:model-value="drafts['official-account'].mode = $event" />
          <MobileFieldRow label="App ID" :model-value="drafts['official-account'].primary" :copyable="true" @update:model-value="drafts['official-account'].primary = $event" />
          <MobileFieldRow label="Token" :model-value="drafts['official-account'].secondary" @update:model-value="drafts['official-account'].secondary = $event" />
          <MobileFieldRow label="App Secret / AES Key" :model-value="drafts['official-account'].secret" :secret="true" @update:model-value="drafts['official-account'].secret = $event" />
          <MobileFieldRow label="备注说明" type="textarea" :rows="2" :model-value="drafts['official-account'].notes" @update:model-value="drafts['official-account'].notes = $event" />
        </div>
      </MobileAccordionCard>

      <!-- ── DeepSeek ── -->
      <MobileAccordionCard
        title="DeepSeek"
        :status-text="deepseekStatus === 'connected' ? '已连接' : drafts.deepseek.enabled === '启用' ? '已启用' : '已停用'"
        :status-tone="deepseekStatus === 'connected' ? 'success' : drafts.deepseek.enabled === '启用' ? 'info' : 'warning'"
        :metrics="deepseekMetrics"
        :expanded="mobileExpandedKey === 'deepseek'"
        @toggle="mobileToggleSection('deepseek')"
      >
        <template #icon>
          <div class="m-acc-icon" style="background:#4D6BFE">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="#fff"><path d="M12 2C6.48 2 2 5.82 2 10.5c0 2.55 1.33 4.85 3.44 6.43L4 22l4.36-2.18C9.5 20.27 10.72 20.5 12 20.5c5.52 0 10-3.82 10-8.5S17.52 2 12 2Zm2.5 10.5a1.5 1.5 0 11-3 0V8a1.5 1.5 0 113 0v4.5Zm-5 0a1.5 1.5 0 01-3 0V9.5a1.5 1.5 0 013 0v3Z"/></svg>
          </div>
        </template>
        <div class="space-y-4">
          <MobileToggleRow label="启用 DeepSeek" :model-value="drafts.deepseek.enabled === '启用'" @update:model-value="drafts.deepseek.enabled = $event ? '启用' : '停用'" />

          <!-- 基础设置 -->
          <div class="st-m-group">
            <h4 class="st-m-group-title">基础设置</h4>
            <MobileFieldRow label="默认模型" type="select" :model-value="drafts.deepseek.secondary" @update:model-value="drafts.deepseek.secondary = $event">
              <option value="deepseek-chat">deepseek-chat</option>
              <option value="deepseek-coder">deepseek-coder</option>
              <option value="deepseek-reasoner">deepseek-reasoner</option>
            </MobileFieldRow>
          </div>

          <!-- 接入凭证 -->
          <div class="st-m-group">
            <h4 class="st-m-group-title">接入凭证</h4>
            <MobileFieldRow label="API Base URL" :model-value="drafts.deepseek.primary" :copyable="true" placeholder="https://api.deepseek.com" @update:model-value="drafts.deepseek.primary = $event" />
            <MobileFieldRow label="API Key" :model-value="drafts.deepseek.secret" :secret="true" placeholder="sk-..." @update:model-value="drafts.deepseek.secret = $event" />
          </div>

          <!-- 提示词 -->
          <div class="st-m-group">
            <h4 class="st-m-group-title">System Prompt</h4>
            <MobileFieldRow label="系统提示词" type="textarea" :rows="4" placeholder="你是天迹 AI 意图助手…" :model-value="drafts.deepseek.systemPrompt" @update:model-value="drafts.deepseek.systemPrompt = $event" />
            <MobileFieldRow label="备注说明" type="textarea" :rows="2" placeholder="选填" :model-value="drafts.deepseek.notes" @update:model-value="drafts.deepseek.notes = $event" />
          </div>

          <!-- 连接检测 -->
          <div class="st-m-group">
            <h4 class="st-m-group-title">连接检测</h4>
            <div class="flex items-center justify-between">
              <div class="space-y-0.5">
                <p class="text-[13px] text-slate-600">状态:
                  <span :class="deepseekStatus === 'connected' ? 'font-semibold text-emerald-600' : deepseekStatus === 'error' ? 'font-semibold text-red-500' : 'text-slate-400'">
                    {{ deepseekStatus === 'connected' ? '已连接' : deepseekStatus === 'checking' ? '检测中…' : deepseekStatus === 'error' ? '连接失败' : '未检测' }}
                  </span>
                </p>
                <p class="text-[11px] text-slate-400">{{ lastCheckTime ? `上次: ${lastCheckTime}` : '尚未检测' }}</p>
              </div>
              <button class="m-btn m-btn--sm m-btn--outline" type="button" :disabled="deepseekStatus === 'checking'" @click="checkDeepseekConnection">
                <svg :class="['h-3.5 w-3.5', deepseekStatus === 'checking' && 'animate-spin']" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
                测试连接
              </button>
            </div>
            <div v-if="testResult" class="mt-2 rounded-lg border p-3" :class="testResult.ok ? 'border-emerald-200 bg-emerald-50/50' : 'border-red-200 bg-red-50/50'">
              <div class="flex items-center gap-2">
                <span :class="['block h-2 w-2 rounded-full', testResult.ok ? 'bg-emerald-500' : 'bg-red-500']" />
                <span :class="['text-[12px] font-bold', testResult.ok ? 'text-emerald-700' : 'text-red-700']">{{ testResult.ok ? '请求成功' : '请求失败' }}</span>
                <span v-if="testResult.latency" class="text-[11px] text-slate-400">{{ testResult.latency }}ms</span>
              </div>
              <p class="mt-1.5 whitespace-pre-wrap text-[12px] leading-relaxed" :class="testResult.ok ? 'text-slate-600' : 'text-red-600'">{{ testResult.content }}</p>
              <p v-if="testResult.model" class="mt-1.5 text-[10px] text-slate-400">模型: {{ testResult.model }} · tokens: {{ testResult.tokens }}</p>
            </div>
          </div>

          <!-- 测试对话 -->
          <div class="st-m-group st-m-group--accent">
            <h4 class="st-m-group-title" style="color:#6d28d9">测试对话</h4>
            <p class="text-[11px] text-violet-400">发送测试消息验证连接和提示词效果。</p>
            <div class="mt-2 flex gap-2">
              <input v-model="testInput" class="m-input flex-1" type="text" placeholder="你好，请介绍一下你自己" />
              <button class="m-btn m-btn--sm" style="background:#7c3aed;color:#fff" type="button" :disabled="testLoading || drafts.deepseek.enabled !== '启用'" @click="handleTestDeepseek">
                <svg v-if="testLoading" class="h-4 w-4 animate-spin" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
                <svg v-else class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 12L3.27 3.13a1 1 0 011.36-1.27l17.74 8.87a1 1 0 010 1.78L4.63 21.38a1 1 0 01-1.36-1.27L6 12zm0 0h7.5" /></svg>
                {{ testLoading ? '…' : '发送' }}
              </button>
            </div>
          </div>
        </div>
      </MobileAccordionCard>

      <!-- ── 飞书 ── -->
      <MobileAccordionCard
        title="飞书"
        :status-text="drafts.feishu.enabled === '启用' ? '待校验' : '已停用'"
        :status-tone="drafts.feishu.enabled === '启用' ? 'warning' : 'muted'"
        :metrics="feishuMetrics"
        :expanded="mobileExpandedKey === 'feishu'"
        @toggle="mobileToggleSection('feishu')"
      >
        <template #icon>
          <div class="m-acc-icon" style="background:#3370FF">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="#fff"><path d="M3.5 13.4L10.2 4.2c.4-.5 1.2-.2 1.2.5v4.6h5.4c.6 0 .9.7.5 1.1l-6.7 9.2c-.4.5-1.2.2-1.2-.5v-4.6H4c-.6 0-.9-.7-.5-1.1z"/></svg>
          </div>
        </template>
        <div class="space-y-4">
          <MobileToggleRow label="启用状态" :model-value="drafts.feishu.enabled === '启用'" @update:model-value="drafts.feishu.enabled = $event ? '启用' : '停用'" />
          <MobileFieldRow label="默认模式" :model-value="drafts.feishu.mode" @update:model-value="drafts.feishu.mode = $event" />
          <MobileFieldRow label="Webhook URL" :model-value="drafts.feishu.primary" :copyable="true" @update:model-value="drafts.feishu.primary = $event" />
          <MobileFieldRow label="App ID" :model-value="drafts.feishu.secondary" @update:model-value="drafts.feishu.secondary = $event" />
          <MobileFieldRow label="App Secret" :model-value="drafts.feishu.secret" :secret="true" @update:model-value="drafts.feishu.secret = $event" />
          <MobileFieldRow label="备注说明" type="textarea" :rows="2" :model-value="drafts.feishu.notes" @update:model-value="drafts.feishu.notes = $event" />
        </div>
      </MobileAccordionCard>

      <!-- ── 企微群 ── -->
      <MobileAccordionCard
        title="企微群"
        :status-text="drafts['wecom-webhook'].enabled === '启用' ? '已启用' : '已停用'"
        :status-tone="drafts['wecom-webhook'].enabled === '启用' ? 'success' : 'warning'"
        :metrics="wecomMetrics"
        :expanded="mobileExpandedKey === 'wecom-webhook'"
        @toggle="mobileToggleSection('wecom-webhook')"
      >
        <template #icon>
          <div class="m-acc-icon" style="background:#2B7AF7">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="#fff"><path d="M6.5 3A3.5 3.5 0 003 6.5v2A3.5 3.5 0 006.5 12h2A3.5 3.5 0 0012 8.5v-2A3.5 3.5 0 008.5 3h-2Zm0 2h2A1.5 1.5 0 0110 6.5v2A1.5 1.5 0 018.5 10h-2A1.5 1.5 0 015 8.5v-2A1.5 1.5 0 016.5 5ZM15.5 3A3.5 3.5 0 0012 6.5v2a3.5 3.5 0 003.5 3.5h2A3.5 3.5 0 0021 8.5v-2A3.5 3.5 0 0017.5 3h-2Zm0 2h2A1.5 1.5 0 0119 6.5v2a1.5 1.5 0 01-1.5 1.5h-2A1.5 1.5 0 0114 8.5v-2A1.5 1.5 0 0115.5 5ZM3 15.5A3.5 3.5 0 016.5 12h2a3.5 3.5 0 013.5 3.5v2A3.5 3.5 0 018.5 21h-2A3.5 3.5 0 013 17.5v-2Zm2 0v2A1.5 1.5 0 006.5 19h2A1.5 1.5 0 0010 17.5v-2A1.5 1.5 0 008.5 14h-2A1.5 1.5 0 005 15.5ZM17 14a3 3 0 100 6 3 3 0 000-6Z"/></svg>
          </div>
        </template>
        <div class="space-y-4">
          <MobileToggleRow label="启用状态" :model-value="drafts['wecom-webhook'].enabled === '启用'" @update:model-value="drafts['wecom-webhook'].enabled = $event ? '启用' : '停用'" />
          <MobileFieldRow label="默认模式" :model-value="drafts['wecom-webhook'].mode" @update:model-value="drafts['wecom-webhook'].mode = $event" />
          <MobileFieldRow label="Webhook" :model-value="drafts['wecom-webhook'].primary" :copyable="true" @update:model-value="drafts['wecom-webhook'].primary = $event" />
          <MobileFieldRow label="签名 Key" :model-value="drafts['wecom-webhook'].secondary" @update:model-value="drafts['wecom-webhook'].secondary = $event" />
          <MobileFieldRow label="备用 Token" :model-value="drafts['wecom-webhook'].secret" :secret="true" @update:model-value="drafts['wecom-webhook'].secret = $event" />
          <MobileFieldRow label="备注说明" type="textarea" :rows="2" :model-value="drafts['wecom-webhook'].notes" @update:model-value="drafts['wecom-webhook'].notes = $event" />
        </div>
      </MobileAccordionCard>
    </div>

    <!-- Sticky save bar -->
    <div v-if="sectionDirty && mobileExpandedKey" class="m-bottom-bar">
      <button class="m-btn m-btn--outline flex-1" type="button" @click="resetActiveDraft">取消</button>
      <button class="m-btn m-btn--primary flex-1" type="button" @click="saveActiveDraft">保存配置</button>
    </div>
  </div>

  <!-- ==================== Desktop / Tablet Layout ==================== -->
  <section class="hidden sm:flex std-root">

    <!-- ── Top Status Bar ── -->
    <div class="std-topbar">
      <div class="std-topbar-left">
        <div class="std-topbar-icon">
          <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z"/></svg>
        </div>
        <span class="std-topbar-title">系统配置</span>
        <StatusPill label="在线" tone="success" />
        <StatusPill :label="`${settingsSections.length} 个配置组`" tone="info" />
        <StatusPill v-if="pendingGroupCount > 0" :label="`${pendingGroupCount} 项待校验`" tone="warning" />
      </div>
      <div class="std-topbar-right">
        <button class="std-btn" type="button" :disabled="!sectionDirty" @click="resetActiveDraft">
          <svg viewBox="0 0 24 24"><path d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>
          重置
        </button>
        <button class="std-btn std-btn--primary" type="button" :disabled="!sectionDirty" @click="saveActiveDraft">
          <svg viewBox="0 0 24 24"><path d="M19 21H5a2 2 0 01-2-2V5a2 2 0 012-2h11l5 5v11a2 2 0 01-2 2z"/><path d="M17 21v-8H7v8M7 3v5h8"/></svg>
          {{ activeSectionKey === 'deepseek' ? '保存 DeepSeek' : '保存配置' }}
        </button>
      </div>
    </div>

    <!-- ── Two-Column Layout ── -->
    <div class="std-layout">

      <!-- Left: Config Groups -->
      <aside class="std-sidebar">
        <div class="std-sidebar-head">
          <h2 class="std-sidebar-title">配置分组</h2>
          <span class="std-count">{{ settingsSections.length }}</span>
        </div>
        <div class="std-sidebar-stats">
          <div class="std-stat std-stat--green">
            <span class="std-stat-num">{{ readyGroupCount }}</span>
            <span class="std-stat-lbl">就绪</span>
          </div>
          <div class="std-stat std-stat--amber">
            <span class="std-stat-num">{{ pendingGroupCount }}</span>
            <span class="std-stat-lbl">待校验</span>
          </div>
        </div>
        <div class="std-sidebar-list">
          <button
            v-for="item in settingsSections"
            :key="item.key"
            type="button"
            :class="['std-item', { 'is-active': item.key === activeSectionKey }]"
            @click="activeSectionKey = item.key"
          >
            <div class="std-item-top">
              <span class="std-item-icon" :style="{ background: sectionIconBg[item.key] || '#f1f5f9' }">
                <svg viewBox="0 0 24 24" :style="{ stroke: sectionIconColor[item.key] || '#64748b' }"><path :d="sectionIcons[item.key]" /></svg>
              </span>
              <div class="std-item-body">
                <div class="std-item-name">{{ item.title }}</div>
                <div class="std-item-desc">{{ item.navText }}</div>
              </div>
              <StatusPill :label="item.status" :tone="item.statusTone" />
            </div>
          </button>
        </div>
      </aside>

      <!-- Right: Detail Panel -->
      <section class="std-main">
        <div class="std-main-head">
          <div class="std-main-head-left">
            <div class="std-main-avatar" :style="{ background: sectionIconBg[activeSectionKey] || '#f1f5f9' }">
              <svg viewBox="0 0 24 24" :style="{ stroke: sectionIconColor[activeSectionKey] || '#64748b' }"><path :d="sectionIcons[activeSectionKey]" /></svg>
            </div>
            <h2 class="std-main-title">{{ activeSection.title }}</h2>
            <StatusPill :label="activeSection.status" :tone="activeSection.statusTone" />
            <StatusPill v-if="sectionDirty" label="未保存" tone="warning" />
            <StatusPill v-for="tag in activeSection.tags" :key="tag.label" :label="tag.label" :tone="tag.tone" />
          </div>
          <div class="std-main-head-actions">
            <button class="std-btn" type="button" :disabled="!sectionDirty" @click="resetActiveDraft">重置</button>
            <button class="std-btn std-btn--primary" type="button" :disabled="!sectionDirty" @click="saveActiveDraft">
              {{ activeSectionKey === 'deepseek' ? '保存 DeepSeek' : '保存配置' }}
            </button>
          </div>
        </div>

        <div class="std-metrics">
          <article v-for="fact in activeSectionFacts" :key="fact.label" class="std-metric">
            <div class="std-metric-label">{{ fact.label }}</div>
            <div class="std-metric-value">{{ fact.value }}</div>
          </article>
        </div>

        <!-- ========== DeepSeek Forms ========== -->
        <template v-if="activeSectionKey === 'deepseek'">
          <div class="std-forms">
            <div class="std-panel">
              <div class="std-panel-head">
                <h3 class="std-panel-title">基础状态</h3>
                <p class="std-panel-desc">启用开关与默认模型。</p>
              </div>
              <div class="std-toggle">
                <span :class="['std-toggle-sw', activeDraft.enabled === '启用' && 'on']" @click="activeDraft.enabled = activeDraft.enabled === '启用' ? '停用' : '启用'"></span>
                <span class="std-toggle-text">启用 DeepSeek</span>
              </div>
              <div :class="['std-conn', deepseekStatus === 'connected' ? 'std-conn--ok' : deepseekStatus === 'error' ? 'std-conn--err' : 'std-conn--idle']">
                <span class="std-conn-dot"></span>
                <b>{{ deepseekStatus === 'connected' ? 'API 连接正常' : deepseekStatus === 'checking' ? '检测中…' : deepseekStatus === 'error' ? '连接失败' : '未检测' }}</b>
                <span v-if="lastCheckTime" class="std-conn-time">{{ lastCheckTime }}</span>
                <button class="std-conn-btn" type="button" :disabled="deepseekStatus === 'checking'" @click="checkDeepseekConnection">
                  <svg :class="deepseekStatus === 'checking' && 'animate-spin'" viewBox="0 0 24 24"><path d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>
                  检测
                </button>
              </div>
              <div class="std-field">
                <span class="std-field-label">默认模型</span>
                <select v-model="activeDraft.secondary" class="std-select">
                  <option value="deepseek-chat">deepseek-chat</option>
                  <option value="deepseek-coder">deepseek-coder</option>
                  <option value="deepseek-reasoner">deepseek-reasoner</option>
                </select>
              </div>
            </div>

            <div class="std-panel">
              <div class="std-panel-head">
                <h3 class="std-panel-title">接入凭证</h3>
                <p class="std-panel-desc">API 地址和密钥配置。</p>
              </div>
              <div class="std-grid-2">
                <div class="std-field">
                  <span class="std-field-label">Base URL</span>
                  <input v-model="activeDraft.primary" class="std-input std-input--mono" type="text" placeholder="https://api.deepseek.com" />
                </div>
                <div class="std-field">
                  <span class="std-field-label">Model</span>
                  <input v-model="activeDraft.secondary" class="std-input std-input--mono" type="text" placeholder="deepseek-chat" />
                </div>
              </div>
              <div class="std-field">
                <span class="std-field-label">API Key</span>
                <div class="std-field-row">
                  <input v-model="activeDraft.secret" class="std-input std-input--mono" :type="revealSecret ? 'text' : 'password'" placeholder="sk-..." />
                  <button class="std-field-btn" type="button" @click="revealSecret = !revealSecret">
                    <svg viewBox="0 0 24 24"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                  </button>
                  <button class="std-field-btn" type="button" @click="copyField(activeDraft.secret)">
                    <svg viewBox="0 0 24 24"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>
                  </button>
                </div>
              </div>
            </div>

            <div class="std-panel">
              <div class="std-panel-head">
                <h3 class="std-panel-title">System Prompt</h3>
                <p class="std-panel-desc">系统提示词决定 AI 的角色与行为。</p>
              </div>
              <div class="std-field">
                <span class="std-field-label">提示词</span>
                <textarea v-model="activeDraft.systemPrompt" class="std-textarea std-textarea--mono" rows="4" placeholder="你是天迹 AI 意图助手…"></textarea>
              </div>
              <div class="std-field">
                <span class="std-field-label">备注说明</span>
                <textarea v-model="activeDraft.notes" class="std-textarea" rows="2" placeholder="选填，仅用于运维交接记录"></textarea>
              </div>
            </div>

            <div class="std-panel std-panel--accent">
              <div class="std-panel-head">
                <h3 class="std-panel-title">测试对话</h3>
                <p class="std-panel-desc">发送测试消息验证连接和提示词效果。</p>
              </div>
              <div class="std-send">
                <input v-model="testInput" class="std-input" type="text" placeholder="你好，请介绍一下你自己" />
                <button class="std-send-btn" type="button" :disabled="testLoading || activeDraft.enabled !== '启用'" @click="handleTestDeepseek">
                  <svg v-if="testLoading" class="animate-spin" viewBox="0 0 24 24"><path d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>
                  <svg v-else viewBox="0 0 24 24"><path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4z"/></svg>
                  {{ testLoading ? '…' : '发送' }}
                </button>
              </div>
              <div v-if="testResult" :class="['std-test', testResult.ok ? 'std-test--ok' : 'std-test--err']">
                <div class="std-test-head">
                  <span class="std-test-dot"></span>
                  <span class="std-test-label">{{ testResult.ok ? '请求成功' : '请求失败' }}</span>
                  <span v-if="testResult.latency" class="std-test-ms">{{ testResult.latency }}ms</span>
                </div>
                <div class="std-test-body">{{ testResult.content }}</div>
                <p v-if="testResult.model" class="std-test-meta">{{ testResult.model }} · tokens: {{ testResult.tokens }}</p>
              </div>
            </div>
          </div>
        </template>

        <!-- ========== JD 大件 Forms ========== -->
        <template v-else-if="activeSectionKey === 'jd'">
          <div class="std-forms">
            <div class="std-panel">
              <div class="std-panel-head">
                <h3 class="std-panel-title">基础状态</h3>
                <p class="std-panel-desc">启用开关，控制 JD 指令是否注入 AI 系统提示词。</p>
              </div>
              <div class="std-toggle">
                <span :class="['std-toggle-sw', activeDraft.enabled === '启用' && 'on']" @click="activeDraft.enabled = activeDraft.enabled === '启用' ? '停用' : '启用'"></span>
                <span class="std-toggle-text">启用京东大件指令</span>
              </div>
            </div>

            <div class="std-panel">
              <div class="std-panel-head">
                <h3 class="std-panel-title">站点配置</h3>
                <p class="std-panel-desc">站点编号和 API 网关地址。</p>
              </div>
              <div class="std-field">
                <span class="std-field-label">站点编号 (siteNo)</span>
                <input v-model="activeDraft.primary" class="std-input std-input--mono" type="text" placeholder="例：6011265" />
              </div>
              <div class="std-field">
                <span class="std-field-label">Base URL</span>
                <input v-model="activeDraft.secondary" class="std-input std-input--mono" type="text" placeholder="https://djzd.jdl.com" />
              </div>
            </div>

            <div class="std-panel" style="grid-column:1/-1">
              <div class="std-panel-head">
                <h3 class="std-panel-title">Cookie (CK)</h3>
                <p class="std-panel-desc">从浏览器开发者工具中复制 djzd.jdl.com 的完整 Cookie 字符串，所有 JD 接口均依赖此凭证。</p>
              </div>
              <div class="std-field">
                <span class="std-field-label">Cookie</span>
                <div class="std-field-row">
                  <input v-model="activeDraft.secret" class="std-input std-input--mono" :type="revealSecret ? 'text' : 'password'" placeholder="SSOTOKEN=xxx; ..." />
                  <button class="std-field-btn" type="button" @click="revealSecret = !revealSecret">
                    <svg viewBox="0 0 24 24"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                  </button>
                  <button class="std-field-btn" type="button" @click="copyField(activeDraft.secret)">
                    <svg viewBox="0 0 24 24"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>
                  </button>
                </div>
              </div>
              <div class="std-field">
                <span class="std-field-label">备注说明</span>
                <textarea v-model="activeDraft.notes" class="std-textarea" rows="2" placeholder="Cookie 来源、更新时间等运维备注"></textarea>
              </div>
            </div>
          </div>
        </template>

        <!-- ========== Generic Forms ========== -->
        <template v-else>
          <div class="std-forms">
            <div class="std-panel">
              <div class="std-panel-head">
                <h3 class="std-panel-title">基础状态</h3>
                <p class="std-panel-desc">启用开关与默认工作模式。</p>
              </div>
              <div class="std-toggle">
                <span :class="['std-toggle-sw', activeDraft.enabled === '启用' && 'on']" @click="activeDraft.enabled = activeDraft.enabled === '启用' ? '停用' : '启用'"></span>
                <span class="std-toggle-text">{{ activeSection.title }}</span>
              </div>
              <div class="std-field">
                <span class="std-field-label">默认模式 / 类型</span>
                <input v-model="activeDraft.mode" class="std-input" type="text" />
              </div>
            </div>

            <div class="std-panel">
              <div class="std-panel-head">
                <h3 class="std-panel-title">接入凭证</h3>
                <p class="std-panel-desc">主凭证、辅助字段和密钥。</p>
              </div>
              <div class="std-grid-2">
                <div class="std-field">
                  <span class="std-field-label">{{ activeSection.credentialLabels[0] }}</span>
                  <input v-model="activeDraft.primary" class="std-input" type="text" />
                </div>
                <div class="std-field">
                  <span class="std-field-label">{{ activeSection.credentialLabels[1] }}</span>
                  <input v-model="activeDraft.secondary" class="std-input" type="text" />
                </div>
              </div>
              <div class="std-field">
                <span class="std-field-label">{{ activeSection.credentialLabels[2] }}</span>
                <div class="std-field-row">
                  <input v-model="activeDraft.secret" class="std-input" :type="revealSecret ? 'text' : 'password'" />
                  <button class="std-field-btn" type="button" @click="revealSecret = !revealSecret">
                    <svg viewBox="0 0 24 24"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                  </button>
                  <button class="std-field-btn" type="button" @click="copyField(activeDraft.secret)">
                    <svg viewBox="0 0 24 24"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>
                  </button>
                </div>
              </div>
            </div>

            <div class="std-panel" style="grid-column:1/-1">
              <div class="std-panel-head">
                <h3 class="std-panel-title">高级参数</h3>
                <p class="std-panel-desc">交接和排查需要的简短说明。</p>
              </div>
              <div class="std-field">
                <span class="std-field-label">备注说明</span>
                <textarea v-model="activeDraft.notes" class="std-textarea" rows="3"></textarea>
              </div>
            </div>
          </div>
        </template>
      </section>

    </div>
  </section>
</template>

<script setup>
import { computed, reactive, ref, watch } from "vue";
import ConsoleSectionCard from "@/components/console/ConsoleSectionCard.vue";
import ConsoleStickyActionBar from "@/components/console/ConsoleStickyActionBar.vue";
import StatusPill from "@/components/StatusPill.vue";
import MobileAccordionCard from "@/components/mobile/MobileAccordionCard.vue";
import MobileToggleRow from "@/components/mobile/MobileToggleRow.vue";
import MobileFieldRow from "@/components/mobile/MobileFieldRow.vue";
import { useAppStore } from "@/stores/app";
import { apiPost, apiPut } from "@/lib/api";
import { useToast } from "@/composables/useToast";

const cloneDraft = (value) => JSON.parse(JSON.stringify(value));
const store = useAppStore();
const toast = useToast();

const sectionIcons = {
  "official-account": "M5 6h14M5 11h9M5 16h7M19 4H5a1 1 0 0 0-1 1v14l4-3h11a1 1 0 0 0 1-1V5a1 1 0 0 0-1-1Z",
  deepseek: "M12 3l2.3 4.66L19 8.27l-3.5 3.41.83 4.82L12 14.77 7.67 16.5l.83-4.82L5 8.27l4.7-.61L12 3Z",
  feishu: "M12 4v8m0 0 3-3m-3 3-3-3M5 18h14",
  "wecom-webhook": "M7.5 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM16.5 11a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM3.5 19.5a4 4 0 0 1 8 0M13 19.5a3.5 3.5 0 0 1 7 0",
  jd: "M20 8h-3V4H3c-1.1 0-2 .9-2 2v11h2c0 1.7 1.3 3 3 3s3-1.3 3-3h6c0 1.7 1.3 3 3 3s3-1.3 3-3h2v-5l-3-4ZM6 18.5c-.8 0-1.5-.7-1.5-1.5s.7-1.5 1.5-1.5 1.5.7 1.5 1.5-.7 1.5-1.5 1.5Zm13.5-9 1.96 2.5H17V9.5h2.5ZM18 18.5c-.8 0-1.5-.7-1.5-1.5s.7-1.5 1.5-1.5 1.5.7 1.5 1.5-.7 1.5-1.5 1.5Z"
};

const deepseekStatus = ref("idle");
const testLoading = ref(false);
const testInput = ref("你好，请介绍一下你自己");
const testResult = ref(null);
const lastCheckTime = ref("");

const settingsSections = [
  {
    key: "official-account",
    title: "微信公众号",
    navText: "公众号与模板",
    summary: "负责微信用户触达、模板消息和公众号菜单配置。",
    panelText: "公众号接入凭证、编码密钥和默认模板配置继续保留在当前系统配置工作区。",
    status: "就绪",
    statusTone: "success",
    primaryFact: "模板消息 2 套",
    credentialLabels: ["App ID", "Token", "App Secret / Encoding AES Key"],
    tags: [
      { label: "菜单配置", tone: "info" },
      { label: "模板消息", tone: "success" }
    ]
  },
  {
    key: "deepseek",
    title: "DeepSeek",
    navText: "模型与密钥",
    summary: "维护默认模型、网关地址和后端 AI 服务接入凭证。",
    panelText: "模型参数和 API 凭证继续留在同一个系统配置工作区，不拆到独立新页。",
    get status() { return deepseekStatus.value === "connected" ? "已连接" : "未检测"; },
    get statusTone() { return deepseekStatus.value === "connected" ? "success" : "neutral"; },
    primaryFact: "默认模型 chat",
    credentialLabels: ["Base URL", "Model", "API Key"],
    tags: [
      { label: "AI Provider", tone: "info" },
      { label: "默认模型", tone: "neutral" }
    ]
  },
  {
    key: "feishu",
    title: "飞书",
    navText: "告警机器人",
    summary: "负责飞书机器人、消息通知和自动化同步通道。",
    panelText: "飞书推送配置保留在当前系统配置页，不再拆散到多层弹层。",
    status: "待完善",
    statusTone: "warning",
    primaryFact: "通知机器人 1 个",
    credentialLabels: ["Webhook URL", "App ID", "App Secret"],
    tags: [
      { label: "告警通知", tone: "warning" },
      { label: "机器人", tone: "info" }
    ]
  },
  {
    key: "wecom-webhook",
    title: "企微群",
    navText: "群 Webhook",
    summary: "负责企微群机器人 Webhook、推送模板和静默规则。",
    panelText: "企微群设置沿用分组切换和页内保存，不再重构成独立应用设置。",
    status: "草稿",
    statusTone: "neutral",
    primaryFact: "群模板 3 套",
    credentialLabels: ["Webhook", "签名 Key", "备用 Token"],
    tags: [
      { label: "群机器人", tone: "info" },
      { label: "推送模板", tone: "neutral" }
    ]
  },
  {
    key: "jd",
    title: "京东大件",
    navText: "CK 与站点",
    summary: "京东大件接口鉴权 Cookie 和站点编号，所有 JD 接口操作均依赖此配置。",
    panelText: "配置京东大件 Cookie（CK）和站点编号后，指令中心的运单查询等功能即可使用。",
    get status() { return drafts.jd?.enabled === "启用" && drafts.jd?.secret ? "已配置" : "待配置"; },
    get statusTone() { return drafts.jd?.enabled === "启用" && drafts.jd?.secret ? "success" : "warning"; },
    primaryFact: "运单查询 · 指令中心",
    credentialLabels: ["站点编号 (siteNo)", "Base URL", "Cookie (CK)"],
    tags: [
      { label: "京东大件", tone: "info" },
      { label: "指令中心", tone: "neutral" }
    ]
  }
];

const DEFAULT_SYSTEM_PROMPT = "You are the Tianji AI intent assistant. Convert natural-language requests into structured commands.";

const drafts = reactive({
  "official-account": {
    enabled: "启用",
    mode: "menu + template",
    primary: "wx-demo-app-id",
    secondary: "wx-demo-token",
    secret: "wx-demo-secret / encoding-aes-key",
    notes: "继续保留公众号配置的摘要、凭证和高级参数三段结构。"
  },
  deepseek: {
    enabled: "启用",
    mode: "deepseek-chat",
    primary: "https://api.deepseek.com",
    secondary: "deepseek-chat",
    secret: "sk-demo-deepseek-key",
    systemPrompt: DEFAULT_SYSTEM_PROMPT,
    notes: ""
  },
  feishu: {
    enabled: "停用",
    mode: "alert-bot",
    primary: "https://open.feishu.cn/webhook/demo",
    secondary: "app-demo-id",
    secret: "feishu-demo-secret",
    notes: "飞书告警通道会保留桌面端当前的配置层级，不拆散到多个弹窗。"
  },
  "wecom-webhook": {
    enabled: "启用",
    mode: "group-webhook",
    primary: "https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=demo",
    secondary: "wecom-sign-key",
    secret: "wecom-backup-token",
    notes: "企微群的 Webhook、签名和备用 Token 会继续作为同组配置保存。"
  },
  jd: {
    enabled: "停用",
    primary: "",
    secondary: "https://djzd.jdl.com",
    secret: "",
    notes: ""
  }
});

function loadDeepseekFromBootstrap() {
  const ai = store.bootstrap?.config?.ai;
  if (!ai) return;
  if (ai.baseUrl) drafts.deepseek.primary = ai.baseUrl;
  if (ai.model) { drafts.deepseek.secondary = ai.model; drafts.deepseek.mode = ai.model; }
  if (ai.apiKey && ai.apiKey !== "replace-with-deepseek-key") drafts.deepseek.secret = ai.apiKey;
  if (ai.systemPrompt) drafts.deepseek.systemPrompt = ai.systemPrompt;
  const aiModule = store.bootstrap?.config?.modules?.find((m) => m.id === "deepseek-dialog");
  if (aiModule) drafts.deepseek.enabled = aiModule.enabled ? "启用" : "停用";
}

function loadJdFromBootstrap() {
  const jd = store.bootstrap?.config?.jd;
  if (!jd) return;
  drafts.jd.enabled = jd.enabled ? "启用" : "停用";
  if (jd.siteNo) drafts.jd.primary = jd.siteNo;
  if (jd.baseUrl) drafts.jd.secondary = jd.baseUrl;
  if (jd.cookie) drafts.jd.secret = jd.cookie;
}

watch(() => store.bootstrap, () => { loadDeepseekFromBootstrap(); loadJdFromBootstrap(); }, { immediate: true, deep: true });

const baselineDrafts = ref(cloneDraft(drafts));
const revealSecret = ref(false);
const activeSectionKey = ref(settingsSections[0].key);

const activeSection = computed(() => {
  return settingsSections.find((item) => item.key === activeSectionKey.value) || settingsSections[0];
});

const activeDraft = computed(() => drafts[activeSectionKey.value]);
const activeDraftBaseline = computed(() => baselineDrafts.value[activeSectionKey.value]);
const sectionDirty = computed(() => JSON.stringify(activeDraft.value) !== JSON.stringify(activeDraftBaseline.value));

const activeSectionFacts = computed(() => {
  if (activeSectionKey.value === "deepseek") {
    return [
      { label: "连接状态", value: deepseekStatus.value === "connected" ? "已连接" : deepseekStatus.value === "error" ? "失败" : "未检测", text: "基于实际 API 请求判断。" },
      { label: "模型", value: activeDraft.value.secondary || "deepseek-chat", text: "当前选用的 AI 模型。" },
      { label: "启用状态", value: activeDraft.value.enabled, text: "通过开关控制。" }
    ];
  }
  if (activeSectionKey.value === "jd") {
    return [
      { label: "启用状态", value: activeDraft.value.enabled, text: "控制 JD 指令是否注入 AI 系统提示词。" },
      { label: "站点编号", value: activeDraft.value.primary || "未配置", text: "siteNo，每次 API 请求都会携带。" },
      { label: "Cookie", value: activeDraft.value.secret ? "已填写" : "未配置", text: "CK，所有 JD 接口均依赖此凭证。" }
    ];
  }
  return [
    { label: "当前状态", value: activeSection.value.status, text: "延续旧版顶部状态摘要。" },
    { label: "主要能力", value: activeSection.value.primaryFact, text: "保留当前配置分组的核心上下文。" },
    { label: "保存方式", value: "页内底部操作", text: "有改动时底部弹出保存条。" }
  ];
});

const readyGroupCount = computed(() => settingsSections.filter((s) => s.statusTone === "success").length);
const pendingGroupCount = computed(() => settingsSections.length - readyGroupCount.value);

const sectionIconBg = {
  "official-account": "#dcfce7",
  deepseek: "#dbeafe",
  feishu: "#e0e7ff",
  "wecom-webhook": "#e0e7ff",
  jd: "#fff1f0"
};
const sectionIconColor = {
  "official-account": "#16a34a",
  deepseek: "#2563eb",
  feishu: "#4f46e5",
  "wecom-webhook": "#4f46e5",
  jd: "#e1261c"
};

watch(
  () => activeSectionKey.value,
  () => {
    revealSecret.value = false;
    testResult.value = null;
  }
);

function resetActiveDraft() {
  Object.assign(activeDraft.value, cloneDraft(activeDraftBaseline.value));
  toast.info("已恢复当前分组的上次保存内容");
}

async function saveActiveDraft() {
  if (activeSectionKey.value === "deepseek") {
    try {
      await apiPut("/api/config/ai", {
        ai: {
          provider: "deepseek",
          baseUrl: activeDraft.value.primary,
          model: activeDraft.value.secondary,
          apiKey: activeDraft.value.secret,
          systemPrompt: activeDraft.value.systemPrompt
        }
      });
      baselineDrafts.value[activeSectionKey.value] = cloneDraft(activeDraft.value);
      toast.success("DeepSeek 配置已保存到服务器");
    } catch (error) {
      toast.error("保存失败: " + error.message);
    }
    return;
  }
  if (activeSectionKey.value === "jd") {
    try {
      await apiPut("/api/config/jd", {
        jd: {
          enabled: activeDraft.value.enabled === "启用",
          siteNo: activeDraft.value.primary,
          baseUrl: activeDraft.value.secondary || "https://djzd.jdl.com",
          cookie: activeDraft.value.secret
        }
      });
      baselineDrafts.value[activeSectionKey.value] = cloneDraft(activeDraft.value);
      toast.success("京东大件配置已保存到服务器");
    } catch (error) {
      toast.error("保存失败: " + error.message);
    }
    return;
  }
  baselineDrafts.value[activeSectionKey.value] = cloneDraft(activeDraft.value);
  toast.success("配置已保存");
}

async function copyField(value) {
  if (!navigator.clipboard?.writeText) { toast.warning("当前环境不支持自动复制"); return; }
  try {
    await navigator.clipboard.writeText(value || "");
    toast.success("已复制到剪贴板");
  } catch { toast.error("复制失败"); }
}

async function checkDeepseekConnection() {
  deepseekStatus.value = "checking";
  const baseUrl = (activeDraft.value.primary || "https://api.deepseek.com").replace(/\/+$/, "");
  const apiKey = activeDraft.value.secret;
  const model = activeDraft.value.secondary || "deepseek-chat";

  try {
    const response = await fetch(`${baseUrl}/v1/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ model, messages: [{ role: "user", content: "ping" }], max_tokens: 5, stream: false })
    });
    deepseekStatus.value = response.ok ? "connected" : "error";
    lastCheckTime.value = new Date().toLocaleTimeString();
    if (!response.ok) toast.warning(`连接检测失败 (HTTP ${response.status})`);
    else toast.success("DeepSeek API 连接正常");
  } catch (error) {
    deepseekStatus.value = "error";
    lastCheckTime.value = new Date().toLocaleTimeString();
    toast.error("连接失败: " + error.message);
  }
}

/* ─── Mobile-specific state ─── */
const mobileExpandedKey = ref("");

function mobileToggleSection(key) {
  if (mobileExpandedKey.value === key) { mobileExpandedKey.value = ""; return; }
  mobileExpandedKey.value = key;
  activeSectionKey.value = key;
}

function maskStr(str, headLen = 4, tailLen = 4) {
  if (!str || str.length <= headLen + tailLen + 2) return str || "--";
  return str.slice(0, headLen) + "••" + (tailLen > 0 ? str.slice(-tailLen) : "");
}

const overviewPercent = computed(() => {
  let score = 0;
  if (drafts["official-account"].enabled === "启用" && drafts["official-account"].primary) score++;
  if (drafts.deepseek.enabled === "启用" && drafts.deepseek.secret && drafts.deepseek.secret !== "sk-demo-deepseek-key") score++;
  if (drafts.feishu.enabled === "启用" && drafts.feishu.primary) score++;
  if (drafts["wecom-webhook"].enabled === "启用" && drafts["wecom-webhook"].primary) score++;
  return Math.round((score / 4) * 100);
});

const overviewStatusRows = computed(() => [
  { label: "微信公众号", status: drafts["official-account"].enabled === "启用" ? "已启用" : "已停用", tone: drafts["official-account"].enabled === "启用" ? "success" : "warning", meta: `AppID: ${maskStr(drafts["official-account"].primary)}` },
  { label: "DeepSeek", status: deepseekStatus.value === "connected" ? "已连接" : drafts.deepseek.enabled === "启用" ? "已启用" : "已停用", tone: deepseekStatus.value === "connected" ? "success" : drafts.deepseek.enabled === "启用" ? "info" : "warning", meta: `模型: ${drafts.deepseek.secondary || "deepseek-chat"}` },
  { label: "飞书", status: drafts.feishu.enabled === "启用" ? "待完善" : "已停用", tone: drafts.feishu.enabled === "启用" ? "warning" : "muted", meta: drafts.feishu.primary ? `Webhook: ${maskStr(drafts.feishu.primary, 12, 0)}` : "Webhook 未验证" },
  { label: "企微群", status: drafts["wecom-webhook"].enabled === "启用" ? "已启用" : "已停用", tone: drafts["wecom-webhook"].enabled === "启用" ? "success" : "warning", meta: "推送: 正常" }
]);

const wechatMetrics = computed(() => [
  { label: "AppID", value: maskStr(drafts["official-account"].primary) },
  { label: "Token", value: drafts["official-account"].secondary ? "已配置" : "未配置", tone: drafts["official-account"].secondary ? "success" : "muted" },
  { label: "模板消息", value: drafts["official-account"].mode || "--" }
]);

const deepseekMetrics = computed(() => [
  { label: "模型", value: drafts.deepseek.secondary || "deepseek-chat" },
  { label: "连接", value: deepseekStatus.value === "connected" ? "正常" : deepseekStatus.value === "error" ? "失败" : "未检测", tone: deepseekStatus.value === "connected" ? "success" : deepseekStatus.value === "error" ? "danger" : "muted" },
  { label: "Prompt", value: drafts.deepseek.systemPrompt ? "已配置" : "未配置", tone: drafts.deepseek.systemPrompt ? "success" : "muted" }
]);

const feishuMetrics = computed(() => [
  { label: "Webhook", value: maskStr(drafts.feishu.primary, 12, 0) || "--" },
  { label: "签名", value: drafts.feishu.secret ? "已配置" : "未配置", tone: drafts.feishu.secret ? "success" : "warning" },
  { label: "推送", value: "待验证", tone: "muted" }
]);

const wecomMetrics = computed(() => [
  { label: "Webhook", value: maskStr(drafts["wecom-webhook"].primary, 12, 0) || "--" },
  { label: "消息类型", value: "文本/卡片" },
  { label: "推送", value: drafts["wecom-webhook"].enabled === "启用" ? "正常" : "--", tone: drafts["wecom-webhook"].enabled === "启用" ? "success" : "muted" }
]);

async function handleTestDeepseek() {
  if (!testInput.value.trim()) { toast.warning("请先输入测试内容"); return; }
  testLoading.value = true;
  testResult.value = null;

  const baseUrl = (activeDraft.value.primary || "https://api.deepseek.com").replace(/\/+$/, "");
  const apiKey = activeDraft.value.secret;
  const model = activeDraft.value.secondary || "deepseek-chat";
  const systemPrompt = activeDraft.value.systemPrompt || DEFAULT_SYSTEM_PROMPT;
  const startTime = Date.now();

  try {
    const response = await fetch(`${baseUrl}/v1/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: testInput.value.trim() }
        ],
        temperature: 0.7,
        max_tokens: 1000,
        stream: false
      })
    });

    const latency = Date.now() - startTime;

    if (!response.ok) {
      const errorBody = await response.text().catch(() => "");
      testResult.value = { ok: false, content: `HTTP ${response.status}: ${errorBody || response.statusText}`, latency };
      return;
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content || "(空响应)";
    const usedModel = data.model || model;
    const tokens = data.usage ? `${data.usage.prompt_tokens}+${data.usage.completion_tokens}=${data.usage.total_tokens}` : "-";
    testResult.value = { ok: true, content, model: usedModel, tokens, latency };
    deepseekStatus.value = "connected";
  } catch (error) {
    testResult.value = { ok: false, content: error.message, latency: Date.now() - startTime };
    deepseekStatus.value = "error";
  } finally {
    testLoading.value = false;
  }
}
</script>

<style scoped>
/* ═══ Desktop Settings — std-* namespace ═══ */
.std-root{flex-direction:column;gap:10px;max-width:1440px;width:100%;margin:0 auto;padding:12px 16px 32px}
.std-topbar{display:flex;align-items:center;gap:12px;border:1px solid #e2e8f0;border-radius:8px;background:#fff;padding:10px 16px;box-shadow:0 1px 3px rgba(15,23,42,.04)}
.std-topbar-left{display:flex;align-items:center;gap:10px;flex:1;min-width:0;flex-wrap:wrap}
.std-topbar-icon{width:32px;height:32px;flex-shrink:0;border-radius:6px;background:#2563eb;display:grid;place-items:center}
.std-topbar-icon svg{width:16px;height:16px;stroke:#fff;stroke-width:2;fill:none;stroke-linecap:round;stroke-linejoin:round}
.std-topbar-title{font-size:14px;font-weight:700;color:#1e293b;white-space:nowrap}
.std-topbar-right{display:flex;align-items:center;gap:8px;flex-shrink:0}
.std-btn{display:inline-flex;align-items:center;justify-content:center;gap:5px;height:32px;border-radius:6px;border:1px solid #d7dee8;background:#fff;padding:0 14px;font-size:12px;font-weight:600;color:#334155;white-space:nowrap;cursor:pointer;transition:all .15s}
.std-btn:hover:not(:disabled){border-color:#c2d0de;background:#f8fbff}
.std-btn:disabled{cursor:not-allowed;opacity:.4}
.std-btn--primary{border-color:#2563eb;background:#2563eb;color:#fff;box-shadow:0 2px 8px rgba(37,99,235,.18)}
.std-btn--primary:hover:not(:disabled){background:#1d4ed8;border-color:#1d4ed8}
.std-btn svg{width:14px;height:14px;stroke:currentColor;stroke-width:2;fill:none;stroke-linecap:round;stroke-linejoin:round}
.std-layout{display:grid;grid-template-columns:300px minmax(0,1fr);gap:10px;min-height:calc(100vh - 200px)}
.std-sidebar{display:flex;flex-direction:column;gap:12px;border:1px solid #e2e8f0;border-radius:8px;background:#fff;padding:16px;box-shadow:0 1px 3px rgba(15,23,42,.04);overflow:hidden}
.std-sidebar-head{display:flex;align-items:center;justify-content:space-between;gap:8px}
.std-sidebar-title{font-size:16px;font-weight:700;color:#0f172a;margin:0}
.std-count{display:inline-flex;min-width:26px;height:26px;align-items:center;justify-content:center;border-radius:999px;background:#eff6ff;padding:0 8px;font-size:12px;font-weight:700;color:#2563eb}
.std-sidebar-stats{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.std-stat{display:flex;align-items:center;gap:8px;border:1px solid #e2e8f0;border-radius:6px;background:#f8fafc;padding:10px 12px}
.std-stat-num{font-size:20px;font-weight:800;line-height:1;color:#0f172a}
.std-stat-lbl{font-size:11px;font-weight:600;color:#94a3b8;text-transform:uppercase;letter-spacing:.05em}
.std-stat--green .std-stat-num{color:#059669}
.std-stat--amber .std-stat-num{color:#d97706}
.std-sidebar-list{display:flex;flex-direction:column;gap:6px;flex:1;overflow-y:auto;overflow-x:hidden;margin:0 -4px;padding:0 4px}
.std-item{display:flex;flex-direction:column;gap:6px;width:100%;border:1px solid #e2e8f0;border-left:3px solid transparent;border-radius:8px;background:#fff;padding:10px 12px;text-align:left;cursor:pointer;transition:border-color .15s,background .15s,box-shadow .15s}
.std-item:hover{border-color:#cbd5e1;background:#fafbfc}
.std-item.is-active{border-left-color:#2563eb;background:#f0f6ff;box-shadow:0 2px 8px rgba(37,99,235,.08)}
.std-item-top{display:flex;align-items:center;gap:10px}
.std-item-icon{width:34px;height:34px;flex-shrink:0;border-radius:8px;display:grid;place-items:center}
.std-item-icon svg{width:17px;height:17px;stroke-width:2;fill:none;stroke-linecap:round;stroke-linejoin:round}
.std-item-body{flex:1;min-width:0}
.std-item-name{font-size:13px;font-weight:600;color:#1e293b;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.std-item.is-active .std-item-name{color:#1d4ed8}
.std-item-desc{font-size:11px;color:#94a3b8;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin-top:1px}
.std-main{display:flex;flex-direction:column;gap:12px;border:1px solid #e2e8f0;border-radius:8px;background:#fff;padding:20px;box-shadow:0 1px 3px rgba(15,23,42,.04);overflow-y:auto}
.std-main-head{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
.std-main-head-left{display:flex;align-items:center;gap:10px;min-width:0;flex-wrap:wrap}
.std-main-avatar{width:40px;height:40px;flex-shrink:0;border-radius:10px;display:grid;place-items:center}
.std-main-avatar svg{width:20px;height:20px;stroke-width:2;fill:none;stroke-linecap:round;stroke-linejoin:round}
.std-main-title{font-size:20px;font-weight:700;color:#0f172a;margin:0}
.std-main-head-actions{display:flex;align-items:center;gap:8px;flex-shrink:0}
.std-metrics{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
.std-metric{border:1px solid #e2e8f0;border-radius:6px;background:#f8fafc;padding:12px 14px;min-width:0}
.std-metric-label{font-size:11px;font-weight:700;color:#94a3b8;text-transform:uppercase;letter-spacing:.06em}
.std-metric-value{margin-top:4px;font-size:14px;font-weight:600;color:#0f172a;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.std-forms{display:grid;grid-template-columns:repeat(2,1fr);gap:12px}
.std-panel{display:flex;flex-direction:column;gap:12px;border:1px solid #e2e8f0;border-radius:8px;background:#f8fafc;padding:16px}
.std-panel--accent{background:#f8f6ff;border-color:#e0daf5}
.std-panel-head{display:grid;gap:3px}
.std-panel-title{font-size:15px;font-weight:700;color:#0f172a;margin:0;display:flex;align-items:center;gap:8px}
.std-panel--accent .std-panel-title{color:#5b21b6}
.std-panel-desc{font-size:12px;color:#64748b;line-height:1.5}
.std-panel--accent .std-panel-desc{color:#8b5cf6}
.std-input{height:36px;width:100%;border-radius:6px;border:1px solid #d9e2ec;background:#fff;padding:0 12px;font-size:13px;color:#0f172a;outline:none;transition:border-color .15s,box-shadow .15s;font-family:inherit}
.std-input:focus{border-color:#3b82f6;box-shadow:0 0 0 3px rgba(59,130,246,.1)}
.std-input::placeholder{color:#94a3b8}
.std-input--mono{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;letter-spacing:.3px}
.std-textarea{width:100%;min-height:64px;resize:vertical;border-radius:6px;border:1px solid #d9e2ec;background:#fff;padding:10px 12px;font-size:13px;line-height:1.6;color:#0f172a;outline:none;transition:border-color .15s,box-shadow .15s;font-family:inherit}
.std-textarea:focus{border-color:#3b82f6;box-shadow:0 0 0 3px rgba(59,130,246,.1)}
.std-textarea--mono{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px}
.std-select{height:36px;width:100%;border-radius:6px;border:1px solid #d9e2ec;background:#fff;padding:0 28px 0 12px;font-size:13px;color:#0f172a;outline:none;appearance:none;font-family:inherit;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%2394a3b8' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:right 8px center;transition:border-color .15s,box-shadow .15s}
.std-select:focus{border-color:#3b82f6;box-shadow:0 0 0 3px rgba(59,130,246,.1)}
.std-field{display:grid;gap:5px;min-width:0}
.std-field-label{font-size:12px;font-weight:600;color:#64748b}
.std-grid-2{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.std-field-row{display:flex;gap:6px}
.std-field-row .std-input{flex:1}
.std-field-btn{height:36px;padding:0 10px;border-radius:6px;border:1px solid #d9e2ec;background:#fff;font-size:11px;font-weight:600;color:#64748b;cursor:pointer;flex-shrink:0;display:flex;align-items:center;gap:4px;transition:all .12s}
.std-field-btn:hover{background:#f8fafc;border-color:#c2d0de}
.std-field-btn svg{width:13px;height:13px;stroke:currentColor;stroke-width:2;fill:none;stroke-linecap:round;stroke-linejoin:round}
.std-toggle{display:flex;align-items:center;gap:10px}
.std-toggle-sw{position:relative;width:38px;height:21px;border-radius:10px;background:#cbd5e1;cursor:pointer;transition:background .2s;flex-shrink:0}
.std-toggle-sw.on{background:#2563eb}
.std-toggle-sw::after{content:'';position:absolute;top:2px;left:2px;width:17px;height:17px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.15);transition:transform .2s}
.std-toggle-sw.on::after{transform:translateX(17px)}
.std-toggle-text{font-size:13px;font-weight:600;color:#334155}
.std-conn{display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:6px;border:1px solid #e2e8f0;background:#f8fafc}
.std-conn--ok{border-color:#bbf7d0;background:#f0fdf4}
.std-conn--ok .std-conn-dot{background:#16a34a;box-shadow:0 0 5px rgba(22,163,74,.3)}
.std-conn--ok b{color:#15803d}
.std-conn--err{border-color:#fecaca;background:#fef2f2}
.std-conn--err .std-conn-dot{background:#dc2626}
.std-conn--err b{color:#dc2626}
.std-conn-dot{width:7px;height:7px;border-radius:50%;background:#94a3b8;flex-shrink:0}
.std-conn b{font-size:12px;color:#64748b}
.std-conn-time{font-size:11px;color:#94a3b8;margin-left:auto}
.std-conn-btn{height:26px;padding:0 10px;border-radius:5px;border:1px solid #d9e2ec;background:#fff;font-size:11px;font-weight:600;color:#64748b;cursor:pointer;display:flex;align-items:center;gap:4px;flex-shrink:0;transition:all .12s}
.std-conn-btn:hover{background:#f8fafc;border-color:#c2d0de}
.std-conn-btn:disabled{opacity:.5;cursor:not-allowed}
.std-conn-btn svg{width:12px;height:12px;stroke:currentColor;stroke-width:2;fill:none;stroke-linecap:round;stroke-linejoin:round}
.std-send{display:flex;gap:6px}
.std-send .std-input{flex:1}
.std-send-btn{height:36px;padding:0 14px;border-radius:6px;border:none;background:#7c3aed;color:#fff;font-size:12px;font-weight:700;cursor:pointer;display:flex;align-items:center;gap:5px;flex-shrink:0;transition:all .12s}
.std-send-btn:hover{background:#6d28d9}
.std-send-btn:disabled{opacity:.5;cursor:not-allowed}
.std-send-btn svg{width:13px;height:13px;stroke:currentColor;stroke-width:2;fill:none;stroke-linecap:round;stroke-linejoin:round}
.std-test{border-radius:6px;padding:10px 12px;margin-top:8px}
.std-test--ok{background:#f0fdf4;border:1px solid #bbf7d0}
.std-test--ok .std-test-dot{background:#16a34a}
.std-test--ok .std-test-label{color:#15803d}
.std-test--err{background:#fef2f2;border:1px solid #fecaca}
.std-test--err .std-test-dot{background:#dc2626}
.std-test--err .std-test-label{color:#dc2626}
.std-test-head{display:flex;align-items:center;gap:6px;margin-bottom:6px}
.std-test-dot{width:6px;height:6px;border-radius:50%;flex-shrink:0}
.std-test-label{font-size:11.5px;font-weight:700}
.std-test-ms{font-size:10px;color:#94a3b8;margin-left:auto}
.std-test-body{font-size:12px;color:#475569;line-height:1.6;background:#fff;border:1px solid #f1f5f9;border-radius:5px;padding:8px 10px}
.std-test--err .std-test-body{color:#dc2626;border-color:#fecaca}
.std-test-meta{font-size:10px;color:#94a3b8;margin-top:6px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace}
@media(max-width:1279px){
  .std-metrics{grid-template-columns:repeat(2,1fr)}
  .std-forms{grid-template-columns:1fr}
}
@media(max-width:1023px){
  .std-layout{grid-template-columns:260px minmax(0,1fr)}
}

/* ─── Mobile settings page ─── */
.st-m-page{display:flex;flex-direction:column;gap:8px;padding:1px;max-width:100%;overflow-x:hidden;box-sizing:border-box}
.st-m-overview{border-radius:10px;background:#fff;padding:14px 16px;box-shadow:0 1px 3px rgba(15,23,42,.04);border:1px solid #e8ecf1;overflow:hidden;max-width:100%;box-sizing:border-box}
.st-m-overview-row{display:flex;align-items:center;gap:6px;min-width:0;max-width:100%;overflow:hidden}
.st-m-overview-meta{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11px;color:#94a3b8}
.st-m-donut{width:48px;height:48px;flex-shrink:0}
.st-m-group{border-top:1px solid #f1f5f9;padding-top:12px;display:flex;flex-direction:column;gap:10px}
.st-m-group-title{font-size:13px;font-weight:700;color:#475569}
.st-m-group--accent{border-color:#ede9fe;background:linear-gradient(to bottom,#faf5ff08,transparent);border-radius:8px;padding:12px;border:1px solid #ede9fe}
</style>
