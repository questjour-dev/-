<template>
  <div class="replica">
    <div class="replica__shell">
      <div class="replica__statusbar">
        <span class="replica__time">9:41</span>
        <div class="replica__status-icons" aria-hidden="true">
          <svg class="replica__signal" viewBox="0 0 24 24" fill="none">
            <path d="M4 18h1.5M8 15h1.5M12 12h1.5M16 9h1.5M20 6h1.5" />
          </svg>
          <svg class="replica__wifi" viewBox="0 0 24 24" fill="none">
            <path d="M3.5 9.8A14.7 14.7 0 0 1 20.5 9.8" />
            <path d="M6.9 13.2a9.4 9.4 0 0 1 10.2 0" />
            <path d="M10.2 16.4a4.2 4.2 0 0 1 3.6 0" />
            <circle cx="12" cy="18.6" r="1.05" fill="currentColor" stroke="none" />
          </svg>
          <svg class="replica__battery" viewBox="0 0 30 16" fill="none">
            <rect x="1" y="1" width="24" height="14" rx="3.2" />
            <rect x="3.2" y="3.2" width="18.6" height="9.6" rx="1.8" fill="currentColor" stroke="none" />
            <path d="M27 5.2h1.6c.8 0 1.4.7 1.4 1.5v2.6c0 .8-.6 1.5-1.4 1.5H27" />
          </svg>
        </div>
      </div>

      <header class="replica__header">
        <button class="replica__back" type="button" aria-label="返回" @click="goBack">
          <svg viewBox="0 0 24 24" fill="none">
            <path d="M15 4.5 7.5 12l7.5 7.5" />
          </svg>
        </button>
        <h1 class="replica__title">系统配置</h1>
        <span class="replica__header-spacer" aria-hidden="true"></span>
      </header>

      <main class="replica__content">
        <section class="replica-card replica-card--overview">
          <div class="replica-overview">
            <div class="replica-overview__copy">
              <h2 class="replica-overview__heading">概览</h2>
              <p class="replica-overview__progress">
                配置完成度
                <span class="replica-overview__separator">|</span>
                <strong>75%</strong>
              </p>

              <div class="replica-overview__list">
                <div v-for="item in overviewItems" :key="item.key" :class="['replica-status', `is-${item.tone}`]">
                  <span class="replica-status__icon" aria-hidden="true">
                    <svg v-if="item.tone === 'warning'" viewBox="0 0 24 24" fill="none">
                      <path d="M12 4 3.6 18.5h16.8L12 4Z" />
                      <path d="M12 9.2v4.9" />
                      <path d="M12 16.9h.01" />
                    </svg>
                    <svg v-else viewBox="0 0 24 24" fill="none">
                      <circle cx="12" cy="12" r="9" />
                      <path d="m8.5 12.3 2.3 2.4 4.8-5.2" />
                    </svg>
                  </span>
                  <span class="replica-status__text">{{ item.text }}</span>
                  <svg v-if="item.refresh" class="replica-status__refresh" viewBox="0 0 24 24" fill="none">
                    <path d="M18 8.7V5.6h-3.2" />
                    <path d="M6.2 15.3v3.1h3.1" />
                    <path d="M18 8.7a6.7 6.7 0 0 0-11.4-2.2" />
                    <path d="M6.2 15.3a6.7 6.7 0 0 0 11.4 2.1" />
                  </svg>
                </div>
              </div>
            </div>

            <div class="replica-overview__side">
              <div class="replica-ring">
                <div class="replica-ring__inner">75%</div>
              </div>
              <div class="replica-overview__remain">残/信完成 0:7%</div>
            </div>
          </div>

          <div class="replica-overview__footer">
            <span>最后同步时间：2024-04-24 16:50:12</span>
            <svg viewBox="0 0 24 24" fill="none">
              <path d="m9 6 6 6-6 6" />
            </svg>
          </div>
        </section>

        <section v-for="card in cards" :key="card.key" class="replica-card">
          <div class="replica-section__header">
            <div class="replica-section__title-group">
              <span :class="['replica-section__icon', `is-${card.iconType}`]" aria-hidden="true">
                <svg v-if="card.iconType === 'wechat'" viewBox="0 0 24 24" fill="none">
                  <path d="M7.7 6.8c-3 0-5.3 1.9-5.3 4.5 0 1.6.9 3 2.4 3.9l-.8 2.2 2.6-1.2c.4.1.7.1 1.1.1 3 0 5.3-1.9 5.3-4.4S10.6 6.8 7.7 6.8Z" />
                  <path d="M15.7 4.9c-3.2 0-5.8 2.1-5.8 4.8 0 2.7 2.6 4.8 5.8 4.8.4 0 .9-.1 1.3-.1l2.3 1.1-.7-2c1.6-.9 2.6-2.4 2.6-4.1 0-2.6-2.5-4.5-5.5-4.5Z" />
                </svg>
                <svg v-else-if="card.iconType === 'deepseek'" viewBox="0 0 24 24" fill="none">
                  <path d="M4.5 7.4 10.8 4l8.7 4.4-6.2 11.6-8.7-4.3 6.3-2.7-6.4-5.6Z" />
                  <path d="m9.2 9.5 5.3 2.5-5.3 2.6" />
                </svg>
                <svg v-else viewBox="0 0 24 24" fill="none">
                  <circle cx="12" cy="12" r="8.7" />
                  <path d="M12 7.1v5l3.6 2.1" />
                  <path d="M16.3 5.7a8.6 8.6 0 0 1 3 6.3" />
                </svg>
              </span>
              <h3 class="replica-section__title">{{ card.title }}</h3>
            </div>

            <button class="replica-section__chevron" type="button" aria-label="更多" @click="handleEdit(card.key)">
              <svg viewBox="0 0 24 24" fill="none">
                <path d="m9 6 6 6-6 6" />
              </svg>
            </button>
          </div>

          <div class="replica-section__divider"></div>

          <div class="replica-section__body">
            <div v-for="row in card.rows" :key="row.label" class="replica-row">
              <div class="replica-row__label">{{ row.label }}</div>
              <div class="replica-row__value">
                <template v-if="row.kind === 'text'">
                  <span class="replica-row__plain">{{ row.value }}</span>
                </template>

                <template v-else-if="row.kind === 'secret'">
                  <div class="replica-secret">
                    <span class="replica-secret__text">{{ row.value }}</span>
                    <button class="replica-secret__button" type="button" aria-label="查看" @click="handleReveal(row.label)">
                      <svg viewBox="0 0 24 24" fill="none">
                        <path d="M2.5 12c1.7-4.5 5.3-7.1 9.5-7.1s7.8 2.6 9.5 7.1c-1.7 4.5-5.3 7.1-9.5 7.1S4.2 16.5 2.5 12Z" />
                        <path d="M12 9.2A2.8 2.8 0 1 0 12 14.8 2.8 2.8 0 0 0 12 9.2Z" />
                      </svg>
                    </button>
                  </div>
                </template>

                <template v-else>
                  <div class="replica-inline-secret">
                    <span class="replica-inline-secret__prefix">{{ row.prefix }}</span>
                    <div class="replica-secret replica-secret--compact">
                      <span class="replica-secret__text">{{ row.value }}</span>
                      <button class="replica-secret__button" type="button" aria-label="查看" @click="handleReveal(row.label)">
                        <svg viewBox="0 0 24 24" fill="none">
                          <path d="M2.5 12c1.7-4.5 5.3-7.1 9.5-7.1s7.8 2.6 9.5 7.1c-1.7 4.5-5.3 7.1-9.5 7.1S4.2 16.5 2.5 12Z" />
                          <path d="M12 9.2A2.8 2.8 0 1 0 12 14.8 2.8 2.8 0 0 0 12 9.2Z" />
                        </svg>
                      </button>
                    </div>
                  </div>
                </template>
              </div>
            </div>
          </div>

          <div v-if="card.alert" class="replica-alert">
            <span class="replica-alert__icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none">
                <path d="M12 4 3.6 18.5h16.8L12 4Z" />
                <path d="M12 9.2v4.9" />
                <path d="M12 16.9h.01" />
              </svg>
            </span>
            <span class="replica-alert__text">{{ card.alert.text }}</span>
            <button class="replica-alert__action" type="button" @click="handleAlertAction(card.key)">{{ card.alert.action }}</button>
            <svg class="replica-alert__chevron" viewBox="0 0 24 24" fill="none">
              <path d="m9 6 6 6-6 6" />
            </svg>
          </div>

          <div class="replica-footer">
            <button class="replica-footer__test" type="button" @click="handleTest(card.key)">
              发送测试
              <svg viewBox="0 0 24 24" fill="none">
                <path d="m9 6 6 6-6 6" />
              </svg>
            </button>

            <div class="replica-footer__copy">
              <p
                v-for="(line, index) in card.footerLines"
                :key="index"
                :class="['replica-footer__line', line.tone && `is-${line.tone}`]"
              >
                {{ line.text }}
              </p>
            </div>

            <button v-if="card.badge" class="replica-footer__badge" type="button" @click="handleBadge(card.key)">
              <span class="replica-footer__badge-dot"></span>
              {{ card.badge }}
            </button>

            <button class="replica-footer__chevron" type="button" aria-label="更多" @click="handleEdit(card.key)">
              <svg viewBox="0 0 24 24" fill="none">
                <path d="m9 6 6 6-6 6" />
              </svg>
            </button>
          </div>
        </section>
      </main>

      <div class="replica__home-indicator" aria-hidden="true"></div>
    </div>
  </div>
</template>

<script setup>
import { useToast } from "@/composables/useToast";

const toast = useToast();

const overviewItems = [
  { key: "wechat", text: "微信公众号：域名未校验", tone: "warning" },
  { key: "feishu", text: "飞书：Webhook 可用", tone: "success" },
  { key: "deepseek", text: "DeepSeek：最近测试成功", tone: "success", refresh: true },
];

const cards = [
  {
    key: "wechat",
    iconType: "wechat",
    title: "微信公众号",
    rows: [
      { kind: "text", label: "AppID:", value: "wx1234567890bcdef" },
      { kind: "secret", label: "AppSecret:", value: "d81c5bf8...." },
      { kind: "text", label: "服务域名:", value: "https://www.domain.com/wechat/callback" },
    ],
    alert: { text: "安全域名未配置", action: "重置资源" },
    footerLines: [
      { text: "启用标签结果：2024-04-24 16:36:12" },
      { text: "签名错误，请检查消息体 Token" },
    ],
  },
  {
    key: "deepseek",
    iconType: "deepseek",
    title: "DeepSeek",
    rows: [
      { kind: "inline-secret", label: "API Key", prefix: "sk-380Pczt....", value: "••••••••••••••••" },
      { kind: "text", label: "Base URL:", value: "https://api.deepseek.com/v1" },
    ],
    footerLines: [
      { text: "最近延迟: 420ms" },
    ],
    badge: "应用脚本",
  },
  {
    key: "wecom",
    iconType: "wecom",
    title: "企微 Webhook",
    rows: [
      { kind: "inline-secret", label: "Webhook:", prefix: "https://qyapi.weixin.qq...", value: "••••••••••" },
      { kind: "text", label: "签名或安全配置:", value: "文本、图片、卡片等" },
    ],
    footerLines: [
      { text: "最近推送状态: 成功", tone: "success" },
    ],
    badge: "应用脚本",
  },
];

function goBack() {
  if (window.history.length > 1) {
    window.history.back();
    return;
  }
  toast.info("当前没有可返回的上一页");
}

function handleEdit(key) {
  toast.info(`打开配置：${key}`);
}

function handleTest(key) {
  toast.info(`发送测试：${key}`);
}

function handleReveal(label) {
  toast.info(`查看字段：${label}`);
}

function handleAlertAction(key) {
  toast.info(`处理提醒：${key}`);
}

function handleBadge(key) {
  toast.info(`应用脚本：${key}`);
}
</script>

<style scoped>
.replica{display:none}
.replica__shell{width:min(100%,390px);background:#f3f3f6;border:1px solid #d9dbe1;border-radius:40px;overflow:hidden;box-shadow:0 22px 60px rgba(15,23,42,.12)}
.replica__statusbar{display:flex;align-items:center;justify-content:space-between;padding:12px 22px 6px;color:#202531}
.replica__time{font-size:20px;font-weight:600}
.replica__status-icons{display:flex;align-items:center;gap:8px}
.replica__signal,.replica__wifi,.replica__battery{display:block;color:#1d222d}
.replica__signal{width:22px;height:16px;stroke:currentColor;stroke-width:2.4;stroke-linecap:round}
.replica__wifi{width:20px;height:16px;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.replica__battery{width:30px;height:16px;stroke:currentColor;stroke-width:1.8;stroke-linejoin:round}
.replica__header{display:grid;grid-template-columns:40px minmax(0,1fr) 40px;align-items:center;padding:10px 18px 18px;border-bottom:1px solid #dddfe4}
.replica__back,.replica-section__chevron,.replica-footer__chevron{display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;padding:0;border:none;background:transparent;color:#323742}
.replica__back svg,.replica-section__chevron svg,.replica-footer__chevron svg,.replica-overview__footer svg,.replica-alert__chevron,.replica-footer__test svg{width:22px;height:22px;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
.replica__title{margin:0;text-align:center;font-size:31px;font-weight:800;letter-spacing:.02em;color:#2f3440}
.replica__header-spacer{display:block;width:28px;height:28px}
.replica__content{display:flex;flex-direction:column;gap:16px;padding:20px 14px 18px}
.replica__home-indicator{width:134px;height:5px;border-radius:999px;background:#11151d;margin:8px auto 12px;opacity:.96}

.replica-card{background:#f8f8fa;border:1px solid #d8dae1;border-radius:18px;overflow:hidden;box-shadow:0 1px 2px rgba(15,23,42,.03),inset 0 1px 0 rgba(255,255,255,.5)}
.replica-card--overview{padding:18px 16px 12px}
.replica-overview{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}
.replica-overview__copy{flex:1;min-width:0}
.replica-overview__heading{margin:0 0 16px;font-size:27px;line-height:1;font-weight:800;color:#2f3440}
.replica-overview__progress{display:flex;align-items:center;gap:8px;margin:0 0 12px;font-size:16px;font-weight:700;color:#333946}
.replica-overview__separator{color:#a1a7b2;font-weight:500}
.replica-overview__progress strong{font-size:18px;color:#51be68}
.replica-overview__list{display:flex;flex-direction:column;gap:12px}
.replica-status{display:flex;align-items:center;gap:9px;min-width:0}
.replica-status__icon{display:inline-flex;align-items:center;justify-content:center;flex:none;width:24px;height:24px}
.replica-status__icon svg{stroke-linecap:round;stroke-linejoin:round}
.replica-status.is-warning .replica-status__icon{color:#efb314}
.replica-status.is-warning .replica-status__icon svg{width:22px;height:22px;stroke:currentColor;stroke-width:2}
.replica-status.is-success .replica-status__icon{background:#59c864;border-radius:999px;color:#fff}
.replica-status.is-success .replica-status__icon svg{width:16px;height:16px;stroke:currentColor;stroke-width:2.4}
.replica-status__text{min-width:0;color:#434956;font-size:14px;line-height:1.4}
.replica-status__refresh{width:18px;height:18px;flex:none;color:#4dbc67;stroke:currentColor;stroke-width:2.1;stroke-linecap:round;stroke-linejoin:round}
.replica-overview__side{display:flex;flex-direction:column;align-items:center;gap:14px;flex:none;padding-top:2px}
.replica-ring{position:relative;width:146px;height:146px;border-radius:50%;background:conic-gradient(from 0deg,#60c868 0 24%,#cae5d4 24% 37%,#ead78d 37% 100%)}
.replica-ring::before{content:"";position:absolute;inset:14px;border-radius:50%;background:#f8f8fa;box-shadow:inset 0 0 0 1px #eceef2}
.replica-ring__inner{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:34px;font-weight:800;color:#2d3340}
.replica-overview__remain{font-size:15px;font-weight:700;color:#373d49}
.replica-overview__footer{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:14px;padding-top:14px;color:#7b818d;font-size:13px;border-top:1px solid #e4e6eb}
.replica-overview__footer svg{color:#babec8}

.replica-section__header{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:18px 16px 12px}
.replica-section__title-group{display:flex;align-items:center;gap:12px;min-width:0}
.replica-section__icon{display:flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:8px;flex:none}
.replica-section__icon svg{width:26px;height:26px;stroke:#fff;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.replica-section__icon.is-wechat{background:linear-gradient(180deg,#62d24f 0%,#4ec93f 100%)}
.replica-section__icon.is-deepseek{background:linear-gradient(180deg,#203a61 0%,#142742 100%)}
.replica-section__icon.is-wecom{background:linear-gradient(180deg,#53a6ff 0%,#2c80e1 100%)}
.replica-section__title{margin:0;font-size:23px;font-weight:700;letter-spacing:-.01em;color:#323742}
.replica-section__chevron{color:#bec2cb}
.replica-section__divider{height:1px;margin:0 16px;background:#dddfe5}
.replica-section__body{padding:14px 16px 12px}
.replica-row{display:flex;align-items:flex-start;gap:10px}
.replica-row + .replica-row{margin-top:14px}
.replica-row__label{flex:none;min-width:92px;padding-top:2px;color:#323742;font-size:15px;line-height:1.4}
.replica-row__value{flex:1;min-width:0}
.replica-row__plain{display:block;color:#707784;font-size:15px;line-height:1.5;word-break:break-all}
.replica-secret{display:flex;align-items:center;gap:8px;min-height:40px;padding:0 10px;border-radius:10px;background:#f2f2f5;border:1px solid #e4e6eb}
.replica-secret--compact{flex:1;min-width:0}
.replica-secret__text{flex:1;min-width:0;color:#828894;font-size:14px;line-height:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;letter-spacing:.02em}
.replica-secret__button{display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;border:none;border-radius:999px;background:transparent;color:#a4a9b3;padding:0;flex:none}
.replica-secret__button svg{width:18px;height:18px;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.replica-inline-secret{display:flex;align-items:center;gap:10px;min-width:0}
.replica-inline-secret__prefix{color:#707784;font-size:15px;line-height:1.5;white-space:nowrap}

.replica-alert{display:flex;align-items:center;gap:8px;padding:11px 16px;background:#f3f0eb;border-top:1px solid #ebe6de;border-bottom:1px solid #ebe6de}
.replica-alert__icon{display:inline-flex;align-items:center;justify-content:center;width:20px;height:20px;color:#e2ad0f;flex:none}
.replica-alert__icon svg{width:18px;height:18px;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.replica-alert__text{flex:1;min-width:0;color:#b0861c;font-size:14px;line-height:1.4}
.replica-alert__action{border:none;background:transparent;padding:0;color:#9096a0;font-size:14px;white-space:nowrap}
.replica-alert__chevron{width:18px;height:18px;color:#c2c7cf;flex:none}

.replica-footer{display:flex;align-items:center;gap:12px;padding:12px 16px 14px;background:#f7f7f9}
.replica-footer__test{display:inline-flex;align-items:center;gap:4px;justify-content:center;min-width:104px;height:40px;padding:0 14px;border:none;border-radius:8px;background:linear-gradient(180deg,#60cc67 0%,#49bc56 100%);box-shadow:0 6px 14px rgba(73,188,86,.18);color:#fff;font-size:14px;font-weight:700;white-space:nowrap}
.replica-footer__test svg{width:15px;height:15px}
.replica-footer__copy{flex:1;min-width:0}
.replica-footer__line{margin:0;color:#656c79;font-size:14px;line-height:1.45}
.replica-footer__line + .replica-footer__line{margin-top:2px}
.replica-footer__line.is-success{color:#40b05d;font-weight:700}
.replica-footer__badge{display:inline-flex;align-items:center;gap:7px;height:28px;padding:0 10px;border:none;border-radius:999px;background:#edf8ef;color:#2ba75c;font-size:13px;font-weight:700;white-space:nowrap}
.replica-footer__badge-dot{display:block;width:10px;height:10px;border-radius:999px;background:#38b960;box-shadow:0 0 0 3px rgba(56,185,96,.15)}
.replica-footer__chevron{color:#bcc1cb}

@media (max-width: 639px) {
  .replica{min-height:100vh;min-height:100dvh;background:#ebebee;padding:8px;display:flex;justify-content:center}
}

@media (max-width: 420px) {
  .replica{padding:0}
  .replica__shell{width:100%;min-height:100vh;min-height:100dvh;border-radius:0;border-left:none;border-right:none}
  .replica__header{padding:8px 16px 16px}
  .replica__title{font-size:26px}
  .replica__content{padding:18px 12px 18px}
  .replica-card{border-radius:17px}
  .replica-card--overview{padding:16px 14px 12px}
  .replica-overview__heading{font-size:24px}
  .replica-ring{width:132px;height:132px}
  .replica-ring::before{inset:13px}
  .replica-ring__inner{font-size:31px}
  .replica-section__header,.replica-section__body,.replica-footer,.replica-alert{padding-left:14px;padding-right:14px}
  .replica-row__label{min-width:82px}
  .replica-section__title{font-size:21px}
}
</style>
