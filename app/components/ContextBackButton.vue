<script setup lang="ts">
defineProps<{ label: string }>();
const emit = defineEmits<{ back: [] }>();
</script>

<template>
  <div
    class="sticky top-0 lg:top-[4.5rem] z-20 -mt-1 flex items-center bg-[var(--chobo-paper)] py-2 border-b border-default"
  >
    <UButton icon="i-lucide-arrow-left" class="min-h-11" @click="emit('back')">
      {{ label }}
    </UButton>
  </div>
</template>
