import AgentsView from "@/views/AgentsView.vue";
import GroupsView from "@/views/GroupsView.vue";
import JdDajianView from "@/views/JdDajianView.vue";
import MessageCenterView from "@/views/MessageCenterView.vue";
import OverviewView from "@/views/OverviewView.vue";
import SettingsView from "@/views/SettingsView.vue";

export const consoleRoutes = [
  {
    path: "/",
    name: "overview",
    component: OverviewView,
    meta: {
      title: "总览",
      description: "状态、消息与运行动态",
      mobileDescription: "状态与最近动态"
    }
  },
  {
    path: "/message-center",
    name: "message-center",
    component: MessageCenterView,
    meta: {
      title: "信息模块",
      description: "模块切换与配置保存",
      mobileDescription: "模块切换与保存"
    }
  },
  {
    path: "/agents",
    name: "agents",
    component: AgentsView,
    meta: {
      title: "Agent 管理",
      description: "Relay、Registry 与接入",
      mobileDescription: "Relay 与 Registry"
    }
  },
  {
    path: "/groups",
    name: "groups",
    component: GroupsView,
    meta: {
      title: "群组管理",
      description: "群策略、成员与同步",
      mobileDescription: "群策略与成员同步"
    }
  },
  {
    path: "/jd-dajian",
    name: "jd-dajian",
    component: JdDajianView,
    meta: {
      title: "京东大件",
      description: "指令中心与运单管理",
      mobileDescription: "指令中心"
    }
  },
  {
    path: "/settings",
    name: "settings",
    component: SettingsView,
    meta: {
      title: "系统配置",
      description: "分组凭证与系统参数",
      mobileDescription: "分组凭证与保存"
    }
  }
];

export const consoleNav = consoleRoutes.map((route) => ({
  name: route.name,
  path: route.path,
  title: route.meta.title,
  description: route.meta.description
}));
