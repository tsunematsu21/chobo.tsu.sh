<script setup lang="ts">
defineProps<{ disabled?: boolean }>();
</script>
<template>
  <button type="button" class="ds-breakdown-row" :disabled="disabled">
    <slot />
  </button>
</template>
