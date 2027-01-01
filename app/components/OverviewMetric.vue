<script setup lang="ts">
import { formatYen } from "../utils/ledger";

defineProps<{ label: string; value: number; selected?: boolean }>();
</script>
<template>
  <button
    type="button"
    class="ds-metric"
    :aria-pressed="selected"
    :title="`${label} ${formatYen(value)}`"
  >
    <span>{{ label }}</span>
    <strong>{{ formatYen(value) }}</strong>
  </button>
</template>
