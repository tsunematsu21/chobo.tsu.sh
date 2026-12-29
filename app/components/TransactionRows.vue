<script setup lang="ts">
import { accountLabel } from "../utils/account-label";
import { formatYen } from "../utils/ledger";
import type { WidgetResult } from "../utils/series";

const props = defineProps<{
  entries: ReturnType<WidgetResult["details"]>;
  showDebit: boolean;
}>();
const batchSize = 100;
const visibleCount = ref(batchSize);
const sentinel = ref<HTMLElement>();
const detailList = ref<HTMLElement>();
const canObserve = ref(false);
const expanded = ref<number[]>([]);
let observer: IntersectionObserver | undefined;
function loadMore() {
  visibleCount.value += batchSize;
}
watch(
  sentinel,
  (next, previous) => {
    if (previous) observer?.unobserve(previous);
    if (next) observer?.observe(next);
  },
  { flush: "post" },
);
onMounted(() => {
  if (typeof IntersectionObserver === "undefined") return;
  canObserve.value = true;
  observer = new IntersectionObserver((entries) => {
    if (entries.some((entry) => entry.isIntersecting)) loadMore();
  });
  if (sentinel.value) observer.observe(sentinel.value);
});
onBeforeUnmount(() => observer?.disconnect());
watch(
  () => props.entries,
  () => {
    visibleCount.value = batchSize;
    expanded.value = [];
    nextTick(() => detailList.value?.scrollTo({ top: 0 }));
  },
);
function toggle(id: number) {
  expanded.value = expanded.value.includes(id)
    ? expanded.value.filter((n) => n !== id)
    : [...expanded.value, id];
}
</script>
<template>
  <div ref="detailList" class="analysis-details-list divide-y divide-default">
    <div
      v-for="{ row, parts, accounts } in entries.slice(0, visibleCount)"
      :key="row.id"
    >
      <button
        type="button"
        class="flex w-full items-center gap-2 py-3 text-left text-sm hover:bg-elevated"
        :aria-expanded="expanded.includes(row.id)"
        @click="toggle(row.id)"
      >
        <span class="min-w-0 grow break-words"
          ><span class="block text-xs text-muted">{{ row.date }}</span>{{
            row.description
          }}<span class="block text-xs text-muted">{{
            [...accounts].map((a) => accountLabel(a)).join(" / ")
          }}</span></span
        >
        <strong class="max-w-[48%] text-right tabular-nums break-words">{{
          showDebit
            ? `借方計 ${formatYen(row.postings.reduce((sum, posting) => sum + Math.max(0, posting.amount), 0))}`
            : parts.join(" / ")
        }}</strong>
        <UIcon
          :name="
            expanded.includes(row.id)
              ? 'i-lucide-chevron-up'
              : 'i-lucide-chevron-down'
          "
          class="shrink-0"
        />
      </button>
      <div
        v-if="expanded.includes(row.id)"
        class="ml-3 border-l border-default pl-3 pb-3 text-sm"
      >
        <p class="text-xs text-muted">仕訳全体（帳簿の符号）</p>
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
    <div
      v-if="visibleCount < entries.length"
      ref="sentinel"
      class="min-h-8 py-2 text-center text-xs text-muted"
    >
      <UButton
        v-if="!canObserve"
        variant="ghost"
        color="neutral"
        @click="loadMore"
        >さらに表示</UButton
      >
      <span v-else>続きを表示…</span>
    </div>
  </div>
</template>
<style scoped>
@media (min-width: 768px) {
  .analysis-details-list {
    max-height: min(68vh, 52rem);
    overflow-y: auto;
    scrollbar-gutter: stable;
  }
}
</style>
