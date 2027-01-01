<script setup lang="ts">
import type { OverviewEntry } from "../utils/financial-overview";
import { formatYen } from "../utils/ledger";

defineProps<{ label: string; entries: OverviewEntry[] }>();
const emit = defineEmits<{ inspect: [key?: string] }>();
</script>

<template>
  <section class="overview-panel min-w-0">
    <div class="flex items-center justify-between gap-2">
      <h4 class="text-sm font-semibold">{{ label }} 上位5件</h4>
      <UButton
        size="sm"
        variant="ghost"
        trailing-icon="i-lucide-chevron-right"
        @click="emit('inspect')"
        >すべて見る</UButton
      >
    </div>
    <ul v-if="entries.length" class="mt-2 divide-y divide-muted">
      <li v-for="(entry, index) in entries.slice(0, 5)" :key="entry.key">
        <button
          type="button"
          class="overview-rank-row flex w-full min-w-0 items-center gap-2 rounded-md px-2 py-2 text-left hover:bg-muted"
          @click="emit('inspect', entry.key)"
        >
          <span class="w-4 shrink-0 text-xs text-muted">{{ index + 1 }}</span>
          <span class="min-w-0 flex-1">
            <span class="block wrap-anywhere text-sm">{{ entry.label }}</span>
            <span
              class="mt-1 block h-1.5 overflow-hidden rounded-full bg-elevated"
            >
              <span
                class="block h-full rounded-full bg-primary"
                :style="{
                  width: `${(Math.abs(entry.amount) / Math.max(1, ...entries.slice(0, 5).map((row) => Math.abs(row.amount)))) * 100}%`,
                  backgroundColor:
                    entry.amount < 0 ? 'var(--chobo-expense)' : undefined,
                }"
              />
            </span>
          </span>
          <strong class="shrink-0 text-sm tabular-nums">{{
            formatYen(entry.amount)
          }}</strong>
          <UIcon
            name="i-lucide-chevron-right"
            class="size-4 shrink-0 text-muted"
            aria-hidden="true"
          />
        </button>
      </li>
    </ul>
    <p v-else class="py-5 text-center text-sm text-muted">
      対象の明細はありません。
    </p>
  </section>
</template>
