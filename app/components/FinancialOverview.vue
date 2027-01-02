<script setup lang="ts">
import type {
  Filter,
  Metric,
  ReportKind,
  ReportSelection,
} from "../utils/basic-report";
import { financialOverview } from "../utils/financial-overview";
import type { Transaction } from "../utils/ledger";
import { defaults, type Range, rangeLabel } from "../utils/period";

const props = defineProps<{
  rows: Transaction[];
  active: boolean;
  dataLabel: string;
}>();
const range = defineModel<Range>("range", { required: true });
const emit = defineEmits<{
  inspect: [selection: ReportSelection];
}>();
const limits = computed(() => defaults(props.rows));
const overview = computed(() => financialOverview(props.rows, range.value));
const balanceMode = ref<"balance" | "change">("balance");
const balanceOptions = [
  { value: "balance" as const, label: "残高" },
  { value: "change" as const, label: "月別増減" },
];
const snapshot = computed(() => {
  const basis = range.value.all
    ? "最新の記録時点"
    : `${range.value.end} 月末時点`;
  const latest = props.rows
    .filter((row) => row.date.slice(0, 7) <= range.value.end)
    .at(-1)?.date;
  return `${basis} · ${latest ? `最終記録 ${latest}` : "記録なし"}`;
});
const bsMetrics = computed(() => [
  {
    label: "純資産",
    value: overview.value.balance.net,
    metric: "net" as const,
  },
  {
    label: "資産",
    value: overview.value.balance.assets,
    metric: "positive" as const,
  },
  {
    label: "負債",
    value: overview.value.balance.liabilities,
    metric: "negative" as const,
  },
]);
const plMetrics = computed(() => [
  {
    label: "差引収支",
    value: overview.value.profit.net,
    metric: "net" as const,
  },
  {
    label: "収入",
    value: overview.value.profit.income,
    metric: "positive" as const,
  },
  {
    label: "支出",
    value: overview.value.profit.expense,
    metric: "negative" as const,
  },
]);
const cfMetrics = computed(() => [
  {
    label: "現預金の入出金差",
    value: overview.value.cash.net,
    metric: "net" as const,
  },
  {
    label: "入金",
    value: overview.value.cash.inflow,
    metric: "positive" as const,
  },
  {
    label: "出金",
    value: overview.value.cash.outflow,
    metric: "negative" as const,
  },
]);
function inspect(
  kind: ReportKind,
  metric: Metric,
  key?: string,
  axis?: Filter["axis"],
  label?: string,
  month?: string,
  graph?: string,
) {
  const filters: Filter[] = [];
  if (key !== undefined && axis)
    filters.push({ axis, key, label: label ?? key });
  if (month && kind !== "bs")
    filters.push({
      axis: "month",
      key: month,
      label: `${month.replace("-", "年")}月`,
    });
  emit("inspect", {
    kind,
    metric,
    period: { ...range.value },
    graph,
    breakdownMonth: kind === "bs" ? month : undefined,
    balanceMode: balanceMode.value,
    filters,
    delta: kind === "bs" && !!month && balanceMode.value === "change",
  });
}
function captureState() {
  return balanceMode.value;
}
function restoreState(state: "balance" | "change") {
  balanceMode.value = state;
}
defineExpose({ captureState, restoreState });
</script>

<template>
  <div class="ds-home">
    <ContextToolbar
      title="ホーム"
      heading-id="home-title"
      :active="active"
      :subtitle="rangeLabel(range)"
    />
    <div class="ds-report-heading ds-journal-banner">
      <span class="ds-basis">{{ dataLabel }}</span>
    </div>
    <PeriodFilter v-model:range="range" :limits="limits" presets />
    <section class="ds-report-section" aria-labelledby="overview-bs">
      <div class="ds-report-heading">
        <div>
          <h2 id="overview-bs" class="ds-section-title">資産・負債の概要</h2>
          <p class="ds-basis">{{ snapshot }}</p>
        </div>
        <DesignButton
          appearance="round"
          icon="i-lucide-chevron-right"
          aria-label="資産・負債の分析を表示"
          @click="inspect('bs', 'net')"
        />
      </div>
      <div class="ds-metrics">
        <OverviewMetric
          v-for="metric in bsMetrics"
          :key="metric.metric"
          :label="metric.label"
          :value="metric.value"
          @click="inspect('bs', metric.metric)"
        />
      </div>
      <div class="ds-bs-grid">
        <OverviewBalance
          :assets="overview.balance.assets"
          :liabilities="overview.balance.liabilities"
          :net="overview.balance.net"
          @inspect="
            (key) =>
              inspect(
                'bs',
                key,
                undefined,
                undefined,
                undefined,
                undefined,
                'balance',
              )
          "
        />
        <OverviewComposition
          compact
          label="資産の内訳"
          :entries="overview.assets"
          @inspect="
            (key) =>
              inspect(
                'bs',
                'positive',
                key,
                'account',
                overview.assets.find((row) => row.key === key)?.label,
                undefined,
                'assets',
              )
          "
        />
        <OverviewComposition
          compact
          label="負債の内訳"
          :entries="overview.liabilities"
          @inspect="
            (key) =>
              inspect(
                'bs',
                'negative',
                key,
                'account',
                overview.liabilities.find((row) => row.key === key)?.label,
                undefined,
                'debt',
              )
          "
        />
      </div>
      <section class="ds-panel">
        <div class="ds-report-heading">
          <DesignSegments
            v-model="balanceMode"
            class="ds-trend-mode"
            label="残高・月別増減"
            :options="balanceOptions"
          />
        </div>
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
              inspect(
                'bs',
                key,
                undefined,
                undefined,
                undefined,
                month,
                'trend',
              )
          "
        />
      </section>
    </section>
    <section class="ds-report-section" aria-labelledby="overview-pl">
      <div class="ds-report-heading">
        <div>
          <h2 id="overview-pl" class="ds-section-title">収支の概要</h2>
          <p class="ds-basis">{{ rangeLabel(range) }}の合計</p>
        </div>
        <DesignButton
          appearance="round"
          icon="i-lucide-chevron-right"
          aria-label="収支の分析を表示"
          @click="inspect('pl', 'net')"
        />
      </div>
      <div class="ds-metrics">
        <OverviewMetric
          v-for="metric in plMetrics"
          :key="metric.metric"
          :label="metric.label"
          :value="metric.value"
          @click="inspect('pl', metric.metric)"
        />
      </div>
      <section class="ds-panel">
        <OverviewTrend
          :points="overview.profitTrend"
          mode="flow"
          :labels="['収入', '支出', '差引収支']"
          label="収入・支出の推移"
          @select="
            (month, key) =>
              inspect(
                'pl',
                key,
                undefined,
                undefined,
                undefined,
                month,
                'trend',
              )
          "
        />
      </section>
      <div class="ds-pl-grid">
        <OverviewRanking
          label="科目別支出"
          :entries="overview.expenseCategories"
          @inspect="
            (key) =>
              inspect(
                'pl',
                'negative',
                key,
                'category',
                overview.expenseCategories.find((row) => row.key === key)
                  ?.label,
                undefined,
                'account',
              )
          "
        />
        <OverviewRanking
          label="取引先別支出"
          :entries="overview.expenseMerchants"
          @inspect="
            (key) =>
              inspect(
                'pl',
                'negative',
                key,
                'merchant',
                overview.expenseMerchants.find((row) => row.key === key)?.label,
                undefined,
                'merchant',
              )
          "
        />
      </div>
    </section>
    <section class="ds-report-section" aria-labelledby="overview-cf">
      <div class="ds-report-heading">
        <div>
          <h2 id="overview-cf" class="ds-section-title">お金の流れの概要</h2>
          <p class="ds-basis">{{ rangeLabel(range) }}の合計</p>
        </div>
        <DesignButton
          appearance="round"
          icon="i-lucide-chevron-right"
          aria-label="お金の流れの分析を表示"
          @click="inspect('cf', 'net')"
        />
      </div>
      <div class="ds-metrics">
        <OverviewMetric
          v-for="metric in cfMetrics"
          :key="metric.metric"
          :label="metric.label"
          :value="metric.value"
          @click="inspect('cf', metric.metric)"
        />
      </div>
      <OverviewCashFlow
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
            inspect('cf', metric, key, 'account', label, undefined, 'sankey')
        "
      />
      <section class="ds-panel">
        <OverviewTrend
          :points="overview.cashTrend"
          mode="flow"
          :labels="['入金', '出金', '入出金差']"
          label="入金・出金の推移"
          @select="
            (month, key) =>
              inspect(
                'cf',
                key,
                undefined,
                undefined,
                undefined,
                month,
                'trend',
              )
          "
        />
      </section>
    </section>
  </div>
</template>
