<script setup lang="ts">
import { compositionColor, compositionGradient } from "../utils/composition";
import type { Definition, Drill } from "../utils/explore";
import { formatted, type WidgetResult } from "../utils/series";

const props = defineProps<{
  result: WidgetResult;
  config: Definition;
  selected?: Drill;
  large?: boolean;
  showNotes?: boolean;
}>();
const emit = defineEmits<{ drill: [key?: Drill] }>();
const reason = computed(() => props.result.reason(props.config.chart));
const chart = computed(() => (reason.value ? "table" : props.config.chart));
const format = (n: number) => formatted(n, props.result.unit);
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
const step = computed(() =>
  Math.max(1, Math.ceil(months.value.length / (props.large ? 12 : 4))),
);
</script>
<template>
  <div class="min-w-0 tabular-nums">
    <div class="flex flex-wrap gap-x-6 gap-y-3">
      <button
        v-for="(total, i) in result.totals"
        :key="total.key"
        type="button"
        class="min-w-0 text-left hover:text-primary"
        @click="emit('drill', { series: total.key })"
      >
        <span class="block text-xs text-muted break-all"
          ><i
            v-if="config.subgroup === 'none' && result.series.length"
            class="inline-block mr-1 size-2 rounded-full"
            :style="{ background: compositionColor(i) }"
          />{{ total.label }}</span
        >
        <strong class="block text-xl font-semibold break-all">{{
          total.reason || formatted(total.value, total.unit)
        }}</strong>
      </button>
    </div>
    <p v-if="reason" class="text-xs text-muted">{{ reason }}</p>
    <details
      v-if="showNotes && result.notes.length"
      class="mt-3 text-xs text-muted"
    >
      <summary class="cursor-pointer py-1">集計について</summary>
      <ul class="list-disc pl-5 space-y-1">
        <li v-for="note in result.notes" :key="note">{{ note }}</li>
      </ul>
    </details>
    <template v-if="chart !== 'number' && result.points.length">
      <QueryBars
        v-if="chart === 'bar'"
        :config="config"
        :result="result"
        :selected="selected"
        :large="large"
        @drill="emit('drill', $event)"
      />
      <div v-else-if="chart === 'line'" class="mt-3">
        <div class="relative">
          <svg
            :viewBox="`0 0 ${months.length * 84} 120`"
            preserveAspectRatio="none"
            :class="large ? 'h-80' : 'h-32'"
            class="w-full text-primary"
            aria-hidden="true"
          >
            <path
              :d="`M0 ${110 - scale.zero} H${months.length * 84}`"
              stroke="var(--ui-border-accented)"
            />
            <g v-for="(m, i) in months" :key="m.key">
              <template v-if="m.y !== null">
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
            </g>
          </svg>

          <div class="flex text-xs">
            <button
              v-for="(m, i) in months"
              :key="m.key"
              type="button"
              :disabled="m.value === null"
              class="relative h-11 min-w-0 flex-1 rounded-lg enabled:hover:bg-elevated enabled:before:absolute enabled:before:inset-x-0 enabled:before:bottom-full enabled:hover:before:bg-primary/5"
              :class="large ? 'enabled:before:h-80' : 'enabled:before:h-32'"
              :aria-pressed="selected?.key === m.key"
              :aria-label="`${m.label} · ${m.value === null ? m.reason || '記録なし' : format(m.value)}`"
              :title="`${m.label} · ${m.value === null ? m.reason || '記録なし' : format(m.value)}`"
              @click="emit('drill', { key: m.key })"
            >
              <span
                v-if="i % step === 0"
                class="pointer-events-none absolute left-0 top-1 block truncate text-muted"
                :style="{
                  width: `${Math.min(step, months.length - i) * 100}%`,
                }"
                >{{ m.label
                }}<span class="block truncate font-medium text-default">{{
                  m.value === null ? m.reason || "記録なし" : format(m.value)
                }}</span></span
              >
            </button>
          </div>
        </div>
      </div>
      <template v-else-if="chart === 'pie'">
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
            @click="emit('drill', { key: item.key })"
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
                {{
                  item.value === null
                    ? item.reason || "記録なし"
                    : format(item.value)
                }}
              </span>
            </div>
          </button>
        </div>
      </template>
      <details
        v-if="chart !== 'pie'"
        :open="chart === 'table'"
        class="mt-3 text-xs"
      >
        <summary class="cursor-pointer text-muted py-1">値を表で確認</summary>
        <div class="max-h-72 overflow-y-auto">
          <div
            v-for="(point, i) in result.points"
            :key="point.key"
            class="border-t border-default py-1"
          >
            <button
              type="button"
              :disabled="!result.series.length && point.value === null"
              class="flex w-full justify-between gap-2 text-left py-1 font-semibold hover:text-primary"
              @click="emit('drill', { key: point.key })"
            >
              <span class="break-all">{{ point.label }}</span
              ><span>{{
                result.series.length
                  ? ""
                  : point.value === null
                    ? point.reason || "記録なし"
                    : format(point.value)
              }}</span>
            </button>
            <button
              v-for="s in result.series"
              :key="s.key"
              type="button"
              :disabled="s.values[i] == null"
              class="flex w-full justify-between gap-2 text-left pl-3 py-1 hover:text-primary"
              @click="emit('drill', { key: point.key, series: s.key })"
            >
              <span class="break-all">{{ s.label }}</span
              ><span>{{
                s.reasons[i] || formatted(s.values[i] ?? null, s.unit)
              }}</span>
            </button>
          </div>
        </div>
      </details></template
    >
  </div>
</template>
