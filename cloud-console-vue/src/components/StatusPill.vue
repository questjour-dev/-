<template>
  <span :class="['tj-badge', toneClass]">
    {{ label }}
  </span>
</template>

<script setup>
import { computed } from "vue";

const props = defineProps({
  label: {
    type: String,
    required: true
  },
  tone: {
    type: String,
    default: "neutral"
  }
});

const toneMap = {
  success: "tj-badge--success",
  online: "tj-badge--online",
  info: "tj-badge--info",
  warning: "tj-badge--warning",
  warn: "tj-badge--warning",
  pending: "tj-badge--pending",
  danger: "tj-badge--danger",
  error: "tj-badge--danger",
  offline: "tj-badge--offline",
  neutral: "tj-badge--neutral",
  muted: "tj-badge--neutral"
};

const toneClass = computed(() => {
  return toneMap[props.tone] || "tj-badge--neutral";
});
</script>
