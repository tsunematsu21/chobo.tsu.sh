<script setup lang="ts">
import type { Widget } from "../composables/useDashboard";

import type { Drill } from "../utils/explore";
import type { Transaction } from "../utils/ledger";
import type { Range } from "../utils/period";
import { rangeLabel } from "../utils/period";
import { describe, evaluateWidget } from "../utils/series";

const props = defineProps<{
  widget: Widget;
  large?: boolean;
  rows: Transaction[];
  options: string[];
  range: Range;
}>();
const emit = defineEmits<{ drill: [key?: Drill] }>();
const result = computed(() =>
  evaluateWidget(props.rows, props.range, props.widget, props.options),
);
const summary = computed(() => rangeLabel(props.range));
</script>
<template>
  <p
    :title="describe(widget, range, options)"
    class="mb-3 text-xs text-muted break-all leading-relaxed"
  >
    {{ summary }}
  </p>
  <QueryResult
    :config="widget"
    :large="large"
    :result="result"
    @drill="emit('drill', $event)"
  />
</template>
