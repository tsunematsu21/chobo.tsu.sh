<script setup lang="ts">
import { accountLabel } from "../utils/account-label";
import {
  type Chart,
  chartOptions,
  chartReason,
  copyDefinition,
  type Definition,
  groupReason,
  paths,
  preset,
  runQuery,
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
  drillKey?: string;
}>();
const emit = defineEmits<{
  save: [config: Definition, period: Range, destination: string];
  back: [];
}>();
const presets = {
  食費: preset("food"),
  月別支出: preset("expense"),
  収支: preset("net"),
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
const page = ref(1);
const revision = ref(0);
const expanded = ref<number[]>([]);
const heading = ref<HTMLElement>();

const size = 30;
const selected = computed(() =>
  result.value.points.find((p) => p.key === key.value),
);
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
  invalid.value ? [] : result.value.details(key.value),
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
  [() => config.value.query, period],
  () => {
    key.value = undefined;
    page.value = 1;
    expanded.value = [];
  },
  { deep: true },
);
function drill(next?: string) {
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
    <div class="flex flex-wrap gap-2 items-center">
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
        "
        >{{
          label
        }}</UButton
      >
    </div>
    <div
      class="grid items-start gap-6 lg:grid-cols-[minmax(21rem,32%)_minmax(0,1fr)]"
    >
      <div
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
        <p class="text-xs text-muted">
          {{ rangeLabel(period) }} ·
          {{ config.query.method === "count" ? "件" : "円" }} ·
          数値や行を選ぶと明細を表示
        </p>
        <p v-if="invalid" class="text-sm text-warning">{{ invalid }}</p>
        <QueryResult v-else :result="result" :config="config" @drill="drill" />
        <p v-if="reason('line') || reason('pie')" class="text-xs text-muted">
          {{ [...new Set([reason("line"), reason("pie")])].join(" ") }}
        </p>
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
            v-if="!original && boards.length"
            v-model="destination"
            :items="boards.map((b) => ({ label: b.name, value: b.id }))"
            aria-label="追加先"
            class="max-w-40"
          />
          <UButton
            :disabled="!destination || !!invalid || !!reason(config.chart)"
            @click="emit('save', config, period, destination)"
            >{{
              original ? "ウィジェットを更新" : "ダッシュボードに追加"
            }}</UButton
          >
          <UButton variant="ghost" color="neutral" @click="emit('back')">{{
            original ? "元のカードに戻る" : "戻る"
          }}</UButton>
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
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h3 ref="heading" tabindex="-1" class="font-semibold scroll-mt-28">
            取引明細 · {{ detail.length }}件<span v-if="selected"
              >　{{ selected.label }} ·
              {{
                config.query.method === "count"
                  ? `${selected.value}件`
                  : formatYen(selected.value ?? 0)
              }}</span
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
