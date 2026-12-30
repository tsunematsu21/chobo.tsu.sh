<script setup lang="ts">
import type { AnalysisLink, DetailViewState } from "../utils/analysis-link";
import { editSignature, sameRange } from "../utils/edit-state";
import {
  type Chart,
  chartOptions,
  comparison,
  copyDefinition,
  criteria,
  type Definition,
  type Drill,
  groupReason,
  isFlow,
  paths,
  preset,
  subgroupReason,
  title,
} from "../utils/explore";
import type { Transaction } from "../utils/ledger";
import type { Range } from "../utils/period";
import { evaluateWidget, formatted, seriesLabels } from "../utils/series";

const props = defineProps<{
  original?: Definition;
  rows: Transaction[];
  period: Range;
  drillKey?: Drill;
  readOnly: boolean;
  active: boolean;
  sheet?: boolean;
  backLabel: string;
  builtIn?: boolean;
  copying?: boolean;
  pinned?: boolean;
  restoredDetail?: DetailViewState;
}>();
const emit = defineEmits<{
  save: [config: Definition, period: Range];
  back: [];
  edit: [state: DetailViewState];
  cancel: [];
  transactions: [link: AnalysisLink];
  pin: [];
  delete: [];
}>();
const presets = {
  全取引: preset("all", "none", "number"),
  "収入・支出比較": comparison(),
  差引収支: comparison("difference"),
  食費の内訳: preset("food", "account"),
  貯蓄率: comparison("savings"),
  支出の月別推移: preset("expense"),
  資産残高: preset("assets", "month", "line"),
  純資産: preset("balance", "month", "line"),
  現預金の流れ: preset("cash"),
};
const config = ref(
  copyDefinition(
    props.restoredDetail?.definition ?? props.original ?? presets.全取引,
  ),
);
const period = ref({ ...(props.restoredDetail?.period ?? props.period) });
const initialConfig = editSignature(config.value);
const initialPeriod = { ...period.value };
const dirty = computed(
  () =>
    editSignature(config.value) !== initialConfig ||
    !sameRange(period.value, initialPeriod),
);
const discardOpen = ref(false);
const deleteOpen = ref(false);
const sheetTitle = computed(() =>
  props.readOnly && props.original
    ? title(props.original)
    : props.copying
      ? "自作分析として複製"
      : props.original
        ? "分析を編集"
        : "分析を作成",
);
const presetOpen = ref(false);
const automaticName = computed(() => title({ ...config.value, name: "" }));
// The page heading already identifies a saved analysis; repeat only a genuinely
// different result label (or the preview name in a create/edit flow).
const showResultTitle = computed(
  () => !props.readOnly || title(config.value) !== sheetTitle.value,
);
const detailMenu = computed(() => [
  [
    {
      label: props.builtIn ? "複製して編集" : "編集",
      icon: props.builtIn ? "i-lucide-copy-plus" : "i-lucide-pencil",
      onSelect: edit,
    },
  ],
  ...(!props.builtIn
    ? [
        [
          {
            label: "分析を削除",
            icon: "i-lucide-trash-2",
            color: "error" as const,
            onSelect: () => {
              deleteOpen.value = true;
            },
          },
        ],
      ]
    : []),
]);
const options = computed(() => paths(props.rows));
const result = computed(() =>
  evaluateWidget(props.rows, period.value, config.value, options.value),
);
const hideTotalLabel = computed(() => {
  const total = result.value.totals[0];
  if (result.value.totals.length !== 1 || !total) return false;
  const name = title(config.value);
  return name === total.label || name.startsWith(`${total.label} · `);
});
const key = ref(
  props.restoredDetail ? props.restoredDetail.drill : props.drillKey,
);
const revision = ref(0);
const selected = computed(() => result.value.selection(key.value));
const selectionLabel = computed(() => {
  const point = selected.value;
  return point
    ? [
        point.label,
        point.value == null ? "" : formatted(point.value, point.unit),
      ]
        .filter(Boolean)
        .join(" / ")
    : "";
});
const reason = (chart: Chart) => result.value.reason(chart);
const invalid = computed(() => {
  const labels = seriesLabels(config.value);
  for (const { scope: q, id } of config.value.lines) {
    if (q.min !== undefined && q.max !== undefined && q.min > q.max)
      return `${labels.get(id)}：金額の下限を上限以下にしてください。`;
    if (
      (Array.isArray(q.accounts) && !q.accounts.length) ||
      (isFlow(q.method) && q.accounts === "all")
    )
      return `${labels.get(id)}：${isFlow(q.method) ? "対象口座" : "勘定科目"}を選んでください。`;
  }
  return result.value.errors.join(" ");
});
const detail = computed(() =>
  invalid.value ? [] : result.value.details(key.value),
);
watch(
  () => [
    config.value.group,
    config.value.subgroup,
    ...config.value.lines.map((l) => l.scope.method),
  ],
  () => {
    const c = config.value;
    for (const line of c.lines) {
      const q = criteria(line.scope, c);
      if (groupReason(q, c.group)) c.group = "month";
      if (subgroupReason(q, c.subgroup)) c.subgroup = "none";
    }
    if (c.group === "none") c.chart = "number";
    else if (c.chart === "line" && c.group !== "month") c.chart = "bar";
  },
);
watch(
  () => [
    config.value.lines,
    config.value.formulas,
    config.value.group,
    config.value.subgroup,
    period.value,
  ],
  () => {
    key.value = undefined;
  },
  { deep: true },
);
function requestClose() {
  if (props.readOnly) {
    emit("back");
    return;
  }
  if (dirty.value) discardOpen.value = true;
  else emit("cancel");
}
function saveWidget() {
  if (invalid.value || reason(config.value.chart)) return;
  const saved = copyDefinition(config.value);
  saved.name = saved.name.trim();
  emit("save", saved, period.value);
}
function choosePreset(item: Definition) {
  const name = config.value.name;
  revision.value++;
  config.value = copyDefinition(item);
  if (props.original) config.value.width = props.original.width;
  config.value.name = name;
  presetOpen.value = false;
}
function drill(next?: Drill) {
  key.value = next;
}
function edit() {
  emit("edit", {
    definition: copyDefinition(config.value),
    period: { ...period.value },
    drill: key.value ? { ...key.value } : undefined,
  });
}
function openDetails() {
  if (!props.readOnly) return;
  emit("transactions", {
    definition: copyDefinition(config.value),
    period: { ...period.value },
    drill: key.value ? { ...key.value } : undefined,
    label: title(config.value),
    selectedLabel: selectionLabel.value,
  });
}
</script>
<template>
  <section aria-label="ウィジェットの分析">
    <div v-if="sheet" class="hig-widget-sheet-toolbar">
      <UButton
        icon="i-lucide-x"
        color="neutral"
        variant="ghost"
        class="hig-widget-sheet-button"
        aria-label="編集をキャンセル"
        title="編集をキャンセル"
        @click="requestClose"
      />
      <h2 id="creation-title" tabindex="-1" class="hig-widget-sheet-title">
        {{ sheetTitle }}
      </h2>
      <UButton
        icon="i-lucide-check"
        class="hig-widget-sheet-button hig-widget-sheet-save"
        aria-label="分析を保存"
        title="分析を保存"
        :disabled="!!invalid || !!reason(config.chart)"
        @click="saveWidget"
      />
    </div>
    <ContextToolbar
      v-else
      :title="sheetTitle"
      heading-id="analysis-title"
      :active="active"
      primary-in-toolbar
      :back-label="readOnly ? backLabel : '編集をキャンセル'"
      :cancel="!readOnly"
      @back="requestClose"
    >
      <template #primary>
        <UDropdownMenu
          v-if="readOnly"
          :modal="false"
          :items="detailMenu"
          :content="{ side: 'bottom', align: 'end' }"
        >
          <UButton
            id="analysis-actions"
            icon="i-lucide-ellipsis"
            color="neutral"
            variant="ghost"
            class="hig-toolbar-icon shrink-0 justify-center p-0"
            aria-label="分析の操作"
            title="分析の操作"
          />
        </UDropdownMenu>
        <UButton
          v-else
          icon="i-lucide-check"
          class="hig-toolbar-icon hig-toolbar-primary shrink-0 justify-center p-0"
          aria-label="分析を保存"
          title="分析を保存"
          :disabled="!!invalid || !!reason(config.chart)"
          @click="saveWidget"
        />
      </template>
    </ContextToolbar>
    <UModal
      v-model:open="discardOpen"
      title="変更を破棄しますか？"
      description="保存していない変更は失われます。"
    >
      <template #body>
        <div class="flex flex-wrap justify-end gap-2">
          <UButton
            color="neutral"
            variant="outline"
            @click="discardOpen = false"
            >編集を続ける</UButton
          >
          <UButton
            color="error"
            @click="
              discardOpen = false;
              emit('cancel');
            "
            >変更を破棄</UButton
          >
        </div>
      </template>
    </UModal>
    <UModal
      v-model:open="deleteOpen"
      title="分析を削除しますか？"
      :description="
        pinned
          ? 'ホームのピン留めも同時に解除されます。'
          : 'この自作分析を削除します。'
      "
    >
      <template #body>
        <div class="flex flex-wrap justify-end gap-2">
          <UButton color="neutral" variant="outline" @click="deleteOpen = false"
            >キャンセル</UButton
          >
          <UButton
            color="error"
            @click="
              deleteOpen = false;
              emit('delete');
            "
            >削除</UButton
          >
        </div>
      </template>
    </UModal>
    <div class="space-y-5" :class="{ 'hig-widget-sheet-content': sheet }">
      <div
        v-if="readOnly"
        class="flex flex-wrap items-center justify-between gap-2"
      >
        <span class="text-xs text-muted">{{
          builtIn ? "ビルトイン分析" : "自作分析"
        }}</span>
        <UButton
          :icon="pinned ? 'i-lucide-pin-off' : 'i-lucide-pin'"
          :color="pinned ? 'neutral' : 'primary'"
          variant="outline"
          :aria-pressed="pinned"
          @click="emit('pin')"
          >{{
            pinned ? "ホームから解除" : "ホームにピン留め"
          }}</UButton
        >
      </div>
      <div v-else class="border-b border-default pb-4">
        <label for="widget-name-edit" class="block text-sm font-medium mb-2">
          分析名
        </label>
        <div class="flex flex-wrap items-center gap-2">
          <UInput
            id="widget-name-edit"
            v-model="config.name"
            :placeholder="automaticName"
            maxlength="60"
            class="min-w-0 flex-1"
            :ui="{ base: 'h-10' }"
          />
        </div>
        <p class="mt-2 text-xs text-muted">
          保存した分析はホームへのピン留めとは別に管理できます。
        </p>
      </div>
      <section
        aria-label="分析結果"
        class="chobo-surface hig-analysis-result min-w-0 space-y-4 p-4 sm:p-6"
      >
        <div
          class="flex flex-wrap items-center gap-3 border-b border-muted pb-3"
          :class="showResultTitle ? 'justify-between' : 'justify-end'"
        >
          <h3
            v-if="showResultTitle"
            class="chobo-section-title min-w-0 break-words"
          >
            {{ title(config) }}
          </h3>
          <SegmentedControl
            v-model="config.chart"
            label="表示形式"
            :options="
              Object.entries(chartOptions).map(([kind, label]) => ({
                value: kind as Chart,
                label,
                disabled: !!reason(kind as Chart),
                reason: reason(kind as Chart) || undefined,
              }))
            "
          />
        </div>
        <div
          v-if="config.chart === 'bar'"
          class="flex flex-wrap items-center gap-2"
        >
          <USelect
            v-model="config.orientation"
            aria-label="棒の向き"
            class="min-h-10"
            :items="[
              { label: '自動', value: 'auto' },
              { label: '縦棒', value: 'vertical' },
              { label: '横棒', value: 'horizontal' },
            ]"
          />
          <SegmentedControl
            v-if="
              result.series.length > 1 && !result.mixed && result.unit !== '%'
            "
            v-model="config.stacked"
            label="棒の並べ方"
            :options="[
              { value: false, label: '横並び' },
              { value: true, label: '積み上げ' },
            ]"
          />
        </div>
        <div
          v-if="selected"
          class="flex flex-wrap items-center gap-2 rounded-lg bg-elevated px-3 py-2 text-sm"
        >
          <span class="font-medium break-all">{{ selectionLabel }}</span>
          <UButton
            size="sm"
            class="ml-auto"
            variant="ghost"
            icon="i-lucide-x"
            @click="drill()"
            >選択を解除</UButton
          >
        </div>
        <p v-if="invalid" class="text-sm text-warning">{{ invalid }}</p>
        <QueryResult
          :selected="key"
          v-else
          :result="result"
          :config="config"
          show-notes
          :hide-total-label="hideTotalLabel"
          @drill="drill"
        />
        <details
          v-if="
            !readOnly &&
            (reason('line') ||
              reason('pie') ||
              reason('bar') ||
              reason('table'))
          "
          class="text-xs text-muted"
        >
          <summary class="cursor-pointer">選べない表示形式</summary>
          <p class="mt-2">
            {{
              [
                ...new Set(
                  Object.keys(chartOptions)
                    .map((kind) => reason(kind as Chart))
                    .filter(Boolean),
                ),
              ].join(" ")
            }}
          </p>
        </details>
        <div
          class="flex flex-wrap items-center justify-between gap-2 border-t border-default pt-3"
        >
          <p class="text-sm text-muted" aria-live="polite">
            {{ detail.length.toLocaleString("ja-JP") }}件の取引
          </p>
          <UButton
            v-if="readOnly"
            icon="i-lucide-list"
            class="min-h-11 sm:min-h-10"
            variant="outline"
            color="neutral"
            :disabled="!!invalid"
            @click="openDetails"
            >取引一覧を表示</UButton
          >
        </div>
      </section>
      <div
        class="chobo-surface chobo-analysis-settings min-w-0 space-y-5 p-4 sm:p-6"
      >
        <section aria-label="分析条件" class="space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h3 class="chobo-section-title">分析条件</h3>
            <p v-if="readOnly" class="text-xs text-muted">
              ここでの変更は保存されません。
            </p>
            <AdaptivePopover
              title="プリセット"
              v-else
              v-model:open="presetOpen"
              :content="{ align: 'end', sideOffset: 8 }"
            >
              <UButton
                color="neutral"
                variant="outline"
                icon="i-lucide-layout-template"
                trailing-icon="i-lucide-chevron-down"
                class="min-h-11 sm:min-h-9"
                >プリセットから選ぶ</UButton
              >
              <template #content>
                <div
                  class="w-[min(17rem,calc(100vw-2rem))] max-h-[min(65dvh,var(--reka-popover-content-available-height))] overflow-y-auto space-y-1 p-2"
                >
                  <UButton
                    v-for="(item, label) in presets"
                    :key="label"
                    color="neutral"
                    variant="ghost"
                    class="w-full min-h-11 justify-start text-left"
                    @click="choosePreset(item)"
                    >{{
                      label
                    }}</UButton
                  >
                </div>
              </template>
            </AdaptivePopover>
          </div>
          <p v-if="!readOnly" class="text-xs text-muted">
            全期間で保存するとホームの表示期間に連動し、指定期間で保存するとその期間に固定されます。
          </p>
          <AnalysisGrouping
            v-model="config"
            v-model:period="period"
            :rows="rows"
          />
        </section>
        <section aria-label="集計項目" class="border-t border-default pt-5">
          <SeriesBuilder
            :key="revision"
            v-model="config"
            :rows="rows"
            :options="options"
          />
        </section>
      </div>
    </div>
  </section>
</template>
