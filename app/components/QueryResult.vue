<script setup lang="ts">
import { compositionColor, compositionGradient } from "../utils/composition";
import {
  chartReason,
  type Definition,
  methods,
  type runQuery,
} from "../utils/explore";
import { formatYen } from "../utils/ledger";

const props = defineProps<{
  result: ReturnType<typeof runQuery>;
  config: Definition;
}>();
const emit = defineEmits<{ drill: [key?: string] }>();
const reason = computed(() =>
  chartReason(props.config.query, props.config.chart, props.result.points),
);
const chart = computed(() => (reason.value ? "number" : props.config.chart));
const format = (n: number) =>
  props.config.query.method === "count" ? `${n}件` : formatYen(n);
const scale = computed(() => {
  const values = props.result.points.map((p) => p.value ?? 0);
  const min = values.reduce((a, b) => Math.min(a, b), 0);
  const max = values.reduce((a, b) => Math.max(a, b), 0);
  const pos = (n: number) => (100 * (n - min)) / (max - min || 1);
  return { pos, zero: pos(0) };
});
const pie = computed(() =>
  chart.value === "pie"
    ? compositionGradient(
        props.result.points.map((p) => ({ amount: p.value ?? 0 })),
      )
    : null,
);
const months = computed(() =>
  props.result.points.map((p, i) => {
    const y = p.value === null ? null : 110 - scale.value.pos(p.value);
    const prev = props.result.points[i - 1]?.value;
    return {
      ...p,
      x: i * 84 + 42,
      y,
      previous: prev == null ? null : 110 - scale.value.pos(prev),
    };
  }),
);
</script>
<template>
  <div class="min-w-0 tabular-nums">
    <button
      type="button"
      class="flex items-baseline flex-wrap gap-3 text-left hover:text-primary"
      @click="emit('drill')"
    >
      <span class="text-sm text-muted">{{
        config.query.method === "running"
          ? "期末累計"
          : methods[config.query.method]
      }}</span>
      <strong
        v-if="result.total !== null"
        class="text-2xl tracking-tight break-all"
        >{{
          format(result.total)
        }}</strong
      >
      <span v-else class="text-sm">記録なし</span>
      <UIcon name="i-lucide-arrow-down-right" class="size-4" />
    </button>
    <p v-if="reason" class="text-xs text-muted">{{ reason }}</p>
    <p v-for="note in result.notes" :key="note" class="mt-1 text-xs text-muted">
      {{ note }}
    </p>
    <template v-if="chart !== 'number' && result.points.length">
      <div
        v-if="
          config.query.group === 'month' &&
          (chart === 'bar' || chart === 'line')
        "
        class="mt-3 overflow-x-auto"
      >
        <div class="relative" :style="{ minWidth: `${months.length * 84}px` }">
          <svg
            :viewBox="`0 0 ${months.length * 84} 120`"
            preserveAspectRatio="none"
            class="h-32 w-full text-primary"
            aria-hidden="true"
          >
            <path
              :d="`M0 ${110 - scale.zero} H${months.length * 84}`"
              stroke="var(--ui-border-accented)"
            />
            <g v-for="m in months" :key="m.key">
              <template v-if="m.y !== null">
                <template v-if="chart === 'line'">
                  <line
                    v-if="m.previous !== null"
                    :x1="m.x - 84"
                    :y1="m.previous"
                    :x2="m.x"
                    :y2="m.y"
                    stroke="currentColor"
                    stroke-width="2"
                    vector-effect="non-scaling-stroke"
                  />
                  <circle :cx="m.x" :cy="m.y" r="3" fill="currentColor" />
                </template>
                <rect
                  v-else
                  :x="m.x - 15"
                  :y="Math.min(m.y, 110 - scale.zero)"
                  width="30"
                  :height="Math.abs(m.y - 110 + scale.zero)"
                  rx="3"
                  fill="currentColor"
                />
              </template>
            </g>
          </svg>

          <div class="flex text-xs">
            <button
              type="button"
              v-for="m in months"
              :key="m.key"
              :disabled="m.value === null"
              class="relative flex-1 min-w-0 rounded-lg p-1 enabled:hover:bg-elevated enabled:before:absolute enabled:before:inset-x-0 enabled:before:bottom-full enabled:before:h-32 enabled:hover:before:bg-primary/5"
              @click="emit('drill', m.key)"
            >
              <span class="text-muted">{{ m.label }}</span
              ><span class="block mt-1 break-all font-medium">{{
                m.value === null ? "記録なし" : format(m.value)
              }}</span>
            </button>
          </div>
        </div>
      </div>
      <template v-else>
        <div
          v-if="pie"
          class="mx-auto my-4 size-32 rounded-full"
          :style="{ background: pie }"
          aria-hidden="true"
        />

        <div class="mt-3 max-h-72 overflow-y-auto">
          <button
            v-for="(item, index) in result.points"
            :key="item.key"
            type="button"
            :disabled="item.value === null"
            class="block w-full rounded-lg p-2 text-left text-sm enabled:hover:bg-elevated"
            @click="emit('drill', item.key)"
          >
            <div class="flex items-baseline justify-between gap-3">
              <span class="min-w-0 break-all">
                <span
                  v-if="pie"
                  class="mr-2 inline-block size-2.5 rounded-sm"
                  :style="{ background: compositionColor(index) }"
                />{{ item.label }}
              </span>
              <span class="shrink-0 font-medium">
                {{ item.value === null ? "記録なし" : format(item.value) }}
              </span>
            </div>
            <div
              v-if="chart === 'bar' && item.value !== null"
              aria-hidden="true"
              class="relative mt-1 h-1.5 rounded-full bg-accented"
            >
              <div
                class="absolute h-full rounded-full bg-primary"
                :style="{
                  left: `${Math.min(scale.zero, scale.pos(item.value))}%`,
                  width: `${Math.abs(scale.pos(item.value) - scale.zero)}%`,
                }"
              />
            </div>
          </button>
        </div>
      </template></template
    >
  </div>
</template>
