<script setup lang="ts">
import { formatYen } from "../utils/ledger";

const props = defineProps<{
  assets: number;
  liabilities: number;
  net: number;
}>();
const emit = defineEmits<{ inspect: [key: "positive" | "negative" | "net"] }>();
const valid = computed(
  () => props.assets > 0 && props.liabilities >= 0 && props.net >= 0,
);
const bars = computed(() =>
  [
    [{ key: "positive" as const, label: "資産", amount: props.assets }],
    [
      { key: "negative" as const, label: "負債", amount: props.liabilities },
      { key: "net" as const, label: "純資産", amount: props.net },
    ],
  ].map((column) => column.filter((item) => item.amount > 0)),
);
</script>

<template>
  <section class="overview-panel">
    <h4 class="mb-3 text-sm font-semibold">資産・負債のバランス</h4>
    <div v-if="valid" class="grid grid-cols-2 gap-2">
      <div
        v-for="(column, i) in bars"
        :key="i"
        class="flex h-44 min-w-0 flex-col overflow-hidden rounded-md"
      >
        <button
          v-for="bar in column"
          :key="bar.key"
          type="button"
          class="overview-balance-bar flex min-h-0 flex-col items-center justify-center"
          :data-series="bar.key"
          :style="{ height: `${(bar.amount / assets) * 100}%` }"
          :aria-label="`${bar.label} ${formatYen(bar.amount)}の分析を見る`"
          @click="emit('inspect', bar.key)"
        >
          <template v-if="bar.amount / assets >= 0.26">
            <span class="text-xs">{{ bar.label }}</span>
            <strong class="max-w-full break-all text-sm tabular-nums">{{
              formatYen(bar.amount)
            }}</strong>
          </template>
        </button>
      </div>
    </div>
    <p v-else class="py-8 text-center text-sm text-muted">
      負の残高または資産0円のため、構成図は表示しません。
    </p>
    <div
      class="mt-3 flex flex-wrap justify-between gap-2 text-xs text-muted tabular-nums"
    >
      <span
        >資産
        <strong class="text-default">{{ formatYen(assets) }}</strong></span
      >
      <span
        >負債
        <strong class="text-default">{{ formatYen(liabilities) }}</strong></span
      >
      <span
        >純資産 <strong class="text-default">{{ formatYen(net) }}</strong></span
      >
    </div>
    <p class="mt-2 text-xs text-muted">資産 − 負債 ＝ 純資産</p>
  </section>
</template>

<style scoped>
.overview-balance-bar[data-series="positive"] {
  --balance-series: var(--chobo-income);
}
.overview-balance-bar[data-series="negative"] {
  --balance-series: var(--chobo-expense);
}
.overview-balance-bar[data-series="net"] {
  --balance-series: var(--ui-primary);
}
.overview-balance-bar {
  --balance-fill: color-mix(in srgb, var(--balance-series) 70%, var(--ui-text));
  background-color: var(--balance-fill);
  color: var(--ui-text-inverted);
}

@media (hover: hover) and (pointer: fine) {
  .overview-balance-bar:hover {
    background-color: color-mix(
      in srgb,
      var(--balance-fill),
      var(--ui-text) 6%
    );
  }
}
.overview-balance-bar:focus-visible {
  outline: 2px solid var(--ui-text-inverted);
  outline-offset: -2px;
}
:global(.dark) .overview-balance-bar {
  --balance-fill: var(--balance-series);
}
</style>
