<script setup lang="ts">
import { compositionColor as color } from "../utils/composition";
import {
  compactYen,
  formatYen,
  normalizeMerchant,
  type Transaction,
} from "../utils/ledger";
import type { Range } from "../utils/period";
import {
  type Dimension,
  type Flow,
  statementTrend,
} from "../utils/statement-trend";
import { type Detail, shares } from "../utils/statements";
import { uiCopy } from "../utils/ui-copy";

const props = defineProps<{
  rows: Transaction[];
  range: Range;
}>();
const emit = defineEmits<{
  drill: [item: Detail];
}>();
const flow = ref<Flow>("expense");
const dimension = ref<Dimension>("category");
const flowOptions = [
  { key: "income", label: "収入" },
  { key: "expense", label: "支出" },
] as const;
const dimensionOptions = [
  { key: "category", label: "カテゴリ別" },
  { key: "merchant", label: "取引先別" },
] as const;
const byMerchant = computed(() => dimension.value === "merchant");
const flowLabel = computed(() => (flow.value === "expense" ? "支出" : "収入"));
const selectedCategories = ref<string[] | null>(null);
const search = ref("");
const hidden = ref(new Set<string>());
const chartPanel = ref<HTMLElement>();
const groups = computed(
  () => statementTrend(props.rows, props.range, flow.value, "category").series,
);
const trend = computed(() =>
  statementTrend(
    props.rows,
    props.range,
    flow.value,
    dimension.value,
    byMerchant.value ? selectedCategories.value : null,
  ),
);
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
const proportions = computed(() =>
  shares(trend.value.series.map((entry) => ({ amount: entry.total }))),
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
  if (selectedCategories.value !== null) {
    const available = new Set(groups.value.map((entry) => entry.key));
    selectedCategories.value = selectedCategories.value.filter((key) =>
      available.has(key),
    );
  }
  hidden.value = new Set();
});
watch([flow, dimension], () => {
  selectedCategories.value = null;
  search.value = "";
  hidden.value = new Set();
});
watch(selectedCategories, () => {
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
    :aria-label="byMerchant ? '取引先別の月別推移' : 'カテゴリ別の月別推移'"
  >
    <div class="mb-5 grid gap-3 sm:grid-cols-2">
      <fieldset
        aria-label="収入・支出"
        class="grid grid-cols-2 gap-1 rounded-lg border border-default bg-muted/40 p-1"
      >
        <button
          v-for="option in flowOptions"
          :key="option.key"
          type="button"
          class="rounded-md px-3 py-2 text-sm font-medium"
          :class="
            flow === option.key
              ? 'bg-primary text-inverted'
              : 'text-muted hover:text-highlighted'
          "
          :aria-pressed="flow === option.key"
          @click="flow = option.key"
        >
          {{ option.label }}
        </button>
      </fieldset>
      <fieldset
        aria-label="分析軸"
        class="grid grid-cols-2 gap-1 rounded-lg border border-default bg-muted/40 p-1"
      >
        <button
          v-for="option in dimensionOptions"
          :key="option.key"
          type="button"
          class="rounded-md px-3 py-2 text-sm font-medium"
          :class="
            dimension === option.key
              ? 'bg-primary text-inverted'
              : 'text-muted hover:text-highlighted'
          "
          :aria-pressed="dimension === option.key"
          @click="dimension = option.key"
        >
          {{ option.label }}
        </button>
      </fieldset>
    </div>
    <div>
      <div class="flex items-center justify-between gap-2">
        <h3 class="font-semibold">
          {{ byMerchant ? "取引先別の月別推移" : "カテゴリ別の月別推移" }}
        </h3>
        <UBadge color="neutral" variant="subtle">円</UBadge>
      </div>
      <p class="mt-1 text-xs text-muted">
        {{
          byMerchant
            ? "内訳のチェックを切り替えると、グラフの取引先を絞り込めます。"
            : "内訳のチェックを切り替えると、グラフのカテゴリを絞り込めます。"
        }}
      </p>
    </div>
    <div v-if="byMerchant" class="mt-3 grid items-start gap-3 sm:grid-cols-2">
      <CategoryMultiSelect v-model="selectedCategories" :options="groups" />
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
    <div
      v-if="trend.series.length"
      class="mt-4 grid gap-3 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] xl:gap-5"
    >
      <div ref="chartPanel" class="min-w-0 scroll-mt-20">
        <p class="text-xs font-medium text-muted">
          表示中の{{ flow === "expense" ? "純支出" : "純収入" }}
        </p>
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
          :aria-label="`${byMerchant ? '取引先別' : 'カテゴリ別'}の月別${flowLabel}`"
        />
        <p v-else class="py-12 text-center text-sm text-muted">
          {{
            matching.length
              ? uiCopy.chooseVisible
              : "対象の取引先がありません。"
          }}
        </p>
        <p v-if="hasNegative" class="mt-1 text-xs text-muted">
          {{ flow === "expense" ? "返金" : "取消・減額" }}などで純{{
            flowLabel
          }}がマイナスの項目は0円より下に表示します。
        </p>
      </div>
      <div
        v-if="matching.length"
        class="min-w-0 border-t border-default pt-3 xl:border-t-0 xl:border-l xl:pt-0 xl:pl-5"
      >
        <div class="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h4 class="text-xs font-medium text-muted">
            {{ byMerchant ? "取引先別内訳" : "カテゴリ別内訳" }}（{{
              visible.length
            }}/{{ matching.length }}件表示）
          </h4>
          <div class="flex flex-wrap gap-2 text-xs">
            <button
              type="button"
              class="inline-flex min-h-9 items-center rounded px-1 text-primary underline underline-offset-4 xl:hidden"
              @click="chartPanel?.scrollIntoView({ block: 'start' })"
            >
              グラフへ
            </button>
            <button
              type="button"
              class="inline-flex min-h-9 items-center rounded px-1 text-primary underline underline-offset-4 hover:bg-muted/40"
              @click="setMatching(true)"
            >
              {{ uiCopy.showAll }}
            </button>
            <button
              type="button"
              class="inline-flex min-h-9 items-center rounded px-1 text-primary underline underline-offset-4 hover:bg-muted/40"
              @click="setMatching(false)"
            >
              {{ uiCopy.hideAll }}
            </button>
          </div>
        </div>
        <p v-if="proportions" class="mb-1 text-xs text-muted">
          構成比は非表示の項目も含めた、選択期間・対象カテゴリの全体に対する割合です。
        </p>
        <p v-else class="mb-1 text-xs text-muted">
          {{ uiCopy.noComposition }}
        </p>
        <div class="max-h-96 divide-y divide-default overflow-y-auto">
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
                <span class="mt-0.5 block text-muted"
                  >{{ entry.count }}件<span v-if="entry.refunds">
                    · {{ flow === "expense" ? "返金" : "減額" }}
                    {{ formatYen(entry.refunds) }}</span
                  ></span
                >
              </span>
              <span v-if="proportions" class="shrink-0 text-muted tabular-nums"
                >{{ proportions[entry.index] }}%</span
              >
              <span class="shrink-0 font-medium tabular-nums">{{
                formatYen(entry.total)
              }}</span>
            </label>
            <button
              type="button"
              class="flex min-h-11 shrink-0 items-center rounded-md px-2 py-2 text-primary underline underline-offset-4 hover:bg-elevated"
              :aria-label="`${entry.label}の${uiCopy.viewDetails}`"
              @click="
                emit('drill', {
                  name: `${flowLabel} · ${entry.label} · ${formatYen(entry.total)}`,
                  ids: entry.ids,
                  categoryKeys: (byMerchant
                    ? (selectedCategories ?? groups.map((group) => group.key))
                    : [entry.key]
                  ).map((key) => `${flow}:${key}`),
                })
              "
            >
              {{ uiCopy.viewDetails }}
            </button>
          </div>
        </div>
      </div>
    </div>
    <p v-else class="py-8 text-center text-sm text-muted">
      {{
        byMerchant && selectedCategories?.length === 0
          ? "カテゴリを選択してください。"
          : `この条件に該当する${flowLabel}はありません。`
      }}
    </p>
  </UCard>
</template>
