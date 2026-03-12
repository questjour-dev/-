<template>
  <transition
    enter-active-class="transition duration-200 ease-out"
    enter-from-class="opacity-0"
    enter-to-class="opacity-100"
    leave-active-class="transition duration-150 ease-in"
    leave-from-class="opacity-100"
    leave-to-class="opacity-0"
  >
    <div v-if="open" class="fixed inset-0 z-[120]">
      <button
        class="absolute inset-0 bg-slate-950/35 backdrop-blur-[2px]"
        type="button"
        aria-label="关闭抽屉"
        @click="$emit('close')"
      />

      <div class="absolute inset-0 flex items-end justify-end md:items-stretch">
        <transition
          enter-active-class="transition duration-200 ease-out"
          enter-from-class="translate-y-6 opacity-0 md:translate-x-8 md:translate-y-0"
          enter-to-class="translate-y-0 opacity-100 md:translate-x-0"
          leave-active-class="transition duration-150 ease-in"
          leave-from-class="translate-y-0 opacity-100 md:translate-x-0"
          leave-to-class="translate-y-6 opacity-0 md:translate-x-8 md:translate-y-0"
        >
          <section
            v-if="open"
            class="relative flex h-[92vh] w-full flex-col rounded-t-[28px] bg-[#f4f8fc] shadow-[0_24px_60px_rgba(15,23,42,0.24)] md:h-full md:max-w-[760px] md:rounded-none md:rounded-l-[32px]"
          >
            <header class="flex items-start justify-between gap-4 border-b border-slate-200 bg-white px-5 py-4 md:px-6">
              <div class="min-w-0 space-y-1">
                <p v-if="eyebrow" class="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">
                  {{ eyebrow }}
                </p>
                <h2 class="truncate text-lg font-semibold text-slate-950 sm:text-xl">
                  {{ title }}
                </h2>
                <p v-if="description" class="text-sm leading-6 text-slate-500">
                  {{ description }}
                </p>
              </div>

              <button
                class="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 text-slate-500 transition hover:border-slate-300 hover:bg-white hover:text-slate-900"
                type="button"
                @click="$emit('close')"
              >
                <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M6 6l12 12M18 6 6 18" />
                </svg>
              </button>
            </header>

            <div class="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-5 md:px-6">
              <slot />
            </div>
          </section>
        </transition>
      </div>
    </div>
  </transition>
</template>

<script setup>
defineProps({
  open: {
    type: Boolean,
    default: false
  },
  eyebrow: {
    type: String,
    default: ""
  },
  title: {
    type: String,
    required: true
  },
  description: {
    type: String,
    default: ""
  }
});

defineEmits(["close"]);
</script>
