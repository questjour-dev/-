<template>
  <article class="m-metric">
    <div :class="['m-metric-accent', accent || 'bg-blue-500']" />
    <p class="m-metric-label">{{ label }}</p>
    <p class="m-metric-value">{{ value }}</p>
    <p v-if="sub" class="m-metric-sub">{{ sub }}</p>
  </article>
</template>

<script setup>
defineProps({
  label: { type: String, required: true },
  value: { type: [String, Number], required: true },
  sub: { type: String, default: "" },
  accent: { type: String, default: "" }
});
</script>
