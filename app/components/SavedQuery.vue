<script setup lang="ts">
import type { Widget } from "../composables/useDashboard";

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
  />
</template>
