<script setup lang="ts">
defineProps<{
  title: string;
  headingId?: string;
  back?: boolean;
  apply?: boolean;
  disabled?: boolean;
  centerOnly?: boolean;
}>();
const emit = defineEmits<{ close: []; apply: [] }>();
</script>
<template>
  <header :class="centerOnly ? 'flex justify-center' : 'ds-panel-header'">
    <DesignButton
      v-if="!centerOnly"
      appearance="round"
      :icon="back ? 'i-lucide-chevron-left' : 'i-lucide-x'"
      :aria-label="back ? '戻る' : '閉じる'"
      @click="emit('close')"
    />
    <slot name="center">
      <h2 :id="headingId" class="ds-section-title">{{ title }}</h2>
    </slot>
    <DesignButton
      v-if="apply && !centerOnly"
      appearance="round"
      icon="i-lucide-check"
      aria-label="適用"
      class="ds-apply"
      :disabled="disabled"
      @click="emit('apply')"
    />
    <span v-else-if="!centerOnly"></span>
  </header>
</template>
