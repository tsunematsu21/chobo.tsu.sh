<script setup lang="ts">
import type { CashDiagram, FlowBand } from "../utils/financial-overview";
import { formatYen } from "../utils/ledger";

const props = defineProps<{
  diagram: CashDiagram | null;
  opening: number;
  ending: number;
  inflow: number;
  outflow: number;
  adjustment: number;
  mixed: number;
  mixedCount: number;
}>();
const emit = defineEmits<{
  inspect: [
    metric: "positive" | "negative" | "net",
    key?: string,
    label?: string,
  ];
}>();
function interactive(node: FlowBand) {
  return node.tone === "in" || node.tone === "out";
}
function select(node?: FlowBand) {
  if (!node) {
    emit("inspect", "net");
    return;
  }
  if (interactive(node) && node.key !== "other")
    emit(
      "inspect",
      node.tone === "in" ? "positive" : "negative",
      node.key === "other" ? undefined : node.key,
      node.label,
    );
}
const wide = ref(true);
onMounted(() => {
  const mq = window.matchMedia("(min-width: 850px)");
  const update = () => {
    wide.value = mq.matches;
  };
  update();
  mq.addEventListener("change", update);
  onBeforeUnmount(() => mq.removeEventListener("change", update));
});
const width = computed(() => (wide.value ? 760 : 360));
const geometry = computed(() => {
  const d = props.diagram;
  if (!d) return null;
  const w = width.value,
    x = wide.value ? 176 : 96,
    mid = w / 2,
    right = w - x;
  const gap = 27,
    height = Math.max(
      250,
      180 + Math.max(d.incoming.length, d.outgoing.length) * gap,
    );
  const total = d.incoming.reduce((n, row) => n + row.amount, 0);
  const scale =
    (height - 60 - Math.max(d.incoming.length, d.outgoing.length) * gap) /
    total;
  const midTop = (height - total * scale) / 2;
  const nodes: Array<
    FlowBand & {
      x: number;
      y: number;
      anchor: "start" | "end";
      path: string;
      size: number;
    }
  > = [];
  for (const [side, list] of [d.incoming, d.outgoing].entries()) {
    let y = (height - total * scale - (list.length - 1) * gap) / 2,
      m = midTop;
    for (const band of list) {
      const size = band.amount * scale,
        cy = y + size / 2,
        my = m + size / 2;
      const x1 = side ? mid + 5 : x,
        x2 = side ? right : mid - 5,
        y1 = side ? my : cy,
        y2 = side ? cy : my;
      const dx = (x2 - x1) * 0.47;
      nodes.push({
        ...band,
        x: side ? right + 6 : x - 6,
        y: cy,
        anchor: side ? "start" : "end",
        path: `M ${x1} ${y1} C ${x1 + dx} ${y1} ${x2 - dx} ${y2} ${x2} ${y2}`,
        size,
      });
      y += size + gap;
      m += size;
    }
  }
  return { nodes, height, mid, midTop, midHeight: total * scale, x, right };
});
const inspection = useChartInspection();
const { selected, active } = inspection;
const selectedNode = computed(() =>
  selected.value === undefined
    ? undefined
    : geometry.value?.nodes[Number(selected.value)],
);
const activeNode = computed(() =>
  active.value === undefined
    ? undefined
    : geometry.value?.nodes[Number(active.value)],
);
watch(() => props.diagram, inspection.clear);
const color = (tone: FlowBand["tone"]) =>
  ({
    in: "var(--chart-positive)",
    out: "var(--chart-negative)",
    balance: "var(--chart-net)",
    mixed: "var(--chart-neutral)",
  })[tone];
function shortLabel(label: string) {
  const chars = Array.from(label),
    max = wide.value ? 17 : 9;
  return chars.length > max ? `${chars.slice(0, max - 1).join("")}…` : label;
}
</script>
<template>
  <section class="ds-panel">
    <div class="ds-report-heading">
      <h4 class="ds-panel-title">お金の流れ</h4>
      <DesignButton
        appearance="more"
        trailing-icon="i-lucide-chevron-right"
        :disabled="
          !!selected &&
          (!selectedNode ||
            !interactive(selectedNode) ||
            selectedNode.key === 'other')
        "
        @click="select(selectedNode)"
        >{{
          selected ? "内訳を見る" : "すべて見る"
        }}</DesignButton
      >
    </div>
    <div class="ds-flow-legend">
      <div>
        期首残高<strong class="block ds-text-sm ds-text tabular-nums">{{
          formatYen(opening)
        }}</strong>
      </div>
      <div v-if="adjustment">
        開始残高登録・調整<strong
          class="block ds-text-sm ds-text tabular-nums"
          >{{
            formatYen(adjustment)
          }}</strong
        >
      </div>
      <div v-if="mixed">
        混合取引の増減<strong class="block ds-text-sm ds-text tabular-nums">{{
          formatYen(mixed)
        }}</strong>
      </div>
      <div>
        入金<strong class="block ds-text-sm ds-text tabular-nums">{{
          formatYen(inflow)
        }}</strong>
      </div>
      <div>
        出金<strong class="block ds-text-sm ds-text tabular-nums">{{
          formatYen(outflow)
        }}</strong>
      </div>
      <div>
        期末残高<strong class="block ds-text-sm ds-text tabular-nums">{{
          formatYen(ending)
        }}</strong>
      </div>
    </div>
    <!-- biome-ignore lint/a11y/useSemanticElements: SVG chart contains focusable flow nodes. -->
    <svg
      v-if="geometry"
      :viewBox="`0 0 ${width} ${geometry.height}`"
      class="ds-flow-chart block h-auto w-full"
      role="group"
      aria-label="期首・入金から現預金を経由し出金・期末残高へ流れる図"
    >
      <title>お金の流れ</title>
      <text
        :x="geometry.x / 2"
        y="13"
        text-anchor="middle"
        class="ds-flow-axis-label"
      >
        期首・入金
      </text>
      <text
        :x="geometry.mid"
        y="13"
        text-anchor="middle"
        class="ds-flow-axis-label"
      >
        現預金
      </text>
      <text
        :x="geometry.right + geometry.x / 2"
        y="13"
        text-anchor="middle"
        class="ds-flow-axis-label"
      >
        出金・期末
      </text>
      <!-- biome-ignore lint/a11y/noStaticElementInteractions: Keyboard accessible node labels mirror flow bands. -->
      <path
        v-for="(node, i) in geometry.nodes"
        :key="`band-${i}`"
        :d="node.path"
        fill="none"
        :stroke="color(node.tone)"
        :stroke-width="node.size"
        class="ds-flow-band"
        :class="{
          'is-pinned': selected === String(i),
          'is-pin-dimmed': selected !== undefined && selected !== String(i),
          'is-preview': active === String(i),
          'is-preview-dimmed':
            selected === undefined &&
            active !== undefined &&
            active !== String(i),
        }"
        @click="inspection.toggle(String(i))"
        @pointerenter="inspection.preview(String(i), $event)"
        @pointerleave="inspection.leave(String(i))"
      />
      <rect
        :x="geometry.mid - 5"
        :y="geometry.midTop"
        width="10"
        :height="geometry.midHeight"
        rx="2"
        fill="var(--text-secondary)"
      />
      <!-- biome-ignore lint/a11y/useSemanticElements: SVG node labels cannot contain native HTML buttons. -->
      <g
        v-for="(node, i) in geometry.nodes"
        :key="`node-${i}`"
        role="button"
        tabindex="0"
        :aria-label="`${node.label} ${formatYen(node.amount)}`"
        class="ds-flow-node"
        :aria-pressed="selected === String(i)"
        :class="{
          'is-pinned': selected === String(i),
          'is-pin-dimmed': selected !== undefined && selected !== String(i),
          'is-preview': active === String(i),
        }"
        @pointerenter="inspection.preview(String(i), $event)"
        @pointerleave="inspection.leave(String(i))"
        @focus="inspection.focus(String(i))"
        @blur="inspection.blur(String(i))"
        @click="inspection.toggle(String(i))"
        @keydown.enter.prevent="inspection.toggle(String(i))"
        @keydown.space.prevent="inspection.toggle(String(i))"
      >
        <rect
          :x="node.anchor === 'end' ? 0 : geometry.right"
          :y="node.y - 12"
          :width="geometry.x"
          height="24"
          rx="3"
          fill="transparent"
        />
        <text
          :x="node.x"
          :y="node.y - 2"
          :text-anchor="node.anchor"
          class="ds-flow-label"
        >
          {{ shortLabel(node.label) }}
        </text>
        <text
          :x="node.x"
          :y="node.y + 10"
          :text-anchor="node.anchor"
          class="ds-flow-axis-label"
        >
          {{ formatYen(node.amount) }}
        </text>
      </g>
    </svg>
    <p v-else class="ds-empty">
      対象の流れがないか、図にできない残高・入出金です。
    </p>
    <p
      v-if="activeNode && shortLabel(activeNode.label) !== activeNode.label"
      class="ds-note"
      aria-live="polite"
    >
      {{ activeNode.label }}
    </p>
    <p v-if="mixedCount" class="ds-note">
      期首残高を含む混合取引が{{
        mixedCount
      }}件。配賦せず、増減は別の帯で表示します。
    </p>
    <p class="ds-note">
      現金・預金が対象。同一取引内の対象口座間振替、開始残高・混合調整は入出金に含めません。
    </p>
  </section>
</template>
