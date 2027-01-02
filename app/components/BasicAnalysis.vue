<script setup lang="ts">
import {
  type Axis,
  type Filter,
  filterContributions,
  type Metric,
  type ReportSelection,
  reportContributions,
  reportDefinition,
  reportEvidence,
  reportGroups,
  reportTotal,
} from "../utils/basic-report";
import { financialOverview } from "../utils/financial-overview";
import { formatYen, type Transaction } from "../utils/ledger";
import { defaults, type Range, rangeLabel, singleMonth } from "../utils/period";
import type { ReportViewState } from "../utils/view-state";

const props = defineProps<{
  rows: Transaction[];
  selection: ReportSelection;
  range: Range;
  active: boolean;
  backLabel: string;
}>();
const emit = defineEmits<{
  back: [];
  transactions: [
    period: Range,
    label: string,
    filters: string,
    entries: ReturnType<typeof reportEvidence>,
  ];
}>();
const report = computed(() => reportDefinition(props.selection.kind));
const period = ref({ ...(props.selection.period ?? props.range) });
const metric = ref<Metric>(props.selection.metric);
const filters = ref<Filter[]>([...(props.selection.filters ?? [])]);
const delta = ref(props.selection.delta ?? false);
const breakdownMonth = ref(props.selection.breakdownMonth);
const breakdownPeriod = computed(() =>
  breakdownMonth.value ? singleMonth(breakdownMonth.value) : period.value,
);
const breakdown = ref<HTMLElement>();
watch(
  period,
  (value) => {
    if (value.start !== value.end) delta.value = false;
    breakdownMonth.value = undefined;
  },
  { flush: "sync" },
);
const axes: { value: Axis; label: string }[] = [
  { value: "account", label: "科目別" },
  { value: "merchant", label: "取引先別" },
  { value: "month", label: "月別" },
];
const axis = ref<Axis>("account");
const available = computed(() =>
  axes.filter(
    (option) =>
      !filters.value.some(
        (f) =>
          f.axis === option.value ||
          (f.axis === "category" && option.value === "account"),
      ),
  ),
);
watch(
  available,
  (options) => {
    if (!options.some((item) => item.value === axis.value))
      axis.value = options[0]?.value ?? "account";
  },
  { immediate: true },
);
const limits = computed(() => defaults(props.rows));
const overview = computed(() => financialOverview(props.rows, period.value));
const values = computed(() =>
  reportContributions(
    props.rows,
    report.value.kind,
    breakdownPeriod.value,
    delta.value,
  ),
);
const filtered = computed(() =>
  filterContributions(values.value, metric.value, filters.value),
);
const groups = computed(() =>
  available.value.length ? reportGroups(filtered.value, axis.value) : [],
);
const total = computed(() => reportTotal(filtered.value));
const fullMetrics = computed(() => {
  const o = overview.value;
  return report.value.kind === "bs"
    ? {
        net: o.balance.net,
        positive: o.balance.assets,
        negative: o.balance.liabilities,
      }
    : report.value.kind === "pl"
      ? {
          net: o.profit.net,
          positive: o.profit.income,
          negative: o.profit.expense,
        }
      : { net: o.cash.net, positive: o.cash.inflow, negative: o.cash.outflow };
});
const kinds = ["net", "positive", "negative"] as const;
const overviewOptions = computed(() =>
  report.value.kind === "bs"
    ? [
        { value: "balance", label: "バランス" },
        { value: "assets", label: "資産内訳" },
        { value: "debt", label: "負債内訳" },
        { value: "trend", label: "推移" },
      ]
    : report.value.kind === "pl"
      ? [
          { value: "trend", label: "推移" },
          { value: "account", label: "科目別" },
          { value: "merchant", label: "取引先別" },
        ]
      : [
          { value: "sankey", label: "お金の流れ" },
          { value: "trend", label: "推移" },
        ],
);
const graph = ref(
  props.selection.graph ?? overviewOptions.value[0]?.value ?? "trend",
);
const overviewMetric = ref<"positive" | "negative">(
  props.selection.metric === "positive" ? "positive" : "negative",
);
const balanceMode = ref<"balance" | "change">(
  props.selection.balanceMode ?? "balance",
);
const balanceOptions = [
  { value: "balance" as const, label: "残高" },
  { value: "change" as const, label: "月別増減" },
];
const plMetricOptions = [
  { value: "positive" as const, label: "収入" },
  { value: "negative" as const, label: "支出" },
];
const overviewCategories = computed(() =>
  overviewMetric.value === "positive"
    ? overview.value.incomeCategories
    : overview.value.expenseCategories,
);
const overviewMerchants = computed(() =>
  overviewMetric.value === "positive"
    ? overview.value.incomeMerchants
    : overview.value.expenseMerchants,
);
function chooseMetric(value: Metric) {
  breakdownMonth.value = undefined;
  metric.value = value;
  filters.value = [];
  delta.value = false;
  axis.value = "account";
}
function pickGroup(key: string, label?: string) {
  if (!available.value.length) return;
  const name =
    label ?? groups.value.find((row) => row.key === key)?.label ?? key;
  filters.value = [...filters.value, { axis: axis.value, key, label: name }];
}
function selectOverview(
  value: Metric,
  key?: string,
  filterAxis?: Filter["axis"],
  label?: string,
  month?: string,
) {
  chooseMetric(value);
  if (month) {
    if (report.value.kind === "bs") {
      breakdownMonth.value = month;
      delta.value = balanceMode.value === "change";
    } else
      filters.value = [
        { axis: "month", key: month, label: month.replace("-", "年") + "月" },
      ];
  } else if (key !== undefined && filterAxis)
    filters.value = [{ axis: filterAxis, key, label: label ?? key }];
  nextTick(() => breakdown.value?.scrollIntoView({ block: "start" }));
}
function clear() {
  breakdownMonth.value = undefined;
  filters.value = [];
  delta.value = false;
  axis.value = "account";
}
function removeFilter(index: number) {
  filters.value = filters.value.filter((_, i) => i !== index);
}
function showTransactions() {
  emit(
    "transactions",
    breakdownPeriod.value,
    report.value[metric.value],
    filters.value.map((f) => f.label).join(" · "),
    reportEvidence(filtered.value),
  );
}
function captureState(): ReportViewState {
  return {
    period: { ...period.value },
    metric: metric.value,
    filters: filters.value.map((filter) => ({ ...filter })),
    delta: delta.value,
    breakdownMonth: breakdownMonth.value,
    axis: axis.value,
    graph: graph.value,
    overviewMetric: overviewMetric.value,
    balanceMode: balanceMode.value,
  };
}
function restoreState(state: ReportViewState) {
  period.value = { ...state.period };
  metric.value = state.metric;
  filters.value = state.filters.map((filter) => ({ ...filter }));
  delta.value = state.delta;
  breakdownMonth.value = state.breakdownMonth;
  axis.value = state.axis;
  graph.value = state.graph;
  overviewMetric.value = state.overviewMetric;
  balanceMode.value = state.balanceMode;
}
defineExpose({ captureState, restoreState });
</script>
<template>
  <div class="ds-analysis">
    <ContextToolbar
      :title="report.label"
      :subtitle="rangeLabel(period)"
      heading-id="analysis-title"
      :active="active"
      :back-label="backLabel"
      @back="emit('back')"
    />
    <p class="ds-basis">{{ report.description }}</p>
    <PeriodFilter v-model:range="period" :limits="limits" presets />
    <div class="ds-metrics">
      <OverviewMetric
        v-for="kind in kinds"
        :key="kind"
        :label="report[kind]"
        :value="fullMetrics[kind]"
        :selected="metric === kind"
        @click="chooseMetric(kind)"
      />
    </div>
    <section class="ds-report-section" aria-label="選択期間の全体">
      <h3 class="ds-section-title">選択期間の全体</h3>
      <DesignSegments
        v-model="graph"
        :options="overviewOptions"
        label="概要グラフ"
        class="ds-overview-tabs"
      />
      <template v-if="report.kind === 'bs'">
        <OverviewBalance
          v-if="graph === 'balance'"
          :assets="overview.balance.assets"
          :liabilities="overview.balance.liabilities"
          :net="overview.balance.net"
          @inspect="(value) => selectOverview(value)"
        />
        <OverviewComposition
          v-else-if="graph === 'assets' || graph === 'debt'"
          :label="graph === 'assets' ? '資産の内訳' : '負債の内訳'"
          :entries="graph === 'assets' ? overview.assets : overview.liabilities"
          @inspect="
            (key) =>
              selectOverview(
                graph === 'assets' ? 'positive' : 'negative',
                key,
                'account',
                (graph === 'assets'
                  ? overview.assets
                  : overview.liabilities
                ).find((row) => row.key === key)?.label,
              )
          "
        />
        <template v-else>
          <DesignSegments
            v-model="balanceMode"
            :options="balanceOptions"
            label="残高・月別増減"
            class="ds-trend-mode"
          />
          <OverviewTrend
            :points="
              balanceMode === 'balance'
                ? overview.balanceTrend
                : overview.balanceChange
            "
            :mode="balanceMode"
            :labels="['資産', '負債', '純資産']"
            label="資産・負債・純資産の推移"
            @select="
              (month, key) =>
                selectOverview(key, undefined, undefined, undefined, month)
            "
          />
        </template>
      </template>
      <template v-else-if="report.kind === 'pl'">
        <OverviewTrend
          v-if="graph === 'trend'"
          :points="overview.profitTrend"
          mode="flow"
          :labels="['収入', '支出', '差引収支']"
          label="収入・支出の推移"
          @select="
            (month, key) =>
              selectOverview(key, undefined, undefined, undefined, month)
          "
        />
        <template v-else>
          <DesignSegments
            v-model="overviewMetric"
            :options="plMetricOptions"
            label="収入・支出"
            class="ds-trend-mode"
          />
          <OverviewComposition
            v-if="graph === 'account'"
            :label="'科目別' + report[overviewMetric]"
            :entries="overviewCategories"
            @inspect="
              (key) =>
                selectOverview(
                  overviewMetric,
                  key,
                  'category',
                  overviewCategories.find((row) => row.key === key)?.label,
                )
            "
          />
          <OverviewRanking
            v-else
            :label="'取引先別' + report[overviewMetric]"
            :entries="overviewMerchants"
            all
            @inspect="
              (key) =>
                selectOverview(
                  overviewMetric,
                  key,
                  'merchant',
                  overviewMerchants.find((row) => row.key === key)?.label,
                )
            "
          />
        </template>
      </template>
      <template v-else>
        <OverviewCashFlow
          v-if="graph === 'sankey'"
          :diagram="overview.cashDiagram"
          :opening="overview.opening"
          :ending="overview.ending"
          :inflow="overview.cash.inflow"
          :outflow="overview.cash.outflow"
          :adjustment="overview.cash.opening.amount"
          :mixed="overview.cash.mixedChange"
          :mixed-count="overview.cash.mixed.ids.length"
          @inspect="
            (metric, key, label) =>
              selectOverview(metric, key, 'account', label)
          "
        />
        <OverviewTrend
          v-else
          :points="overview.cashTrend"
          mode="flow"
          :labels="['入金', '出金', '入出金差']"
          label="入金・出金の推移"
          @select="
            (month, key) =>
              selectOverview(key, undefined, undefined, undefined, month)
          "
        />
      </template>
    </section>
    <section ref="breakdown" class="ds-breakdown" aria-label="内訳を調べる">
      <h3 class="ds-section-title">内訳を調べる</h3>
      <div class="ds-card ds-report-heading">
        <span>{{ report[metric] }}{{ delta ? "の前月比増減" : "" }}</span
        ><strong class="ds-report-total">{{ formatYen(total) }}</strong>
      </div>
      <div v-if="filters.length || breakdownMonth" class="ds-chips">
        <DesignChip
          v-if="breakdownMonth"
          :label="breakdownMonth"
          @remove="
            breakdownMonth = undefined;
            delta = false;
          "
        />
        <DesignChip
          v-for="(filter, i) in filters"
          :key="filter.axis"
          :label="filter.label"
          @remove="removeFilter(i)"
        />
        <DesignButton @click="clear">すべて解除</DesignButton>
      </div>
      <template v-if="available.length">
        <DesignSegments
          v-model="axis"
          label="内訳の切り口"
          :options="available"
        />
        <ReportBreakdown
          :groups="groups"
          :axis="axis"
          :range="breakdownPeriod"
          :allow-donut="metric !== 'net'"
          @select="pickGroup"
        />
      </template>
      <DesignButton
        appearance="primary"
        trailing-icon="i-lucide-chevron-right"
        :disabled="!filtered.length"
        @click="showTransactions"
        >対象の取引を表示</DesignButton
      >
    </section>
  </div>
</template>
