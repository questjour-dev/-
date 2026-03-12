import { defineStore } from "pinia";
import { apiGet, apiPost } from "@/lib/api";

function createSummary() {
  return {
    modules: 0,
    enabledModules: 0,
    connectedAgents: 0,
    registeredAgents: 0,
    groups: 0
  };
}

export const useAppStore = defineStore("app", {
  state: () => ({
    booting: true,
    authenticated: false,
    platformId: "-",
    status: "unknown",
    userEmail: "admin@demo.com",
    error: "",
    bootstrap: null,
    summary: createSummary()
  }),

  getters: {
    statusTone(state) {
      if (state.status === "running" || state.status === "success") {
        return "success";
      }

      if (state.status === "warning") {
        return "warning";
      }

      return "neutral";
    }
  },

  actions: {
    applyBootstrapPayload(payload) {
      this.authenticated = Boolean(payload.authenticated);
      this.bootstrap = payload;
      this.userEmail = payload.user?.email || payload.loginHint?.email || "admin@demo.com";

      if (!payload.authenticated) {
        this.platformId = "-";
        this.status = "locked";
        this.summary = createSummary();
        return;
      }

      const modules = payload.config?.modules || [];
      const bridges = payload.bridges || [];
      const groups = bridges.flatMap((bridge) => bridge.groupDirectory?.groups || []);

      this.platformId = payload.dashboard?.platformId || "-";
      this.status = payload.dashboard?.status || "running";
      this.summary = {
        modules: modules.length,
        enabledModules: modules.filter((item) => item.enabled).length,
        connectedAgents: bridges.filter((item) => item.connected).length,
        registeredAgents: payload.config?.relay?.knownBridges?.length || 0,
        groups: groups.length
      };
    },

    async hydrateBootstrap() {
      this.booting = true;
      this.error = "";

      try {
        const payload = await apiGet("/api/bootstrap");
        this.applyBootstrapPayload(payload);
      } catch (error) {
        this.error = error.message;
      } finally {
        this.booting = false;
      }
    },

    async login(email, password) {
      this.error = "";
      const payload = await apiPost("/api/auth/login", {
        email,
        password
      });
      this.applyBootstrapPayload(payload);
    },

    async logout() {
      await apiPost("/api/auth/logout");
      this.authenticated = false;
      this.platformId = "-";
      this.status = "locked";
      this.error = "";
      this.bootstrap = null;
      this.summary = createSummary();
    }
  }
});
