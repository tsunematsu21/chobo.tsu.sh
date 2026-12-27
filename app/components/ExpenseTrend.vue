<script setup lang="ts">
import { expenseTrend, trendSeries } from "../utils/expense-trend";
import {
  categories,
  categoryName,
  compactYen,
  formatYen,
  type Transaction,
} from "../utils/ledger";
import type { Range } from "../utils/period";

const props = defineProps<{ rows: Transaction[]; range: Range }>();
const selectedCategory = ref("");
const individual = ref(false);
const hidden = ref<string[]>([]);
const groups = computed(() => categories(props.rows));
const trend = computed(() =>
  expenseTrend(props.rows, props.range, selectedCategory.value),
);
const limit = 7;
const grouped = computed(
  () => !!selectedCategory.value && trend.value.series.length > limit,
);
const series = computed(() =>
  trendSeries(
    trend.value.series,
    grouped.value && !individual.value ? limit : undefined,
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
  return index < 0
    ? "#92928b"
    : (palette[index] ?? `hsl(${(index * 137.508) % 360} 45% 49%)`);
}
const visible = computed(() =>
  series.value.filter((entry) => !hidden.value.includes(entry.id)),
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
const hasNegative = computed(() =>
  visible.value.some((entry) => entry.amounts.some((amount) => amount < 0)),
);
watch([() => props.rows, () => props.range], () => {
  if (!groups.value.some((entry) => entry.key === selectedCategory.value))
    selectedCategory.value = "";
  hidden.value = [];
});
watch(selectedCategory, () => {
  individual.value = false;
  hidden.value = [];
});
watch(individual, () => {
  hidden.value = [];
});
function toggle(id: string, checked: boolean) {
  hidden.value = checked
    ? hidden.value.filter((key) => key !== id)
    : [...hidden.value, id];
}
</script>

<template>
  <UCard as="section" class="min-w-0" aria-label="カテゴリの月別推移">
    <div class="flex flex-wrap items-baseline justify-between gap-2">
      <div>
        <h3 class="font-semibold">カテゴリの月別推移</h3>
        <p class="mt-1 text-xs text-muted">
          カテゴリを選ぶと取引先ごとの月別支出を表示します（返金込み）。
        </p>
      </div>
      <UBadge color="neutral" variant="subtle">円</UBadge>
    </div>
    <label class="mt-3 grid gap-1 text-xs text-muted">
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
    <div v-if="series.length" class="mt-4">
      <p class="text-xs font-medium text-muted">
        {{
          selectedCategory
            ? `${categoryName(selectedCategory)}・取引先別`
            : "大分類別"
        }}
      </p>
      <p class="mt-1 text-lg font-semibold tabular-nums">
        {{ formatYen(displayedTotal) }}
        <span v-if="hidden.length" class="text-xs font-normal text-muted"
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
        :aria-label="
          selectedCategory ? '取引先別の月別支出' : '大分類別の月別支出'
        "
      />
      <p v-else class="py-12 text-center text-sm text-muted">
        表示する項目を選択してください。
      </p>
      <p v-if="hasNegative" class="mt-1 text-xs text-muted">
        返金などで純支出がマイナスの項目は0円より下に表示します。
      </p>
      <div class="mt-3 border-t border-default pt-3">
        <div class="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h4 class="text-xs font-medium text-muted">
            {{ selectedCategory ? "表示する取引先" : "表示するカテゴリ" }}
          </h4>
          <div class="flex gap-3 text-xs">
            <button
              type="button"
              class="text-primary underline underline-offset-4"
              @click="hidden = []"
            >
              すべて表示
            </button>
            <button
              type="button"
              class="text-primary underline underline-offset-4"
              @click="hidden = series.map((entry) => entry.id)"
            >
              すべて非表示
            </button>
          </div>
        </div>
        <label
          v-if="grouped"
          class="mb-2 flex cursor-pointer items-center gap-2 text-xs text-muted"
        >
          <input
            v-model="individual"
            type="checkbox"
            class="size-4 accent-primary"
          >
          すべての取引先を個別表示（{{ trend.series.length }}件）
        </label>
        <div
          class="grid max-h-52 gap-1 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3"
        >
          <label
            v-for="entry in series"
            :key="entry.id"
            class="flex min-w-0 cursor-pointer items-center gap-2 rounded px-1 py-1.5 text-xs hover:bg-muted"
          >
            <input
              type="checkbox"
              class="size-4 shrink-0 accent-primary"
              :checked="!hidden.includes(entry.id)"
              @change="
                toggle(entry.id, ($event.target as HTMLInputElement).checked)
              "
            >
            <span
              aria-hidden="true"
              class="size-3 shrink-0 rounded-sm"
              :style="{ background: color(entry.index) }"
            />
            <span class="min-w-0 flex-1 break-words">{{ entry.label }}</span>
            <span class="shrink-0 tabular-nums text-muted">{{
              formatYen(entry.total)
            }}</span>
          </label>
        </div>
        <p v-if="grouped && !individual" class="mt-2 text-xs text-muted">
          期間の純支出上位7件と、残りの取引先の合算を表示しています。
        </p>
      </div>
    </div>
    <p v-else class="py-8 text-center text-sm text-muted">
      この期間に支出はありません。
    </p>
  </UCard>
</template>
