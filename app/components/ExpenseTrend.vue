<script setup lang="ts">
import { expenseTrend } from "../utils/expense-trend";
import {
  categories,
  compactYen,
  formatYen,
  normalizeMerchant,
  type Transaction,
} from "../utils/ledger";
import type { Range } from "../utils/period";

const props = defineProps<{
  rows: Transaction[];
  range: Range;
  byMerchant?: boolean;
}>();
const emit = defineEmits<{
  drill: [scope: { category?: string; merchant: string }];
}>();
const selectedCategory = ref("");
const search = ref("");
const hidden = ref(new Set<string>());
const groups = computed(() => categories(props.rows));
const trend = computed(() =>
  expenseTrend(
    props.rows,
    props.range,
    !!props.byMerchant,
    selectedCategory.value,
  ),
);
const palette = [
  "#528478",
  "#b66f59",
  "#537da1",
  "#bf933e",
  "#90759f",
  "#839352",
  "#a15d7a",
  "#648eab",
  "#a56a3a",
  "#53657c",
  "#bd907d",
  "#66866b",
  "#c4a35a",
  "#626f9a",
];
function color(index: number) {
  return palette[index] ?? `hsl(${(index * 137.508) % 360} 45% 49%)`;
}
const matching = computed(() => {
  const q = normalizeMerchant(search.value);
  return trend.value.series.filter((entry) => !q || entry.key.includes(q));
});
const visible = computed(() =>
  matching.value.filter((entry) => !hidden.value.has(entry.id)),
);
const chartCategories = computed(() =>
  visible.value.map((entry) => ({
    key: entry.id,
    label: entry.label,
    color: color(entry.index),
  })),
);
const data = computed<
  Array<{ label: string } & Record<string, string | number>>
>(() =>
  trend.value.labels.map((label, month) => ({
    label,
    ...Object.fromEntries(
      visible.value.map((entry) => [entry.id, entry.amounts[month] ?? 0]),
    ),
  })),
);
const total = computed(() =>
  trend.value.series.reduce((sum, entry) => sum + entry.total, 0),
);
const displayedTotal = computed(() =>
  visible.value.reduce((sum, entry) => sum + entry.total, 0),
);
const partial = computed(
  () => visible.value.length !== trend.value.series.length,
);
const hasNegative = computed(() =>
  visible.value.some((entry) => entry.amounts.some((amount) => amount < 0)),
);
watch([() => props.rows, () => props.range], () => {
  if (!groups.value.some((entry) => entry.key === selectedCategory.value))
    selectedCategory.value = "";
  hidden.value = new Set();
});
watch(selectedCategory, () => {
  hidden.value = new Set();
});
function toggle(id: string, checked: boolean) {
  const next = new Set(hidden.value);
  if (checked) next.delete(id);
  else next.add(id);
  hidden.value = next;
}
function setMatching(checked: boolean) {
  const next = new Set(hidden.value);
  for (const entry of matching.value) {
    if (checked) next.delete(entry.id);
    else next.add(entry.id);
  }
  hidden.value = next;
}
</script>

<template>
  <UCard
    as="section"
    class="min-w-0"
    :aria-label="byMerchant ? '取引先別の月別推移' : 'カテゴリの月別推移'"
  >
    <div class="flex flex-wrap items-baseline justify-between gap-2">
      <div>
        <h3 class="font-semibold">
          {{ byMerchant ? "取引先別の月別推移" : "カテゴリの月別推移" }}
        </h3>
        <p class="mt-1 text-xs text-muted">
          {{
            byMerchant
              ? "ランキングのチェックを切り替えると、グラフの取引先を絞り込めます。"
              : "選択した期間のカテゴリ別支出（返金込み）。"
          }}
        </p>
      </div>
      <UBadge color="neutral" variant="subtle">円</UBadge>
    </div>
    <div v-if="byMerchant" class="mt-3 grid gap-3 sm:grid-cols-2">
      <label class="grid gap-1 text-xs text-muted">
        カテゴリ
        <select
          v-model="selectedCategory"
          class="rounded-lg border border-default bg-default px-3 py-2 text-sm text-default"
        >
          <option value="">すべてのカテゴリ</option>
          <option v-for="group in groups" :key="group.key" :value="group.key">
            {{ group.name }}
          </option>
        </select>
      </label>
      <label for="merchant-trend-search" class="grid gap-1 text-xs text-muted">
        取引先を検索
        <UInput
          id="merchant-trend-search"
          v-model="search"
          icon="i-lucide-search"
          placeholder="取引先名"
          aria-label="取引先を検索"
        />
      </label>
    </div>
    <div v-if="trend.series.length" class="mt-4">
      <p class="text-xs font-medium text-muted">表示中の純支出</p>
      <p class="mt-1 text-lg font-semibold tabular-nums">
        {{ formatYen(displayedTotal) }}
        <span v-if="partial" class="text-xs font-normal text-muted"
          >／ {{ formatYen(total) }}（全体）</span
        >
      </p>
      <UChart
        v-if="visible.length && data.length"
        type="bar"
        stacked
        :data="data"
        index="label"
        :categories="chartCategories"
        :height="260"
        :format="compactYen"
        :legend="false"
        :transition="false"
        :aria-label="byMerchant ? '取引先別の月別支出' : '大分類別の月別支出'"
      />
      <p v-else class="py-12 text-center text-sm text-muted">
        {{
          matching.length
            ? "表示する項目を選択してください。"
            : "対象の取引先がありません。"
        }}
      </p>
      <p v-if="hasNegative" class="mt-1 text-xs text-muted">
        返金などで純支出がマイナスの項目は0円より下に表示します。
      </p>
      <div v-if="matching.length" class="mt-3 border-t border-default pt-3">
        <div class="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h4 class="text-xs font-medium text-muted">
            {{ byMerchant ? "取引先ランキング" : "表示するカテゴリ" }}（{{
              visible.length
            }}/{{ matching.length }}件表示）
          </h4>
          <div class="flex gap-3 text-xs">
            <button
              type="button"
              class="text-primary underline underline-offset-4"
              @click="setMatching(true)"
            >
              すべて表示
            </button>
            <button
              type="button"
              class="text-primary underline underline-offset-4"
              @click="setMatching(false)"
            >
              すべて非表示
            </button>
          </div>
        </div>
        <div
          :class="
            byMerchant
              ? 'max-h-96 divide-y divide-default overflow-y-auto'
              : 'grid gap-1 sm:grid-cols-2 lg:grid-cols-3'
          "
        >
          <div
            v-for="entry in matching"
            :key="entry.id"
            class="flex min-w-0 items-center gap-2 rounded px-1 py-2 text-xs hover:bg-muted/40"
          >
            <label
              class="flex min-w-0 flex-1 cursor-pointer items-center gap-2"
            >
              <input
                type="checkbox"
                class="size-4 shrink-0 accent-primary"
                :checked="!hidden.has(entry.id)"
                @change="
                  toggle(entry.id, ($event.target as HTMLInputElement).checked)
                "
              >
              <span
                aria-hidden="true"
                class="size-3 shrink-0 rounded-sm"
                :style="{ background: color(entry.index) }"
              />
              <span class="min-w-0 flex-1 break-words">
                {{ entry.label }}
                <span v-if="byMerchant" class="mt-0.5 block text-muted"
                  >{{ entry.count }}件<span v-if="entry.refunds">
                    · 返金 {{ formatYen(entry.refunds) }}</span
                  ></span
                >
              </span>
              <span class="shrink-0 font-medium tabular-nums">{{
                formatYen(entry.total)
              }}</span>
            </label>
            <button
              v-if="byMerchant"
              type="button"
              class="shrink-0 rounded-md px-2 py-2 text-primary underline underline-offset-4 hover:bg-elevated"
              :aria-label="`${entry.label}の明細を見る`"
              @click="
                emit('drill', {
                  category: selectedCategory || undefined,
                  merchant: entry.key,
                })
              "
            >
              明細
            </button>
          </div>
        </div>
      </div>
    </div>
    <p v-else class="py-8 text-center text-sm text-muted">
      この期間に支出はありません。
    </p>
  </UCard>
</template>
