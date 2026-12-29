<script setup lang="ts">
import {
  type Board,
  boards,
  type Template,
  templates,
  type Widget,
} from "../composables/useDashboard";
import { accountLabels } from "../utils/account-label";
import { homeSummary } from "../utils/home";
import { formatYen, type Transaction } from "../utils/ledger";
import { defaults, singleMonth } from "../utils/period";
import { groups, metrics } from "../utils/query";

const reports = { overview: "収支", balance: "資産・負債", cash: "資金の流れ" };
function report(kind: Template) {
  if (kind === "assets" || kind === "liabilities") return "balance";
  if (kind === "inflows" || kind === "outflows") return "cash";
  return kind;
}
const props = defineProps<{
  widgets: Widget[];
  rows: Transaction[];
  months: string[];
  cashAccounts: string[];
}>();
const board = defineModel<Board>("board", { required: true });
const adding = ref(false);
const editing = ref<number>();
watch(board, () => {
  editing.value = undefined;
  adding.value = false;
});
const month = defineModel<string>("month", { required: true });
const emit = defineEmits<{
  analyze: [widget?: Widget];
  remove: [index: number];
  changeTemplate: [index: number, kind: Template];
  move: [index: number, delta: number];
  add: [kind: Template];
  open: [report: "overview" | "balance" | "cash"];
}>();
const data = computed(() =>
  homeSummary(props.rows, month.value, props.cashAccounts),
);
const lists = computed(() => ({
  assets: data.value.balance.groups[0]?.entries ?? [],
  liabilities: data.value.balance.groups[1]?.entries ?? [],
  inflows: data.value.inflows,
  outflows: data.value.outflows,
}));
const labels = computed(() =>
  accountLabels(
    Object.values(lists.value).flatMap((entries) =>
      entries.map((entry) => entry.name),
    ),
  ),
);
const limits = computed(() => defaults(props.rows));
function title(widget: Widget) {
  if (widget.kind !== "query") return templates[widget.kind];
  const { metric, group, chart } = widget.display;
  return chart === "number"
    ? metrics[metric]
    : `${metrics[metric]} · ${groups[group]}`;
}
const monthOpen = ref(false);
const index = computed(() => props.months.indexOf(month.value));
function move(offset: number) {
  const next = props.months[index.value + offset];
  if (next) month.value = next;
}
</script>
<template>
  <section v-if="month" class="py-2" aria-label="ダッシュボード">
    <div class="flex flex-wrap items-center justify-between gap-2 pb-3 sm:pb-5">
      <div>
        <h2
          class="text-xl sm:text-3xl font-semibold tracking-tight text-highlighted"
        >
          ダッシュボード
        </h2>
      </div>
      <div class="flex flex-wrap items-center gap-x-5 gap-y-2">
        <div class="flex items-center gap-1">
          <UButton
            icon="i-lucide-chevron-left"
            aria-label="前の月"
            color="neutral"
            variant="ghost"
            :disabled="index <= 0"
            @click="move(-1)"
          />
          <UPopover
            v-model:open="monthOpen"
            :content="{ align: 'center', sideOffset: 6 }"
          >
            <UButton
              :aria-label="`表示月 ${month}`"
              trailing-icon="i-lucide-chevron-down"
              color="neutral"
              variant="outline"
              class="min-h-11 text-base sm:text-lg font-semibold tabular-nums"
              >{{ month.replace("-", "年") }}月</UButton
            >
            <template #content>
              <div class="w-[min(19rem,calc(100vw-2rem))] p-3">
                <MonthGrid
                  :value="month"
                  :months="months"
                  label="表示月を選択"
                  @select="
                    month = $event;
                    monthOpen = false;
                  "
                />
              </div>
            </template>
          </UPopover>
          <UButton
            icon="i-lucide-chevron-right"
            aria-label="次の月"
            color="neutral"
            variant="ghost"
            :disabled="index >= months.length - 1"
            @click="move(1)"
          />
        </div>

        <p class="hidden lg:block text-xs leading-5 text-muted">
          記録日<br class="hidden sm:block">
          {{ rows[0]?.date }} ～ {{ rows.at(-1)?.date }}
        </p>
      </div>
    </div>
    <div
      class="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-default pb-3"
    >
      <nav aria-label="ダッシュボードの切替" class="flex flex-wrap gap-1">
        <button
          v-for="(label, key) in boards"
          :key="key"
          type="button"
          class="chobo-segment min-h-10 rounded-lg px-2 text-sm sm:px-4"
          :aria-pressed="board === key"
          @click="board = key"
        >
          {{ label }}
        </button>
      </nav>
      <UButton
        icon="i-lucide-plus"
        class="min-h-10"
        :aria-expanded="adding"
        @click="adding = !adding"
        >ウィジェットを追加</UButton
      >
    </div>
    <div v-if="adding" class="mb-5 flex flex-wrap items-center gap-2">
      <UButton @click="emit('analyze')">取引・分析から作成</UButton>
      <UButton
        v-for="(label, kind) in templates"
        :key="kind"
        variant="outline"
        color="neutral"
        @click="
          emit('add', kind);
          adding = false;
        "
        >{{
          label
        }}</UButton
      >
    </div>
    <p v-if="!widgets.length" class="py-10 text-center text-muted">
      ウィジェットを追加して表示を始めましょう。
    </p>
    <div class="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
      <article
        v-for="(widget, index) in widgets"
        :key="widget.id"
        class="flex min-w-0 flex-col rounded-2xl border border-default bg-default p-5 tabular-nums"
      >
        <header
          class="mb-4 flex items-center justify-between gap-2 border-b border-default pb-3"
        >
          <h3 class="font-semibold text-highlighted">{{ title(widget) }}</h3>
          <UButton
            variant="ghost"
            color="neutral"
            icon="i-lucide-settings"
            :aria-expanded="editing === widget.id"
            @click="editing = editing === widget.id ? undefined : widget.id"
            >{{
              editing === widget.id ? "完了" : "編集"
            }}</UButton
          >
        </header>
        <div
          v-if="editing === widget.id"
          class="mb-4 flex flex-wrap items-center gap-2"
        >
          <UButton
            variant="outline"
            :disabled="index === 0"
            @click="emit('move', index, -1)"
            >前へ</UButton
          >
          <UButton
            variant="outline"
            :disabled="index === widgets.length - 1"
            @click="emit('move', index, 1)"
            >後ろへ</UButton
          >
          <UButton color="error" variant="ghost" @click="emit('remove', index)"
            >削除</UButton
          >
          <select
            v-if="widget.kind !== 'query'"
            :value="widget.kind"
            @change="
              emit(
                'changeTemplate',
                index,
                ($event.target as HTMLSelectElement).value as Template,
              )
            "
            aria-label="定型指標"
            class="w-full min-h-10 rounded-lg border border-default bg-default px-2 text-sm"
          >
            <option
              v-for="(label, kind) in templates"
              :key="kind"
              :value="kind"
            >
              {{ label }}
            </option>
          </select>
          <UButton v-else variant="soft" @click="emit('analyze', widget)"
            >条件・グラフを編集</UButton
          >
        </div>
        <template v-if="widget.kind === 'query'">
          <SavedQuery
            :widget="widget"
            :rows="rows"
            :range="
              widget.followMonth
                ? singleMonth(month)
                : widget.query.range.all
                  ? limits.all
                  : widget.query.range
            "
          />
          <UButton
            class="mt-auto min-h-10 self-start pt-4"
            variant="link"
            trailing-icon="i-lucide-arrow-right"
            @click="emit('analyze', widget)"
            >明細を見る</UButton
          >
        </template>
        <template v-else>
          <p class="text-xs text-muted">
            {{ month }}{{ report(widget.kind) === "balance" ? " 月末" : "" }}
          </p>
          <template v-if="widget.kind === 'overview'">
            <template v-if="data.summary">
              <AnimatedYen class="amount" signed :value="data.summary.net" />
              <dl class="mt-3 grid grid-cols-2 gap-3 text-sm">
                <div>
                  <dt class="text-muted">収入</dt>
                  <dd class="break-all">
                    {{ formatYen(data.summary.income) }}
                  </dd>
                </div>
                <div>
                  <dt class="text-muted">支出</dt>
                  <dd class="break-all">
                    {{ formatYen(data.summary.expense) }}
                  </dd>
                </div>
              </dl>
            </template>
            <p v-else class="mt-3 text-muted">当月の記録なし</p>
          </template>
          <template v-else-if="widget.kind === 'balance'">
            <AnimatedYen
              v-if="data.balance.count"
              class="amount"
              :value="data.balance.net"
            />
            <p v-else class="mt-3 text-muted">残高の記録なし</p>
            <p v-if="!data.balance.opening" class="mt-2 text-xs text-warning">
              期首残高の仕訳を確認できません。
            </p>
            <p
              v-if="!data.summary && data.balance.count"
              class="mt-2 text-xs text-muted"
            >
              前月から繰越
            </p>
            <p v-if="data.balance.count" class="mt-3 break-all text-sm">
              資産 {{ formatYen(data.balance.assets) }} · 負債
              {{ formatYen(data.balance.liabilities) }}
            </p>
          </template>
          <template v-else-if="widget.kind === 'cash'">
            <AnimatedYen
              v-if="data.cashChange !== null"
              class="amount"
              signed
              :value="data.cashChange"
            />
            <p v-else class="mt-3 text-muted">
              {{
                !data.scope.length
                  ? "対象口座なし"
                  : data.opening !== null || data.mixed
                    ? "通常の入出金なし"
                    : "対象口座の記録なし"
              }}
            </p>
            <p v-if="data.opening !== null" class="mt-2 text-sm">
              別途、期首残高 {{ formatYen(data.opening) }}
            </p>
            <p v-if="data.mixed" class="text-xs text-warning">
              期首残高と分離できない取引を除外
            </p>
            <p class="mt-3 text-xs text-muted">
              期首残高と対象口座間の振替を除く
            </p>
          </template>
          <template v-else>
            <dl
              v-if="lists[widget.kind].length"
              class="mt-3 max-h-64 divide-y divide-default overflow-auto text-sm"
            >
              <div
                v-for="entry in lists[widget.kind]"
                :key="entry.name"
                class="flex justify-between gap-3 py-3"
              >
                <dt class="break-all">
                  {{ entry.name ? labels(entry.name) : "配分不可（取引全体）" }}
                </dt>
                <dd class="break-all text-right font-semibold">
                  {{ formatYen(entry.amount) }}
                </dd>
              </div>
            </dl>
            <p v-else class="py-4 text-sm text-muted">
              該当する項目がありません。
            </p>
          </template>
          <UButton
            class="mt-auto min-h-10 self-start pt-4"
            variant="link"
            trailing-icon="i-lucide-arrow-right"
            @click="emit('open', report(widget.kind))"
            >{{ reports[report(widget.kind)] }}の詳細を見る</UButton
          >
        </template>
      </article>
    </div>
    <p class="mt-4 text-xs text-muted">
      設定はこのタブのみ。再読み込みや帳簿の消去でリセットされます。
    </p>
  </section>
  <p v-else>取引記録がありません。</p>
</template>
<style scoped>
.amount {
  display: block;
  margin-top: 0.5rem;
  font-size: clamp(1.5rem, 3vw, 2.375rem);
  letter-spacing: -0.04em;
  line-height: 1.2;
  font-weight: 650;
  color: var(--ui-text-highlighted);
  overflow-wrap: anywhere;
}
</style>
