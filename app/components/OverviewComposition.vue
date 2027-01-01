<script setup lang="ts">
import { compositionColor, compositionGradient } from "../utils/composition";
import type { OverviewEntry } from "../utils/financial-overview";
import { formatYen } from "../utils/ledger";
import { shares } from "../utils/statements";

const props = defineProps<{ label: string; entries: OverviewEntry[] }>();
const emit = defineEmits<{ inspect: [] }>();
const nonzero = computed(() =>
  props.entries.filter((item) => item.amount !== 0),
);
const total = computed(() => nonzero.value.reduce((n, r) => n + r.amount, 0));
const valid = computed(() => shares(nonzero.value) !== null);
const visible = computed(() => {
  const items = nonzero.value.slice(0, 4);
  const rest = nonzero.value.slice(4);
  if (rest.length)
    items.push({
      key: "other",
      label: "その他",
      amount: rest.reduce((n, item) => n + item.amount, 0),
    });
  return items;
});
const gradient = computed(() =>
  valid.value ? compositionGradient(visible.value) : null,
);
const ratios = computed(() => (valid.value ? shares(visible.value) : null));
</script>

<template>
  <section class="overview-panel min-w-0">
    <div class="flex items-center justify-between gap-2">
      <h4 class="text-sm font-semibold">{{ label }}</h4>
      <UButton
        size="sm"
        variant="ghost"
        trailing-icon="i-lucide-chevron-right"
        @click="emit('inspect')"
        >すべて見る</UButton
      >
    </div>
    <template v-if="visible.length">
      <span class="sr-only">合計 {{ formatYen(total) }}</span>
      <CompositionDonut
        v-if="gradient"
        :gradient="gradient"
        label="合計"
        :total="total"
        compact
        class="overview-donut mt-2"
      />
      <p v-else class="my-3 text-xs text-muted">
        負の金額、または合計が0円のため金額のみ表示しています。
      </p>
      <ul class="space-y-2 text-sm">
        <li
          v-for="(row, i) in visible"
          :key="row.key"
          class="flex min-w-0 items-center gap-2"
        >
          <span
            v-if="gradient"
            aria-hidden="true"
            class="size-2.5 shrink-0 rounded-sm"
            :style="{ backgroundColor: compositionColor(i) }"
          />
          <span class="min-w-0 flex-1 wrap-anywhere">{{ row.label }}</span>
          <span class="shrink-0 text-right tabular-nums">
            <strong class="block">{{ formatYen(row.amount) }}</strong>
            <small v-if="ratios" class="text-muted">{{ ratios[i] }}%</small>
          </span>
        </li>
      </ul>
    </template>
    <p v-else class="py-5 text-center text-sm text-muted">
      対象の明細はありません。
    </p>
  </section>
</template>
