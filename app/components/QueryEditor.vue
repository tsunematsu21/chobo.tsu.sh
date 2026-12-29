<script setup lang="ts">
import { accountLabel } from "../utils/account-label";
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
import { formatYen, type Transaction } from "../utils/ledger";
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
const page = ref(1);
const revision = ref(0);
const expanded = ref<number[]>([]);
const detailList = ref<HTMLElement>();
function resetDetailScroll() {
  nextTick(() => detailList.value?.scrollTo({ top: 0 }));
}
watch(page, resetDetailScroll);

const size = 30;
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
const allTransactionList = computed(
  () =>
    config.value.lines.length === 1 &&
    config.value.lines[0]?.scope.accounts === "all" &&
    config.value.lines[0]?.scope.method === "count" &&
    config.value.formulas.length === 0,
);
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
    page.value = 1;
    expanded.value = [];
    resetDetailScroll();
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
  page.value = 1;
  expanded.value = [];
  resetDetailScroll();
}
function toggle(id: number) {
  expanded.value = expanded.value.includes(id)
    ? expanded.value.filter((n) => n !== id)
    : [...expanded.value, id];
}
</script>
<template>
  <section class="space-y-5" aria-label="取引・分析">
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
            : "取引・分析"
        }}
      </h2>
      <div v-if="readOnly" class="flex gap-2">
        <UButton icon="i-lucide-pencil" @click="emit('edit')">編集</UButton>
        <UButton color="neutral" variant="outline" @click="emit('back')"
          >ウィジェットに戻る</UButton
        >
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
    <div
      class="grid items-start gap-6"
      :class="{ 'lg:grid-cols-[minmax(20rem,25%)_minmax(0,1fr)]': showFilters }"
    >
      <div
        v-show="showFilters"
        class="min-w-0 space-y-4 rounded-xl border border-default bg-default p-4 sm:p-5"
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
      <div class="analysis-container min-w-0">
        <div class="analysis-layout grid items-start gap-4">
          <div class="min-w-0 space-y-4">
            <section
              aria-label="分析結果"
              class="space-y-4 rounded-xl border border-default bg-default p-4 sm:p-5"
            >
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
                数値やグラフを選ぶと明細を表示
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
                <summary class="cursor-pointer">
                  選べない表示形式について
                </summary>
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
            </section>

            <div
              v-if="!original"
              class="flex flex-wrap items-center justify-end gap-2 border-b border-default pb-4"
            >
              <UButton
                variant="ghost"
                color="neutral"
                class="min-h-10"
                @click="emit('back')"
                >戻る</UButton
              >
              <UModal
                v-model:open="addOpen"
                title="ダッシュボードに追加"
                description="今の分析条件と表示形式でウィジェットを作成します。"
              >
                <UButton
                  icon="i-lucide-plus"
                  class="min-h-10"
                  :disabled="
                    !boards.length || !!invalid || !!reason(config.chart)
                  "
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
                        :items="
                          boards.map((b) => ({ label: b.name, value: b.id }))
                        "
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
                        :disabled="
                          !draftBoard || !!invalid || !!reason(config.chart)
                        "
                        >追加</UButton
                      >
                    </div>
                  </form>
                </template>
              </UModal>
              <p v-if="!boards.length" class="w-full text-xs text-muted">
                ダッシュボードでタブを作成してください。
              </p>
            </div>
          </div>
          <section
            aria-label="取引明細"
            class="min-w-0 space-y-3 rounded-xl border border-default bg-default p-4 sm:p-5"
          >
            <h3
              class="text-base font-medium scroll-mt-28 tracking-tight"
              aria-live="polite"
            >
              取引明細 · {{ detail.length }}件
              <span v-if="selected" class="text-sm font-normal text-muted"
                >（絞り込み中）</span
              >
            </h3>
            <p
              v-if="
                config.lines.some((line) => line.scope.method === 'running')
              "
              class="text-xs text-muted"
            >
              選択月末までの仕訳を、期間開始前も含めて表示します。
            </p>
            <p v-if="!invalid" class="text-xs text-muted break-all">
              {{ result.evidence(key) }}
            </p>
            <div
              ref="detailList"
              class="analysis-details-list divide-y divide-default"
            >
              <div
                v-for="{ row, parts, accounts } in detail.slice(
                  (page - 1) * size,
                  page * size,
                )"
                :key="row.id"
              >
                <button
                  type="button"
                  class="flex w-full items-center gap-2 py-3 text-left text-sm hover:bg-elevated"
                  :aria-expanded="expanded.includes(row.id)"
                  @click="toggle(row.id)"
                >
                  <span class="min-w-0 grow break-words"
                    ><span class="block text-xs text-muted">{{
                      row.date
                    }}</span>{{ row.description
                    }}<span class="block text-xs text-muted">{{
                      [...accounts].map((a) => accountLabel(a)).join(" / ")
                    }}</span></span
                  >
                  <strong
                    class="max-w-[48%] text-right tabular-nums break-words"
                    >{{
                      allTransactionList
                        ? `借方計 ${formatYen(row.postings.reduce((sum, posting) => sum + Math.max(0, posting.amount), 0))}`
                        : parts.join(" / ")
                    }}</strong
                  >
                  <UIcon
                    :name="
                      expanded.includes(row.id)
                        ? 'i-lucide-chevron-up'
                        : 'i-lucide-chevron-down'
                    "
                    class="shrink-0"
                  />
                </button>
                <div
                  v-if="expanded.includes(row.id)"
                  class="ml-3 border-l border-default pl-3 pb-3 text-sm"
                >
                  <p class="text-xs text-muted">仕訳全体（帳簿の符号）</p>
                  <p
                    v-for="(posting, i) in row.postings"
                    :key="i"
                    class="flex justify-between gap-2 break-all py-1"
                  >
                    <span>{{ posting.account }}</span
                    ><span>{{ formatYen(posting.amount) }}</span>
                  </p>
                </div>
              </div>
            </div>
            <div
              v-if="detail.length > size"
              class="flex items-center justify-between"
            >
              <UButton :disabled="page === 1" @click="page--">前へ</UButton>{{
                page
              }} / {{ Math.ceil(detail.length / size)
              }}<UButton
                :disabled="page * size >= detail.length"
                @click="page++"
                >次へ</UButton
              >
            </div>
          </section>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.analysis-container {
  container-type: inline-size;
}
@container (min-width: 54rem) {
  .analysis-layout {
    grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
  }
  .analysis-details-list {
    max-height: min(60vh, 40rem);
    overflow-y: auto;
    scrollbar-gutter: stable;
  }
}
</style>
