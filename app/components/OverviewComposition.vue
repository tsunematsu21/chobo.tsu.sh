<script setup lang="ts">
import type { OverviewEntry } from "../utils/financial-overview";
import { formatYen } from "../utils/ledger";
import { shares } from "../utils/statements";

const props = defineProps<{ label: string; entries: OverviewEntry[] }>();
const emit = defineEmits<{ inspect: [key?: string] }>();
const nonzero = computed(() =>
  props.entries.filter((entry) => entry.amount !== 0),
);
const total = computed(() =>
  nonzero.value.reduce((n, entry) => n + entry.amount, 0),
);
const valid = computed(() => shares(nonzero.value) !== null);
const visible = computed(() => {
  const items = nonzero.value.slice(0, 4);
  const rest = nonzero.value.slice(4);
  if (rest.length)
    items.push({
      key: "other",
      label: `その他 ${rest.length}項目`,
      amount: rest.reduce((n, item) => n + item.amount, 0),
    });
  return items;
});
const ratios = computed(() => (valid.value ? shares(visible.value) : null));
const arcs = computed(() => {
  if (!valid.value) return [];
  let offset = 0;
  return visible.value.map((row, i) => {
    const portion = (row.amount / total.value) * 100;
    const item = { ...row, portion, offset, color: `var(--pie-tone-${i})` };
    offset += portion;
    return item;
  });
});
</script>
<template>
  <section class="ds-panel ds-composition">
    <div class="ds-report-heading">
      <h4 class="ds-panel-title">{{ label }}</h4>
      <DesignButton
        appearance="more"
        trailing-icon="i-lucide-chevron-right"
        @click="emit('inspect')"
        >すべて見る</DesignButton
      >
    </div>
    <template v-if="visible.length">
      <div class="ds-donut-layout" :class="{ 'ds-no-donut': !valid }">
        <svg
          v-if="valid"
          class="ds-donut"
          viewBox="0 0 120 120"
          aria-hidden="true"
        >
          <circle
            v-for="arc in arcs"
            :key="arc.key"
            cx="60"
            cy="60"
            r="43"
            pathLength="100"
            fill="none"
            :stroke="arc.color"
            stroke-width="20"
            :stroke-dasharray="`${arc.portion} ${100 - arc.portion}`"
            :stroke-dashoffset="-arc.offset"
            transform="rotate(-90 60 60)"
          />
          <text x="60" y="57" text-anchor="middle">合計</text>
          <text class="ds-donut-total" x="60" y="71" text-anchor="middle">
            {{ formatYen(total) }}
          </text>
        </svg>
        <p v-if="!valid" class="ds-note">
          負の金額、または合計が0円のため金額のみ表示しています。
        </p>
        <span class="sr-only">合計 {{ formatYen(total) }}</span>
        <ul class="ds-donut-legend">
          <li v-for="(row, i) in visible" :key="row.key">
            <button
              type="button"
              class="ds-donut-row"
              :class="{ 'ds-no-key': !valid }"
              @click="
                emit('inspect', row.key === 'other' ? undefined : row.key)
              "
            >
              <i
                v-if="valid"
                class="ds-pie-key"
                :style="{ background: `var(--pie-tone-${i})` }"
                aria-hidden="true"
              />
              <span class="ds-donut-label">{{ row.label }}</span>
              <span class="ds-donut-value"
                ><strong>{{ formatYen(row.amount) }}</strong
                ><small v-if="ratios">{{ ratios[i] }}%</small></span
              >
            </button>
          </li>
        </ul>
      </div>
    </template>
    <p v-else class="ds-note">対象の明細がありません。</p>
  </section>
</template>
