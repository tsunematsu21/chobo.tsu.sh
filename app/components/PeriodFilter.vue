<script setup lang="ts">
import { type defaults, type Range, rangeLabel } from "../utils/period";

const props = withDefaults(
  defineProps<{
    limits: ReturnType<typeof defaults>;
    showLabel?: boolean;
    toolbar?: boolean;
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
        content:
          'w-[min(92vw,28rem)] max-h-[min(75dvh,var(--reka-popper-available-height))] overflow-y-auto p-3 sm:p-4',
      }"
    >
      <UButton
        :block="!toolbar"
        :class="
          toolbar
            ? 'hig-toolbar-command hig-calendar-command'
            : 'min-h-10 justify-start'
        "
        color="neutral"
        :variant="toolbar ? 'ghost' : 'outline'"
        icon="i-lucide-calendar"
        :aria-label="`期間 ${rangeLabel(range)}`"
        ><span :class="toolbar ? 'hidden lg:inline' : ''"
          >{{ props.showLabel ? "期間　" : "" }}{{ rangeLabel(range) }}</span
        ></UButton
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
