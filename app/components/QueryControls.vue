<script setup lang="ts">
import { accountLabel } from "../utils/account-label";
import { isFlow, methods, type Scope, targets } from "../utils/explore";
import type { Transaction } from "../utils/ledger";

const props = defineProps<{
  rows: Transaction[];
  options: string[];
  lineId: string;
  filterOnly?: boolean;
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

const extra = computed(
  () =>
    query.value.terms.length ||
    query.value.sources.length ||
    query.value.min !== undefined ||
    query.value.max !== undefined ||
    query.value.unclassified,
);
const choices = Object.entries(methods).map(([value, label]) => ({
  value,
  label,
}));
function bound(key: "min" | "max", event: Event) {
  const value = (event.target as HTMLInputElement).valueAsNumber;
  query.value[key] = Number.isFinite(value) ? Math.max(0, value) : undefined;
}
</script>
<template>
  <div class="space-y-4 min-w-0">
    <div class="space-y-1" data-filter-field="accounts">
      <p class="text-sm">{{ flow ? "入出金を測る口座" : "勘定科目" }}</p>
      <USelectMenu
        v-model="selection"
        :items="accounts"
        multiple
        value-key="value"
        :filter-fields="['label', 'description']"
        :search-input="{ placeholder: '表示名・科目パスを検索' }"
        aria-label="勘定科目"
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
      <p class="text-xs text-muted">
        {{
          flow
            ? "対象口座を選択してください。"
            : "未選択はすべての勘定科目。子科目も含みます。"
        }}
      </p>
    </div>
    <UFormField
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
    <details :open="!!extra">
      <summary class="text-sm cursor-pointer min-h-10 leading-10">
        その他の絞り込み<span v-if="extra" class="ml-2 text-xs text-primary"
          >設定あり</span
        >
      </summary>
      <div class="mt-3 space-y-3">
        <p class="text-xs text-muted">
          {{
            flow ? "口座範囲の取引ごとの増減" : "仕訳行ごとの金額"
          }}（絶対値・円）
        </p>
        <div class="flex items-center gap-2" data-filter-field="minMax">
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
        <div data-filter-field="terms">
          <SearchTerms
            :id="`memo-${lineId}`"
            v-model="query.terms"
            mode="all"
            label="摘要にすべて含む"
            placeholder="語句を追加"
          />
        </div>
        <div data-filter-field="sources" class="space-y-1">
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
            {{
              filterOnly
                ? "選んだ支払・入金元を含む取引を表示します。"
                : "支払・入金元を含む取引から、上の対象科目だけを集計します。"
            }}
          </p>
        </div>
        <div data-filter-field="unclassified">
          <UCheckbox
            v-model="query.unclassified"
            label="未分類の取引のみ"
            class="min-h-10 items-center"
          />
        </div>
      </div>
    </details>
    <div v-if="!filterOnly" class="border-t border-default pt-4 space-y-2">
      <h3 class="font-semibold">集計</h3>
      <USelect
        v-model="query.method"
        :items="choices"
        aria-label="集計方法"
        class="w-full min-h-10"
      />
      <p v-if="flow" class="text-xs text-muted">
        選択科目の借方を入金、貸方を出金とし、対象内振替・期首残高を除外。出金のみの場合は支払額を正で表示します。
      </p>
      <p v-else-if="query.method === 'count'" class="text-xs text-muted">
        該当する仕訳が複数あっても取引ごとに1件。
      </p>
      <template v-else>
        <UCheckbox
          v-model="query.reverse"
          label="符号を反転（収入・負債を正に）"
        />
        <p class="text-xs text-muted">
          {{
            query.reverse
              ? "貸方が正、借方が負"
              : "仕訳どおり借方が正、貸方が負"
          }}。{{
            query.method === "running"
              ? "開始前も含め月末まで累積します。"
              : "対象期間の仕訳行を合計します。"
          }}
        </p>
      </template>
    </div>
  </div>
</template>
