<template>
  <section
    :class="[
      'min-w-0 overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-sm sm:rounded-[14px] sm:shadow-[0_8px_22px_rgba(15,23,42,0.04)]',
      padded ? 'p-3 sm:p-3.5' : ''
    ]"
  >
    <header
      v-if="eyebrow || title || description || $slots.actions"
      class="flex flex-col gap-2 border-b border-slate-200/70 pb-2.5 sm:flex-row sm:items-start sm:justify-between"
    >
      <div class="min-w-0 space-y-1">
        <p v-if="eyebrow" class="hidden text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400 sm:block">
          {{ eyebrow }}
        </p>
        <div class="space-y-0.5">
          <h2 v-if="title" class="text-[15px] font-bold text-slate-900 sm:font-semibold sm:text-slate-950">
            {{ title }}
          </h2>
          <p v-if="description" class="max-w-2xl text-[12px] leading-relaxed text-slate-500 sm:leading-[1.45]">
            {{ description }}
          </p>
        </div>
      </div>

      <div v-if="$slots.actions" class="flex shrink-0 items-center gap-2">
        <slot name="actions" />
      </div>
    </header>

    <div :class="[eyebrow || title || description || $slots.actions ? 'pt-3' : '']">
      <slot />
    </div>
  </section>
</template>

<script setup>
defineProps({
  eyebrow: {
    type: String,
    default: ""
  },
  title: {
    type: String,
    default: ""
  },
  description: {
    type: String,
    default: ""
  },
  padded: {
    type: Boolean,
    default: true
  }
});
</script>
