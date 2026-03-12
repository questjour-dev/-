<template>
  <!-- ==================== Mobile Group Management ==================== -->
  <div class="sm:hidden" style="max-width:100vw;overflow-x:hidden">
    <div class="gp-m-page" :class="groupDirty && mobileGroupWxid && 'pb-24'">

      <!-- ── Info Bar ── -->
      <section class="gp-m-infobar">
        <h2 class="gp-m-infobar-title">群组概况</h2>
        <div class="gp-m-infobar-grid">
          <div class="gp-m-infobar-cell">
            <span class="gp-m-infobar-label">总群数</span>
            <span class="gp-m-infobar-value gp-m-infobar-value--blue">{{ filteredGroups.length }}</span>
          </div>
          <div class="gp-m-infobar-cell">
            <span class="gp-m-infobar-label">已同步</span>
            <span class="gp-m-infobar-value gp-m-infobar-value--green">{{ syncedGroupCount }}</span>
          </div>
          <div class="gp-m-infobar-cell">
            <span class="gp-m-infobar-label">待同步</span>
            <span class="gp-m-infobar-value gp-m-infobar-value--amber">{{ filteredGroups.length - syncedGroupCount }}</span>
          </div>
          <div class="gp-m-infobar-cell">
            <span class="gp-m-infobar-label">活跃Agent</span>
            <span class="gp-m-infobar-value">{{ mobileActiveAgentCount }}</span>
          </div>
        </div>
        <div class="gp-m-infobar-bar">
          <div class="gp-m-infobar-bar-fill" :style="{ width: mobileSyncPercent + '%' }" />
        </div>
        <div class="gp-m-infobar-footer">
          <span>同步率 {{ mobileSyncPercent }}%</span>
          <span v-if="activeFilterCount" class="gp-m-infobar-filter">{{ activeFilterCount }} 项筛选</span>
        </div>
      </section>

      <!-- ── Search ── -->
      <section class="gp-m-search">
        <div class="gp-m-search-input-wrap">
          <svg class="gp-m-search-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
          <input v-model.trim="filters.query" class="gp-m-search-input" type="text" placeholder="搜索群名、群号" />
        </div>
        <select v-model="filters.sort" class="gp-m-sort">
          <option value="sync-desc">最近同步</option>
          <option value="members-desc">成员数</option>
          <option value="name-asc">群名</option>
        </select>
        <button class="gp-m-refresh-btn" type="button" :disabled="refreshing" @click="handleRefreshGroups">
          <svg :class="['gp-m-refresh-svg', refreshing && 'animate-spin']" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
        </button>
      </section>

      <!-- ── Group Cards ── -->
      <div v-if="filteredGroups.length" class="gp-m-list">
        <MobileAccordionCard
          v-for="group in filteredGroups" :key="group.groupWxid"
          :icon="getInitial(group.groupName)" icon-bg="bg-blue-500"
          :title="group.groupName"
          :status-text="group.status" :status-tone="group.statusTone"
          :metrics="[
            { label: '成员', value: `${group.memberCount}人` },
            { label: 'Agent', value: group.agent || '--' },
            { label: '同步', value: group.syncedAt || '--' }
          ]"
          :expanded="mobileGroupWxid === group.groupWxid"
          @toggle="mobileToggleGroup(group)"
        >
          <div class="gp-m-detail">
            <!-- Toggles -->
            <div class="gp-m-toggle-row">
              <MobileToggleRow label="回调" :model-value="groupDraft.callbackEnabled" @update:model-value="groupDraft.callbackEnabled = $event" />
              <MobileToggleRow label="推送" :model-value="groupDraft.pushEnabled" @update:model-value="groupDraft.pushEnabled = $event" />
              <MobileToggleRow label="同步" :model-value="groupDraft.memberSync" @update:model-value="groupDraft.memberSync = $event" />
            </div>

            <!-- Stats -->
            <div class="gp-m-stats">
              <div class="gp-m-stat"><span class="gp-m-stat-label">成员</span><span class="gp-m-stat-value">{{ selectedGroup?.memberCount || 0 }}</span></div>
              <div class="gp-m-stat"><span class="gp-m-stat-label">已映射</span><span class="gp-m-stat-value">{{ editableMembers.length - unmappedMemberCount }}</span></div>
              <div class="gp-m-stat"><span class="gp-m-stat-label">覆盖率</span><span class="gp-m-stat-value">{{ aliasCoveragePercent }}%</span></div>
            </div>

            <!-- Actions -->
            <div class="gp-m-actions">
              <button class="gp-m-act-btn" type="button" :disabled="syncing" @click="handleSyncMembers()">
                <svg :class="[syncing && 'animate-spin']" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
                {{ syncing ? '同步中...' : '同步成员' }}
              </button>
              <button class="gp-m-act-btn" type="button" :disabled="pushing" @click="handleTestPush()">
                <svg :class="[pushing && 'animate-pulse']" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 12L3.27 3.13a1 1 0 011.36-1.27l17.74 8.87a1 1 0 010 1.78L4.63 21.38a1 1 0 01-1.36-1.27L6 12zm0 0h7.5" /></svg>
                {{ pushing ? '发送中...' : '测试推送' }}
              </button>
            </div>

            <!-- Member list -->
            <div v-if="editableMembers.length" class="gp-m-members">
              <div v-for="member in editableMembers" :key="member.wxid" class="gp-m-member">
                <div class="gp-m-member-avatar">
                  <img v-if="member.avatarMinUrl" :src="member.avatarMinUrl" class="gp-m-member-img" alt="" />
                  <span v-else class="gp-m-member-initial">{{ getInitial(member.displayName || member.wxid) }}</span>
                </div>
                <span class="gp-m-member-name">{{ member.displayName || member.wxid }}</span>
                <input v-model="member.alias" class="gp-m-member-alias" type="text" placeholder="别名" />
              </div>
            </div>
            <div v-else class="gp-m-empty-members">暂无成员数据，请先同步成员。</div>

            <!-- Save / Reset -->
            <div class="gp-m-save-row">
              <button class="gp-m-btn-outline" type="button" @click="resetGroupDraft">重置</button>
              <button class="gp-m-btn-primary" type="button" @click="handleSaveGroup">保存</button>
            </div>
          </div>
        </MobileAccordionCard>
      </div>

      <!-- Empty state -->
      <div v-else class="gp-m-empty">
        <div class="gp-m-empty-icon">👥</div>
        <p class="gp-m-empty-title">暂无群组数据</p>
        <p class="gp-m-empty-text">请先确认 Agent 在线并完成微信登录。</p>
      </div>
    </div>
  </div>

  <!-- ==================== Desktop Groups Management ==================== -->
  <section class="hidden sm:flex gpd-root">

    <!-- ── Stats & Filter Bar ── -->
    <div class="gpd-topbar">
      <div class="gpd-topbar-left">
        <div class="gpd-topbar-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4-4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75"/></svg>
        </div>
        <span class="gpd-topbar-title">群组管理</span>
        <span class="gpd-topbar-badge">{{ filteredGroups.length }} 个群</span>
      </div>
      <div class="gpd-topbar-stats">
        <span class="gpd-topbar-stat">已同步 <b class="gpd-topbar-stat--green">{{ syncedGroupCount }}</b></span>
        <span class="gpd-topbar-stat-sep">·</span>
        <span class="gpd-topbar-stat">待同步 <b class="gpd-topbar-stat--amber">{{ filteredGroups.length - syncedGroupCount }}</b></span>
        <span class="gpd-topbar-stat-sep">·</span>
        <span class="gpd-topbar-stat">活跃 Agent <b>{{ mobileActiveAgentCount }}</b></span>
      </div>
      <div class="gpd-topbar-right">
        <div class="gpd-topbar-search">
          <svg class="gpd-topbar-search-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
          <input v-model.trim="filters.query" class="gpd-topbar-search-input" type="text" placeholder="搜索群组..." />
        </div>
        <select v-model="filters.sort" class="gpd-topbar-sort">
          <option value="sync-desc">最近同步</option>
          <option value="members-desc">成员数</option>
          <option value="name-asc">群名</option>
        </select>
        <button class="gpd-bar-btn" type="button" :disabled="refreshing" @click="handleRefreshGroups" title="刷新列表">
          <svg :class="['gpd-refresh-icon', refreshing && 'gpd-spin']" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
        </button>
        <span v-if="activeFilterCount" class="gpd-topbar-filter-badge">{{ activeFilterCount }}</span>
      </div>
    </div>

    <!-- ── Two-Column Layout ── -->
    <div class="gpd-layout">

      <!-- Left: Group List Sidebar -->
      <aside class="gpd-sidebar">
        <div class="gpd-sidebar-filters">
          <label class="gpd-field">
            <span class="gpd-field-label">当前 Agent</span>
            <select v-model="filters.agent" class="gpd-input">
              <option value="">跟随默认 Agent</option>
              <option v-for="agent in availableAgents" :key="agent" :value="agent">{{ agent }}</option>
            </select>
          </label>
          <div class="gpd-field-row">
            <label class="gpd-field">
              <span class="gpd-field-label">默认 Agent</span>
              <select v-model="defaultAgent" class="gpd-input">
                <option value="">未设置</option>
                <option v-for="agent in availableAgents" :key="agent" :value="agent">{{ agent }}</option>
              </select>
            </label>
            <label class="gpd-field">
              <span class="gpd-field-label">账号筛选</span>
              <select v-model="filters.account" class="gpd-input">
                <option value="">全部账号</option>
                <option v-for="account in availableAccounts" :key="account" :value="account">{{ account }}</option>
              </select>
            </label>
          </div>
          <div class="gpd-sidebar-summary">
            共 {{ filteredGroups.length }} 个群 · 已同步 {{ syncedGroupCount }} 个
            <span v-if="activeFilterCount" class="gpd-sidebar-filter-tag">{{ activeFilterCount }} 项筛选</span>
          </div>
        </div>

        <div v-if="filteredGroups.length" class="gpd-sidebar-list">
          <button
            v-for="group in filteredGroups"
            :key="group.groupWxid"
            type="button"
            :class="['gpd-item', { 'is-active': selectedGroupWxid === group.groupWxid }]"
            @click="selectGroup(group)"
          >
            <div class="gpd-item-top">
              <div class="gpd-item-avatar">{{ getInitial(group.groupName) }}</div>
              <div class="gpd-item-copy">
                <div class="gpd-item-name">{{ group.groupName }}</div>
                <div class="gpd-item-sub">{{ group.agent }} · {{ group.syncedAt }}</div>
              </div>
              <StatusPill :label="group.status" :tone="group.statusTone" />
            </div>
            <div class="gpd-item-tags">
              <span class="gpd-item-tag">{{ group.memberCount }} 人</span>
              <span
                :class="['gpd-item-tag', getChainSummary(group).tone === 'is-success' ? 'gpd-item-tag--green' : getChainSummary(group).tone === 'is-warning' ? 'gpd-item-tag--amber' : '']"
              >{{ getChainSummary(group).label }}</span>
            </div>
          </button>
        </div>

        <div v-else class="gpd-empty-sidebar">
          <p class="gpd-empty-title">暂无群组数据</p>
          <p class="gpd-empty-text">请先确认 Agent 在线并完成微信登录。</p>
        </div>
      </aside>

      <!-- Right: Group Detail -->
      <section class="gpd-main">
        <template v-if="selectedGroup">
          <!-- Header -->
          <div class="gpd-main-head">
            <div class="gpd-main-head-left">
              <h2 class="gpd-main-title">{{ selectedGroup.groupName }}</h2>
              <StatusPill :label="selectedGroup.status" :tone="selectedGroup.statusTone" />
              <StatusPill v-if="groupDirty" label="未保存" tone="warning" />
            </div>
            <div class="gpd-main-head-actions">
              <label class="gpd-toggle" @click.prevent="groupDraft.callbackEnabled = !groupDraft.callbackEnabled">
                <span class="gpd-toggle-label">回调</span>
                <span :class="['gpd-toggle-track', groupDraft.callbackEnabled && 'is-on']"><span class="gpd-toggle-thumb" /></span>
              </label>
              <label class="gpd-toggle" @click.prevent="groupDraft.pushEnabled = !groupDraft.pushEnabled">
                <span class="gpd-toggle-label">推送</span>
                <span :class="['gpd-toggle-track', groupDraft.pushEnabled && 'is-on']"><span class="gpd-toggle-thumb" /></span>
              </label>
              <label class="gpd-toggle" @click.prevent="groupDraft.memberSync = !groupDraft.memberSync">
                <span class="gpd-toggle-label">同步</span>
                <span :class="['gpd-toggle-track', groupDraft.memberSync && 'is-on']"><span class="gpd-toggle-thumb" /></span>
              </label>
              <button class="gpd-bar-btn gpd-bar-btn--blue" type="button" :disabled="pushing" @click="handleTestPush()">
                <svg class="gpd-btn-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 12L3.27 3.13a1 1 0 011.36-1.27l17.74 8.87a1 1 0 010 1.78L4.63 21.38a1 1 0 01-1.36-1.27L6 12zm0 0h7.5" /></svg>
                {{ pushing ? '发送中...' : '测试' }}
              </button>
            </div>
          </div>
          <div class="gpd-main-sub">{{ selectedGroup.groupWxid }} · {{ selectedGroup.agent }}</div>

          <!-- Metrics Strip -->
          <div class="gpd-metrics">
            <article class="gpd-metric">
              <div class="gpd-metric-label">群成员数</div>
              <div class="gpd-metric-value">{{ selectedGroup.memberCount }}</div>
            </article>
            <article class="gpd-metric">
              <div class="gpd-metric-label">回传状态</div>
              <div :class="['gpd-metric-value', groupDraft.callbackEnabled ? 'gpd-metric-value--green' : 'gpd-metric-value--muted']">{{ groupDraft.callbackEnabled ? '已开启' : '已关闭' }}</div>
            </article>
            <article class="gpd-metric">
              <div class="gpd-metric-label">推送状态</div>
              <div :class="['gpd-metric-value', groupDraft.pushEnabled ? 'gpd-metric-value--green' : 'gpd-metric-value--muted']">{{ groupDraft.pushEnabled ? '已开启' : '已关闭' }}</div>
            </article>
            <article class="gpd-metric">
              <div class="gpd-metric-label">同步时间</div>
              <div class="gpd-metric-value">{{ selectedGroup.syncedAt }}</div>
            </article>
          </div>

          <!-- Member Mapping Section -->
          <section class="gpd-members-panel">
            <div class="gpd-members-head">
              <div class="gpd-members-head-left">
                <h3 class="gpd-members-title">成员映射</h3>
                <p class="gpd-members-desc">为成员配置别名，便于消息回传时识别身份。</p>
              </div>
              <div class="gpd-members-head-actions">
                <button class="gpd-bar-btn" type="button" @click="bulkFillAliasesFromNicknames">批量补全</button>
                <button class="gpd-bar-btn" type="button" @click="bulkClearAliases">清空别名</button>
                <button class="gpd-bar-btn gpd-bar-btn--green" type="button" :disabled="syncing" @click="handleSyncMembers()">
                  <svg class="gpd-btn-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
                  {{ syncing ? '同步中...' : '同步成员' }}
                </button>
              </div>
            </div>

            <div class="gpd-members-stats">
              <article class="gpd-members-stat">
                <div class="gpd-members-stat-label">成员总数</div>
                <div class="gpd-members-stat-value">{{ selectedGroup.memberCount }}</div>
              </article>
              <article class="gpd-members-stat">
                <div class="gpd-members-stat-label">最近同步</div>
                <div class="gpd-members-stat-value">{{ selectedGroup.syncedAt }}</div>
              </article>
              <article class="gpd-members-stat">
                <div class="gpd-members-stat-label">已映射</div>
                <div class="gpd-members-stat-value">{{ editableMembers.length - unmappedMemberCount }}/{{ editableMembers.length }}</div>
              </article>
              <article class="gpd-members-stat">
                <div class="gpd-members-stat-label">覆盖率</div>
                <div class="gpd-members-stat-value">{{ aliasCoveragePercent }}%</div>
              </article>
            </div>

            <div v-if="editableMembers.length" class="gpd-members-list">
              <div
                v-for="member in editableMembers"
                :key="member.wxid"
                :class="['gpd-member-row', !String(member.alias || '').trim() && 'gpd-member-row--unmapped']"
              >
                <div class="gpd-member-avatar">
                  <img v-if="member.avatarMinUrl" :src="member.avatarMinUrl" class="gpd-member-img" alt="" />
                  <span v-else class="gpd-member-initial">{{ getInitial(member.displayName || member.wxid) }}</span>
                </div>
                <div class="gpd-member-info">
                  <div class="gpd-member-name">{{ member.displayName || member.wxid }}</div>
                  <div class="gpd-member-nick">{{ member.profileNick || member.wxid }}</div>
                </div>
                <input v-model="member.alias" class="gpd-input gpd-alias-input" type="text" placeholder="输入别名" />
              </div>
            </div>
            <div v-else class="gpd-members-empty">暂无成员数据，请先同步成员。</div>
          </section>
        </template>

        <div v-else class="gpd-empty-main">
          <svg class="gpd-empty-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/></svg>
          <p class="gpd-empty-title">选择一个群组</p>
          <p class="gpd-empty-text">从左侧列表选择群组后，在这里配置策略和成员映射。</p>
        </div>
      </section>
    </div>

    <!-- Sticky Save Bar -->
    <ConsoleStickyActionBar
      v-if="groupDirty && selectedGroup"
      title="当前群组有未保存修改"
      :description="dirtySections.length ? `本次修改涉及：${dirtySections.join('、')}` : '保存会更新群组策略、备注和成员别名。'"
    >
      <button class="gpd-savebar-reset" type="button" @click="resetGroupDraft">重置草稿</button>
      <button class="gpd-savebar-save" type="button" @click="handleSaveGroup">保存群组配置</button>
    </ConsoleStickyActionBar>
  </section>
</template>

<script setup>
import { computed, reactive, ref, watch } from "vue";
import ConsoleStickyActionBar from "@/components/console/ConsoleStickyActionBar.vue";
import StatusPill from "@/components/StatusPill.vue";
import MobileAccordionCard from "@/components/mobile/MobileAccordionCard.vue";
import MobileToggleRow from "@/components/mobile/MobileToggleRow.vue";
import { useToast } from "@/composables/useToast";
import { useAppStore } from "@/stores/app";
import { apiPost, apiRequest } from "@/lib/api";

const mobileGroupWxid = ref("");

const DEFAULT_CALLBACK_MODE = "at_bot";
const GROUP_STORAGE_KEY = "tj-cloud-group-strategies";
const DEFAULT_AGENT_STORAGE_KEY = "tj-cloud-default-agent";
const MEMBER_LIMIT = 500;

const store = useAppStore();
const toast = useToast();
const filters = reactive({ agent: "", account: "", query: "", sort: "sync-desc" });
const selectedGroupWxid = ref("");
const defaultAgent = ref(readDefaultAgent());
const groupDraft = reactive({ callbackEnabled: false, pushEnabled: false, memberSync: true, notes: "" });
const groupBaseline = ref({});
const groupMembersDraft = reactive({});
const refreshing = ref(false);
const syncing = ref(false);
const pushing = ref(false);
const localGroupStrategies = ref(loadGroupStrategies());

function readDefaultAgent() {
  if (typeof window === "undefined") return "";
  return window.localStorage.getItem(DEFAULT_AGENT_STORAGE_KEY) || "";
}
function decodeUnicode(str) {
  if (!str || typeof str !== "string") return str;
  try {
    return str.replace(/\\u([0-9a-fA-F]{4})/g, (_, code) => String.fromCharCode(parseInt(code, 16))).replace(/\\u\{([0-9a-fA-F]+)\}/g, (_, code) => String.fromCodePoint(parseInt(code, 16)));
  } catch {
    return str;
  }
}
function getInitial(value) {
  const text = String(value || "").trim();
  return text ? text.charAt(0).toUpperCase() : "G";
}
function getChainSummary(group) {
  if (group.callbackEnabled && group.pushEnabled) return { label: "回传 / 推送开启", tone: "is-success" };
  if (group.callbackEnabled || group.pushEnabled) return { label: "部分链路开启", tone: "is-warning" };
  return { label: "链路未开启", tone: "is-neutral" };
}
function formatSyncTime(isoString) {
  if (!isoString) return "未同步";
  try {
    const date = new Date(isoString);
    const diffMins = Math.floor((Date.now() - date.getTime()) / 60000);
    if (diffMins < 1) return "刚刚";
    if (diffMins < 60) return `${diffMins} 分钟前`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours} 小时前`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays === 1) return "昨天";
    if (diffDays < 7) return `${diffDays} 天前`;
    return date.toLocaleDateString("zh-CN");
  } catch {
    return "未知";
  }
}
function loadGroupStrategies() {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(GROUP_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}
function saveGroupStrategies(strategies) {
  localGroupStrategies.value = strategies;
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(GROUP_STORAGE_KEY, JSON.stringify(strategies));
  } catch (error) {
    console.warn("Failed to save group strategies", error);
  }
}
function hasLegacyMode(value) {
  return typeof value === "string" && Boolean(value.trim());
}
function resolveToggleEnabled(primaryValue, primaryLegacy, fallbackValue, fallbackLegacy) {
  if (typeof primaryValue === "boolean") return primaryValue;
  if (hasLegacyMode(primaryLegacy)) return true;
  if (typeof fallbackValue === "boolean") return fallbackValue;
  if (hasLegacyMode(fallbackLegacy)) return true;
  return false;
}

const bridges = computed(() => store.bootstrap?.bridges || []);
const groupManagement = computed(() => store.bootstrap?.config?.groupManagement || { groupStrategies: {}, memberAliases: {}, memberProfiles: {} });
function getGroupStrategy(groupWxid) {
  const localStrategy = localGroupStrategies.value[groupWxid] || {};
  const configStrategy = groupManagement.value.groupStrategies?.[groupWxid] || {};
  return {
    ...localStrategy,
    ...configStrategy,
    callbackEnabled: resolveToggleEnabled(configStrategy.callbackEnabled, configStrategy.callbackMode, localStrategy.callbackEnabled, localStrategy.callbackMode),
    pushEnabled: resolveToggleEnabled(configStrategy.pushEnabled, configStrategy.pushMode, localStrategy.pushEnabled, localStrategy.pushMode),
    callbackMode: String(configStrategy.callbackMode || localStrategy.callbackMode || DEFAULT_CALLBACK_MODE).trim() || DEFAULT_CALLBACK_MODE,
    memberSync: configStrategy.memberSync ?? localStrategy.memberSync ?? true,
    notes: String(configStrategy.notes || localStrategy.notes || "").trim()
  };
}
function getGroupMemberAliases(groupWxid) {
  const localStrategy = localGroupStrategies.value[groupWxid] || {};
  return { ...(groupManagement.value.memberAliases?.[groupWxid] || {}), ...(localStrategy.memberAliases || {}) };
}
function buildEditableMembers(group, aliasOverrides = {}) {
  return (group.members || []).slice(0, MEMBER_LIMIT).map((member) => ({
    wxid: member.wxid,
    displayName: decodeUnicode(member.displayName || member.groupNick || member.wxid),
    profileNick: decodeUnicode(member.profileNick || ""),
    alias: aliasOverrides[member.wxid] || member.alias || "",
    avatarMinUrl: member.avatarMinUrl || ""
  }));
}
function buildAliasMap(members = []) {
  return members.reduce((acc, member) => {
    const alias = typeof member.alias === "string" ? member.alias.trim() : "";
    if (alias) acc[member.wxid] = alias;
    return acc;
  }, {});
}
function sameAliasMaps(left = {}, right = {}) {
  const keys = new Set([...Object.keys(left), ...Object.keys(right)]);
  for (const key of keys) if ((left[key] || "") !== (right[key] || "")) return false;
  return true;
}
function buildGroupDraftSnapshot(memberAliases = {}) {
  return { callbackEnabled: groupDraft.callbackEnabled, pushEnabled: groupDraft.pushEnabled, memberSync: groupDraft.memberSync, notes: groupDraft.notes, memberAliases };
}
function buildGroupManagementPayload(groupWxid, memberAliases) {
  const current = groupManagement.value || {};
  const nextStrategies = { ...(current.groupStrategies || {}) };
  const currentStrategy = nextStrategies[groupWxid] || {};
  nextStrategies[groupWxid] = { ...currentStrategy, enabled: groupDraft.callbackEnabled || groupDraft.pushEnabled || Object.keys(memberAliases).length > 0, pushEnabled: groupDraft.pushEnabled, callbackEnabled: groupDraft.callbackEnabled, callbackMode: String(currentStrategy.callbackMode || DEFAULT_CALLBACK_MODE).trim() || DEFAULT_CALLBACK_MODE, memberSync: groupDraft.memberSync, notes: groupDraft.notes };
  const nextAliases = { ...(current.memberAliases || {}) };
  if (Object.keys(memberAliases).length) nextAliases[groupWxid] = memberAliases;
  else delete nextAliases[groupWxid];
  return { ...current, groupStrategies: nextStrategies, memberAliases: nextAliases, memberProfiles: current.memberProfiles || {} };
}

const allGroups = computed(() =>
  bridges.value.flatMap((bridge) => {
    const agent = bridge.bridgeId || "unknown";
    const accountWxid = bridge.currentAccountWxid || "";
    return (bridge.groupDirectory?.groups || []).map((group) => {
      const strategy = getGroupStrategy(group.groupWxid);
      return {
        ...group,
        groupName: decodeUnicode(group.groupName),
        notes: decodeUnicode(group.notes || strategy.notes || ""),
        agent,
        accountWxid: group.accountWxid || accountWxid,
        status: group.updatedAt ? "同步正常" : "待同步",
        statusTone: group.updatedAt ? "success" : "warning",
        memberCount: group.memberCount || group.members?.length || 0,
        syncedAt: formatSyncTime(group.updatedAt),
        callbackEnabled: resolveToggleEnabled(group.callbackEnabled, group.callbackMode, strategy.callbackEnabled, strategy.callbackMode),
        pushEnabled: resolveToggleEnabled(group.pushEnabled, group.pushMode, strategy.pushEnabled, strategy.pushMode),
        memberSync: group.memberSync ?? strategy.memberSync ?? true
      };
    });
  })
);
const availableAgents = computed(() => Array.from(new Set(bridges.value.map((bridge) => bridge.bridgeId).filter(Boolean))).sort());
const availableAccounts = computed(() => {
  const accounts = new Set();
  bridges.value.forEach((bridge) => {
    if (bridge.currentAccountWxid) accounts.add(bridge.currentAccountWxid);
    if (Array.isArray(bridge.wechatAccounts)) bridge.wechatAccounts.forEach((account) => account.wxid && accounts.add(account.wxid));
  });
  allGroups.value.forEach((group) => group.accountWxid && accounts.add(group.accountWxid));
  return Array.from(accounts).sort();
});
const effectiveAgentFilter = computed(() => (filters.agent ? filters.agent : availableAgents.value.includes(defaultAgent.value) ? defaultAgent.value : ""));
const filteredGroups = computed(() => {
  let groups = allGroups.value;
  if (effectiveAgentFilter.value) groups = groups.filter((group) => group.agent === effectiveAgentFilter.value);
  if (filters.account) groups = groups.filter((group) => group.accountWxid === filters.account);
  if (filters.query) {
    const keyword = filters.query.trim().toLowerCase();
    groups = groups.filter((group) => [group.groupName, group.groupWxid, group.notes, group.agent, group.accountWxid].filter(Boolean).some((value) => String(value).toLowerCase().includes(keyword)));
  }
  const sortedGroups = [...groups];
  if (filters.sort === "members-desc") sortedGroups.sort((a, b) => b.memberCount - a.memberCount || a.groupName.localeCompare(b.groupName, "zh-CN"));
  else if (filters.sort === "name-asc") sortedGroups.sort((a, b) => a.groupName.localeCompare(b.groupName, "zh-CN"));
  else sortedGroups.sort((a, b) => (b.updatedAt ? Date.parse(b.updatedAt) : 0) - (a.updatedAt ? Date.parse(a.updatedAt) : 0) || a.groupName.localeCompare(b.groupName, "zh-CN"));
  return sortedGroups;
});
const syncedGroupCount = computed(() => filteredGroups.value.filter((group) => group.updatedAt).length);
const activeFilterCount = computed(() => [effectiveAgentFilter.value, filters.account, filters.query].filter(Boolean).length);
const mobileActiveAgentCount = computed(() => new Set(filteredGroups.value.map((g) => g.agent).filter(Boolean)).size);
const mobileSyncPercent = computed(() => filteredGroups.value.length ? Math.round((syncedGroupCount.value / filteredGroups.value.length) * 100) : 0);
const selectedGroup = computed(() => allGroups.value.find((group) => group.groupWxid === selectedGroupWxid.value) || null);
const editableMembers = computed(() => {
  if (!selectedGroup.value?.members) return [];
  const groupWxid = selectedGroup.value.groupWxid;
  if (!groupMembersDraft[groupWxid]) groupMembersDraft[groupWxid] = buildEditableMembers(selectedGroup.value);
  return groupMembersDraft[groupWxid];
});
const unmappedMemberCount = computed(() => editableMembers.value.filter((member) => !String(member.alias || "").trim()).length);
const selectedAliasCount = computed(() => Object.keys(buildAliasMap(editableMembers.value)).length);
const aliasCoveragePercent = computed(() => (editableMembers.value.length ? Math.round((selectedAliasCount.value / editableMembers.value.length) * 100) : 0));
const groupDirty = computed(() => {
  if (!selectedGroup.value) return false;
  const baseline = groupBaseline.value[selectedGroup.value.groupWxid] || {};
  const aliases = buildAliasMap(groupMembersDraft[selectedGroup.value.groupWxid] || []);
  return groupDraft.callbackEnabled !== (baseline.callbackEnabled ?? false) || groupDraft.pushEnabled !== (baseline.pushEnabled ?? false) || groupDraft.memberSync !== (baseline.memberSync ?? true) || groupDraft.notes !== (baseline.notes || "") || !sameAliasMaps(aliases, baseline.memberAliases || {});
});
const dirtySections = computed(() => {
  if (!selectedGroup.value) return [];
  const baseline = groupBaseline.value[selectedGroup.value.groupWxid] || {};
  const aliases = buildAliasMap(groupMembersDraft[selectedGroup.value.groupWxid] || []);
  const sections = [];
  if (groupDraft.callbackEnabled !== (baseline.callbackEnabled ?? false) || groupDraft.pushEnabled !== (baseline.pushEnabled ?? false)) sections.push("转发策略");
  if (groupDraft.memberSync !== (baseline.memberSync ?? true)) sections.push("成员同步");
  if (groupDraft.notes !== (baseline.notes || "")) sections.push("备注");
  if (!sameAliasMaps(aliases, baseline.memberAliases || {})) sections.push("成员映射");
  return sections;
});
const desktopSummaryCards = computed(() => {
  if (!selectedGroup.value) return [];
  return [
    { label: "群成员数", value: String(selectedGroup.value.memberCount), note: "当前群目录中的成员总数" },
    { label: "回传状态", value: groupDraft.callbackEnabled ? "已开启" : "已关闭", note: groupDraft.callbackEnabled ? "群消息按策略回传" : "不会回传群消息" },
    { label: "推送状态", value: groupDraft.pushEnabled ? "已开启" : "已关闭", note: groupDraft.pushEnabled ? "系统消息可推送该群" : "不会向该群推送" }
  ];
});

function populateGroupDraft(group) {
  const strategy = getGroupStrategy(group.groupWxid);
  const memberAliases = { ...buildAliasMap(buildEditableMembers(group)), ...getGroupMemberAliases(group.groupWxid) };
  groupDraft.callbackEnabled = group.callbackEnabled ?? strategy.callbackEnabled ?? false;
  groupDraft.pushEnabled = group.pushEnabled ?? strategy.pushEnabled ?? false;
  groupDraft.memberSync = group.memberSync ?? strategy.memberSync ?? true;
  groupDraft.notes = group.notes || strategy.notes || "";
  groupMembersDraft[group.groupWxid] = buildEditableMembers(group, memberAliases);
  groupBaseline.value = { ...groupBaseline.value, [group.groupWxid]: { callbackEnabled: groupDraft.callbackEnabled, pushEnabled: groupDraft.pushEnabled, memberSync: groupDraft.memberSync, notes: groupDraft.notes, memberAliases: buildAliasMap(groupMembersDraft[group.groupWxid]) } };
}
function selectGroup(group) {
  selectedGroupWxid.value = group.groupWxid;
  populateGroupDraft(group);
}
function mobileToggleGroup(group) {
  if (mobileGroupWxid.value === group.groupWxid) {
    mobileGroupWxid.value = "";
    return;
  }
  mobileGroupWxid.value = group.groupWxid;
  selectGroup(group);
}

function bulkFillAliasesFromNicknames() {
  if (!selectedGroup.value) return;
  const groupWxid = selectedGroup.value.groupWxid;
  const members = groupMembersDraft[groupWxid] || [];
  let changed = 0;
  members.forEach((member) => {
    const current = String(member.alias || "").trim();
    if (current) return;
    const candidate = String(member.displayName || member.profileNick || "").trim();
    if (!candidate) return;
    member.alias = candidate;
    changed += 1;
  });
  toast.success(changed ? `已补全 ${changed} 位成员别名（尚未保存）` : "当前没有可补全的成员别名");
}

function bulkClearAliases() {
  if (!selectedGroup.value) return;
  const groupWxid = selectedGroup.value.groupWxid;
  const members = groupMembersDraft[groupWxid] || [];
  members.forEach((member) => {
    member.alias = "";
  });
  toast.info("已清空当前群的所有成员别名（尚未保存）");
}
function syncLocalGroupDraft(groupWxid, memberAliases) {
  const strategies = { ...localGroupStrategies.value };
  strategies[groupWxid] = { ...strategies[groupWxid], callbackEnabled: groupDraft.callbackEnabled, pushEnabled: groupDraft.pushEnabled, callbackMode: groupDraft.callbackEnabled ? DEFAULT_CALLBACK_MODE : "", pushMode: groupDraft.pushEnabled ? "enabled" : "", memberSync: groupDraft.memberSync, notes: groupDraft.notes, memberAliases, savedAt: new Date().toISOString() };
  saveGroupStrategies(strategies);
}
async function persistSelectedGroup(successMessage = "群组配置已保存") {
  if (!selectedGroup.value) return false;
  const groupWxid = selectedGroup.value.groupWxid;
  const memberAliases = buildAliasMap(groupMembersDraft[groupWxid] || []);
  const nextBaseline = buildGroupDraftSnapshot(memberAliases);
  try {
    const result = await apiRequest("/api/config/groups", { method: "PUT", body: JSON.stringify({ groupManagement: buildGroupManagementPayload(groupWxid, memberAliases) }) });
    if (store.bootstrap) store.bootstrap = { ...store.bootstrap, config: result.config || store.bootstrap.config };
    syncLocalGroupDraft(groupWxid, memberAliases);
    groupBaseline.value[groupWxid] = nextBaseline;
    toast.success(successMessage);
    return true;
  } catch (error) {
    toast.error(`保存失败: ${error.message}`);
    return false;
  }
}
function resetGroupDraft() {
  if (!selectedGroup.value) return;
  const groupWxid = selectedGroup.value.groupWxid;
  const baseline = groupBaseline.value[groupWxid] || {};
  groupDraft.callbackEnabled = baseline.callbackEnabled ?? false;
  groupDraft.pushEnabled = baseline.pushEnabled ?? false;
  groupDraft.memberSync = baseline.memberSync ?? true;
  groupDraft.notes = baseline.notes || "";
  groupMembersDraft[groupWxid] = buildEditableMembers(selectedGroup.value, baseline.memberAliases || {});
  toast.info("已恢复当前群组的上次保存内容");
}
async function handleSaveGroup() { await persistSelectedGroup(); }
async function handleRefreshGroups() {
  refreshing.value = true;
  toast.info("正在刷新群目录...");
  try {
    const agents = [...new Set(allGroups.value.map((g) => g.agent).filter(Boolean))];
    for (const bridgeId of agents) {
      try {
        await apiPost("/api/bridges/command", {
          bridgeId,
          command: "wechat.refresh_group_list",
          data: { force: true }
        });
      } catch (_) { /* best-effort per bridge */ }
    }
    if (agents.length) {
      toast.info("等待本地 Agent 返回最新群列表...");
      await new Promise((r) => setTimeout(r, 4000));
    }
    const currentSelected = selectedGroupWxid.value;
    const currentAliases = buildAliasMap(groupMembersDraft[currentSelected] || []);
    await store.hydrateBootstrap();
    if (currentSelected) {
      const latestGroup = allGroups.value.find((group) => group.groupWxid === currentSelected);
      if (latestGroup) {
        groupMembersDraft[currentSelected] = buildEditableMembers(latestGroup, currentAliases);
        populateGroupDraft(latestGroup);
      }
    }
    toast.success("群目录已刷新");
  } catch (error) {
    toast.error(`刷新失败: ${error.message}`);
  } finally {
    refreshing.value = false;
  }
}
async function handleSyncMembers(targetGroup = selectedGroup.value) {
  if (!targetGroup) {
    toast.error("未选中任何群组");
    return;
  }
  if (!targetGroup.agent) {
    toast.error("该群组未关联 Agent，无法同步");
    return;
  }
  const groupWxid = targetGroup.groupWxid;
  const draftAliases = buildAliasMap(groupMembersDraft[groupWxid] || []);
  syncing.value = true;
  toast.info(`正在同步「${targetGroup.groupName}」成员...`);
  try {
    await apiPost("/api/bridges/command", {
      bridgeId: targetGroup.agent,
      command: "wechat.refresh_group_members",
      data: { groupWxid, force: true, accountWxid: targetGroup.accountWxid }
    });
    await new Promise((r) => setTimeout(r, 2000));
    await store.hydrateBootstrap();
    const latestGroup = allGroups.value.find((group) => group.groupWxid === groupWxid);
    if (latestGroup) {
      groupMembersDraft[groupWxid] = buildEditableMembers(latestGroup, draftAliases);
      if (selectedGroupWxid.value === groupWxid) populateGroupDraft(latestGroup);
    }
    toast.success("成员同步指令已下发，数据已刷新");
  } catch (error) {
    toast.error(`同步失败: ${error.message}`);
  } finally {
    syncing.value = false;
  }
}
async function handleTestPush(targetGroup = selectedGroup.value) {
  if (!targetGroup) {
    toast.error("未选中任何群组");
    return;
  }
  if (!targetGroup.agent) {
    toast.error("该群组未关联 Agent，无法发送");
    return;
  }
  if (pushing.value) return;
  pushing.value = true;
  toast.info(`正在向「${targetGroup.groupName}」发送测试消息...`);
  try {
    const result = await apiPost("/api/bridges/command", {
      bridgeId: targetGroup.agent,
      command: "wechat.send_text",
      data: {
        wxid: targetGroup.groupWxid,
        msg: "【天迹 AI】这是一条测试消息，用于验证群推送能力是否正常。",
        accountWxid: targetGroup.accountWxid
      }
    });
    if (result.ok) {
      toast.success("测试消息指令已下发");
      return;
    }
    toast.error(`发送失败: ${result.error || "未知错误"}`);
  } catch (error) {
    toast.error(`发送失败: ${error.message}`);
  } finally {
    pushing.value = false;
  }
}

watch(availableAgents, (agents) => {
  if (defaultAgent.value && !agents.includes(defaultAgent.value)) defaultAgent.value = "";
}, { immediate: true });
watch(defaultAgent, (value) => {
  if (typeof window === "undefined") return;
  if (!value) window.localStorage.removeItem(DEFAULT_AGENT_STORAGE_KEY);
  else window.localStorage.setItem(DEFAULT_AGENT_STORAGE_KEY, value);
});
watch(filteredGroups, (groups) => {
  if (!groups.length) {
    selectedGroupWxid.value = "";
    return;
  }
  const hasSelection = groups.some((group) => group.groupWxid === selectedGroupWxid.value);
  if (!hasSelection) selectGroup(groups[0]);
}, { immediate: true });
</script>

<style scoped>
/* ═══════════════════════════════════════════
   Desktop Groups Management — gpd-* namespace
   ═══════════════════════════════════════════ */

.gpd-root{
  flex-direction:column;gap:10px;
  max-width:1440px;width:100%;margin:0 auto;
  padding:12px 16px 80px;
}

/* ── Top Stats & Filter Bar ── */
.gpd-topbar{
  display:flex;align-items:center;gap:12px;
  border:1px solid #e2e8f0;border-radius:8px;background:#fff;
  padding:10px 16px;box-shadow:0 1px 3px rgba(15,23,42,.04);
}
.gpd-topbar-left{display:flex;align-items:center;gap:10px;flex-shrink:0}
.gpd-topbar-icon{width:32px;height:32px;flex-shrink:0;border-radius:6px;background:#2563eb;display:grid;place-items:center}
.gpd-topbar-icon svg{width:16px;height:16px}
.gpd-topbar-title{font-size:14px;font-weight:700;color:#1e293b;white-space:nowrap}
.gpd-topbar-badge{font-size:12px;font-weight:700;color:#2563eb;background:#eff6ff;border-radius:5px;padding:3px 10px;white-space:nowrap}
.gpd-topbar-stats{flex:1;display:flex;align-items:center;justify-content:center;gap:6px;min-width:0}
.gpd-topbar-stat{font-size:12.5px;font-weight:500;color:#64748b;white-space:nowrap}
.gpd-topbar-stat b{font-weight:700;color:#334155}
.gpd-topbar-stat--green{color:#059669!important}
.gpd-topbar-stat--amber{color:#d97706!important}
.gpd-topbar-stat-sep{color:#cbd5e1;font-size:12px}
.gpd-topbar-right{display:flex;align-items:center;gap:8px;flex-shrink:0}
.gpd-topbar-search{position:relative;width:180px}
.gpd-topbar-search-icon{position:absolute;left:8px;top:50%;transform:translateY(-50%);width:14px;height:14px;color:#94a3b8;pointer-events:none}
.gpd-topbar-search-input{width:100%;height:32px;border:1px solid #e2e8f0;border-radius:6px;background:#f8fafc;padding:0 8px 0 28px;font-size:12.5px;color:#0f172a;outline:none;transition:border-color .15s,box-shadow .15s}
.gpd-topbar-search-input:focus{border-color:#3b82f6;background:#fff;box-shadow:0 0 0 3px rgba(59,130,246,.08)}
.gpd-topbar-sort{height:32px;border:1px solid #e2e8f0;border-radius:6px;background:#f8fafc;padding:0 8px;font-size:12px;font-weight:600;color:#475569;outline:none;min-width:90px;cursor:pointer}
.gpd-topbar-filter-badge{display:inline-flex;width:20px;height:20px;align-items:center;justify-content:center;border-radius:999px;background:#2563eb;color:#fff;font-size:10px;font-weight:700;flex-shrink:0}

.gpd-refresh-icon{width:15px;height:15px}
.gpd-btn-icon{width:14px;height:14px;flex-shrink:0}
@keyframes gpd-spin{to{transform:rotate(360deg)}}
.gpd-spin{animation:gpd-spin .8s linear infinite}

/* ── Shared Button ── */
.gpd-bar-btn{
  display:inline-flex;align-items:center;justify-content:center;gap:5px;
  height:32px;border-radius:6px;border:1px solid #d7dee8;background:#fff;
  padding:0 12px;font-size:12px;font-weight:600;color:#334155;
  white-space:nowrap;cursor:pointer;transition:all .15s;
}
.gpd-bar-btn:hover:not(:disabled){border-color:#c2d0de;background:#f8fbff}
.gpd-bar-btn:disabled{cursor:not-allowed;opacity:.4}
.gpd-bar-btn--blue{border-color:#bfdbfe;background:#eff6ff;color:#1d4ed8}
.gpd-bar-btn--blue:hover:not(:disabled){border-color:#93c5fd;background:#dbeafe}
.gpd-bar-btn--green{border-color:#a7f3d0;background:#ecfdf5;color:#047857}
.gpd-bar-btn--green:hover:not(:disabled){border-color:#6ee7b7;background:#d1fae5}
.gpd-bar-btn--primary{border-color:#2563eb;background:#2563eb;color:#fff;box-shadow:0 2px 8px rgba(37,99,235,.18)}
.gpd-bar-btn--primary:hover:not(:disabled){background:#1d4ed8;border-color:#1d4ed8}

/* ── Shared Input ── */
.gpd-input{
  height:34px;width:100%;border-radius:6px;border:1px solid #d9e2ec;
  background:#fff;padding:0 10px;font-size:13px;color:#0f172a;
  outline:none;transition:border-color .15s,box-shadow .15s;
}
.gpd-input:focus{border-color:#3b82f6;box-shadow:0 0 0 3px rgba(59,130,246,.1)}
.gpd-alias-input{width:10rem;flex-shrink:0}
.gpd-field{display:grid;gap:4px;min-width:0}
.gpd-field-label{font-size:11px;font-weight:600;color:#64748b}
.gpd-field-row{display:grid;grid-template-columns:1fr 1fr;gap:8px}

/* ── Toggle ── */
.gpd-toggle{display:inline-flex;align-items:center;gap:6px;cursor:pointer;user-select:none}
.gpd-toggle-label{font-size:12px;font-weight:600;color:#475569}
.gpd-toggle-track{position:relative;width:36px;height:20px;border-radius:10px;background:#cbd5e1;transition:background .2s;flex-shrink:0}
.gpd-toggle-track.is-on{background:#2563eb}
.gpd-toggle-thumb{position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.15);transition:transform .2s}
.gpd-toggle-track.is-on .gpd-toggle-thumb{transform:translateX(16px)}

/* ── Two-Column Layout ── */
.gpd-layout{
  display:grid;grid-template-columns:300px minmax(0,1fr);
  gap:10px;min-height:calc(100vh - 200px);
}

/* ── Sidebar ── */
.gpd-sidebar{
  display:flex;flex-direction:column;gap:10px;
  border:1px solid #e2e8f0;border-radius:8px;background:#fff;
  padding:14px;box-shadow:0 1px 3px rgba(15,23,42,.04);overflow:hidden;
}
.gpd-sidebar-filters{display:flex;flex-direction:column;gap:8px;border:1px solid #f1f5f9;border-radius:6px;background:#f8fafc;padding:10px}
.gpd-sidebar-summary{font-size:11px;font-weight:500;color:#94a3b8;display:flex;align-items:center;justify-content:space-between;gap:6px}
.gpd-sidebar-filter-tag{font-size:10px;font-weight:700;color:#2563eb;background:#eff6ff;border-radius:4px;padding:1px 6px}

.gpd-sidebar-list{
  display:flex;flex-direction:column;gap:4px;
  flex:1;overflow-y:auto;overflow-x:hidden;
  margin:0 -4px;padding:0 4px;
}

/* ── Sidebar Item ── */
.gpd-item{
  display:flex;flex-direction:column;gap:6px;width:100%;
  border:1px solid #e2e8f0;border-left:3px solid transparent;
  border-radius:8px;background:#fff;padding:10px 12px;
  text-align:left;cursor:pointer;transition:border-color .15s,background .15s,box-shadow .15s;
}
.gpd-item:hover{border-color:#cbd5e1;background:#fafbfc}
.gpd-item.is-active{border-left-color:#2563eb;background:#f0f6ff;box-shadow:0 2px 8px rgba(37,99,235,.08)}
.gpd-item-top{display:flex;align-items:center;gap:8px}
.gpd-item-avatar{
  width:32px;height:32px;flex-shrink:0;border-radius:8px;
  background:#dbeafe;display:grid;place-items:center;
  font-size:12px;font-weight:700;color:#2563eb;
}
.gpd-item-copy{flex:1;min-width:0}
.gpd-item-name{font-size:13px;font-weight:600;color:#1e293b;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gpd-item-sub{font-size:11px;color:#94a3b8;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin-top:1px}
.gpd-item-tags{display:flex;flex-wrap:wrap;gap:4px}
.gpd-item-tag{font-size:10px;font-weight:600;color:#64748b;background:#f1f5f9;border-radius:4px;padding:2px 6px;white-space:nowrap}
.gpd-item-tag--green{color:#047857;background:#ecfdf5}
.gpd-item-tag--amber{color:#b45309;background:#fffbeb}

/* ── Main Detail Panel ── */
.gpd-main{
  display:flex;flex-direction:column;gap:12px;
  border:1px solid #e2e8f0;border-radius:8px;background:#fff;
  padding:20px;box-shadow:0 1px 3px rgba(15,23,42,.04);
}

.gpd-main-head{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
.gpd-main-head-left{display:flex;align-items:center;gap:10px;min-width:0;flex-wrap:wrap}
.gpd-main-title{font-size:18px;font-weight:700;color:#0f172a;margin:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:360px}
.gpd-main-head-actions{display:flex;align-items:center;gap:10px;flex-shrink:0;flex-wrap:wrap}
.gpd-main-sub{font-size:12px;color:#94a3b8;margin-top:-6px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}

/* ── Metrics Strip ── */
.gpd-metrics{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
.gpd-metric{border:1px solid #e2e8f0;border-radius:6px;background:#f8fafc;padding:12px 14px;min-width:0}
.gpd-metric-label{font-size:11px;font-weight:700;color:#94a3b8;text-transform:uppercase;letter-spacing:.06em}
.gpd-metric-value{margin-top:4px;font-size:14px;font-weight:600;color:#0f172a;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gpd-metric-value--green{color:#059669}
.gpd-metric-value--muted{color:#94a3b8}

/* ── Members Panel ── */
.gpd-members-panel{
  display:flex;flex-direction:column;gap:12px;
  border:1px solid #e2e8f0;border-radius:8px;background:#f8fafc;padding:16px;
}
.gpd-members-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap}
.gpd-members-head-left{min-width:0}
.gpd-members-title{font-size:15px;font-weight:700;color:#0f172a;margin:0}
.gpd-members-desc{font-size:12px;color:#64748b;margin-top:2px}
.gpd-members-head-actions{display:flex;gap:6px;flex-shrink:0;flex-wrap:wrap}

.gpd-members-stats{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
.gpd-members-stat{border:1px solid #e2e8f0;border-radius:6px;background:#fff;padding:10px 12px}
.gpd-members-stat-label{font-size:11px;font-weight:600;color:#94a3b8}
.gpd-members-stat-value{margin-top:3px;font-size:15px;font-weight:700;color:#0f172a}

.gpd-members-list{
  display:flex;flex-direction:column;gap:4px;
  max-height:calc(12 * 46px);overflow-y:auto;
}
.gpd-member-row{
  display:flex;align-items:center;gap:10px;
  border:1px solid #e2e8f0;border-radius:6px;background:#fff;
  padding:8px 12px;transition:background .1s;
}
.gpd-member-row--unmapped{border-color:#fde68a;background:#fffdf5}
.gpd-member-avatar{
  width:30px;height:30px;flex-shrink:0;border-radius:50%;
  background:#f1f5f9;display:grid;place-items:center;overflow:hidden;
}
.gpd-member-img{width:100%;height:100%;object-fit:cover}
.gpd-member-initial{font-size:10px;font-weight:600;color:#64748b}
.gpd-member-info{flex:1;min-width:0}
.gpd-member-name{font-size:13px;font-weight:500;color:#1e293b;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gpd-member-nick{font-size:11px;color:#94a3b8;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gpd-members-empty{
  border:1px dashed #cbd5e1;border-radius:6px;background:#fff;
  padding:20px;text-align:center;font-size:13px;color:#94a3b8;
}

/* ── Empty States ── */
.gpd-empty-sidebar,.gpd-empty-main{
  display:flex;flex-direction:column;align-items:center;justify-content:center;
  gap:6px;flex:1;min-height:200px;text-align:center;padding:20px;
}
.gpd-empty-icon{width:48px;height:48px;color:#cbd5e1;margin-bottom:8px}
.gpd-empty-title{font-size:15px;font-weight:700;color:#334155;margin:0}
.gpd-empty-text{font-size:13px;color:#94a3b8;margin:0}

/* ── Save Bar ── */
.gpd-savebar-reset{
  display:inline-flex;align-items:center;justify-content:center;
  height:34px;padding:0 18px;border-radius:6px;border:1px solid #cbd5e1;
  background:#fff;font-size:13px;font-weight:600;color:#334155;
  white-space:nowrap;cursor:pointer;transition:all .15s;
}
.gpd-savebar-reset:hover{border-color:#94a3b8;background:#f8fafc}
.gpd-savebar-save{
  display:inline-flex;align-items:center;justify-content:center;
  height:34px;padding:0 18px;border-radius:6px;border:none;
  background:#2563eb;font-size:13px;font-weight:700;color:#fff;
  white-space:nowrap;cursor:pointer;box-shadow:0 2px 10px rgba(37,99,235,.22);transition:all .15s;
}
.gpd-savebar-save:hover{background:#1d4ed8}

/* ── Responsive ── */
@media(max-width:1279px){
  .gpd-metrics{grid-template-columns:repeat(2,1fr)}
  .gpd-members-stats{grid-template-columns:repeat(2,1fr)}
}
@media(max-width:1023px){
  .gpd-layout{grid-template-columns:260px minmax(0,1fr)}
  .gpd-topbar{flex-wrap:wrap}
  .gpd-topbar-stats{order:10;flex-basis:100%;justify-content:flex-start}
}

/* ═══ Mobile Groups Page ═══ */
.gp-m-page{display:flex;flex-direction:column;gap:8px;padding:1px;max-width:100%;overflow-x:hidden;box-sizing:border-box}

/* Info bar */
.gp-m-infobar{background:#fff;border:1px solid #e8ecf1;border-radius:8px;padding:12px 14px;overflow:hidden}
.gp-m-infobar-title{font-size:13px;font-weight:700;color:#1e293b;margin:0 0 8px}
.gp-m-infobar-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:0;border:1px solid #f1f5f9;border-radius:6px;overflow:hidden}
.gp-m-infobar-cell{display:flex;flex-direction:column;align-items:center;gap:2px;padding:8px 4px;position:relative}
.gp-m-infobar-cell+.gp-m-infobar-cell{border-left:1px solid #f1f5f9}
.gp-m-infobar-label{font-size:10px;font-weight:600;color:#94a3b8;white-space:nowrap}
.gp-m-infobar-value{font-size:18px;font-weight:800;color:#334155}
.gp-m-infobar-value--blue{color:#2563eb}
.gp-m-infobar-value--green{color:#059669}
.gp-m-infobar-value--amber{color:#d97706}
.gp-m-infobar-bar{height:3px;background:#e8ecf1;border-radius:2px;margin-top:10px;overflow:hidden}
.gp-m-infobar-bar-fill{height:100%;background:#2563eb;border-radius:2px;transition:width .3s}
.gp-m-infobar-footer{display:flex;justify-content:space-between;align-items:center;margin-top:6px;font-size:11px;font-weight:600;color:#94a3b8}
.gp-m-infobar-filter{color:#2563eb}

/* Search */
.gp-m-search{display:flex;align-items:center;gap:6px;background:#fff;border:1px solid #e8ecf1;border-radius:8px;padding:8px 10px}
.gp-m-search-input-wrap{position:relative;flex:1;min-width:0}
.gp-m-search-icon{position:absolute;left:8px;top:50%;transform:translateY(-50%);width:15px;height:15px;color:#94a3b8;pointer-events:none}
.gp-m-search-input{width:100%;height:34px;border:1px solid #e2e8f0;border-radius:6px;background:#f8fafc;padding:0 8px 0 30px;font-size:13px;color:#0f172a;outline:none}
.gp-m-search-input:focus{border-color:#3b82f6;background:#fff;box-shadow:0 0 0 2px rgba(59,130,246,.1)}
.gp-m-sort{height:34px;border:1px solid #e2e8f0;border-radius:6px;background:#f8fafc;padding:0 6px;font-size:12px;font-weight:600;color:#475569;outline:none;min-width:82px;flex-shrink:0}
.gp-m-refresh-btn{width:34px;height:34px;flex-shrink:0;display:flex;align-items:center;justify-content:center;border:1px solid #e2e8f0;border-radius:6px;background:#f8fafc;color:#475569;cursor:pointer;padding:0}
.gp-m-refresh-btn:disabled{opacity:.5;cursor:not-allowed}
.gp-m-refresh-btn:active{background:#e2e8f0}
.gp-m-refresh-svg{width:15px;height:15px}

/* Group list */
.gp-m-list{display:flex;flex-direction:column;gap:8px}

/* Expanded detail */
.gp-m-detail{display:flex;flex-direction:column;gap:12px}
.gp-m-toggle-row{display:flex;flex-wrap:wrap;gap:12px 16px}
.gp-m-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}
.gp-m-stat{display:flex;flex-direction:column;align-items:center;gap:2px;background:#f8fafc;border:1px solid #f1f5f9;border-radius:6px;padding:8px 4px}
.gp-m-stat-label{font-size:10px;font-weight:600;color:#94a3b8}
.gp-m-stat-value{font-size:16px;font-weight:800;color:#1e293b}
.gp-m-actions{display:flex;gap:8px}
.gp-m-act-btn{flex:1;display:inline-flex;align-items:center;justify-content:center;gap:5px;height:36px;border:1px solid #e2e8f0;border-radius:6px;background:#fff;font-size:12px;font-weight:600;color:#475569;cursor:pointer;padding:0 10px;white-space:nowrap}
.gp-m-act-btn:active{background:#f1f5f9}
.gp-m-act-btn:disabled{opacity:.5;cursor:not-allowed}
.gp-m-act-btn svg{width:14px;height:14px;flex-shrink:0}

/* Members */
.gp-m-members{max-height:280px;overflow-y:auto;display:flex;flex-direction:column;gap:6px}
.gp-m-member{display:flex;align-items:center;gap:8px;border:1px solid #f1f5f9;border-radius:6px;background:#f8fafc;padding:6px 8px}
.gp-m-member-avatar{width:28px;height:28px;flex-shrink:0;border-radius:50%;background:#e2e8f0;display:flex;align-items:center;justify-content:center;overflow:hidden}
.gp-m-member-img{width:100%;height:100%;object-fit:cover}
.gp-m-member-initial{font-size:10px;font-weight:600;color:#64748b}
.gp-m-member-name{flex:1;min-width:0;font-size:13px;font-weight:500;color:#1e293b;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gp-m-member-alias{width:90px;height:30px;flex-shrink:0;border:1px solid #e2e8f0;border-radius:5px;background:#fff;padding:0 8px;font-size:12px;color:#0f172a;outline:none}
.gp-m-member-alias:focus{border-color:#3b82f6;box-shadow:0 0 0 2px rgba(59,130,246,.1)}

/* Save row */
.gp-m-save-row{display:flex;gap:8px;padding-top:4px}
.gp-m-btn-outline{flex:1;height:38px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;font-size:13px;font-weight:600;color:#334155;cursor:pointer}
.gp-m-btn-outline:active{background:#f1f5f9}
.gp-m-btn-primary{flex:1;height:38px;border:none;border-radius:6px;background:#2563eb;font-size:13px;font-weight:700;color:#fff;cursor:pointer;box-shadow:0 2px 8px rgba(37,99,235,.2)}
.gp-m-btn-primary:active{background:#1d4ed8}

/* Empty members */
.gp-m-empty-members{text-align:center;font-size:12px;color:#94a3b8;padding:16px 0}

/* Empty state */
.gp-m-empty{text-align:center;padding:40px 20px}
.gp-m-empty-icon{font-size:40px;margin-bottom:12px}
.gp-m-empty-title{font-size:15px;font-weight:700;color:#1e293b}
.gp-m-empty-text{font-size:12px;color:#94a3b8;margin-top:4px}
</style>
