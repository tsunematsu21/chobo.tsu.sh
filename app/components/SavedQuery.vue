<script setup lang="ts">
import type { Widget } from "../composables/useDashboard";

import { title } from "../utils/explore";
import type { Transaction } from "../utils/ledger";
import type { Range } from "../utils/period";
import { rangeLabel } from "../utils/period";
import { evaluateWidget } from "../utils/series";

const props = defineProps<{
  widget: Widget;
  large?: boolean;
  rows: Transaction[];
  options: string[];
  range: Range;
}>();
const result = computed(() =>
  evaluateWidget(props.rows, props.range, props.widget, props.options),
);
const summary = computed(() => rangeLabel(props.range));
const hideTotalLabel = computed(() => {
  const total = result.value.totals[0];
  if (result.value.totals.length !== 1 || !total) return false;
  const name = title(props.widget);
  return name === total.label || name.startsWith(`${total.label} · `);
});
</script>
<template>
  <p v-if="large" class="mb-3 text-xs text-muted break-all leading-relaxed">
    {{ summary }}
  </p>
  <QueryResult
    :config="widget"
    :large="large"
    :result="result"
    :drillable="false"
    :hide-total-label="hideTotalLabel"
  />
</template>
