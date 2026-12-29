<script setup lang="ts">
import { accountLabel } from "../utils/account-label";
import {
  type Criteria,
  groupOptions,
  groupReason,
  isFlow,
  methods,
  type Subgroup,
  subgroupReason,
  subgroups,
  targets,
} from "../utils/explore";
import type { Transaction } from "../utils/ledger";
import { defaults, type Range } from "../utils/period";

const props = defineProps<{ rows: Transaction[]; options: string[] }>();
const query = defineModel<Criteria>({ required: true });
const range = defineModel<Range>("range", { required: true });
const limits = computed(() => defaults(props.rows));
const selection = computed({
  get: () => targets(query.value.accounts, props.options),
  set: (value: string[]) => {
    query.value.accounts = value;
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
function choice(value: string, label: string, reason: string) {
  return {
    value,
    label: reason ? `${label}（利用不可）` : label,
    disabled: !!reason,
  };
}
const grouping = computed(() =>
  Object.entries(groupOptions).map(([value, label]) =>
    choice(value, label, groupReason(query.value, value as Criteria["group"])),
  ),
);
const secondary = computed(() =>
  Object.entries(subgroups).map(([value, label]) =>
    choice(value, label, subgroupReason(query.value, value as Subgroup)),
  ),
);
function bound(key: "min" | "max", event: Event) {
  const value = (event.target as HTMLInputElement).valueAsNumber;
  query.value[key] = Number.isFinite(value) ? Math.max(0, value) : undefined;
}
</script>
<template>
  <div class="space-y-4 min-w-0">
    <h3 class="font-semibold">1　対象</h3>
    <PeriodFilter v-model:range="range" :limits="limits" />
    <div class="space-y-1">
      <p class="text-sm">{{ flow ? "入出金を測る口座" : "勘定科目" }}</p>
      <USelectMenu
        v-model="selection"
        :items="accounts"
        multiple
        value-key="value"
        :filter-fields="['label', 'description']"
        :search-input="{ placeholder: '表示名・科目パスを検索' }"
        aria-label="勘定科目"
        placeholder="科目を選択"
        class="w-full min-h-10"
      />
      <div class="flex flex-wrap gap-1">
        <button
          type="button"
          class="max-w-full break-all bg-elevated rounded-md px-2 py-1 text-xs"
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
        子科目を含みます。同じ欄は「いずれか」、異なる欄は「すべて一致」。
      </p>
    </div>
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
    <details :open="!!extra">
      <summary class="text-sm cursor-pointer">金額・摘要・支払元など</summary>
      <div class="mt-3 space-y-3">
        <p class="text-xs text-muted">
          {{
            flow ? "口座範囲の取引ごとの増減" : "仕訳行ごとの金額"
          }}（絶対値・円）
        </p>
        <div class="flex items-center gap-2">
          <UInput
            type="number"
            :min="0"
            aria-label="下限"
            placeholder="下限"
            :model-value="query.min"
            @input="bound('min', $event)"
          />〜<UInput
            type="number"
            :min="0"
            aria-label="上限"
            placeholder="上限"
            :model-value="query.max"
            @input="bound('max', $event)"
          />
        </div>
        <SearchTerms
          id="memo"
          v-model="query.terms"
          mode="all"
          label="摘要にすべて含む"
          placeholder="語句を追加"
        />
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
          支払・入金元を含む取引から、上の対象科目だけを集計します。
        </p>
        <UCheckbox v-model="query.unclassified" label="未分類の取引のみ" />
      </div>
    </details>
    <div class="border-t border-default pt-4 space-y-2">
      <h3 class="font-semibold">2　集計</h3>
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
    <div class="border-t border-default pt-4 space-y-2">
      <h3 class="font-semibold">3　グループ化</h3>
      <USelect
        v-model="query.group"
        :items="grouping"
        aria-label="グループ化"
        class="w-full min-h-10"
      />
      <p class="text-sm">第2軸（任意）</p>
      <USelect
        v-model="query.subgroup"
        aria-label="第2軸"
        :items="secondary"
        class="w-full min-h-10"
      />
      <p class="text-xs text-muted">{{ subgroupReason(query, "account") }}</p>
    </div>
  </div>
</template>
