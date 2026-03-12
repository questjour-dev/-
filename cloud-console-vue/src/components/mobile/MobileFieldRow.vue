<template>
  <label class="m-field">
    <span class="m-field-label">{{ label }}</span>
    <div class="m-field-wrap">
      <textarea
        v-if="type === 'textarea'"
        class="m-input m-input--textarea"
        :value="modelValue"
        :placeholder="placeholder"
        :rows="rows"
        @input="$emit('update:modelValue', $event.target.value)"
      />
      <select
        v-else-if="type === 'select'"
        class="m-input m-input--select"
        :value="modelValue"
        @change="$emit('update:modelValue', $event.target.value)"
      >
        <slot />
      </select>
      <input
        v-else
        class="m-input"
        :type="secret && !revealed ? 'password' : 'text'"
        :value="modelValue"
        :placeholder="placeholder"
        :readonly="readonly"
        @input="$emit('update:modelValue', $event.target.value)"
      />
      <div v-if="secret || copyable" class="m-field-actions">
        <button v-if="secret" class="m-field-icon-btn" type="button" @click="revealed = !revealed" aria-label="Toggle visibility">
          <svg class="h-[18px] w-[18px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5">
            <template v-if="!revealed">
              <path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              <path stroke-linecap="round" stroke-linejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
            </template>
            <path v-else stroke-linecap="round" stroke-linejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
          </svg>
        </button>
        <button v-if="copyable" class="m-field-icon-btn" type="button" @click="handleCopy" aria-label="Copy">
          <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>
        </button>
      </div>
    </div>
  </label>
</template>

<script setup>
import { ref } from "vue";

const props = defineProps({
  label: { type: String, required: true },
  type: { type: String, default: "text" },
  modelValue: { type: [String, Number], default: "" },
  placeholder: { type: String, default: "" },
  secret: { type: Boolean, default: false },
  copyable: { type: Boolean, default: false },
  readonly: { type: Boolean, default: false },
  rows: { type: [String, Number], default: 3 }
});
defineEmits(["update:modelValue"]);

const revealed = ref(false);

function handleCopy() {
  if (!navigator.clipboard?.writeText) return;
  navigator.clipboard.writeText(String(props.modelValue || ""));
}
</script>
