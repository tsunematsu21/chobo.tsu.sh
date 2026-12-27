<script setup lang="ts">
import { formatYen, type Transaction } from "../utils/ledger";
import { compare, type Range, rangeLabel } from "../utils/period";

const props = defineProps<{
  rows: Transaction[];
  range: Range;
  source: string;
}>();
const changes = computed(() => compare(props.rows, props.range, props.source));
const difference = (amount: number) =>
  amount > 0 ? `+${formatYen(amount)}` : formatYen(amount);
</script>
<template>
  <UCard>
    <h3 class="font-semibold">期間比較 · 差額</h3>
    <p class="mt-1 text-xs text-muted">
      選択期間から比較期間を引いた金額です。各月に対象取引があっても、記録の網羅性は不明です。
    </p>
    <div class="mt-4 grid gap-4 sm:grid-cols-2">
      <section
        v-for="(change, i) in changes"
        :key="i"
        class="min-w-0 rounded-xl bg-muted/40 p-3 text-sm"
      >
        <h4 class="font-medium">
          {{ i === 0 ? "直前の同じ月数" : "前年同期" }}
        </h4>
        <p class="text-xs text-muted">{{ rangeLabel(change.period) }}</p>
        <template v-if="change.differences">
          <dl class="mt-2 tabular-nums">
            <div class="flex justify-between">
              <dt>収入</dt>
              <dd>{{ difference(change.income) }}</dd>
            </div>
            <div class="flex justify-between">
              <dt>支出</dt>
              <dd>{{ difference(change.expense) }}</dd>
            </div>
            <div class="flex justify-between font-semibold">
              <dt>収支</dt>
              <dd>{{ difference(change.net) }}</dd>
            </div>
          </dl>
          <details v-if="change.differences.length" class="mt-2">
            <summary class="cursor-pointer text-primary">
              カテゴリ別の支出差額
            </summary>
            <dl
              v-for="entry in change.differences"
              :key="entry.key"
              class="flex justify-between gap-2 py-1"
            >
              <dt class="break-all">{{ entry.name }}</dt>
              <dd class="shrink-0">{{ difference(entry.amount) }}</dd>
            </dl>
          </details>
        </template>
        <p v-else class="mt-2 text-muted">
          比較不可 · 選択期間または比較期間に記録のない月があります。
        </p>
      </section>
    </div>
  </UCard>
</template>
