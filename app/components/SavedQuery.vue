<script setup lang="ts">
import type { Widget } from "../composables/useDashboard";
import { accountLabel } from "../utils/account-label";
import { runQuery, targets } from "../utils/explore";
import type { Transaction } from "../utils/ledger";
import { type Range, rangeLabel } from "../utils/period";

const props = defineProps<{
  widget: Widget;
  rows: Transaction[];
  options: string[];
  range: Range;
}>();
const emit = defineEmits<{ drill: [key?: string] }>();
const result = computed(() =>
  runQuery(props.rows, props.range, props.widget.query, props.options),
);
const summary = computed(() => {
  const q = props.widget.query;
  return [
    rangeLabel(props.range),
    targets(q.accounts, props.options)
      .map((a) => accountLabel(a))
      .join("、") || "対象なし",
    ...q.merchants,
    ...q.terms,
    q.min !== undefined ? `${q.min}円以上` : "",
    q.max !== undefined ? `${q.max}円以下` : "",
    q.reverse && (q.method === "sum" || q.method === "running")
      ? "貸方を正"
      : "",
    ...q.sources.map((a) => accountLabel(a)),
    q.unclassified ? "未分類" : "",
  ]
    .filter(Boolean)
    .join(" / ");
});
</script>
<template>
  <p class="mb-3 text-xs text-muted break-all leading-relaxed">{{ summary }}</p>
  <QueryResult
    :config="widget"
    :result="result"
    @drill="emit('drill', $event)"
  />
</template>
