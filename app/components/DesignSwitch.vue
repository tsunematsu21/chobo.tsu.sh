<script setup lang="ts">
defineProps<{ label: string; description?: string; icon?: string }>();
const value = defineModel<boolean>({ required: true });
</script>
<template>
  <label class="ds-switch-row">
    <UIcon v-if="icon" :name="icon" class="ds-icon" aria-hidden="true" />
    <span class="ds-rank-label"
      ><strong>{{ label }}</strong
      ><small v-if="description">{{ description }}</small></span
    >
    <input
      v-model="value"
      type="checkbox"
      role="switch"
      :aria-checked="value"
      :aria-label="label"
      class="ds-switch"
    >
  </label>
</template>
