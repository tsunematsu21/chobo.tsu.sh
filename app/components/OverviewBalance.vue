<script setup lang="ts">
import { formatYen } from "../utils/ledger";

const props = defineProps<{
  assets: number;
  liabilities: number;
  net: number;
}>();
const emit = defineEmits<{ inspect: [key: "positive" | "negative" | "net"] }>();
const inspection = useChartInspection();
const { selected, active } = inspection;
watch(() => [props.assets, props.liabilities, props.net], inspection.clear);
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
    <div class="ds-report-heading">
      <h4 class="ds-panel-title">資産・負債のバランス</h4>
      <DesignButton
        appearance="more"
        trailing-icon="i-lucide-chevron-right"
        @click="
          emit(
            'inspect',
            (selected as 'positive' | 'negative' | 'net' | undefined) ?? 'net',
          )
        "
        >{{
          selected ? "内訳を見る" : "すべて見る"
        }}</DesignButton
      >
    </div>
    <div v-if="valid" class="ds-balance-diagram">
      <div v-for="(column, i) in bars" :key="i" class="ds-balance-side">
        <button
          v-for="bar in column"
          :key="bar.key"
          type="button"
          class="ds-balance-bar"
          :data-series="bar.key"
          :style="{ height: `${(bar.amount / assets) * 100}%` }"
          :aria-label="`${bar.label} ${formatYen(bar.amount)}`"
          @click="inspection.toggle(bar.key)"
          :aria-pressed="selected === bar.key"
          :class="{
            'is-inspected': active === bar.key || selected === bar.key,
          }"
          @pointerenter="inspection.preview(bar.key, $event)"
          @pointerleave="inspection.leave(bar.key)"
          @focus="inspection.focus(bar.key)"
          @blur="inspection.blur(bar.key)"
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
      負の残高または資産0円のため、図を表示できません。
    </p>
    <div class="ds-balance-legend">
      <span v-if="!valid"
        >資産
        <strong class="ds-text">{{ formatYen(assets) }}</strong></span
      >
      <span v-if="!valid || liabilities / assets < 0.23"
        >負債
        <strong class="ds-text">{{ formatYen(liabilities) }}</strong></span
      >
      <span v-if="!valid || net / assets < 0.23"
        >純資産 <strong class="ds-text">{{ formatYen(net) }}</strong></span
      >
    </div>
  </section>
</template>
