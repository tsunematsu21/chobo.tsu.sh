<script setup lang="ts">
import { accountLabel } from "../utils/account-label";
import { isFlow, type Scope, targets } from "../utils/explore";
import type { Transaction } from "../utils/ledger";
import type { FilterField } from "../utils/transaction-filters";

const props = defineProps<{
  rows: Transaction[];
  options: string[];
  lineId: string;
  field: Exclude<FilterField, "period">;
}>();
const query = defineModel<Scope>({ required: true });

const selection = computed({
  get: () =>
    query.value.accounts === "all"
      ? []
      : targets(query.value.accounts, props.options),
  set: (value: string[]) => {
    query.value.accounts =
      value.length || isFlow(query.value.method) ? value : "all";
  },
});
function pathItems(paths: string[]) {
  return [...new Set(paths)].map((value) => ({
    value,
    label: accountLabel(value),
    description: value,
  }));
}
const accounts = computed(() =>
  pathItems([...props.options, ...selection.value]),
);
const sources = computed(() =>
  pathItems([...props.rows.flatMap((t) => t.sources), ...query.value.sources]),
);
const merchants = computed(() => {
  const list = new Map(props.rows.map((t) => [t.merchant, t.description]));
  for (const key of query.value.merchants)
    if (!list.has(key)) list.set(key, key);
  return [...list].map(([value, label]) => ({ value, label }));
});
const flow = computed(() => isFlow(query.value.method));

function bound(key: "min" | "max", event: Event) {
  const value = (event.target as HTMLInputElement).valueAsNumber;
  query.value[key] = Number.isFinite(value) ? Math.max(0, value) : undefined;
}
</script>
<template>
  <div
    v-if="field === 'accounts'"
    class="space-y-1"
    data-filter-field="accounts"
  >
    <p class="text-sm">{{ flow ? "対象口座" : "勘定科目" }}</p>
    <USelectMenu
      v-model="selection"
      :items="accounts"
      multiple
      value-key="value"
      :filter-fields="['label', 'description']"
      :search-input="{ placeholder: '勘定科目を検索' }"
      :aria-label="flow ? '対象口座' : '勘定科目'"
      :placeholder="flow ? '口座を選択' : 'すべての勘定科目'"
      class="w-full min-h-10"
    />
    <div class="flex flex-wrap gap-1">
      <button
        type="button"
        class="min-h-9 max-w-full break-all bg-elevated rounded-md px-2 py-1 text-xs hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary"
        v-for="a in selection"
        :key="a"
        :title="a"
        :aria-label="`${a}を外す`"
        @click="selection = selection.filter((v) => v !== a)"
      >
        {{ accountLabel(a) }} ×
      </button>
    </div>
    <p v-if="selection.length" class="text-xs text-muted">
      下位の勘定科目も含みます。
    </p>
  </div>
  <UFormField
    v-else-if="field === 'merchants'"
    label="取引先"
    class="grid gap-1 text-sm"
    data-filter-field="merchants"
  >
    <USelectMenu
      v-model="query.merchants"
      :items="merchants"
      value-key="value"
      multiple
      aria-label="取引先"
      placeholder="すべての取引先"
      :search-input="{ placeholder: '取引先を検索' }"
      class="w-full min-h-10"
    />
  </UFormField>
  <div
    v-else-if="field === 'minMax'"
    class="space-y-3"
    data-filter-field="minMax"
  >
    <p class="text-xs text-muted">
      {{ flow ? "取引ごとの口座増減" : "仕訳行の金額" }}（絶対値・円）
    </p>
    <div class="flex items-center gap-2">
      <UInput
        type="number"
        :min="0"
        class="min-w-0 flex-1"
        autocomplete="off"
        inputmode="numeric"
        aria-label="下限"
        placeholder="下限"
        :model-value="query.min"
        @input="bound('min', $event)"
      />〜<UInput
        type="number"
        :min="0"
        class="min-w-0 flex-1"
        autocomplete="off"
        inputmode="numeric"
        aria-label="上限"
        placeholder="上限"
        :model-value="query.max"
        @input="bound('max', $event)"
      />
    </div>
  </div>
  <div v-else-if="field === 'terms'" data-filter-field="terms">
    <SearchTerms
      :id="`memo-${lineId}`"
      v-model="query.terms"
      mode="all"
      label="摘要"
      placeholder="検索語を入力"
    />
  </div>
  <div
    v-else-if="field === 'sources'"
    data-filter-field="sources"
    class="space-y-1"
  >
    <p class="text-sm">支払・入金元</p>
    <USelectMenu
      v-model="query.sources"
      :items="sources"
      value-key="value"
      multiple
      aria-label="支払・入金元"
      placeholder="すべての支払・入金元"
      class="w-full min-h-10"
    />
    <p class="text-xs text-muted">
      選んだ支払・入金元を含む取引全体が対象です。
    </p>
  </div>
  <div v-else-if="field === 'unclassified'" data-filter-field="unclassified">
    <UCheckbox
      v-model="query.unclassified"
      label="未分類のみ"
      class="min-h-10 items-center"
    />
  </div>
</template>
