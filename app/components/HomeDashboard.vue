<script setup lang="ts">
import { categoryName, distinctLabels } from "../utils/account-label";
import { homeSummary } from "../utils/home";
import { formatYen, type Transaction } from "../utils/ledger";

const props = defineProps<{
  rows: Transaction[];
  months: string[];
  cashAccounts: string[];
}>();
const month = defineModel<string>("month", { required: true });
const emit = defineEmits<{
  category: [key: string, month: string];
  open: [report: "overview" | "balance" | "cash"];
}>();
const data = computed(() =>
  homeSummary(props.rows, month.value, props.cashAccounts),
);
const changeLabel = computed(() =>
  distinctLabels(
    data.value.breakdown.map((item) => item.key),
    (key) => categoryName(key, "expense"),
  ),
);
const monthOpen = ref(false);
const index = computed(() => props.months.indexOf(month.value));
function move(offset: number) {
  const next = props.months[index.value + offset];
  if (next) month.value = next;
}
const summary = computed(() => data.value.summary);
function tone(change: number) {
  return change > 0 ? "chobo-unfavorable" : change < 0 ? "chobo-favorable" : "";
}
// Reserve space for the sign and currency when figures get long.
function amountStyle(value: number) {
  return { "--characters": formatYen(Math.abs(value)).length + 1 };
}
</script>

<template>
  <section v-if="month" class="py-2" aria-label="振り返り">
    <div class="flex flex-wrap items-center justify-between gap-2 pb-3 sm:pb-5">
      <div>
        <h2
          class="text-xl sm:text-3xl font-semibold tracking-tight text-highlighted"
        >
          振り返り
        </h2>
      </div>
      <div class="flex flex-wrap items-center gap-x-5 gap-y-2">
        <div class="flex items-center gap-1">
          <UButton
            icon="i-lucide-chevron-left"
            aria-label="前の月"
            color="neutral"
            variant="ghost"
            :disabled="index <= 0"
            @click="move(-1)"
          />
          <UPopover
            v-model:open="monthOpen"
            :content="{ align: 'center', sideOffset: 6 }"
          >
            <UButton
              :aria-label="`表示月 ${month}`"
              trailing-icon="i-lucide-chevron-down"
              color="neutral"
              variant="outline"
              class="min-h-11 text-base sm:text-lg font-semibold tabular-nums"
              >{{ month.replace("-", "年") }}月</UButton
            >
            <template #content>
              <div class="w-[min(19rem,calc(100vw-2rem))] p-3">
                <MonthGrid
                  :value="month"
                  :months="months"
                  label="表示月を選択"
                  @select="
                    month = $event;
                    monthOpen = false;
                  "
                />
              </div>
            </template>
          </UPopover>
          <UButton
            icon="i-lucide-chevron-right"
            aria-label="次の月"
            color="neutral"
            variant="ghost"
            :disabled="index >= months.length - 1"
            @click="move(1)"
          />
        </div>

        <p class="hidden lg:block text-xs leading-5 text-muted">
          記録日<br class="hidden sm:block">
          {{ rows[0]?.date }} ～ {{ rows.at(-1)?.date }}
        </p>
      </div>
    </div>
    <div class="band metrics">
      <article class="panel hero">
        <div class="flex items-center justify-between gap-2">
          <h3>当月の収支</h3>
          <button
            type="button"
            class="report"
            @click="emit('open', 'overview')"
          >
            収支の分析 <UIcon name="i-lucide-arrow-right" />
          </button>
        </div>
        <template v-if="summary">
          <p class="mt-1 mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <AnimatedYen
              signed
              :value="summary.net"
              class="figure headline"
              :style="amountStyle(summary.net)"
            />
            <span
              v-if="summary.net"
              class="text-sm font-semibold whitespace-nowrap"
              :class="summary.net > 0 ? 'chobo-favorable' : 'chobo-unfavorable'"
              >{{
                summary.net > 0 ? "黒字" : "赤字"
              }}</span
            >
          </p>
          <dl
            :class="
              Math.max(Math.abs(summary.income), Math.abs(summary.expense)) >=
              10000000
                ? 'split-long'
                : ''
            "
            class="mt-auto grid grid-cols-2 gap-3"
          >
            <div>
              <dt>収入</dt>
              <dd class="figure"><AnimatedYen :value="summary.income" /></dd>
            </div>
            <div class="border-l border-default pl-5">
              <dt>支出</dt>
              <dd class="figure"><AnimatedYen :value="summary.expense" /></dd>
            </div>
          </dl>
        </template>
        <p v-else class="my-auto py-8">この月の取引記録はありません。</p>
      </article>
      <article class="panel">
        <h3>月末の純資産</h3>
        <AnimatedYen
          :value="data.balance.net"
          class="figure mt-1 lg:mt-3 text-highlighted"
          :style="amountStyle(data.balance.net)"
        />
        <UChart
          v-if="data.balance.history.length > 1"
          type="line"
          :data="data.balance.history"
          index="month"
          :categories="[{ key: 'net', label: '純資産' }]"
          :colors="['var(--ui-primary)']"
          :height="56"
          :x-axis="false"
          :y-axis="false"
          :grid="false"
          :format="formatYen"
          :transition="false"
          aria-label="直近の月末純資産（最大6か月）"
          class="my-2 hidden lg:block"
        />
        <dl class="mt-auto hidden lg:block space-y-1 py-2 text-sm">
          <div class="flex flex-wrap justify-between gap-1">
            <dt>資産</dt>
            <dd class="break-all font-semibold">
              <AnimatedYen :value="data.balance.assets" />
            </dd>
          </div>
          <div class="flex flex-wrap justify-between gap-1">
            <dt>負債</dt>
            <dd class="break-all font-semibold">
              <AnimatedYen :value="data.balance.liabilities" />
            </dd>
          </div>
        </dl>
        <p v-if="!data.balance.opening" class="text-xs text-warning">
          期首残高の仕訳を確認できません。
        </p>
        <button type="button" class="report" @click="emit('open', 'balance')">
          資産の詳細 <UIcon name="i-lucide-arrow-right" />
        </button>
      </article>
      <article class="panel">
        <h3>現預金の入出金差</h3>
        <template v-if="data.cashChange !== null">
          <AnimatedYen
            signed
            :value="data.cashChange"
            class="figure mt-1 lg:mt-3"
            :style="amountStyle(data.cashChange)"
            :class="
              data.cashChange > 0
                ? 'chobo-favorable'
                : data.cashChange < 0
                  ? 'chobo-unfavorable'
                  : ''
            "
          />
        </template>
        <p v-else class="mt-2 text-sm">
          {{
            !data.scope.length
              ? "対象口座なし"
              : data.opening !== null || data.mixed
                ? "通常の入出金なし"
                : "対象口座の記録なし"
          }}
        </p>
        <p v-if="data.opening !== null" class="mt-2 text-xs">
          別途、期首残高 {{ formatYen(data.opening) }}
        </p>
        <p v-if="data.mixed" class="mt-2 text-xs text-warning">
          期首残高を分離できない取引を除外
        </p>
        <p class="mt-auto hidden lg:block py-3 text-xs text-muted">
          現金・預金口座の入金から出金を引いた額です。期首残高と対象内の振替は含みません。
        </p>
        <button type="button" class="report" @click="emit('open', 'cash')">
          資金の流れ <UIcon name="i-lucide-arrow-right" />
        </button>
      </article>
    </div>
    <div class="band analysis">
      <article class="panel">
        <div
          class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1"
        >
          <h3>支出の振り返り</h3>
          <p v-if="data.comparison" class="text-sm">
            前月比
            <AnimatedYen
              signed
              :value="data.comparison.difference"
              class="ml-1 text-xl font-semibold"
              :class="tone(data.comparison.difference)"
            />
          </p>
        </div>
        <p v-if="data.comparison" class="mt-1 text-sm text-muted">
          前月 {{ formatYen(data.comparison.expense) }} → 当月
          {{ formatYen(summary?.expense ?? 0) }}
        </p>
        <p v-else class="mt-2 text-sm text-muted">
          {{
            !summary
              ? "この月の取引記録はありません。"
              : !data.breakdown.length
                ? "この月の支出記録はありません。"
                : "前月の支出記録がないため、当月のみ表示します。"
          }}
        </p>
        <template v-if="data.breakdown.length">
          <div
            class="category-row mt-4 pb-2 text-xs text-muted"
            aria-hidden="true"
          >
            <span>カテゴリから取引へ</span><span>当月</span
            ><span>{{ data.comparison ? "前月差" : "" }}</span>
          </div>
          <ul class="divide-y divide-default border-t border-default">
            <li v-for="item in data.breakdown" :key="item.key">
              <button
                type="button"
                class="category-row min-h-14 w-full py-2 text-sm hover:bg-elevated focus-visible:outline-2 focus-visible:outline-primary"
                @click="emit('category', item.key, item.month)"
              >
                <span class="text-left font-semibold text-primary"
                  >{{ changeLabel(item.key)
                  }}<span
                    v-if="item.amount === undefined"
                    class="block text-xs font-normal"
                    >前月の取引へ</span
                  ></span
                >
                <span
                  ><span class="sr-only">当月</span>{{
                    item.amount === undefined
                      ? "記録なし"
                      : formatYen(item.amount)
                  }}</span
                >
                <span
                  v-if="item.change !== null"
                  class="font-semibold"
                  :class="tone(item.change)"
                  ><span class="sr-only">前月差</span>{{
                    item.change > 0 ? "+" : ""
                  }}{{ formatYen(item.change) }}</span
                >
                <span v-else />
                <UIcon
                  name="i-lucide-chevron-right"
                  class="size-4 text-muted"
                />
              </button>
            </li>
          </ul>
        </template>
      </article>
      <HomeTrend :rows="data.trend" class="panel lg:max-h-96" />
    </div>
    <p class="text-xs leading-5 text-muted lg:hidden">
      記録日 {{ rows[0]?.date }} ～ {{ rows.at(-1)?.date }}
    </p>
    <p class="text-xs leading-5 text-muted">
      記録ベース · リアルタイムの残高や集計期間の網羅性は確認できません。
    </p>
  </section>
  <p v-else>取引記録がありません。</p>
</template>

<style scoped>
.band {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  border-top: 1px solid var(--ui-border-accented);
}
.panel {
  display: flex;
  flex-direction: column;
  min-width: 0;
  container-type: inline-size;
  padding-block: 1.5rem;
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}
.panel + .panel {
  border-top: 1px solid var(--ui-border);
}
h3 {
  color: var(--ui-text-highlighted);
  font-size: 1.125rem;
  font-weight: 600;
  line-height: 1.5;
}
.figure {
  font-size: clamp(1rem, 150cqi / var(--characters), 2rem);
  font-weight: 650;
  letter-spacing: -0.035em;
  line-height: 1.2;
}
.headline {
  color: var(--ui-text-highlighted);
  font-size: clamp(1.5rem, 135cqi / var(--characters), 4.25rem);
}
.hero dt {
  color: var(--ui-text-muted);
  font-size: 0.875rem;
}
.hero dd {
  font-size: clamp(1rem, 5.6cqi, 1.625rem);
  margin-top: 0.375rem;
}
@container (max-width: 30rem) {
  .split-long {
    display: flex;
    flex-direction: column;
  }
  .split-long > div {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    border: none;
    padding: 0;
  }
}
.report {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  min-height: 2.5rem;
  align-self: flex-start;
  font-size: 0.8125rem;
  font-weight: 600;
  cursor: pointer;
  color: var(--ui-primary);
}
.category-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 26%) minmax(0, 26%) 1rem;
  align-items: center;
  text-align: right;
  gap: 0.375rem;
}
.category-row > :first-child {
  text-align: left;
}
@media (width < 1024px) {
  .panel {
    padding-block: 1rem;
  }
  .metrics {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    column-gap: 1rem;
  }
  .metrics .hero {
    grid-column: 1 / -1;
    padding-top: 0.5rem;
  }
  .metrics .panel:not(.hero) h3 {
    font-size: 0.875rem;
  }
  .metrics .panel:not(.hero) .figure {
    font-size: clamp(1rem, 150cqi / var(--characters), 1.5rem);
  }
  .metrics .report {
    margin-top: auto;
  }
  .analysis .panel + .panel {
    border-top: 1px solid var(--ui-border);
  }
}
.report:hover {
  text-decoration: underline;
}
@media (min-width: 1024px) {
  .band {
    --gutter: clamp(1.5rem, 2.5vw, 2.5rem);
    padding-block: 2rem;
    column-gap: var(--gutter);
  }
  .metrics {
    grid-template-columns: 2fr 1.2fr 1.1fr;
  }
  .analysis {
    grid-template-columns: 1.4fr 1fr;
  }
  .band .panel {
    padding-block: 0;
  }
  .panel + .panel {
    border-top: none;
    border-left: 1px solid var(--ui-border);
    padding-left: var(--gutter);
  }
}
</style>
