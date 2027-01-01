<script setup lang="ts">
import { isFlow, methods, type Scope } from "../utils/explore";
import type { Transaction } from "../utils/ledger";

defineProps<{
  rows: Transaction[];
  options: string[];
  lineId: string;
  filterOnly?: boolean;
}>();
const query = defineModel<Scope>({ required: true });

const primaryFields = ["accounts", "merchants"] as const;
const extraFields = ["minMax", "terms", "sources", "unclassified"] as const;
const flow = computed(() => isFlow(query.value.method));

const extra = computed(
  () =>
    query.value.terms.length ||
    query.value.sources.length ||
    query.value.min !== undefined ||
    query.value.max !== undefined ||
    query.value.unclassified,
);
const signDescription = computed(() =>
  query.value.reverse ? "貸方が正、借方が負" : "仕訳どおり借方が正、貸方が負",
);
const aggregationDescription = computed(() =>
  query.value.method === "running"
    ? "期間開始前も含め、各月末まで合計します。"
    : "対象期間の仕訳を合計します。",
);
const choices = Object.entries(methods).map(([value, label]) => ({
  value,
  label,
}));
</script>
<template>
  <div class="space-y-4 min-w-0">
    <QueryFilterField
      v-for="field in primaryFields"
      :key="field"
      v-model="query"
      :field="field"
      :line-id="lineId"
      :rows="rows"
      :options="options"
    />
    <details :open="!!extra">
      <summary class="text-sm cursor-pointer min-h-10 leading-10">
        その他の絞り込み<span v-if="extra" class="ml-2 text-xs text-primary"
          >設定あり</span
        >
      </summary>
      <div class="mt-3 space-y-3">
        <QueryFilterField
          v-for="field in extraFields"
          :key="field"
          v-model="query"
          :field="field"
          :line-id="lineId"
          :rows="rows"
          :options="options"
        />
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
        対象口座間の振替と期首残高を除外します。出金額は正で表示します。
      </p>
      <p v-else-if="query.method === 'count'" class="text-xs text-muted">
        仕訳が複数あっても1取引につき1件です。
      </p>
      <template v-else>
        <UCheckbox v-model="query.reverse" label="符号を反転" />
        <p class="text-xs text-muted">
          {{ signDescription + "。" + aggregationDescription }}
        </p>
      </template>
    </div>
  </div>
</template>
