<script setup lang="ts">
import type { Analysis } from "../composables/useDashboard";
import { accountLabels } from "../utils/account-label";
import { analyze, isBalance, isCash } from "../utils/analysis";
import { type Transaction, transactionCategoryOptions } from "../utils/ledger";
import { type Range, rangeLabel } from "../utils/period";

const props = defineProps<{
  rows: Transaction[];
  widget: Analysis;
  range: Range;
}>();
const query = computed(() => ({ ...props.widget.query, range: props.range }));
const result = computed(() =>
  analyze(props.rows, query.value, props.widget.display),
);
const conditions = computed(() => {
  const q = query.value;
  if (isBalance(props.widget.display.metric)) return "月末までの累計";
  if (isCash(props.widget.display.metric))
    return q.sources === null
      ? "現金・預金"
      : q.sources.map(accountLabels(q.sources)).join("、") || "対象口座なし";
  const categories = new Map(
    transactionCategoryOptions(props.rows).map((c) => [c.key, c.label]),
  );
  const label = accountLabels(q.sources ?? []);
  return (
    [
      q.flow === "expense" ? "支出のみ" : q.flow === "income" ? "収入のみ" : "",
      q.categories?.map((k) => categories.get(k) ?? k).join("、") ?? "",
      q.sources?.map(label).join("、") ?? "",
      q.merchant ? `取引先：${q.merchant}` : "",
      ...q.terms.map((term) => `検索：${term}`),
      q.unclassified ? "未分類のみ" : "",
    ]
      .filter(Boolean)
      .join(" / ") || "絞り込みなし"
  );
});
</script>
<template>
  <div>
    <p class="mb-3 break-all text-xs leading-relaxed text-muted">
      {{ widget.followMonth ? "表示月 · " : "" }}{{
        range.all ? "全期間 · " : ""
      }}{{ rangeLabel({ ...range, all: false }) }} ·
      {{ conditions }}
    </p>
    <QueryResult embedded :result="result" :display="widget.display" />
  </div>
</template>
