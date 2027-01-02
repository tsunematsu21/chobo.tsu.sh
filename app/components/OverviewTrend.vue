<script setup lang="ts">
import type { OverviewPoint } from "../utils/financial-overview";
import { compactYen, formatYen } from "../utils/ledger";

type Series = "positive" | "negative" | "net";
const props = defineProps<{
  points: OverviewPoint[];
  labels: [string, string, string];
  mode: "balance" | "flow" | "change" | "single-line" | "single-bar";
  label: string;
  apply?: boolean;
}>();
const emit = defineEmits<{
  select: [month: string | undefined, series: Series];
}>();
const keys = ["positive", "negative", "net"] as const;
const container = ref<HTMLElement>();
const available = ref(0);
const touchLayout = ref(false);
const touchTarget = ref(44);
let pointerQuery: MediaQueryList | undefined;
function updatePointer() {
  if (!container.value || !pointerQuery) return;
  touchLayout.value = !pointerQuery.matches;
  const target = Number.parseFloat(
    getComputedStyle(container.value).getPropertyValue("--control-size"),
  );
  if (Number.isFinite(target)) touchTarget.value = target;
}
let observer: ResizeObserver | undefined;
onMounted(() => {
  if (!container.value) return;
  pointerQuery = window.matchMedia(
    "(min-width: 1024px) and (hover: hover) and (pointer: fine)",
  );
  updatePointer();
  pointerQuery.addEventListener("change", updatePointer);
  available.value = container.value.clientWidth;
  observer = new ResizeObserver(([entry]) => {
    if (entry?.contentRect.width) available.value = entry.contentRect.width;
  });
  observer.observe(container.value);
});
onBeforeUnmount(() => {
  observer?.disconnect();
  pointerQuery?.removeEventListener("change", updatePointer);
});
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
    ? "var(--chart-positive)"
    : key === "negative"
      ? "var(--chart-negative)"
      : "var(--chart-net)";
const seriesLabel = (key: Series) => props.labels[keys.indexOf(key)];
const lineKeys = computed<Series[]>(() =>
  props.mode === "balance"
    ? [...keys]
    : props.mode === "single-line"
      ? ["net"]
      : [],
);
const barKeys = computed<Series[]>(() =>
  props.mode === "balance" || props.mode === "single-line"
    ? []
    : props.mode === "single-bar"
      ? ["net"]
      : [...keys],
);
const monthWidth = computed(() =>
  touchLayout.value && barKeys.value.length
    ? Math.max(54, touchTarget.value * barKeys.value.length + 12)
    : 54,
);
const width = computed(() =>
  Math.max(
    300,
    available.value,
    props.points.length * monthWidth.value + left + right,
  ),
);
const barWidth = computed(() =>
  touchLayout.value
    ? Math.min(32, touchTarget.value * 0.72)
    : props.mode === "single-bar"
      ? Math.min(28, xStep.value * 0.56)
      : Math.min(18, xStep.value / 4.5),
);
const barCenter = (index: number, series: number) =>
  x(index) +
  (series - (barKeys.value.length - 1) / 2) *
    (touchLayout.value ? touchTarget.value : barWidth.value + 2);
const barX = (index: number, series: number) =>
  barCenter(index, series) - barWidth.value / 2;
const barHeight = (value: number) => Math.max(1, Math.abs(y(value) - y(0)));
const barTop = (value: number) => Math.min(y(value), y(0));
const hitHeight = (value: number) =>
  Math.max(touchTarget.value, barHeight(value));
const hitTop = (value: number) =>
  Math.max(
    top,
    Math.min(
      bottom - hitHeight(value),
      barTop(value) + (barHeight(value) - hitHeight(value)) / 2,
    ),
  );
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
const inspection = useChartInspection();
const { selected, active } = inspection;
const id = (month: string, key: Series) => `${month}:${key}`;
const activeMonth = computed(() => active.value?.split(":")[0]);
const monthIndex = computed(() =>
  props.points.findIndex((p) => p.month === activeMonth.value),
);
const activePoint = computed(() => props.points[monthIndex.value]);
const chartKeys = computed(() => [...barKeys.value, ...lineKeys.value]);
const selectedMonth = computed(() => selected.value?.split(":")[0]);
function select(month: string, key: Series) {
  inspection.toggle(id(month, key));
}
function drill() {
  const [month, key] = selected.value?.split(":") ?? [];
  emit("select", month, (key as Series | undefined) ?? "net");
}
function selectSeries(key: Series) {
  if (selectedMonth.value) selected.value = id(selectedMonth.value, key);
}
watch(() => [props.points, props.mode], inspection.clear);
const pointLabel = (point: OverviewPoint, key: Series) =>
  `${point.month} ${seriesLabel(key)} ${point[key] === null ? "記録なし" : formatYen(point[key])}`;
</script>

<template>
  <div ref="container" class="ds-chart-root">
    <div class="ds-report-heading">
      <h4 class="ds-panel-title">{{ label }}</h4>
      <DesignButton
        appearance="more"
        trailing-icon="i-lucide-chevron-right"
        :disabled="apply && !selected"
        @click="drill"
        >{{
          apply ? "条件を適用" : selected ? "内訳を見る" : "すべて見る"
        }}</DesignButton
      >
    </div>
    <div class="ds-chart-legend ds-trend-detail" aria-live="polite">
      <strong v-if="activeMonth">{{
        activeMonth.replace("-", "年") + "月"
      }}</strong>
      <button
        v-for="key in chartKeys"
        :key="key"
        type="button"
        :disabled="!selectedMonth"
        :aria-pressed="selected?.endsWith(':' + key)"
        @click="selectSeries(key)"
        class="ds-chart-legend-item"
      >
        <i
          class="ds-chart-legend-dot"
          :style="{ backgroundColor: color(key) }"
        />
        {{ seriesLabel(key) }}
        <strong v-if="activePoint">{{
          activePoint[key] === null ? "記録なし" : formatYen(activePoint[key])
        }}</strong>
      </button>
    </div>
    <p v-if="!values.length" class="ds-empty">比較できる記録なし</p>
    <div v-else class="ds-trend-frame">
      <svg
        :viewBox="`0 0 ${left} ${height}`"
        :width="left"
        :height="height"
        class="ds-trend-axis"
        aria-hidden="true"
      >
        <text
          v-for="tick in scale.ticks"
          :key="tick"
          :x="left - 6"
          :y="y(tick) + 4"
          text-anchor="end"
          class="ds-chart-axis-label"
        >
          {{ compactYen(tick) }}
        </text>
      </svg>
      <div class="ds-chart-scroll">
        <!-- biome-ignore lint/a11y/useSemanticElements: SVG graph contains keyboard-operable data marks. -->
        <svg
          :viewBox="`${left} 0 ${width - left} ${height}`"
          class="block h-auto"
          :style="{ width: `${width - left}px`, minWidth: `${width - left}px` }"
          role="group"
          :aria-label="label"
        >
          <g v-for="tick in scale.ticks" :key="tick" aria-hidden="true">
            <line
              :x1="left"
              :x2="width - right"
              :y1="y(tick)"
              :y2="y(tick)"
              :stroke="tick === 0 ? 'var(--chart-zero)' : 'var(--chart-grid)'"
            />
          </g>
          <!-- biome-ignore lint/a11y/noStaticElementInteractions: Keyboard accessible series and month targets mirror SVG pointer interactions. -->
          <rect
            v-for="(point, i) in points"
            :key="'month-' + point.month"
            :x="x(i) - xStep / 2"
            :y="top"
            :width="xStep"
            :height="bottom - top"
            fill="transparent"
            @pointerenter="inspection.preview(id(point.month, 'net'), $event)"
            @pointerleave="inspection.leave(id(point.month, 'net'))"
            @click="select(point.month, 'net')"
          />
          <line
            v-if="monthIndex >= 0"
            :x1="x(monthIndex)"
            :x2="x(monthIndex)"
            :y1="top"
            :y2="bottom"
            stroke="var(--text-secondary)"
            stroke-dasharray="4 3"
            pointer-events="none"
          />
          <template v-for="(point, i) in points" :key="point.month">
            <template v-for="(key, j) in barKeys" :key="key">
              <!-- biome-ignore lint/a11y/useSemanticElements: Interactive SVG bar cannot contain a native HTML button. -->
              <g
                v-if="point[key] !== null"
                class="overview-mark"
                role="button"
                tabindex="0"
                :aria-label="pointLabel(point, key)"
                :aria-pressed="selected === id(point.month, key)"
                :class="{
                  'is-inspected':
                    active === id(point.month, key) ||
                    selected === id(point.month, key),
                }"
                @pointerenter="inspection.preview(id(point.month, key), $event)"
                @pointerleave="inspection.leave(id(point.month, key))"
                @focus="inspection.focus(id(point.month, key))"
                @blur="inspection.blur(id(point.month, key))"
                @click="select(point.month, key)"
                @keydown.enter.prevent="select(point.month, key)"
                @keydown.space.prevent="select(point.month, key)"
              >
                <rect
                  :x="barX(i, j)"
                  :y="barTop(point[key] ?? 0)"
                  :width="barWidth"
                  :height="barHeight(point[key] ?? 0)"
                  :fill="color(key)"
                  class="ds-chart-bar"
                />
                <rect
                  v-if="touchLayout"
                  :x="barCenter(i, j) - touchTarget / 2"
                  :y="hitTop(point[key] ?? 0)"
                  :width="touchTarget"
                  :height="hitHeight(point[key] ?? 0)"
                  fill="transparent"
                  class="ds-chart-bar-target"
                />
              </g>
            </template>
            <!-- biome-ignore lint/a11y/useSemanticElements: SVG month targets cannot contain native HTML buttons. -->
            <g
              v-if="chartKeys.every((key) => point[key] === null)"
              role="button"
              tabindex="0"
              :aria-label="point.month + ' 記録なし'"
              :aria-pressed="selected === id(point.month, 'net')"
              @keydown.enter.prevent="select(point.month, 'net')"
              @keydown.space.prevent="select(point.month, 'net')"
              @click="select(point.month, 'net')"
              @focus="inspection.focus(id(point.month, 'net'))"
              @blur="inspection.blur(id(point.month, 'net'))"
            >
              <rect
                :x="x(i) - xStep / 2"
                :y="top"
                :width="xStep"
                :height="bottom - top"
                fill="transparent"
                pointer-events="none"
              />
            </g>
            <text
              :x="x(i)"
              :y="height - 11"
              text-anchor="middle"
              class="ds-chart-axis-label"
            >
              {{ point.month.slice(2).replace("-", "/") }}
            </text>
          </template>
          <template v-for="key in lineKeys" :key="key">
            <path
              :d="path(key)"
              fill="none"
              :stroke="color(key)"
              class="ds-chart-line"
              :data-series="key"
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
                :aria-pressed="selected === id(point.month, key)"
                :class="{
                  'is-inspected':
                    active === id(point.month, key) ||
                    selected === id(point.month, key),
                }"
                @pointerenter="inspection.preview(id(point.month, key), $event)"
                @pointerleave="inspection.leave(id(point.month, key))"
                @focus="inspection.focus(id(point.month, key))"
                @blur="inspection.blur(id(point.month, key))"
                @click="select(point.month, key)"
                @keydown.enter.prevent="select(point.month, key)"
                @keydown.space.prevent="select(point.month, key)"
              >
                <circle
                  :cx="x(i)"
                  :cy="y(point[key] ?? 0)"
                  class="ds-chart-point"
                  :fill="color(key)"
                />
                <circle
                  :cx="x(i)"
                  :cy="y(point[key] ?? 0)"
                  class="ds-chart-point-target"
                  fill="transparent"
                />
              </g>
            </template>
          </template>
        </svg>
      </div>
    </div>
    <p
      v-if="available > 0 && width > available + 1 && values.length"
      class="ds-chart-caption"
    >
      横にスクロールして他の月を表示できます。
    </p>
    <p
      v-if="points.some((p) => p.net === null) && values.length"
      class="ds-chart-caption"
    >
      記録・比較元がない月は空欄です。
    </p>
  </div>
</template>

<style scoped>
.overview-mark[role="button"] {
  cursor: pointer;
}
.overview-mark[role="button"]:is(:hover, :focus-visible, .is-inspected)
  > :is(.ds-chart-bar, .ds-chart-point) {
  stroke: var(--text-primary);
  stroke-width: var(--chart-hover-outline);
}
.ds-chart-bar-target {
  stroke: none;
}
</style>
