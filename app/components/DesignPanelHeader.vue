<script setup lang="ts">
defineProps<{
  title: string;
  headingId?: string;
  back?: boolean;
  apply?: boolean;
  disabled?: boolean;
}>();
const emit = defineEmits<{ close: []; apply: [] }>();
</script>
<template>
  <header class="ds-panel-header">
    <DesignButton
      appearance="round"
      :icon="back ? 'i-lucide-chevron-left' : 'i-lucide-x'"
      :aria-label="back ? '戻る' : '閉じる'"
      @click="emit('close')"
    />
    <h2 :id="headingId" class="ds-section-title">{{ title }}</h2>
    <DesignButton
      v-if="apply"
      appearance="round"
      icon="i-lucide-check"
      aria-label="適用"
      class="ds-apply"
      :disabled="disabled"
      @click="emit('apply')"
    />
    <span v-else></span>
  </header>
</template>
