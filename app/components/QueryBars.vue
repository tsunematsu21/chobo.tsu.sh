<script setup lang="ts">
import { barLayout } from "../utils/bar-layout";
import { compositionColor } from "../utils/composition";
import type { Definition, Drill } from "../utils/explore";
import { compactYen } from "../utils/ledger";
import { formatted, type WidgetResult } from "../utils/series";

const props = defineProps<{
  config: Definition;
  result: WidgetResult;
  selected?: Drill;
  large?: boolean;
}>();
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
function style(start: number, end: number, j: number) {
  const pos = chart.value.pos;
  const span = stacked.value ? 100 : 100 / (props.result.series.length || 1);
  return {
    [horizontal.value ? "left" : "bottom"]: `${pos(Math.min(start, end))}%`,
    [horizontal.value ? "width" : "height"]:
      `max(${Math.abs(pos(end) - pos(start))}%,2px)`,
    [horizontal.value ? "top" : "left"]:
      `${(stacked.value ? 0 : j) * span + span * 0.06}%`,
    [horizontal.value ? "height" : "width"]: `${span * 0.88}%`,
    background: color(j),
  };
}
</script>
<template>
  <div ref="area" class="mt-4 min-w-0 space-y-3 text-xs tabular-nums">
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
    <div class="text-muted">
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
        <div v-if="horizontal" class="truncate text-left" :title="point.label">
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
            <button
              v-if="bar.value !== null"
              type="button"
              class="absolute rounded-sm hover:brightness-125 focus-visible:z-10 focus-visible:outline-2 aria-pressed:ring-2 aria-pressed:ring-default"
              :style="style(bar.start, bar.end, j)"
              :aria-label="caption(i, j, bar.value)"
              :title="caption(i, j, bar.value)"
              :aria-pressed="
                selected?.key === point.key &&
                selected?.series === result.series[j]?.key
              "
              @click="
                emit('drill', { key: point.key, series: result.series[j]?.key })
              "
            />
          </template>
        </div>
        <button
          v-if="!horizontal && i % step === 0"
          type="button"
          :disabled="!multi && point.value === null"
          class="mt-2 block w-full truncate text-muted hover:text-primary"
          :title="caption(i, -1, point.value)"
          :style="{
            width: `${Math.min(step, result.points.length - i) * 100}%`,
          }"
          @click="emit('drill', { key: point.key })"
        >
          {{ point.label
          }}<span class="block font-semibold text-default">{{
            multi ? "" : point.reason || format(point.value)
          }}</span>
        </button>
      </div>
    </div>
  </div>
</template>
