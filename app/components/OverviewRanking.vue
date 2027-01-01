<script setup lang="ts">
import type { OverviewEntry } from "../utils/financial-overview";
import { formatYen } from "../utils/ledger";

defineProps<{ label: string; entries: OverviewEntry[] }>();
const emit = defineEmits<{ inspect: [key?: string] }>();
</script>

<template>
  <section class="ds-panel">
    <div class="ds-report-heading">
      <h4 class="ds-panel-title">{{ label }} 上位5件</h4>
      <DesignButton
        appearance="more"
        trailing-icon="i-lucide-chevron-right"
        @click="emit('inspect')"
        >すべて見る</DesignButton
      >
    </div>
    <ul v-if="entries.length" class="ds-ranking">
      <li v-for="(entry, index) in entries.slice(0, 5)" :key="entry.key">
        <button
          type="button"
          class="ds-rank-row"
          @click="emit('inspect', entry.key)"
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
                  width: `${(Math.abs(entry.amount) / Math.max(1, ...entries.slice(0, 5).map((row) => Math.abs(row.amount)))) * 100}%`,
                  backgroundColor:
                    entry.amount < 0 ? 'var(--chart-negative)' : undefined,
                }"
              />
            </span>
          </span>
          <strong class="shrink-0 ds-text-sm tabular-nums">{{
            formatYen(entry.amount)
          }}</strong>
          <UIcon
            name="i-lucide-chevron-right"
            class="ds-icon ds-filter-chevron ds-muted"
            aria-hidden="true"
          />
        </button>
      </li>
    </ul>
    <p v-else class="ds-empty">対象の明細はありません。</p>
  </section>
</template>
