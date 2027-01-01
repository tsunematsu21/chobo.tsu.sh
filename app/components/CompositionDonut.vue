<script setup lang="ts">
import { formatYen } from "../utils/ledger";

const props = defineProps<{
  gradient: string;
  label: string;
  total: number;
  compact?: boolean;
}>();
const amount = computed(() =>
  props.compact && Math.abs(props.total) >= 10000
    ? `${new Intl.NumberFormat("ja-JP", {
        notation: "compact",
        maximumFractionDigits: 1,
      }).format(props.total)}円`
    : formatYen(props.total),
);
</script>
<template>
  <div
    aria-hidden="true"
    class="relative mx-auto mb-5 grid aspect-square w-52 max-w-full place-items-center rounded-full"
    :style="{ background: gradient }"
    :title="`${label} ${formatYen(total)}`"
  >
    <div
      class="grid size-[62%] place-content-center rounded-full bg-default px-2 text-center"
    >
      <span class="text-xs text-muted">{{ label }}</span>
      <span
        class="font-semibold tabular-nums"
        :class="compact ? 'whitespace-nowrap text-sm' : 'break-all text-lg'"
        >{{
          amount
        }}</span
      >
    </div>
  </div>
</template>
