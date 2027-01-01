<script setup lang="ts">
import { sameRange } from "../utils/edit-state";
import type { Drill } from "../utils/explore";
import { financialOverview } from "../utils/financial-overview";
import { formatYen, type Transaction } from "../utils/ledger";
import {
  defaults,
  type Range,
  rangeLabel,
  shift,
  singleMonth,
  yearRange,
} from "../utils/period";

const props = defineProps<{ rows: Transaction[]; active: boolean }>();
const range = defineModel<Range>("range", { required: true });
const emit = defineEmits<{
  inspect: [id: number, drill?: Drill, period?: Range];
}>();
const limits = computed(() => defaults(props.rows));
const overview = computed(() => financialOverview(props.rows, range.value));
const balanceMode = ref<"balance" | "change">("balance");
const balanceOptions = [
  { value: "balance" as const, label: "残高" },
  { value: "change" as const, label: "月別増減" },
];
const profitKind = ref<"expense" | "income">("expense");
const profitOptions = [
  { value: "expense" as const, label: "支出" },
  { value: "income" as const, label: "収入" },
];
const now = new Date();
const current = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
const choices = computed(() => [
  { value: "current", label: "今月", range: singleMonth(current) },
  { value: "previous", label: "先月", range: singleMonth(shift(current, -1)) },
  { value: "year", label: "今年", range: yearRange(current.slice(0, 4)) },
  { value: "all", label: "全期間", range: limits.value.all },
]);
const periodMode = computed({
  get: () =>
    range.value.all
      ? "all"
      : (choices.value.find(
          (choice) => !choice.range.all && sameRange(choice.range, range.value),
        )?.value ?? "custom"),
  set: (value: string) => {
    const choice = choices.value.find((item) => item.value === value);
    if (choice) range.value = { ...choice.range };
  },
});
const snapshot = computed(() =>
  range.value.all ? "最新の記録時点" : `${range.value.end} 月末`,
);
const bsIds = { positive: 12, negative: 13, net: 2 };
const plIds = { positive: 20, negative: 4, net: 1 };
const cfIds = { positive: 16, negative: 17, net: 3 };
const bsMetrics = computed(() => [
  { label: "純資産", value: overview.value.balance.net, id: 2 },
  { label: "資産", value: overview.value.balance.assets, id: 12 },
  { label: "負債", value: overview.value.balance.liabilities, id: 13 },
]);
const plMetrics = computed(() => [
  { label: "差引収支", value: overview.value.profit.net, id: 1 },
  { label: "収入", value: overview.value.profit.income, id: 20 },
  { label: "支出", value: overview.value.profit.expense, id: 4 },
]);
const cfMetrics = computed(() => [
  { label: "現預金の入出金差", value: overview.value.cash.net, id: 3 },
  { label: "入金", value: overview.value.cash.inflow, id: 16 },
  { label: "出金", value: overview.value.cash.outflow, id: 17 },
]);
const profitCategories = computed(() =>
  profitKind.value === "income"
    ? overview.value.incomeCategories
    : overview.value.expenseCategories,
);
const profitMerchants = computed(() =>
  profitKind.value === "income"
    ? overview.value.incomeMerchants
    : overview.value.expenseMerchants,
);
const categoryId = computed(() => (profitKind.value === "income" ? 20 : 4));
const merchantId = computed(() => (profitKind.value === "income" ? 21 : 9));
function inspect(id: number, key?: string, month?: string) {
  emit(
    "inspect",
    id,
    key === undefined ? undefined : { key },
    month ? singleMonth(month) : undefined,
  );
}
</script>

<template>
  <div class="space-y-4">
    <ContextToolbar
      title="ホーム"
      heading-id="home-title"
      :active="active"
    > </ContextToolbar>
    <div class="flex flex-wrap items-center justify-between gap-2">
      <SegmentedControl
        v-model="periodMode"
        label="表示期間"
        :options="choices"
      />
      <PeriodFilter
        v-model:range="range"
        :limits="limits"
        :show-label="false"
      />
    </div>
    <section class="overview-section space-y-3" aria-labelledby="overview-bs">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="overview-bs" class="text-lg font-semibold">
            資産・負債の概要
          </h2>
          <p class="text-xs text-muted">{{ snapshot }}</p>
        </div>
        <UButton
          variant="ghost"
          trailing-icon="i-lucide-chevron-right"
          @click="inspect(2)"
          >分析を見る</UButton
        >
      </div>
      <div class="grid grid-cols-3 gap-2">
        <button
          v-for="metric in bsMetrics"
          :key="metric.id"
          type="button"
          class="overview-metric"
          @click="inspect(metric.id)"
        >
          <span class="block text-xs text-muted">{{ metric.label }}</span
          ><strong class="block tabular-nums wrap-anywhere">{{
            formatYen(metric.value)
          }}</strong>
        </button>
      </div>
      <div class="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        <OverviewBalance
          :assets="overview.balance.assets"
          :liabilities="overview.balance.liabilities"
          :net="overview.balance.net"
          @inspect="(key) => inspect(bsIds[key])"
        />
        <OverviewComposition
          label="資産の内訳"
          :entries="overview.assets"
          @inspect="inspect(12)"
        />
        <OverviewComposition
          label="負債の内訳"
          :entries="overview.liabilities"
          @inspect="inspect(13)"
        />
      </div>
      <section class="overview-panel">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h3 class="text-sm font-semibold">資産・負債・純資産の推移</h3>
          <SegmentedControl
            v-model="balanceMode"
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
          @select="(month, key) => inspect(bsIds[key], undefined, month)"
        />
      </section>
    </section>
    <section class="overview-section space-y-3" aria-labelledby="overview-pl">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="overview-pl" class="text-lg font-semibold">収支の概要</h2>
          <p class="text-xs text-muted">{{ rangeLabel(range) }}の合計</p>
        </div>
        <UButton
          variant="ghost"
          trailing-icon="i-lucide-chevron-right"
          @click="inspect(6)"
          >分析を見る</UButton
        >
      </div>
      <div class="grid grid-cols-3 gap-2">
        <button
          v-for="metric in plMetrics"
          :key="metric.id"
          type="button"
          class="overview-metric"
          @click="inspect(metric.id)"
        >
          <span class="block text-xs text-muted">{{ metric.label }}</span
          ><strong class="block tabular-nums wrap-anywhere">{{
            formatYen(metric.value)
          }}</strong>
        </button>
      </div>
      <section class="overview-panel">
        <h3 class="text-sm font-semibold">収入・支出の推移</h3>
        <OverviewTrend
          :points="overview.profitTrend"
          mode="flow"
          :labels="['収入', '支出', '差引収支']"
          label="収入・支出の推移"
          @select="(month, key) => inspect(plIds[key], undefined, month)"
        />
      </section>
      <SegmentedControl
        v-model="profitKind"
        label="収入・支出の内訳"
        :options="profitOptions"
      />
      <div class="grid gap-3 md:grid-cols-2">
        <OverviewComposition
          :label="profitKind === 'income' ? '科目別収入' : '科目別支出'"
          :entries="profitCategories"
          @inspect="inspect(categoryId)"
        />
        <OverviewRanking
          :label="profitKind === 'income' ? '取引先別収入' : '取引先別支出'"
          :entries="profitMerchants"
          @inspect="(key) => inspect(merchantId, key)"
        />
      </div>
    </section>
    <section class="overview-section space-y-3" aria-labelledby="overview-cf">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="overview-cf" class="text-lg font-semibold">
            お金の流れの概要
          </h2>
          <p class="text-xs text-muted">{{ rangeLabel(range) }}の合計</p>
        </div>
        <UButton
          variant="ghost"
          trailing-icon="i-lucide-chevron-right"
          @click="inspect(3)"
          >分析を見る</UButton
        >
      </div>
      <div class="grid grid-cols-3 gap-2">
        <button
          v-for="metric in cfMetrics"
          :key="metric.id"
          type="button"
          class="overview-metric"
          @click="inspect(metric.id)"
        >
          <span class="block text-xs text-muted">{{ metric.label }}</span
          ><strong class="block tabular-nums wrap-anywhere">{{
            formatYen(metric.value)
          }}</strong>
        </button>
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
      />
      <section class="overview-panel">
        <h3 class="text-sm font-semibold">入金・出金の推移</h3>
        <OverviewTrend
          :points="overview.cashTrend"
          mode="flow"
          :labels="['入金', '出金', '入出金差']"
          label="入金・出金の推移"
          @select="(month, key) => inspect(cfIds[key], undefined, month)"
        />
      </section>
    </section>
  </div>
</template>
