<script setup lang="ts">
import { categoryName, formatYen, type Transaction } from "../utils/ledger";
import { pieSlices } from "../utils/period";
import {
  type Account,
  type AccountGroup,
  accountGroups,
  type CategoryMerchant,
  categoryMerchants,
  type Detail,
  shares,
} from "../utils/statements";

const props = defineProps<{
  title: string;
  entries: Account[];
  rows: Transaction[];
  expense?: boolean;
}>();
const emit = defineEmits<{
  drill: [item: Detail];
  category: [scope: { category: string; merchant?: string }];
}>();
const merchants = computed(() =>
  categoryMerchants(props.rows, !!props.expense),
);
const groups = computed(() => accountGroups(props.entries));
const total = computed(() =>
  groups.value.reduce((sum, g) => sum + g.amount, 0),
);
const percentages = computed(() => shares(groups.value));
const palette = [
  "#528478",
  "#b66f59",
  "#537da1",
  "#bf933e",
  "#90759f",
  "#648eab",
  "#a15d7a",
  "#839352",
  "#a56a3a",
  "#53657c",
  "#7989a7",
  "#bd907d",
  "#66866b",
  "#c4a35a",
  "#9b638f",
  "#626f9a",
];
const color = (index: number) =>
  palette[index] ?? `hsl(${(index * 137.508) % 360} 40% 50%)`;
const pie = computed(() => {
  const slices = pieSlices(groups.value);
  return slices
    ? `conic-gradient(${slices.map((s, i) => `${color(i)} ${s.start}% ${s.end}%`).join(", ")})`
    : null;
});
const scale = computed(() =>
  groups.value.reduce((max, g) => Math.max(max, Math.abs(g.amount)), 1),
);
const signed = computed(() => groups.value.some((g) => g.amount < 0));
function label(group: AccountGroup) {
  return props.expense ? categoryName(group.key) : group.key;
}
function groupDrill(group: AccountGroup, merchant?: CategoryMerchant) {
  if (props.expense)
    emit("category", { category: group.key, merchant: merchant?.key });
  else
    emit("drill", {
      name: `${props.title} · ${label(group)}${merchant ? ` · ${merchant.name}` : ""} · ${formatYen(merchant?.amount ?? group.amount)}`,
      ids: merchant?.ids ?? group.ids,
    });
}
function accountDrill(entry: Account) {
  emit("drill", {
    name: `${props.title} · ${entry.name} · ${formatYen(entry.amount)}`,
    ids: entry.ids,
  });
}
function hasDetails(group: AccountGroup) {
  return (
    group.accounts.length > 1 ||
    group.accounts.some((a) => a.name.split(":").length > 2)
  );
}
</script>

<template>
  <UCard class="min-w-0" as="section" :aria-label="`${title}の内訳`">
    <h3 class="font-semibold">{{ title }}の内訳</h3>
    <p class="mb-4 text-xs text-muted">
      選択した期間{{ expense ? "・返金込み" : "" }}
    </p>
    <div
      v-if="pie"
      aria-hidden="true"
      class="relative mx-auto mb-5 grid aspect-square w-52 max-w-full place-items-center rounded-full"
      :style="{ background: pie }"
    >
      <div
        class="grid size-[62%] place-content-center rounded-full bg-default px-2 text-center"
      >
        <span class="text-xs text-muted">{{
          expense ? "純支出" : "収入合計"
        }}</span>
        <span class="break-all text-lg font-semibold tabular-nums">{{
          formatYen(total)
        }}</span>
      </div>
    </div>
    <p v-else-if="groups.length" class="mb-4 text-xs text-muted">
      合計が0円以下、または負の科目があるため構成比は表示できません。
    </p>
    <div v-if="groups.length" class="divide-y divide-default">
      <details
        v-for="(group, index) in groups"
        :key="group.key"
        class="group py-3"
      >
        <summary
          class="block w-full cursor-pointer list-none rounded-lg text-left hover:bg-muted/40 [&::-webkit-details-marker]:hidden"
        >
          <span class="flex items-center gap-2 text-sm">
            <span
              v-if="pie"
              class="size-3 shrink-0 rounded-sm"
              aria-hidden="true"
              :style="{ background: color(index) }"
            />
            <span class="min-w-0 flex-1 break-all font-medium">{{
              label(group)
            }}</span>
            <span v-if="percentages" class="shrink-0 text-xs text-muted"
              >{{ percentages[index] }}%</span
            >
            <span class="shrink-0 tabular-nums">{{
              formatYen(group.amount)
            }}</span>
            <UIcon
              name="i-lucide-chevron-down"
              class="size-4 shrink-0 text-muted group-open:rotate-180"
            />
          </span>
          <span
            class="relative mt-2 block h-1.5 rounded-full bg-muted"
            aria-hidden="true"
          >
            <span
              v-if="signed"
              class="absolute -inset-y-1 left-1/2 w-px bg-dimmed"
            />
            <span
              class="absolute h-full rounded-full"
              :style="{
                background: pie
                  ? color(index)
                  : group.amount < 0 || expense
                    ? 'var(--chobo-expense)'
                    : 'var(--chobo-income)',
                width: `${percentages ? (group.amount / total) * 100 : (Math.abs(group.amount) / scale) * (signed ? 50 : 100)}%`,
                right: group.amount < 0 ? '50%' : undefined,
                left: group.amount >= 0 && signed ? '50%' : undefined,
              }"
            />
          </span>
        </summary>
        <div class="mt-3 rounded-lg bg-muted/40 p-3">
          <div class="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h4 class="text-xs font-medium text-muted">取引先別</h4>
            <button
              type="button"
              class="text-xs font-medium text-primary underline underline-offset-4"
              @click="groupDrill(group)"
            >
              取引一覧を表示
            </button>
          </div>
          <div class="divide-y divide-default">
            <button
              v-for="merchant in merchants.get(group.key)"
              :key="merchant.key"
              type="button"
              class="flex w-full items-center gap-2 py-2 text-left text-xs hover:bg-muted/60"
              @click="groupDrill(group, merchant)"
            >
              <span class="min-w-0 flex-1 break-words"
                >{{ merchant.name
                }}<span class="mt-0.5 block text-muted"
                  >{{ merchant.count }}件</span
                ></span
              >
              <span class="shrink-0 tabular-nums">{{
                formatYen(merchant.amount)
              }}</span>
              <UIcon
                name="i-lucide-chevron-right"
                class="size-3.5 shrink-0 text-muted"
              />
            </button>
          </div>
          <details v-if="hasDetails(group)" class="mt-2 text-xs text-muted">
            <summary class="cursor-pointer">勘定科目の内訳</summary>
            <button
              v-for="entry in group.accounts"
              :key="entry.name"
              type="button"
              class="flex w-full items-center justify-between gap-2 py-2 text-left hover:bg-muted/40"
              @click="accountDrill(entry)"
            >
              <span class="min-w-0 break-all">{{ entry.name }}</span>
              <span class="shrink-0 tabular-nums">{{
                formatYen(entry.amount)
              }}</span>
            </button>
          </details>
        </div>
      </details>
    </div>
    <p v-else class="py-8 text-center text-sm text-muted">
      この期間に{{ title }}はありません。
    </p>
  </UCard>
</template>
