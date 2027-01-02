<script setup lang="ts">
import {
  type Axis,
  type ReportGroup,
  reportMonthPoints,
} from "../utils/basic-report";
import { formatYen } from "../utils/ledger";
import type { Range } from "../utils/period";

const props = defineProps<{
  groups: ReportGroup[];
  axis: Axis;
  range: Range;
  allowDonut: boolean;
}>();
const emit = defineEmits<{ select: [key: string] }>();
type Mode = "donut" | "list" | "column" | "line";
const perAxis = reactive<Record<Axis, Mode>>({
  account: "list",
  merchant: "list",
  month: "column",
});
const canDonut = computed(
  () =>
    props.allowDonut &&
    props.groups.length > 0 &&
    props.groups.every((row) => row.amount >= 0) &&
    props.groups.reduce((n, row) => n + row.amount, 0) > 0,
);
const mode = computed({
  get: () =>
    perAxis[props.axis] === "donut" && !canDonut.value
      ? "list"
      : perAxis[props.axis],
  set: (value: Mode) => {
    perAxis[props.axis] = value;
  },
});
const modes = computed<{ value: Mode; label: string; disabled?: boolean }[]>(
  () =>
    props.axis === "month"
      ? [
          { value: "column", label: "棒グラフ" },
          { value: "line", label: "折れ線" },
          { value: "list", label: "一覧" },
        ]
      : [
          { value: "list", label: "一覧" },
          { value: "donut", label: "ドーナツ", disabled: !canDonut.value },
        ],
);
const max = computed(() =>
  Math.max(1, ...props.groups.map((row) => Math.abs(row.amount))),
);
const timePoints = computed(() => reportMonthPoints(props.groups, props.range));
const hasPriorMonths = computed(
  () =>
    props.axis === "month" &&
    props.groups.some((row) => row.key < props.range.start),
);
</script>
<template>
  <div class="ds-breakdown">
    <div class="ds-report-heading">
      <span class="ds-basis">表示形式</span><DesignSegments
        v-model="mode"
        class="ds-chart-tabs"
        label="表示形式"
        :options="modes"
      />
    </div>
    <p v-if="hasPriorMonths" class="ds-note">
      期末残高の内訳として、選択期間より前の月も表示しています。
    </p>
    <p v-if="!groups.length" class="ds-note">対象の取引がありません。</p>
    <template v-else>
      <OverviewComposition
        v-if="mode === 'donut'"
        label="構成比"
        :entries="groups"
        apply
        @inspect="
          (key) => {
            if (key !== undefined) emit('select', key);
          }
        "
      />
      <OverviewTrend
        v-else-if="mode === 'column' || mode === 'line'"
        :points="timePoints"
        apply
        :mode="mode === 'line' ? 'single-line' : 'single-bar'"
        :labels="['', '', '金額']"
        label="月別の金額"
        @select="
          (month) => {
            if (month) emit('select', month);
          }
        "
      />
      <div v-if="mode !== 'donut'" class="ds-group">
        <DesignRow
          v-for="row in groups"
          :key="row.key"
          @click="emit('select', row.key)"
        >
          <span class="ds-rank-label"
            ><strong>{{ row.label }}</strong
            ><span v-if="mode === 'list'" class="ds-rank-track"
              ><span
                class="ds-rank-fill"
                :style="{
                  width: `${(Math.abs(row.amount) / max) * 100}%`,
                  background:
                    row.amount < 0 ? 'var(--chart-negative)' : undefined,
                }"
              /></span
            ></span
          >
          <span class="ds-breakdown-value"
            ><strong>{{ formatYen(row.amount) }}</strong
            ><small>{{ row.count }}件</small></span
          >
          <UIcon
            name="i-lucide-chevron-right"
            class="ds-icon"
            aria-hidden="true"
          />
        </DesignRow>
      </div>
    </template>
  </div>
</template>
