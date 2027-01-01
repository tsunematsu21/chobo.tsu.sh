<script setup lang="ts">
defineProps<{ label: string; removeLabel?: string }>();
const emit = defineEmits<{ remove: [] }>();
</script>
<template>
  <span class="ds-chip">
    <span class="ds-chip-label">{{ label }}</span>
    <DesignButton
      appearance="round"
      icon="i-lucide-x"
      :aria-label="removeLabel ?? label + 'を解除'"
      @click="emit('remove')"
    />
  </span>
</template>
