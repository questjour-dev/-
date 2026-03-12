<template>
  <ConsoleDrawer
    :open="open"
    eyebrow="Config Section"
    :title="group ? group.groupName : '群详情编辑区'"
    description="详情区只负责编辑，列表区只负责选择。策略、备注和成员映射统一在这里完成。"
    @close="$emit('close')"
  >
    <div v-if="group" class="space-y-4 pb-28">
      <ConsoleSectionCard
        title="群头部摘要"
        description="先确认当前群、所属 Agent 和最近同步情况，再决定是否进入下方策略编辑。"
      >
        <template #actions>
          <StatusPill :label="group.status" :tone="group.statusTone" />
        </template>

        <div class="space-y-4">
          <div class="flex items-start gap-4">
            <div class="flex h-14 w-14 shrink-0 items-center justify-center rounded-[20px] bg-blue-100 text-lg font-semibold text-blue-700">
              {{ initial }}
            </div>
            <div class="min-w-0 flex-1 space-y-1">
              <div class="flex flex-wrap items-center gap-2">
                <h3 class="text-xl font-semibold text-slate-950">
                  {{ group.groupName }}
                </h3>
                <StatusPill :label="group.callbackEnabled ? '回传开启' : '回传关闭'" :tone="group.callbackEnabled ? 'success' : 'neutral'" />
                <StatusPill :label="group.pushEnabled ? '推送开启' : '推送关闭'" :tone="group.pushEnabled ? 'info' : 'neutral'" />
              </div>
              <p class="text-sm leading-6 text-slate-500">
                {{ group.groupWxid }} · {{ group.agent }}
              </p>
            </div>
          </div>

          <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <article
              v-for="item in overviewItems"
              :key="item.label"
              class="rounded-[20px] border border-slate-200 bg-slate-50/80 px-4 py-4"
            >
              <p class="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                {{ item.label }}
              </p>
              <p class="mt-3 text-base font-semibold text-slate-950">
                {{ item.value }}
              </p>
              <p class="mt-2 text-sm leading-6 text-slate-500">
                {{ item.note }}
              </p>
            </article>
          </div>
        </div>
      </ConsoleSectionCard>

      <ConsoleSectionCard
        title="操作区块"
        description="同步成员和测试推送属于页面操作，不与保存操作混在一起。"
      >
        <div class="flex flex-col gap-3 sm:flex-row">
          <button
            class="inline-flex min-h-14 items-center justify-center rounded-2xl border border-slate-200 bg-white px-5 text-sm font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
            type="button"
            :disabled="syncing"
            @click="$emit('sync')"
          >
            {{ syncing ? "同步中..." : "同步成员" }}
          </button>
          <button
            class="inline-flex min-h-14 items-center justify-center rounded-2xl border border-slate-200 bg-white px-5 text-sm font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
            type="button"
            @click="$emit('test')"
          >
            测试推送
          </button>
        </div>
      </ConsoleSectionCard>

      <ConsoleSectionCard
        title="转发策略"
        description="控制群回传和群推送，只保留真正影响收发路径的两个主开关。"
      >
        <div class="grid gap-3">
          <label class="flex items-start gap-3 rounded-[20px] border border-slate-200 bg-slate-50/80 p-4">
            <input v-model="draft.callbackEnabled" class="mt-1 h-5 w-5 rounded border-slate-300 text-blue-600 focus:ring-blue-500" type="checkbox" />
            <span class="space-y-1">
              <span class="block text-sm font-semibold text-slate-950">群回调</span>
              <span class="block text-sm leading-6 text-slate-500">开启后，群内 @agent 的消息才会回传到服务端。</span>
            </span>
          </label>
          <label class="flex items-start gap-3 rounded-[20px] border border-slate-200 bg-slate-50/80 p-4">
            <input v-model="draft.pushEnabled" class="mt-1 h-5 w-5 rounded border-slate-300 text-blue-600 focus:ring-blue-500" type="checkbox" />
            <span class="space-y-1">
              <span class="block text-sm font-semibold text-slate-950">群推送</span>
              <span class="block text-sm leading-6 text-slate-500">开启后，系统消息会继续推送到这个群。</span>
            </span>
          </label>
        </div>
      </ConsoleSectionCard>

      <ConsoleSectionCard
        title="自动回复 / 成员同步"
        description="两个辅助开关单独成组，避免和主策略混杂。"
      >
        <div class="grid gap-3 sm:grid-cols-2">
          <label class="flex items-start gap-3 rounded-[20px] border border-slate-200 bg-slate-50/80 p-4">
            <input v-model="draft.autoReply" class="mt-1 h-5 w-5 rounded border-slate-300 text-blue-600 focus:ring-blue-500" type="checkbox" />
            <span class="space-y-1">
              <span class="block text-sm font-semibold text-slate-950">自动回复</span>
              <span class="block text-sm leading-6 text-slate-500">命中规则后允许本地自动回复。</span>
            </span>
          </label>
          <label class="flex items-start gap-3 rounded-[20px] border border-slate-200 bg-slate-50/80 p-4">
            <input v-model="draft.memberSync" class="mt-1 h-5 w-5 rounded border-slate-300 text-blue-600 focus:ring-blue-500" type="checkbox" />
            <span class="space-y-1">
              <span class="block text-sm font-semibold text-slate-950">成员同步</span>
              <span class="block text-sm leading-6 text-slate-500">定期刷新成员目录和别名映射。</span>
            </span>
          </label>
        </div>
      </ConsoleSectionCard>

      <ConsoleSectionCard
        title="群备注"
        description="备注用于补充业务说明和接手信息，不承载长文档。"
      >
        <label class="space-y-2">
          <span class="text-sm font-medium text-slate-700">备注说明</span>
          <textarea
            v-model="draft.notes"
            class="min-h-[132px] w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4 text-sm leading-6 text-slate-950 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"
            placeholder="填写群业务说明、运营备注或排查提示"
          />
        </label>
      </ConsoleSectionCard>

      <ConsoleSectionCard
        title="成员映射"
        :description="`当前展示 ${members.length} 位成员，用于维护别名覆盖率。`"
      >
        <div class="space-y-4">
          <label class="space-y-2">
            <span class="text-sm font-medium text-slate-700">搜索成员</span>
            <input
              v-model.trim="memberKeyword"
              class="h-14 w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 text-sm text-slate-950 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"
              type="text"
              placeholder="搜索昵称、微信号或别名"
            />
          </label>

          <div class="space-y-3">
            <div
              v-for="member in filteredMembers"
              :key="member.wxid"
              class="grid gap-3 rounded-[20px] border border-slate-200 bg-slate-50/80 p-4 lg:grid-cols-[minmax(0,1fr)_220px]"
            >
              <div class="min-w-0">
                <p class="truncate text-sm font-semibold text-slate-950">
                  {{ member.displayName || member.wxid }}
                </p>
                <p class="mt-1 truncate text-sm text-slate-500">
                  {{ member.profileNick || member.wxid }}
                </p>
              </div>
              <label class="space-y-2">
                <span class="text-sm font-medium text-slate-700">成员别名</span>
                <input
                  v-model="member.alias"
                  class="h-12 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm text-slate-950 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
                  type="text"
                  placeholder="输入别名"
                />
              </label>
            </div>

            <div
              v-if="!filteredMembers.length"
              class="rounded-[20px] border border-dashed border-slate-200 bg-slate-50/80 px-4 py-8 text-center text-sm text-slate-500"
            >
              没有匹配当前搜索条件的成员。
            </div>
          </div>
        </div>
      </ConsoleSectionCard>

      <ConsoleStickyActionBar
        :title="groupDirty ? '当前群组有未保存修改' : '当前群组配置已保存'"
        :description="groupDirty ? dirtyDescription : '如需继续修改，可直接编辑上面的策略与成员映射。'"
      >
        <button
          class="inline-flex min-h-14 items-center justify-center rounded-2xl border border-slate-200 px-5 text-sm font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
          type="button"
          @click="$emit('reset')"
        >
          重置草稿
        </button>
        <button
          class="inline-flex min-h-14 items-center justify-center rounded-2xl bg-blue-600 px-5 text-sm font-semibold text-white shadow-[0_10px_24px_rgba(37,99,235,0.22)] transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-blue-300"
          type="button"
          :disabled="!groupDirty"
          @click="$emit('save')"
        >
          保存群组配置
        </button>
      </ConsoleStickyActionBar>
    </div>
  </ConsoleDrawer>
</template>

<script setup>
import { computed, ref, watch } from "vue";
import ConsoleDrawer from "@/components/console/ConsoleDrawer.vue";
import ConsoleSectionCard from "@/components/console/ConsoleSectionCard.vue";
import ConsoleStickyActionBar from "@/components/console/ConsoleStickyActionBar.vue";
import StatusPill from "@/components/StatusPill.vue";

const props = defineProps({
  open: {
    type: Boolean,
    default: false
  },
  group: {
    type: Object,
    default: null
  },
  draft: {
    type: Object,
    required: true
  },
  members: {
    type: Array,
    default: () => []
  },
  selectedAliasCount: {
    type: Number,
    default: 0
  },
  aliasCoveragePercent: {
    type: Number,
    default: 0
  },
  groupDirty: {
    type: Boolean,
    default: false
  },
  dirtySections: {
    type: Array,
    default: () => []
  },
  syncing: {
    type: Boolean,
    default: false
  }
});

defineEmits(["close", "save", "reset", "sync", "test"]);

const memberKeyword = ref("");

watch(
  () => props.group?.groupWxid,
  () => {
    memberKeyword.value = "";
  }
);

const initial = computed(() => {
  const text = String(props.group?.groupName || "").trim();
  return text ? text.charAt(0).toUpperCase() : "G";
});

const filteredMembers = computed(() => {
  const keyword = memberKeyword.value.trim().toLowerCase();
  if (!keyword) {
    return props.members;
  }

  return props.members.filter((member) =>
    [member.displayName, member.profileNick, member.wxid, member.alias]
      .filter(Boolean)
      .some((value) => String(value).toLowerCase().includes(keyword))
  );
});

const overviewItems = computed(() => {
  if (!props.group) {
    return [];
  }

  return [
    {
      label: "配置状态",
      value: props.groupDirty ? "待保存" : "已保存",
      note: props.groupDirty ? "当前编辑内容还没有提交。" : "当前配置已和最近一次保存保持一致。"
    },
    {
      label: "成员覆盖率",
      value: `${props.selectedAliasCount} / ${props.group.memberCount}`,
      note: `别名覆盖率 ${props.aliasCoveragePercent}%`
    },
    {
      label: "最近同步",
      value: props.group.syncedAt,
      note: props.group.accountWxid || "未识别账号"
    },
    {
      label: "所属 Agent",
      value: props.group.agent,
      note: "用于确定当前群来自哪个本地接入节点。"
    }
  ];
});

const dirtyDescription = computed(() => {
  if (!props.dirtySections.length) {
    return "保存会更新当前群的策略、备注和成员别名。";
  }

  return `本次修改涉及：${props.dirtySections.join("、")}。`;
});
</script>
