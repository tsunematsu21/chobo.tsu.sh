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
  inspect: [metric: "positive" | "negative", key?: string, label?: string];
}>();
function interactive(node: FlowBand) {
  return node.tone === "in" || node.tone === "out";
}
function select(node: FlowBand) {
  if (interactive(node))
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
    <h4 class="ds-panel-title">お金の流れ</h4>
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
      <path
        v-for="(node, i) in geometry.nodes"
        :key="`band-${i}`"
        :d="node.path"
        fill="none"
        :stroke="color(node.tone)"
        :stroke-width="node.size"
      />
      <rect
        :x="geometry.mid - 5"
        :y="geometry.midTop"
        width="10"
        :height="geometry.midHeight"
        rx="2"
        fill="var(--text-secondary)"
      />
      <!-- biome-ignore lint/a11y/noStaticElementInteractions: Only inbound and outbound nodes act as interactive buttons. -->
      <g
        v-for="(node, i) in geometry.nodes"
        :key="`node-${i}`"
        :role="interactive(node) ? 'button' : undefined"
        :tabindex="interactive(node) ? 0 : undefined"
        :aria-label="`${node.label} ${formatYen(node.amount)}`"
        :class="{ 'ds-flow-node': interactive(node) }"
        @click="select(node)"
        @keydown.enter.prevent="select(node)"
        @keydown.space.prevent="select(node)"
      >
        <rect
          v-if="interactive(node)"
          :x="node.anchor === 'end' ? 0 : geometry.right"
          :y="node.y - 12"
          :width="geometry.x"
          height="24"
          rx="3"
          fill="transparent"
        />
        <title>{{ node.label }} {{ formatYen(node.amount) }}</title>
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
      表示できる流れがないか、残高・入出金を正しく図にできません。
    </p>
    <p v-if="geometry" class="ds-note">
      入金元・出金先を選ぶと、その内訳を表示します。
    </p>
    <p v-if="mixedCount" class="ds-note">
      期首残高を含む混合取引が{{
        mixedCount
      }}件あります。推測で配賦せず、増減がある場合は独立した帯で表示します。
    </p>
    <p class="ds-note">
      対象は現金・預金。対象口座間の同一取引内の振替と、開始残高登録・混合調整は通常の入出金に含めません。
    </p>
  </section>
</template>
