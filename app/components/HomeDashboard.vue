<script setup lang="ts">
import {
  type Template,
  templates,
  type Widget,
} from "../composables/useDashboard";
import { homeSummary } from "../utils/home";
import { formatYen, type Transaction } from "../utils/ledger";
import { defaults, singleMonth } from "../utils/period";
import { metrics } from "../utils/query";

const reports = { overview: "収支", balance: "資産・負債", cash: "資金の流れ" };
const props = defineProps<{
  rows: Transaction[];
  months: string[];
  cashAccounts: string[];
}>();
const widgets = defineModel<Widget[]>("widgets", { required: true });
const arranging = ref(false);
const month = defineModel<string>("month", { required: true });
const emit = defineEmits<{
  analyze: [widget?: Widget];
  move: [index: number, delta: number];
  add: [kind: Template];
  open: [report: "overview" | "balance" | "cash"];
}>();
const data = computed(() =>
  homeSummary(props.rows, month.value, props.cashAccounts),
);
const limits = computed(() => defaults(props.rows));
function title(widget: Widget) {
  return widget.kind === "query"
    ? metrics[widget.display.metric]
    : templates[widget.kind];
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
    <div class="mb-5 flex flex-wrap items-center justify-between gap-2">
      <div class="flex flex-wrap gap-2">
        <UButton icon="i-lucide-plus" class="min-h-10" @click="emit('analyze')"
          >分析を追加</UButton
        >
        <UButton
          color="neutral"
          variant="outline"
          class="min-h-10"
          :aria-pressed="arranging"
          @click="arranging = !arranging"
          >{{
            arranging ? "完了" : "配置を編集"
          }}</UButton
        >
      </div>
      <div class="flex flex-wrap gap-1">
        <UButton
          v-for="(label, kind) in reports"
          :key="kind"
          variant="ghost"
          class="min-h-10"
          trailing-icon="i-lucide-arrow-up-right"
          @click="emit('open', kind)"
          >{{
            label
          }}</UButton
        >
      </div>
    </div>
    <div
      v-if="arranging || !widgets.length"
      class="mb-4 flex flex-wrap items-center gap-2 text-sm"
    >
      定型の指標を追加
      <UButton
        v-for="(label, kind) in templates"
        :key="kind"
        variant="soft"
        @click="emit('add', kind)"
        >＋ {{ label }}</UButton
      >
    </div>
    <div class="flex flex-wrap gap-x-8 gap-y-2">
      <article
        v-for="(widget, index) in widgets"
        :key="widget.id"
        class="min-w-0 border-t border-accented py-5 tabular-nums"
        :class="
          widget.kind === 'query'
            ? 'grow basis-full lg:basis-[45%]'
            : 'grow basis-full sm:basis-[28%]'
        "
      >
        <div v-if="arranging" class="mb-4 flex flex-wrap items-center gap-1">
          <UButton
            icon="i-lucide-arrow-up"
            variant="outline"
            :aria-label="`${title(widget)}を前へ`"
            :disabled="!index"
            @click="emit('move', index, -1)"
          />
          <UButton
            icon="i-lucide-arrow-down"
            variant="outline"
            :aria-label="`${title(widget)}を後ろへ`"
            :disabled="index === widgets.length - 1"
            @click="emit('move', index, 1)"
          />
          <UButton
            color="error"
            variant="ghost"
            :aria-label="`${title(widget)}を削除`"
            @click="widgets.splice(index, 1)"
            >削除</UButton
          >
          <select
            v-if="widget.kind !== 'query'"
            v-model="widget.kind"
            aria-label="定型指標"
            class="min-h-10 rounded border border-default bg-default px-2 text-sm"
          >
            <option
              v-for="(label, kind) in templates"
              :key="kind"
              :value="kind"
            >
              {{ label }}
            </option>
          </select>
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
            class="mt-3 min-h-10"
            variant="link"
            trailing-icon="i-lucide-arrow-right"
            @click="emit('analyze', widget)"
            >条件を編集・明細を見る</UButton
          >
        </template>
        <template v-else>
          <h3 class="font-semibold">
            {{ templates[widget.kind] }}
            <span class="text-xs font-normal text-muted">{{ month }}</span>
          </h3>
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
          <template v-else>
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
