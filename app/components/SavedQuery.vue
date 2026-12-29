<script setup lang="ts">
import type { Widget } from "../composables/useDashboard";

import { conditionLabel, type Drill, runQuery } from "../utils/explore";
import type { Transaction } from "../utils/ledger";
import type { Range } from "../utils/period";

const props = defineProps<{
  widget: Widget;
  large?: boolean;
  rows: Transaction[];
  options: string[];
  range: Range;
}>();
const emit = defineEmits<{ drill: [key?: Drill] }>();
const result = computed(() =>
  runQuery(props.rows, props.range, props.widget.query, props.options),
);
const summary = computed(() =>
  conditionLabel(props.widget.query, props.range, props.options),
);
</script>
<template>
  <p class="mb-3 text-xs text-muted break-all leading-relaxed">{{ summary }}</p>
  <QueryResult
    :config="widget"
    :large="large"
    :result="result"
    @drill="emit('drill', $event)"
  />
</template>
