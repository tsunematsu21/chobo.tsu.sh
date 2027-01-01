<script setup lang="ts">
import type { OverviewPoint } from "../utils/financial-overview";
import { compactYen, formatYen } from "../utils/ledger";

type Series = "positive" | "negative" | "net";
const props = defineProps<{
  points: OverviewPoint[];
  labels: [string, string, string];
  mode: "balance" | "flow" | "change";
  label: string;
}>();
const emit = defineEmits<{ select: [month: string, series: Series] }>();
const keys = ["positive", "negative", "net"] as const;
const container = ref<HTMLElement>();
const available = ref(0);
let observer: ResizeObserver | undefined;
onMounted(() => {
  if (!container.value) return;
  available.value = container.value.clientWidth;
  observer = new ResizeObserver(([entry]) => {
    if (entry?.contentRect.width) available.value = entry.contentRect.width;
  });
  observer.observe(container.value);
});
onBeforeUnmount(() => observer?.disconnect());
const width = computed(() =>
  Math.max(300, available.value, props.points.length * 54 + 64),
);
const height = 220;
const left = 56,
  right = 12,
  top = 12,
  bottom = height - 30;
const values = computed(() =>
  props.points.flatMap((p) =>
    keys.flatMap((key) => (p[key] === null ? [] : [p[key]])),
  ),
);
const scale = computed(() => {
  const min = Math.min(0, ...values.value),
    max = Math.max(0, ...values.value);
  const span = Math.max(1, max - min);
  const unit = Math.max(1, 10 ** Math.floor(Math.log10(span / 4)));
  const tick = Math.ceil(span / 4 / unit) * unit;
  const low = Math.floor(min / tick) * tick;
  const high = Math.max(low + tick, Math.ceil(max / tick) * tick);
  const ticks: number[] = [];
  for (let n = low; n <= high; n += tick) ticks.push(n);
  return { low, high, ticks };
});
const xStep = computed(
  () => (width.value - left - right) / Math.max(1, props.points.length),
);
const x = (i: number) => left + xStep.value * (i + 0.5);
const y = (value: number) =>
  top +
  ((scale.value.high - value) / (scale.value.high - scale.value.low)) *
    (bottom - top);
const color = (key: Series) =>
  key === "positive"
    ? "var(--chobo-income)"
    : key === "negative"
      ? "var(--chobo-expense)"
      : "var(--ui-primary)";
const seriesLabel = (key: Series) => props.labels[keys.indexOf(key)];
const lineKeys = computed<Series[]>(() =>
  props.mode === "balance" ? [...keys] : [],
);
const barKeys = computed<Series[]>(() =>
  props.mode === "balance" ? [] : [...keys],
);
const barWidth = computed(() => Math.min(18, xStep.value / 4.5));
const barX = (index: number, series: number) =>
  x(index) +
  (series - (barKeys.value.length - 1) / 2) * (barWidth.value + 2) -
  barWidth.value / 2;
function path(key: Series) {
  let previous = false;
  return props.points
    .map((point, i) => {
      const value = point[key];
      if (value === null) {
        previous = false;
        return "";
      }
      const mark = previous ? "L" : "M";
      previous = true;
      return `${mark} ${x(i)} ${y(value)}`;
    })
    .join(" ");
}
function select(month: string, key: Series) {
  if (props.mode !== "change") emit("select", month, key);
}
const pointLabel = (point: OverviewPoint, key: Series) =>
  `${point.month} ${seriesLabel(key)} ${formatYen(point[key] ?? 0)}`;
</script>

<template>
  <div ref="container">
    <div
      class="flex flex-wrap justify-end gap-3 text-xs text-muted"
      aria-hidden="true"
    >
      <span v-for="key in keys" :key="key" class="flex items-center gap-1">
        <i
          class="size-2.5 rounded-sm"
          :style="{ backgroundColor: color(key) }"
        />
        {{ seriesLabel(key) }}
      </span>
    </div>
    <p v-if="!values.length" class="py-8 text-center text-sm text-muted">
      この期間に比較できる記録はありません。
    </p>
    <div v-else class="overflow-x-auto">
      <!-- biome-ignore lint/a11y/useSemanticElements: SVG graph contains keyboard-operable data marks. -->
      <svg
        :viewBox="`0 0 ${width} ${height}`"
        class="block h-auto w-full"
        :style="{ minWidth: `${width}px` }"
        role="group"
        :aria-label="label"
      >
        <g v-for="tick in scale.ticks" :key="tick" aria-hidden="true">
          <line
            :x1="left"
            :x2="width - right"
            :y1="y(tick)"
            :y2="y(tick)"
            :stroke="
              tick === 0 ? 'var(--ui-text-muted)' : 'var(--ui-border-muted)'
            "
          />
          <text
            :x="left - 6"
            :y="y(tick) + 4"
            text-anchor="end"
            font-size="10"
            fill="var(--ui-text-muted)"
          >
            {{ compactYen(tick) }}
          </text>
        </g>
        <template v-for="(point, i) in points" :key="point.month">
          <template v-for="(key, j) in barKeys" :key="key">
            <rect
              v-if="point[key] !== null && mode === 'change'"
              :x="barX(i, j)"
              :y="Math.min(y(point[key] ?? 0), y(0))"
              :width="barWidth"
              :height="Math.max(1, Math.abs(y(point[key] ?? 0) - y(0)))"
              :fill="color(key)"
              rx="2"
              :aria-label="pointLabel(point, key)"
            >
              <title>{{ pointLabel(point, key) }}</title>
            </rect>
            <!-- biome-ignore lint/a11y/useSemanticElements: Interactive SVG bar cannot contain a native HTML button. -->
            <rect
              v-else-if="point[key] !== null"
              :x="barX(i, j)"
              :y="Math.min(y(point[key] ?? 0), y(0))"
              :width="barWidth"
              :height="Math.max(1, Math.abs(y(point[key] ?? 0) - y(0)))"
              :fill="color(key)"
              rx="2"
              class="overview-mark"
              role="button"
              tabindex="0"
              :aria-label="pointLabel(point, key)"
              @click="select(point.month, key)"
              @keydown.enter.prevent="select(point.month, key)"
              @keydown.space.prevent="select(point.month, key)"
            >
              <title>{{ pointLabel(point, key) }}</title>
            </rect>
          </template>
          <text
            :x="x(i)"
            :y="height - 11"
            text-anchor="middle"
            font-size="10"
            fill="var(--ui-text-muted)"
          >
            {{ point.month.slice(2).replace("-", "/") }}
          </text>
        </template>
        <template v-for="key in lineKeys" :key="key">
          <path
            :d="path(key)"
            fill="none"
            :stroke="color(key)"
            stroke-width="2.4"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          />
          <template v-for="(point, i) in points" :key="point.month">
            <!-- biome-ignore lint/a11y/useSemanticElements: Interactive SVG point cannot contain a native HTML button. -->
            <g
              v-if="point[key] !== null"
              role="button"
              tabindex="0"
              class="overview-mark"
              :aria-label="pointLabel(point, key)"
              @click="select(point.month, key)"
              @keydown.enter.prevent="select(point.month, key)"
              @keydown.space.prevent="select(point.month, key)"
            >
              <title>{{ pointLabel(point, key) }}</title>
              <circle
                :cx="x(i)"
                :cy="y(point[key] ?? 0)"
                r="3.5"
                :fill="color(key)"
              />
              <circle
                :cx="x(i)"
                :cy="y(point[key] ?? 0)"
                r="10"
                fill="transparent"
              />
            </g>
          </template>
        </template>
      </svg>
    </div>
    <p
      v-if="points.some((p) => p.net === null) && values.length"
      class="mt-1 text-xs text-muted"
    >
      記録・比較元がない月は空欄です。
    </p>
  </div>
</template>

<style scoped>
.overview-mark[role="button"] {
  cursor: pointer;
}
.overview-mark[role="button"]:is(:hover, :focus-visible) {
  stroke: var(--ui-text-highlighted);
  stroke-width: 1.5;
  outline: none;
}
</style>
