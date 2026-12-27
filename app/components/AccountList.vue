<script setup lang="ts">
import { formatYen } from "../utils/ledger";
import { type Account, type Detail, shares } from "../utils/statements";

const props = defineProps<{
  title: string;
  entries: Account[];
  composition?: boolean;
  bars?: boolean;
  expense?: boolean;
}>();
defineEmits<{ drill: [item: Detail] }>();
const percentages = computed(() =>
  props.composition ? shares(props.entries) : null,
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
  <UCard v-if="entries.length || bars" class="min-w-0">
    <h3 class="font-semibold">{{ title }}</h3>
    <p v-if="!entries.length" class="mt-3 text-sm text-muted">
      該当する科目はありません。
    </p>
    <div class="mt-2 divide-y divide-default">
      <button
        v-for="(entry, index) in entries"
        :key="entry.name"
        type="button"
        class="w-full py-3 text-left text-sm hover:bg-muted/40"
        @click="
          $emit('drill', {
            name: `${title} · ${entry.name || '相手科目に配分できない取引'} · ${formatYen(entry.amount)}`,
            ids: entry.ids,
          })
        "
      >
        <span class="flex items-center gap-2">
          <span class="min-w-0 flex-1 break-all">{{
            entry.name || "配分不可（取引全体）"
          }}</span>
          <span v-if="percentages" class="text-xs text-muted"
            >{{ percentages[index] }}%</span
          >
          <span class="tabular-nums">{{ formatYen(entry.amount) }}</span>
          <UIcon
            name="i-lucide-chevron-right"
            class="size-4 shrink-0 text-muted"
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
              entry.amount < 0 || expense
                ? 'bg-[var(--chobo-expense)]'
                : 'bg-[var(--chobo-income)]'
            "
            :style="{
              width: `${(Math.abs(entry.amount) / scale.max) * (scale.signed ? 50 : 100)}%`,
              right: entry.amount < 0 ? '50%' : undefined,
              left: entry.amount >= 0 && scale.signed ? '50%' : undefined,
            }"
          />
        </span>
      </button>
    </div>
  </UCard>
</template>
