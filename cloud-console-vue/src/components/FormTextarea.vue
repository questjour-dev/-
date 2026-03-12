<script setup>
import { computed } from "vue";

const props = defineProps({
  modelValue: {
    type: [String, Number],
    default: ""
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
  rows: {
    type: Number,
    default: 4
  },
  disabled: {
    type: Boolean,
    default: false
  }
});

const emit = defineEmits(["update:modelValue"]);

const characterCount = computed(() => {
  return String(props.modelValue || "").length;
});

const hasMaxLength = computed(() => props.maxlength !== null);

function handleInput(event) {
  emit("update:modelValue", event.target.value);
}
</script>

<template>
  <div class="tj-textarea-wrapper">
    <label v-if="label" class="tj-textarea-label">{{ label }}</label>
    <textarea
      class="tj-textarea-enhanced"
      :value="modelValue"
      :placeholder="placeholder"
      :maxlength="maxlength"
      :rows="rows"
      :disabled="disabled"
      @input="handleInput"
    />
    <div v-if="hasMaxLength" class="tj-textarea-counter">
      <span :class="{ 'tj-textarea-counter--warning': hasMaxLength && characterCount >= maxlength }">
        {{ characterCount }} / {{ maxlength }}
      </span>
    </div>
  </div>
</template>

<style scoped>
.tj-textarea-wrapper {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.tj-textarea-label {
  font-size: 12px;
  font-weight: 800;
  color: var(--tj-text-soft, #5d6b82);
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.tj-textarea-enhanced {
  width: 100%;
  min-height: 100px;
  padding: 10px 12px;
  border: 1px solid var(--tj-line, #dbe3ee);
  border-radius: var(--tj-radius-control, 8px);
  background: var(--tj-surface-soft, #f8fbff);
  font-size: 14px;
  font-family: inherit;
  line-height: 1.6;
  color: var(--tj-text, #142033);
  resize: vertical;
  transition: border-color 0.15s ease, box-shadow 0.15s ease, background-color 0.15s ease;
}

.tj-textarea-enhanced:focus {
  outline: none;
  border-color: var(--tj-accent, #3b63ff);
  background: var(--tj-surface, #ffffff);
  box-shadow: var(--tj-focus-ring, 0 0 0 3px rgba(59, 99, 255, 0.14));
}

.tj-textarea-enhanced:disabled {
  opacity: 0.5;
  cursor: not-allowed;
  background: var(--tj-surface-muted, #f2f5fa);
}

.tj-textarea-counter {
  font-size: 12px;
  color: var(--tj-text-muted, #97a3b6);
  text-align: right;
}

.tj-textarea-counter--warning {
  color: var(--tj-warning, #d98b12);
  font-weight: 500;
}
</style>
