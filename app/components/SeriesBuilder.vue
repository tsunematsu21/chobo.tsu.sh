<script setup lang="ts">
import {
  criteria,
  type Definition,
  groupOptions,
  groupReason,
  lineName,
  methods,
  type Subgroup,
  sourceLine,
  subgroupReason,
  subgroups,
} from "../utils/explore";
import type { Transaction } from "../utils/ledger";
import { defaults, type Range } from "../utils/period";
import { expression, operators, seriesLabels } from "../utils/series";

const props = defineProps<{ rows: Transaction[]; options: string[] }>();
const config = defineModel<Definition>({ required: true });
const period = defineModel<Range>("period", { required: true });
const limits = computed(() => defaults(props.rows));
const open = ref(
  config.value.lines.length === 1 ? (config.value.lines[0]?.id ?? "") : "",
);
const labels = computed(() => seriesLabels(config.value));
const inputs = computed(() =>
  config.value.lines.map((line) => ({
    label: `${labels.value.get(line.id)} · ${lineName(line)}`,
    value: line.id,
  })),
);
const ops = Object.entries(operators).map(([value, label]) => ({
  value,
  label: value === "ratio" ? "÷（%）" : label,
}));
function nextId() {
  const used = new Set(
    [...config.value.lines, ...config.value.formulas].map((l) => l.id),
  );
  for (let i = 0; ; i++) {
    const id = i < 26 ? String.fromCharCode(65 + i) : `Q${i + 1}`;
    if (!used.has(id)) return id;
  }
}
function addLine() {
  const line = sourceLine(nextId(), "all");
  config.value.lines.push(line);
  open.value = line.id;
}
function addFormula() {
  const [a, b] = config.value.lines;
  if (a && b)
    config.value.formulas.push({
      left: a.id,
      right: b.id,
      op: "difference",
      id: nextId(),
      visible: true,
      name: "",
    });
}
function referenced(id: string) {
  return config.value.formulas.some((f) => f.left === id || f.right === id);
}
function blocked(group: Definition["group"], subgroup: Subgroup) {
  for (const { scope } of config.value.lines) {
    const q = criteria(scope, { group, subgroup });
    const reason = groupReason(q, group) || subgroupReason(q, subgroup);
    if (reason) return reason;
  }
  return "";
}
function option(value: string, label: string, reason: string) {
  return {
    value,
    label: reason ? `${label}（利用不可）` : label,
    disabled: !!reason,
  };
}
const primary = computed(() =>
  Object.entries(groupOptions).map(([v, l]) =>
    option(v, l, blocked(v as Definition["group"], "none")),
  ),
);
const secondary = computed(() =>
  Object.entries(subgroups).map(([v, l]) =>
    option(v, l, blocked(config.value.group, v as Subgroup)),
  ),
);
const subgroupDisabled = computed(
  () =>
    !secondary.value.some((item) => item.value !== "none" && !item.disabled),
);
</script>
<template>
  <div class="series-builder space-y-3">
    <div class="space-y-2 border-b border-default pb-4">
      <h4 class="text-sm font-medium">期間・グループ化</h4>
      <div class="common-fields grid grid-cols-1 items-end gap-3">
        <div class="min-w-0 space-y-1 text-xs text-muted">
          <span>期間</span>
          <PeriodFilter v-model:range="period" :limits="limits" />
        </div>
        <div class="grouping-fields grid grid-cols-1 gap-2">
          <UFormField
            label="グループ化"
            class="min-w-0 grid gap-1 text-xs text-muted"
          >
            <USelect
              v-model="config.group"
              :items="primary"
              aria-label="グループ化"
              class="w-full min-h-10"
            />
          </UFormField>
          <UFormField
            label="サブグループ化"
            class="min-w-0 grid gap-1 text-xs text-muted"
          >
            <USelect
              v-model="config.subgroup"
              :items="secondary"
              :disabled="subgroupDisabled"
              aria-label="サブグループ化"
              class="w-full min-h-10 disabled:opacity-50"
            />
          </UFormField>
        </div>
      </div>
      <p v-if="subgroupDisabled" class="text-xs text-muted">
        {{ blocked(config.group, "account") || "月別を選ぶと利用できます。" }}
      </p>
      <p
        v-else-if="blocked(config.group, 'account')"
        class="text-xs text-muted"
      >
        {{ blocked(config.group, "account") }}
      </p>
    </div>
    <h4 class="text-sm font-medium">集計する勘定科目</h4>
    <div class="series-grid grid items-start gap-3">
      <div
        v-for="(line, i) in config.lines"
        :key="line.id"
        class="min-w-0 rounded-lg border border-default p-3"
      >
        <div class="flex gap-2 items-center">
          <button
            type="button"
            class="flex grow min-w-0 min-h-10 items-center gap-2 text-left"
            :aria-expanded="open === line.id"
            @click="open = open === line.id ? '' : line.id"
          >
            <span class="text-sm font-bold text-primary">{{
              labels.get(line.id)
            }}</span><span class="truncate font-semibold text-sm">{{
              lineName(line)
            }}</span><UIcon
              :name="
                open === line.id
                  ? 'i-lucide-chevron-up'
                  : 'i-lucide-chevron-down'
              "
              class="shrink-0"
            />
          </button>
          <USwitch
            v-model="line.visible"
            size="sm"
            :aria-label="`${labels.get(line.id)}を表示`"
          />
          <UButton
            v-if="config.lines.length > 1"
            :disabled="referenced(line.id)"
            :title="
              referenced(line.id)
                ? '参照している計算式を先に変更してください'
                : '削除'
            "
            :aria-label="`${labels.get(line.id)}を削除`"
            variant="ghost"
            color="neutral"
            icon="i-lucide-x"
            @click="config.lines.splice(i, 1)"
          />
        </div>
        <p class="mt-1 text-xs text-muted">
          {{ methods[line.scope.method] }} ·
          {{
            line.scope.method === "count"
              ? "取引ごとに1件"
              : line.scope.method === "sum" || line.scope.method === "running"
                ? line.scope.reverse
                  ? "符号反転"
                  : "帳簿の符号"
                : "対象口座の増減"
          }}
        </p>
        <div v-if="open === line.id" class="mt-3 space-y-3">
          <UFormField label="表示名（任意）" class="grid gap-1 text-sm">
            <UInput
              v-model="line.name"
              :aria-label="`${labels.get(line.id)}の表示名`"
              :placeholder="lineName({ ...line, name: '' })"
              class="w-full"
              :ui="{ base: 'h-10' }"
            />
          </UFormField>
          <QueryControls
            v-model="line.scope"
            :line-id="line.id"
            :rows="rows"
            :options="options"
          />
        </div>
      </div>
      <div
        v-for="(f, i) in config.formulas"
        :key="f.id"
        class="min-w-0 space-y-2 rounded-lg border border-default p-3"
      >
        <div class="flex items-center gap-2">
          <strong class="text-primary text-sm">{{ labels.get(f.id) }}</strong>
          <span class="text-sm grow">計算式　{{ expression(f, labels) }}</span>
          <USwitch
            v-model="f.visible"
            size="sm"
            :aria-label="`${labels.get(f.id)}を表示`"
          />
          <UButton
            variant="ghost"
            color="neutral"
            icon="i-lucide-x"
            :aria-label="`${labels.get(f.id)}を削除`"
            @click="config.formulas.splice(i, 1)"
          />
        </div>
        <UFormField label="表示名（任意）" class="grid gap-1 text-sm">
          <UInput
            v-model="f.name"
            placeholder="計算式"
            :aria-label="`${labels.get(f.id)}の表示名`"
            class="w-full"
            :ui="{ base: 'h-10' }"
          />
        </UFormField>
        <div class="grid grid-cols-[1fr_auto_1fr] gap-1">
          <USelect
            v-model="f.left"
            :items="inputs"
            :aria-label="`${labels.get(f.id)}の左辺`"
            class="min-w-0"
          />
          <USelect
            v-model="f.op"
            :items="ops"
            :aria-label="`${labels.get(f.id)}の演算子`"
          />
          <USelect
            v-model="f.right"
            :items="inputs"
            :aria-label="`${labels.get(f.id)}の右辺`"
            class="min-w-0"
          />
        </div>
      </div>
    </div>
    <div class="flex flex-wrap gap-2">
      <UButton
        variant="outline"
        icon="i-lucide-plus"
        color="neutral"
        @click="addLine"
        >勘定科目を追加</UButton
      >
      <UButton
        variant="outline"
        icon="i-lucide-plus"
        color="neutral"
        :disabled="config.lines.length < 2"
        @click="addFormula"
        >計算式を追加</UButton
      >
    </div>
    <p v-if="config.lines.length < 2" class="text-xs text-muted">
      勘定科目を2つ追加すると計算式を作れます。
    </p>
  </div>
</template>

<style scoped>
.series-builder {
  container-type: inline-size;
}
@container (min-width: 40rem) {
  .common-fields {
    grid-template-columns: minmax(0, 1fr) minmax(0, 2fr);
  }
  .series-grid {
    grid-template-columns: repeat(auto-fit, minmax(18rem, 1fr));
  }
}
@container (min-width: 22rem) {
  .grouping-fields {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
