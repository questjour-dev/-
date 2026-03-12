<script setup>
import { computed, ref } from "vue";

const props = defineProps({
  modelValue: {
    type: [String, Number],
    default: ""
  },
  type: {
    type: String,
    default: "text"
  },
  placeholder: {
    type: String,
    default: ""
  },
  label: {
    type: String,
    default: ""
  },
  maxlength: {
    type: Number,
    default: null
  },
  showCount: {
    type: Boolean,
    default: false
  },
  disabled: {
    type: Boolean,
    default: false
  }
});

const emit = defineEmits(["update:modelValue"]);

const inputType = ref(props.type);
const isPasswordVisible = ref(false);

const characterCount = computed(() => {
  return String(props.modelValue || "").length;
});

const hasMaxLength = computed(() => props.maxlength !== null);

function togglePasswordVisibility() {
  isPasswordVisible.value = !isPasswordVisible.value;
  inputType.value = isPasswordVisible.value ? "text" : "password";
}

function handleInput(event) {
  emit("update:modelValue", event.target.value);
}
</script>

<template>
  <div :class="['tj-input-wrapper', { 'tj-input-wrapper--focused': modelValue }]">
    <label v-if="label" class="tj-input-label">{{ label }}</label>
    <div class="tj-input-container">
      <input
        class="tj-input-enhanced"
        :type="type === 'password' ? inputType : type"
        :value="modelValue"
        :placeholder="placeholder"
        :maxlength="maxlength"
        :disabled="disabled"
        @input="handleInput"
      />
      <button
        v-if="type === 'password'"
        class="tj-input-toggle"
        type="button"
        :aria-label="isPasswordVisible ? '隐藏密码' : '显示密码'"
        @click="togglePasswordVisibility"
      >
        <svg v-if="isPasswordVisible" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
        <svg v-else viewBox="0 0 24 24" aria-hidden="true">
          <path d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" fill="none" stroke="currentColor" stroke-width="1.5"/>
          <path d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </button>
    </div>
    <div v-if="showCount || hasMaxLength" class="tj-input-counter">
      <span :class="{ 'tj-input-counter--warning': hasMaxLength && characterCount >= maxlength }">
        {{ characterCount }}{{ hasMaxLength ? ` / ${maxlength}` : "" }}
      </span>
    </div>
  </div>
</template>

<style scoped>
.tj-input-wrapper {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.tj-input-label {
  font-size: 12px;
  font-weight: 800;
  color: var(--tj-text-soft, #5d6b82);
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.tj-input-container {
  position: relative;
  display: flex;
  align-items: center;
}

.tj-input-enhanced {
  width: 100%;
  padding: 10px 12px;
  border: 1px solid var(--tj-line, #dbe3ee);
  border-radius: var(--tj-radius-control, 8px);
  background: var(--tj-surface-soft, #f8fbff);
  font-size: 14px;
  color: var(--tj-text, #142033);
  transition: border-color 0.15s ease, box-shadow 0.15s ease, background-color 0.15s ease;
}

.tj-input-enhanced:focus {
  outline: none;
  border-color: var(--tj-accent, #3b63ff);
  background: var(--tj-surface, #ffffff);
  box-shadow: var(--tj-focus-ring, 0 0 0 3px rgba(59, 99, 255, 0.14));
}

.tj-input-enhanced:disabled {
  opacity: 0.5;
  cursor: not-allowed;
  background: var(--tj-surface-muted, #f2f5fa);
}

.tj-input-toggle {
  position: absolute;
  right: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: none;
  border-radius: 4px;
  background: transparent;
  color: var(--tj-text-muted, #97a3b6);
  cursor: pointer;
  transition: color 0.15s ease, background-color 0.15s ease;
}

.tj-input-toggle:hover {
  color: var(--tj-text, #142033);
  background: var(--tj-surface-soft, #f8fbff);
}

.tj-input-toggle svg {
  width: 18px;
  height: 18px;
}

.tj-input-counter {
  font-size: 12px;
  color: var(--tj-text-muted, #97a3b6);
  text-align: right;
}

.tj-input-counter--warning {
  color: var(--tj-warning, #d98b12);
  font-weight: 500;
}
</style>
