<script setup>
import { ref, computed } from "vue";

const props = defineProps({
  message: {
    type: String,
    required: true
  },
  type: {
    type: String,
    default: "info",
    validator: (v) => ["success", "warning", "error", "danger", "info", "neutral"].includes(v)
  },
  duration: {
    type: Number,
    default: 3000
  }
});

const emit = defineEmits(["close"]);

const visible = ref(true);

const normalizedType = computed(() => {
  if (props.type === "error") {
    return "danger";
  }

  return props.type;
});

const iconPath = computed(() => {
  const icons = {
    success: "M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z",
    warning: "M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z",
    danger: "M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z",
    info: "M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
    neutral: "M12 8h.01M11 12h2v5h-2zM21 12a9 9 0 11-18 0 9 9 0 0118 0z"
  };
  return icons[normalizedType.value];
});

const iconColor = computed(() => {
  const colors = {
    success: "var(--tj-success, #1ea971)",
    warning: "var(--tj-warning, #d98b12)",
    danger: "var(--tj-danger, #dc4c64)",
    info: "var(--tj-info, #2d77ff)",
    neutral: "var(--tj-text-soft, #5d6b82)"
  };
  return colors[normalizedType.value];
});

if (props.duration > 0) {
  setTimeout(() => {
    visible.value = false;
    emit("close");
  }, props.duration);
}

function handleClose() {
  visible.value = false;
  emit("close");
}
</script>

<template>
  <Transition name="toast">
    <div v-if="visible" :class="['tj-toast', `tj-toast--${normalizedType}`]" role="alert">
      <svg class="tj-toast-icon" viewBox="0 0 24 24" aria-hidden="true">
        <path :d="iconPath" fill="none" :stroke="iconColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
      <span class="tj-toast-message">{{ message }}</span>
      <button class="tj-toast-close" type="button" aria-label="关闭提示" @click="handleClose">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 18L18 6M6 6l12 12" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </button>
    </div>
  </Transition>
</template>

<style scoped>
.tj-toast {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: min(300px, calc(100vw - 40px));
  max-width: min(420px, calc(100vw - 32px));
  padding: 12px 14px 12px 16px;
  border-radius: 12px;
  border: 1px solid rgba(219, 227, 238, 0.96);
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.99) 0%, rgba(247, 250, 255, 0.98) 100%);
  box-shadow: 0 16px 36px rgba(15, 23, 42, 0.14);
  overflow: hidden;
}

.tj-toast::before {
  content: "";
  position: absolute;
  inset: 0 auto 0 0;
  width: 4px;
  background: var(--toast-accent, var(--tj-info, #2d77ff));
}

.tj-toast--success {
  --toast-accent: var(--tj-success, #1ea971);
}

.tj-toast--warning {
  --toast-accent: var(--tj-warning, #d98b12);
}

.tj-toast--danger {
  --toast-accent: var(--tj-danger, #dc4c64);
}

.tj-toast--info {
  --toast-accent: var(--tj-info, #2d77ff);
}

.tj-toast--neutral {
  --toast-accent: var(--tj-text-soft, #5d6b82);
}

.tj-toast-icon {
  width: 20px;
  height: 20px;
  flex-shrink: 0;
}

.tj-toast-message {
  flex: 1;
  font-size: 13px;
  line-height: 1.5;
  color: var(--tj-text, #142033);
}

.tj-toast-close {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border: none;
  border-radius: 4px;
  background: transparent;
  color: var(--tj-text-muted, #97a3b6);
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.tj-toast-close:hover {
  background: var(--tj-surface-soft, #f8fbff);
  color: var(--tj-text, #142033);
}

.tj-toast-close svg {
  width: 14px;
  height: 14px;
}

.toast-enter-active,
.toast-leave-active {
  transition: all 0.25s ease;
}

.toast-enter-from {
  opacity: 0;
  transform: translateY(-8px) scale(0.98);
}

.toast-leave-to {
  opacity: 0;
  transform: translateY(-8px) scale(0.98);
}
</style>
