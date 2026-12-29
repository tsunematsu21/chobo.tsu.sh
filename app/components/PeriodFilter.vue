<script setup lang="ts">
import {
  type defaults,
  type Range,
  rangeLabel,
  singleMonth,
  validRange,
  yearRange,
} from "../utils/period";
import { uiCopy } from "../utils/ui-copy";

const props = withDefaults(
  defineProps<{
    limits: ReturnType<typeof defaults>;
    showLabel?: boolean;
  }>(),
  { showLabel: true },
);
const range = defineModel<Range>("range", { required: true });
const dialog = ref<HTMLDialogElement>();
const draft = ref<Range>({ start: "", end: "" });
const picker = ref<"start" | "end" | null>(null);
const startTrigger = ref<HTMLButtonElement>();
const endTrigger = ref<HTMLButtonElement>();
const min = computed(() => `${props.limits.all.start.slice(0, 4)}-01`);
const max = computed(() => props.limits.range.end);
const years = computed(() =>
  Array.from(
    {
      length: Number(max.value.slice(0, 4)) - Number(min.value.slice(0, 4)) + 1,
    },
    (_, i) => String(Number(max.value.slice(0, 4)) - i).padStart(4, "0"),
  ),
);
const months = computed(() =>
  years.value.flatMap((year) =>
    Array.from(
      { length: 12 },
      (_, i) => `${year}-${String(12 - i).padStart(2, "0")}`,
    ),
  ),
);
const selectableMonths = computed(() =>
  months.value.filter(
    (month) =>
      month >= min.value &&
      month <= max.value &&
      (picker.value === "start"
        ? month <= draft.value.end
        : month >= draft.value.start),
  ),
);
const valid = computed(
  () =>
    validRange(draft.value) &&
    draft.value.start >= min.value &&
    draft.value.end <= max.value,
);
function open() {
  draft.value = { ...range.value };
  picker.value = null;
  dialog.value?.showModal();
}
function setDraft(next: Range) {
  draft.value = next;
  picker.value = null;
}
function chooseMonth(month: string) {
  const field = picker.value;
  if (!field || !selectableMonths.value.includes(month)) return;
  draft.value = { ...draft.value, [field]: month, all: false };
  picker.value = null;
  void nextTick(() =>
    (field === "start" ? startTrigger.value : endTrigger.value)?.focus(),
  );
}
function togglePicker(field: "start" | "end") {
  picker.value = picker.value === field ? null : field;
}
function apply() {
  if (!valid.value) return;
  range.value = { ...draft.value };
  dialog.value?.close();
}
</script>
<template>
  <div>
    <UButton
      block
      class="min-h-10 justify-start"
      color="neutral"
      variant="outline"
      icon="i-lucide-calendar-days"
      aria-haspopup="dialog"
      :aria-label="`期間 ${rangeLabel(range)}`"
      @click="open"
      >{{ showLabel ? "期間　" : "" }}{{ rangeLabel(range) }}</UButton
    >
    <dialog
      ref="dialog"
      aria-labelledby="filter-title"
      class="m-auto max-h-[90dvh] w-[min(92vw,28rem)] rounded-2xl border border-default bg-default p-5 text-default shadow-xl backdrop:bg-black/40"
    >
      <form class="grid gap-4 text-sm" @submit.prevent="apply">
        <h2 id="filter-title" class="text-lg font-semibold">期間を選ぶ</h2>
        <div class="flex flex-wrap gap-2">
          <UButton
            type="button"
            variant="soft"
            @click="setDraft({ ...limits.all })"
            >全期間</UButton
          >
          <UButton
            type="button"
            variant="soft"
            @click="setDraft(singleMonth(limits.latest))"
            >最新月</UButton
          >
          <select
            v-if="years.length > 1"
            aria-label="年を選択"
            style="width: auto;"
            :value="
              draft.start.endsWith('-01') &&
              draft.end === `${draft.start.slice(0, 4)}-12` &&
              !draft.all
                ? draft.start.slice(0, 4)
                : ''
            "
            @change="
              setDraft(yearRange(($event.target as HTMLSelectElement).value))
            "
          >
            <option value="" disabled>年を選択</option>
            <option v-for="year in years" :key="year" :value="year">
              {{ year }}年
            </option>
          </select>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div class="grid gap-1">
            <span class="text-xs text-muted">開始月</span>
            <button
              ref="startTrigger"
              type="button"
              :aria-label="`開始月 ${draft.start}`"
              :aria-expanded="picker === 'start'"
              class="flex min-h-11 items-center justify-between rounded-lg border border-default px-3 text-left tabular-nums hover:bg-elevated"
              :class="picker === 'start' && 'border-primary text-primary'"
              @click="togglePicker('start')"
            >
              {{ draft.start }}<UIcon name="i-lucide-calendar" class="size-4" />
            </button>
          </div>
          <div class="grid gap-1">
            <span class="text-xs text-muted">終了月</span>
            <button
              ref="endTrigger"
              type="button"
              :aria-label="`終了月 ${draft.end}`"
              :aria-expanded="picker === 'end'"
              class="flex min-h-11 items-center justify-between rounded-lg border border-default px-3 text-left tabular-nums hover:bg-elevated"
              :class="picker === 'end' && 'border-primary text-primary'"
              @click="togglePicker('end')"
            >
              {{ draft.end }}<UIcon name="i-lucide-calendar" class="size-4" />
            </button>
          </div>
        </div>
        <div
          v-if="picker"
          class="rounded-lg border border-default bg-muted/30 p-3"
        >
          <p class="mb-2 text-xs font-medium text-muted">
            {{ picker === "start" ? "開始月" : "終了月" }}を選択
          </p>
          <MonthGrid
            :key="picker"
            :value="draft[picker]"
            :months="selectableMonths"
            :label="picker === 'start' ? '開始月を選択' : '終了月を選択'"
            @select="chooseMonth"
          />
        </div>
        <p v-if="!valid" role="alert" class="text-error">
          開始月と終了月を確認してください。
        </p>
        <div
          class="sticky bottom-0 z-10 flex justify-end gap-2 border-t border-default bg-default pt-3"
        >
          <UButton
            type="button"
            size="lg"
            variant="ghost"
            @click="dialog?.close()"
            >{{
              uiCopy.cancel
            }}</UButton
          >
          <UButton type="submit" size="lg" :disabled="!valid">{{
            uiCopy.apply
          }}</UButton>
        </div>
      </form>
    </dialog>
  </div>
</template>
<style scoped>
select {
  display: block;
  width: 100%;
  background: var(--ui-bg);
  border: 1px solid var(--ui-border);
  border-radius: 0.5rem;
  padding: 0.5rem;
}
label {
  min-width: 0;
}
</style>
