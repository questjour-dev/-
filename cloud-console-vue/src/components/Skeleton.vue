<script setup>
defineProps({
  width: {
    type: String,
    default: "100%"
  },
  height: {
    type: String,
    default: "16px"
  },
  rounded: {
    type: String,
    default: "6px"
  },
  lines: {
    type: Number,
    default: 1
  }
});
</script>

<template>
  <div class="tj-skeleton" :style="{ width, height, borderRadius: rounded }">
    <div v-if="lines > 1" class="tj-skeleton-lines">
      <div
        v-for="i in lines"
        :key="i"
        class="tj-skeleton-line"
        :style="{ width: i === lines ? '60%' : '100%', height }"
      />
    </div>
  </div>
</template>

<style scoped>
.tj-skeleton {
  position: relative;
  overflow: hidden;
  background: var(--tj-surface-muted, #f2f5fa);
}

.tj-skeleton::after {
  content: "";
  position: absolute;
  inset: 0;
  background: linear-gradient(
    90deg,
    transparent,
    rgba(255, 255, 255, 0.4),
    transparent
  );
  animation: shimmer 1.5s infinite;
}

@keyframes shimmer {
  0% {
    transform: translateX(-100%);
  }
  100% {
    transform: translateX(100%);
  }
}

.tj-skeleton-lines {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.tj-skeleton-line {
  background: var(--tj-surface-muted, #f2f5fa);
  border-radius: inherit;
}
</style>
