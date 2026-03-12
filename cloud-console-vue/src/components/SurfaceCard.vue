<template>
  <article :class="['tj-card', cardClass]">
    <header v-if="hasHeader" :class="['tj-card-head', headClass]">
      <div>
        <p v-if="eyebrow" class="tj-eyebrow">
          {{ eyebrow }}
        </p>
        <h3 v-if="title" class="tj-card-title">
          {{ title }}
        </h3>
        <p v-if="description" class="tj-card-subtitle">
          {{ description }}
        </p>
      </div>

      <div v-if="$slots.actions" class="tj-card-actions">
        <slot name="actions" />
      </div>
    </header>

    <div :class="['tj-card-body', bodyClass]">
      <slot />
    </div>
  </article>
</template>

<script setup>
import { computed } from "vue";

const props = defineProps({
  title: {
    type: String,
    default: ""
  },
  description: {
    type: String,
    default: ""
  },
  eyebrow: {
    type: String,
    default: ""
  },
  cardClass: {
    type: [String, Array, Object],
    default: ""
  },
  headClass: {
    type: [String, Array, Object],
    default: ""
  },
  bodyClass: {
    type: [String, Array, Object],
    default: ""
  }
});

const hasHeader = computed(() => Boolean(props.eyebrow || props.title || props.description));
</script>
