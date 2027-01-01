<script setup lang="ts">
withDefaults(
  defineProps<{
    appearance?:
      | "text"
      | "primary"
      | "round"
      | "calendar"
      | "more"
      | "danger"
      | "disclosure";
    type?: "button" | "submit" | "reset";
    icon?: string;
    trailingIcon?: string;
    disabled?: boolean;
  }>(),
  { appearance: "text", type: "button" },
);
</script>
<template>
  <button
    :type="type"
    class="ds-button"
    :data-appearance="appearance"
    :disabled="disabled"
  >
    <UIcon v-if="icon" :name="icon" class="ds-icon" aria-hidden="true" />
    <slot />
    <UIcon
      v-if="trailingIcon"
      :name="trailingIcon"
      class="ds-icon"
      aria-hidden="true"
    />
  </button>
</template>
