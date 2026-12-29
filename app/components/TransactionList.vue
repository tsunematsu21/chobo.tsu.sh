<script setup lang="ts">
import type { AnalysisLink } from "../utils/analysis-link";
import { paths, preset, sourceLine } from "../utils/explore";
import type { Transaction } from "../utils/ledger";
import { defaults, type Range, rangeLabel } from "../utils/period";
import { evaluateWidget } from "../utils/series";
import {
  activeTransactionFilters,
  clearTransactionFilter,
  type FilterField,
} from "../utils/transaction-filters";

const props = defineProps<{
  rows: Transaction[];
  period: Range;
  linked?: AnalysisLink;
  canReturn: boolean;
}>();
const emit = defineEmits<{ back: []; clear: [] }>();
const scope = ref(sourceLine("A", "all").scope);
const period = ref({ ...props.period });
const wideMedia = import.meta.client
  ? window.matchMedia("(min-width: 64rem)")
  : undefined;
const wide = ref(wideMedia?.matches ?? true);
const showFilters = ref(wide.value);
function updateWidth(event: MediaQueryListEvent) {
  wide.value = event.matches;
}
onMounted(() => wideMedia?.addEventListener("change", updateWidth));
onBeforeUnmount(() => wideMedia?.removeEventListener("change", updateWidth));
const filterPanel = ref<HTMLElement>();
const limits = computed(() => defaults(props.rows));
const options = computed(() => paths(props.rows));
const merchants = computed(
  () => new Map(props.rows.map((row) => [row.merchant, row.description])),
);
const activeFilters = computed(() =>
  activeTransactionFilters(
    scope.value,
    period.value,
    (key) => merchants.value.get(key) ?? key,
  ),
);
const definition = computed(() => {
  const config = preset("all", "none", "number");
  const line = config.lines[0];
  if (line) line.scope = scope.value;
  return config;
});
const result = computed(() =>
  evaluateWidget(
    props.rows,
    props.linked?.period ?? period.value,
    props.linked?.definition ?? definition.value,
    options.value,
  ),
);
const detail = computed(() => result.value.details(props.linked?.drill));
const pageSizes = [25, 50, 100] as const;
const pageSize = ref<(typeof pageSizes)[number]>(50);
const page = ref(1);
const resultsTop = ref<HTMLElement>();
const start = computed(() => (page.value - 1) * pageSize.value);
const end = computed(() =>
  Math.min(start.value + pageSize.value, detail.value.length),
);
const pageEntries = computed(() => detail.value.slice(start.value, end.value));
function scrollResults() {
  void nextTick(() => resultsTop.value?.scrollIntoView({ block: "start" }));
}
function setPage(value: number) {
  page.value = value;
  scrollResults();
}
function setPageSize(value: (typeof pageSizes)[number]) {
  pageSize.value = value;
  page.value = 1;
  scrollResults();
}
watch(detail, () => {
  page.value = 1;
  if (resultsTop.value && resultsTop.value.getBoundingClientRect().top < 120)
    scrollResults();
});
const showDebit = computed(() => {
  const c = props.linked?.definition;
  return (
    !c ||
    (c.lines.length === 1 &&
      c.lines[0]?.scope.accounts === "all" &&
      c.lines[0]?.scope.method === "count" &&
      c.formulas.length === 0)
  );
});
const invalid = computed(
  () =>
    !props.linked &&
    scope.value.min !== undefined &&
    scope.value.max !== undefined &&
    scope.value.min > scope.value.max,
);
function reset() {
  scope.value = sourceLine("A", "all").scope;
  period.value = { ...limits.value.all };
  focusResults();
}
function focusResults() {
  void nextTick(() =>
    document
      .getElementById("transaction-results-title")
      ?.focus({ preventScroll: true }),
  );
}
function removeFilter(field: FilterField) {
  if (field === "period") period.value = { ...limits.value.all };
  else scope.value = clearTransactionFilter(scope.value, field);
  focusResults();
}
function toggleFilters() {
  showFilters.value = !showFilters.value;
  void nextTick(() =>
    document
      .getElementById("transaction-filter-toggle")
      ?.focus({ preventScroll: true }),
  );
}
function editFilter(field: FilterField) {
  showFilters.value = true;
  void nextTick(() => {
    const section = filterPanel.value?.querySelector<HTMLElement>(
      `[data-filter-field="${field}"]`,
    );
    if (!section) return;
    const disclosure = section.closest("details");
    if (disclosure) disclosure.open = true;
    const control = section.querySelector<HTMLElement>(
      "button, input, [role=combobox]",
    );
    control?.focus();
    if (
      field === "period" ||
      field === "accounts" ||
      field === "merchants" ||
      field === "sources"
    )
      control?.click();
  });
}
</script>
<template>
  <section class="space-y-5" aria-label="取引一覧">
    <ContextBackButton
      v-if="canReturn"
      label="分析に戻る"
      @back="emit('back')"
    />
    <div class="chobo-page-heading">
      <h2
        id="transactions-title"
        tabindex="-1"
        class="chobo-page-title scroll-mt-36"
      >
        取引一覧
      </h2>
    </div>
    <div
      v-if="linked"
      class="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-default bg-default p-4"
    >
      <div class="min-w-0 space-y-1">
        <p class="text-xs text-muted">
          分析の絞り込み · {{ rangeLabel(linked.period) }}
        </p>
        <p class="font-medium break-words">
          {{ linked.label
          }}<span v-if="linked.selectedLabel">
            / {{ linked.selectedLabel }}</span
          >
        </p>
      </div>
      <UButton
        variant="ghost"
        color="neutral"
        icon="i-lucide-x"
        @click="emit('clear')"
        >絞り込みを解除</UButton
      >
    </div>
    <div
      class="grid min-w-0 items-start gap-4"
      :class="
        !linked &&
        (showFilters
          ? 'lg:grid-cols-[minmax(17rem,24%)_minmax(0,1fr)]'
          : 'lg:grid-cols-[2.75rem_minmax(0,1fr)]')
      "
    >
      <aside
        v-if="!linked"
        ref="filterPanel"
        aria-label="絞り込み条件"
        class="min-w-0 lg:sticky lg:overflow-y-auto"
        :class="[
          showFilters ? 'chobo-surface' : '',
          canReturn
            ? 'lg:top-36 lg:max-h-[calc(100dvh-10rem)]'
            : 'lg:top-[5.5rem] lg:max-h-[calc(100dvh-6.5rem)]',
        ]"
      >
        <div
          v-if="showFilters"
          class="flex items-center gap-1 px-3 py-2 border-b border-default"
        >
          <h3 class="min-w-0 grow text-sm font-semibold">絞り込み条件</h3>
          <UTooltip text="絞り込み条件を閉じる" :disabled="!wide">
            <UButton
              id="transaction-filter-toggle"
              class="min-h-11 min-w-11 lg:size-11 justify-center"
              variant="ghost"
              color="neutral"
              aria-label="絞り込み条件を閉じる"
              aria-controls="transaction-filters"
              :aria-expanded="true"
              @click="toggleFilters"
            >
              <UIcon
                name="i-lucide-panel-left-close"
                class="hidden size-4 lg:inline-block"
              />
              <UIcon name="i-lucide-chevron-up" class="size-4 lg:hidden" />
              <span class="lg:hidden">閉じる</span>
            </UButton>
          </UTooltip>
        </div>
        <UTooltip v-else text="絞り込み条件を開く" :disabled="!wide">
          <UButton
            id="transaction-filter-toggle"
            class="min-h-11 w-full justify-center lg:w-11"
            variant="outline"
            color="neutral"
            aria-label="絞り込み条件を開く"
            aria-controls="transaction-filters"
            :aria-expanded="false"
            @click="toggleFilters"
          >
            <UIcon
              name="i-lucide-panel-left-open"
              class="hidden size-5 lg:inline-block"
            />
            <UIcon
              name="i-lucide-sliders-horizontal"
              class="size-4 lg:hidden"
            />
            <span class="lg:sr-only">絞り込み条件</span>
          </UButton>
        </UTooltip>
        <div
          v-show="showFilters"
          id="transaction-filters"
          class="space-y-4 p-4"
        >
          <div data-filter-field="period">
            <PeriodFilter v-model:range="period" :limits="limits" />
          </div>
          <QueryControls
            v-model="scope"
            line-id="transaction-list"
            :rows="rows"
            :options="options"
            filter-only
          />
        </div>
      </aside>
      <div
        ref="resultsTop"
        class="chobo-surface min-w-0 space-y-3 p-4 sm:p-5"
        :class="
          canReturn
            ? 'scroll-mt-20 lg:scroll-mt-36'
            : 'scroll-mt-4 lg:scroll-mt-[5.5rem]'
        "
      >
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h3
            id="transaction-results-title"
            tabindex="-1"
            class="text-lg font-semibold tabular-nums tracking-tight text-highlighted scroll-mt-36"
            aria-live="polite"
          >
            {{
              invalid
                ? "取引一覧"
                : `${detail.length.toLocaleString("ja-JP")}件`
            }}
          </h3>
          <fieldset
            v-if="!invalid"
            class="flex flex-wrap items-center gap-1"
            aria-label="1ページの表示件数"
          >
            <span class="text-xs text-muted mr-1">表示件数</span>
            <UButton
              v-for="size in pageSizes"
              :key="size"
              size="sm"
              class="min-h-10 sm:min-h-8"
              :variant="pageSize === size ? 'soft' : 'ghost'"
              :color="pageSize === size ? 'primary' : 'neutral'"
              :aria-pressed="pageSize === size"
              @click="setPageSize(size)"
              >{{ size }}件</UButton
            >
          </fieldset>
        </div>
        <ActiveTransactionFilters
          v-if="!linked"
          :filters="activeFilters"
          @edit="editFilter"
          @remove="removeFilter"
          @reset="reset"
        />
        <p v-if="invalid" role="alert" class="text-sm text-warning">
          金額の下限を上限以下にしてください。
        </p>
        <template v-else>
          <p v-if="linked" class="text-xs text-muted">
            {{ result.evidence(linked.drill) }}
          </p>
          <p v-else-if="period.all" class="text-xs text-muted">全期間</p>
          <p
            v-if="
              linked?.definition.lines.some(
                (line) => line.scope.method === 'running',
              )
            "
            class="text-xs text-muted"
          >
            期間開始前も含め、選択月末までの取引を表示します。
          </p>
          <p v-if="!detail.length" class="py-8 text-center text-sm text-muted">
            条件に合う取引はありません。
          </p>
          <template v-else>
            <p
              v-if="detail.length > pageSize"
              class="text-xs text-muted tabular-nums"
              aria-live="polite"
            >
              {{ (start + 1).toLocaleString("ja-JP") }}〜{{
                end.toLocaleString("ja-JP")
              }}件を表示
            </p>
            <TransactionRows :entries="pageEntries" :show-debit="showDebit" />
            <div
              v-if="detail.length > pageSize"
              class="flex flex-wrap items-center justify-center border-t border-default pt-3"
            >
              <UPagination
                :page="page"
                :items-per-page="pageSize"
                :total="detail.length"
                :sibling-count="0"
                size="sm"
                @update:page="setPage"
              />
            </div>
          </template>
        </template>
      </div>
    </div>
  </section>
</template>
