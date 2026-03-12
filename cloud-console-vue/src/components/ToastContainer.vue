<script setup>
import Toast from "./Toast.vue";
import { useToast } from "@/composables/useToast";

const { toasts, removeToast } = useToast();
</script>

<template>
  <Teleport to="body">
    <div class="tj-toast-container" aria-live="polite">
      <TransitionGroup name="toast-group">
        <Toast
          v-for="t in toasts"
          :key="t.id"
          :message="t.message"
          :type="t.type"
          :duration="t.duration"
          @close="removeToast(t.id)"
        />
      </TransitionGroup>
    </div>
  </Teleport>
</template>

<style scoped>
.tj-toast-container {
  position: fixed;
  top: max(16px, var(--tj-safe-area-top, 0px));
  left: 50%;
  transform: translateX(-50%);
  z-index: 9999;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  pointer-events: none;
  width: max-content;
  max-width: calc(100vw - 24px);
}

.tj-toast-container > * {
  pointer-events: auto;
}

.toast-group-enter-active,
.toast-group-leave-active {
  transition: all 0.25s ease;
}

.toast-group-enter-from {
  opacity: 0;
  transform: translateY(-12px) scale(0.96);
}

.toast-group-leave-to {
  opacity: 0;
  transform: translateY(-12px) scale(0.96);
}

.toast-group-move {
  transition: transform 0.25s ease;
}
</style>
