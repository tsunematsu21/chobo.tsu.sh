<script setup lang="ts">
import {
  type defaults,
  type Range,
  rangeLabel,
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
const today = new Date().getFullYear();
const extract = (value: string) => Number(value.slice(0, 4)) || today;
const year = ref(extract(props.range.end || props.limits.latest));
const minYear = computed(() =>
  Math.min(today, extract(props.limits.all.start), extract(props.range.start)),
);
const maxYear = computed(() =>
  Math.max(today, extract(props.limits.all.end), extract(props.range.end)),
);
const draft = ref<Range>({ ...props.range });
const picking = ref(false);
watch(draft, (value) => {
  if (props.embedded) emit("change", { ...value });
});
const months = computed(() =>
  Array.from(
    { length: 12 },
    (_, index) => `${year.value}-${String(index + 1).padStart(2, "0")}`,
  ),
);
function pick(month: string) {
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
  !draft.value.all && draft.value.start <= month && month <= draft.value.end;
function apply() {
  if (validRange(draft.value)) emit("apply", { ...draft.value });
}
</script>
<template>
  <div class="ds-period-picker" :class="{ 'ds-period-embedded': embedded }">
    <DesignPanelHeader
      v-if="!embedded"
      title="期間を指定"
      :heading-id="headingId"
      apply
      :disabled="!validRange(draft)"
      @close="emit('cancel')"
      @apply="apply"
    />
    <div class="ds-month-heading">
      <DesignButton
        appearance="round"
        icon="i-lucide-chevron-left"
        aria-label="前年"
        :disabled="year <= minYear"
        @click="year--"
      />
      <strong>{{ year }}年</strong>
      <DesignButton
        appearance="round"
        icon="i-lucide-chevron-right"
        aria-label="翌年"
        :disabled="year >= maxYear"
        @click="year++"
      />
    </div>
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
          'ds-month-left': selected(month) && i % 3 > 0 && month > draft.start,
          'ds-month-right': selected(month) && i % 3 < 2 && month < draft.end,
        }"
        :aria-label="`${year}年${i + 1}月`"
        :aria-pressed="selected(month)"
        @click="pick(month)"
      >
        {{ i + 1 }}月
      </button>
    </div>
    <p class="ds-note ds-period-summary" aria-live="polite">
      {{ picking ? "終了月を選択 · " + draft.start : rangeLabel(draft) }}
    </p>
    <DesignButton :aria-pressed="!!draft.all" @click="all">全期間</DesignButton>
  </div>
</template>
