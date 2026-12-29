<script setup lang="ts">
import { accountLabel } from "../utils/account-label";
import {
  type Chart,
  chartOptions,
  chartReason,
  comparison,
  conditionLabel,
  copyDefinition,
  type Definition,
  type Drill,
  groupReason,
  paths,
  preset,
  runQuery,
  subgroupReason,
  targets,
  title,
} from "../utils/explore";
import { formatYen, type Transaction } from "../utils/ledger";
import { type Range, rangeLabel } from "../utils/period";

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
}>();
const presets = {
  食費: preset("food"),
  月別支出: preset("expense"),
  収支: preset("net"),
  収支比較: comparison(),
  資産残高: preset("assets", "month", "line"),
  純資産: preset("balance", "month", "line"),
  現預金の流れ: preset("cash"),
};
const config = ref(copyDefinition(props.original ?? presets.月別支出));
const period = ref({ ...props.period });
const destination = ref(props.board);
const options = computed(() => paths(props.rows));
const result = computed(() =>
  runQuery(props.rows, period.value, config.value.query, options.value),
);
const key = ref(props.drillKey);
const showFilters = ref(!props.readOnly);
const boardName = computed(
  () => props.boards.find((b) => b.id === props.board)?.name,
);
const page = ref(1);
const revision = ref(0);
const expanded = ref<number[]>([]);
const heading = ref<HTMLElement>();

const size = 30;
const selected = computed(() => {
  const index = result.value.points.findIndex((p) => p.key === key.value?.key);
  const point = result.value.points[index];
  if (!point) return;
  const axis = result.value.series.find((s) => s.key === key.value?.series);
  return {
    label: [point.label, axis?.label].filter(Boolean).join(" · "),
    value: axis ? axis.values[index] : point.value,
  };
});
const selectionLabel = computed(() => {
  const point = selected.value;
  if (!point) return "";
  const value =
    point.value == null
      ? "記録なし"
      : config.value.query.method === "count"
        ? `${point.value}件`
        : formatYen(point.value);
  return `${rangeLabel(period.value)} / ${point.label} · ${value}`;
});
const reason = (chart: Chart) =>
  chartReason(config.value.query, chart, result.value.points);
const invalid = computed(() => {
  const q = config.value.query;
  if (q.min !== undefined && q.max !== undefined && q.min > q.max)
    return "金額の下限は上限以下にしてください。";
  if (!targets(q.accounts, options.value).length)
    return "対象の勘定科目を選んでください。";
  return "";
});
const detail = computed(() =>
  invalid.value ? [] : result.value.details(key.value?.key, key.value?.series),
);
watch(
  () => config.value.query.method,
  () => {
    const q = config.value.query;
    if (groupReason(q, q.group)) q.group = "month";
  },
);
watch(
  () => config.value.query.group,
  (g) => {
    if (g === "none") config.value.chart = "number";
    else if (config.value.chart === "line" && g !== "month")
      config.value.chart = "bar";
  },
);
watch(
  () => [
    config.value.query.method,
    config.value.query.group,
    config.value.query.subgroup,
  ],
  () => {
    const q = config.value.query;
    if (subgroupReason(q, q.subgroup)) q.subgroup = "none";
    if (q.subgroup !== "none" && ["line", "pie"].includes(config.value.chart))
      config.value.chart = "bar";
  },
);
watch(
  [() => config.value.query, period],
  () => {
    key.value = undefined;
    page.value = 1;
    expanded.value = [];
  },
  { deep: true },
);
function drill(next?: Drill) {
  key.value = next;
  page.value = 1;
  expanded.value = [];
  nextTick(() => heading.value?.focus());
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
        class="font-semibold text-xl sm:text-2xl scroll-mt-24 break-all"
      >
        {{
          original
            ? readOnly
              ? "ウィジェットの詳細"
              : "ウィジェットを編集中"
            : "取引・分析"
        }}
      </h2>
      <UButton
        v-if="readOnly"
        color="neutral"
        variant="outline"
        @click="emit('back')"
        >元のカードに戻る</UButton
      >
    </div>
    <div v-if="original && !readOnly">
      <div
        class="flex flex-wrap gap-2 items-center border-y border-default py-4"
      >
        <UInput
          v-model="config.name"
          aria-label="カード名"
          placeholder="カード名（自動）"
          maxlength="60"
          class="min-w-0 grow"
        />
        <UButton
          :disabled="!destination || !!invalid || !!reason(config.chart)"
          @click="emit('save', config, period, destination)"
          >保存</UButton
        >
        <UButton variant="ghost" color="neutral" @click="emit('back')"
          >キャンセル</UButton
        >
        <p
          v-if="
            period.start !== props.period.start ||
            period.end !== props.period.end
          "
          class="text-xs w-full text-muted"
        >
          保存時にすべてのタブの表示期間も変更します。
        </p>
      </div>
    </div>
    <div class="flex flex-wrap gap-2 items-center">
      <UButton
        variant="soft"
        icon="i-lucide-sliders-horizontal"
        :aria-expanded="showFilters"
        @click="showFilters = !showFilters"
        >{{
          showFilters ? "条件を閉じる" : "条件を開く"
        }}</UButton
      >
      <template v-if="!readOnly">
        <span class="text-sm text-muted mr-1">プリセット</span>
        <UButton
          v-for="(item, label) in presets"
          :key="label"
          color="neutral"
          variant="outline"
          class="rounded-full min-h-9 px-4"
          @click="
            revision++;
            config = copyDefinition(item);
            if (original) config.width = original.width;
          "
          >{{
            label
          }}</UButton
        >
      </template>
    </div>
    <p v-if="!showFilters" class="break-all text-sm text-muted">
      {{ conditionLabel(config.query, period, options) }}
    </p>
    <p v-if="readOnly && showFilters" class="text-xs text-muted">
      ここでの変更は詳細表示にのみ適用されます。
    </p>
    <div
      class="grid items-start gap-6"
      :class="{ 'lg:grid-cols-[minmax(21rem,32%)_minmax(0,1fr)]': showFilters }"
    >
      <div
        v-show="showFilters"
        class="min-w-0 space-y-4 rounded-2xl border border-default bg-default p-5"
      >
        <QueryControls
          :key="revision"
          v-model="config.query"
          v-model:range="period"
          :rows="rows"
          :options="options"
        />
      </div>
      <div class="min-w-0 space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h3 class="font-semibold break-all">{{ title(config) }}</h3>
          <fieldset class="flex min-w-0 flex-wrap gap-1" aria-label="表示形式">
            <UButton
              v-for="(label, kind) in chartOptions"
              :key="kind"
              :variant="config.chart === kind ? 'solid' : 'ghost'"
              :color="config.chart === kind ? 'primary' : 'neutral'"
              :aria-pressed="config.chart === kind"
              :aria-disabled="!!reason(kind)"
              :title="reason(kind) || label"
              class="aria-disabled:opacity-45"
              @click="!reason(kind) && (config.chart = kind)"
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
          <template v-if="config.query.subgroup !== 'none'">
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
          {{ config.query.method === "count" ? "件" : "円" }} ·
          数値や行を選ぶと明細を表示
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
          @drill="drill"
        />
        <p
          v-if="!readOnly && (reason('line') || reason('pie'))"
          class="text-xs text-muted"
        >
          {{ [...new Set([reason("line"), reason("pie")])].join(" ") }}
        </p>

        <div v-if="!original">
          <div
            class="flex flex-wrap gap-2 items-center border-y border-default py-4"
          >
            <UInput
              v-model="config.name"
              aria-label="カード名"
              placeholder="カード名（自動）"
              maxlength="60"
              class="min-w-0 grow"
            />
            <USelect
              v-if="boards.length"
              v-model="destination"
              :items="boards.map((b) => ({ label: b.name, value: b.id }))"
              aria-label="追加先"
              class="max-w-40"
            />
            <UButton
              :disabled="!destination || !!invalid || !!reason(config.chart)"
              @click="emit('save', config, period, destination)"
              >ダッシュボードに追加</UButton
            >
            <UButton variant="ghost" color="neutral" @click="emit('back')"
              >戻る</UButton
            >
            <p v-if="!destination" class="text-xs w-full">
              ダッシュボードでタブを作成してください。
            </p>
            <p
              v-if="
                period.start !== props.period.start ||
                period.end !== props.period.end
              "
              class="text-xs w-full text-muted"
            >
              保存時にすべてのタブの表示期間も変更します。
            </p>
          </div>
        </div>
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h3
            :class="{ 'bg-elevated rounded-lg p-2': selected }"
            ref="heading"
            tabindex="-1"
            class="font-semibold scroll-mt-28"
          >
            取引明細 · {{ detail.length }}件<span v-if="selected"
              >　{{ selectionLabel }}</span
            >
          </h3>
          <UButton v-if="selected" variant="outline" @click="drill()"
            >絞り込みを戻す</UButton
          >
        </div>
        <p v-if="config.query.method === 'running'" class="text-xs text-muted">
          選択月末までの仕訳を、期間開始前も含めて表示します。
        </p>
        <div class="divide-y divide-default">
          <div
            v-for="{ row, amount, accounts } in detail.slice(
              (page - 1) * size,
              page * size,
            )"
            :key="row.id"
          >
            <button
              type="button"
              class="flex w-full items-center gap-3 py-3 text-left text-sm hover:bg-elevated"
              :aria-expanded="expanded.includes(row.id)"
              @click="toggle(row.id)"
            >
              <span class="min-w-0 grow break-all"
                ><span class="block text-xs text-muted">{{ row.date }}</span>{{
                  row.description
                }}<span class="block text-xs text-muted">{{
                  [...accounts].map((a) => accountLabel(a)).join(" / ")
                }}</span></span
              >
              <strong class="tabular-nums">{{
                config.query.method === "count" ? "1件" : formatYen(amount)
              }}</strong>
              <UIcon name="i-lucide-chevron-down" class="shrink-0" />
            </button>
            <div
              v-if="expanded.includes(row.id)"
              class="p-3 bg-elevated text-sm rounded-xl"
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
          }}<UButton :disabled="page * size >= detail.length" @click="page++"
            >次へ</UButton
          >
        </div>
      </div>
    </div>
  </section>
</template>
