<script setup lang="ts">
import {
  accountLabels,
  categoryName,
  distinctLabels,
} from "../utils/account-label";
import {
  compositionColor as color,
  compositionGradient,
} from "../utils/composition";
import { formatYen, type Transaction } from "../utils/ledger";
import {
  type Account,
  type AccountGroup,
  accountGroups,
  type CategoryMerchant,
  categoryMerchants,
  type Detail,
  shares,
} from "../utils/statements";
import { uiCopy } from "../utils/ui-copy";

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
const accountLabel = computed(() =>
  accountLabels(
    props.entries.map((entry) => entry.name),
    true,
  ),
);
const merchants = computed(() =>
  categoryMerchants(props.rows, !!props.expense),
);
const groups = computed(() => accountGroups(props.entries));
const total = computed(() =>
  groups.value.reduce((sum, g) => sum + g.amount, 0),
);
const percentages = computed(() => shares(groups.value));
const pie = computed(() => compositionGradient(groups.value));
const scale = computed(() =>
  groups.value.reduce((max, g) => Math.max(max, Math.abs(g.amount)), 1),
);
const signed = computed(() => groups.value.some((g) => g.amount < 0));
const groupLabel = computed(() =>
  distinctLabels(
    groups.value.map((group) => group.key),
    (key) => categoryName(key, props.expense ? "expense" : "income"),
  ),
);
function label(group: AccountGroup) {
  return groupLabel.value(group.key);
}
function groupDrill(group: AccountGroup, merchant?: CategoryMerchant) {
  if (props.expense)
    emit("category", { category: group.key, merchant: merchant?.key });
  else
    emit("drill", {
      get name() {
        return `${props.title} · ${label(group)}${merchant ? ` · ${merchant.name}` : ""} · ${formatYen(merchant?.amount ?? group.amount)}`;
      },
      ids: merchant?.ids ?? group.ids,
    });
}
function accountDrill(entry: Account) {
  emit("drill", {
    get name() {
      return `${props.title} · ${accountLabel.value(entry.name)} · ${formatYen(entry.amount)}`;
    },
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
  <section class="report-section" :aria-label="`${title}の内訳`">
    <h3 class="report-heading">{{ title }}の内訳</h3>
    <p class="mb-4 text-xs text-muted">
      選択した期間{{ expense ? "・返金込み" : "" }}
    </p>
    <CompositionDonut
      v-if="pie"
      :gradient="pie"
      :label="expense ? '純支出' : '収入合計'"
      :total="total"
    />
    <p v-else-if="groups.length" class="mb-4 text-xs text-muted">
      {{ uiCopy.noComposition }}
    </p>
    <div v-if="groups.length" class="divide-y divide-default">
      <details
        v-for="(group, index) in groups"
        :key="group.key"
        class="group py-3"
      >
        <summary
          class="block w-full cursor-pointer list-none rounded-lg text-left hover:bg-elevated [&::-webkit-details-marker]:hidden"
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
        <div class="mt-3 border-l-2 border-accented bg-default p-3">
          <p
            v-if="group.accounts.length === 1"
            class="mb-2 break-all text-xs text-muted"
          >
            {{ group.accounts[0]?.name }}
          </p>
          <details v-if="hasDetails(group)" class="mb-2 text-xs text-muted">
            <summary class="cursor-pointer">勘定科目の内訳</summary>
            <button
              v-for="entry in group.accounts"
              :key="entry.name"
              type="button"
              class="flex w-full items-center justify-between gap-2 py-2 text-left hover:bg-elevated"
              :aria-label="`${accountLabel(entry.name)} ${entry.name}の${uiCopy.viewDetails}`"
              @click="accountDrill(entry)"
            >
              <span class="min-w-0 break-all"
                ><AccountCaption
                  :account="entry.name"
                  omit-root
                  :label="accountLabel(entry.name)"
                /><span
                  v-if="
                    group.accounts.length > 1 &&
                    entry.name !== accountLabel(entry.name)
                  "
                  class="block text-xs text-muted"
                  >{{
                    entry.name
                  }}</span
                ></span
              >
              <span class="shrink-0 tabular-nums">{{
                formatYen(entry.amount)
              }}</span>
            </button>
          </details>
          <div class="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h4 class="text-xs font-medium text-muted">
              取引先別 · {{ group.ids.length }}件の取引
            </h4>
            <button
              type="button"
              class="inline-flex min-h-9 items-center rounded px-1 text-xs font-medium text-primary underline underline-offset-4 hover:bg-muted/40"
              @click="groupDrill(group)"
            >
              {{ uiCopy.viewDetails }}
            </button>
          </div>
          <div class="divide-y divide-default">
            <button
              v-for="merchant in merchants.get(group.key)"
              :key="merchant.key"
              type="button"
              class="flex w-full items-center gap-2 py-2 text-left text-xs hover:bg-muted/60"
              :aria-label="`${merchant.name}の${uiCopy.viewDetails}`"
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
        </div>
      </details>
    </div>
    <p v-else class="py-8 text-center text-sm text-muted">
      この期間に{{ title }}はありません。
    </p>
  </section>
</template>
