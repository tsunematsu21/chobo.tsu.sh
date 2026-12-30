<script setup lang="ts">
defineProps<{ label: string }>();
const emit = defineEmits<{ back: [] }>();
</script>

<template>
  <div
    class="chobo-context-bar sticky top-0 lg:top-[4.5rem] z-20 -mt-1 flex items-center bg-[var(--chobo-paper)] py-2 border-b border-muted"
  >
    <UButton
      icon="i-lucide-chevron-left"
      variant="ghost"
      class="min-h-11"
      @click="emit('back')"
    >
      {{ label }}
    </UButton>
  </div>
</template>
