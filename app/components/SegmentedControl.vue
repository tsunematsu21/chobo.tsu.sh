<script setup lang="ts" generic="T extends string | number | boolean">
defineProps<{
  label: string;
  options: { value: T; label: string; disabled?: boolean; reason?: string }[];
}>();
const value = defineModel<T>({ required: true });
const group = useId();
</script>

<template>
  <fieldset
    class="chobo-segmented w-fit max-w-full min-w-0"
    :style="{ '--segment-count': options.length }"
  >
    <legend class="sr-only">{{ label }}</legend>
    <label
      v-for="option in options"
      :key="String(option.value)"
      class="chobo-segment-option"
      :title="option.reason || option.label"
      :data-selected="value === option.value"
      :data-disabled="!!option.disabled"
    >
      <input
        v-model="value"
        class="sr-only"
        type="radio"
        :name="group"
        :value="option.value"
        :disabled="option.disabled"
        :aria-label="option.label"
        :aria-description="option.reason || undefined"
      >
      <span>{{ option.label }}</span>
    </label>
  </fieldset>
</template>
