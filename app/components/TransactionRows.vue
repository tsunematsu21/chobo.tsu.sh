<script setup lang="ts">
import { accountLabel } from "../utils/account-label";
import { formatYen } from "../utils/ledger";
import type { WidgetResult } from "../utils/series";

const props = defineProps<{
  entries: ReturnType<WidgetResult["details"]>;
  showDebit: boolean;
}>();
const expanded = ref<number[]>([]);
watch(
  () => props.entries,
  () => {
    expanded.value = [];
  },
);
function toggle(id: number) {
  expanded.value = expanded.value.includes(id)
    ? expanded.value.filter((n) => n !== id)
    : [...expanded.value, id];
}
</script>
<template>
  <div class="divide-y divide-muted">
    <div v-for="{ row, parts, accounts } in entries" :key="row.id">
      <button
        type="button"
        class="transaction-row grid w-full items-center gap-x-3 gap-y-1 rounded-md px-2 py-3 text-left text-sm hover:bg-elevated focus-visible:outline-2 focus-visible:outline-primary"
        :aria-expanded="expanded.includes(row.id)"
        @click="toggle(row.id)"
      >
        <time
          :datetime="row.date"
          class="transaction-date text-xs sm:text-sm tabular-nums text-muted"
          >{{
            row.date
          }}</time
        >
        <span class="transaction-description min-w-0 break-words">
          <span
            class="transaction-name block font-medium text-highlighted break-words min-w-0"
            >{{
              row.description
            }}</span
          >
          <span
            class="transaction-accounts mt-0.5 block text-xs leading-relaxed text-muted break-words min-w-0"
            >{{
              [...accounts].map((a) => accountLabel(a)).join(" / ")
            }}</span
          >
        </span>
        <span
          class="transaction-amount min-w-0 text-right tabular-nums break-words"
        >
          <span v-if="showDebit" class="block text-xs font-normal text-muted"
            >借方計</span
          >
          <strong class="text-base font-semibold text-highlighted">{{
            showDebit
              ? formatYen(
                  row.postings.reduce(
                    (sum, posting) => sum + Math.max(0, posting.amount),
                    0,
                  ),
                )
              : parts.join(" / ")
          }}</strong>
        </span>
        <UIcon
          :name="
            expanded.includes(row.id)
              ? 'i-lucide-chevron-up'
              : 'i-lucide-chevron-down'
          "
          class="transaction-chevron size-4 shrink-0 text-muted"
        />
      </button>
      <div v-if="expanded.includes(row.id)" class="pb-3">
        <div class="ml-3 border-l border-default pl-3 text-sm">
          <p class="text-xs text-muted">仕訳（借方＋・貸方−）</p>
          <p
            v-for="(posting, i) in row.postings"
            :key="i"
            class="flex justify-between gap-2 break-all py-1"
          >
            <span>{{ posting.account }}</span
            ><span>{{ formatYen(posting.amount) }}</span>
          </p>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.transaction-row {
  grid-template-columns: minmax(0, 1fr) minmax(0, 38%) auto;
  grid-template-areas: "date amount chevron" "name amount chevron" "accounts accounts accounts";
}
.transaction-date {
  grid-area: date;
}
.transaction-description {
  display: contents;
}
.transaction-name {
  grid-area: name;
}
.transaction-accounts {
  grid-area: accounts;
}
.transaction-amount {
  grid-area: amount;
}
.transaction-chevron {
  grid-area: chevron;
}
@media (min-width: 640px) {
  .transaction-description {
    display: block;
    grid-area: description;
  }
  .transaction-row {
    grid-template-columns: 6rem minmax(0, 1fr) minmax(0, 30%) auto;
    grid-template-areas: "date description amount chevron";
  }
}
</style>
