<script setup lang="ts">
import { formatYen } from "../utils/ledger";
import { type Account, type Detail, shares } from "../utils/statements";

const props = defineProps<{
  title: string;
  entries: Account[];
  composition?: boolean;
}>();
defineEmits<{ drill: [item: Detail] }>();
const percentages = computed(() =>
  props.composition ? shares(props.entries) : null,
);
</script>
<template>
  <UCard v-if="entries.length" class="min-w-0">
    <h3 class="font-semibold">{{ title }}</h3>
    <div class="mt-2 divide-y divide-default">
      <button
        v-for="(entry, index) in entries"
        :key="entry.name"
        type="button"
        class="flex w-full items-center gap-2 py-3 text-left text-sm hover:bg-muted/40"
        @click="
          $emit('drill', {
            name: `${title} · ${entry.name || '相手科目に配分できない取引'} · ${formatYen(entry.amount)}`,
            ids: entry.ids,
          })
        "
      >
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
      </button>
    </div>
  </UCard>
</template>
