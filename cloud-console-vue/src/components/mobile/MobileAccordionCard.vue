<template>
  <section class="m-acc" :class="expanded && 'm-acc--open'">
    <button class="m-acc-header" type="button" @click="$emit('toggle')">
      <slot name="icon">
        <div v-if="icon" :class="['m-acc-icon', iconBg]">{{ icon }}</div>
      </slot>
      <div class="m-acc-title-area">
        <div class="m-acc-title-row">
          <span class="m-acc-title">{{ title }}</span>
          <span v-if="statusText" :class="['m-acc-status', `m-acc-status--${statusTone}`]">{{ statusText }}</span>
        </div>
        <p v-if="!expanded && !metrics.length && snippet" class="m-acc-snippet">{{ snippet }}</p>
      </div>
      <svg class="m-acc-chevron" :class="expanded && 'is-open'" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" /></svg>
    </button>
    <div v-if="!expanded && metrics.length" class="m-acc-metrics">
      <div v-for="(m, i) in metrics" :key="i" class="m-acc-metrics-item">
        <span class="m-acc-metrics-label">{{ m.label }}</span>
        <span :class="['m-acc-metrics-value', m.tone && `m-acc-metrics-value--${m.tone}`]">{{ m.value }}</span>
      </div>
    </div>
    <div v-if="expanded" class="m-acc-body">
      <slot />
    </div>
  </section>
</template>

<script setup>
defineProps({
  icon: { type: String, default: "" },
  iconBg: { type: String, default: "bg-[#2563eb]" },
  title: { type: String, required: true },
  statusText: { type: String, default: "" },
  statusTone: { type: String, default: "neutral" },
  snippet: { type: String, default: "" },
  metrics: { type: Array, default: () => [] },
  expanded: { type: Boolean, default: false }
});
defineEmits(["toggle"]);
</script>
