<script setup lang="ts">
import type { ActiveFilter, FilterField } from "../utils/transaction-filters";

defineProps<{ filters: ActiveFilter[] }>();
const emit = defineEmits<{
  edit: [field: FilterField];
  remove: [field: FilterField];
  reset: [];
}>();
</script>

<template>
  <div v-if="filters.length" class="space-y-2 border-b border-default pb-3">
    <div class="flex min-w-0 items-center justify-between gap-3">
      <h4 class="text-sm font-medium text-muted">
        適用中の条件 <span class="tabular-nums">({{ filters.length }})</span>
      </h4>
      <UButton
        variant="ghost"
        color="neutral"
        class="shrink-0 min-h-10"
        @click="emit('reset')"
        >すべて解除</UButton
      >
    </div>
    <ul class="flex flex-wrap gap-2" aria-label="適用中の絞り込み条件">
      <li
        v-for="filter in filters"
        :key="filter.field"
        class="inline-flex min-w-0 max-w-full items-stretch overflow-hidden rounded-lg border border-primary/30 bg-primary/5 text-sm"
      >
        <button
          type="button"
          class="flex min-w-0 items-center gap-1.5 min-h-11 sm:min-h-9 px-2.5 text-left hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-[-2px]"
          :title="`${filter.label}：${filter.fullValue}`"
          :aria-label="`${filter.label}：${filter.fullValue}を変更`"
          @click="emit('edit', filter.field)"
        >
          <span class="shrink-0 text-muted font-medium">{{
            filter.label
          }}</span>
          <span class="min-w-0 truncate font-medium text-highlighted">{{
            filter.value
          }}</span>
          <UIcon
            name="i-lucide-chevron-down"
            class="size-3.5 shrink-0 text-muted"
            aria-hidden="true"
          />
        </button>
        <button
          type="button"
          class="grid min-w-11 sm:min-w-9 shrink-0 place-items-center border-l border-primary/20 text-muted hover:bg-primary/15 hover:text-highlighted focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-[-2px]"
          :aria-label="`${filter.label}の条件を解除`"
          :title="`${filter.label}の条件を解除`"
          @click="emit('remove', filter.field)"
        >
          <UIcon name="i-lucide-x" class="size-4" aria-hidden="true" />
        </button>
      </li>
    </ul>
  </div>
</template>
