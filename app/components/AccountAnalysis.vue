<script setup lang="ts">
import {
  type AccountTrendSide,
  monthlyBalanceAccounts,
  monthlyCashAccounts,
} from "../utils/account-trend";
import { compactYen, formatYen, type Transaction } from "../utils/ledger";
import type { Account, Detail } from "../utils/statements";

const props = defineProps<{
  kind: "balance" | "cash";
  rows: Transaction[];
  months: string[];
  groups: [Account[], Account[]];
  selected?: string[];
}>();
const emit = defineEmits<{ drill: [item: Detail] }>();
const side = ref<AccountTrendSide>(0);
const labels = computed(() =>
  props.kind === "balance" ? ["資産", "負債"] : ["入金", "出金"],
);
const currentLabel = computed(() => labels.value[side.value] ?? "");
const entries = computed(() => props.groups[side.value]);
const hidden = ref(new Set<string>());
const palette = [
  "#528478",
  "#b66f59",
  "#537da1",
  "#bf933e",
  "#90759f",
  "#839352",
  "#a15d7a",
  "#648eab",
  "#a56a3a",
  "#53657c",
  "#bd907d",
  "#66866b",
  "#c4a35a",
  "#626f9a",
];
const series = computed(() =>
  entries.value.map((entry, index) => ({
    name: entry.name,
    amount: entry.amount,
    key: `series${index}`,
    label: entry.name || "配分不可（取引全体）",
    color: palette[index] ?? `hsl(${(index * 137.508) % 360} 45% 49%)`,
  })),
);
const visible = computed(() =>
  series.value.filter((entry) => !hidden.value.has(entry.name)),
);
const colors = computed(
  () => new Map(series.value.map((entry) => [entry.name, entry.color])),
);
const chartCategories = computed(() =>
  visible.value.map(({ key, label, color }) => ({ key, label, color })),
);
const monthEntries = computed(() =>
  props.kind === "balance"
    ? monthlyBalanceAccounts(props.rows, props.months, side.value)
    : monthlyCashAccounts(
        props.rows,
        props.months,
        props.selected ?? [],
        side.value,
      ),
);
const data = computed<
  Array<{ label: string } & Record<string, string | number>>
>(() => {
  const singleYear = props.months.every(
    (month) => month.slice(0, 4) === props.months[0]?.slice(0, 4),
  );
  return props.months.map((month, index) => {
    const amounts = new Map(
      (monthEntries.value[index] ?? []).map((entry) => [
        entry.name,
        entry.amount,
      ]),
    );
    return {
      label: singleYear
        ? `${Number(month.slice(5))}月`
        : month.replace("-", "/"),
      ...Object.fromEntries(
        visible.value.map((entry) => [entry.key, amounts.get(entry.name) ?? 0]),
      ),
    };
  });
});
const total = computed(() =>
  series.value.reduce((sum, entry) => sum + entry.amount, 0),
);
const displayed = computed(() =>
  visible.value.reduce((sum, entry) => sum + entry.amount, 0),
);
const amountLabel = computed(() =>
  props.kind === "balance" ? "月末残高" : "期間合計",
);
watch(
  [side, () => props.rows, () => props.months, () => props.selected],
  () => {
    hidden.value = new Set();
  },
);
function toggle(name: string, checked: boolean) {
  const next = new Set(hidden.value);
  if (checked) next.delete(name);
  else next.add(name);
  hidden.value = next;
}
</script>

<template>
  <div
    class="space-y-4"
    :aria-label="`${kind === 'balance' ? '資産・負債' : '資金の流れ'}の詳細分析`"
  >
    <UCard>
      <fieldset
        :aria-label="
          kind === 'balance' ? '資産・負債の分析軸' : '入金・出金の分析軸'
        "
        class="mb-4 grid grid-cols-2 gap-1 rounded-lg border border-default bg-muted/40 p-1"
      >
        <button
          v-for="(label, index) in labels"
          :key="label"
          type="button"
          class="rounded-md px-3 py-2 text-sm font-medium"
          :class="
            side === index
              ? 'bg-primary text-inverted'
              : 'text-muted hover:text-highlighted'
          "
          :aria-pressed="side === index"
          @click="side = index === 0 ? 0 : 1"
        >
          {{ label }}
        </button>
      </fieldset>
      <h3 class="font-semibold">
        {{ currentLabel }}の勘定科目別{{
          kind === "balance" ? "残高推移" : "月別推移"
        }}
      </h3>
      <p class="mt-1 text-xs text-muted">
        {{
          kind === "balance"
            ? "各月末までの累計残高。取引のない月は前月の残高を繰り越します。"
            : "選択した対象口座の相手科目別の入出金。記録がない月は0円です。"
        }}
      </p>
      <p class="mt-4 text-xs font-medium text-muted">
        表示中の{{ amountLabel }}
      </p>
      <p class="mt-1 text-lg font-semibold tabular-nums">
        {{ formatYen(displayed) }}
        <span
          v-if="visible.length !== series.length"
          class="text-xs font-normal text-muted"
          >／ {{ formatYen(total) }}（全体）</span
        >
      </p>
      <UChart
        v-if="visible.length && data.length"
        type="bar"
        stacked
        :data="data"
        index="label"
        :categories="chartCategories"
        :height="260"
        :format="compactYen"
        :legend="false"
        :transition="false"
        :aria-label="`${currentLabel}の勘定科目別推移`"
      />
      <p v-else class="py-8 text-center text-sm text-muted">
        {{
          entries.length
            ? "表示する科目を選択してください。"
            : "該当する科目はありません。"
        }}
      </p>
      <p v-if="kind === 'balance'" class="mt-1 text-xs text-muted">
        負の残高は0円より下に表示します。
      </p>
      <div
        v-if="entries.length"
        class="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-default pt-3 text-xs text-muted"
      >
        <span>{{ visible.length }}/{{ entries.length }}件表示</span>
        <div class="flex gap-3 text-primary">
          <button
            type="button"
            class="underline underline-offset-4"
            @click="hidden = new Set()"
          >
            すべて表示
          </button>
          <button
            type="button"
            class="underline underline-offset-4"
            @click="hidden = new Set(entries.map((entry) => entry.name))"
          >
            すべて非表示
          </button>
        </div>
      </div>
      <AccountList
        :title="`${currentLabel}の${kind === 'balance' ? '勘定科目' : '相手科目'}`"
        :entries="entries"
        :rows="rows"
        :kind="kind"
        :selected="selected"
        :expense="side === 1"
        :hidden="hidden"
        :colors="colors"
        bars
        composition
        embedded
        @toggle="toggle"
        @drill="emit('drill', $event)"
      />
    </UCard>
  </div>
</template>
