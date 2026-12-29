<script setup lang="ts">
import type { analyze } from "../utils/analysis";
import { compositionColor, compositionGradient } from "../utils/composition";
import { formatYen } from "../utils/ledger";
import { canShare, type Display, groups, metrics } from "../utils/query";

const props = defineProps<{
  result: ReturnType<typeof analyze>;
  display: Display;
  embedded?: boolean;
}>();
const format = (n: number) =>
  props.display.metric === "count" ? `${n}件` : formatYen(n);
const scale = computed(() => {
  const values = props.result.points.map((p) => p.value ?? 0);
  const min = values.reduce((a, b) => Math.min(a, b), 0);
  const max = values.reduce((a, b) => Math.max(a, b), 0);
  const pos = (n: number) => (100 * (n - min)) / (max - min || 1);
  return { pos, zero: pos(0) };
});
const pie = computed(() =>
  props.display.chart === "pie" && canShare(props.result.points)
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
    <div class="flex flex-wrap items-baseline justify-between gap-2">
      <h3 v-if="!embedded" class="font-semibold">
        {{ metrics[display.metric] }}
        <span
          v-if="display.chart !== 'number'"
          class="text-xs font-normal text-muted"
          >・{{ groups[display.group] }}</span
        >
      </h3>
      <p
        v-if="result.total !== null"
        class="break-all text-2xl font-semibold tracking-tight text-highlighted"
      >
        <template v-if="display.metric === 'count'">{{
          format(result.total)
        }}</template><AnimatedYen
          v-else
          :value="result.total"
          :signed="display.metric === 'cash' || display.metric === 'net'"
        />
      </p>
    </div>
    <p v-for="note in result.notes" :key="note" class="mt-2 text-xs text-muted">
      {{ note }}
    </p>
    <p v-if="result.total === null" class="py-5 text-sm text-muted">
      この指標に該当する記録がありません。
    </p>
    <template v-else>
      <dl
        v-if="display.chart === 'number' && result.parts.length"
        class="mt-3 grid grid-cols-2 gap-3 text-sm"
      >
        <div v-for="part in result.parts" :key="part.label">
          <dt class="text-xs text-muted">{{ part.label }}</dt>
          <dd class="break-all">{{ formatYen(part.value) }}</dd>
        </div>
      </dl>
      <p v-if="display.metric !== 'count'" class="mt-1 text-xs text-muted">
        集計対象 {{ result.count }}件
      </p>
      <template v-if="display.chart !== 'number'">
        <div
          v-if="display.group === 'month' && display.chart !== 'pie'"
          class="mt-3 overflow-x-auto"
        >
          <div :style="{ minWidth: `${months.length * 84}px` }">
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
                  <template v-if="display.chart === 'line'">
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
            <dl class="flex text-center text-xs">
              <div v-for="m in months" :key="m.key" class="min-w-0 flex-1 px-1">
                <dt class="text-muted">{{ m.label }}</dt>
                <dd class="mt-1 break-all font-medium">
                  {{ m.value === null ? "記録なし" : format(m.value) }}
                </dd>
              </div>
            </dl>
          </div>
        </div>
        <template v-else>
          <div
            v-if="pie"
            class="mx-auto my-4 size-32 rounded-full"
            :style="{ background: pie }"
            aria-hidden="true"
          />
          <p v-else-if="display.chart === 'pie'" class="my-2 text-xs">
            負値または合計ゼロを含むため金額のみ表示します。
          </p>
          <dl class="mt-4 max-h-72 space-y-3 overflow-auto text-sm">
            <div v-for="(item, index) in result.points" :key="item.key">
              <div class="flex items-baseline justify-between gap-3">
                <dt class="min-w-0 break-all">
                  <span
                    v-if="pie"
                    class="mr-2 inline-block size-2.5 rounded-sm"
                    :style="{ background: compositionColor(index) }"
                  />{{ item.label }}
                </dt>
                <dd class="shrink-0 font-medium">
                  {{ item.value === null ? "記録なし" : format(item.value) }}
                </dd>
              </div>
              <div
                v-if="display.chart === 'bar' && item.value !== null"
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
            </div>
          </dl>
        </template>
      </template>
    </template>
  </div>
</template>
