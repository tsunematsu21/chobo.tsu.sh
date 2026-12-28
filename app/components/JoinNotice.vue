<script setup lang="ts">
defineProps<{ notices: string[] }>();
const confirmed = defineModel<boolean>({ required: true });
</script>
<template>
  <div v-if="notices.length" class="space-y-1">
    <p role="alert" class="text-warning">
      {{ notices.join("") }}二重計上にご注意ください。
    </p>
    <label
      class="flex min-h-11 items-center gap-2 rounded-lg px-2 py-2 text-sm hover:bg-muted/40"
      ><input
        v-model="confirmed"
        type="checkbox"
        class="size-4 shrink-0 accent-primary"
      >それでも連結する</label
    >
  </div>
</template>
