<script setup lang="ts" generic="T extends string | number | boolean">
defineProps<{
  label: string;
  options: {
    value: T;
    label: string;
    disabled?: boolean;
    reason?: string;
    icon?: string;
  }[];
}>();
const value = defineModel<T>({ required: true });
</script>
<template>
  <fieldset class="ds-segments">
    <legend class="sr-only">{{ label }}</legend>
    <button
      v-for="option in options"
      :key="String(option.value)"
      type="button"
      class="ds-segment"
      :aria-pressed="value === option.value"
      :disabled="option.disabled"
      :title="option.reason || option.label"
      @click="value = option.value"
    >
      <UIcon
        v-if="option.icon"
        :name="option.icon"
        class="ds-icon"
        aria-hidden="true"
      />
      {{ option.label }}
    </button>
  </fieldset>
</template>
