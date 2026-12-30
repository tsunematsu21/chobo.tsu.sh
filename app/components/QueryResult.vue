<script setup lang="ts">
import { compositionColor, compositionGradient } from "../utils/composition";
import type { Definition, Drill } from "../utils/explore";
import { formatted, type WidgetResult } from "../utils/series";

const props = withDefaults(
  defineProps<{
    result: WidgetResult;
    config: Definition;
    selected?: Drill;
    large?: boolean;
    showNotes?: boolean;
    drillable?: boolean;
    hideTotalLabel?: boolean;
  }>(),
  { drillable: true },
);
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
function totalSelected(series: string) {
  return (
    props.drillable && !props.selected?.key && props.selected?.series === series
  );
}
function pointSelected(point: string, series?: string) {
  const selection = props.selected;
  if (!props.drillable || !selection) return false;
  if (series === undefined) return selection.key === point;
  const column = props.result.series.find((s) => s.key === series);
  return (
    (!selection.key || selection.key === point) &&
    (!selection.series ||
      selection.series === series ||
      (!selection.key &&
        column?.axis !== undefined &&
        series === JSON.stringify([selection.series, column.axis])))
  );
}
const step = computed(() =>
  Math.max(1, Math.ceil(months.value.length / (props.large ? 12 : 4))),
);
</script>
<template>
  <div class="min-w-0 tabular-nums">
    <div class="flex flex-wrap gap-x-6 gap-y-3">
      <component
        :is="drillable ? 'button' : 'div'"
        v-for="(total, i) in result.totals"
        :key="total.key"
        :type="drillable ? 'button' : undefined"
        class="min-w-0 text-left rounded-sm"
        :class="{
          'hover:text-primary': drillable,
          'ring-2 ring-primary ring-offset-2 ring-offset-default':
            totalSelected(total.key),
        }"
        :aria-pressed="drillable ? totalSelected(total.key) : undefined"
        :aria-label="
          drillable && hideTotalLabel
            ? `${total.label} · ${total.reason || formatted(total.value, total.unit)}`
            : undefined
        "
        @click="drillable && emit('drill', { series: total.key })"
      >
        <span
          v-if="!hideTotalLabel"
          class="mb-1 block text-sm font-medium text-muted break-words"
          ><i
            v-if="config.subgroup === 'none' && result.series.length"
            class="inline-block mr-1 size-2 rounded-full"
            :style="{ background: compositionColor(i) }"
          />{{ total.label }}</span
        >
        <strong
          class="hig-amount block font-semibold tracking-tight leading-tight text-highlighted break-words"
          :class="
            large || drillable
              ? 'text-[1.75rem] sm:text-[2.125rem]'
              : 'text-[1.75rem] sm:text-[2rem]'
          "
          >{{
            total.reason || formatted(total.value, total.unit)
          }}</strong
        >
      </component>
    </div>
    <p v-if="reason" class="text-xs text-muted">{{ reason }}</p>
    <details
      v-if="showNotes && result.notes.length"
      class="mt-3 text-xs text-muted"
    >
      <summary class="cursor-pointer py-1">集計の注意点</summary>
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
        :drillable="drillable"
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
                <circle
                  :cx="m.x"
                  :cy="m.y"
                  :r="pointSelected(m.key) ? 6 : 3"
                  fill="currentColor"
                  :opacity="selected?.key && !pointSelected(m.key) ? 0.4 : 1"
                />
              </template>
            </g>
          </svg>

          <div class="flex text-xs">
            <component
              :is="drillable ? 'button' : 'div'"
              v-for="(m, i) in months"
              :key="m.key"
              :type="drillable ? 'button' : undefined"
              :role="drillable ? undefined : 'img'"
              :disabled="drillable ? m.value === null : undefined"
              class="relative h-11 min-w-0 flex-1 text-center before:absolute before:inset-x-0 before:bottom-0 before:rounded-lg"
              :class="[
                large
                  ? 'before:h-[calc(100%_+_20rem)]'
                  : 'before:h-[calc(100%_+_8rem)]',
                m.value !== null ? 'hover:before:bg-primary/10' : '',
                pointSelected(m.key)
                  ? 'before:bg-primary/10 before:ring-2 before:ring-inset before:ring-primary'
                  : '',
              ]"
              :aria-pressed="drillable ? pointSelected(m.key) : undefined"
              :aria-label="`${m.label} · ${m.value === null ? m.reason || '記録なし' : format(m.value)}`"
              :title="`${m.label} · ${m.value === null ? m.reason || '記録なし' : format(m.value)}`"
              @click="drillable && emit('drill', { key: m.key })"
            >
              <span
                v-if="i % step === 0"
                class="pointer-events-none absolute z-10 left-0 top-1 block truncate text-muted"
                :style="{
                  width: `${Math.min(step, months.length - i) * 100}%`,
                }"
                >{{ m.label
                }}<span class="block truncate font-medium text-default">{{
                  m.value === null ? m.reason || "記録なし" : format(m.value)
                }}</span></span
              >
            </component>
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
          <component
            :is="drillable ? 'button' : 'div'"
            v-for="(item, index) in result.points"
            :key="item.key"
            :type="drillable ? 'button' : undefined"
            :disabled="drillable ? item.value === null : undefined"
            class="block w-full rounded-lg p-2 text-left text-sm"
            :class="{
              'enabled:hover:bg-elevated': drillable,
              'bg-primary/10 ring-1 ring-inset ring-primary font-semibold':
                pointSelected(item.key),
            }"
            :aria-pressed="drillable ? pointSelected(item.key) : undefined"
            @click="drillable && emit('drill', { key: item.key })"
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
          </component>
        </div>
      </template>
      <div
        v-else-if="chart === 'table'"
        class="mt-3"
        :class="drillable || large ? 'text-sm' : 'text-xs'"
      >
        <div class="max-h-72 overflow-y-auto">
          <div
            v-for="(point, i) in result.points"
            :key="point.key"
            class="border-t border-default py-1"
          >
            <component
              :is="drillable ? 'button' : 'div'"
              :type="drillable ? 'button' : undefined"
              :disabled="
                drillable
                  ? !result.series.length && point.value === null
                  : undefined
              "
              class="flex w-full justify-between gap-2 text-left py-1 font-semibold rounded-sm"
              :class="{
                'hover:text-primary': drillable,
                'bg-primary/10 ring-1 ring-inset ring-primary':
                  pointSelected(point.key) && !selected?.series,
              }"
              :aria-pressed="
                drillable
                  ? pointSelected(point.key) && !selected?.series
                  : undefined
              "
              @click="drillable && emit('drill', { key: point.key })"
            >
              <span class="break-all">{{ point.label }}</span
              ><span>{{
                result.series.length
                  ? ""
                  : point.value === null
                    ? point.reason || "記録なし"
                    : format(point.value)
              }}</span>
            </component>
            <component
              :is="drillable ? 'button' : 'div'"
              v-for="s in result.series"
              :key="s.key"
              :type="drillable ? 'button' : undefined"
              :disabled="drillable ? s.values[i] == null : undefined"
              class="flex w-full justify-between gap-2 text-left pl-3 py-1 rounded-sm"
              :class="{
                'hover:text-primary': drillable,
                'bg-primary/10 ring-1 ring-inset ring-primary': pointSelected(
                  point.key,
                  s.key,
                ),
              }"
              :aria-pressed="
                drillable ? pointSelected(point.key, s.key) : undefined
              "
              @click="
                drillable && emit('drill', { key: point.key, series: s.key })
              "
            >
              <span class="break-all">{{ s.label }}</span
              ><span>{{
                s.reasons[i] || formatted(s.values[i] ?? null, s.unit)
              }}</span>
            </component>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>
