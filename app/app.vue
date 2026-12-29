<script setup lang="ts">
import { boards, useDashboard, type Widget } from "./composables/useDashboard";
import { useJournalFiles } from "./composables/useJournalFiles";
import {
  accountLabel,
  accountLabels,
  accountPaths,
  flowPrefix,
  indexCategories,
} from "./utils/account-label";
import { restoreAliases } from "./utils/aliases";
import { demoLedger } from "./utils/demo";
import {
  compactYen,
  formatYen,
  selectedCategoryAmounts,
  type Transaction,
  totals,
  transactionCategoryOptions,
  transactionKind,
} from "./utils/ledger";
import {
  defaults,
  monthKeys,
  monthlyReport,
  type Range,
  rangeLabel,
  singleMonth,
  within,
} from "./utils/period";
import {
  canShare,
  type Display,
  type FlowFilter,
  type Query,
  selectRows,
  summarize,
} from "./utils/query";

import {
  balances,
  cashFlow,
  type Detail,
  defaultCash,
  expenseAccounts,
  incomeAccounts,
} from "./utils/statements";

type View = "home" | "balance" | "cash" | "overview" | "transactions";
const views = [
  { id: "home", label: "ダッシュボード", icon: "i-lucide-house" },
  { id: "transactions", label: "取引・分析", icon: "i-lucide-list" },
] as const;
const reportNames = {
  overview: "収支",
  balance: "資産・負債",
  cash: "資金の流れ",
};
const colorMode = useColorMode();
const themeMenuOpen = ref(false);
const themes = [
  { value: "light", label: "ライト", icon: "i-lucide-sun" },
  { value: "dark", label: "ダーク", icon: "i-lucide-moon" },
  { value: "system", label: "システム設定に従う", icon: "i-lucide-monitor" },
] as const;
const selectedTheme = computed(
  () =>
    themes.find((theme) => theme.value === colorMode.preference) ?? themes[2],
);
function selectTheme(value: (typeof themes)[number]["value"]) {
  colorMode.preference = value;
  themeMenuOpen.value = false;
}
const rows = shallowRef<Transaction[]>([]);
const loaded = ref(false);
const demo = ref(false);
const fileName = ref("");
const fileInput = ref<HTMLInputElement>();
let replace = false;
const {
  loading,
  fileMenuOpen,
  journals,
  active,
  chosen,
  notices,
  canJoin,
  confirmed,
  warning,
  single,
  combine,
  removeJournal,
  conflicts,
  skipped,
  incoming,
  matches,
  target,
  targetId,
  replacementWarnings,
  replacementError,
  approved,
  resolveConflict,
  loadFiles,
  resetJournals,
} = useJournalFiles(
  loaded,
  (data, name) => setData(data, name, false),
  clearDisplay,
);
const view = ref<View>("home");
const primaryView = computed(() =>
  view.value === "transactions" ? "transactions" : "home",
);
const pageIndex = computed(() =>
  views.findIndex((tab) => tab.id === primaryView.value),
);
const homeMonth = ref("");
const reportTab = ref<"overview" | "analysis">("overview");
const reportTitle = computed(() => {
  if (view.value === "home") return "ダッシュボード";
  if (view.value === "transactions") return "取引・分析";
  return `${reportNames[view.value]}の${reportTab.value === "overview" ? "概要" : "詳細分析"}`;
});
const limits = computed(() => defaults(rows.value));
const range = ref<Range>(limits.value.range);
const priorRange = ref<Range>();
const cutoff = ref("");
function captureReport() {
  return {
    view: view.value,
    title: reportTitle.value,
    scrollY: window.scrollY,
    range: range.value,
    priorRange: priorRange.value,
    cutoff: cutoff.value,
    sources: selectedSources.value,
    cash: selectedCash.value,
  };
}
const origin = shallowRef<ReturnType<typeof captureReport>>();
const reportView = computed(() => origin.value?.view ?? view.value);
const reportRange = computed(() => origin.value?.range ?? range.value);
const reportCash = computed(() => origin.value?.cash ?? selectedCash.value);
const end = computed(
  () => (origin.value?.cutoff ?? cutoff.value) || limits.value.latest,
);
const drillRange = ref<Range>();
const activeRange = computed(() => drillRange.value ?? range.value);
const selectedSources = ref<string[] | null>(null);
const categoryFilter = ref<string[] | null>(null);
const {
  activeBoard,
  widgets,
  changeTemplate,
  remove,
  reset: resetDashboard,
  editingId,
  save,
  move,
} = useDashboard();
const flowFilter = ref<FlowFilter>("all");
const display = ref<Display>({
  metric: "expense",
  group: "month",
  chart: "bar",
});
const followMonth = ref(false);
const searchTerms = ref<string[]>([]);
const searchReset = ref(0);
const selectedMerchant = ref("");
const unclassified = ref(false);
const page = ref(1);
const pageSize = 30;
const transactionHeading = ref<HTMLElement>();
const sources = computed(() =>
  [...new Set(rows.value.flatMap((t) => t.sources))].sort(),
);
const sourceLabel = computed(() => accountLabels(sources.value));
const cashAccounts = computed(() =>
  sources.value.filter((s) => /^assets?(?::|$)/i.test(s)),
);
const selectedCash = ref<string[]>([]);
const detail = shallowRef<Detail & { scope: string }>();
const detailIds = computed(() => detail.value && new Set(detail.value.ids));
// Keep the analysis inputs stable while the transaction filters change.
const reportSources = computed(() =>
  origin.value ? origin.value.sources : selectedSources.value,
);
const reportRows = computed(() =>
  within(
    rows.value,
    reportRange.value,
    reportView.value === "overview" ? reportSources.value : null,
  ),
);
const summary = computed(() => totals(reportRows.value));
const monthlyRows = computed(() =>
  monthlyReport(reportRows.value, reportRange.value),
);
const earnings = computed(() => incomeAccounts(reportRows.value));
const spending = computed(() => expenseAccounts(reportRows.value));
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
  const start = reportRange.value.start;
  const scope = new Set(reportCash.value);
  return rows.value.some(
    (t) =>
      t.date.slice(0, 7) < start &&
      t.postings.some((p) => scope.has(p.account)),
  );
});
const flow = computed(() => cashFlow(reportRows.value, reportCash.value));
const transactionCategories = computed(() =>
  transactionCategoryOptions(rows.value),
);
const merchantOptions = computed(
  () => new Map(rows.value.map((t) => [t.merchant, t.description])),
);
const query = computed<Query>(() => ({
  range: activeRange.value,
  sources: detail.value ? null : selectedSources.value,
  categories: categoryFilter.value,
  flow: flowFilter.value,
  merchant: selectedMerchant.value,
  unclassified: unclassified.value,
  terms: searchTerms.value,
}));
const resultRows = computed(() =>
  selectRows(rows.value, query.value, detailIds.value),
);
const categorySelection = computed(() => resultRows.value.selection);
const filteredTransactions = computed(() =>
  resultRows.value.matches.slice().reverse(),
);
const result = computed(() =>
  summarize(resultRows.value, activeRange.value, display.value),
);
const pages = computed(() =>
  Math.max(1, Math.ceil(filteredTransactions.value.length / pageSize)),
);
const flowNames = computed(
  () =>
    new Map(
      transactionCategories.value.map((option) => [option.key, option.label]),
    ),
);
const visibleTransactions = computed(() =>
  filteredTransactions.value
    .slice((page.value - 1) * pageSize, page.value * pageSize)
    .map((t) => ({
      ...t,
      flowLabels: transactionCategoryOptions([t]).map((option) => ({
        key: option.key,
        label: flowNames.value.get(option.key) ?? option.label,
      })),
      shown: selectedCategoryAmounts(t, categorySelection.value),
      full: selectedCategoryAmounts(t, null),
    })),
);
const expanded = ref<number[]>([]);
watch(
  [
    activeRange,
    selectedSources,
    categoryFilter,
    flowFilter,
    searchTerms,
    selectedMerchant,
    unclassified,
  ],
  () => {
    page.value = 1;
    expanded.value = [];
  },
);
function windowTop() {
  window.scrollTo(0, 0);
}
watch(view, windowTop, { flush: "post" });
async function returnToReport() {
  const saved = origin.value;
  if (!saved) return;
  range.value = saved.range;
  priorRange.value = saved.priorRange;
  cutoff.value = saved.cutoff;
  selectedSources.value = saved.sources;
  selectedCash.value = saved.cash;
  origin.value = undefined;
  resetFilters();
  view.value = saved.view;
  await nextTick();
  if (view.value === saved.view && loaded.value)
    window.scrollTo(0, saved.scrollY);
}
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
  editingId.value = undefined;
  flowFilter.value = "all";
  origin.value = undefined;
  selectedCash.value = cashAccounts.value.filter(defaultCash);
  detail.value = undefined;
  drillRange.value = undefined;
  loaded.value = true;
  demo.value = isDemo;
  fileName.value = name;
  priorRange.value = undefined;
  range.value = singleMonth(limits.value.latest);
  cutoff.value = "";
  selectedSources.value = null;
  categoryFilter.value = null;
  selectedMerchant.value = "";
  searchTerms.value = [];
  searchReset.value++;
  unclassified.value = false;
  page.value = 1;
  expanded.value = [];

  homeMonth.value = limits.value.latest;
  view.value = "home";
  reportTab.value = "overview";
}
function clear() {
  resetJournals();
  clearDisplay();
}
function clearDisplay() {
  resetDashboard();
  origin.value = undefined;
  fileMenuOpen.value = false;
  priorRange.value = undefined;
  rows.value = [];
  selectedCash.value = [];
  detail.value = undefined;
  resetFilters();
  selectedSources.value = null;
  loaded.value = false;
  fileName.value = "";
  demo.value = false;

  if (fileInput.value) fileInput.value.value = "";
  void nextTick(() => document.getElementById("ledger-upload-button")?.focus());
}
function showDemo() {
  resetJournals();
  setData(demoLedger(), "架空サンプル", true);
}
restoreAliases();
function pathsFor(data: Transaction[]) {
  return accountPaths(
    data.flatMap((row) => row.postings.map((p) => p.account)),
  );
}
watch(rows, (data) => indexCategories(pathsFor(data)));
const loadedPaths = computed(() =>
  journals.value.length
    ? pathsFor(journals.value.flatMap((j) => j.rows))
    : pathsFor(rows.value),
);
function pick(change = false) {
  replace = change;
  fileInput.value?.click();
}
async function loadFile(event: Event) {
  const input = event.target as HTMLInputElement;
  const files = Array.from(input.files ?? []);
  input.value = "";
  return loadFiles(files, replace);
}
function selectPage(next: (typeof views)[number]["id"]) {
  if (view.value === next) return;
  if (next === "transactions") openAnalysis();
  else navigate("home");
}
function openAnalysis(widget?: Widget) {
  navigate("transactions");
  const saved = widget?.kind === "query" ? widget : undefined;
  editingId.value = saved?.id;
  priorRange.value = undefined;
  const q = saved?.query;
  followMonth.value = saved?.followMonth ?? false;
  range.value = followMonth.value
    ? singleMonth(homeMonth.value)
    : q && !q.range.all
      ? { ...q.range }
      : limits.value.all;
  selectedSources.value = q?.sources?.slice() ?? null;
  categoryFilter.value = q?.categories?.slice() ?? null;
  searchTerms.value = q?.terms.slice() ?? [];
  unclassified.value = q?.unclassified ?? false;
  selectedMerchant.value = q?.merchant ?? "";
  flowFilter.value = q?.flow ?? "all";
  display.value = saved
    ? { ...saved.display }
    : { metric: "expense", group: "month", chart: "bar" };
}
function saveAnalysis() {
  const q = query.value;
  save({
    kind: "query",
    followMonth: followMonth.value,
    display: { ...display.value },
    query: {
      ...q,
      range: { ...q.range },
      sources: q.sources?.slice() ?? null,
      categories: q.categories?.slice() ?? null,
      terms: q.terms.slice(),
    },
  });
  navigate("home");
}
function applyPeriod() {
  priorRange.value = undefined;
  if (view.value === "transactions" && !detail.value) {
    followMonth.value = false;
    return;
  }
  resetFilters();
}
function navigate(next: View) {
  editingId.value = undefined;
  origin.value = undefined;
  resetFilters();
  view.value = next;
  reportTab.value = "overview";
}
function openReport(next: "overview" | "balance" | "cash") {
  priorRange.value = undefined;
  if (next === "balance") cutoff.value = homeMonth.value;
  else range.value = singleMonth(homeMonth.value);
  if (next === "overview") selectedSources.value = null;
  if (next === "cash")
    selectedCash.value = cashAccounts.value.filter(defaultCash);
  navigate(next);
}
function navigateReport(next: "overview" | "analysis") {
  if (reportTab.value === next) return;
  resetFilters();
  reportTab.value = next;
  windowTop();
}
function drill(item: Detail) {
  const scope =
    view.value === "cash"
      ? selectedCash.value
      : view.value === "overview"
        ? selectedSources.value
        : null;
  const period =
    view.value === "balance"
      ? { start: limits.value.all.start, end: end.value }
      : item.month
        ? singleMonth(item.month)
        : range.value;
  openTransactions();
  drillRange.value = period;
  detail.value = {
    ...item,
    get name() {
      return item.name;
    },
    get scope() {
      return scope?.map(sourceLabel.value).join(" / ") ?? "";
    },
  };
  categoryFilter.value = item.categoryKeys ?? null;
}
function resetFilters(
  opts: { merchant?: string; category?: string; unclassified?: boolean } = {},
) {
  detail.value = undefined;
  drillRange.value = undefined;
  flowFilter.value = "all";
  selectedMerchant.value = opts.merchant ?? "";
  categoryFilter.value = opts.category ? [`expense:${opts.category}`] : null;
  unclassified.value = opts.unclassified ?? false;
  searchTerms.value = [];
  searchReset.value++;
  page.value = 1;
  expanded.value = [];
}
function openTransactions(
  opts: { merchant?: string; category?: string; unclassified?: boolean } = {},
) {
  if (view.value !== "transactions") {
    origin.value = captureReport();
    followMonth.value = false;
    display.value = { metric: "count", group: "month", chart: "bar" };
  }
  resetFilters(opts);
  view.value = "transactions";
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
      <header
        class="border-b border-default bg-default lg:sticky lg:top-0 lg:z-30 lg:h-[4.5rem]"
        :class="{ 'sticky top-0 z-30': origin }"
      >
        <div
          class="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2.5 sm:gap-3 sm:px-8 sm:py-4 lg:h-full lg:flex-nowrap lg:py-0"
          :class="
            loaded
              ? 'lg:grid lg:grid-cols-[minmax(max-content,1fr)_minmax(0,3.5fr)_minmax(max-content,1fr)]'
              : ''
          "
        >
          <UButton
            v-if="origin"
            variant="soft"
            size="sm"
            class="-my-1.5 min-h-11 min-w-11 justify-center sm:my-0 lg:justify-self-start"
            icon="i-lucide-arrow-left"
            :aria-label="`${origin.title}に戻る`"
            @click="returnToReport"
          >
            <span class="hidden min-[380px]:inline">分析に戻る</span>
          </UButton>
          <div v-else class="flex shrink-0 items-center gap-2 sm:gap-3">
            <div
              class="hidden size-8 min-[380px]:grid place-items-center rounded-lg bg-primary/10 text-primary sm:size-10 sm:rounded-xl"
            >
              <UIcon name="i-lucide-book-open" class="size-5 sm:size-6" />
            </div>
            <div>
              <h1 class="text-xl font-bold tracking-tight">
                chobo<span class="text-primary">.</span>
              </h1>
              <p class="hidden text-xs text-muted sm:block">
                帳簿を、見やすく。
              </p>
            </div>
          </div>
          <nav
            v-if="loaded"
            aria-label="ダッシュボード画面"
            class="chobo-page-nav fixed inset-x-0 bottom-0 z-30 grid grid-cols-2 border-t border-default bg-default pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_16px_rgba(0,0,0,0.07)] lg:relative lg:inset-auto lg:z-auto lg:min-w-0 lg:flex-1 lg:w-full lg:max-w-[39rem] lg:justify-self-center lg:rounded-xl lg:border-0 lg:bg-transparent lg:pb-0 lg:shadow-none"
            :style="{ '--page-index': pageIndex }"
          >
            <button
              v-for="tab in views"
              :key="tab.id"
              type="button"
              class="chobo-page relative z-10 mx-0.5 my-1 flex flex-col items-center justify-center gap-1 whitespace-nowrap rounded-lg py-2.5 text-[10px] font-medium min-[380px]:text-[11px] lg:flex-row lg:text-xs xl:text-sm"
              :aria-current="primaryView === tab.id ? 'page' : undefined"
              @click="selectPage(tab.id)"
            >
              <UIcon :name="tab.icon" class="size-4" /> {{ tab.label }}
            </button>
          </nav>
          <div
            class="flex shrink-0 items-center gap-1 sm:gap-2 lg:justify-self-end"
          >
            <AliasSettings :paths="loadedPaths" />
            <ColorSchemePicker />
            <UPopover
              v-model:open="themeMenuOpen"
              :content="{ align: 'end', sideOffset: 8 }"
            >
              <UButton
                :icon="selectedTheme.icon"
                size="md"
                class="size-11 shrink-0 justify-center p-0"
                :aria-label="`表示モードを変更（${selectedTheme.label}）`"
                color="neutral"
                variant="ghost"
              />
              <template #content>
                <fieldset class="w-52 space-y-1 p-2" aria-label="表示モード">
                  <p class="px-2 py-1 text-xs font-medium text-muted">
                    表示モード
                  </p>
                  <button
                    v-for="theme in themes"
                    :key="theme.value"
                    type="button"
                    class="chobo-segment flex min-h-11 w-full items-center gap-2 rounded-lg px-2 text-left text-sm"
                    :aria-pressed="selectedTheme.value === theme.value"
                    @click="selectTheme(theme.value)"
                  >
                    <UIcon :name="theme.icon" class="size-4 shrink-0" />
                    <span class="flex-1">{{ theme.label }}</span>
                    <UIcon
                      v-if="selectedTheme.value === theme.value"
                      name="i-lucide-check"
                      class="size-4 shrink-0 text-primary"
                    />
                  </button>
                </fieldset>
              </template>
            </UPopover>
            <UPopover
              v-if="loaded"
              v-model:open="fileMenuOpen"
              :content="{ align: 'end', sideOffset: 8 }"
            >
              <UButton
                class="shrink-0 whitespace-nowrap"
                :ui="{
                  leadingIcon: 'max-[420px]:hidden',
                  trailingIcon: 'max-[420px]:hidden',
                }"
                icon="i-lucide-file-check"
                trailing-icon="i-lucide-chevron-down"
                color="neutral"
                variant="outline"
                :loading="loading"
                >{{
                  demo
                    ? "架空データ"
                    : active.length > 1
                      ? "連結中"
                      : "ファイル"
                }}</UButton
              >
              <template #content>
                <div
                  class="max-h-[75dvh] overflow-y-auto w-[min(26rem,calc(100vw-2rem))] space-y-3 p-4"
                >
                  <div
                    class="flex flex-wrap items-center justify-between gap-2"
                  >
                    <p class="text-sm font-semibold">
                      {{
                        active.length > 1 || demo ? fileName : "ファイル管理"
                      }}
                    </p>
                    <div class="flex items-center gap-2 text-xs text-muted">
                      <span
                        >表示中の取引
                        {{ rows.length.toLocaleString("ja-JP") }} 件</span
                      >
                      <UBadge v-if="demo" color="warning" variant="subtle"
                        >架空データ</UBadge
                      >
                    </div>
                  </div>
                  <p
                    v-if="skipped"
                    role="status"
                    class="rounded-lg bg-muted p-3 text-sm"
                  >
                    {{ skipped }} ファイルはすでに読み込み済みです。
                  </p>
                  <JournalList
                    :journals="journals"
                    :active="active"
                    :loading="loading"
                    v-model="chosen"
                    @select="single"
                    @remove="removeJournal"
                  />
                  <div
                    v-if="chosen.length >= 2"
                    class="space-y-2 rounded-lg bg-muted p-3 text-xs leading-5"
                  >
                    <p>
                      全取引をそのまま集計します。帳簿の内容は hledger
                      で確認してください。
                    </p>
                    <JoinNotice v-model="confirmed" :notices="notices" />
                    <UButton size="sm" :disabled="!canJoin" @click="combine"
                      >選択した {{ chosen.length }} 件を連結</UButton
                    >
                    <p v-if="warning" role="alert" class="text-error">
                      {{
                        warning
                      }} 表示は変更していません。単独で表示するか、hledgerで統合してください。
                    </p>
                  </div>
                  <p class="text-xs leading-5 text-muted">
                    端末内だけで処理しています。再読み込みするとデータは消えます。
                  </p>
                  <div
                    class="flex flex-wrap gap-2 border-t border-default pt-3"
                  >
                    <UButton
                      v-if="!demo"
                      :disabled="loading"
                      icon="i-lucide-upload"
                      @click="pick()"
                      >追加</UButton
                    >
                    <UButton
                      v-if="journals.length <= 1 || demo"
                      :disabled="loading"
                      color="neutral"
                      variant="outline"
                      @click="pick(true)"
                      >ファイル変更</UButton
                    >
                    <UButton color="neutral" variant="ghost" @click="clear">{{
                      journals.length > 1 ? "すべて閉じる" : "ファイルを閉じる"
                    }}</UButton>
                  </div>
                </div>
              </template>
            </UPopover>
          </div>
        </div>
      </header>
      <JournalConflict
        v-if="incoming"
        :key="incoming.id"
        :incoming="incoming"
        :matches="matches"
        :active="active"
        :remaining="conflicts.length"
        :target="targetId"
        :notices="replacementWarnings"
        :error="replacementError"
        v-model:approved="approved"
        @target="target = $event"
        @resolve="resolveConflict"
      />
      <main
        class="mx-auto max-w-7xl px-4 sm:px-8"
        :class="loaded ? 'chobo-loaded-content pt-3 sm:pt-5' : 'py-6 sm:py-9'"
      >
        <input
          ref="fileInput"
          class="sr-only"
          type="file"
          multiple
          accept=".json,application/json"
          aria-label="hledger JSONファイル"
          @change="loadFile"
        >
        <div v-if="!loaded" class="mx-auto max-w-2xl py-8 sm:py-14">
          <div class="mb-6 text-center">
            <p class="mb-2 text-xs font-semibold tracking-widest text-primary">
              PERSONAL FINANCE
            </p>
            <h2 class="text-3xl font-semibold tracking-tight sm:text-4xl">
              お金の流れを、ひと目で。
            </h2>
            <p class="mt-3 text-sm leading-7 text-muted">
              hledgerの帳簿から毎月の収支をダッシュボード、資産や取引を確認できます。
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
                  ファイルはアップロードされず、ブラウザ内だけで処理します。このサイトを開き直すとデータは消えます。
                </p>
              </div>
              <UButton
                id="ledger-upload-button"
                size="xl"
                icon="i-lucide-upload"
                :loading="loading"
                @click="pick()"
                >JSONを選択（複数可）</UButton
              >
              <p class="text-xs text-muted">
                複数選ぶと自動で連結します。読み込み後に単独表示もできます。
              </p>
              <JournalList
                :journals="journals"
                :active="active"
                :loading="loading"
                v-model="chosen"
                @remove="removeJournal"
              />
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
              <div class="space-y-2 border-t border-default pt-4">
                <p class="text-xs text-muted">
                  ファイルがなくても画面を試せます。
                </p>
                <UButton
                  size="lg"
                  variant="outline"
                  color="neutral"
                  type="button"
                  @click="showDemo"
                  >架空のサンプルデータを試す</UButton
                >
              </div>
            </div>
          </UCard>
        </div>
        <div v-else class="space-y-3 sm:space-y-5">
          <div
            v-if="view !== 'transactions' && view !== 'home'"
            class="space-y-3"
          >
            <button
              type="button"
              class="inline-flex min-h-10 items-center gap-2 text-sm text-primary hover:underline"
              @click="navigate('home')"
            >
              <UIcon name="i-lucide-arrow-left" />
              {{ homeMonth }} のダッシュボードに戻る
            </button>
            <div>
              <nav
                aria-label="サブページ"
                class="chobo-subpage-nav relative flex w-full gap-1 rounded-xl p-1 sm:w-72 border border-default bg-muted"
                :style="{ '--subpage-index': reportTab === 'overview' ? 0 : 1 }"
              >
                <button
                  type="button"
                  class="chobo-subpage relative z-10 flex min-h-11 flex-1 items-center justify-center rounded-lg px-3 py-2.5 text-sm font-semibold"
                  :aria-pressed="reportTab === 'overview'"
                  @click="navigateReport('overview')"
                >
                  概要
                </button>
                <button
                  type="button"
                  class="chobo-subpage relative z-10 flex min-h-11 flex-1 items-center justify-center rounded-lg px-3 py-2.5 text-sm font-semibold"
                  :aria-pressed="reportTab === 'analysis'"
                  @click="navigateReport('analysis')"
                >
                  詳細分析
                </button>
              </nav>
            </div>
            <h2 class="text-3xl font-semibold tracking-tight text-highlighted">
              {{ reportTitle }}
            </h2>
          </div>
          <h2
            v-else-if="view === 'transactions'"
            class="text-xl sm:text-3xl font-semibold tracking-tight text-highlighted"
          >
            {{ editingId ? "ウィジェットの編集" : "取引・分析" }}
          </h2>
          <HomeDashboard
            v-if="view === 'home'"
            v-model:month="homeMonth"
            :rows="rows"
            :months="monthKeys(limits.all)"
            :cash-accounts="cashAccounts"
            @open="openReport"
            :widgets="widgets"
            v-model:board="activeBoard"
            @remove="remove"
            @change-template="changeTemplate"
            @move="move"
            @analyze="openAnalysis"
            @add="save({ kind: $event })"
          />
          <PeriodFilter
            v-if="view !== 'home' && limits.latest"
            v-model:range="range"
            v-model:cutoff="cutoff"
            v-model:selected-sources="selectedSources"
            :limits="limits"
            :sources="sources"
            :balance="view === 'balance'"
            :cash="view === 'cash'"
            v-model:selected-cash="selectedCash"
            :cash-accounts="cashAccounts"
            :detail="detail"
            :active="activeRange"
            @apply="applyPeriod"
          />
          <UButton
            v-if="
              view !== 'home' && priorRange && !detail && view !== 'balance'
            "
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
            v-if="reportView !== 'transactions' && reportView !== 'home'"
            v-show="!origin"
          >
            <section
              v-if="reportView === 'overview' && reportTab === 'overview'"
              class="space-y-5"
              aria-label="収支の概要"
            >
              <div class="report-metrics">
                <MetricCard
                  label="収入"
                  :value="summary.income"
                  icon="i-lucide-banknote-arrow-down"
                />
                <MetricCard
                  label="支出"
                  :value="summary.expense"
                  icon="i-lucide-banknote-arrow-up"
                />
                <MetricCard
                  class="col-span-2 sm:col-span-1"
                  label="収支"
                  :value="summary.net"
                  icon="i-lucide-wallet"
                  :tone="
                    summary.net > 0
                      ? 'positive'
                      : summary.net < 0
                        ? 'negative'
                        : 'neutral'
                  "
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
                    >未分類の明細を見る</UButton
                  ></template
                >
              </UAlert>
              <div class="report-section">
                <div
                  class="mb-4 flex flex-wrap items-baseline justify-between gap-2"
                >
                  <div class="w-full">
                    <div class="flex items-center justify-between gap-2">
                      <h3 class="report-heading">月別収支</h3>
                      <UBadge variant="subtle" color="neutral">円</UBadge>
                    </div>
                    <p class="text-xs text-muted">
                      選択した期間・口座による収支。記録のない月は0件です。記録のある月も集計期間が不完全な場合があります。
                    </p>
                  </div>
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
                  :transition="true"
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
                            class="inline-flex min-h-8 items-center text-primary underline underline-offset-4"
                            :aria-label="`${m.month}の収支に絞り込む`"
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
                        <td
                          :class="
                            m.net > 0
                              ? 'chobo-favorable'
                              : m.net < 0
                                ? 'chobo-unfavorable'
                                : ''
                          "
                        >
                          {{ formatYen(m.net) }}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
              <div class="report-columns">
                <IncomeExpenseCard
                  title="収入"
                  :entries="earnings"
                  :rows="reportRows"
                  @drill="drill"
                />
                <IncomeExpenseCard
                  title="支出"
                  :entries="spending"
                  :rows="reportRows"
                  expense
                  @drill="drill"
                  @category="openTransactions($event)"
                />
              </div>
            </section>
            <section
              v-else-if="reportView === 'overview'"
              class="space-y-5"
              aria-label="収支の詳細分析"
            >
              <p class="text-sm text-muted">
                収入・支出をカテゴリ別または取引先別に比較。期間内の構成比と月別推移を確認します。
              </p>
              <StatementTrend
                :rows="reportRows"
                :range="reportRange"
                @drill="drill"
              />
            </section>
            <BalanceReport
              v-else-if="reportView === 'balance'"
              :report="balance"
              :rows="rows"
              :end="end"
              :first="rows[0]?.date"
              :detailed="reportTab === 'analysis'"
              @drill="drill"
            />
            <CashReport
              v-else-if="reportView === 'cash'"
              :selected="reportCash"
              :accounts="cashAccounts"
              :report="flow"
              :rows="reportRows"
              :prior="priorCash"
              :range="reportRange"
              :detailed="reportTab === 'analysis'"
              @drill="drill"
            />
          </div>
          <section
            v-if="view === 'transactions'"
            class="space-y-4"
            aria-label="取引・分析"
          >
            <div class="flex flex-wrap items-center justify-between gap-2">
              <button
                class="inline-flex min-h-9 items-center gap-1 text-sm font-semibold text-primary hover:underline"
                type="button"
                @click="transactionHeading?.focus()"
              >
                明細 {{ filteredTransactions.length }}件へ
                <UIcon name="i-lucide-arrow-down" />
              </button>
              <UButton
                v-if="
                  detail ||
                  flowFilter !== 'all' ||
                  selectedMerchant ||
                  categoryFilter !== null ||
                  unclassified ||
                  searchTerms.length
                "
                color="neutral"
                variant="outline"
                size="sm"
                @click="openTransactions()"
                >検索条件を解除</UButton
              >
            </div>
            <p v-if="detail" class="break-all text-sm text-muted">
              {{ detail.name }}
              <span v-if="detail.scope" class="block text-xs"
                >対象口座 {{ detail.scope }}</span
              >
            </p>
            <div
              class="grid grid-cols-2 items-start gap-3 lg:grid-cols-[1fr_1fr_1fr_1.4fr_auto]"
            >
              <label class="grid gap-1 text-xs text-muted"
                >取引種別
                <select
                  aria-label="取引種別"
                  v-model="flowFilter"
                  class="h-11 w-full rounded-lg border border-default bg-default px-2 text-sm text-default"
                  @change="
                    flowFilter !== 'all' &&
                      (display.metric === 'expense' ||
                        display.metric === 'income') &&
                      (display.metric = flowFilter)
                  "
                >
                  <option value="all">すべて</option>
                  <option value="expense">支出のみ</option>
                  <option value="income">収入のみ</option>
                </select>
              </label>
              <CategoryMultiSelect
                v-model="categoryFilter"
                :options="transactionCategories"
                quick-pick
              />
              <label class="grid min-w-0 gap-1 text-xs text-muted"
                >取引先
                <select
                  aria-label="取引先"
                  v-model="selectedMerchant"
                  class="h-11 w-full min-w-0 rounded-lg border border-default bg-default px-2 text-sm text-default"
                >
                  <option value="">すべての取引先</option>
                  <option
                    v-if="
                      selectedMerchant && !merchantOptions.has(selectedMerchant)
                    "
                    :value="selectedMerchant"
                  >
                    {{ selectedMerchant }}（記録なし）
                  </option>
                  <option
                    v-for="[ key, label ] in merchantOptions"
                    :key="key"
                    :value="key"
                  >
                    {{ label }}
                  </option>
                </select>
              </label>
              <label
                class="flex min-h-11 items-center gap-2 self-end text-sm lg:order-last"
                ><input
                  v-model="unclassified"
                  type="checkbox"
                  class="size-4 accent-primary"
                >未分類だけ</label
              >
              <div class="col-span-2 min-w-0 lg:col-span-1">
                <SearchTerms
                  :key="searchReset"
                  id="transaction-search"
                  v-model="searchTerms"
                  label="取引を検索"
                  placeholder="取引先・日付・勘定科目・金額"
                  mode="all"
                />
              </div>
            </div>
            <div v-if="!detail" class="space-y-4 border-y border-accented py-4">
              <QueryControls
                v-model="display"
                :shareable="canShare(result.points)"
              />
              <QueryResult :display="display" :result="result" />
              <p class="text-xs leading-relaxed text-muted">
                件数は取引ごとに1件。金額は選択した収入・支出の仕訳だけを集計します。
              </p>
              <div class="flex flex-wrap items-center justify-between gap-2">
                <label
                  v-if="
                    activeRange.start === homeMonth &&
                    activeRange.end === homeMonth
                  "
                  class="flex items-center gap-2 text-sm"
                >
                  <input
                    type="checkbox"
                    v-model="followMonth"
                    class="size-4 accent-primary"
                  >ダッシュボードの表示月に連動
                </label>
                <label class="text-sm text-muted" v-if="!editingId"
                  >追加先
                  <select
                    v-model="activeBoard"
                    class="ml-2 rounded-lg bg-default border border-default p-2 text-default"
                  >
                    <option
                      v-for="(label, key) in boards"
                      :key="key"
                      :value="key"
                    >
                      {{ label }}
                    </option>
                  </select>
                </label>
                <UButton
                  class="min-h-11"
                  icon="i-lucide-plus"
                  :disabled="
                    result.total === null ||
                    (display.chart === 'pie' && !canShare(result.points))
                  "
                  @click="saveAnalysis"
                  >{{
                    editingId ? "ウィジェットを更新" : "ダッシュボードに追加"
                  }}</UButton
                >
                <UButton
                  v-if="editingId"
                  color="neutral"
                  variant="ghost"
                  @click="navigate('home')"
                  >編集をキャンセル</UButton
                >
              </div>
            </div>
            <h3 ref="transactionHeading" tabindex="-1" class="report-heading">
              取引明細
              <span class="text-sm text-muted"
                >{{ filteredTransactions.length }}件</span
              >
            </h3>
            <div class="border-y border-accented">
              <div
                v-if="visibleTransactions.length"
                class="divide-y divide-default"
              >
                <div v-for="t in visibleTransactions" :key="t.id">
                  <button
                    type="button"
                    class="flex w-full items-center gap-3 px-1 py-4 text-left hover:bg-elevated aria-expanded:bg-elevated"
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
                        <template
                          v-for="(source, index) in t.sources"
                          :key="source"
                          ><span v-if="index"> / </span><AccountCaption
                            secondary
                            :account="source"
                            :label="sourceLabel(source)"
                          /></template
                        >
                        <span v-if="!t.sources.length">支払・入金元なし</span>
                      </p>
                    </div>
                    <div class="max-w-[48%] shrink-0 break-all text-right">
                      <p
                        v-if="t.shown.hasIncome"
                        class="text-sm font-semibold tabular-nums"
                      >
                        {{ t.shown.hasExpense ? "収入 " : "" }}{{
                          formatYen(t.shown.income)
                        }}
                      </p>
                      <p
                        v-if="t.shown.hasExpense"
                        class="text-sm font-semibold tabular-nums"
                      >
                        {{ t.shown.hasIncome ? "支出 " : "" }}{{
                          formatYen(t.shown.expense)
                        }}
                      </p>
                      <p
                        v-if="
                          categorySelection !== null &&
                          (t.shown.expense !== t.expense ||
                            t.shown.income !== t.income ||
                            t.shown.hasIncome !== t.full.hasIncome ||
                            t.shown.hasExpense !== t.full.hasExpense)
                        "
                        class="text-xs text-muted"
                      >
                        取引合計<span v-if="t.full.hasIncome">
                          収入 {{ formatYen(t.income) }}</span
                        ><span v-if="t.full.hasExpense">
                          {{ t.full.hasIncome ? "支出 " : "" }}{{
                            formatYen(t.expense)
                          }}</span
                        >
                      </p>
                      <p
                        v-if="!t.full.hasIncome && !t.full.hasExpense"
                        class="text-xs text-muted"
                      >
                        収支対象外
                      </p>
                      <p
                        v-if="t.uncategorized && !t.flowLabels.length"
                        class="text-xs text-warning"
                      >
                        未分類
                      </p>
                      <p
                        v-else-if="t.flowLabels.length"
                        class="text-xs"
                        :class="t.uncategorized ? 'text-warning' : 'text-muted'"
                      >
                        <template
                          v-for="({ key, label }, index) in t.flowLabels"
                          :key="key"
                          ><span v-if="index">・</span
                          ><span v-if="t.uncategorized">{{
                            label
                          }}</span><AccountCaption
                            v-else
                            secondary
                            :prefix="flowPrefix(key)"
                            :label="label"
                          /></template
                        >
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
                    class="border-l-2 border-accented bg-default px-4 py-3"
                  >
                    <div
                      v-for="(p, i) in t.postings"
                      :key="i"
                      class="flex items-start justify-between gap-3 py-1 text-xs"
                    >
                      <span class="min-w-0 break-all"
                        ><AccountCaption
                          :account="p.account"
                          :label="accountLabel(p.account)"
                        /><span
                          v-if="accountLabel(p.account) !== p.account"
                          class="block text-muted"
                          >{{
                            p.account
                          }}</span
                        ></span
                      ><span class="shrink-0 tabular-nums">{{
                        formatYen(p.amount)
                      }}</span>
                    </div>
                  </div>
                </div>
              </div>
              <p v-else class="py-10 text-center text-sm text-muted">
                該当する取引がありません。
              </p>
            </div>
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
            記録された円建て取引のみを集計しています。未記録の支出や資産評価額はわかりません。複数の支払・入金元がある取引は、該当する取引全体を表示します。データはブラウザの再読み込み、別ページへの移動、タブを閉じると消去されます。chobo内の画面切替では保持されます。
          </footer>
        </div>
      </main>
    </div>
  </UApp>
</template>
