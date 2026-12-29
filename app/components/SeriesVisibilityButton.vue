<script setup lang="ts">
defineProps<{ label: string }>();
const visible = defineModel<boolean>({ required: true });
</script>

<template>
  <UTooltip :text="visible ? '非表示にする' : '表示する'" :delay-duration="250">
    <UButton
      type="button"
      variant="ghost"
      color="neutral"
      :icon="visible ? 'i-lucide-eye' : 'i-lucide-eye-off'"
      class="size-11 justify-center p-0"
      :class="{ 'text-muted': !visible }"
      :aria-label="`${label}を表示`"
      :aria-pressed="visible"
      @click="visible = !visible"
    />
  </UTooltip>
</template>
