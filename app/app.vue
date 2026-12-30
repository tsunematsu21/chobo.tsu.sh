<script setup lang="ts">
import { ja } from "@nuxt/ui/locale";
import {
  type Analysis,
  type AnalysisCategory,
  type PinnedWidget,
  useAnalysisLibrary,
} from "./composables/useAnalysisLibrary";
import { useColorScheme } from "./composables/useColorScheme";
import { useJournalFiles } from "./composables/useJournalFiles";
import { accountPaths, indexCategories } from "./utils/account-label";
import { aliases, restoreAliases } from "./utils/aliases";
import type { AnalysisLink, DetailViewState } from "./utils/analysis-link";
import { demoLedger } from "./utils/demo";
import { sameRange } from "./utils/edit-state";
import {
  copyDefinition,
  type Definition,
  type Drill,
  title,
} from "./utils/explore";
import type { Transaction } from "./utils/ledger";
import { transitionPage } from "./utils/page-transition";
import { defaults, type Range } from "./utils/period";

type View = "home" | "analysis" | "transactions" | "settings";
const views = [
  { id: "home", label: "ホーム", icon: "i-lucide-house" },
  { id: "analysis", label: "分析", icon: "i-lucide-chart-column" },
  { id: "transactions", label: "取引一覧", icon: "i-lucide-list" },
] as const;
const colorMode = useColorMode();
const { selected: selectedScheme, selectScheme } = useColorScheme();
type SettingsSection = "main" | "files" | "palette" | "theme" | "aliases";
const settingsOpen = ref(false);
const settingsSection = ref<SettingsSection>("main");
const settingsTitle = computed(
  () =>
    ({
      main: "設定",
      files: "帳簿",
      palette: "カラースキーム",
      theme: "表示モード",
      aliases: "勘定科目の表示名",
    })[settingsSection.value],
);
let settingsTrigger: HTMLElement | undefined;
function showSettingsSection(section: Exclude<SettingsSection, "main">) {
  if (editingContext.value) return;
  settingsTrigger =
    document.querySelector<HTMLElement>(
      `[data-settings-section="${section}"]`,
    ) ?? undefined;
  settingsSection.value = section;
  settingsOpen.value = true;
  if (section === "files") fileMenuOpen.value = true;
}
function backToSettings() {
  settingsOpen.value = false;
  fileMenuOpen.value = false;
}
function returnSettingsFocus(event: Event) {
  if (settingsOpen.value || incoming.value) return;
  event.preventDefault();
  requestAnimationFrame(() => {
    if (settingsOpen.value || incoming.value || editingContext.value) return;
    if (settingsTrigger?.isConnected && settingsTrigger.getClientRects().length)
      settingsTrigger.focus({ preventScroll: true });
    settingsTrigger = undefined;
  });
}
const sidebarOpen = ref(true);
const mobileNav = ref(false);
onMounted(() => {
  const media = window.matchMedia("(width < 64rem)");
  function update() {
    const next = media.matches;
    mobileNav.value = next;
  }
  update();
  media.addEventListener("change", update);
  onBeforeUnmount(() => media.removeEventListener("change", update));
});
const themes = [
  { value: "light", label: "ライト", icon: "i-lucide-sun" },
  { value: "dark", label: "ダーク", icon: "i-lucide-moon" },
  {
    value: "system",
    label: "システム設定に合わせる",
    icon: "i-lucide-monitor",
  },
] as const;
const selectedTheme = computed(
  () =>
    themes.find((theme) => theme.value === colorMode.preference) ?? themes[2],
);
function selectTheme(value: (typeof themes)[number]["value"]) {
  colorMode.preference = value;
  backToSettings();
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
watch(fileMenuOpen, (open) => {
  if (open && loaded.value) {
    settingsSection.value = "files";
    settingsOpen.value = true;
  } else if (!open && settingsSection.value === "files") {
    settingsOpen.value = false;
  }
});
watch(settingsOpen, (open) => {
  if (!open) {
    settingsSection.value = "main";
    fileMenuOpen.value = false;
  }
});
const view = ref<View>("home");
const sheetTransactions = shallowRef<AnalysisLink>();
const detailBeforeEdit = shallowRef<DetailViewState>();
const analysisMounted = ref(false);
const analysisRevision = ref(0);
const pageIndex = computed(() =>
  view.value === "settings"
    ? 3
    : views.findIndex((tab) => tab.id === view.value),
);
const range = ref<Range>(defaults([]).all);
const original = shallowRef<Analysis>();
const drillKey = ref<Drill>();
const libraryCategory = ref<AnalysisCategory>();
const pinPickerOpen = ref(false);
const createOpen = ref(false);
const pinSheetRevision = ref(0);
const createSheetRevision = ref(0);
let dashboardScroll = 0;
const {
  analyses,
  pinnedIds,
  widgets,
  resetCurrent,
  remove,
  reset: resetDashboard,
  find,
  create,
  update,
  removeAnalysis,
  togglePin,
  setPins,
  move,
  managing,
  dirty,
  begin,
  finish,
  resize,
  place,
} = useAnalysisLibrary();
const editingContext = computed(
  () => managing.value || (analysisMounted.value && analysisEditing.value),
);
type AnalysisMode = "detail" | "edit";
const analysisMode = ref<AnalysisMode>("detail");
const copySeed = shallowRef<DetailViewState>();
const analysisEditing = computed(() => analysisMode.value !== "detail");
const analysisPeriod = computed(
  () =>
    original.value?.period ??
    (analysisEditing.value ? defaults(rows.value).all : range.value),
);
const editingSeed = computed(() =>
  analysisMode.value === "detail" ? detailBeforeEdit.value : undefined,
);
const analysisPinned = computed(() =>
  original.value ? pinnedIds.value.includes(original.value.id) : false,
);
let analysisScroll = 0;
let detailScroll = 0;
let analysisTrigger: HTMLElement | undefined;
let returnWidget: number | undefined;
const analysisOrigin = ref<"home" | "analysis">("analysis");
function focusAnalysisPage(scroll = 0) {
  void nextTick(() => {
    window.scrollTo(0, scroll);
    document
      .getElementById(
        view.value === "transactions" ? "transactions-title" : "analysis-title",
      )
      ?.focus({ preventScroll: true });
  });
}
const beforeEdit = shallowRef<Range>();
const dashboardDirty = computed(
  () =>
    dirty.value ||
    (!!beforeEdit.value && !sameRange(range.value, beforeEdit.value)),
);
function beginDashboard() {
  beforeEdit.value = { ...range.value };
  begin();
  void nextTick(() =>
    document.getElementById("home-title")?.focus({ preventScroll: true }),
  );
}
function finishDashboard(cancel: boolean) {
  if (cancel && beforeEdit.value) range.value = beforeEdit.value;
  finish(cancel);
  beforeEdit.value = undefined;
  void nextTick(() =>
    document.getElementById("home-title")?.focus({ preventScroll: true }),
  );
}
function editOriginal(state: DetailViewState) {
  if (!original.value) return;
  if (original.value.builtin) {
    const definition = copyDefinition(state.definition);
    definition.name = `${title(definition)} のコピー`.slice(0, 60);
    openCreate({
      definition,
      period: {
        ...(sameRange(state.period, original.value.period ?? range.value)
          ? (original.value.period ?? defaults(rows.value).all)
          : state.period),
      },
    });
    return;
  }
  detailBeforeEdit.value = state;
  detailScroll = window.scrollY;
  analysisMode.value = "edit";
  drillKey.value = undefined;
  focusAnalysisPage();
}
function cancelAnalysis() {
  if (!detailBeforeEdit.value) {
    closeAnalysis();
    return;
  }
  analysisMode.value = "detail";
  copySeed.value = undefined;
  focusAnalysisPage(detailScroll);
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
  pinPickerOpen.value = false;
  createOpen.value = false;
  sheetTransactions.value = undefined;
  detailBeforeEdit.value = undefined;
  original.value = undefined;
  analysisMode.value = "detail";
  copySeed.value = undefined;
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
  libraryCategory.value = undefined;
  fileMenuOpen.value = false;
  rows.value = [];
  analysisMounted.value = false;
  pinPickerOpen.value = false;
  createOpen.value = false;
  sheetTransactions.value = undefined;
  detailBeforeEdit.value = undefined;
  original.value = undefined;
  analysisMode.value = "detail";
  copySeed.value = undefined;
  drillKey.value = undefined;
  returnWidget = undefined;
  range.value = defaults([]).all;
  loaded.value = false;
  view.value = "home";
  fileName.value = "";
  demo.value = false;

  if (fileInput.value) fileInput.value.value = "";
  void nextTick(() => document.getElementById("ledger-upload-button")?.focus());
}
function showDemo() {
  resetJournals();
  setData(demoLedger(), "サンプルデータ", true);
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
function openSettings() {
  if (
    editingContext.value ||
    pinPickerOpen.value ||
    createOpen.value ||
    view.value === "settings"
  )
    return;
  if (analysisMounted.value) resetAnalysisState();
  view.value = "settings";
  void nextTick(() =>
    document.getElementById("settings-title")?.focus({ preventScroll: true }),
  );
}
function selectMainTab(next: View) {
  // The mobile indicator is a live CSS transition, not a captured snapshot.
  if (mobileNav.value) selectPage(next);
  else transitionPage(() => selectPage(next));
}
function selectPage(next: View) {
  if (editingContext.value || pinPickerOpen.value || createOpen.value) return;
  if (analysisMounted.value) {
    if (next === "analysis" && view.value === "transactions") {
      returnToAnalysis();
      return;
    }
    // Explicit top-level navigation leaves a temporary detail, not the
    // saved definition. Clicking the analysis tab returns to its library.
    resetAnalysisState();
    if (next === "analysis") libraryCategory.value = undefined;
  }
  if (view.value === next) return;
  if (next === "settings") {
    openSettings();
    return;
  }
  navigate(next);
}
function inspect(widget: PinnedWidget, key?: Drill) {
  openAnalysis(widget.id, key);
}
function openAnalysis(id: number, key?: Drill) {
  if (
    analysisMounted.value ||
    pinPickerOpen.value ||
    createOpen.value ||
    managing.value
  )
    return;
  const item = find(id);
  if (!item) return;
  dashboardScroll = window.scrollY;
  analysisOrigin.value = view.value === "home" ? "home" : "analysis";
  analysisTrigger =
    document.activeElement instanceof HTMLElement
      ? document.activeElement
      : undefined;
  detailBeforeEdit.value = undefined;
  copySeed.value = undefined;
  original.value = item;
  drillKey.value = key;
  analysisMode.value = "detail";
  returnWidget = id;
  sheetTransactions.value = undefined;
  analysisRevision.value++;
  analysisMounted.value = true;
  view.value = "analysis";
  focusAnalysisPage();
}
function resetAnalysisState() {
  analysisMounted.value = false;
  returnWidget = undefined;
  analysisTrigger = undefined;
  analysisMode.value = "detail";
  original.value = undefined;
  detailBeforeEdit.value = undefined;
  copySeed.value = undefined;
  drillKey.value = undefined;
  sheetTransactions.value = undefined;
}
function closeAnalysis() {
  const destination = analysisOrigin.value;
  const id = returnWidget;
  const trigger = analysisTrigger;
  const scroll = dashboardScroll;
  resetAnalysisState();
  view.value = destination;
  void nextTick(() => {
    window.scrollTo(0, scroll);
    const target =
      (id === undefined
        ? undefined
        : document.getElementById(
            destination === "home" ? `edit-widget-${id}` : `analysis-row-${id}`,
          )) ??
      (trigger?.isConnected ? trigger : undefined) ??
      document.getElementById(
        destination === "home" ? "dashboard-actions" : "library-title",
      ) ??
      document.getElementById("home-title");
    target?.focus({ preventScroll: true });
  });
}
function saveAnalysis(config: Definition, period: Range) {
  if (analysisMode.value !== "edit" || !original.value) return;
  if (!update(original.value.id, config, period)) return;
  original.value = find(original.value.id);
  detailBeforeEdit.value = undefined;
  analysisMode.value = "detail";
  focusAnalysisPage();
}
let createTrigger: HTMLElement | undefined;
let createScroll = 0;
let createdId: number | undefined;
function openCreate(seed?: DetailViewState) {
  if (editingContext.value || pinPickerOpen.value || createOpen.value) return;
  createScroll = window.scrollY;
  createTrigger =
    document.activeElement instanceof HTMLElement
      ? document.activeElement
      : undefined;
  createdId = undefined;
  copySeed.value = seed;
  createSheetRevision.value++;
  createOpen.value = true;
}
function cancelCreate() {
  createOpen.value = false;
}
function saveCreatedAnalysis(config: Definition, period: Range) {
  if (!createOpen.value) return;
  const seed = copySeed.value;
  createdId = create(config, period);
  createOpen.value = false;
  resetAnalysisState();
  // Keep the closing sheet intact until its exit animation completes.
  copySeed.value = seed;
  libraryCategory.value = "custom";
  view.value = "analysis";
}
function returnCreateFocus(event: Event) {
  event.preventDefault();
  requestAnimationFrame(() => {
    if (createdId !== undefined) {
      window.scrollTo(0, 0);
      document
        .getElementById(`analysis-row-${createdId}`)
        ?.focus({ preventScroll: true });
    } else {
      window.scrollTo(0, createScroll);
      (
        (createTrigger?.isConnected ? createTrigger : undefined) ??
        document.getElementById("analysis-actions") ??
        document.getElementById("create-analysis-button") ??
        document.getElementById("library-title")
      )?.focus({ preventScroll: true });
    }
    createdId = undefined;
    createTrigger = undefined;
    copySeed.value = undefined;
  });
}
function pinAnalysis() {
  if (original.value && !analysisEditing.value) togglePin(original.value.id);
}
function deleteAnalysis() {
  if (
    original.value &&
    !analysisEditing.value &&
    removeAnalysis(original.value.id)
  )
    closeAnalysis();
}
let pickerScroll = 0;
let pickerTrigger: HTMLElement | undefined;
function openPinPicker() {
  if (analysisMounted.value || pinPickerOpen.value || createOpen.value) return;
  pickerScroll = window.scrollY;
  pickerTrigger =
    document.activeElement instanceof HTMLElement
      ? document.activeElement
      : undefined;
  pinSheetRevision.value++;
  pinPickerOpen.value = true;
}
function closePinPicker() {
  pinPickerOpen.value = false;
}
function applyPins(ids: number[]) {
  if (!pinPickerOpen.value) return;
  setPins(ids);
  closePinPicker();
}
function returnPinFocus(event: Event) {
  event.preventDefault();
  requestAnimationFrame(() => {
    window.scrollTo(0, pickerScroll);
    (
      (pickerTrigger?.isConnected ? pickerTrigger : undefined) ??
      document.getElementById("dashboard-actions") ??
      document.getElementById("home-title")
    )?.focus({ preventScroll: true });
    pickerTrigger = undefined;
  });
}
function openTransactions(link: AnalysisLink) {
  if (analysisEditing.value) return;
  analysisScroll = window.scrollY;
  sheetTransactions.value = link;
  view.value = "transactions";
  focusAnalysisPage();
}
function returnToAnalysis() {
  sheetTransactions.value = undefined;
  view.value = "analysis";
  focusAnalysisPage(analysisScroll);
}
function navigate(next: View) {
  view.value = next;
  void nextTick(() =>
    document
      .getElementById(
        next === "home"
          ? "home-title"
          : next === "transactions"
            ? "transactions-title"
            : next === "analysis"
              ? "library-title"
              : "settings-title",
      )
      ?.focus({ preventScroll: true }),
  );
}
</script>

<template>
  <UApp :locale="ja">
    <div
      class="hig-app-shell min-h-dvh bg-[var(--chobo-paper)] text-default"
      :class="{
        'hig-loaded': loaded,
        'hig-sidebar-hidden': loaded && !sidebarOpen,
        'hig-editing': editingContext,
      }"
    >
      <div v-if="loaded" class="hig-navigation-container">
        <div v-if="!editingContext" class="hig-navigation-group">
          <nav
            aria-label="メインナビゲーション"
            id="chobo-main-navigation"
            class="chobo-page-nav hig-navigation"
            :style="{ '--page-index': pageIndex }"
          >
            <div
              class="hig-sidebar-brand hidden lg:flex items-center gap-2 px-2"
            >
              <span
                class="hig-app-icon grid size-11 place-items-center rounded-xl bg-primary text-inverted"
              >
                <UIcon
                  name="i-lucide-book-open"
                  class="size-6"
                  aria-hidden="true"
                />
              </span>
              <div class="min-w-0">
                <p class="text-lg font-semibold text-highlighted">chobo.</p>
                <p class="text-xs text-muted">帳簿を、見やすく。</p>
              </div>
            </div>
            <div class="hidden lg:block mb-2 px-3 text-xs text-muted">
              <p class="font-semibold">表示</p>
            </div>
            <template v-for="tab in views" :key="tab.id">
              <button
                type="button"
                class="chobo-page hig-nav-item"
                :aria-label="tab.label"
                :title="tab.label"
                :aria-current="view === tab.id ? 'page' : undefined"
                @click="selectMainTab(tab.id)"
              >
                <UIcon
                  :name="tab.icon"
                  class="hig-nav-icon shrink-0"
                  aria-hidden="true"
                />
                <span class="hidden lg:inline">{{ tab.label }}</span>
              </button>
            </template>
            <button
              v-if="mobileNav"
              type="button"
              class="chobo-page hig-nav-item"
              aria-label="設定"
              title="設定"
              :aria-current="view === 'settings' ? 'page' : undefined"
              @click="selectMainTab('settings')"
            >
              <UIcon
                name="i-lucide-settings"
                class="hig-nav-icon shrink-0"
                aria-hidden="true"
              />
              <span class="hidden lg:inline">設定</span>
            </button>
          </nav>
          <button
            v-if="!mobileNav"
            type="button"
            class="hig-settings-entry"
            aria-label="設定"
            title="設定"
            :aria-current="view === 'settings' ? 'page' : undefined"
            @click="transitionPage(openSettings)"
          >
            <UIcon
              name="i-lucide-settings"
              class="hig-nav-icon shrink-0"
              aria-hidden="true"
            />
            <span class="hig-settings-entry-label">設定</span>
          </button>
        </div>
        <div v-else class="hig-editing-sidebar hidden lg:block">
          <div class="hig-sidebar-brand flex items-center gap-2 px-2">
            <span
              class="hig-app-icon grid size-11 place-items-center rounded-xl bg-primary text-inverted"
            >
              <UIcon
                name="i-lucide-book-open"
                class="size-6"
                aria-hidden="true"
              />
            </span>
            <div class="min-w-0">
              <p class="text-lg font-semibold text-highlighted">chobo.</p>
              <p class="text-xs text-muted">編集中</p>
            </div>
          </div>
        </div>
        <div id="chobo-dock-action" class="hig-dock-action"></div>
      </div>

      <header class="chobo-app-header hig-topbar lg:sticky lg:top-0 lg:z-30">
        <div
          class="hig-topbar-inner hig-app-toolbar mx-auto flex items-center gap-2 px-3 py-2 sm:px-6"
          :class="loaded ? 'max-w-[100rem]' : 'max-w-7xl'"
        >
          <div
            v-if="loaded && !editingContext"
            class="hidden lg:flex items-center gap-2"
          >
            <UButton
              :icon="
                sidebarOpen
                  ? 'i-lucide-panel-left-close'
                  : 'i-lucide-panel-left-open'
              "
              color="neutral"
              variant="ghost"
              class="hig-toolbar-icon size-10 justify-center p-0"
              :aria-label="
                sidebarOpen ? 'サイドバーを閉じる' : 'サイドバーを開く'
              "
              :title="sidebarOpen ? 'サイドバーを閉じる' : 'サイドバーを開く'"
              :aria-expanded="sidebarOpen"
              aria-controls="chobo-main-navigation"
              @click="sidebarOpen = !sidebarOpen"
            />
          </div>
          <div class="flex shrink-0 items-center gap-2 sm:gap-3" v-if="!loaded">
            <div
              class="hidden size-8 sm:grid place-items-center rounded-lg bg-primary/10 text-primary sm:size-10 sm:rounded-xl"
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
          <div
            v-if="loaded"
            id="chobo-context-toolbar"
            class="hig-toolbar-target min-w-0 flex-1"
          ></div>
          <div v-else class="flex-1"></div>
        </div>
      </header>
      <UModal
        v-model:open="settingsOpen"
        :title="settingsTitle"
        description="設定の確認と変更"
        :transition="false"
        :ui="{
          content:
            'hig-dialog hig-settings-sheet hig-motion-sheet max-sm:translate-x-0 max-sm:translate-y-0',
          overlay: 'bg-black/35 hig-sheet-overlay',
          description: 'sr-only',
          body: 'hig-settings-body min-h-0 overflow-y-auto p-4',
        }"
        :content="{ onCloseAutoFocus: returnSettingsFocus }"
      >
        <template #body>
          <div class="space-y-3">
            <UButton
              id="chobo-settings-back"
              icon="i-lucide-chevron-left"
              color="neutral"
              variant="ghost"
              aria-label="設定に戻る"
              @click="backToSettings"
              >設定</UButton
            >
            <ColorSchemePicker
              v-if="settingsSection === 'palette'"
              :selected="selectedScheme"
              @select="
                selectScheme($event);
                backToSettings();
              "
            />
            <fieldset
              v-else-if="settingsSection === 'theme'"
              class="space-y-1"
              aria-label="表示モード"
            >
              <button
                v-for="theme in themes"
                :key="theme.value"
                type="button"
                class="chobo-segment flex min-h-11 w-full items-center gap-2 rounded-lg px-2 text-left text-sm"
                :aria-pressed="selectedTheme.value === theme.value"
                @click="selectTheme(theme.value)"
              >
                <UIcon
                  :name="theme.icon"
                  class="size-4 shrink-0"
                  aria-hidden="true"
                />
                <span class="flex-1">{{ theme.label }}</span>
                <UIcon
                  v-if="selectedTheme.value === theme.value"
                  name="i-lucide-check"
                  class="size-4 shrink-0 text-primary"
                  aria-hidden="true"
                />
              </button>
            </fieldset>
            <AliasSettings
              v-else-if="settingsSection === 'aliases'"
              :paths="loadedPaths"
            />
            <template v-else-if="settingsSection === 'files' && loaded">
              <div class="space-y-3">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <p class="text-sm font-semibold">
                    {{ active.length > 1 || demo ? fileName : "ファイル管理" }}
                  </p>
                  <div class="flex items-center gap-2 text-xs text-muted">
                    <span
                      >{{ rows.length.toLocaleString("ja-JP") }}件の取引</span
                    >
                  </div>
                </div>
                <p
                  v-if="skipped"
                  role="status"
                  class="rounded-lg bg-muted p-3 text-sm"
                >
                  同じファイル{{ skipped }}件をスキップしました。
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
                  <p>選んだファイルの取引をまとめて集計します。</p>
                  <JoinNotice v-model="confirmed" :notices="notices" />
                  <UButton size="sm" :disabled="!canJoin" @click="combine"
                    >{{ chosen.length }}件を連結</UButton
                  >
                  <p v-if="warning" role="alert" class="text-error">
                    {{
                      warning
                    }} 表示はそのままです。単独表示するか、hledgerで統合してください。
                  </p>
                </div>
                <p class="text-xs leading-5 text-muted">
                  帳簿をすべて閉じると、自作分析とホームの設定も消えます。
                </p>
                <div class="flex flex-wrap gap-2 border-t border-default pt-3">
                  <UButton
                    v-if="!demo"
                    :disabled="loading"
                    icon="i-lucide-plus"
                    @click="pick()"
                    >追加</UButton
                  >
                  <UButton
                    v-if="journals.length <= 1 || demo"
                    :disabled="loading"
                    color="neutral"
                    variant="outline"
                    @click="pick(true)"
                    >ファイルを変更</UButton
                  >
                  <UButton color="neutral" variant="ghost" @click="clear">{{
                    journals.length > 1 ? "すべて閉じる" : "ファイルを閉じる"
                  }}</UButton>
                </div>
              </div>
            </template>
          </div>
        </template>
      </UModal>
      <UModal
        v-model:open="createOpen"
        :title="copySeed ? '自作分析として複製' : '分析を作成'"
        description="自作分析を保存します"
        :dismissible="false"
        :transition="false"
        :close="false"
        :ui="{
          content:
            'hig-widget-sheet hig-motion-sheet hig-app-shell translate-x-0 translate-y-0 lg:-translate-x-1/2 lg:-translate-y-1/2',
          overlay: 'bg-black/40 hig-sheet-overlay',
        }"
        :content="{ onCloseAutoFocus: returnCreateFocus }"
      >
        <template #content>
          <div class="hig-widget-sheet-body" :inert="!createOpen">
            <QueryEditor
              :key="createSheetRevision"
              sheet
              :active="false"
              :read-only="false"
              back-label="編集をキャンセル"
              :copying="!!copySeed"
              :original="copySeed?.definition"
              :restored-detail="copySeed"
              :rows="rows"
              :period="copySeed?.period ?? defaults(rows).all"
              @cancel="cancelCreate"
              @save="saveCreatedAnalysis"
            />
          </div>
        </template>
      </UModal>
      <UModal
        v-model:open="pinPickerOpen"
        title="ピン留めを選ぶ"
        description="ホームに表示する分析を選択します"
        :dismissible="false"
        :transition="false"
        :close="false"
        :ui="{
          content:
            'hig-widget-sheet hig-motion-sheet hig-app-shell translate-x-0 translate-y-0 lg:-translate-x-1/2 lg:-translate-y-1/2',
          overlay: 'bg-black/40 hig-sheet-overlay',
        }"
        :content="{ onCloseAutoFocus: returnPinFocus }"
      >
        <template #content>
          <div class="hig-widget-sheet-body" :inert="!pinPickerOpen">
            <PinPicker
              :key="pinSheetRevision"
              :analyses="analyses"
              :pinned="pinnedIds"
              @cancel="closePinPicker"
              @save="applyPins"
            />
          </div>
        </template>
      </UModal>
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
          loaded ? 'chobo-loaded-content pt-5 sm:pt-8' : 'py-6 sm:py-9',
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
        <div
          v-if="!loaded && view !== 'settings'"
          class="hig-empty-state mx-auto max-w-2xl py-8 sm:py-14"
        >
          <div class="mb-6 text-center">
            <h2
              class="text-2xl font-semibold tracking-tight text-balance sm:text-4xl"
            >
              お金の流れを、ひと目で。
            </h2>
            <p class="mt-3 text-sm leading-7 text-muted">
              hledgerの帳簿をグラフに。気になる数字を、自由に並べてみましょう。
            </p>
          </div>
          <UCard class="hig-welcome-card">
            <div class="space-y-5 text-center">
              <div
                class="mx-auto grid size-20 place-items-center rounded-[22px] bg-primary text-inverted"
              >
                <UIcon name="i-lucide-file-json" class="size-9" />
              </div>
              <div>
                <h3 class="text-lg font-semibold">帳簿を読み込む</h3>
                <p class="mt-1 text-sm text-muted">
                  帳簿は外部へ送信せず、ブラウザ内だけで処理します。再読み込みすると消えます。
                </p>
              </div>
              <UButton
                id="ledger-upload-button"
                size="xl"
                icon="i-lucide-folder-open"
                :loading="loading"
                @click="pick()"
                >JSONを選ぶ（複数可）</UButton
              >
              <p class="text-xs text-muted">
                複数のファイルは自動で連結します。単独表示もできます。
              </p>
              <JournalList
                :journals="journals"
                :active="active"
                :loading="loading"
                v-model="chosen"
                @remove="removeJournal"
              />
              <div class="rounded-xl bg-muted p-4 text-left">
                <p class="mb-2 text-xs font-medium text-muted">
                  hledgerからファイルを書き出す
                </p>
                <code class="block overflow-x-auto text-xs leading-6"
                  >hledger -f main.journal print -O json &gt; ledger.json</code
                >
              </div>
              <div class="space-y-2 border-t border-default pt-4">
                <p class="text-xs text-muted">
                  まずは架空の帳簿で、ちょっとお試し。
                </p>
                <UButton
                  size="lg"
                  variant="outline"
                  color="neutral"
                  type="button"
                  @click="showDemo"
                  >サンプルデータで試す</UButton
                >
              </div>
            </div>
          </UCard>
          <div class="mt-5 flex justify-center">
            <UButton
              icon="i-lucide-settings"
              variant="ghost"
              color="neutral"
              aria-label="設定"
              @click="transitionPage(openSettings)"
              >設定</UButton
            >
          </div>
        </div>
        <div v-else class="space-y-5 sm:space-y-6">
          <section v-if="view === 'settings'" aria-label="設定">
            <ContextToolbar
              v-if="loaded"
              title="設定"
              heading-id="settings-title"
            />
            <template v-else>
              <UButton
                icon="i-lucide-chevron-left"
                variant="ghost"
                color="neutral"
                @click="transitionPage(() => navigate('home'))"
                >戻る</UButton
              >
              <h2 id="settings-title" tabindex="-1" class="hig-page-title">
                設定
              </h2>
            </template>
            <div class="hig-settings-list space-y-5">
              <section v-if="loaded" aria-label="帳簿">
                <h3 class="hig-setting-heading">帳簿</h3>
                <div class="hig-setting-group">
                  <button
                    type="button"
                    class="hig-setting-row"
                    data-settings-section="files"
                    @click="showSettingsSection('files')"
                  >
                    <UIcon
                      name="i-lucide-file-check"
                      class="hig-setting-icon"
                      aria-hidden="true"
                    />
                    <span class="min-w-0 flex-1">ファイル管理</span>
                    <span class="hig-setting-value">{{ fileName }}</span>
                    <UIcon
                      name="i-lucide-chevron-right"
                      class="hig-setting-chevron"
                      aria-hidden="true"
                    />
                  </button>
                </div>
              </section>
              <section aria-label="外観">
                <h3 class="hig-setting-heading">外観</h3>
                <div class="hig-setting-group">
                  <button
                    type="button"
                    class="hig-setting-row"
                    data-settings-section="palette"
                    @click="showSettingsSection('palette')"
                  >
                    <UIcon
                      name="i-lucide-palette"
                      class="hig-setting-icon"
                      aria-hidden="true"
                    />
                    <span class="min-w-0 flex-1">カラースキーム</span>
                    <span class="hig-setting-value">{{
                      selectedScheme.label
                    }}</span>
                    <UIcon
                      name="i-lucide-chevron-right"
                      class="hig-setting-chevron"
                      aria-hidden="true"
                    />
                  </button>
                  <button
                    type="button"
                    class="hig-setting-row"
                    data-settings-section="theme"
                    @click="showSettingsSection('theme')"
                  >
                    <UIcon
                      :name="selectedTheme.icon"
                      class="hig-setting-icon"
                      aria-hidden="true"
                    />
                    <span class="min-w-0 flex-1">表示モード</span>
                    <span class="hig-setting-value">{{
                      selectedTheme.label
                    }}</span>
                    <UIcon
                      name="i-lucide-chevron-right"
                      class="hig-setting-chevron"
                      aria-hidden="true"
                    />
                  </button>
                </div>
              </section>
              <section
                v-if="loaded || aliases.saved || aliases.error"
                aria-label="勘定科目"
              >
                <h3 class="hig-setting-heading">勘定科目</h3>
                <div class="hig-setting-group">
                  <button
                    type="button"
                    class="hig-setting-row"
                    data-settings-section="aliases"
                    @click="showSettingsSection('aliases')"
                  >
                    <UIcon
                      name="i-lucide-list"
                      class="hig-setting-icon"
                      aria-hidden="true"
                    />
                    <span class="min-w-0 flex-1">勘定科目の表示名</span>
                    <span class="hig-setting-value">{{
                      aliases.enabled ? "オン" : "オフ"
                    }}</span>
                    <UIcon
                      name="i-lucide-chevron-right"
                      class="hig-setting-chevron"
                      aria-hidden="true"
                    />
                  </button>
                </div>
              </section>
            </div>
          </section>
          <HomeDashboard
            v-if="view === 'home'"
            v-model:range="range"
            :rows="rows"
            :managing="managing"
            :dirty="dashboardDirty"
            @add-widget="openPinPicker"
            @begin="beginDashboard"
            @finish="finishDashboard"
            @resize="resize"
            @place="place"
            @detail="(widget) => transitionPage(() => inspect(widget))"
            @reset="
              resetCurrent();
              range = defaults(rows).all;
            "
            :widgets="widgets"
            @remove="remove"
            @move="move"
          />
          <AnalysisLibrary
            v-if="view === 'analysis' && !analysisMounted"
            v-model:category="libraryCategory"
            :analyses="analyses"
            :pinned="pinnedIds"
            @open="(id) => transitionPage(() => openAnalysis(id))"
            @pin="togglePin"
            @create="openCreate()"
          />
          <QueryEditor
            v-if="analysisMounted"
            v-show="view === 'analysis'"
            :active="view === 'analysis'"
            :rows="rows"
            :original="original?.definition"
            :key="`${analysisRevision}-${original?.id ?? 0}-${analysisMode}`"
            @edit="editOriginal"
            :read-only="!analysisEditing"
            :built-in="original?.builtin"
            :pinned="analysisPinned"
            :back-label="
              analysisOrigin === 'home' ? 'ホームに戻る' : '分析に戻る'
            "
            :period="analysisPeriod"
            :drill-key="drillKey"
            :restored-detail="editingSeed"
            @pin="pinAnalysis"
            @delete="deleteAnalysis"
            @cancel="cancelAnalysis"
            @save="saveAnalysis"
            @back="transitionPage(closeAnalysis)"
            @transactions="
              (link) => transitionPage(() => openTransactions(link))
            "
          />
          <TransactionList
            v-if="view === 'transactions'"
            :rows="rows"
            :period="range"
            :linked="sheetTransactions"
            :can-return="analysisMounted"
            @back="transitionPage(returnToAnalysis)"
            @clear="sheetTransactions = undefined"
          />
          <footer
            v-if="loaded && view !== 'settings'"
            class="hig-footer border-t border-muted pt-4 text-xs leading-5 text-muted"
          >
            円建ての取引のみ集計します。再読み込みするかサイトを離れると、帳簿・自作分析・ホームの設定は消えます。
          </footer>
        </div>
      </main>
    </div>
  </UApp>
</template>
