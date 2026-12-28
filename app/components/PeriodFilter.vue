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

const props = defineProps<{
  limits: ReturnType<typeof defaults>;
  sources: string[];
  cash: boolean;
  cashAccounts: string[];
  balance: boolean;
  active: Range;
  detail?: { scope: string };
}>();
const emit = defineEmits<{ apply: [] }>();
const range = defineModel<Range>("range", { required: true });
const selectedSources = defineModel<string[] | null>("selectedSources", {
  required: true,
});
const cutoff = defineModel<string>("cutoff", { required: true });
const selectedCash = defineModel<string[]>("selectedCash", { required: true });
const dialog = ref<HTMLDialogElement>();
const draft = ref<Range>({ start: "", end: "" });
const draftAccounts = ref<string[]>([]);
const options = computed(() =>
  props.cash ? props.cashAccounts : props.sources,
);
const asOf = ref("");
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
const valid = computed(
  () =>
    validRange(draft.value) &&
    draft.value.start >= min.value &&
    draft.value.end <= max.value,
);
function open() {
  draft.value = { ...props.active };
  draftAccounts.value = [
    ...(props.cash
      ? selectedCash.value
      : (selectedSources.value ?? props.sources)),
  ];
  asOf.value = cutoff.value;
  dialog.value?.showModal();
}
function apply() {
  if (props.balance) cutoff.value = asOf.value;
  else {
    if (!valid.value) return;
    range.value = { ...draft.value };
    if (props.cash) selectedCash.value = [...draftAccounts.value];
    else
      selectedSources.value =
        draftAccounts.value.length === props.sources.length
          ? null
          : [...draftAccounts.value];
    emit("apply");
  }
  dialog.value?.close();
}
</script>
<template>
  <div
    class="sticky top-0 z-20 rounded-xl border border-default bg-default shadow-sm"
  >
    <button
      type="button"
      aria-haspopup="dialog"
      class="flex w-full items-center gap-2 px-3 py-3 text-sm font-medium"
      @click="open"
    >
      <UIcon name="i-lucide-calendar" class="size-4 shrink-0 text-primary" />
      <span class="shrink-0 tabular-nums">{{
        balance ? `${cutoff || limits.latest} 月末` : rangeLabel(active)
      }}</span>
      <span class="min-w-0 truncate text-xs text-muted">{{
        balance
          ? "全口座"
          : detail
            ? detail.scope || "全口座"
            : cash
              ? `対象口座 ${selectedCash.length}件`
              : selectedSources === null
                ? "全支払・入金元"
                : `支払・入金元 ${selectedSources.length}件`
      }}</span>
      <span class="ml-auto shrink-0 text-primary">絞り込み</span>
    </button>
    <dialog
      ref="dialog"
      aria-labelledby="filter-title"
      class="m-auto max-h-[90dvh] w-[min(92vw,28rem)] rounded-2xl border border-default bg-default p-5 text-default shadow-xl backdrop:bg-black/40"
    >
      <form class="grid gap-4 text-sm" @submit.prevent="apply">
        <h2 id="filter-title" class="text-lg font-semibold">
          {{ balance ? "月末の残高" : "集計期間" }}
        </h2>
        <template v-if="balance">
          <label
            >基準月<select v-model="asOf">
              <option value="">最終記録月（{{ limits.latest }}）</option>
              <option v-for="month in months" :key="month">{{ month }}</option>
            </select></label
          >
        </template>
        <template v-else>
          <div class="flex flex-wrap gap-2">
            <UButton
              type="button"
              variant="soft"
              @click="draft = { ...limits.all }"
              >全期間</UButton
            >
            <UButton
              type="button"
              variant="soft"
              @click="draft = singleMonth(limits.latest)"
              >最新月</UButton
            >
            <select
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
                draft = yearRange(($event.target as HTMLSelectElement).value)
              "
            >
              <option value="" disabled>年を選択</option>
              <option v-for="year in years" :key="year" :value="year">
                {{ year }}年
              </option>
            </select>
          </div>
          <div class="grid grid-cols-2 gap-3">
            <label
              >開始月<select v-model="draft.start" @change="draft.all = false">
                <option v-for="month in months" :key="month">
                  {{ month }}
                </option>
              </select></label
            >
            <label
              >終了月<select v-model="draft.end" @change="draft.all = false">
                <option v-for="month in months" :key="month">
                  {{ month }}
                </option>
              </select></label
            >
          </div>
          <p v-if="!valid" role="alert" class="text-error">
            終了月は開始月以降を選んでください。
          </p>
          <fieldset class="min-w-0">
            <legend class="font-medium">
              {{ cash ? "現金・預金の対象口座" : "支払・入金元" }}
            </legend>
            <p class="mt-1 text-xs text-muted">
              {{
                cash
                  ? "同じ取引内の対象口座間の振替は入出金から除きます。対象外の資産への移動は入出金に含めます。"
                  : "選択した口座のいずれかを含む取引を、取引全体として一度だけ集計します。"
              }}
            </p>
            <div
              v-if="options.length"
              class="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted"
            >
              <span
                >{{ draftAccounts.length }} / {{ options.length }} 件選択</span
              >
              <div class="flex gap-3 text-primary">
                <button
                  type="button"
                  class="inline-flex min-h-9 items-center rounded px-1 underline underline-offset-4 hover:bg-muted/40"
                  @click="draftAccounts = [...options]"
                >
                  {{ uiCopy.selectAll }}
                </button>
                <button
                  type="button"
                  class="inline-flex min-h-9 items-center rounded px-1 underline underline-offset-4 hover:bg-muted/40"
                  @click="draftAccounts = []"
                >
                  {{ uiCopy.clearSelection }}
                </button>
              </div>
            </div>
            <div class="max-h-60 overflow-y-auto">
              <label
                v-for="account in options"
                :key="account"
                class="flex min-h-11 cursor-pointer items-center gap-2 py-2 break-all"
              >
                <input
                  v-model="draftAccounts"
                  type="checkbox"
                  :value="account"
                  class="size-4 shrink-0 accent-primary"
                >{{ account }}
              </label>
            </div>
            <p v-if="!options.length" class="mt-2 text-xs text-muted">
              {{
                cash
                  ? "資産口座の記録がありません。"
                  : "支払・入金元の記録がありません。"
              }}
            </p>
          </fieldset>
          <p v-if="detail" class="text-xs text-muted">
            適用すると明細の検索条件を解除します。
          </p>
        </template>
        <div class="flex justify-end gap-2">
          <UButton
            type="button"
            size="lg"
            variant="ghost"
            @click="dialog?.close()"
            >キャンセル</UButton
          >
          <UButton type="submit" size="lg" :disabled="!balance && !valid"
            >適用</UButton
          >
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
