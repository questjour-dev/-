<template>
  <section v-if="showAuthScreen" class="tj-auth">
    <div class="tj-auth-shell">
      <div class="tj-auth-brand">
        <div class="tj-auth-brand-top">
          <div class="tj-auth-logo-wrap">
            <img class="tj-auth-logo" :src="brandAuthLogo" alt="Tianji Cloud" />
          </div>
          <div>
            <div class="tj-eyebrow tj-eyebrow--light">Tianji Cloud</div>
            <h1 class="tj-auth-title">云端控制面板</h1>
          </div>
        </div>

        <p class="tj-auth-copy">
          使用管理员账号登录云端控制面板，进入信息模块、Agent 管理、群组管理与系统配置工作区。
        </p>

        <div class="tj-auth-statuses">
          <StatusPill :label="store.booting ? '检查会话中' : '需要登录'" :tone="store.booting ? 'info' : 'warning'" />
          <StatusPill label="安全登录" tone="neutral" />
        </div>

        <div class="tj-auth-highlights">
          <div class="tj-auth-highlight">
            <div class="tj-auth-highlight-title">统一工作区</div>
            <div class="tj-auth-highlight-text">登录后可直接进入总览、信息模块、Agent、群组和系统配置。</div>
          </div>
          <div class="tj-auth-highlight">
            <div class="tj-auth-highlight-title">账户操作</div>
            <div class="tj-auth-highlight-text">登录后可在顶部头像菜单中刷新工作区、复制平台 ID 和退出账号。</div>
          </div>
          <div class="tj-auth-highlight">
            <div class="tj-auth-highlight-title">当前服务</div>
            <div class="tj-auth-highlight-text">控制台服务保持在线，登录后会自动同步当前平台状态与摘要信息。</div>
          </div>
        </div>

        <div class="tj-auth-footer-note">
          当前访问地址：{{ currentOrigin }}
        </div>
      </div>

      <div class="tj-auth-form-panel">
        <div class="tj-eyebrow">账号登录</div>
        <h2 class="tj-auth-form-title">登录云端控制面板</h2>
        <p class="tj-auth-form-copy">
          使用云端控制面板管理员账号登录。登录成功后会直接进入当前工作区。
        </p>

        <form class="tj-form-stack" @submit.prevent="handleLogin">
          <div class="tj-auth-demo tj-auth-demo--inline">
            <div class="tj-auth-demo-copy">
              <div class="tj-auth-demo-label">演示账号</div>
              <div class="tj-auth-demo-value">admin@demo.com / admin</div>
            </div>
            <div class="tj-auth-demo-actions">
              <button class="tj-button tj-button--secondary tj-button--sm tj-auth-demo-button" type="button" @click="handleFillDemoCredentials">
                填充演示账号
              </button>
            </div>
          </div>

          <label class="tv-field">
            <span class="tv-field-label">邮箱</span>
            <input v-model="loginForm.email" class="tj-input" type="email" autocomplete="username" />
          </label>

          <label class="tv-field">
            <span class="tv-field-label">密码</span>
            <input
              v-model="loginForm.password"
              class="tj-input"
              type="password"
              autocomplete="current-password"
            />
          </label>

          <button class="tj-button tj-button--primary tj-button--block tj-button--lg" type="submit" :disabled="loginBusy || store.booting">
            {{ store.booting ? "检查会话中..." : loginBusy ? "登录中..." : "进入控制面板" }}
          </button>
        </form>
      </div>
    </div>
  </section>

  <div v-else :class="['tj-app', { 'tv-shell-collapsed': sidebarCollapsed }]">
    <Transition name="fade">
      <button
        v-if="drawerOpen"
        class="tv-shell-backdrop tv-mobile-only"
        type="button"
        aria-label="关闭侧边栏"
        @click="drawerOpen = false"
      />
    </Transition>

    <aside class="tj-aside tv-desktop-only">
      <div class="tj-aside-inner">
        <div class="tj-aside-brand">
          <div class="tj-aside-brandmark">
            <img class="tj-aside-logo" :src="brandSidebarLogo" alt="Tianji Cloud" />
          </div>
          <div class="tv-shell-brand-copy">
            <div class="tj-aside-brand-title">Tianji Cloud</div>
            <div class="tj-aside-brand-subtitle">Cloud Console</div>
          </div>
        </div>

        <div class="tj-aside-section">Navigation</div>
        <nav class="tj-nav">
          <RouterLink
            v-for="item in primaryNav"
            :key="item.name"
            :to="item.path"
            :class="['tj-nav-link', { 'is-active': route.name === item.name }]"
          >
            <span class="tj-nav-link-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <path :d="item.icon" />
              </svg>
            </span>
            <div class="tv-nav-copy">
              <span>{{ item.title }}</span>
              <div class="tv-nav-description">{{ item.description }}</div>
            </div>
          </RouterLink>
        </nav>

        <div class="tj-aside-section">Business</div>
        <nav class="tj-nav tj-nav--biz">
          <template v-for="biz in businessNav" :key="biz.name">
            <RouterLink
              v-if="biz.path"
              :to="biz.path"
              :class="['tj-nav-link', 'tj-nav-link--biz', { 'is-active': route.name === biz.name }]"
            >
              <span class="tj-nav-link-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24"><path :d="biz.icon" /></svg>
              </span>
              <div class="tv-nav-copy">
                <span>{{ biz.title }}</span>
                <div class="tv-nav-description">{{ biz.description }}</div>
              </div>
            </RouterLink>
            <div
              v-else
              class="tj-nav-link tj-nav-link--biz"
            >
              <span class="tj-nav-link-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24"><path :d="biz.icon" /></svg>
              </span>
              <div class="tv-nav-copy">
                <span>{{ biz.title }}</span>
                <div class="tv-nav-description">{{ biz.description }}</div>
              </div>
            </div>
          </template>
        </nav>

        <div class="tj-aside-footer">
          <RouterLink
            v-if="settingsNav"
            :to="settingsNav.path"
            :class="['tv-settings-entry', { 'is-active': route.name === settingsNav.name }]"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path :d="settingsNav.icon" />
            </svg>
            <span>{{ settingsNav.title }}</span>
          </RouterLink>
        </div>
      </div>
    </aside>

    <aside :class="['tv-mobile-drawer-panel', 'tv-mobile-only', { 'is-open': drawerOpen }]">
      <div class="tv-mobile-drawer-inner">
        <div class="tv-mobile-drawer-head">
          <div class="tv-mobile-drawer-brand">
            <div class="tv-mobile-drawer-brandmark">
              <img :src="brandSidebarLogo" alt="Tianji Cloud" />
            </div>
            <div>
              <div class="tv-mobile-drawer-brand-title">Tianji Cloud</div>
              <div class="tv-mobile-drawer-brand-subtitle">Cloud Console</div>
            </div>
          </div>
        </div>

        <nav class="tv-mobile-drawer-nav">
          <RouterLink
            v-for="item in primaryNav"
            :key="item.name"
            :to="item.path"
            :class="['tv-mobile-drawer-link', { 'is-active': route.name === item.name }]"
            @click="drawerOpen = false"
          >
            <span class="tv-mobile-drawer-link-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24"><path :d="item.icon" /></svg>
            </span>
            <div class="tv-mobile-drawer-copy">
              <div class="tv-mobile-drawer-title">{{ item.title }}</div>
              <div class="tv-mobile-drawer-text">{{ item.description }}</div>
            </div>
          </RouterLink>
          <template v-for="biz in businessNav" :key="biz.name">
            <RouterLink
              v-if="biz.path"
              :to="biz.path"
              :class="['tv-mobile-drawer-link', 'tv-mobile-drawer-link--biz', { 'is-active': route.name === biz.name }]"
              @click="drawerOpen = false"
            >
              <span class="tv-mobile-drawer-link-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24"><path :d="biz.icon" /></svg>
              </span>
              <div class="tv-mobile-drawer-copy">
                <div class="tv-mobile-drawer-title">{{ biz.title }}</div>
                <div class="tv-mobile-drawer-text">{{ biz.description }}</div>
              </div>
            </RouterLink>
            <div
              v-else
              class="tv-mobile-drawer-link tv-mobile-drawer-link--biz"
            >
              <span class="tv-mobile-drawer-link-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24"><path :d="biz.icon" /></svg>
              </span>
              <div class="tv-mobile-drawer-copy">
                <div class="tv-mobile-drawer-title">{{ biz.title }}</div>
                <div class="tv-mobile-drawer-text">{{ biz.description }}</div>
              </div>
            </div>
          </template>
        </nav>

        <div class="tv-mobile-drawer-placeholder">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>
          <span>更多功能</span>
        </div>

        <div class="tv-mobile-drawer-footer">
          <RouterLink
            v-if="settingsNav"
            :to="settingsNav.path"
            :class="['tv-mobile-drawer-settings', { 'is-active': route.name === settingsNav.name }]"
            @click="drawerOpen = false"
          >
            <span class="tv-mobile-drawer-link-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24"><path :d="settingsNav.icon" /></svg>
            </span>
            <span class="tv-mobile-drawer-title">{{ settingsNav.title }}</span>
          </RouterLink>
          <div class="tv-mobile-drawer-version">v0.1.0</div>
        </div>
      </div>
    </aside>

    <div class="tj-main">
      <!-- ══ Mobile Topbar — Breadcrumb + Actions ══ -->
      <header class="tv-m-topbar tv-mobile-only">
        <button class="tv-m-topbar-burger" type="button" :aria-label="sidebarButtonLabel" @click="handleSidebarToggle">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
        </button>

        <div class="tv-m-topbar-center">
          <div class="tv-m-topbar-crumb">
            <span class="tv-m-topbar-page">{{ currentMeta.title }}</span>
          </div>
          <div class="tv-m-topbar-sub">{{ mobileSummary }}</div>
        </div>

        <div class="tv-m-topbar-actions">
          <button class="tv-m-topbar-act" type="button" title="刷新" @click="handleRefreshWorkspace">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21.5 2v6h-6M2.5 22v-6h6M2 11.5a10 10 0 0118.8-4.3M22 12.5a10 10 0 01-18.8 4.3" /></svg>
          </button>
          <button class="tv-m-topbar-act" type="button" title="通知">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 01-3.46 0" /></svg>
            <span class="tv-m-topbar-dot" />
          </button>
          <div ref="mobileMenuRef" class="tv-m-topbar-avatar-wrap">
            <button class="tv-m-topbar-avatar" type="button" aria-label="打开账户菜单" @click.stop="profileMenuOpen = !profileMenuOpen">
              {{ userInitials }}
            </button>
            <Transition name="menu">
              <div v-if="profileMenuOpen" class="tv-shell-menu tv-m-topbar-menu" @click.stop>
                <div class="tv-shell-menu-head">
                  <div class="tv-shell-avatar tv-shell-avatar--large">{{ userInitials }}</div>
                  <div class="tv-shell-menu-copy">
                    <div class="tv-shell-menu-title">{{ displayName }}</div>
                    <div class="tv-shell-menu-text">{{ store.userEmail }}</div>
                    <div class="tv-shell-menu-text">{{ store.platformId }}</div>
                  </div>
                </div>
                <div class="tv-shell-menu-section">
                  <button class="tv-shell-menu-item" type="button" @click="handleRefreshWorkspace">刷新工作区</button>
                  <button class="tv-shell-menu-item" type="button" @click="handleCopyPlatformId">复制平台 ID</button>
                  <button class="tv-shell-menu-item" type="button" @click="handleOpenHealthz">查看健康检查</button>
                </div>
                <div class="tv-shell-menu-divider" />
                <div class="tv-shell-menu-section">
                  <button class="tv-shell-menu-item tv-shell-menu-item--danger" type="button" @click="handleLogout">退出当前账号</button>
                </div>
              </div>
            </Transition>
          </div>
        </div>
      </header>

      <!-- ══ Desktop Topbar ══ -->
      <header class="tv-shell-topbar tv-desktop-only">
        <div class="tv-shell-topbar-left">
          <button class="tb-toggle" type="button" :aria-label="sidebarButtonLabel" @click="handleSidebarToggle">
            <svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
          </button>
          <div class="tb-heading">
            <div class="tb-crumb">
              <span>Cloud Console</span>
              <span class="tb-crumb-sep">/</span>
              <span class="tb-crumb-current">{{ currentMeta.title }}</span>
            </div>
            <div class="tb-title-row">
              <span class="tb-title">{{ currentMeta.title }}</span>
              <StatusPill :label="statusText" :tone="store.statusTone" />
            </div>
            <div class="tb-meta">{{ shellMeta }}</div>
          </div>
        </div>

        <div class="tb-center">
          <div class="tb-search">
            <svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
            <span class="tb-search-text">搜索工作区…</span>
            <kbd class="tb-search-kbd">⌘K</kbd>
          </div>
        </div>

        <div class="tv-shell-topbar-right">
          <button class="tb-act" type="button" title="刷新工作区" @click="handleRefreshWorkspace">
            <svg viewBox="0 0 24 24"><path d="M21.5 2v6h-6M2.5 22v-6h6M2 11.5a10 10 0 0118.8-4.3M22 12.5a10 10 0 01-18.8 4.3" /></svg>
          </button>
          <button class="tb-act tb-act--bell" type="button" title="通知">
            <svg viewBox="0 0 24 24"><path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 01-3.46 0" /></svg>
            <span class="tb-act-badge">3</span>
          </button>
          <button class="tb-act" type="button" title="健康检查" @click="handleOpenHealthz">
            <svg viewBox="0 0 24 24"><path d="M22 12h-4l-3 9L9 3l-3 9H2" /></svg>
          </button>

          <div class="tb-divider"></div>

          <div ref="menuRef" class="tv-shell-avatar-wrap">
            <button class="tb-user" type="button" aria-label="打开账户菜单" @click.stop="profileMenuOpen = !profileMenuOpen">
              <span class="tb-avatar">{{ userInitials }}</span>
              <div class="tb-user-info">
                <div class="tb-user-name">{{ displayName }}</div>
                <div class="tb-user-role">管理员</div>
              </div>
              <svg class="tb-user-chevron" viewBox="0 0 24 24"><path d="m7 10 5 5 5-5" /></svg>
            </button>

            <Transition name="menu">
              <div v-if="profileMenuOpen" class="tv-shell-menu" @click.stop>
                <div class="tv-shell-menu-head">
                  <div class="tv-shell-avatar tv-shell-avatar--large">{{ userInitials }}</div>
                  <div class="tv-shell-menu-copy">
                    <div class="tv-shell-menu-title">{{ displayName }}</div>
                    <div class="tv-shell-menu-text">{{ store.userEmail }}</div>
                    <div class="tv-shell-menu-text">{{ store.platformId }}</div>
                  </div>
                </div>
                <div class="tv-shell-menu-section">
                  <button class="tv-shell-menu-item" type="button" @click="handleRefreshWorkspace">刷新工作区</button>
                  <button class="tv-shell-menu-item" type="button" @click="handleCopyPlatformId">复制平台 ID</button>
                  <button class="tv-shell-menu-item" type="button" @click="handleOpenHealthz">查看健康检查</button>
                </div>
                <div class="tv-shell-menu-divider" />
                <div class="tv-shell-menu-section">
                  <button class="tv-shell-menu-item tv-shell-menu-item--danger" type="button" @click="handleLogout">退出当前账号</button>
                </div>
              </div>
            </Transition>
          </div>
        </div>
      </header>

      <main class="tj-content">
        <div class="tj-page-stack">
          <SurfaceCard
            v-if="store.booting"
            eyebrow="Bootstrap"
            title="正在同步云端控制台上下文"
            description="Vue 控制台会直接复用登录态、平台状态和统计摘要。"
          >
            <div class="tv-inline-badges">
              <StatusPill label="拉取中" tone="info" />
              <StatusPill label="API 已连接" tone="neutral" />
            </div>
          </SurfaceCard>

          <SurfaceCard
            v-if="store.error"
            eyebrow="Network"
            title="控制台请求失败"
            :description="store.error"
          >
            <div class="tv-action-row">
              <StatusPill label="需要处理" tone="warning" />
              <button class="tj-button tj-button--ghost" type="button" @click="handleRefreshWorkspace">
                重试
              </button>
            </div>
          </SurfaceCard>

          <RouterView />
        </div>
      </main>
    </div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from "vue";
import { RouterLink, RouterView, useRoute } from "vue-router";
import StatusPill from "@/components/StatusPill.vue";
import SurfaceCard from "@/components/SurfaceCard.vue";
import { consoleNav } from "@/router/routes";
import { useAppStore } from "@/stores/app";
import { useToast } from "@/composables/useToast";

const brandSidebarLogo = "/assets/tianji-logo.jpg?v=20260311";
const brandAuthLogo = brandSidebarLogo;
const SIDEBAR_STORAGE_KEY = "tianji_cloud_vue_sidebar_collapsed";
const navIcons = {
  overview: "M3 12.5 12 4l9 8.5M6 10.5V20h12v-9.5M10 20v-5h4v5",
  "message-center": "M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H11l-4 4v-4H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z",
  agents: "M4 7h16M7 3.5v6M17 3.5v6M4 8h16v12H4z",
  groups: "M7.5 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM16.5 11a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM3.5 19.5a4 4 0 0 1 8 0M13 19.5a3.5 3.5 0 0 1 7 0",
  "jd-dajian": "M20 8h-3V4H3c-1.1 0-2 .9-2 2v11h2c0 1.7 1.3 3 3 3s3-1.3 3-3h6c0 1.7 1.3 3 3 3s3-1.3 3-3h2v-5l-3-4ZM6 18.5c-.8 0-1.5-.7-1.5-1.5s.7-1.5 1.5-1.5 1.5.7 1.5 1.5-.7 1.5-1.5 1.5Zm13.5-9 1.96 2.5H17V9.5h2.5ZM18 18.5c-.8 0-1.5-.7-1.5-1.5s.7-1.5 1.5-1.5 1.5.7 1.5 1.5-.7 1.5-1.5 1.5Z",
  settings: "M12 3v3M12 18v3M4.93 4.93l2.12 2.12M16.95 16.95l2.12 2.12M3 12h3M18 12h3M4.93 19.07l2.12-2.12M16.95 7.05l2.12-2.12M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z"
};

const route = useRoute();
const store = useAppStore();
const toast = useToast();
const drawerOpen = ref(false);
const sidebarCollapsed = ref(false);
const profileMenuOpen = ref(false);
const loginBusy = ref(false);
const menuRef = ref(null);
const mobileMenuRef = ref(null);
const loginForm = reactive({
  email: "admin@demo.com",
  password: ""
});

const shellNav = consoleNav.map((item) => ({
  ...item,
  icon: navIcons[item.name] || navIcons.overview
}));
const primaryNav = shellNav.filter((item) => item.name !== "settings");
const settingsNav = shellNav.find((item) => item.name === "settings");
const businessNav = [
  { name: "pdd-maicai", title: "多多买菜", description: "缺货品质退款实时推送", icon: "M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4H6zM3 6h18M16 10a4 4 0 01-8 0" },
  { name: "jd-wanshang", title: "京东万商", description: "货量预估风控", icon: "M3 21h18M3 7v14M21 7v14M7 7V4a1 1 0 011-1h8a1 1 0 011 1v3M6 11h4v4H6v-4zm8 0h4v4h-4v-4z" }
];

const currentMeta = computed(() => ({
  title: route.meta?.title || "控制台",
  description: route.meta?.description || "云端控制面板工作区"
}));

const statusText = computed(() => {
  if (!store.authenticated) {
    return "未登录";
  }

  if (store.status === "running" || store.status === "success") {
    return "运行中";
  }

  if (store.status === "warning") {
    return "告警";
  }

  return "待处理";
});

const shellMeta = computed(() => {
  const mobileDescription =
    typeof window !== "undefined" && window.innerWidth <= 980
      ? route.meta?.mobileDescription || currentMeta.value.description
      : currentMeta.value.description;

  return `${store.platformId} · ${mobileDescription}`;
});

const mobileSummary = computed(() => {
  const desc = route.meta?.mobileDescription || currentMeta.value.description;
  return `${statusText.value} · ${desc}`;
});

const showAuthScreen = computed(() => !store.authenticated);
const currentOrigin = computed(() => {
  if (typeof window === "undefined") {
    return "/";
  }

  return window.location.origin;
});
const sidebarButtonLabel = computed(() => {
  if (typeof window !== "undefined" && window.innerWidth <= 980) {
    return drawerOpen.value ? "关闭侧边栏" : "打开侧边栏";
  }

  return sidebarCollapsed.value ? "展开侧边栏" : "折叠侧边栏";
});
const displayName = computed(() => {
  const [namePart = "Admin"] = String(store.userEmail || "Admin").split("@");
  return namePart.replace(/[._-]+/g, " ").trim() || "Admin";
});
const userInitials = computed(() => {
  const name = displayName.value
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("");

  return name || "A";
});

function syncLoginEmail() {
  if (!loginForm.email) {
    loginForm.email = store.userEmail || "admin@demo.com";
  }
}

function handleFillDemoCredentials() {
  loginForm.email = "admin@demo.com";
  loginForm.password = "admin";
}

async function handleLogin() {
  loginBusy.value = true;

  try {
    await store.login(loginForm.email, loginForm.password);
    loginForm.password = "";
  } catch (error) {
    store.error = error.message;
  } finally {
    loginBusy.value = false;
  }
}

async function handleLogout() {
  try {
    await store.logout();
    profileMenuOpen.value = false;
    drawerOpen.value = false;
    loginForm.password = "";
  } catch (error) {
    store.error = error.message;
  }
}

async function handleRefreshWorkspace() {
  profileMenuOpen.value = false;
  drawerOpen.value = false;
  toast.info("正在刷新工作区...");
  await store.hydrateBootstrap();
  toast.success("工作区已刷新");
}

async function handleCopyPlatformId() {
  profileMenuOpen.value = false;

  if (!store.platformId || store.platformId === "-") {
    toast.warning("平台 ID 无效");
    return;
  }

  await navigator.clipboard?.writeText(store.platformId);
  toast.success("平台 ID 已复制到剪贴板");
}

function handleOpenHealthz() {
  profileMenuOpen.value = false;
  window.open("/healthz", "_blank", "noopener,noreferrer");
}

function handleSidebarToggle() {
  if (typeof window !== "undefined" && window.innerWidth <= 980) {
    drawerOpen.value = !drawerOpen.value;
    return;
  }

  sidebarCollapsed.value = !sidebarCollapsed.value;

  if (typeof window !== "undefined") {
    window.localStorage.setItem(SIDEBAR_STORAGE_KEY, sidebarCollapsed.value ? "1" : "0");
  }
}

function handleDocumentPointerDown(event) {
  if (!menuRef.value?.contains(event.target) && !mobileMenuRef.value?.contains(event.target)) {
    profileMenuOpen.value = false;
  }
}

function handleKeydown(event) {
  if (event.key === "Escape") {
    drawerOpen.value = false;
    profileMenuOpen.value = false;
  }
}

watch(
  () => route.fullPath,
  () => {
    drawerOpen.value = false;
    profileMenuOpen.value = false;
  }
);

watch(
  () => store.userEmail,
  () => {
    syncLoginEmail();
  }
);

onMounted(() => {
  store.hydrateBootstrap();
  syncLoginEmail();

  if (typeof window !== "undefined") {
    sidebarCollapsed.value = window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === "1";
    document.addEventListener("pointerdown", handleDocumentPointerDown);
    window.addEventListener("keydown", handleKeydown);
  }
});

onBeforeUnmount(() => {
  if (typeof document !== "undefined") {
    document.removeEventListener("pointerdown", handleDocumentPointerDown);
  }

  if (typeof window !== "undefined") {
    window.removeEventListener("keydown", handleKeydown);
  }
});
</script>

<style scoped>
.fade-enter-active,
.fade-leave-active,
.menu-enter-active,
.menu-leave-active {
  transition: opacity 0.18s ease, transform 0.18s ease;
}

.fade-enter-from,
.fade-leave-to,
.menu-enter-from,
.menu-leave-to {
  opacity: 0;
}

.menu-enter-from,
.menu-leave-to {
  transform: translateY(-6px);
}

.tj-nav-link svg,
.tv-shell-iconbutton svg,
.tv-shell-avatar-trigger svg,
.tv-mobile-drawer-link svg {
  stroke-linecap: round;
  stroke-linejoin: round;
}

/* ═══ Desktop Topbar — tb-* ═══ */
.tb-toggle{width:36px;height:36px;border-radius:8px;border:1px solid #e2e8f0;background:#fff;display:grid;place-items:center;cursor:pointer;transition:all .15s;flex-shrink:0}
.tb-toggle:hover{background:#f1f5f9;border-color:#cbd5e1}
.tb-toggle svg{width:18px;height:18px;stroke:#475569;stroke-width:2;fill:none;stroke-linecap:round;stroke-linejoin:round}

.tb-heading{display:flex;flex-direction:column;gap:2px;min-width:0}
.tb-crumb{display:flex;align-items:center;gap:5px;font-size:11px;font-weight:600;color:#94a3b8;letter-spacing:.02em}
.tb-crumb-sep{color:#cbd5e1}
.tb-crumb-current{color:#64748b}
.tb-title-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.tb-title{font-size:18px;font-weight:800;color:#0f172a;line-height:1.2;white-space:nowrap}
.tb-meta{font-size:11.5px;color:#94a3b8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}

.tb-center{flex:1;display:flex;justify-content:center;padding:0 20px;min-width:0}
.tb-search{display:flex;align-items:center;gap:8px;width:100%;max-width:400px;height:36px;border-radius:8px;border:1px solid #e2e8f0;background:#f8fafc;padding:0 12px;cursor:text;transition:all .15s}
.tb-search:hover{border-color:#cbd5e1;background:#fff}
.tb-search svg{width:15px;height:15px;stroke:#94a3b8;stroke-width:2;fill:none;stroke-linecap:round;stroke-linejoin:round;flex-shrink:0}
.tb-search-text{font-size:12.5px;color:#94a3b8;flex:1;min-width:0;white-space:nowrap}
.tb-search-kbd{display:inline-flex;align-items:center;justify-content:center;height:22px;padding:0 6px;border-radius:5px;background:#fff;border:1px solid #e2e8f0;font-size:10px;font-weight:600;color:#94a3b8;flex-shrink:0;font-family:inherit}

.tb-act{position:relative;width:36px;height:36px;border-radius:8px;border:1px solid #e2e8f0;background:#fff;display:grid;place-items:center;cursor:pointer;transition:all .15s;flex-shrink:0}
.tb-act:hover{background:#f1f5f9;border-color:#cbd5e1}
.tb-act svg{width:16px;height:16px;stroke:#475569;stroke-width:2;fill:none;stroke-linecap:round;stroke-linejoin:round}
.tb-act-badge{position:absolute;top:-3px;right:-3px;min-width:16px;height:16px;border-radius:999px;background:#ef4444;color:#fff;font-size:9px;font-weight:800;display:flex;align-items:center;justify-content:center;padding:0 4px;border:2px solid #fff;line-height:1}

.tb-divider{width:1px;height:28px;background:#e2e8f0;margin:0 4px;flex-shrink:0}

.tb-user{display:flex;align-items:center;gap:8px;padding:4px 10px 4px 4px;border-radius:8px;border:1px solid #e2e8f0;background:#fff;cursor:pointer;transition:all .15s;white-space:nowrap}
.tb-user:hover{background:#f1f5f9;border-color:#cbd5e1}
.tb-avatar{width:32px;height:32px;border-radius:8px;background:linear-gradient(135deg,#3b82f6,#1d4ed8);display:grid;place-items:center;font-size:12px;font-weight:800;color:#fff;flex-shrink:0}
.tb-user-info{display:flex;flex-direction:column;min-width:0}
.tb-user-name{font-size:12.5px;font-weight:700;color:#1e293b;line-height:1.2}
.tb-user-role{font-size:10.5px;color:#94a3b8;line-height:1.2}
.tb-user-chevron{width:14px;height:14px;stroke:#94a3b8;stroke-width:2.5;fill:none;stroke-linecap:round;stroke-linejoin:round;flex-shrink:0;margin-left:2px}

@media(max-width:1279px){
  .tb-search{max-width:280px}
  .tb-user-info{display:none}
}
@media(max-width:1023px){
  .tb-center{display:none}
  .tb-crumb{display:none}
  .tb-meta{display:none}
  .tb-title{font-size:16px}
}
</style>
