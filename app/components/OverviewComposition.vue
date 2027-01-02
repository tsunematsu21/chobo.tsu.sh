<script setup lang="ts">
import { compositionColor } from "../utils/composition";
import type { OverviewEntry } from "../utils/financial-overview";
import { formatYen } from "../utils/ledger";
import { shares } from "../utils/statements";

type Entry = OverviewEntry & { count?: number };
type LegendEntry = Entry & { id: string; aggregate?: boolean };
const props = defineProps<{
  label: string;
  entries: Entry[];
  apply?: boolean;
  compact?: boolean;
}>();
const emit = defineEmits<{ inspect: [key?: string] }>();
const inspection = useChartInspection();
const { selected, active } = inspection;
const expanded = ref(false);
watch(
  () => props.entries,
  () => {
    expanded.value = false;
    inspection.clear();
  },
);
const all = computed<LegendEntry[]>(() =>
  props.entries.map((e) => ({ ...e, id: "entry:" + e.key })),
);
const nonzero = computed(() =>
  all.value.filter((e) => e.amount !== 0).sort((a, b) => b.amount - a.amount),
);
const total = computed(() => all.value.reduce((sum, e) => sum + e.amount, 0));
const valid = computed(() => shares(nonzero.value) !== null);
const visible = computed<LegendEntry[]>(() => {
  if (!valid.value) return [];
  let rest = total.value,
    count = 0;
  while (
    count < nonzero.value.length &&
    (count < 5 || rest > total.value * 0.12)
  ) {
    rest -= nonzero.value[count]?.amount ?? 0;
    count++;
  }
  if (count > 16) return [];
  return [
    ...nonzero.value.slice(0, count),
    ...(count < nonzero.value.length
      ? [
          {
            id: "aggregate",
            key: "",
            label: `その他 ${nonzero.value.length - count}項目`,
            amount: rest,
            aggregate: true,
          },
        ]
      : []),
  ];
});
const donut = computed(() => visible.value.length > 0);
const legend = computed(() => (donut.value ? visible.value : all.value));
const children = computed(() =>
  donut.value && !props.compact && visible.value.some((item) => item.aggregate)
    ? nonzero.value.filter(
        (entry) => !visible.value.some((item) => item.id === entry.id),
      )
    : [],
);
const allLegend = computed(() => [...legend.value, ...children.value]);
function arcId(id: string | undefined) {
  return children.value.some((entry) => entry.id === id) ? "aggregate" : id;
}
const activeArc = computed(() => arcId(active.value));
const selectedArc = computed(() => arcId(selected.value));
function toggleGroup() {
  expanded.value = !expanded.value;
  if (!expanded.value && selectedArc.value === "aggregate") {
    inspection.clear();
    selected.value = "aggregate";
  }
}
const ratio = (amount: number) =>
  valid.value ? ((amount / total.value) * 100).toFixed(1) : undefined;
const arcs = computed(() => {
  let offset = 0;
  return visible.value.map((row, i) => {
    const portion = (row.amount / total.value) * 100;
    const arc = {
      ...row,
      portion,
      offset,
      color: i < 5 ? `var(--pie-tone-${i})` : compositionColor(i),
    };
    offset += portion;
    return arc;
  });
});
const swatch = (id: string) => arcs.value.find((a) => a.id === id)?.color;
const row = computed(() => allLegend.value.find((e) => e.id === active.value));
const centerAmount = computed(() =>
  formatYen(row.value?.amount ?? total.value),
);
const selectedRow = computed(() =>
  allLegend.value.find((e) => e.id === selected.value),
);
function drill() {
  emit(
    "inspect",
    selectedRow.value?.aggregate ? undefined : selectedRow.value?.key,
  );
}
const max = computed(() =>
  Math.max(1, ...all.value.map((e) => Math.abs(e.amount))),
);
</script>
<template>
  <section class="ds-panel ds-composition">
    <div class="ds-report-heading">
      <h4 class="ds-panel-title">{{ label }}</h4>
      <DesignButton
        appearance="more"
        trailing-icon="i-lucide-chevron-right"
        :disabled="apply && (!selected || selectedRow?.aggregate)"
        @click="drill"
        >{{
          apply ? "条件を適用" : selected ? "内訳を見る" : "すべて見る"
        }}</DesignButton
      >
    </div>
    <div
      v-if="legend.length"
      class="ds-donut-layout"
      :class="{ 'ds-no-donut': !donut }"
      :data-compact="!!compact"
    >
      <div v-if="donut" class="ds-donut-figure">
        <svg class="ds-donut" viewBox="0 0 120 120" aria-hidden="true">
          <!-- biome-ignore lint/a11y/noStaticElementInteractions: all arcs have keyboard-accessible legend buttons. -->
          <circle
            v-for="arc in arcs"
            :key="arc.id"
            cx="60"
            cy="60"
            r="43"
            pathLength="100"
            fill="none"
            :stroke="arc.color"
            stroke-width="20"
            :stroke-dasharray="`${arc.portion} ${100 - arc.portion}`"
            :stroke-dashoffset="-arc.offset"
            transform="rotate(-90 60 60)"
            class="ds-donut-arc"
            :class="{
              'is-pinned': selectedArc === arc.id,
              'is-pin-dimmed': !!selectedArc && selectedArc !== arc.id,
              'is-preview': activeArc === arc.id,
            }"
            @pointerenter="inspection.preview(arc.id, $event)"
            @pointerleave="inspection.leave(arc.id)"
            @click="inspection.toggle(arc.id)"
          />
          <template v-for="arc in arcs" :key="'outline-' + arc.id"
            ><circle
              v-if="selectedArc === arc.id"
              cx="60"
              cy="60"
              r="55"
              pathLength="100"
              fill="none"
              stroke="var(--text-primary)"
              stroke-width="2"
              :stroke-dasharray="`${arc.portion} ${100 - arc.portion}`"
              :stroke-dashoffset="-arc.offset"
              transform="rotate(-90 60 60)"
              pointer-events="none"
            /></template
          >
        </svg>
        <div class="ds-donut-center" aria-hidden="true">
          <strong :style="{ '--donut-amount-length': centerAmount.length }">{{
            centerAmount
          }}</strong>
          <span v-if="row">{{ ratio(row.amount) }}%</span>
        </div>
      </div>
      <p v-else class="ds-note">
        {{
          valid
            ? "項目が多いため一覧で表示。"
            : "負の金額または合計0円のため金額のみ表示。"
        }}
      </p>
      <span class="sr-only">合計 {{ formatYen(total) }}</span>
      <ul class="ds-donut-legend">
        <li v-for="item in legend" :key="item.id">
          <div
            :class="{
              'ds-donut-aggregate': item.aggregate && children.length > 0,
            }"
          >
            <button
              type="button"
              class="ds-donut-row"
              :class="{
                'ds-no-key': !swatch(item.id),
                'is-inspected':
                  active === item.id ||
                  (item.aggregate && activeArc === item.id),
              }"
              :aria-pressed="selected === item.id"
              :aria-label="`${item.label} ${formatYen(item.amount)}${ratio(item.amount) === undefined ? '' : ' ' + ratio(item.amount) + '%'}`"
              @pointerenter="inspection.preview(item.id, $event)"
              @pointerleave="inspection.leave(item.id)"
              @focus="inspection.focus(item.id)"
              @blur="inspection.blur(item.id)"
              @click="inspection.toggle(item.id)"
            >
              <i
                v-if="swatch(item.id)"
                class="ds-pie-key"
                :style="{ background: swatch(item.id) }"
                aria-hidden="true"
              />
              <span class="ds-donut-label"
                >{{ item.label
                }}<span v-if="!donut" class="ds-rank-track"
                  ><span
                    class="ds-rank-fill"
                    :style="{
                      width: (Math.abs(item.amount) / max) * 100 + '%',
                      backgroundColor:
                        item.amount < 0 ? 'var(--chart-negative)' : undefined,
                    }"
                  /></span
                ></span
              >
              <span v-if="!compact || !donut" class="ds-donut-value"
                ><strong>{{ formatYen(item.amount) }}</strong
                ><small v-if="ratio(item.amount) !== undefined"
                  >{{ ratio(item.amount) }}%</small
                ><small v-if="item.count !== undefined"
                  >{{ item.count }}件</small
                ></span
              >
            </button>
            <DesignButton
              v-if="item.aggregate && children.length"
              appearance="disclosure"
              icon="i-lucide-chevron-right"
              :aria-label="
                expanded ? 'その他の内訳を閉じる' : 'その他の内訳を表示'
              "
              :aria-expanded="expanded"
              @click="toggleGroup"
            />
          </div>
          <ul
            v-if="item.aggregate && children.length && expanded"
            class="ds-donut-children"
            aria-label="その他の内訳"
          >
            <li v-for="child in children" :key="child.id">
              <button
                type="button"
                class="ds-donut-row ds-no-key ds-donut-child"
                :class="{ 'is-inspected': active === child.id }"
                :aria-pressed="selected === child.id"
                :aria-label="`${child.label} ${formatYen(child.amount)} ${ratio(child.amount)}%`"
                @pointerenter="inspection.preview(child.id, $event)"
                @pointerleave="inspection.leave(child.id)"
                @focus="inspection.focus(child.id)"
                @blur="inspection.blur(child.id)"
                @click="inspection.toggle(child.id)"
              >
                <span class="ds-donut-label">{{ child.label }}</span>
                <span class="ds-donut-value">
                  <strong>{{ formatYen(child.amount) }}</strong>
                  <small>{{ ratio(child.amount) }}%</small>
                  <small v-if="child.count !== undefined"
                    >{{ child.count }}件</small
                  >
                </span>
              </button>
            </li>
          </ul>
        </li>
      </ul>
    </div>
    <p v-else class="ds-note">明細なし</p>
  </section>
</template>
