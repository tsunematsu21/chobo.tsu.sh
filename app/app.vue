<script setup lang="ts">
import { demoLedger } from "./utils/demo";
import {
  categories,
  categoryExpense,
  categoryName,
  compactYen,
  formatYen,
  isExpense,
  merchants,
  normalizeMerchant,
  parseLedgerText,
  type Transaction,
  totals,
  transactionKind,
} from "./utils/ledger";
import {
  defaults,
  monthKeys,
  monthlyReport,
  pieSlices,
  type Range,
  rangeLabel,
  singleMonth,
  within,
} from "./utils/period";

import {
  balances,
  cashFlow,
  type Detail,
  defaultCash,
  expenseAccounts,
  incomeAccounts,
  shares,
} from "./utils/statements";

type View = "balance" | "cash" | "overview" | "merchants" | "transactions";
const views: { id: View; label: string; icon: string }[] = [
  { id: "overview", label: "収支", icon: "i-lucide-chart-no-axes-combined" },
  { id: "balance", label: "資産・負債", icon: "i-lucide-scale" },
  { id: "cash", label: "資金の流れ", icon: "i-lucide-arrow-right-left" },
  { id: "transactions", label: "取引一覧", icon: "i-lucide-list" },
];
const colorMode = useColorMode();
function toggleTheme() {
  colorMode.preference = colorMode.value === "dark" ? "light" : "dark";
}
const rows = shallowRef<Transaction[]>([]);
const loaded = ref(false);
const demo = ref(false);
const fileName = ref("");
const loading = ref(false);
const error = ref("");
const fileInput = ref<HTMLInputElement>();
const view = ref<View>("overview");
const limits = computed(() => defaults(rows.value));
const range = ref<Range>(limits.value.range);
const priorRange = ref<Range>();
const cutoff = ref("");
const end = computed(() => cutoff.value || limits.value.latest);
const drillRange = ref<Range>();
const activeRange = computed(() => drillRange.value ?? range.value);
const source = ref("");
const categoryFilter = ref("");
const search = ref("");
const merchantSearch = ref("");
const selectedMerchant = ref("");
const merchantPanel = ref<HTMLElement>();
const categoryTrend = ref("");
const unclassified = ref(false);
const page = ref(1);
let loadVersion = 0;
const pageSize = 30;
const sources = computed(() =>
  [...new Set(rows.value.flatMap((t) => t.sources))].sort(),
);
const cashAccounts = computed(() =>
  sources.value.filter((s) => /^assets?(?::|$)/i.test(s)),
);
const selectedCash = ref<string[]>([]);
const detail = shallowRef<Detail & { scope: string }>();
const detailIds = computed(() => detail.value && new Set(detail.value.ids));
const analysis = computed(
  () => view.value === "balance" || view.value === "cash",
);
const periodRows = computed(() =>
  within(
    rows.value,
    activeRange.value,
    analysis.value || detail.value ? "" : source.value,
  ),
);
const summary = computed(() => totals(periodRows.value));
const breakdown = computed(() => categories(periodRows.value));
const trendCategories = breakdown;
const monthlyRows = computed(() =>
  monthlyReport(periodRows.value, range.value),
);
const categoryRows = computed(() =>
  monthlyRows.value.map((m) => ({
    ...m,
    categoryAmount: categoryTrend.value
      ? (m.entries.find((c) => c.key === categoryTrend.value)?.amount ?? 0)
      : m.expense,
  })),
);
const merchantList = computed(() =>
  merchants(periodRows.value).filter((m) =>
    m.key.includes(normalizeMerchant(merchantSearch.value)),
  ),
);
const merchantDetails = computed(() =>
  merchants(periodRows.value).find((m) => m.key === selectedMerchant.value),
);
const merchantTrend = computed(() =>
  monthlyReport(
    periodRows.value.filter((t) => t.merchant === selectedMerchant.value),
    range.value,
  ),
);
const earnings = computed(() => incomeAccounts(periodRows.value));
const spending = computed(() => expenseAccounts(periodRows.value));
const composition = computed(() => shares(breakdown.value));
const categoryColors = [
  "#528478",
  "#b66f59",
  "#537da1",
  "#bf933e",
  "#90759f",
  "#648eab",
  "#a15d7a",
  "#839352",
  "#a56a3a",
  "#53657c",
  "#7989a7",
  "#bd907d",
  "#66866b",
  "#c4a35a",
  "#9b638f",
  "#626f9a",
];
function categoryColor(index: number) {
  return categoryColors[index] ?? `hsl(${(index * 137.508) % 360} 40% 50%)`;
}
const expensePie = computed(() => {
  const slices = pieSlices(breakdown.value);
  if (!slices) return null;
  return `conic-gradient(${slices
    .map((slice, i) => `${categoryColor(i)} ${slice.start}% ${slice.end}%`)
    .join(", ")})`;
});
const balance = computed(() =>
  balances(
    rows.value,
    end.value,
    monthKeys({
      start: `${end.value.slice(0, 4)}-01`,
      end: end.value,
    }),
  ),
);
const priorCash = computed(() => {
  const start = range.value.start;
  const scope = new Set(selectedCash.value);
  return rows.value.some(
    (t) =>
      t.date.slice(0, 7) < start &&
      t.postings.some((p) => scope.has(p.account)),
  );
});
const flow = computed(() => cashFlow(periodRows.value, selectedCash.value));
const maxCategory = computed(() =>
  breakdown.value.reduce((max, c) => Math.max(max, Math.abs(c.amount)), 1),
);
const transactionCategories = computed(() =>
  categories(
    detailIds.value
      ? rows.value.filter((t) => detailIds.value?.has(t.id))
      : periodRows.value,
  ),
);
const filteredTransactions = computed(() => {
  const q = normalizeMerchant(search.value);
  const base = periodRows.value;
  return base
    .filter(
      (t) =>
        (!detailIds.value || detailIds.value.has(t.id)) &&
        (!selectedMerchant.value || t.merchant === selectedMerchant.value) &&
        (!categoryFilter.value ||
          t.categories.includes(categoryFilter.value)) &&
        (!unclassified.value || t.uncategorized) &&
        (!q ||
          normalizeMerchant(
            [
              t.date,
              t.description,
              ...t.postings.map((p) => p.account),
              t.income,
              t.expense,
              ...t.postings.map((p) => p.amount),
            ].join(" "),
          ).includes(q)),
    )
    .slice()
    .reverse();
});
const pages = computed(() =>
  Math.max(1, Math.ceil(filteredTransactions.value.length / pageSize)),
);
const visibleTransactions = computed(() =>
  filteredTransactions.value.slice(
    (page.value - 1) * pageSize,
    page.value * pageSize,
  ),
);
const expanded = ref<number[]>([]);
watch(
  [activeRange, source, categoryFilter, search, selectedMerchant, unclassified],
  () => {
    page.value = 1;
    expanded.value = [];
  },
);
function windowTop() {
  window.scrollTo(0, 0);
}
watch(view, windowTop, { flush: "post" });
watch([range, source], () => {
  categoryTrend.value = "";
});
// Only warn when real data would be lost; sample data can be loaded again.
function warnBeforeUnload(event: BeforeUnloadEvent) {
  event.preventDefault();
  event.returnValue = "";
}
watch(
  () => loading.value || (loaded.value && !demo.value),
  (hasLedger) => {
    if (hasLedger) window.addEventListener("beforeunload", warnBeforeUnload);
    else window.removeEventListener("beforeunload", warnBeforeUnload);
  },
  { flush: "sync" },
);
onBeforeUnmount(() =>
  window.removeEventListener("beforeunload", warnBeforeUnload),
);
function setData(data: Transaction[], name: string, isDemo: boolean) {
  rows.value = data;
  selectedCash.value = cashAccounts.value.filter(defaultCash);
  detail.value = undefined;
  drillRange.value = undefined;
  loaded.value = true;
  demo.value = isDemo;
  fileName.value = name;
  priorRange.value = undefined;
  range.value = limits.value.range;
  cutoff.value = "";
  source.value = "";
  categoryFilter.value = "";
  categoryTrend.value = "";
  selectedMerchant.value = "";
  merchantSearch.value = "";
  search.value = "";
  unclassified.value = false;
  page.value = 1;
  expanded.value = [];
  error.value = "";
  view.value = "overview";
}
function clear() {
  loadVersion += 1;
  loading.value = false;
  priorRange.value = undefined;
  rows.value = [];
  selectedCash.value = [];
  detail.value = undefined;
  resetFilters();
  source.value = "";
  merchantSearch.value = "";
  categoryTrend.value = "";
  loaded.value = false;
  fileName.value = "";
  demo.value = false;
  error.value = "";
  if (fileInput.value) fileInput.value.value = "";
}
function showDemo() {
  loadVersion += 1;
  loading.value = false;
  setData(demoLedger(), "架空サンプル", true);
}
async function loadFile(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  const version = ++loadVersion;
  loading.value = true;
  error.value = "";
  try {
    if (file.size > 50 * 1024 * 1024)
      throw new Error("50 MB以下のJSONを選んでください。");
    const text = await file.text();
    if (version !== loadVersion) return;
    setData(parseLedgerText(text), file.name, false);
  } catch (e) {
    if (version === loadVersion)
      error.value =
        e instanceof SyntaxError
          ? "JSONの形式が正しくありません。"
          : e instanceof Error
            ? e.message
            : "読み込みに失敗しました。";
  } finally {
    if (version === loadVersion) loading.value = false;
    input.value = "";
  }
}
function navigate(next: View) {
  resetFilters();
  view.value = next;
}
function drill(item: Detail) {
  const scope =
    view.value === "cash"
      ? selectedCash.value.join(" · ")
      : view.value === "overview"
        ? source.value
        : "";
  const period =
    view.value === "balance"
      ? { start: limits.value.all.start, end: end.value }
      : item.month
        ? singleMonth(item.month)
        : range.value;
  openTransactions();
  drillRange.value = period;
  detail.value = { ...item, scope };
}
function resetFilters(
  opts: { merchant?: string; category?: string; unclassified?: boolean } = {},
) {
  detail.value = undefined;
  drillRange.value = undefined;
  selectedMerchant.value = opts.merchant ?? "";
  categoryFilter.value = opts.category ?? "";
  unclassified.value = opts.unclassified ?? false;
  search.value = "";
  page.value = 1;
  expanded.value = [];
}
function openTransactions(
  opts: { merchant?: string; category?: string; unclassified?: boolean } = {},
) {
  resetFilters(opts);
  view.value = "transactions";
}
async function selectMerchant(key: string) {
  selectedMerchant.value = key;
  await nextTick();
  merchantPanel.value?.scrollIntoView({ behavior: "smooth", block: "start" });
}
function toggle(id: number) {
  expanded.value = expanded.value.includes(id)
    ? expanded.value.filter((n) => n !== id)
    : [...expanded.value, id];
}
</script>

<template>
  <UApp>
    <div class="min-h-dvh bg-[var(--chobo-paper)] text-default">
      <header class="border-b border-default bg-default">
        <div
          class="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-8"
        >
          <div class="flex items-center gap-3">
            <div
              class="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary"
            >
              <UIcon name="i-lucide-book-open" class="size-6" />
            </div>
            <div>
              <h1 class="text-xl font-bold tracking-tight">
                chobo<span class="text-primary">.</span>
              </h1>
              <p class="text-xs text-muted">帳簿を、見やすく。</p>
            </div>
          </div>
          <div class="flex items-center gap-2">
            <UButton
              :icon="
                colorMode.value === 'dark' ? 'i-lucide-sun' : 'i-lucide-moon'
              "
              :aria-label="
                colorMode.value === 'dark'
                  ? 'ライトモードに切り替える'
                  : 'ダークモードに切り替える'
              "
              color="neutral"
              variant="ghost"
              @click="toggleTheme"
            />
            <UBadge color="neutral" variant="subtle"
              ><UIcon name="i-lucide-shield-check" class="size-4" />
              端末内処理</UBadge
            >
            <UButton
              v-if="loaded"
              icon="i-lucide-upload"
              color="neutral"
              variant="outline"
              :loading="loading"
              @click="fileInput?.click()"
              >ファイル</UButton
            >
          </div>
        </div>
      </header>
      <main class="mx-auto max-w-7xl px-4 py-6 sm:px-8 sm:py-9">
        <input
          ref="fileInput"
          class="sr-only"
          type="file"
          accept=".json,application/json"
          aria-label="hledger JSONファイル"
          @change="loadFile"
        >
        <UAlert
          v-if="error"
          class="mb-4"
          color="error"
          variant="subtle"
          title="読み込めませんでした"
          :description="error"
        />
        <div v-if="!loaded" class="mx-auto max-w-2xl py-8 sm:py-14">
          <div class="mb-6 text-center">
            <p class="mb-2 text-xs font-semibold tracking-widest text-primary">
              PERSONAL FINANCE
            </p>
            <h2 class="text-3xl font-semibold tracking-tight sm:text-4xl">
              お金の流れを、ひと目で。
            </h2>
            <p class="mt-3 text-sm leading-7 text-muted">
              hledgerで管理する帳簿を、収支・資産と負債・資金の流れ・取引一覧の4つの視点で確認しましょう。
            </p>
          </div>
          <UCard>
            <div class="space-y-5 text-center">
              <div
                class="mx-auto grid size-14 place-items-center rounded-2xl bg-primary/10 text-primary"
              >
                <UIcon name="i-lucide-file-json" class="size-7" />
              </div>
              <div>
                <h3 class="text-lg font-semibold">取引JSONを読み込む</h3>
                <p class="mt-1 text-sm text-muted">
                  ファイルはアップロードされず、ブラウザ内だけで処理します。再読み込みやページ移動で消去されます。
                </p>
              </div>
              <UButton
                size="xl"
                icon="i-lucide-upload"
                :loading="loading"
                @click="fileInput?.click()"
                >JSONを選択</UButton
              >
              <div
                class="rounded-lg border border-default bg-muted p-3 text-left"
              >
                <p class="mb-2 text-xs font-medium text-muted">
                  hledgerからファイルを書き出す
                </p>
                <code class="block overflow-x-auto text-xs leading-6"
                  >hledger -f main.journal print -O json &gt; ledger.json</code
                >
              </div>
              <p class="text-xs text-muted">
                まず見てみたい方は
                <button
                  type="button"
                  class="font-semibold text-primary underline underline-offset-4"
                  @click="showDemo"
                >
                  架空のサンプルデータ
                </button>
                をお試しください。
              </p>
            </div>
          </UCard>
        </div>
        <div v-else class="space-y-6">
          <div
            class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-default bg-elevated/50 px-3 py-2.5 text-sm"
          >
            <div class="flex min-w-0 items-center gap-2">
              <UIcon
                name="i-lucide-file-check"
                class="size-5 shrink-0 text-primary"
              /><span class="truncate font-medium">{{ fileName }}</span
              ><UBadge v-if="demo" color="warning" variant="subtle"
                >架空データ</UBadge
              ><span class="shrink-0 text-xs text-muted"
                >{{ rows.length }} 件</span
              >
            </div>
            <UButton
              color="neutral"
              variant="ghost"
              size="sm"
              icon="i-lucide-x"
              @click="clear"
              >閉じる</UButton
            >
          </div>
          <p v-if="!demo" class="flex items-center gap-2 text-xs text-muted">
            <UIcon name="i-lucide-info" class="size-4 shrink-0" />
            再読み込みするとデータが消えます。必要な場合はファイルを開き直してください。
          </p>
          <nav
            aria-label="ダッシュボード画面"
            class="grid grid-cols-4 gap-1 rounded-xl border border-default bg-muted/40 p-1"
          >
            <button
              v-for="tab in views"
              :key="tab.id"
              type="button"
              class="flex flex-col items-center justify-center gap-1 rounded-lg py-2.5 text-[11px] font-semibold transition sm:flex-row sm:text-sm"
              :class="
                (view === 'merchants' ? 'overview' : view) === tab.id
                  ? 'bg-primary text-inverted shadow-sm'
                  : 'text-muted hover:text-highlighted'
              "
              :aria-current="
                (view === 'merchants' ? 'overview' : view) === tab.id
                  ? 'page'
                  : undefined
              "
              @click="navigate(tab.id)"
            >
              <UIcon :name="tab.icon" class="size-4" /> {{ tab.label }}
            </button>
          </nav>
          <PeriodFilter
            v-if="limits.latest"
            v-model:range="range"
            v-model:cutoff="cutoff"
            v-model:source="source"
            :limits="limits"
            :sources="sources"
            :balance="view === 'balance'"
            :cash="view === 'cash'"
            v-model:selected-cash="selectedCash"
            :cash-accounts="cashAccounts"
            :detail="detail"
            :active="activeRange"
            @apply="
              priorRange = undefined;
              resetFilters();
            "
          />
          <UButton
            v-if="priorRange && !detail && view !== 'balance'"
            variant="soft"
            icon="i-lucide-arrow-left"
            @click="
              range = priorRange;
              priorRange = undefined;
              resetFilters();
              windowTop();
            "
          >
            {{ rangeLabel(priorRange) }} に戻る
          </UButton>
          <div
            v-if="view === 'overview' || view === 'merchants'"
            class="flex gap-2"
          >
            <UButton
              :variant="view === 'overview' ? 'soft' : 'ghost'"
              @click="navigate('overview')"
              >収支概要</UButton
            >
            <UButton
              :variant="view === 'merchants' ? 'soft' : 'ghost'"
              icon="i-lucide-store"
              @click="navigate('merchants')"
              >取引先別支出</UButton
            >
          </div>
          <section
            v-if="view === 'overview'"
            class="space-y-5"
            aria-label="収支ダッシュボード"
          >
            <div class="flex flex-wrap items-baseline justify-between gap-2">
              <h2 class="text-2xl font-semibold tracking-tight">
                収支ダッシュボード
              </h2>
              <p class="text-xs text-muted">{{ summary.count }} 件の取引</p>
            </div>
            <div class="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <MetricCard
                label="収入"
                :value="formatYen(summary.income)"
                icon="i-lucide-banknote-arrow-down"
                tone="positive"
              />
              <MetricCard
                label="支出"
                :value="formatYen(summary.expense)"
                icon="i-lucide-banknote-arrow-up"
                tone="expense"
              />
              <MetricCard
                class="col-span-2 sm:col-span-1"
                label="収支"
                :value="formatYen(summary.net)"
                icon="i-lucide-wallet"
                :tone="summary.net >= 0 ? 'positive' : 'negative'"
              />
            </div>
            <UAlert
              v-if="summary.uncategorized"
              color="warning"
              variant="subtle"
              icon="i-lucide-info"
              :title="`${summary.uncategorized}件の未分類取引があります`"
              description="未分類の銀行取引は収支に含まれません。未分類の費用仕訳は支出に含まれます。"
            >
              <template #actions
                ><UButton
                  color="warning"
                  variant="outline"
                  size="sm"
                  @click="openTransactions({ unclassified: true })"
                  >確認する</UButton
                ></template
              >
            </UAlert>
            <UCard>
              <div
                class="mb-4 flex flex-wrap items-baseline justify-between gap-2"
              >
                <div>
                  <h3 class="font-semibold">月別収支</h3>
                  <p class="text-xs text-muted">
                    選択した期間・支払元の取引。記録のない月は0件です。記録のある月も集計期間が不完全な場合があります。
                  </p>
                </div>
                <UBadge variant="subtle" color="neutral">円</UBadge>
              </div>
              <UChart
                v-if="monthlyRows.length"
                type="bar"
                :data="monthlyRows"
                index="label"
                :categories="[
                  { key: 'income', label: '収入' },
                  { key: 'expense', label: '支出' },
                ]"
                :colors="['var(--chobo-income)', 'var(--chobo-expense)']"
                :height="260"
                :format="compactYen"
                :transition="false"
                aria-label="月別の収入と支出"
              />
              <p v-else class="py-8 text-center text-sm text-muted">
                表示できる月がありません。
              </p>
              <div class="mt-4 overflow-x-auto">
                <table class="w-full text-right text-xs tabular-nums">
                  <thead class="text-muted">
                    <tr>
                      <th scope="col" class="py-2 text-left">月</th>
                      <th scope="col">収入</th>
                      <th scope="col">支出</th>
                      <th scope="col">収支</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr
                      v-for="m in monthlyRows.filter((m) => m.count)"
                      :key="m.month"
                      class="border-t border-default"
                    >
                      <td class="py-2 text-left">
                        <button
                          type="button"
                          class="text-primary underline underline-offset-4"
                          @click="
                            if (range.start !== range.end) priorRange = range;
                            range = singleMonth(m.month);
                            windowTop();
                          "
                        >
                          {{ m.month }}
                        </button>
                      </td>
                      <td>{{ formatYen(m.income) }}</td>
                      <td>{{ formatYen(m.expense) }}</td>
                      <td :class="m.net >= 0 ? 'text-success' : 'text-error'">
                        {{ formatYen(m.net) }}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </UCard>
            <ExpenseAnalysis :rows="rows" :range="range" :source="source" />
            <div class="grid gap-4 lg:grid-cols-2">
              <AccountList
                title="収入の勘定科目"
                :entries="earnings"
                composition
                @drill="drill"
              />
              <AccountList
                title="支出の勘定科目 · 返金込み"
                :entries="spending"
                composition
                @drill="drill"
              />
            </div>
            <div class="grid gap-4 lg:grid-cols-2">
              <UCard>
                <h3 class="font-semibold">支出カテゴリ</h3>
                <p class="mb-4 text-xs text-muted">
                  選択した期間の純支出・返金込み
                </p>
                <div
                  v-if="expensePie"
                  aria-hidden="true"
                  class="relative mx-auto mb-5 grid aspect-square w-52 max-w-full place-items-center rounded-full"
                  :style="{ background: expensePie }"
                >
                  <div
                    class="grid size-[62%] place-content-center rounded-full bg-default px-2 text-center"
                  >
                    <span class="text-xs text-muted">純支出</span>
                    <span
                      class="break-all text-lg font-semibold tabular-nums"
                      >{{
                        formatYen(summary.expense)
                      }}</span
                    >
                  </div>
                </div>
                <p v-else-if="breakdown.length" class="mb-4 text-xs text-muted">
                  純支出が0円以下、または負のカテゴリがあるため構成比は表示できません。
                </p>
                <div v-if="breakdown.length" class="space-y-3">
                  <button
                    v-for="(c, index) in breakdown"
                    :key="c.key"
                    type="button"
                    class="block w-full rounded-lg text-left hover:bg-muted/40"
                    @click="openTransactions({ category: c.key })"
                  >
                    <div
                      class="mb-1 flex items-center justify-between gap-2 text-sm"
                    >
                      <span class="flex min-w-0 items-center gap-2 font-medium">
                        <span
                          v-if="expensePie"
                          aria-hidden="true"
                          class="size-3 shrink-0 rounded-sm"
                          :style="{ background: categoryColor(index) }"
                        />
                        <span class="break-all">{{ c.name }}</span>
                        <small v-if="composition" class="text-muted"
                          >{{ composition[index] }}%</small
                        ></span
                      ><span class="tabular-nums">{{
                        formatYen(c.amount)
                      }}</span>
                    </div>
                    <div
                      v-if="!expensePie"
                      class="h-2 overflow-hidden rounded-full bg-muted"
                    >
                      <div
                        class="h-full rounded-full"
                        :class="
                          c.amount < 0
                            ? 'bg-warning'
                            : 'bg-[var(--chobo-expense)]'
                        "
                        :style="{
                          width: `${(Math.abs(c.amount) / maxCategory) * 100}%`,
                        }"
                      ></div>
                    </div>
                  </button>
                </div>
                <p v-else class="py-8 text-center text-sm text-muted">
                  この期間に支出はありません。
                </p>
              </UCard>
              <UCard>
                <h3 class="font-semibold">カテゴリの月別推移</h3>
                <p class="mt-1 text-xs text-muted">選択した期間の支出</p>
                <label class="mt-3 grid gap-1 text-xs text-muted"
                  >カテゴリ<select
                    v-model="categoryTrend"
                    class="rounded-lg border border-default bg-default px-3 py-2 text-sm text-default"
                  >
                    <option value="">支出合計</option>
                    <option
                      v-for="c in trendCategories"
                      :key="c.key"
                      :value="c.key"
                    >
                      {{ c.name }}
                    </option>
                  </select></label
                >
                <UChart
                  v-if="categoryRows.length"
                  type="line"
                  :data="categoryRows"
                  index="label"
                  :categories="[
                    {
                      key: 'categoryAmount',
                      label: categoryTrend
                        ? categoryName(categoryTrend)
                        : '支出合計',
                    },
                  ]"
                  :colors="['var(--chobo-expense)']"
                  :height="218"
                  :format="compactYen"
                  :points="true"
                  :transition="false"
                  aria-label="カテゴリ別の月別支出推移"
                />
              </UCard>
            </div>
          </section>
          <section
            v-else-if="view === 'merchants'"
            class="space-y-5"
            aria-label="取引先別支出"
          >
            <div>
              <h2 class="text-2xl font-semibold tracking-tight">
                取引先別支出
              </h2>
              <p class="mt-1 text-sm text-muted">
                カード・現金・銀行口座などの支出をまとめて確認。返金は純支出から差し引きます。
              </p>
            </div>
            <UCard>
              <div class="flex flex-wrap items-center justify-between gap-3">
                <h3 class="font-semibold">
                  取引先ランキング
                  <span class="text-xs font-normal text-muted"
                    >{{ merchantList.length }}件</span
                  >
                </h3>
                <UInput
                  v-model="merchantSearch"
                  icon="i-lucide-search"
                  placeholder="取引先を検索"
                  aria-label="取引先を検索"
                />
              </div>
              <div
                v-if="merchantList.length"
                class="mt-4 divide-y divide-default"
              >
                <button
                  v-for="(m, index) in merchantList"
                  :key="m.key"
                  type="button"
                  class="flex w-full items-center gap-3 rounded-lg px-2 py-3 text-left hover:bg-elevated"
                  :class="selectedMerchant === m.key ? 'bg-primary/10' : ''"
                  @click="selectMerchant(m.key)"
                >
                  <span class="w-6 shrink-0 text-xs tabular-nums text-muted">{{
                    index + 1
                  }}</span>
                  <div class="min-w-0 flex-1">
                    <p class="truncate text-sm font-medium">{{ m.name }}</p>
                    <p class="text-xs text-muted">
                      {{ m.count }}件<span v-if="m.refunds">
                        · 返金 {{ formatYen(m.refunds) }}</span
                      >
                    </p>
                  </div>
                  <span class="shrink-0 text-sm font-semibold tabular-nums">{{
                    formatYen(m.amount)
                  }}</span><UIcon
                    name="i-lucide-chevron-right"
                    class="size-4 shrink-0 text-muted"
                  />
                </button>
              </div>
              <p v-else class="py-8 text-center text-sm text-muted">
                対象の取引先がありません。
              </p>
            </UCard>
            <div
              v-if="merchantDetails"
              ref="merchantPanel"
              class="scroll-mt-20"
            >
              <UCard>
                <div class="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p class="text-xs text-muted">選択中の取引先</p>
                    <h3 class="break-all font-semibold">
                      {{ merchantDetails.name }}
                    </h3>
                    <p class="mt-1 text-xl font-semibold tabular-nums">
                      {{ formatYen(merchantDetails.amount) }}
                    </p>
                  </div>
                  <UButton
                    icon="i-lucide-list"
                    variant="outline"
                    @click="openTransactions({ merchant: selectedMerchant })"
                    >明細を見る</UButton
                  >
                </div>
                <p class="mt-2 text-xs text-muted">選択した期間の月別支出</p>
                <UChart
                  v-if="merchantTrend.length"
                  type="bar"
                  :data="merchantTrend"
                  index="label"
                  :categories="[{ key: 'expense', label: '純支出' }]"
                  :colors="['var(--chobo-expense)']"
                  :height="240"
                  :format="compactYen"
                  :transition="false"
                  aria-label="取引先の月別支出"
                />
              </UCard>
            </div>
          </section>
          <BalanceReport
            v-else-if="view === 'balance'"
            :report="balance"
            :end="end"
            :first="rows[0]?.date"
            @drill="drill"
          />
          <CashReport
            v-else-if="view === 'cash'"
            v-model="selectedCash"
            :accounts="cashAccounts"
            :report="flow"
            :prior="priorCash"
            @drill="drill"
          />
          <section v-else class="space-y-4" aria-label="取引一覧">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 class="text-2xl font-semibold tracking-tight">取引一覧</h2>
                <p class="mt-1 text-xs text-muted">
                  {{ filteredTransactions.length }}件 · 選択して仕訳を展開
                </p>
              </div>
              <UButton
                v-if="
                  detail ||
                  selectedMerchant ||
                  categoryFilter ||
                  unclassified ||
                  search
                "
                color="neutral"
                variant="outline"
                size="sm"
                @click="openTransactions()"
                >絞り込み解除</UButton
              >
            </div>
            <p v-if="detail" class="break-all text-sm text-muted">
              {{ detail.name }}
              <span v-if="detail.scope" class="block text-xs"
                >対象口座 {{ detail.scope }}</span
              >
            </p>
            <div v-if="selectedMerchant" class="text-sm text-muted">
              取引先:
              {{
                rows.find((t) => t.merchant === selectedMerchant)?.description
              }}
            </div>
            <div class="grid gap-3 sm:grid-cols-2">
              <UInput
                v-model="search"
                icon="i-lucide-search"
                placeholder="取引先・日付・勘定科目・金額で検索"
                aria-label="取引検索"
              />
              <label class="flex items-center gap-2 text-sm"
                ><span class="shrink-0">カテゴリ</span
                ><select
                  v-model="categoryFilter"
                  class="min-w-0 flex-1 rounded-lg border border-default bg-default px-3 py-2 text-sm"
                >
                  <option value="">すべて</option>
                  <option
                    v-for="c in transactionCategories"
                    :key="c.key"
                    :value="c.key"
                  >
                    {{ c.name }}
                  </option>
                </select></label
              >
            </div>
            <label class="flex items-center gap-2 text-sm"
              ><input
                v-model="unclassified"
                type="checkbox"
                class="size-4 accent-primary"
              >未分類だけ</label
            >
            <UCard :ui="{ body: 'p-0 sm:p-0' }">
              <div
                v-if="visibleTransactions.length"
                class="divide-y divide-default"
              >
                <div v-for="t in visibleTransactions" :key="t.id">
                  <button
                    type="button"
                    class="flex w-full items-center gap-3 p-3 text-left hover:bg-muted/50 sm:p-4"
                    :aria-expanded="expanded.includes(t.id)"
                    @click="toggle(t.id)"
                  >
                    <div class="min-w-0 flex-1">
                      <p class="text-xs text-muted">
                        {{ t.date }} · {{ transactionKind(t) }}
                      </p>
                      <p class="break-words text-sm font-medium">
                        {{ t.description }}
                      </p>
                      <p class="truncate text-xs text-muted">
                        {{ t.sources.join(" / ") || "支払元なし" }}
                      </p>
                    </div>
                    <div class="max-w-[48%] shrink-0 break-all text-right">
                      <p
                        v-if="t.income !== 0"
                        class="text-sm font-semibold text-success tabular-nums"
                      >
                        {{
                          t.postings.some((p) => isExpense(p.account))
                            ? "収入 "
                            : ""
                        }}{{ formatYen(t.income) }}
                      </p>
                      <p
                        v-if="t.postings.some((p) => isExpense(p.account))"
                        class="text-sm font-semibold tabular-nums"
                      >
                        {{ t.income !== 0 ? "支出 " : "" }}{{
                          formatYen(
                            categoryFilter
                              ? categoryExpense(t, categoryFilter)
                              : t.expense,
                          )
                        }}
                      </p>
                      <p
                        v-if="
                          categoryFilter &&
                          categoryExpense(t, categoryFilter) !== t.expense
                        "
                        class="text-xs text-muted"
                      >
                        取引合計 {{ formatYen(t.expense) }}
                      </p>
                      <p
                        v-if="
                          t.income === 0 &&
                          !t.postings.some((p) => isExpense(p.account))
                        "
                        class="text-xs text-muted"
                      >
                        収支対象外
                      </p>
                      <p v-if="t.uncategorized" class="text-xs text-warning">
                        未分類
                      </p>
                      <p
                        v-else-if="t.categories.length"
                        class="text-xs text-muted"
                      >
                        {{ t.categories.map(categoryName).join("・") }}
                      </p>
                    </div>
                    <UIcon
                      :name="
                        expanded.includes(t.id)
                          ? 'i-lucide-chevron-up'
                          : 'i-lucide-chevron-down'
                      "
                      class="size-4 shrink-0 text-muted"
                    />
                  </button>
                  <div
                    v-if="expanded.includes(t.id)"
                    class="bg-muted/40 px-4 py-3"
                  >
                    <div
                      v-for="(p, i) in t.postings"
                      :key="i"
                      class="flex items-start justify-between gap-3 py-1 text-xs"
                    >
                      <span class="min-w-0 break-all text-muted">{{
                        p.account
                      }}</span><span class="shrink-0 tabular-nums">{{
                        formatYen(p.amount)
                      }}</span>
                    </div>
                  </div>
                </div>
              </div>
              <p v-else class="py-10 text-center text-sm text-muted">
                該当する取引がありません。
              </p>
            </UCard>
            <div v-if="pages > 1" class="flex items-center justify-between">
              <UButton
                color="neutral"
                variant="outline"
                :disabled="page <= 1"
                @click="page--"
                >前へ</UButton
              ><span class="text-sm text-muted">{{ page }} / {{ pages }}</span
              ><UButton
                color="neutral"
                variant="outline"
                :disabled="page >= pages"
                @click="page++"
                >次へ</UButton
              >
            </div>
          </section>
          <footer
            class="border-t border-default pt-4 text-xs leading-5 text-muted"
          >
            記録された円建て取引のみを集計しています。未記録の支出や資産評価額はわかりません。複数の支払元がある取引は、該当する取引全体を表示します。データは再読み込み、ページ移動、タブを閉じると消去されます。
          </footer>
        </div>
      </main>
    </div>
  </UApp>
</template>
