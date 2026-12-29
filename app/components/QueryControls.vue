<script setup lang="ts">
import { charts, type Display, groups, metrics } from "../utils/query";

const labels = { metric: "指標", group: "まとめ方", chart: "表示形式" };
const fields = ["metric", "group", "chart"] as const;
const options = { metric: metrics, group: groups, chart: charts };
defineProps<{ shareable: boolean }>();
const display = defineModel<Display>({ required: true });
function update(key: keyof Display, value: string) {
  const next = { ...display.value, [key]: value };
  if (next.metric === "count" && next.group === "category")
    next.group = "month";
  if (next.group !== "month" && next.chart === "line") next.chart = "bar";
  display.value = next;
}
</script>
<template>
  <div class="grid grid-cols-3 gap-2 text-xs text-muted">
    <label v-for="field in fields" :key="field" class="grid min-w-0 gap-1">
      {{ labels[field] }}
      <select
        :value="display[field]"
        :aria-label="labels[field]"
        class="min-h-11 w-full min-w-0 rounded-lg border border-default bg-default px-1 text-sm text-default sm:px-3"
        @change="update(field, ($event.target as HTMLSelectElement).value)"
      >
        <option
          v-for="(label, key) in options[field]"
          :key="key"
          :value="key"
          :disabled="
            (key === 'category' && display.metric === 'count') ||
            (key === 'line' && display.group !== 'month') ||
            (key === 'pie' && !shareable)
          "
        >
          {{ label }}
        </option>
      </select>
    </label>
  </div>
</template>
