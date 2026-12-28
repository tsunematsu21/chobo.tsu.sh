<script setup lang="ts">
import { accountLabels } from "../utils/account-label";
import {
  type AccountTrendSide,
  monthlyBalanceAccounts,
  monthlyCashAccounts,
} from "../utils/account-trend";
import { compositionColor } from "../utils/composition";
import { compactYen, formatYen, type Transaction } from "../utils/ledger";
import { type Account, type Detail, shares } from "../utils/statements";
import { uiCopy } from "../utils/ui-copy";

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
const chartPanel = ref<HTMLElement>();
const accountLabel = computed(() =>
  accountLabels(
    entries.value.map((entry) => entry.name),
    props.kind === "balance",
  ),
);
const series = computed(() =>
  entries.value.map((entry, index) => ({
    name: entry.name,
    amount: entry.amount,
    key: `series${index}`,
    label: accountLabel.value(entry.name) || uiCopy.unallocated,
    color: compositionColor(index),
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
const proportions = computed(() => shares(entries.value));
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
          class="chobo-segment rounded-md px-3 py-2 text-sm font-medium"
          :aria-pressed="side === index"
          @click="side = index === 0 ? 0 : 1"
        >
          {{ label }}
        </button>
      </fieldset>
      <h3 class="font-semibold">
        {{ currentLabel }}の{{
          kind === "balance"
            ? "月末残高推移（勘定科目別）"
            : "月別推移（相手勘定科目別）"
        }}
      </h3>
      <p class="mt-1 text-xs text-muted">
        {{
          kind === "balance"
            ? "各月末までの累計残高。取引のない月は前月の残高を繰り越します。"
            : "選択した対象口座の相手勘定科目別の入出金。記録がない月は0円です。"
        }}
      </p>
      <div
        class="mt-4 grid gap-3 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] xl:gap-5"
      >
        <div ref="chartPanel" class="min-w-0 scroll-mt-4 lg:scroll-mt-24">
          <p class="text-xs font-medium text-muted">
            表示中の{{ amountLabel }}
          </p>
          <p class="mt-1 text-lg font-semibold tabular-nums">
            <AnimatedYen :value="displayed" />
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
            :transition="true"
            :aria-label="`${currentLabel}の${kind === 'balance' ? '月末残高推移（勘定科目別）' : '月別推移（相手勘定科目別）'}`"
          />
          <p v-else class="py-8 text-center text-sm text-muted">
            {{
              entries.length
                ? uiCopy.chooseVisible
                : "該当する科目はありません。"
            }}
          </p>
          <p v-if="kind === 'balance'" class="mt-1 text-xs text-muted">
            負の残高は0円より下に表示します。
          </p>
        </div>
        <div
          class="min-w-0 border-t border-default pt-3 xl:border-t-0 xl:border-l xl:pt-0 xl:pl-5"
        >
          <div
            v-if="entries.length"
            class="flex flex-wrap items-center justify-between gap-2 text-xs text-muted"
          >
            <h4 class="text-xs font-medium text-muted">
              {{
                kind === "balance" ? "勘定科目別内訳" : "相手勘定科目別内訳"
              }}（{{ visible.length }}/{{ entries.length }}件表示）
            </h4>
            <div class="flex flex-wrap gap-2 text-primary">
              <button
                type="button"
                class="inline-flex min-h-9 items-center rounded px-1 underline underline-offset-4 xl:hidden"
                @click="chartPanel?.scrollIntoView({ block: 'start' })"
              >
                グラフへ
              </button>
              <button
                type="button"
                class="inline-flex min-h-9 items-center rounded px-1 underline underline-offset-4 hover:bg-muted/40"
                @click="hidden = new Set()"
              >
                {{ uiCopy.showAll }}
              </button>
              <button
                type="button"
                class="inline-flex min-h-9 items-center rounded px-1 underline underline-offset-4 hover:bg-muted/40"
                @click="hidden = new Set(entries.map((entry) => entry.name))"
              >
                {{ uiCopy.hideAll }}
              </button>
            </div>
          </div>
          <p v-if="entries.length" class="mb-1 text-xs text-muted">
            {{
              proportions
                ? "構成比は非表示の項目も含めた全体に対する割合です。"
                : uiCopy.noComposition
            }}
          </p>
          <AccountList
            :title="`${currentLabel}の${kind === 'balance' ? '勘定科目' : '相手勘定科目'}`"
            :entries="entries"
            :omit-root="kind === 'balance'"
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
        </div>
      </div>
    </UCard>
  </div>
</template>
