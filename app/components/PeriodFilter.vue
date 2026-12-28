<script setup lang="ts">
import { accountLabels } from "../utils/account-label";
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
const showPaths = ref(false);
const draftAccounts = ref<string[]>([]);
const options = computed(() =>
  props.cash ? props.cashAccounts : props.sources,
);
const accountLabel = computed(() => accountLabels(options.value));
const draftCutoff = ref("");
const balanceGridKey = ref(0);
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
const valid = computed(
  () =>
    validRange(draft.value) &&
    draft.value.start >= min.value &&
    draft.value.end <= max.value,
);
function open() {
  showPaths.value = false;
  draftCutoff.value = cutoff.value;
  balanceGridKey.value++;
  draft.value = { ...props.active };
  draftAccounts.value = [
    ...(props.cash
      ? selectedCash.value
      : (selectedSources.value ?? props.sources)),
  ];
  picker.value = null;
  dialog.value?.showModal();
}
function setDraft(next: Range) {
  draft.value = next;
  picker.value = null;
}
function chooseMonth(month: string) {
  const field = picker.value;
  if (!field) return;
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
  if (props.balance) {
    cutoff.value = draftCutoff.value;
    dialog.value?.close();
    return;
  }
  if (!valid.value) return;
  range.value = { ...draft.value };
  if (props.cash) selectedCash.value = [...draftAccounts.value];
  else
    selectedSources.value =
      draftAccounts.value.length === props.sources.length
        ? null
        : [...draftAccounts.value];
  emit("apply");
  dialog.value?.close();
}
</script>
<template>
  <div>
    <button
      type="button"
      aria-haspopup="dialog"
      class="flex w-full items-center gap-3 rounded-xl border border-default bg-default px-3 py-3 text-left text-sm shadow-sm transition-colors hover:border-primary hover:bg-muted/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      @click="open"
    >
      <UIcon
        name="i-lucide-sliders-horizontal"
        class="size-5 shrink-0 text-primary"
      />
      <span class="min-w-0 flex-1">
        <span class="block text-xs font-semibold text-primary">絞り込み</span>
        <span class="mt-0.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span class="shrink-0 font-medium tabular-nums">{{
            balance ? `${cutoff || limits.latest} 月末` : rangeLabel(active)
          }}</span>
          <span class="min-w-0 break-words text-xs text-muted">{{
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
        </span>
      </span>
      <UIcon name="i-lucide-chevron-right" class="size-4 shrink-0 text-muted" />
    </button>
    <dialog
      ref="dialog"
      aria-labelledby="filter-title"
      class="m-auto max-h-[90dvh] w-[min(92vw,28rem)] rounded-2xl border border-default bg-default p-5 text-default shadow-xl backdrop:bg-black/40"
    >
      <form class="grid gap-4 text-sm" @submit.prevent="apply">
        <h2 id="filter-title" class="text-lg font-semibold">
          {{ balance ? "基準月" : "集計期間" }}
        </h2>
        <template v-if="balance">
          <p class="text-xs text-muted">
            選択した月の月末時点の残高を表示します。
          </p>
          <UButton
            type="button"
            variant="soft"
            class="justify-center"
            @click="
              draftCutoff = '';
              balanceGridKey++;
            "
            >最終記録月（{{ limits.latest }}）</UButton
          >
          <MonthGrid
            :key="balanceGridKey"
            :value="draftCutoff || limits.latest"
            :months="months"
            label="基準月を選択"
            @select="draftCutoff = $event"
          />
        </template>
        <template v-else>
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
                {{ draft.start
                }}<UIcon name="i-lucide-calendar" class="size-4" />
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
              :months="months"
              :label="picker === 'start' ? '開始月を選択' : '終了月を選択'"
              @select="chooseMonth"
            />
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
            <label
              v-if="options.length"
              class="flex min-h-10 cursor-pointer items-center gap-2 text-xs text-muted"
            >
              <input
                type="checkbox"
                v-model="showPaths"
                class="size-4 accent-primary"
              >元の科目名を表示
            </label>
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
                ><span
                  ><AccountCaption
                    :account="account"
                    :label="accountLabel(account)"
                  /><span
                    v-if="showPaths && accountLabel(account) !== account"
                    class="block text-xs text-muted"
                    >{{
                      account
                    }}</span
                  ></span
                >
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
          <UButton type="submit" size="lg" :disabled="!balance && !valid">{{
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
