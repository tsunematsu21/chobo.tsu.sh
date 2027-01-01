<script setup lang="ts">
import { type defaults, type Range, rangeLabel } from "../utils/period";

const props = withDefaults(
  defineProps<{
    limits: ReturnType<typeof defaults>;
    showLabel?: boolean;
    toolbar?: boolean;
    iconOnly?: boolean;
  }>(),
  { showLabel: true },
);
const range = defineModel<Range>("range", { required: true });
const open = ref(false);
const popoverContent = computed(() => ({
  align: props.toolbar ? ("end" as const) : ("start" as const),
  collisionPadding: 8,
  "aria-label": "期間を選ぶ",
}));
function apply(next: Range) {
  range.value = next;
  open.value = false;
}
</script>
<template>
  <div class="min-w-0">
    <UPopover
      v-model:open="open"
      :modal="false"
      :content="popoverContent"
      :ui="{
        content: 'ds-period-popover',
      }"
    >
      <DesignButton
        v-if="iconOnly"
        appearance="calendar"
        icon="i-lucide-calendar"
        aria-label="期間を指定"
        :title="rangeLabel(range)"
      />
      <DesignButton
        v-else
        class="ds-period-trigger"
        icon="i-lucide-calendar"
        trailing-icon="i-lucide-chevron-right"
        :aria-label="`期間 ${rangeLabel(range)}`"
        >{{ props.showLabel ? "期間　" : "" }}{{
          rangeLabel(range)
        }}</DesignButton
      >
      <template #content>
        <PeriodPicker
          v-if="open"
          :range="range"
          :limits="limits"
          @apply="apply"
          @cancel="open = false"
        />
      </template>
    </UPopover>
  </div>
</template>
