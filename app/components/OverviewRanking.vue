<script setup lang="ts">
import type { OverviewEntry } from "../utils/financial-overview";
import { formatYen } from "../utils/ledger";

const props = defineProps<{
  label: string;
  entries: OverviewEntry[];
  all?: boolean;
}>();
const inspection = useChartInspection();
const { selected } = inspection;
watch(() => props.entries, inspection.clear);
const visible = computed(() =>
  props.all ? props.entries : props.entries.slice(0, 5),
);
const max = computed(() =>
  Math.max(1, ...visible.value.map((r) => Math.abs(r.amount))),
);
const emit = defineEmits<{ inspect: [key?: string] }>();
</script>

<template>
  <section class="ds-panel">
    <div class="ds-report-heading">
      <h4 class="ds-panel-title">{{ label }}{{ all ? "" : " 上位5件" }}</h4>
      <DesignButton
        appearance="more"
        trailing-icon="i-lucide-chevron-right"
        @click="emit('inspect', selected)"
        >{{
          selected ? "内訳を見る" : "すべて見る"
        }}</DesignButton
      >
    </div>
    <ul v-if="entries.length" class="ds-ranking">
      <li v-for="(entry, index) in visible" :key="entry.key">
        <button
          type="button"
          class="ds-rank-row"
          @click="inspection.toggle(entry.key)"
          :aria-pressed="selected === entry.key"
        >
          <span class="ds-rank-number">{{ index + 1 }}</span>
          <span class="ds-rank-label">
            <span class="block wrap-anywhere ds-text-sm">{{
              entry.label
            }}</span>
            <span class="ds-rank-track">
              <span
                class="ds-rank-fill"
                :style="{
                  width: `${(Math.abs(entry.amount) / max) * 100}%`,
                  backgroundColor:
                    entry.amount < 0 ? 'var(--chart-negative)' : undefined,
                }"
              />
            </span>
          </span>
          <strong class="shrink-0 ds-text-sm tabular-nums">{{
            formatYen(entry.amount)
          }}</strong>
        </button>
      </li>
    </ul>
    <p v-else class="ds-empty">明細なし</p>
  </section>
</template>
