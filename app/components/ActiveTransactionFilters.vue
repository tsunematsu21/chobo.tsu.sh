<script setup lang="ts">
import type { Scope } from "../utils/explore";
import type { Transaction } from "../utils/ledger";
import type { defaults, Range } from "../utils/period";
import type { ActiveFilter, FilterField } from "../utils/transaction-filters";

const props = defineProps<{
  filters: ActiveFilter[];
  rows: Transaction[];
  options: string[];
  limits: ReturnType<typeof defaults>;
}>();
const query = defineModel<Scope>({ required: true });
const period = defineModel<Range>("period", { required: true });
const emit = defineEmits<{
  editing: [open: boolean];
  "focus-results": [];
  remove: [field: FilterField];
  reset: [];
}>();
const openFilter = ref<{ field: FilterField; label: string; index: number }>();
const activeFields = computed(
  () => new Set(props.filters.map((filter) => filter.field)),
);
// Keep the anchor while a filter is being cleared or replaced in its editor.
const displayed = computed(() => {
  const open = openFilter.value;
  if (!open || activeFields.value.has(open.field)) return props.filters;
  const filters = [...props.filters];
  filters.splice(open.index, 0, {
    field: open.field,
    label: open.label,
    value: "未指定",
    fullValue: "未指定",
  });
  return filters;
});
function toggleEditor(filter: ActiveFilter, open: boolean) {
  if (open) {
    openFilter.value = {
      field: filter.field,
      label: filter.label,
      index: displayed.value.findIndex((item) => item.field === filter.field),
    };
    emit("editing", true);
  } else if (openFilter.value?.field === filter.field) {
    openFilter.value = undefined;
    emit("editing", false);
    void nextTick(() => {
      // If the edited condition disappeared, the popover no longer has an
      // anchor to return focus to. Do not steal focus from an outside click.
      const active = document.activeElement;
      if (
        !openFilter.value &&
        !activeFields.value.has(filter.field) &&
        (!active ||
          active === document.body ||
          active.closest("[data-active-filter-editor]"))
      )
        emit("focus-results");
    });
  }
}
function editorContent(filter: ActiveFilter) {
  return {
    align: "start" as const,
    sideOffset: 6,
    "aria-label": `${filter.label}を変更`,
  };
}
function applyPeriod(next: Range, close: () => void) {
  period.value = next;
  close();
}
</script>

<template>
  <div v-if="displayed.length" class="space-y-2 border-b border-default pb-3">
    <div class="flex min-w-0 items-center justify-between gap-3">
      <h4 class="text-sm font-medium text-muted">絞り込み中</h4>
      <UButton
        variant="ghost"
        color="neutral"
        class="shrink-0 min-h-10"
        :disabled="!filters.length"
        @click="emit('reset')"
        >すべて解除</UButton
      >
    </div>
    <ul class="flex flex-wrap gap-2" aria-label="絞り込み中の条件">
      <li
        v-for="filter in displayed"
        :key="filter.field"
        class="inline-flex min-w-0 max-w-full items-stretch overflow-hidden rounded-lg border border-primary/30 bg-primary/5 text-sm"
      >
        <UPopover
          :open="openFilter?.field === filter.field"
          :content="editorContent(filter)"
          :ui="{
            content:
              'w-[min(92vw,26rem)] max-h-[min(75dvh,var(--reka-popper-available-height))] overflow-y-auto p-3 sm:p-4',
          }"
          @update:open="toggleEditor(filter, $event)"
        >
          <button
            type="button"
            class="flex min-w-0 items-center gap-1.5 min-h-11 sm:min-h-9 px-2.5 text-left hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-[-2px]"
            :class="{ 'bg-primary/10': openFilter?.field === filter.field }"
            :title="`${filter.label}：${filter.fullValue}`"
            :aria-label="`${filter.label}：${filter.fullValue}を変更`"
          >
            <span class="shrink-0 text-muted font-medium">{{
              filter.label
            }}</span>
            <span class="min-w-0 truncate font-medium text-highlighted">{{
              filter.value
            }}</span>
            <UIcon
              :name="
                openFilter?.field === filter.field
                  ? 'i-lucide-chevron-up'
                  : 'i-lucide-chevron-down'
              "
              class="size-3.5 shrink-0 text-muted"
              aria-hidden="true"
            />
          </button>
          <template #content="{ close }">
            <div class="min-w-0" data-active-filter-editor>
              <PeriodPicker
                v-if="filter.field === 'period'"
                :range="period"
                :limits="limits"
                @apply="applyPeriod($event, close)"
                @cancel="close"
              />
              <template v-else>
                <QueryFilterField
                  v-model="query"
                  :field="filter.field"
                  line-id="active-filter"
                  :rows="rows"
                  :options="options"
                />
                <div class="mt-3 flex justify-end border-t border-default pt-3">
                  <UButton class="min-h-10" variant="soft" @click="close"
                    >完了</UButton
                  >
                </div>
              </template>
            </div>
          </template>
        </UPopover>
        <button
          type="button"
          class="grid min-w-11 sm:min-w-9 shrink-0 place-items-center border-l border-primary/20 text-muted hover:bg-primary/15 hover:text-highlighted focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-[-2px]"
          :aria-label="`${filter.label}の条件を解除`"
          :title="`${filter.label}の条件を解除`"
          :disabled="!activeFields.has(filter.field)"
          @click="emit('remove', filter.field)"
        >
          <UIcon name="i-lucide-x" class="size-4" aria-hidden="true" />
        </button>
      </li>
    </ul>
  </div>
</template>
