<script setup lang="ts">
import type { AnalysisLink } from "../utils/analysis-link";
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
import { type Range, rangeLabel } from "../utils/period";
import {
  describe,
  evaluateWidget,
  formatted,
  seriesLabels,
} from "../utils/series";

const props = defineProps<{
  original?: Definition;
  rows: Transaction[];
  boards: { id: string; name: string }[];
  board: string;
  period: Range;
  drillKey?: Drill;
  readOnly: boolean;
}>();
const emit = defineEmits<{
  save: [config: Definition, period: Range, destination: string];
  back: [];
  edit: [];
  transactions: [link: AnalysisLink];
}>();
const presets = {
  全取引: preset("all", "none", "number"),
  "収入・支出比較": comparison(),
  差引収支: comparison("difference"),
  食費内訳: preset("food", "account"),
  貯蓄率: comparison("savings"),
  月別支出: preset("expense"),
  資産残高: preset("assets", "month", "line"),
  純資産: preset("balance", "month", "line"),
  現預金の流れ: preset("cash"),
};
const config = ref(copyDefinition(props.original ?? presets.全取引));
const period = ref({ ...props.period });
const destination = ref(props.board);
const addOpen = ref(false);
const draftName = ref("");
const draftBoard = ref(props.board);
const presetOpen = ref(false);
const automaticName = computed(() => title({ ...config.value, name: "" }));
const periodChanged = computed(
  () =>
    period.value.start !== props.period.start ||
    period.value.end !== props.period.end,
);
const options = computed(() => paths(props.rows));
const result = computed(() =>
  evaluateWidget(props.rows, period.value, config.value, options.value),
);
const key = ref(props.drillKey);
const showFilters = ref(!props.readOnly);
const boardName = computed(
  () => props.boards.find((b) => b.id === props.board)?.name,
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
      return `${labels.get(id)} の下限は上限以下にしてください。`;
    if (
      (Array.isArray(q.accounts) && !q.accounts.length) ||
      (isFlow(q.method) && q.accounts === "all")
    )
      return `${labels.get(id)} の対象口座・勘定科目を選んでください。`;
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
function openAdd() {
  draftName.value = config.value.name;
  draftBoard.value = props.boards.some((b) => b.id === destination.value)
    ? destination.value
    : (props.boards[0]?.id ?? "");
  addOpen.value = true;
}
function addWidget() {
  if (
    !props.boards.some((b) => b.id === draftBoard.value) ||
    invalid.value ||
    reason(config.value.chart)
  )
    return;
  const saved = copyDefinition(config.value);
  saved.name = draftName.value.trim();
  addOpen.value = false;
  emit("save", saved, period.value, draftBoard.value);
}
function choosePreset(item: Definition) {
  const name = config.value.name;
  revision.value++;
  config.value = copyDefinition(item);
  if (props.original) {
    config.value.width = props.original.width;
    config.value.name = name;
  }
  presetOpen.value = false;
}
function drill(next?: Drill) {
  key.value = next;
}
function openDetails() {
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
  <section class="space-y-5" aria-label="分析">
    <div
      v-if="original"
      class="flex flex-wrap items-center gap-2 text-sm text-muted"
    >
      <button
        type="button"
        class="text-primary hover:underline"
        @click="emit('back')"
      >
        ダッシュボード
      </button>
      / {{ boardName }} / {{ title(original) }} /
      {{ readOnly ? "詳細" : "編集" }}
    </div>
    <div class="flex flex-wrap gap-3 items-center justify-between">
      <h2
        id="analysis-title"
        tabindex="-1"
        class="font-semibold text-xl sm:text-2xl tracking-tight scroll-mt-24 break-words"
      >
        {{
          original
            ? readOnly
              ? "ウィジェットの詳細"
              : "ウィジェットを編集中"
            : "分析"
        }}
      </h2>
      <div v-if="readOnly" class="flex gap-2">
        <UButton icon="i-lucide-pencil" @click="emit('edit')">編集</UButton>
        <UButton color="neutral" variant="outline" @click="emit('back')"
          >ウィジェットに戻る</UButton
        >
      </div>
      <div v-else-if="!original" class="flex items-center gap-2">
        <UModal
          v-model:open="addOpen"
          title="ダッシュボードに追加"
          description="今の分析条件と表示形式でウィジェットを作成します。"
        >
          <UButton
            icon="i-lucide-plus"
            class="min-h-10"
            :disabled="!boards.length || !!invalid || !!reason(config.chart)"
            @click="openAdd"
            >ダッシュボードに追加</UButton
          >
          <template #body>
            <form class="space-y-4" @submit.prevent="addWidget">
              <UFormField
                label="ウィジェット名"
                class="grid gap-1 text-sm font-medium"
              >
                <UInput
                  v-model="draftName"
                  aria-label="ウィジェット名"
                  :placeholder="automaticName"
                  maxlength="60"
                  class="w-full"
                  :ui="{ base: 'h-10' }"
                />
                <span class="text-xs font-normal text-muted"
                  >空欄の場合は分析条件から自動で命名します。</span
                >
              </UFormField>
              <UFormField
                label="追加先のダッシュボード"
                class="grid gap-1 text-sm font-medium"
              >
                <USelect
                  v-model="draftBoard"
                  :items="boards.map((b) => ({ label: b.name, value: b.id }))"
                  aria-label="追加先のダッシュボード"
                  class="w-full min-h-10"
                />
              </UFormField>
              <p v-if="periodChanged" class="text-sm text-warning">
                追加時にすべてのタブの表示期間も変更します。
              </p>
              <div class="flex justify-end gap-2 pt-2">
                <UButton
                  type="button"
                  color="neutral"
                  variant="outline"
                  class="min-h-10"
                  @click="addOpen = false"
                  >キャンセル</UButton
                >
                <UButton
                  type="submit"
                  class="min-h-10"
                  :disabled="!draftBoard || !!invalid || !!reason(config.chart)"
                  >追加</UButton
                >
              </div>
            </form>
          </template>
        </UModal>
        <p v-if="!boards.length" class="text-xs text-muted">
          ダッシュボードでタブを作成してください。
        </p>
      </div>
    </div>
    <div v-if="original && !readOnly" class="border-y border-default py-4">
      <label for="widget-name-edit" class="block text-sm font-medium mb-2">
        ウィジェット名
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
        <UButton
          class="h-10 shrink-0"
          :disabled="!destination || !!invalid || !!reason(config.chart)"
          @click="emit('save', config, period, destination)"
          >保存</UButton
        >
        <UButton
          class="h-10 shrink-0"
          variant="ghost"
          color="neutral"
          @click="emit('back')"
          >キャンセル</UButton
        >
      </div>
      <p v-if="periodChanged" class="mt-2 text-xs text-muted">
        保存時にすべてのタブの表示期間も変更します。
      </p>
    </div>
    <div class="flex flex-wrap gap-3 items-center">
      <UButton
        variant="soft"
        icon="i-lucide-sliders-horizontal"
        :aria-expanded="showFilters"
        @click="showFilters = !showFilters"
        >{{
          showFilters ? "条件を閉じる" : "条件を開く"
        }}</UButton
      >
    </div>
    <p v-if="!showFilters" class="break-words text-sm text-muted">
      <span class="font-medium text-default">現在の条件：</span>
      {{ describe(config, period, options) }}
    </p>
    <p v-if="readOnly && showFilters" class="text-xs text-muted">
      ここでの変更は詳細表示にのみ適用されます。
    </p>
    <div class="min-w-0 rounded-xl border border-default bg-default">
      <div class="grid items-start">
        <div class="min-w-0">
          <section aria-label="分析結果" class="space-y-4 p-4 sm:p-5">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <h3
                class="text-base font-medium min-w-0 leading-6 break-words text-highlighted"
              >
                {{ title(config) }}
              </h3>
              <fieldset
                class="flex min-w-0 flex-wrap gap-1"
                aria-label="表示形式"
              >
                <UButton
                  v-for="(label, kind) in chartOptions"
                  :key="kind"
                  :variant="config.chart === kind ? 'solid' : 'ghost'"
                  :color="config.chart === kind ? 'primary' : 'neutral'"
                  :aria-pressed="config.chart === kind"
                  :disabled="!!reason(kind)"
                  :title="reason(kind) || label"
                  class="min-h-10 disabled:opacity-40"
                  @click="config.chart = kind"
                  >{{
                    label
                  }}</UButton
                >
              </fieldset>
            </div>
            <div v-if="config.chart === 'bar'" class="flex flex-wrap gap-2">
              <USelect
                v-model="config.orientation"
                aria-label="棒の向き"
                :items="[
                  { label: '自動', value: 'auto' },
                  { label: '縦棒', value: 'vertical' },
                  { label: '横棒', value: 'horizontal' },
                ]"
              />
              <template
                v-if="
                  result.series.length > 1 &&
                  !result.mixed &&
                  result.unit !== '%'
                "
              >
                <UButton
                  v-for="mode in [false, true]"
                  :key="String(mode)"
                  :aria-pressed="config.stacked === mode"
                  :variant="config.stacked === mode ? 'soft' : 'ghost'"
                  @click="config.stacked = mode"
                  >{{
                    mode ? "積み上げ" : "横並び"
                  }}</UButton
                >
              </template>
            </div>
            <p class="text-xs text-muted">
              {{ rangeLabel(period) }} ·
              {{ result.mixed ? "単位別に表示" : result.unit }} ·
              数値やグラフを選ぶと取引一覧を絞り込み
            </p>
            <div
              v-if="selected"
              class="flex flex-wrap items-center gap-2 rounded-lg bg-elevated px-3 py-2 text-sm"
            >
              <span class="font-medium break-all"
                >選択中　{{ selectionLabel }}</span
              >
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
              <summary class="cursor-pointer">選べない表示形式について</summary>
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
                対象の取引 {{ detail.length.toLocaleString("ja-JP") }}件
              </p>
              <UButton
                icon="i-lucide-list"
                variant="outline"
                color="neutral"
                :disabled="!!invalid"
                @click="openDetails"
                >取引一覧を表示</UButton
              >
            </div>
          </section>

          <div
            v-show="showFilters"
            class="min-w-0 space-y-4 border-t border-default p-4 sm:p-5"
          >
            <div class="flex items-center justify-between gap-2">
              <h3 class="font-semibold">分析条件</h3>
            </div>
            <div v-if="!readOnly" class="border-b border-default pb-3">
              <button
                type="button"
                class="flex w-full min-h-10 items-center justify-between gap-2 text-left text-sm font-medium"
                :aria-expanded="presetOpen"
                aria-controls="analysis-presets"
                @click="presetOpen = !presetOpen"
              >
                <span>プリセットから選ぶ</span>
                <UIcon
                  :name="
                    presetOpen ? 'i-lucide-chevron-up' : 'i-lucide-chevron-down'
                  "
                />
              </button>
              <div
                v-show="presetOpen"
                id="analysis-presets"
                class="flex flex-wrap items-center gap-2 pt-1"
              >
                <UButton
                  v-for="(item, label) in presets"
                  :key="label"
                  color="neutral"
                  variant="outline"
                  class="min-h-10"
                  @click="choosePreset(item)"
                  >{{
                    label
                  }}</UButton
                >
              </div>
            </div>
            <SeriesBuilder
              :key="revision"
              v-model="config"
              v-model:period="period"
              :rows="rows"
              :options="options"
            />
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
