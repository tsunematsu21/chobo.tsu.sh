<script setup lang="ts">
import { barLayout } from "../utils/bar-layout";
import { compositionColor } from "../utils/composition";
import type { Definition, Drill } from "../utils/explore";
import { compactYen } from "../utils/ledger";
import { formatted, type WidgetResult } from "../utils/series";

const props = withDefaults(
  defineProps<{
    config: Definition;
    result: WidgetResult;
    selected?: Drill;
    large?: boolean;
    drillable?: boolean;
  }>(),
  { drillable: true },
);
const emit = defineEmits<{ drill: [selection: Drill] }>();
const horizontal = computed(
  () =>
    props.config.orientation === "horizontal" ||
    (props.config.orientation === "auto" && props.config.group !== "month"),
);
const multi = computed(() => props.result.series.length > 0);
const stacked = computed(
  () => multi.value && props.result.unit !== "%" && props.config.stacked,
);
const chart = computed(() =>
  barLayout(
    props.result.points.map((p, i) =>
      multi.value
        ? props.result.series.map((s) => s.values[i] ?? null)
        : [p.value],
    ),
    stacked.value,
  ),
);
const area = ref<HTMLElement>();
const width = ref(300);
let observer: ResizeObserver | undefined;
onMounted(() => {
  observer = new ResizeObserver(([entry]) => {
    if (entry) width.value = entry.contentRect.width;
  });
  if (area.value) observer.observe(area.value);
});
onBeforeUnmount(() => observer?.disconnect());
const step = computed(() =>
  Math.max(1, Math.ceil((props.result.points.length * 70) / width.value)),
);
const color = (i: number) =>
  multi.value ? compositionColor(i) : "var(--ui-primary)";
const format = (n: number | null) => formatted(n, props.result.unit);
const axis = (n: number) =>
  props.result.unit === "円" ? compactYen(n) : format(n);
function caption(i: number, j: number, value: number | null) {
  return [
    props.result.points[i]?.label,
    props.result.series[j]?.label,
    j < 0 && multi.value ? "" : format(value),
  ]
    .filter(Boolean)
    .join(" · ");
}
function barSelected(point: string, j: number) {
  const selection = props.selected;
  if (!props.drillable || !selection) return false;
  const column = props.result.series[j];
  const series = column?.key ?? props.result.totals[0]?.key;
  return (
    (!selection.key || selection.key === point) &&
    (!selection.series ||
      selection.series === series ||
      (!selection.key &&
        column?.axis !== undefined &&
        series === JSON.stringify([selection.series, column.axis])))
  );
}
function groupSelected(point: string) {
  return props.drillable && props.selected?.key === point;
}
function style(start: number, end: number, j: number) {
  const pos = chart.value.pos;
  const span = stacked.value ? 100 : 100 / (props.result.series.length || 1);
  return {
    [horizontal.value ? "left" : "bottom"]: `${pos(Math.min(start, end))}%`,
    [horizontal.value ? "width" : "height"]: stacked.value
      ? `${Math.abs(pos(end) - pos(start))}%`
      : `max(${Math.abs(pos(end) - pos(start))}%,2px)`,
    [horizontal.value ? "top" : "left"]:
      `${(stacked.value ? 0 : j) * span + span * 0.06}%`,
    [horizontal.value ? "height" : "width"]: `${span * 0.88}%`,
    background: color(j),
  };
}
</script>
<template>
  <div
    ref="area"
    class="mt-4 min-w-0 space-y-3 text-xs tabular-nums"
    :class="drillable || large ? 'sm:text-sm' : ''"
  >
    <div
      v-if="multi && config.subgroup !== 'none'"
      class="flex max-h-24 flex-wrap gap-x-4 gap-y-2 overflow-auto"
    >
      <span v-for="(s, j) in result.series" :key="s.key" class="break-all"
        ><i
          class="mr-1 inline-block size-2.5 rounded-sm"
          :style="{ background: color(j) }"
        />{{ s.label }}</span
      >
    </div>
    <div class="text-xs text-muted">
      {{ axis(chart.min) }} ～ {{ axis(chart.max) }} ·
      {{ result.unit }}
    </div>
    <div :class="horizontal ? 'space-y-3 max-h-96 overflow-y-auto' : 'flex'">
      <div
        v-for="(point, i) in result.points"
        :key="point.key"
        :class="
          horizontal
            ? 'grid grid-cols-[32%_1fr] gap-2 items-center'
            : 'flex-1 min-w-0 text-center'
        "
      >
        <div
          v-if="horizontal"
          class="truncate text-left rounded-sm"
          :class="groupSelected(point.key) ? 'font-semibold text-primary' : ''"
          :title="point.label"
        >
          {{ point.label
          }}<span class="block font-medium">{{
            multi ? "" : point.reason || format(point.value)
          }}</span>
        </div>
        <div
          class="relative"
          :class="horizontal ? '' : large ? 'h-80 mx-[10%]' : 'h-44 mx-[9%]'"
          :style="
            horizontal
              ? {
                  height: `${stacked ? 30 : Math.max(28, result.series.length * 16)}px`,
                }
              : {}
          "
        >
          <div
            class="absolute bg-accented"
            :class="horizontal ? 'h-full w-px' : 'w-full h-px'"
            :style="
              horizontal
                ? { left: `${chart.zero}%` }
                : { bottom: `${chart.zero}%` }
            "
          />
          <template v-for="(bar, j) in chart.groups[i]" :key="j">
            <component
              :is="drillable ? 'button' : 'div'"
              v-if="bar.value !== null && (!stacked || bar.value !== 0)"
              :type="drillable ? 'button' : undefined"
              :role="drillable ? undefined : 'img'"
              class="absolute"
              :class="{
                'rounded-sm': !stacked,
                'hover:brightness-125 focus-visible:z-10 focus-visible:outline-2':
                  drillable,
                'ring-2 ring-primary ring-offset-2 ring-offset-default z-10':
                  barSelected(point.key, j),
                'opacity-40':
                  drillable && selected && !barSelected(point.key, j),
              }"
              :style="style(bar.start, bar.end, j)"
              :aria-label="caption(i, j, bar.value)"
              :title="caption(i, j, bar.value)"
              :aria-pressed="drillable ? barSelected(point.key, j) : undefined"
              @click="
                drillable &&
                  emit('drill', {
                    key: point.key,
                    series: result.series[j]?.key,
                  })
              "
            />
          </template>
        </div>
        <component
          :is="drillable ? 'button' : 'div'"
          v-if="!horizontal && i % step === 0"
          :type="drillable ? 'button' : undefined"
          :disabled="drillable ? !multi && point.value === null : undefined"
          class="mt-2 block w-full truncate text-muted"
          :class="{
            'hover:text-primary': drillable,
            'font-semibold text-primary bg-primary/10 rounded-sm':
              groupSelected(point.key),
          }"
          :aria-pressed="drillable ? groupSelected(point.key) : undefined"
          :title="caption(i, -1, point.value)"
          :style="{
            width: `${Math.min(step, result.points.length - i) * 100}%`,
          }"
          @click="drillable && emit('drill', { key: point.key })"
        >
          {{ point.label
          }}<span class="block font-semibold text-default">{{
            multi ? "" : point.reason || format(point.value)
          }}</span>
        </component>
      </div>
    </div>
  </div>
</template>
