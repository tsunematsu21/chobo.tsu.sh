<script setup lang="ts">
const props = defineProps<{ label: string; secondary?: boolean }>();
// Split the display string only. The original account stays with the caller.
const start = computed(() => {
  const index = props.label.lastIndexOf(" · ");
  return index < 0 ? 0 : index + 3;
});
</script>

<template>
  <span
    ><span
      v-if="start"
      class="text-muted font-normal"
      :class="{ 'text-xs': !secondary }"
      >{{
        label.slice(0, start)
      }}</span
    ><span :class="secondary ? 'text-toned' : 'font-medium text-highlighted'">{{
      label.slice(start)
    }}</span></span
  >
</template>
