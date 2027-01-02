<script setup lang="ts">
import {
  type defaults,
  initialPickerYear,
  type Range,
  rangeLabel,
  selectableMonth,
  selectableYears,
  shift,
  validRange,
} from "../utils/period";

const props = defineProps<{
  limits: ReturnType<typeof defaults>;
  range: Range;
  headingId?: string;
  embedded?: boolean;
}>();
const emit = defineEmits<{
  apply: [range: Range];
  cancel: [];
  change: [range: Range];
}>();
const years = computed(() => selectableYears(props.limits.all));
const yearOptions = computed(() =>
  years.value.map((value) => ({ value, label: `${value}年` })),
);
const year = ref(initialPickerYear(props.range, props.limits.all));
const enabled = (month: string) => selectableMonth(month, props.limits.all);
const draft = ref<Range>({ ...props.range });
const picking = ref(false);
const outside = computed(
  () =>
    !draft.value.all &&
    (!enabled(draft.value.start) || !enabled(draft.value.end)),
);
watch(draft, (value) => {
  if (props.embedded) emit("change", { ...value });
});
const months = computed(() =>
  years.value.length
    ? Array.from(
        { length: 12 },
        (_, index) =>
          `${String(year.value).padStart(4, "0")}-${String(index + 1).padStart(2, "0")}`,
      )
    : [],
);
function pick(month: string) {
  if (!enabled(month)) return;
  if (!picking.value) {
    draft.value = { start: month, end: month };
    picking.value = true;
    return;
  }
  draft.value = {
    start: month < draft.value.start ? month : draft.value.start,
    end: month > draft.value.start ? month : draft.value.start,
  };
  picking.value = false;
}
function all() {
  draft.value = { ...props.limits.all };
  picking.value = false;
}
const selected = (month: string) =>
  !draft.value.all &&
  enabled(month) &&
  draft.value.start <= month &&
  month <= draft.value.end;
function apply() {
  if (validRange(draft.value)) emit("apply", { ...draft.value });
}
</script>
<template>
  <div class="ds-period-picker" :class="{ 'ds-period-embedded': embedded }">
    <DesignPanelHeader
      :center-only="embedded"
      title="期間を指定"
      :heading-id="headingId"
      apply
      :disabled="!validRange(draft)"
      @close="emit('cancel')"
      @apply="apply"
    >
      <template #center>
        <div class="flex justify-center items-center min-w-0">
          <h2 v-if="!embedded" :id="headingId" class="sr-only">期間を指定</h2>
          <USelect
            v-if="years.length > 1"
            v-model="year"
            :items="yearOptions"
            aria-label="年"
            class="min-h-10 max-w-full"
          />
          <strong v-else-if="years.length">{{ year }}年</strong>
        </div>
      </template>
    </DesignPanelHeader>
    <div class="ds-month-grid">
      <button
        v-for="(month, i) in months"
        :key="month"
        type="button"
        class="ds-month-cell"
        :class="{
          'ds-month-edge':
            selected(month) && (month === draft.start || month === draft.end),
          'ds-month-range':
            selected(month) && month !== draft.start && month !== draft.end,
          'ds-month-left':
            selected(month) && i % 3 > 0 && selected(shift(month, -1)),
          'ds-month-right':
            selected(month) && i % 3 < 2 && selected(shift(month, 1)),
        }"
        :aria-label="`${year}年${i + 1}月`"
        :aria-pressed="selected(month)"
        :disabled="!enabled(month)"
        @click="pick(month)"
      >
        {{ i + 1 }}月
      </button>
    </div>
    <p v-if="!years.length" class="ds-note ds-period-summary">記録なし</p>
    <p class="ds-note ds-period-summary" aria-live="polite">
      {{ picking ? "終了月を選択 · " + draft.start : rangeLabel(draft) }}
    </p>
    <p v-if="years.length && outside" class="ds-note ds-period-summary">
      現在の期間は記録範囲外の月を含みます。月を選択すると期間を変更します。
    </p>
    <DesignButton
      :aria-pressed="!!draft.all"
      :disabled="!years.length"
      @click="all"
      >全期間</DesignButton
    >
  </div>
</template>
