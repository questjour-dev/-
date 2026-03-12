<template>
  <div class="m-toggle-row">
    <span class="m-toggle-label">{{ label }}</span>
    <button class="m-toggle" type="button" role="switch" :aria-checked="modelValue" @click="$emit('update:modelValue', !modelValue)">
      <span :class="['m-toggle-track', modelValue && 'is-on']"><span class="m-toggle-thumb" /></span>
    </button>
  </div>
</template>

<script setup>
defineProps({
  label: { type: String, required: true },
  modelValue: { type: Boolean, default: false }
});
defineEmits(["update:modelValue"]);
</script>
