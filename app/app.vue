<script setup lang="ts">
import { useDashboard, type Widget } from "./composables/useDashboard";
import { useJournalFiles } from "./composables/useJournalFiles";
import {
  accountLabel,
  accountLabels,
  accountPaths,
  flowPrefix,
  indexCategories,
} from "./utils/account-label";
import { restoreAliases } from "./utils/aliases";
import { analyze, isBalance, isCash } from "./utils/analysis";
import { demoLedger } from "./utils/demo";
import {
  formatYen,
  selectedCategoryAmounts,
  type Transaction,
  transactionCategoryOptions,
  transactionKind,
} from "./utils/ledger";
import { defaults, monthKeys, type Range, singleMonth } from "./utils/period";
import {
  canShare,
  type Display,
  type FlowFilter,
  type Query,
} from "./utils/query";
import { defaultCash } from "./utils/statements";

type View = "home" | "transactions";
const views = [
  { id: "home", label: "ダッシュボード", icon: "i-lucide-house" },
  { id: "transactions", label: "取引・分析", icon: "i-lucide-list" },
] as const;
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
const limits = computed(() => defaults(rows.value));
const range = ref<Range>(limits.value.range);
const selectedSources = ref<string[] | null>(null);
const categoryFilter = ref<string[] | null>(null);
const {
  activeBoard,
  widgets,
  boards,
  addBoard,
  renameBoard,
  deleteBoard,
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

const cash = computed(() => isCash(display.value.metric));
const balance = computed(() => isBalance(display.value.metric));
const specialized = computed(() => cash.value || balance.value);
const cashScope = ref<string[] | null>(null);
const cashSelection = computed({
  get: () => cashScope.value ?? cashAccounts.value.filter(defaultCash),
  set: (value: string[]) => {
    cashScope.value = value;
  },
});
const transactionCategories = computed(() =>
  transactionCategoryOptions(rows.value),
);
const merchantOptions = computed(
  () => new Map(rows.value.map((t) => [t.merchant, t.description])),
);
const query = computed<Query>(() => ({
  range: range.value,
  sources: cash.value
    ? cashScope.value
    : balance.value
      ? null
      : selectedSources.value,
  categories: specialized.value ? null : categoryFilter.value,
  flow: specialized.value ? "all" : flowFilter.value,
  merchant: specialized.value ? "" : selectedMerchant.value,
  unclassified: specialized.value ? false : unclassified.value,
  terms: specialized.value ? [] : searchTerms.value,
}));

const result = computed(() => analyze(rows.value, query.value, display.value));
const categorySelection = computed(() => result.value.selection);
const filteredTransactions = computed(() =>
  result.value.matches.slice().reverse(),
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
    range,
    display,
    cashScope,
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
  loaded.value = true;
  demo.value = isDemo;
  fileName.value = name;
  range.value = singleMonth(limits.value.latest);
  selectedSources.value = null;
  cashScope.value = null;
  categoryFilter.value = null;
  selectedMerchant.value = "";
  searchTerms.value = [];
  searchReset.value++;
  unclassified.value = false;
  page.value = 1;
  expanded.value = [];

  homeMonth.value = limits.value.latest;
  view.value = "home";
}
function clear() {
  resetJournals();
  clearDisplay();
}
function clearDisplay() {
  resetDashboard();
  fileMenuOpen.value = false;
  rows.value = [];
  resetFilters();
  selectedSources.value = null;
  cashScope.value = null;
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
let returnWidget: number | undefined;
function openAnalysis(saved?: Widget) {
  navigate("transactions");
  returnWidget = saved?.id;
  nextTick(() => document.getElementById("analysis-title")?.focus());
  editingId.value = saved?.id;
  const q = saved?.query;
  followMonth.value = saved?.followMonth ?? false;
  range.value = followMonth.value
    ? singleMonth(homeMonth.value)
    : q && !q.range.all
      ? { ...q.range }
      : limits.value.all;
  cashScope.value =
    saved && isCash(saved.display.metric)
      ? (q?.sources?.slice() ?? null)
      : null;
  selectedSources.value =
    !saved || isCash(saved.display.metric)
      ? null
      : (q?.sources?.slice() ?? null);
  categoryFilter.value = q?.categories?.slice() ?? null;
  searchTerms.value = q?.terms.slice() ?? [];
  unclassified.value = q?.unclassified ?? false;
  selectedMerchant.value = q?.merchant ?? "";
  flowFilter.value = q?.flow ?? "all";
  display.value = saved
    ? { ...saved.display }
    : { metric: "expense", group: "month", chart: "bar" };
}
function updateDisplay(next: Display) {
  if (
    next.metric !== display.value.metric &&
    (next.metric === "income" || next.metric === "expense") &&
    flowFilter.value !== "all"
  )
    flowFilter.value = next.metric;
  display.value = next;
}
function saveAnalysis() {
  const q = query.value;
  save({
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

function navigate(next: View) {
  editingId.value = undefined;
  resetFilters();
  view.value = next;
  if (next === "home" && returnWidget !== undefined) {
    const id = returnWidget;
    returnWidget = undefined;
    nextTick(() => document.getElementById(`edit-widget-${id}`)?.focus());
  }
}
function resetFilters() {
  flowFilter.value = "all";
  selectedMerchant.value = "";
  categoryFilter.value = null;
  unclassified.value = false;
  searchTerms.value = [];
  searchReset.value++;
  page.value = 1;
  expanded.value = [];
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
      >
        <div
          class="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2.5 sm:gap-3 sm:px-8 sm:py-4 lg:h-full lg:flex-nowrap lg:py-0"
          :class="
            loaded
              ? 'lg:grid lg:grid-cols-[minmax(max-content,1fr)_minmax(0,3.5fr)_minmax(max-content,1fr)]'
              : ''
          "
        >
          <div class="flex shrink-0 items-center gap-2 sm:gap-3">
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
          <h2
            v-if="view === 'transactions'"
            id="analysis-title"
            tabindex="-1"
            class="scroll-mt-24 text-xl sm:text-3xl font-semibold tracking-tight text-highlighted"
          >
            {{ editingId ? "ウィジェットの編集" : "取引・分析" }}
          </h2>
          <HomeDashboard
            v-if="view === 'home'"
            v-model:month="homeMonth"
            :rows="rows"
            :months="monthKeys(limits.all)"
            :boards="boards"
            @add-board="addBoard"
            @rename-board="renameBoard"
            @delete-board="deleteBoard"
            @reset="resetDashboard"
            :widgets="widgets"
            v-model:board="activeBoard"
            @remove="remove"
            @move="move"
            @analyze="openAnalysis"
          />
          <section
            v-else
            aria-label="取引・分析"
            class="grid items-start gap-6 lg:grid-cols-[minmax(22rem,35%)_minmax(0,1fr)]"
          >
            <div
              class="min-w-0 space-y-4 rounded-2xl border border-default bg-default p-4"
            >
              <h3 class="font-semibold">集計条件</h3>
              <QueryControls
                :model-value="display"
                @update:model-value="updateDisplay"
                :shareable="canShare(result.points)"
              />
              <PeriodFilter
                v-if="limits.latest"
                v-model:range="range"
                v-model:selected-sources="selectedSources"
                :limits="limits"
                :sources="sources"
                :balance="balance"
                :cash="cash"
                v-model:selected-cash="cashSelection"
                :cash-accounts="cashAccounts"
                :active="range"
                @apply="followMonth = false"
              />
              <p v-if="balance" class="text-sm text-muted">
                各月末までの全仕訳から残高を計算します。明細には期間前の対象仕訳も含みます。
              </p>
              <p v-else-if="cash" class="text-sm text-muted">
                対象口座の入出金を集計します。期首残高と対象内の振替は増減に含めません。
              </p>
              <template v-else>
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
                      flowFilter !== 'all' ||
                      selectedMerchant ||
                      categoryFilter !== null ||
                      unclassified ||
                      searchTerms.length
                    "
                    color="neutral"
                    variant="outline"
                    size="sm"
                    @click="resetFilters()"
                    >検索条件を解除</UButton
                  >
                </div>
                <div class="grid grid-cols-2 items-start gap-3">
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
                          selectedMerchant &&
                          !merchantOptions.has(selectedMerchant)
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
                  <div class="col-span-2 min-w-0">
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
                <p class="text-xs leading-relaxed text-muted">
                  件数は取引ごとに1件。金額は選択した収入・支出の仕訳だけを集計します。
                </p>
              </template>
              <div class="space-y-4 border-t border-default pt-4">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <label
                    v-if="range.start === homeMonth && range.end === homeMonth"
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
                        v-for="{ id: key, name: label } in boards"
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
                      !activeBoard ||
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

              <p v-if="!activeBoard" class="text-sm">
                ダッシュボードでタブを追加してください。
              </p>
            </div>
            <div class="min-w-0 space-y-5">
              <QueryResult :display="display" :result="result" />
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
                          :class="
                            t.uncategorized ? 'text-warning' : 'text-muted'
                          "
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
