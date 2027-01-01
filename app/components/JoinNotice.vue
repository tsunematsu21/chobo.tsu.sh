<script setup lang="ts">
defineProps<{ notices: string[] }>();
const confirmed = defineModel<boolean>({ required: true });
</script>
<template>
  <div v-if="notices.length" class="ds-stack-tight">
    <p role="alert" class="ds-warning">
      {{ notices.join("") }}二重計上にご注意ください。
    </p>
    <label class="ds-file-choice ds-text-sm"
      ><input
        v-model="confirmed"
        type="checkbox"
        class="ds-check-input"
      >それでも連結する</label
    >
  </div>
</template>
