<script setup lang="ts">
import { categoryName, formatYen, type Transaction } from "../utils/ledger";
import {
  compare,
  type monthlyReport,
  type Range,
  rangeLabel,
} from "../utils/period";

const props = defineProps<{
  rows: Transaction[];
  range: Range;
  source: string;
  months: ReturnType<typeof monthlyReport>;
}>();
const percent = ref(false);
const changes = computed(() => compare(props.rows, props.range, props.source));
const colors = [
  "#528478",
  "#b66f59",
  "#537da1",
  "#bf933e",
  "#90759f",
  "#648eab",
  "#a15d7a",
  "#839352",
];
const palette = computed(() => {
  const map = new Map<string, string>();
  for (const month of props.months) {
    for (const entry of month.entries) {
      if (!map.has(entry.key))
        map.set(entry.key, colors[map.size % colors.length] ?? "");
    }
  }
  return map;
});
const bars = computed(() => {
  const data = props.months.map((month) => {
    const positive = month.entries.filter((c) => c.amount > 0);
    const negative = month.entries.filter((c) => c.amount < 0);
    const sum = (entries: typeof positive) =>
      entries.reduce((total, c) => total + Math.abs(c.amount), 0);
    return {
      ...month,
      positive,
      negative,
      up: sum(positive),
      down: sum(negative),
    };
  });
  const left = data.reduce((max, m) => Math.max(max, m.down), 0);
  const right = data.reduce((max, m) => Math.max(max, m.up), 0);
  return { data, left, scale: left + right || 1 };
});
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
  <UCard>
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h3 class="font-semibold">月別のカテゴリ別支出</h3>
      <div class="flex gap-1">
        <UButton
          :aria-pressed="!percent"
          :variant="percent ? 'ghost' : 'soft'"
          @click="percent = false"
          >金額</UButton
        >
        <UButton
          :aria-pressed="percent"
          :variant="percent ? 'soft' : 'ghost'"
          @click="percent = true"
          >構成比 100%</UButton
        >
      </div>
    </div>
    <p class="mt-1 text-xs text-muted">
      返金を差し引いた純支出。負のカテゴリは左側に表示します。月を開くと内訳を確認できます。
    </p>
    <ul class="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs">
      <li
        v-for="[ key, color ] in palette"
        :key="key"
        class="flex items-center gap-1 break-all"
      >
        <span
          class="size-3 shrink-0 rounded-sm"
          :style="{ background: color }"
        />{{ categoryName(key) }}
      </li>
    </ul>
    <div class="mt-3 divide-y divide-default">
      <details v-for="m in bars.data" :key="m.month" class="py-2 text-sm">
        <summary class="cursor-pointer">
          <span
            class="inline-flex w-[calc(100%-1.5rem)] justify-between gap-1 tabular-nums"
          >
            <span>{{ m.month }}</span>
            <span>{{ m.count ? formatYen(m.expense) : "記録なし" }}</span>
          </span>
          <span v-if="percent && !m.ratios" class="block text-xs text-muted"
            >構成比なし ·
            {{
              !m.count
                ? "記録なし"
                : m.expense <= 0
                  ? "純支出が0円以下"
                  : "負のカテゴリあり"
            }}</span
          >
          <span
            v-else-if="m.entries.length"
            aria-hidden="true"
            class="mt-1 flex h-4 bg-muted"
          >
            <span
              v-if="!percent && bars.left"
              class="flex justify-end border-r border-default"
              :style="{ width: `${(100 * bars.left) / bars.scale}%` }"
            >
              <span
                v-for="entry in m.negative"
                :key="entry.key"
                :style="{
                  width: `${(-100 * entry.amount) / bars.left}%`,
                  background: palette.get(entry.key),
                }"
              />
            </span>
            <span
              v-for="entry in m.positive"
              :key="entry.key"
              :style="{
                width: `${(100 * entry.amount) / (percent ? m.expense : bars.scale)}%`,
                background: palette.get(entry.key),
              }"
            />
          </span>
        </summary>
        <dl
          v-for="(entry, i) in m.entries"
          :key="entry.key"
          class="flex items-center gap-2 pt-2 text-xs"
        >
          <dt class="flex min-w-0 flex-1 items-center gap-2 break-all">
            <span
              class="size-3 shrink-0 rounded-sm"
              :style="{ background: palette.get(entry.key) }"
            />{{ entry.name }}
          </dt>
          <dd class="shrink-0 tabular-nums">{{ formatYen(entry.amount) }}</dd>
          <dd v-if="percent && m.ratios" class="w-14 text-right tabular-nums">
            {{ m.ratios[i] }}%
          </dd>
        </dl>
        <p v-if="!m.entries.length" class="text-xs text-muted">
          支出の記録なし
        </p>
      </details>
    </div>
  </UCard>
</template>
