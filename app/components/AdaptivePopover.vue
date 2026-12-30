<script setup lang="ts">
import type { PopoverProps } from "@nuxt/ui";

const props = defineProps<{
  title: string;
  content?: PopoverProps["content"];
  ui?: PopoverProps["ui"];
}>();
const open = defineModel<boolean>("open", { default: false });
const contentProps = computed(() => ({
  collisionPadding: 8,
  sideOffset: 6,
  ...props.content,
  "aria-label": props.title,
}));
function close() {
  open.value = false;
}
</script>

<template>
  <UPopover v-model:open="open" :modal="false" :content="contentProps" :ui="ui">
    <slot />
    <template #content>
      <fieldset :aria-label="title" class="min-w-0">
        <slot name="content" :close="close" />
      </fieldset>
    </template>
  </UPopover>
</template>
