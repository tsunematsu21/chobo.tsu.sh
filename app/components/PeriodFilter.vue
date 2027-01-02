<script setup lang="ts">
import { sameRange } from "../utils/edit-state";
import {
  type defaults,
  type Range,
  rangeLabel,
  shift,
  singleMonth,
  yearRange,
} from "../utils/period";

const props = withDefaults(
  defineProps<{
    limits: ReturnType<typeof defaults>;
    showLabel?: boolean;
    toolbar?: boolean;
    iconOnly?: boolean;
    presets?: boolean;
  }>(),
  { showLabel: true },
);
const range = defineModel<Range>("range", { required: true });
const open = ref(false);
const now = new Date();
const current = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
const choices = computed(() => [
  { value: "current", label: "今月", range: singleMonth(current) },
  { value: "previous", label: "先月", range: singleMonth(shift(current, -1)) },
  { value: "year", label: "今年", range: yearRange(current.slice(0, 4)) },
  {
    value: "last-year",
    label: "去年",
    range: yearRange(String(now.getFullYear() - 1)),
  },
  { value: "all", label: "全期間", range: props.limits.all },
]);
const periodMode = computed({
  get: () =>
    range.value.all
      ? "all"
      : (choices.value.find(
          (choice) => !choice.range.all && sameRange(choice.range, range.value),
        )?.value ?? "custom"),
  set: (value: string) => {
    const choice = choices.value.find((item) => item.value === value);
    if (choice) range.value = { ...choice.range };
  },
});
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
  <div class="min-w-0" :class="{ 'ds-period-presets': presets }">
    <DesignSegments
      v-if="presets"
      v-model="periodMode"
      label="表示期間"
      :options="choices"
    />
    <UPopover
      v-model:open="open"
      :modal="false"
      :content="popoverContent"
      :ui="{
        content: 'ds-period-popover',
      }"
    >
      <DesignButton
        v-if="iconOnly || presets"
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
    <p v-if="presets && periodMode === 'custom'" class="ds-selected-period">
      {{ rangeLabel(range) }}
    </p>
  </div>
</template>
