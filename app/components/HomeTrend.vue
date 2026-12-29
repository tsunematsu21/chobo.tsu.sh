<script setup lang="ts">
import { compactYen, formatYen } from "../utils/ledger";

type Month = { month: string; count: number; income: number; expense: number };
const props = defineProps<{ rows: Month[] }>();
const series = [
  { key: "income", label: "収入", color: "var(--chobo-income)" },
  { key: "expense", label: "支出", color: "var(--chobo-expense)" },
] as const;
const scale = computed(() => {
  const values = props.rows.flatMap((row) => [row.income, row.expense]);
  const max = Math.max(0, ...values);
  const min = Math.min(0, ...values);
  const percent = (amount: number) => (100 * amount) / (max - min || 1);
  return { max, min, zero: percent(-min), percent };
});
function description(row: Month) {
  return (
    row.month +
    (row.count
      ? ` 収入 ${formatYen(row.income)} 支出 ${formatYen(row.expense)}`
      : " 記録なし")
  );
}
</script>

<template>
  <article>
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h3 class="text-lg font-semibold text-highlighted">
        収支推移 <span class="text-xs font-normal text-muted">直近6か月</span>
      </h3>
      <div class="flex gap-3 text-xs">
        <span
          v-for="item in series"
          :key="item.key"
          class="flex items-center gap-1.5"
          ><span
            class="size-2.5 rounded-sm"
            :style="{ background: item.color }"
          />{{ item.label }}</span
        >
      </div>
    </div>
    <div class="mt-6 flex flex-1 gap-1 pb-8 text-xs text-muted">
      <div class="relative mr-1 grid text-right">
        <span v-if="scale.max" class="self-start">{{
          compactYen(scale.max)
        }}</span>
        <span v-if="scale.min" class="self-end">{{
          compactYen(scale.min)
        }}</span>
        <span v-if="!scale.min" class="self-end">0</span>
      </div>
      <div class="relative flex min-h-40 flex-1 border-y border-default">
        <div
          class="absolute w-full border-t border-dashed border-default top-1/2"
        />
        <div
          class="absolute w-full border-t border-accented"
          :style="{ bottom: `${scale.zero}%` }"
        />
        <div
          v-for="row in rows"
          :key="row.month"
          class="relative flex flex-1 justify-center gap-1 last:bg-primary/5 last:font-semibold last:text-primary"
          role="img"
          :aria-label="description(row)"
          :title="description(row)"
        >
          <template v-if="row.count">
            <div
              v-for="item in series"
              :key="item.key"
              class="relative w-1/4 max-w-6"
            >
              <div
                class="absolute w-full"
                :class="row[item.key] < 0 ? 'rounded-b' : 'rounded-t'"
                :style="{
                  background: item.color,
                  bottom: `${scale.zero + scale.percent(Math.min(0, row[item.key]))}%`,
                  height: `${scale.percent(Math.abs(row[item.key]))}%`,
                }"
              />
            </div>
          </template>
          <span
            v-else
            class="absolute top-1/3 text-center text-[10px] leading-tight"
            >記録<br>なし</span
          >
          <span class="absolute top-full mt-3"
            >{{ Number(row.month.slice(5)) }}月</span
          >
        </div>
      </div>
    </div>
  </article>
</template>
