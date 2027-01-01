<script setup lang="ts">
import { accountLabel } from "../utils/account-label";
import type { ReportEvidence } from "../utils/basic-report";
import { paths, preset, type Scope, sourceLine } from "../utils/explore";
import { normalizeMerchant, type Transaction } from "../utils/ledger";
import { defaults, type Range, rangeLabel } from "../utils/period";
import { matchesSearchTerms } from "../utils/search";
import { evaluateWidget } from "../utils/series";
import {
  activeTransactionFilters,
  clearTransactionFilter,
  type FilterField,
} from "../utils/transaction-filters";
import { copyScope } from "../utils/transaction-query";
import type { TransactionViewState } from "../utils/view-state";

const props = defineProps<{
  rows: Transaction[];
  period: Range;
  reportLink?: {
    period: Range;
    label: string;
    filters: string;
    entries: ReportEvidence[];
  };
  canReturn: boolean;
}>();
const emit = defineEmits<{ back: []; clear: [] }>();
const scope = ref(sourceLine("A", "all").scope);
const period = ref({ ...props.period });
const filterOpen = ref(false);
const revision = ref(0);

const search = ref("");
const searchInput = ref<{ focus(options?: FocusOptions): void }>();
function focusSearch(event: KeyboardEvent) {
  if (
    event.key === "/" &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.altKey &&
    !(
      event.target instanceof HTMLElement &&
      event.target.matches("input,textarea,[contenteditable=true]")
    ) &&
    !filterOpen.value
  ) {
    event.preventDefault();
    searchInput.value?.focus();
  }
}
onMounted(() => window.addEventListener("keydown", focusSearch));
onBeforeUnmount(() => window.removeEventListener("keydown", focusSearch));
const merchants = computed(
  () => new Map(props.rows.map((row) => [row.merchant, row.description])),
);
const filters = computed(() =>
  activeTransactionFilters(
    scope.value,
    period.value,
    (key) => merchants.value.get(key) ?? key,
  ),
);
const config = computed(() => {
  const def = preset("all", "none", "number");
  if (def.lines[0]) def.lines[0].scope = scope.value;
  return def;
});
const scopedDetail = computed(
  () =>
    props.reportLink?.entries ??
    evaluateWidget(
      props.rows,
      period.value,
      config.value,
      paths(props.rows),
    ).details(),
);
const detail = computed(() => {
  const terms = normalizeMerchant(search.value).split(/\s+/).filter(Boolean);
  if (!terms.length) return scopedDetail.value;
  return scopedDetail.value.filter(({ row }) =>
    matchesSearchTerms(
      [
        row.date,
        row.description,
        ...row.postings.flatMap((posting) => [
          posting.account,
          accountLabel(posting.account),
          posting.amount,
        ]),
        ...row.sources.map((source) => accountLabel(source)),
      ].join(" "),
      terms,
      "all",
    ),
  );
});
function openFilters() {
  revision.value++;
  filterOpen.value = true;
}
function apply(scopeValue: Scope, range: Range) {
  scope.value = scopeValue;
  period.value = range;
  filterOpen.value = false;
}
function remove(field: FilterField) {
  if (field === "period") period.value = { ...defaults(props.rows).all };
  else scope.value = clearTransactionFilter(scope.value, field);
}
function captureState(): TransactionViewState {
  return {
    scope: copyScope(scope.value),
    period: { ...period.value },
    search: search.value,
  };
}
function restoreState(state: TransactionViewState) {
  scope.value = copyScope(state.scope);
  period.value = { ...state.period };
  search.value = state.search;
  filterOpen.value = false;
}
defineExpose({ captureState, restoreState });
</script>
<template>
  <section class="ds-analysis" aria-label="取引一覧">
    <ContextToolbar
      title="取引一覧"
      heading-id="transactions-title"
      :subtitle="
        detail.length.toLocaleString('ja-JP') +
        '件 · ' +
        rangeLabel(reportLink?.period ?? period)
      "
      :back-label="canReturn ? '分析に戻る' : undefined"
      @back="emit('back')"
    >
      <template v-if="!reportLink" #dock>
        <DesignButton
          class="ds-filter-action"
          appearance="round"
          icon="i-lucide-list-filter"
          :aria-label="
            filters.length
              ? '絞り込み ' + filters.length + '件設定済み'
              : '絞り込み'
          "
          @click="openFilters"
        >
          <span
            v-if="filters.length"
            class="ds-filter-count"
            aria-hidden="true"
            >{{
              filters.length
            }}</span
          >
        </DesignButton>
      </template>
    </ContextToolbar>
    <div v-if="reportLink" class="ds-card ds-report-heading">
      <div>
        <p class="ds-basis">
          分析の絞り込み · {{ rangeLabel(reportLink.period) }}
        </p>
        <strong>{{ reportLink.label }} {{ reportLink.filters }}</strong>
      </div>
      <DesignButton @click="emit('clear')">絞り込みを解除</DesignButton>
    </div>
    <div class="ds-search-row">
      <DesignSearchField
        ref="searchInput"
        v-model="search"
        label="取引を検索"
      />
    </div>
    <div v-if="!reportLink && filters.length" class="ds-chips">
      <DesignChip
        v-for="filter in filters"
        :key="filter.field"
        :label="filter.label + '：' + filter.value"
        :title="filter.fullValue"
        :remove-label="filter.label + 'を解除'"
        @remove="remove(filter.field)"
      />
    </div>
    <p class="ds-basis" aria-live="polite">
      {{ detail.length.toLocaleString("ja-JP") }}件
    </p>
    <DesignTransactionRows :entries="detail" :show-debit="!reportLink" />
    <p v-if="!detail.length" class="ds-note">条件に合う取引はありません。</p>
    <DesignModal
      v-model:open="filterOpen"
      title="絞り込み"
      description="取引の条件を選択"
    >
      <template #content
        ><DesignTransactionFilters
          :key="revision"
          :rows="rows"
          :initial-scope="scope"
          :period="period"
          @apply="apply"
          @cancel="filterOpen = false"
        /></template
      >
    </DesignModal>
  </section>
</template>
