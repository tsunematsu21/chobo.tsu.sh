<script setup lang="ts">
import { UCard } from "#components";
import { accountLabels } from "../utils/account-label";
import { compositionColor, compositionGradient } from "../utils/composition";
import { formatYen, type Transaction } from "../utils/ledger";
import {
  type Account,
  type CategoryMerchant,
  type Detail,
  shares,
  statementMerchants,
} from "../utils/statements";
import { uiCopy } from "../utils/ui-copy";

const props = defineProps<{
  title: string;
  omitRoot?: boolean;
  entries: Account[];
  rows: Transaction[];
  kind: "balance" | "cash";
  selected?: string[];
  composition?: boolean;
  donutLabel?: string;
  subtitle?: string;
  bars?: boolean;
  expense?: boolean;
  embedded?: boolean;
  hidden?: ReadonlySet<string>;
  colors?: ReadonlyMap<string, string>;
}>();
const emit = defineEmits<{
  drill: [item: Detail];
  toggle: [name: string, checked: boolean];
}>();
const rowIndex = computed(
  () => new Map(props.rows.map((row) => [row.id, row])),
);
const scope = computed(() => new Set(props.selected ?? []));
const accountLabel = computed(() =>
  accountLabels(
    props.entries.map((entry) => entry.name),
    props.omitRoot,
  ),
);
const merchants = computed(
  () =>
    new Map(
      props.entries.map((entry) => [
        entry.name,
        statementMerchants(entry, rowIndex.value, props.kind, scope.value),
      ]),
    ),
);
function drill(entry: Account, merchant?: CategoryMerchant) {
  emit("drill", {
    get name() {
      return `${props.title} · ${accountLabel.value(entry.name) || uiCopy.unallocated}${merchant ? ` · ${merchant.name}` : ""} · ${formatYen(merchant?.amount ?? entry.amount)}`;
    },
    ids: merchant?.ids ?? entry.ids,
  });
}
const percentages = computed(() =>
  props.composition ? shares(props.entries) : null,
);
const total = computed(() =>
  props.entries.reduce((sum, entry) => sum + entry.amount, 0),
);
const pie = computed(() =>
  props.donutLabel ? compositionGradient(props.entries) : null,
);
const scale = computed(() => {
  let max = 0;
  let signed = false;
  for (const { amount } of props.entries) {
    max = Math.max(max, Math.abs(amount));
    if (amount < 0) signed = true;
  }
  return { max, signed };
});
</script>
<template>
  <component
    :is="embedded ? 'div' : UCard"
    v-if="entries.length || bars"
    class="min-w-0"
  >
    <h3 v-if="!embedded" class="font-semibold">{{ title }}</h3>
    <p v-if="subtitle" class="mb-4 text-xs text-muted">{{ subtitle }}</p>
    <CompositionDonut
      v-if="pie && donutLabel"
      :gradient="pie"
      :label="donutLabel"
      :total="total"
    />
    <p v-else-if="donutLabel && entries.length" class="mb-4 text-xs text-muted">
      {{ uiCopy.noComposition }}
    </p>
    <p v-if="!entries.length" class="mt-3 text-sm text-muted">
      該当する科目はありません。
    </p>
    <div class="mt-2 divide-y divide-default">
      <div
        v-for="(entry, index) in entries"
        :key="entry.name"
        class="flex items-start gap-2"
      >
        <label
          v-if="hidden"
          class="grid size-9 shrink-0 cursor-pointer place-items-center self-start mt-1"
          ><span class="sr-only"
            >{{ accountLabel(entry.name) || "配分不可" }}のグラフ表示</span
          ><input
            type="checkbox"
            :aria-label="`${accountLabel(entry.name) || '配分不可'}のグラフ表示`"
            class="size-4 shrink-0 accent-primary"
            :checked="!hidden.has(entry.name)"
            @change="
              emit(
                'toggle',
                entry.name,
                ($event.target as HTMLInputElement).checked,
              )
            "
          ></label
        >
        <details class="group min-w-0 flex-1 py-3 text-sm">
          <summary
            class="block w-full cursor-pointer list-none rounded-lg hover:bg-muted/40 [&::-webkit-details-marker]:hidden"
          >
            <span class="flex items-center gap-2">
              <span
                v-if="colors || pie"
                aria-hidden="true"
                class="size-3 shrink-0 rounded-sm"
                :style="{
                  background:
                    colors?.get(entry.name) ?? compositionColor(index),
                }"
              />
              <span class="min-w-0 flex-1 break-words [overflow-wrap:anywhere]"
                ><AccountCaption
                  :account="entry.name"
                  :omit-root="omitRoot"
                  :label="accountLabel(entry.name) || uiCopy.unallocated"
                /></span
              >
              <span v-if="percentages" class="text-xs text-muted"
                >{{ percentages[index] }}%</span
              >
              <span
                class="shrink-0 font-semibold tabular-nums text-highlighted"
                >{{
                  formatYen(entry.amount)
                }}</span
              >
              <UIcon
                name="i-lucide-chevron-down"
                class="size-4 shrink-0 text-muted group-open:rotate-180"
              />
            </span>
            <span
              v-if="bars && scale.max"
              aria-hidden="true"
              class="relative mt-2 block h-1.5 rounded-full bg-muted"
            >
              <span
                v-if="scale.signed"
                class="absolute left-1/2 -inset-y-1 w-px bg-dimmed"
              />
              <span
                class="absolute h-full rounded-full"
                :class="
                  !pie && (entry.amount < 0 || expense)
                    ? 'bg-[var(--chobo-expense)]'
                    : 'bg-[var(--chobo-income)]'
                "
                :style="{
                  background: pie ? compositionColor(index) : undefined,
                  width: `${pie ? (entry.amount / total) * 100 : (Math.abs(entry.amount) / scale.max) * (scale.signed ? 50 : 100)}%`,
                  right: entry.amount < 0 ? '50%' : undefined,
                  left: entry.amount >= 0 && scale.signed ? '50%' : undefined,
                }"
              />
            </span>
          </summary>
          <div class="mt-3 rounded-lg bg-muted/40 p-3">
            <p v-if="entry.name" class="mb-2 break-all text-xs text-muted">
              {{ entry.name }}
            </p>
            <div class="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h4 class="text-xs font-medium text-muted">
                取引先別 · {{ entry.ids.length }}件の取引
              </h4>
              <button
                type="button"
                class="inline-flex min-h-9 items-center rounded px-1 text-xs font-medium text-primary underline underline-offset-4 hover:bg-muted/40"
                @click="drill(entry)"
              >
                {{ uiCopy.viewDetails }}
              </button>
            </div>
            <div class="divide-y divide-default">
              <button
                v-for="merchant in merchants.get(entry.name)"
                :key="merchant.key"
                type="button"
                class="flex w-full items-center gap-2 py-2 text-left text-xs hover:bg-muted/60"
                :aria-label="`${merchant.name}の${uiCopy.viewDetails}`"
                @click="drill(entry, merchant)"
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
    </div>
  </component>
</template>
