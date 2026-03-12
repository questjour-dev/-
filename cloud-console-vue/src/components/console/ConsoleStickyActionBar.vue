<template>
  <div
    class="sticky bottom-3 z-30 rounded-2xl border border-slate-200/70 bg-white/97 px-3.5 py-3 shadow-[0_-2px_16px_rgba(15,23,42,0.06),0_10px_24px_rgba(15,23,42,0.12)] backdrop-blur-xl sm:rounded-[12px] sm:py-2.5 sm:shadow-[0_10px_24px_rgba(15,23,42,0.1)]"
    :style="{ paddingBottom: `max(12px, env(safe-area-inset-bottom, 0px))` }"
  >
    <div class="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-2">
      <div class="min-w-0 space-y-0.5">
        <p class="text-[13px] font-bold text-slate-900 sm:text-[12px] sm:font-semibold sm:text-slate-950">
          {{ title }}
        </p>
        <p v-if="description" class="text-[12px] leading-relaxed text-slate-500 sm:leading-[1.45]">
          {{ description }}
        </p>
      </div>

      <div class="flex w-full shrink-0 items-center gap-2.5 sm:w-auto">
        <slot />
      </div>
    </div>
  </div>
</template>

<script setup>
defineProps({
  title: {
    type: String,
    required: true
  },
  description: {
    type: String,
    default: ""
  }
});
</script>
