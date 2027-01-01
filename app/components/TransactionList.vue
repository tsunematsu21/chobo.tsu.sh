<script setup lang="ts">
import type { AnalysisLink } from "../utils/analysis-link";
import type { ReportEvidence } from "../utils/basic-report";
import { paths, preset, type Scope, sourceLine } from "../utils/explore";
import type { Transaction } from "../utils/ledger";
import { defaults, type Range, rangeLabel } from "../utils/period";
import { evaluateWidget } from "../utils/series";
import { activeTransactionFilters } from "../utils/transaction-filters";

const props = defineProps<{
  rows: Transaction[];
  period: Range;
  linked?: AnalysisLink;
  reportLink?: {
    period: Range;
    label: string;
    filters: string;
    entries: ReportEvidence[];
  };
  canReturn: boolean;
  embedded?: boolean;
}>();
const emit = defineEmits<{ back: []; clear: [] }>();
const scope = ref(sourceLine("A", "all").scope);
const period = ref({ ...props.period });
const filterOpen = ref(false);
const filterRevision = ref(0);
function openFilters() {
  if (filterOpen.value) return;
  filterRevision.value++;
  filterOpen.value = true;
}
const filterButton = ref<{ $el: HTMLElement }>();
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
const detail = computed(
  () => props.reportLink?.entries ?? result.value.details(props.linked?.drill),
);
const linkSummary = computed(() =>
  props.reportLink
    ? {
        period: props.reportLink.period,
        label: props.reportLink.label,
        selectedLabel: props.reportLink.filters,
      }
    : props.linked,
);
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
  if (
    !filterOpen.value &&
    resultsTop.value &&
    resultsTop.value.getBoundingClientRect().top < 120
  )
    scrollResults();
});
const showDebit = computed(() => {
  if (props.reportLink) return false;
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
    !linkSummary.value &&
    scope.value.min !== undefined &&
    scope.value.max !== undefined &&
    scope.value.min > scope.value.max,
);
function applyFilters(next: Scope, nextPeriod: Range) {
  if (!filterOpen.value) return;
  scope.value = next;
  period.value = nextPeriod;
  filterOpen.value = false;
  scrollResults();
}
function restoreFilterFocus(event: Event) {
  event.preventDefault();
  void nextTick(() => filterButton.value?.$el.focus({ preventScroll: true }));
}
</script>
<template>
  <section class="space-y-5" aria-label="取引一覧">
    <ContextToolbar
      v-if="!embedded"
      title="取引一覧"
      heading-id="transactions-title"
      :primary-in-toolbar="!!linkSummary"
      :back-label="canReturn ? '分析に戻る' : undefined"
      @back="emit('back')"
    >
      <template #primary>
        <UButton
          v-if="linkSummary"
          variant="ghost"
          color="neutral"
          icon="i-lucide-x"
          class="hig-toolbar-command"
          aria-label="絞り込みを解除"
          title="絞り込みを解除"
          @click="emit('clear')"
          ><span class="hidden lg:inline">絞り込みを解除</span></UButton
        >
        <UButton
          v-else
          ref="filterButton"
          type="button"
          icon="i-lucide-list-filter"
          color="neutral"
          variant="ghost"
          class="hig-toolbar-command hig-filter-command relative"
          :aria-label="
            activeFilters.length
              ? `絞り込み（${activeFilters.length}件）`
              : '絞り込み'
          "
          title="絞り込み"
          @click="openFilters"
        >
          <span class="hidden lg:inline">絞り込み</span>
          <span
            v-if="activeFilters.length"
            class="hig-filter-badge"
            aria-hidden="true"
            >{{
              activeFilters.length
            }}</span
          >
        </UButton>
      </template>
    </ContextToolbar>
    <UModal
      v-model:open="filterOpen"
      title="絞り込み"
      description="取引の検索条件を設定します"
      :dismissible="false"
      :transition="false"
      :close="false"
      :ui="{
        content:
          'hig-widget-sheet hig-filter-sheet hig-motion-sheet hig-app-shell translate-x-0 translate-y-0 lg:-translate-x-1/2 lg:-translate-y-1/2',
        overlay: 'bg-black/40 hig-sheet-overlay',
      }"
      :content="{ onCloseAutoFocus: restoreFilterFocus }"
    >
      <template #content>
        <div class="hig-widget-sheet-body" :inert="!filterOpen">
          <TransactionFilterSheet
            :key="filterRevision"
            :initial-scope="scope"
            :period="period"
            :rows="rows"
            :options="options"
            :limits="limits"
            @cancel="filterOpen = false"
            @apply="applyFilters"
          />
        </div>
      </template>
    </UModal>
    <section
      v-if="linkSummary"
      aria-label="分析の絞り込み"
      class="chobo-surface flex flex-wrap items-center justify-between gap-3 p-4"
    >
      <div class="min-w-0 space-y-1">
        <p class="text-xs text-muted">
          分析の絞り込み · {{ rangeLabel(linkSummary.period) }}
        </p>
        <p class="font-medium break-words">
          {{ linkSummary.label
          }}<span v-if="linkSummary.selectedLabel">
            / {{ linkSummary.selectedLabel }}</span
          >
        </p>
      </div>
    </section>
    <div
      ref="resultsTop"
      class="chobo-surface hig-transaction-results min-w-0 space-y-3 p-4 sm:p-6"
      :style="{ scrollMarginTop: 'calc(var(--hig-toolbar-height) + 12px)' }"
    >
      <div
        class="flex flex-wrap items-center justify-between gap-2 border-b border-muted pb-3"
      >
        <h3
          id="transaction-results-title"
          tabindex="-1"
          class="text-lg font-semibold tabular-nums tracking-tight text-highlighted scroll-mt-36"
          aria-live="polite"
        >
          {{
            invalid ? "取引一覧" : `${detail.length.toLocaleString("ja-JP")}件`
          }}
        </h3>
        <div v-if="!invalid" class="flex flex-wrap items-center gap-2">
          <span class="text-xs text-muted">表示件数</span>
          <SegmentedControl
            :model-value="pageSize"
            label="1ページの表示件数"
            :options="
              pageSizes.map((size) => ({ value: size, label: `${size}件` }))
            "
            @update:model-value="setPageSize"
          />
        </div>
      </div>
      <p v-if="invalid" role="alert" class="text-sm text-warning">
        金額の下限を上限以下にしてください。
      </p>
      <template v-else>
        <p v-if="!linkSummary" class="text-xs text-muted">
          {{ rangeLabel(period) }}
        </p>
        <p v-if="linkSummary" class="text-xs text-muted">
          {{
            reportLink ? "選択した内訳の金額" : result.evidence(linked?.drill)
          }}
        </p>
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
  </section>
</template>
