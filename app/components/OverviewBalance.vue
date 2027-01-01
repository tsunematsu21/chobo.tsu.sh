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
  <section class="ds-panel">
    <h4 class="ds-panel-title">資産・負債のバランス</h4>
    <div v-if="valid" class="ds-balance-diagram">
      <div v-for="(column, i) in bars" :key="i" class="ds-balance-side">
        <button
          v-for="bar in column"
          :key="bar.key"
          type="button"
          class="ds-balance-bar"
          :data-series="bar.key"
          :style="{ height: `${(bar.amount / assets) * 100}%` }"
          :aria-label="`${bar.label} ${formatYen(bar.amount)}の分析を見る`"
          @click="emit('inspect', bar.key)"
        >
          <template v-if="bar.amount / assets >= 0.23">
            <span class="ds-text-xs">{{ bar.label }}</span>
            <strong class="max-w-full break-all ds-text-sm tabular-nums">{{
              formatYen(bar.amount)
            }}</strong>
          </template>
        </button>
      </div>
    </div>
    <p v-else class="ds-empty">
      負の残高または資産0円のため、構成図は表示しません。
    </p>
    <div class="ds-balance-legend">
      <span
        >資産
        <strong class="ds-text">{{ formatYen(assets) }}</strong></span
      >
      <span
        >負債
        <strong class="ds-text">{{ formatYen(liabilities) }}</strong></span
      >
      <span>純資産 <strong class="ds-text">{{ formatYen(net) }}</strong></span>
    </div>
    <p class="ds-note">資産 − 負債 ＝ 純資産</p>
  </section>
</template>
