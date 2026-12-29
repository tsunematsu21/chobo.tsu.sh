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
const emit = defineEmits<{ open: [report: "overview" | "balance" | "cash"] }>();
const data = computed(() =>
  homeSummary(props.rows, month.value, props.cashAccounts),
);
const changeLabel = computed(() =>
  distinctLabels(
    data.value.changes.map((item) => item.key),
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
const spending = computed(() => summary.value?.entries.slice(0, 5) ?? []);
const ratio = computed(() => {
  const row = summary.value;
  if (!row || row.income <= 0 || row.expense < 0) return null;
  return {
    over: row.expense > row.income,
    width:
      (100 * Math.min(row.expense, row.income)) /
      Math.max(row.expense, row.income),
  };
});
// Reserve space for the sign and currency when figures get long.
function amountStyle(value: number) {
  return { "--characters": formatYen(Math.abs(value)).length + 1 };
}
</script>

<template>
  <section v-if="month" class="py-2" aria-label="ホーム">
    <div class="flex flex-wrap items-center justify-between gap-3 pb-6">
      <div>
        <h2 class="text-3xl font-semibold tracking-tight text-highlighted">
          家計の概要
        </h2>
        <p class="mt-2 text-sm text-muted">
          取り込んだ帳簿から選択月の家計を振り返ります。
        </p>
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
              class="min-h-11 text-lg font-semibold tabular-nums"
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

        <p class="text-xs leading-5 text-muted">
          記録日<br class="hidden sm:block">
          {{ rows[0]?.date }} ～ {{ rows.at(-1)?.date }}
        </p>
      </div>
    </div>
    <div class="band metrics">
      <article class="panel hero">
        <div class="flex items-center justify-between gap-2">
          <h3>差引収支</h3>
          <button
            type="button"
            class="report"
            @click="emit('open', 'overview')"
          >
            収支を見る <UIcon name="i-lucide-arrow-right" />
          </button>
        </div>
        <template v-if="summary">
          <p class="mt-1 mb-6 flex flex-wrap items-baseline gap-x-3 gap-y-1">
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
          <div v-if="ratio" class="mt-5">
            <div
              class="h-1.5 overflow-hidden rounded-full bg-accented"
              aria-hidden="true"
            >
              <div
                class="h-full bg-primary"
                :style="{ width: `${ratio.width}%` }"
              />
            </div>
            <p class="mt-2 text-xs">
              {{
                ratio.over ? "支出のうち収入で賄えた割合" : "収入に占める支出"
              }} {{ ratio.width.toFixed(1) }}%<span v-if="ratio.over">
                · 支出超過 {{ formatYen(-summary.net) }}</span
              >
            </p>
          </div>
        </template>
        <p v-else class="my-auto py-8">この月の取引記録はありません。</p>
      </article>
      <article class="panel">
        <h3>
          純資産 <span class="text-xs font-normal text-muted">選択月末</span>
        </h3>
        <AnimatedYen
          :value="data.balance.net"
          class="figure mt-3 text-highlighted"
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
          class="my-2"
        />
        <dl class="mt-auto space-y-1 py-2 text-sm">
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
          資産・負債を見る <UIcon name="i-lucide-arrow-right" />
        </button>
      </article>
      <article class="panel">
        <h3>当月の現預金増減</h3>
        <template v-if="data.cashChange !== null">
          <AnimatedYen
            signed
            :value="data.cashChange"
            class="figure mt-3"
            :style="amountStyle(data.cashChange)"
            :class="
              data.cashChange > 0
                ? 'chobo-favorable'
                : data.cashChange < 0
                  ? 'chobo-unfavorable'
                  : ''
            "
          />
          <p class="mt-3 text-sm">
            {{
              data.cashChange > 0
                ? "現預金が増加"
                : data.cashChange < 0
                  ? "現預金が減少"
                  : "増減なし"
            }}
          </p>
        </template>
        <p v-else class="mt-3 text-sm">
          {{
            data.scope.length
              ? "この月の対象口座に記録はありません。"
              : "対象口座がありません。"
          }}
        </p>
        <p class="mt-auto py-3 text-xs leading-relaxed">
          預金・現金口座の合計<br>期首残高を含みます。
        </p>
        <button type="button" class="report" @click="emit('open', 'cash')">
          資金の流れを見る <UIcon name="i-lucide-arrow-right" />
        </button>
      </article>
    </div>
    <div class="band analysis">
      <HomeTrend :rows="data.trend" class="panel" />
      <article class="panel">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h3>
            当月の支出内訳
            <span class="text-xs font-normal text-muted">上位5件まで</span>
          </h3>
          <button
            type="button"
            class="report"
            @click="emit('open', 'overview')"
          >
            全件を見る <UIcon name="i-lucide-arrow-right" />
          </button>
        </div>
        <dl v-if="spending.length" class="mt-4 space-y-3 text-sm">
          <div
            v-for="item in spending"
            :key="item.key"
            class="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1.5"
          >
            <dt class="break-all">{{ item.name }}</dt>
            <dd class="font-semibold">{{ formatYen(item.amount) }}</dd>
            <dd
              v-if="summary?.ratios && summary.expense > 0"
              aria-hidden="true"
              class="col-span-2 h-1.5 overflow-hidden rounded-full bg-accented"
            >
              <div
                class="h-full rounded-full bg-primary"
                :style="{ width: `${(100 * item.amount) / summary.expense}%` }"
              />
            </dd>
          </div>
        </dl>
        <p v-else class="my-auto py-6 text-sm text-muted">
          {{
            summary
              ? "支出の記録はありません。"
              : "この月の取引記録はありません。"
          }}
        </p>
      </article>
    </div>
    <article v-if="data.changes.length" class="panel border-t border-default">
      <h3>
        カテゴリ別の支出増減
        <span class="text-xs font-normal text-muted"
          >前月との差・記録ベース</span
        >
      </h3>
      <dl
        class="mt-4 grid divide-y divide-default text-sm sm:grid-cols-3 sm:divide-x sm:divide-y-0"
      >
        <div
          v-for="item in data.changes"
          :key="item.key"
          class="flex flex-wrap items-center justify-between gap-2 py-3 sm:px-5 sm:py-1 sm:first:pl-0 sm:last:pr-0"
        >
          <dt class="break-all">{{ changeLabel(item.key) }}</dt>
          <dd
            class="text-lg font-semibold"
            :class="item.change > 0 ? 'chobo-unfavorable' : 'chobo-favorable'"
          >
            {{ item.change > 0 ? "+" : "" }}{{ formatYen(item.change) }}
          </dd>
        </div>
      </dl>
    </article>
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
