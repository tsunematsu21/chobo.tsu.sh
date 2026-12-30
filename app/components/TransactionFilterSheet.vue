<script setup lang="ts">
import { accountLabel } from "../utils/account-label";
import { type Scope, sourceLine } from "../utils/explore";
import type { Transaction } from "../utils/ledger";
import type { defaults, Range } from "../utils/period";
import { isSearchEnter } from "../utils/search";
import {
  activeTransactionFilters,
  clearTransactionFilter,
  type FilterField,
  filterLabels,
} from "../utils/transaction-filters";
import {
  addTransactionQuery,
  copyScope,
  type QueryOptions,
  qualifiers,
} from "../utils/transaction-query";

const props = defineProps<{
  initialScope: Scope;
  period: Range;
  rows: Transaction[];
  options: string[];
  limits: ReturnType<typeof defaults>;
}>();
const emit = defineEmits<{
  apply: [scope: Scope, period: Range];
  cancel: [];
}>();
const draft = ref(copyScope(props.initialScope));
const period = ref({ ...props.period });
const field = ref<FilterField>();
const input = ref("");
const search = ref<HTMLInputElement>();
const focused = ref(false);
const composing = ref(false);
const error = ref("");
const highlighted = ref(-1);
const id = useId();
const merchants = computed(
  () => new Map(props.rows.map((row) => [row.merchant, row.description])),
);
const choices = computed<QueryOptions>(() => ({
  account: props.options.map((value) => ({
    value,
    label: accountLabel(value),
  })),
  payee: [...merchants.value].map(([value, label]) => ({ value, label })),
  source: [...new Set(props.rows.flatMap((row) => row.sources))].map(
    (value) => ({
      value,
      label: accountLabel(value),
    }),
  ),
  all: props.limits.all,
}));
const filters = computed(() =>
  activeTransactionFilters(
    draft.value,
    period.value,
    (key) => merchants.value.get(key) ?? key,
  ),
);
const invalidAmount = computed(
  () =>
    draft.value.min !== undefined &&
    draft.value.max !== undefined &&
    draft.value.min > draft.value.max,
);
const fields = Object.keys(filterLabels) as FilterField[];
type Suggestion = { label: string; text: string; complete: boolean };
const suggestions = computed<Suggestion[]>(() => {
  if (composing.value) return [];
  const value = input.value.trimStart();
  const qualifier = /^(account|payee|source):(.*)$/i.exec(value);
  if (qualifier) {
    const key = qualifier[1]?.toLowerCase() as "account" | "payee" | "source";
    const needle = (qualifier[2] ?? "").replace(/^"/, "").toLowerCase();
    return choices.value[key]
      .filter(
        (item) =>
          item.label.toLowerCase().includes(needle) ||
          item.value.toLowerCase().includes(needle),
      )
      .slice(0, 8)
      .map((item) => ({
        label: item.label,
        text: `${key}:${JSON.stringify(item.value)}`,
        complete: true,
      }));
  }
  if (/^period:$/i.test(value)) {
    return [
      { label: "全期間", text: "period:all", complete: true },
      {
        label: "最新月",
        text: `period:${props.limits.latest}`,
        complete: true,
      },
    ];
  }
  return qualifiers
    .filter((q) => !value || q.example.startsWith(value.toLowerCase()))
    .map((q) => ({
      label: q.label,
      text: q.example,
      complete: q.key === "is",
    }));
});
const showSuggestions = computed(
  () => focused.value && suggestions.value.length > 0,
);
watch(input, () => {
  highlighted.value = -1;
  error.value = "";
});
function commit(text = input.value) {
  if (!text.trim()) return true;
  try {
    const result = addTransactionQuery(
      text,
      draft.value,
      period.value,
      choices.value,
    );
    draft.value = result.scope;
    period.value = result.period;
    input.value = "";
    error.value = "";
    focused.value = false;
    return true;
  } catch (e) {
    error.value =
      e instanceof Error ? e.message : "検索条件を確認してください。";
    return false;
  }
}
function selectSuggestion(item: Suggestion) {
  if (item.complete) commit(item.text);
  else {
    input.value = item.text;
    void nextTick(() => search.value?.focus());
  }
}
function keydown(event: KeyboardEvent) {
  if (composing.value || event.isComposing || event.keyCode === 229) return;
  if (
    (event.key === "ArrowDown" || event.key === "ArrowUp") &&
    showSuggestions.value
  ) {
    event.preventDefault();
    const length = suggestions.value.length;
    highlighted.value =
      highlighted.value < 0
        ? event.key === "ArrowDown"
          ? 0
          : length - 1
        : (highlighted.value + (event.key === "ArrowDown" ? 1 : length - 1)) %
          length;
    void nextTick(() =>
      document
        .getElementById(`${id}-${highlighted.value}`)
        ?.scrollIntoView({ block: "nearest" }),
    );
  } else if (isSearchEnter(event, composing.value)) {
    event.preventDefault();
    const choice =
      showSuggestions.value && suggestions.value[highlighted.value];
    if (choice) selectSuggestion(choice);
    else commit();
  } else if (event.key === "Escape" && showSuggestions.value) {
    event.stopPropagation();
    focused.value = false;
  }
}
function openField(value: FilterField) {
  field.value = value;
  void nextTick(() => {
    const row = document.getElementById(`${id}-field-${value}`);
    row?.scrollIntoView({ block: "nearest" });
    row?.focus({ preventScroll: true });
  });
}
function clearFilter(value: FilterField) {
  if (value === "period") period.value = { ...props.limits.all };
  else draft.value = clearTransactionFilter(draft.value, value);
}
function reset() {
  draft.value = sourceLine("A", "all").scope;
  period.value = { ...props.limits.all };
  input.value = "";
  error.value = "";
  field.value = undefined;
}
function apply() {
  if (!commit() || invalidAmount.value) return;
  emit("apply", copyScope(draft.value), { ...period.value });
}
function applyPeriod(next: Range) {
  period.value = next;
  field.value = undefined;
}
</script>
<template>
  <section aria-label="取引の絞り込み">
    <div class="hig-widget-sheet-toolbar">
      <UButton
        icon="i-lucide-x"
        color="neutral"
        variant="ghost"
        class="hig-widget-sheet-button"
        aria-label="キャンセル"
        @click="emit('cancel')"
      />
      <h2 class="hig-widget-sheet-title">絞り込み</h2>
      <UButton
        icon="i-lucide-check"
        class="hig-widget-sheet-button hig-widget-sheet-save"
        aria-label="絞り込みを適用"
        :disabled="invalidAmount"
        @click="apply"
      />
    </div>
    <div class="hig-widget-sheet-content space-y-5">
      <div class="space-y-2">
        <div class="hig-query-search">
          <ul
            v-if="filters.length"
            aria-label="設定中の条件"
            class="flex flex-wrap gap-1.5"
          >
            <li
              v-for="filter in filters"
              :key="filter.field"
              class="hig-token inline-flex max-w-full items-center overflow-hidden"
            >
              <button
                type="button"
                class="min-w-0 truncate px-2.5 min-h-10 text-sm"
                :title="filter.fullValue"
                @click="openField(filter.field)"
              >
                {{ filter.label }}：{{ filter.value }}
              </button>
              <button
                type="button"
                :aria-label="`${filter.label}の条件を解除`"
                class="grid size-10 shrink-0 place-items-center text-muted"
                @click="clearFilter(filter.field)"
              >
                <UIcon name="i-lucide-x" class="size-4" aria-hidden="true" />
              </button>
            </li>
          </ul>
          <div class="flex items-center gap-2">
            <UIcon
              name="i-lucide-search"
              class="size-5 shrink-0 text-muted"
              aria-hidden="true"
            />
            <input
              ref="search"
              v-model="input"
              type="text"
              role="combobox"
              aria-autocomplete="list"
              :aria-expanded="showSuggestions"
              :aria-controls="showSuggestions ? id : undefined"
              :aria-activedescendant="
                showSuggestions && highlighted >= 0
                  ? `${id}-${highlighted}`
                  : undefined
              "
              aria-label="摘要・検索条件を入力"
              autocomplete="off"
              spellcheck="false"
              placeholder="摘要・条件を検索"
              class="min-w-0 flex-1 bg-transparent py-2 outline-none"
              @focus="focused = true"
              @input="focused = true"
              @blur="focused = false"
              @compositionstart="composing = true"
              @compositionend="composing = false"
              @keydown="keydown"
            >
            <button
              v-if="input"
              type="button"
              class="grid size-10 shrink-0 place-items-center text-muted"
              aria-label="入力を消去"
              @click="
                input = '';
                search?.focus();
              "
            >
              <UIcon
                name="i-lucide-circle-x"
                class="size-5"
                aria-hidden="true"
              />
            </button>
            <UButton
              v-if="input.trim()"
              icon="i-lucide-plus"
              color="neutral"
              variant="ghost"
              aria-label="入力した条件を追加"
              @click="commit()"
            />
          </div>
        </div>
        <p v-if="error" role="alert" class="text-sm text-error">{{ error }}</p>
        <div
          v-if="showSuggestions"
          :id="id"
          role="listbox"
          aria-label="検索候補"
          class="hig-setting-group max-h-64 overflow-y-auto"
        >
          <button
            v-for="(item, index) in suggestions"
            :id="`${id}-${index}`"
            :key="item.text"
            type="button"
            role="option"
            tabindex="-1"
            :aria-selected="highlighted === index"
            class="hig-setting-row w-full text-left"
            :class="highlighted === index ? 'bg-elevated' : ''"
            @pointerdown.prevent
            @click="selectSuggestion(item)"
          >
            <span class="min-w-0 flex-1 truncate">{{ item.label }}</span>
            <span class="min-w-0 max-w-[48%] truncate text-xs text-muted">{{
              item.text
            }}</span>
          </button>
        </div>
        <p class="text-xs text-muted">
          文字だけで摘要を検索。account:、payee: などで条件を指定できます。
        </p>
      </div>
      <section aria-label="条件を選ぶ">
        <div class="mb-2 flex items-center justify-between gap-2">
          <h3 class="hig-setting-heading">条件を選ぶ</h3>
          <UButton
            v-if="filters.length || input"
            color="neutral"
            variant="ghost"
            @click="reset"
            >すべて解除</UButton
          >
        </div>
        <div class="hig-setting-group divide-y divide-muted">
          <div v-for="item in fields" :key="item">
            <button
              type="button"
              class="hig-setting-row w-full text-left"
              :id="`${id}-field-${item}`"
              :aria-expanded="field === item"
              @click="field = field === item ? undefined : item"
            >
              <span class="flex-1">{{ filterLabels[item] }}</span>
              <UIcon
                v-if="filters.some((filter) => filter.field === item)"
                name="i-lucide-check"
                class="size-4 text-primary"
                aria-hidden="true"
              />
              <UIcon
                name="i-lucide-chevron-right"
                class="hig-setting-chevron hig-disclosure-chevron"
                :class="{ 'hig-disclosure-open': field === item }"
                aria-hidden="true"
              />
            </button>
            <Transition name="hig-disclosure">
              <div v-if="field === item" class="hig-disclosure">
                <div class="hig-disclosure-inner">
                  <div class="px-3 pb-4 pt-2">
                    <PeriodPicker
                      v-if="item === 'period'"
                      :range="period"
                      :limits="limits"
                      @apply="applyPeriod"
                      @cancel="field = undefined"
                    />
                    <QueryFilterField
                      v-else
                      v-model="draft"
                      :field="item"
                      :rows="rows"
                      :options="options"
                      :line-id="id"
                    />
                  </div>
                </div>
              </div>
            </Transition>
          </div>
        </div>
        <p v-if="invalidAmount" role="alert" class="mt-2 text-sm text-error">
          金額の下限を上限以下にしてください。
        </p>
      </section>
    </div>
  </section>
</template>
