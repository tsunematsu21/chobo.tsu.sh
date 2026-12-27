<script setup lang="ts">
import { compactYen } from "../utils/ledger";

const props = defineProps<{
  history: (
    | { month: string; net: number }
    | { month: string; inflow: number; outflow: number }
  )[];
  cash?: boolean;
}>();
const data = computed(() => {
  const year = props.history[0]?.month.slice(0, 4);
  const singleYear = props.history.every((row) =>
    row.month.startsWith(year ?? ""),
  );
  return props.history.map((row) => ({
    net: "net" in row ? row.net : 0,
    inflow: "inflow" in row ? row.inflow : 0,
    outflow: "outflow" in row ? row.outflow : 0,
    label: singleYear ? `${Number(row.month.slice(5))}月` : row.month,
  }));
});
const empty = computed(() =>
  props.history.every((row) =>
    "net" in row ? !row.net : !row.inflow && !row.outflow,
  ),
);
</script>

<template>
  <p v-if="empty" class="py-6 text-center text-sm text-muted">
    {{ cash ? "この期間の入出金はありません。" : "純資産は全月で0円です。" }}
  </p>
  <UChart
    v-else
    :type="cash || data.length === 1 ? 'bar' : 'line'"
    :data="data"
    index="label"
    :categories="
      cash
        ? [
            { key: 'inflow', label: '入金' },
            { key: 'outflow', label: '出金' },
          ]
        : [{ key: 'net', label: '純資産' }]
    "
    :colors="
      cash
        ? ['var(--chobo-income)', 'var(--chobo-expense)']
        : ['var(--ui-primary)']
    "
    :height="230"
    :format="compactYen"
    :transition="false"
    :aria-label="cash ? '月別の入金と出金（円）' : '月末の帳簿上の純資産（円）'"
  />
</template>
