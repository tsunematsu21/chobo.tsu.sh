<script setup lang="ts">
import { useDashboard, type Widget } from "./composables/useDashboard";
import { useJournalFiles } from "./composables/useJournalFiles";
import { accountPaths, indexCategories } from "./utils/account-label";
import { restoreAliases } from "./utils/aliases";
import type { AnalysisLink, DetailViewState } from "./utils/analysis-link";
import { demoLedger } from "./utils/demo";
import type { Definition, Drill } from "./utils/explore";
import type { Transaction } from "./utils/ledger";
import { defaults, type Range } from "./utils/period";

type View = "home" | "analysis" | "transactions";
const views = [
  { id: "home", label: "ダッシュボード", icon: "i-lucide-layout-dashboard" },
  { id: "analysis", label: "分析", icon: "i-lucide-chart-column" },
  { id: "transactions", label: "取引一覧", icon: "i-lucide-list" },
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
const linked = shallowRef<AnalysisLink>();
const fromAnalysis = ref(false);
const detailBeforeEdit = shallowRef<DetailViewState>();
const analysisMounted = ref(false);
const analysisRevision = ref(0);
const pageIndex = computed(() =>
  views.findIndex((tab) => tab.id === view.value),
);
const range = ref<Range>(defaults([]).all);
const original = shallowRef<Widget>();
const drillKey = ref<Drill>();
let dashboardScroll = 0;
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
  duplicate,
  managing,
  begin,
  finish,
  resize,
  place,
} = useDashboard();
let beforeEdit: Range | undefined;
function beginDashboard() {
  beforeEdit = { ...range.value };
  begin();
}
function finishDashboard(cancel: boolean) {
  if (cancel && beforeEdit) range.value = beforeEdit;
  finish(cancel);
  beforeEdit = undefined;
}
function editOriginal(state: DetailViewState) {
  detailBeforeEdit.value = state;
  editingId.value = original.value?.id;
  drillKey.value = undefined;
  nextTick(() => {
    windowTop();
    document.getElementById("analysis-title")?.focus({ preventScroll: true });
  });
}
function cancelAnalysis() {
  if (!detailBeforeEdit.value) {
    navigate("home");
    return;
  }
  editingId.value = undefined;
  nextTick(() => {
    windowTop();
    document.getElementById("analysis-title")?.focus({ preventScroll: true });
  });
}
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
  analysisMounted.value = false;
  linked.value = undefined;
  fromAnalysis.value = false;
  detailBeforeEdit.value = undefined;
  original.value = undefined;
  editingId.value = undefined;
  drillKey.value = undefined;
  returnWidget = undefined;
  loaded.value = true;
  demo.value = isDemo;
  fileName.value = name;
  range.value = defaults(data).all;
  view.value = "home";
}
function clear() {
  resetJournals();
  clearDisplay();
}
function clearDisplay() {
  finishDashboard(false);
  resetDashboard();
  fileMenuOpen.value = false;
  rows.value = [];
  analysisMounted.value = false;
  linked.value = undefined;
  fromAnalysis.value = false;
  detailBeforeEdit.value = undefined;
  original.value = undefined;
  editingId.value = undefined;
  drillKey.value = undefined;
  returnWidget = undefined;
  range.value = defaults([]).all;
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
function selectPage(next: View) {
  if (view.value === next) return;
  if (next === "analysis") {
    if (analysisMounted.value && !original.value) returnToAnalysis();
    else openAnalysis();
  } else if (next === "transactions") {
    openTransactions();
  } else navigate("home");
}
function openTransactions(link?: AnalysisLink) {
  linked.value = link;
  fromAnalysis.value = !!link;
  view.value = "transactions";
  nextTick(() => document.getElementById("transactions-title")?.focus());
}
function returnToAnalysis() {
  linked.value = undefined;
  fromAnalysis.value = false;
  view.value = "analysis";
  nextTick(() => document.getElementById("analysis-title")?.focus());
}
let returnWidget: number | undefined;

function inspect(widget: Widget, key?: Drill) {
  openAnalysis(widget, key, true);
}
function openAnalysis(widget?: Widget, key?: Drill, readOnly = false) {
  detailBeforeEdit.value = undefined;
  fromAnalysis.value = false;
  if (widget) dashboardScroll = window.scrollY;
  original.value = widget;
  drillKey.value = key;
  editingId.value = readOnly ? undefined : widget?.id;
  returnWidget = widget?.id;
  linked.value = undefined;
  analysisMounted.value = true;
  analysisRevision.value++;
  view.value = "analysis";
  nextTick(() => document.getElementById("analysis-title")?.focus());
}
function saveAnalysis(config: Definition, period: Range, destination: string) {
  activeBoard.value = destination;
  range.value = period;
  save(config);
  navigate("home");
}
function navigate(next: View) {
  analysisMounted.value = false;
  linked.value = undefined;
  fromAnalysis.value = false;
  detailBeforeEdit.value = undefined;
  editingId.value = undefined;
  original.value = undefined;
  drillKey.value = undefined;
  view.value = next;
  if (next === "home" && returnWidget !== undefined) {
    const id = returnWidget;
    returnWidget = undefined;
    nextTick(() => {
      window.scrollTo(0, dashboardScroll);
      document
        .getElementById(`edit-widget-${id}`)
        ?.focus({ preventScroll: true });
    });
  }
}
</script>

<template>
  <UApp>
    <div class="min-h-dvh bg-[var(--chobo-paper)] text-default">
      <header
        class="border-b border-default bg-default lg:sticky lg:top-0 lg:z-30 lg:h-[4.5rem]"
      >
        <div
          class="mx-auto flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 sm:gap-3 sm:px-8 sm:py-4 lg:h-full lg:flex-nowrap lg:py-0"
          :class="
            loaded
              ? 'max-w-[100rem] lg:grid lg:grid-cols-[minmax(max-content,1fr)_minmax(0,3.5fr)_minmax(max-content,1fr)]'
              : 'max-w-7xl'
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
            aria-label="メインナビゲーション"
            class="chobo-page-nav fixed inset-x-0 bottom-0 z-30 grid grid-cols-3 border-t border-default bg-default pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_16px_rgba(0,0,0,0.07)] lg:relative lg:inset-auto lg:z-auto lg:min-w-0 lg:flex-1 lg:w-full lg:max-w-[39rem] lg:justify-self-center lg:rounded-xl lg:border-0 lg:bg-transparent lg:pb-0 lg:shadow-none"
            :style="{ '--page-index': pageIndex }"
          >
            <button
              v-for="tab in views"
              :key="tab.id"
              type="button"
              class="chobo-page relative z-10 mx-0.5 my-1 flex flex-col items-center justify-center gap-1 whitespace-nowrap rounded-lg py-2.5 text-[10px] font-medium min-[380px]:text-[11px] lg:flex-row lg:text-xs xl:text-sm"
              :aria-current="view === tab.id ? 'page' : undefined"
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
        class="mx-auto px-4 sm:px-8"
        :class="[
          loaded ? 'chobo-loaded-content pt-3 sm:pt-5' : 'py-6 sm:py-9',
          loaded ? 'max-w-[100rem]' : 'max-w-7xl',
        ]"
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
          <HomeDashboard
            v-if="view === 'home'"
            v-model:range="range"
            :rows="rows"
            :managing="managing"
            @begin="beginDashboard"
            @finish="finishDashboard"
            @duplicate="duplicate"
            @resize="resize"
            @place="place"
            @detail="inspect"
            :boards="boards"
            @add-board="addBoard"
            @rename-board="renameBoard"
            @delete-board="deleteBoard"
            @reset="
              resetDashboard();
              range = defaults(rows).all;
            "
            :widgets="widgets"
            v-model:board="activeBoard"
            @remove="remove"
            @move="move"
            @analyze="openAnalysis"
          />

          <QueryEditor
            v-if="analysisMounted"
            v-show="view === 'analysis'"
            :rows="rows"
            :boards="boards"
            :board="activeBoard"
            :original="original"
            :key="`${analysisRevision}-${original?.id ?? 0}-${editingId ?? 0}`"
            @edit="editOriginal"
            :read-only="!!original && !editingId"
            :period="range"
            :drill-key="drillKey"
            :restored-detail="
              original && !editingId ? detailBeforeEdit : undefined
            "
            @cancel="cancelAnalysis"
            @save="saveAnalysis"
            @back="navigate('home')"
            @transactions="openTransactions"
          />
          <TransactionList
            v-if="view === 'transactions'"
            :rows="rows"
            :period="range"
            :linked="linked"
            :can-return="fromAnalysis"
            @back="returnToAnalysis"
            @clear="linked = undefined"
          />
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
