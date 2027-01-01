<script setup lang="ts">
import { ja } from "@nuxt/ui/locale";
import { useColorScheme } from "./composables/useColorScheme";
import { useJournalFiles } from "./composables/useJournalFiles";
import { accountPaths, indexCategories } from "./utils/account-label";
import { aliases, restoreAliases } from "./utils/aliases";
import {
  basicReports,
  type ReportEvidence,
  type ReportKind,
  type ReportSelection,
} from "./utils/basic-report";
import { demoLedger } from "./utils/demo";
import type { Transaction } from "./utils/ledger";
import { defaults, type Range } from "./utils/period";
import { createViewHistory } from "./utils/view-history";
import type { ReportViewState, TransactionViewState } from "./utils/view-state";

type View = "home" | "analysis" | "transactions" | "settings";
const colorMode = useColorMode();
const { selected: selectedScheme, selectScheme } = useColorScheme();
type SettingsSection =
  "main" | "files" | "palette" | "theme" | "aliases" | "components";
const showComponentShowcase = import.meta.dev;
const componentShowcase = showComponentShowcase
  ? defineAsyncComponent(() => import("./components/DesignShowcase.vue"))
  : undefined;
const settingsOpen = ref(false);
const settingsSection = ref<SettingsSection>("main");
const settingsTitle = computed(
  () =>
    ({
      main: "設定",
      files: "帳簿",
      palette: "外観",
      theme: "表示モード",
      aliases: "勘定科目の表示名",
      components: "コンポーネント見本",
    })[settingsSection.value],
);
let settingsTrigger: HTMLElement | undefined;
function showSettingsSection(section: Exclude<SettingsSection, "main">) {
  if (section === "components" && !showComponentShowcase) return;
  settingsTrigger =
    document.querySelector<HTMLElement>(
      `[data-settings-section="${section}"]`,
    ) ?? undefined;
  if (section !== "files") {
    viewHistory.save();
    settingsSection.value = section;
    pushView();
    focusPage("settings-title");
    return;
  }
  settingsSection.value = section;
  if (section === "files") {
    if (!loaded.value) {
      navigate("home");
      pick();
      return;
    }
    settingsOpen.value = true;
    fileMenuOpen.value = true;
  }
}
function backToSettings() {
  if (!settingsOpen.value && viewHistory.back()) return;
  settingsSection.value = "main";
  settingsOpen.value = false;
  fileMenuOpen.value = false;
}
function returnSettingsFocus(event: Event) {
  if (settingsOpen.value || incoming.value) return;
  event.preventDefault();
  requestAnimationFrame(() => {
    if (settingsOpen.value || incoming.value) return;
    if (settingsTrigger?.isConnected && settingsTrigger.getClientRects().length)
      settingsTrigger.focus({ preventScroll: true });
    settingsTrigger = undefined;
  });
}
const sidebarOpen = ref(true);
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
  if (!open && !restoringView) {
    settingsSection.value = "main";
    fileMenuOpen.value = false;
  }
});
const view = ref<View>("home");
const range = ref<Range>(defaults([]).all);
const reportSelection = shallowRef<ReportSelection>();
const reportRevision = ref(0);
const reportOrigin = ref<"home" | "analysis">("analysis");
const reportLink = shallowRef<{
  period: Range;
  label: string;
  filters: string;
  entries: ReportEvidence[];
}>();
type StateHandle<T> = { captureState(): T; restoreState(state: T): void };
const homeView = ref<StateHandle<"balance" | "change">>();
const reportView = ref<StateHandle<ReportViewState>>();
const transactionsView = ref<StateHandle<TransactionViewState>>();
const settingsView = ref<StateHandle<string>>();
let restoringView = false;
type ViewSnapshot = {
  view: View;
  settingsSection: SettingsSection;
  range: Range;
  selection?: ReportSelection;
  reportState?: ReportViewState;
  reportOrigin: "home" | "analysis";
  reportLink?: typeof reportLink.value;
  transactionsState?: TransactionViewState;
  homeState?: "balance" | "change";
  settingsQuery?: string;
  scroll: number;
};
function captureView(): ViewSnapshot {
  const selection = reportSelection.value;
  return {
    view: view.value,
    settingsSection:
      settingsSection.value === "files" ? "main" : settingsSection.value,
    range: { ...range.value },
    selection: selection && {
      ...selection,
      period: selection.period && { ...selection.period },
      filters: selection.filters?.map((filter) => ({ ...filter })),
    },
    reportState: selection ? reportView.value?.captureState() : undefined,
    reportOrigin: reportOrigin.value,
    reportLink: reportLink.value,
    transactionsState:
      view.value === "transactions"
        ? transactionsView.value?.captureState()
        : undefined,
    homeState: homeView.value?.captureState(),
    settingsQuery:
      view.value === "settings"
        ? settingsView.value?.captureState()
        : undefined,
    scroll: window.scrollY,
  };
}
function restoreView(snapshot: ViewSnapshot | undefined) {
  restoringView = true;
  settingsOpen.value = false;
  fileMenuOpen.value = false;
  if (
    !snapshot ||
    (!loaded.value && snapshot.view !== "settings" && snapshot.view !== "home")
  ) {
    resetReport();
    settingsSection.value = "main";
    view.value = "home";
    focusPage(loaded.value ? "home-title" : "ledger-upload-button");
    void nextTick(() => {
      restoringView = false;
    });
    return;
  }
  range.value = { ...snapshot.range };
  reportSelection.value = snapshot.selection;
  reportOrigin.value = snapshot.reportOrigin;
  reportLink.value = snapshot.reportLink;
  reportRevision.value++;
  settingsSection.value =
    snapshot.settingsSection === "components" && !showComponentShowcase
      ? "main"
      : snapshot.settingsSection;
  view.value = snapshot.view;
  void nextTick(() => {
    if (snapshot.reportState)
      reportView.value?.restoreState(snapshot.reportState);
    if (snapshot.transactionsState)
      transactionsView.value?.restoreState(snapshot.transactionsState);
    if (snapshot.homeState) homeView.value?.restoreState(snapshot.homeState);
    if (snapshot.settingsQuery !== undefined)
      settingsView.value?.restoreState(snapshot.settingsQuery);
    restoringView = false;
    focusPage(
      snapshot.view === "home"
        ? loaded.value
          ? "home-title"
          : "start-appearance"
        : snapshot.view === "analysis"
          ? snapshot.selection
            ? "analysis-title"
            : "library-title"
          : snapshot.view === "transactions"
            ? "transactions-title"
            : "settings-title",
      snapshot.scroll,
    );
  });
}
const viewHistory = createViewHistory(captureView, restoreView);
onMounted(() => viewHistory.start());
onBeforeUnmount(() => viewHistory.stop());
function pushView() {
  viewHistory.push();
  void nextTick(() => viewHistory.save());
}
let reportScroll = 0;
let homeScroll = 0;
let reportTrigger: HTMLElement | undefined;
function resetReport() {
  reportSelection.value = undefined;
  reportLink.value = undefined;
}
function focusPage(id: string, scroll = 0) {
  void nextTick(() => {
    window.scrollTo(0, scroll);
    document.getElementById(id)?.focus({ preventScroll: true });
  });
}
function openReport(selection: ReportSelection) {
  viewHistory.save();
  homeScroll = window.scrollY;
  reportOrigin.value = view.value === "home" ? "home" : "analysis";
  reportTrigger =
    document.activeElement instanceof HTMLElement
      ? document.activeElement
      : undefined;
  reportSelection.value = selection;
  reportLink.value = undefined;
  reportRevision.value++;
  view.value = "analysis";
  pushView();
  focusPage("analysis-title");
}
function openNavReport(kind: ReportKind) {
  if (view.value === "analysis" && reportSelection.value?.kind === kind) return;
  openReport({ kind, metric: "net" });
}
function closeReport() {
  if (viewHistory.back()) return;
  const destination = reportOrigin.value;
  resetReport();
  view.value = destination;
  void nextTick(() => {
    window.scrollTo(0, homeScroll);
    if (reportTrigger?.isConnected)
      reportTrigger.focus({ preventScroll: true });
    else
      document
        .getElementById(destination === "home" ? "home-title" : "library-title")
        ?.focus({ preventScroll: true });
  });
}
function reportTransactions(
  period: Range,
  label: string,
  filters: string,
  entries: ReportEvidence[],
) {
  viewHistory.save();
  reportScroll = window.scrollY;
  reportLink.value = { period, label, filters, entries };
  view.value = "transactions";
  pushView();
  focusPage("transactions-title");
}
function returnToReport() {
  if (viewHistory.back()) return;
  reportLink.value = undefined;
  view.value = "analysis";
  focusPage("analysis-title", reportScroll);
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
  resetReport();
  loaded.value = true;
  demo.value = isDemo;
  fileName.value = name;
  range.value = defaults(data).all;
  view.value = "home";
  viewHistory.reset();
}
const closeLedgerDialog = ref<{ showModal(): void }>();
function clear() {
  resetJournals();
  clearDisplay();
}
function clearDisplay() {
  fileMenuOpen.value = false;
  rows.value = [];
  resetReport();
  range.value = defaults([]).all;
  loaded.value = false;
  view.value = "home";
  fileName.value = "";
  demo.value = false;
  viewHistory.reset();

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
  if (view.value === "settings") return;
  viewHistory.save();
  settingsSection.value = loaded.value ? "main" : "palette";
  resetReport();
  navigate("settings");
}
function selectMainTab(next: View) {
  if (next === "settings") {
    openSettings();
    return;
  }
  if (view.value === next && !reportSelection.value) return;
  viewHistory.save();
  resetReport();
  navigate(next);
}
function returnToStart() {
  if (viewHistory.back()) return;
  settingsSection.value = "main";
  view.value = "home";
  focusPage("start-appearance");
}
function navigate(next: View) {
  view.value = next;
  pushView();
  focusPage(
    next === "home"
      ? "home-title"
      : next === "transactions"
        ? "transactions-title"
        : next === "analysis"
          ? "library-title"
          : "settings-title",
  );
}
</script>

<template>
  <UApp :locale="ja">
    <div
      class="ds-app-shell"
      :data-loaded="loaded"
      :data-sidebar="sidebarOpen ? 'expanded' : 'collapsed'"
    >
      <DesignNavigation
        v-if="loaded"
        v-model:expanded="sidebarOpen"
        :page="view"
        :report="reportSelection?.kind"
        :detail="
          !!reportSelection && (view === 'analysis' || view === 'transactions')
        "
        @navigate="selectMainTab"
        @report="openNavReport"
      />
      <header v-if="loaded" class="ds-toolbar">
        <div
          id="chobo-context-toolbar"
          class="hig-toolbar-target min-w-0 flex-1"
        ></div>
      </header>
      <DesignModal
        v-model:open="settingsOpen"
        :title="settingsTitle"
        description="設定の確認と変更"
        :transition="false"
        :content="{ onCloseAutoFocus: returnSettingsFocus }"
      >
        <template #body>
          <div class="ds-stack">
            <DesignButton
              id="chobo-settings-back"
              icon="i-lucide-chevron-left"
              aria-label="設定に戻る"
              @click="backToSettings"
              >設定</DesignButton
            >
            <DesignConfirmDialog
              ref="closeLedgerDialog"
              title="帳簿を閉じますか？"
              description="読み込んだ帳簿と表示中の分析条件を消去します。元の帳簿ファイルは変更しません。"
              confirm-label="帳簿を閉じる"
              @confirm="clear"
            />
            <template v-if="settingsSection === 'files' && loaded">
              <div class="ds-stack">
                <div class="ds-actions justify-between">
                  <p class="ds-text-sm font-semibold">
                    {{ active.length > 1 || demo ? fileName : "ファイル管理" }}
                  </p>
                  <div class="ds-actions ds-text-xs ds-muted">
                    <span
                      >{{ rows.length.toLocaleString("ja-JP") }}件の取引</span
                    >
                  </div>
                </div>
                <p v-if="skipped" role="status" class="ds-notice ds-text-sm">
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
                  class="ds-stack-dense ds-notice ds-text-xs"
                >
                  <p>選んだファイルの取引をまとめて集計します。</p>
                  <JoinNotice v-model="confirmed" :notices="notices" />
                  <DesignButton
                    appearance="primary"
                    :disabled="!canJoin"
                    @click="combine"
                    >{{ chosen.length }}件を連結</DesignButton
                  >
                  <p v-if="warning" role="alert" class="ds-danger">
                    {{
                      warning
                    }} 表示はそのままです。単独表示するか、hledgerで統合してください。
                  </p>
                </div>
                <p class="ds-note">
                  帳簿をすべて閉じると、読み込んだデータが消えます。
                </p>
                <div class="ds-actions ds-divider-top">
                  <DesignButton
                    v-if="!demo"
                    :disabled="loading"
                    icon="i-lucide-plus"
                    @click="pick()"
                    >追加</DesignButton
                  >
                  <DesignButton
                    v-if="journals.length <= 1 || demo"
                    :disabled="loading"
                    @click="pick(true)"
                    >ファイルを変更</DesignButton
                  >
                  <DesignButton @click="closeLedgerDialog?.showModal()">{{
                    journals.length > 1 ? "すべて閉じる" : "ファイルを閉じる"
                  }}</DesignButton>
                </div>
              </div>
            </template>
          </div>
        </template>
      </DesignModal>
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
        class="ds-main"
        :class="{
          'ds-start-main': !loaded && view !== 'settings',
          'ds-start-settings': !loaded && view === 'settings',
        }"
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
        <JournalStart
          v-if="!loaded && view !== 'settings'"
          :loading="loading"
          @pick="pick()"
          @files="(files) => loadFiles(files, false)"
          @sample="showDemo"
          @appearance="openSettings"
        >
          <JournalList
            :journals="journals"
            :active="active"
            :loading="loading"
            v-model="chosen"
            @remove="removeJournal"
          />
        </JournalStart>
        <div v-else class="ds-stack-section">
          <section
            v-if="view === 'settings'"
            aria-label="設定"
            class="ds-analysis"
          >
            <ContextToolbar
              v-if="loaded"
              :title="settingsTitle"
              heading-id="settings-title"
              :back-label="
                settingsSection !== 'main' ? '設定に戻る' : undefined
              "
              @back="backToSettings"
            />
            <template v-else
              ><DesignButton
                appearance="round"
                icon="i-lucide-chevron-left"
                aria-label="戻る"
                @click="returnToStart"
              />
              <h2 id="settings-title" class="ds-page-title" tabindex="-1">
                {{ settingsTitle }}
              </h2></template
            >
            <DesignSettingsHome
              ref="settingsView"
              v-if="settingsSection === 'main' || settingsSection === 'files'"
              :file-label="loaded ? fileName : '未読み込み'"
              :appearance-label="
                selectedTheme.label + ' · ' + selectedScheme.label
              "
              :aliases-label="aliases.enabled ? 'オン' : 'オフ'"
              :show-component-showcase="showComponentShowcase"
              @select="showSettingsSection"
            />
            <DesignAppearance
              v-else-if="
                settingsSection === 'palette' || settingsSection === 'theme'
              "
              :mode="colorMode.preference"
              :selected="selectedScheme"
              @update:mode="
                (value) =>
                  selectTheme(value as (typeof themes)[number]['value'])
              "
              @select="selectScheme"
            />
            <AliasSettings
              v-else-if="settingsSection === 'aliases'"
              :paths="loadedPaths"
            />
            <component
              :is="componentShowcase"
              v-else-if="
                showComponentShowcase && settingsSection === 'components'
              "
            />
          </section>
          <FinancialOverview
            ref="homeView"
            v-show="view === 'home'"
            :active="view === 'home'"
            :data-label="
              demo
                ? '架空データ'
                : '実データ · ' + rows.length.toLocaleString('ja-JP') + '件'
            "
            v-model:range="range"
            :rows="rows"
            @inspect="openReport"
          />
          <section
            v-if="view === 'analysis' && !reportSelection"
            aria-label="基本分析"
          >
            <ContextToolbar title="分析" heading-id="library-title" />
            <div class="ds-group">
              <DesignRow
                v-for="report in basicReports"
                :key="report.kind"
                @click="openNavReport(report.kind)"
              >
                <UIcon
                  :name="report.icon"
                  class="ds-icon"
                  aria-hidden="true"
                /><span class="ds-rank-label">{{ report.label }}</span><UIcon
                  name="i-lucide-chevron-right"
                  class="ds-icon"
                  aria-hidden="true"
                />
              </DesignRow>
            </div>
          </section>
          <BasicAnalysis
            ref="reportView"
            v-if="reportSelection"
            v-show="view === 'analysis'"
            :key="reportRevision"
            :active="view === 'analysis'"
            :rows="rows"
            :selection="reportSelection"
            :range="range"
            :back-label="
              reportOrigin === 'home' ? 'ホームに戻る' : '分析に戻る'
            "
            @back="closeReport"
            @transactions="reportTransactions"
          />
          <DesignTransactions
            ref="transactionsView"
            v-if="view === 'transactions'"
            :rows="rows"
            :period="range"
            :report-link="reportLink"
            :can-return="!!reportSelection"
            @back="returnToReport"
            @clear="reportLink = undefined"
          />
          <footer v-if="loaded && view !== 'settings'" class="ds-footer">
            円建ての取引のみ集計します。再読み込みするかサイトを離れると、帳簿は消えます。
          </footer>
        </div>
      </main>
    </div>
  </UApp>
</template>
