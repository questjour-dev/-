import { createRouter, createWebHashHistory } from "vue-router";
import { consoleRoutes } from "./routes";

const router = createRouter({
  history: createWebHashHistory(import.meta.env.BASE_URL),
  routes: consoleRoutes
});

router.afterEach((to) => {
  const pageTitle = to.meta?.title ? `${to.meta.title} · Tianji Cloud` : "Tianji Cloud";
  document.title = pageTitle;

  // 微信iOS：每次路由变化后隐藏底部导航栏
  if (typeof WeixinJSBridge !== 'undefined') {
    try {
      WeixinJSBridge.call('hideToolbar');
    } catch(e) {}
  }
});

export default router;
