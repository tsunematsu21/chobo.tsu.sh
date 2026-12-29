<script setup lang="ts">
import type { Scope } from "../utils/explore";
import type { Transaction } from "../utils/ledger";
import type { defaults, Range } from "../utils/period";
import {
  type ActiveFilter,
  type FilterField,
  filterLabels,
} from "../utils/transaction-filters";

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
type Popup =
  | { kind: "add" }
  | { kind: "chip"; field: FilterField; label: string; index: number };
const popup = ref<Popup>();
const adding = computed(() => popup.value?.kind === "add");
const newField = ref<FilterField>();
const openFilter = computed(() =>
  popup.value?.kind === "chip" ? popup.value : undefined,
);
watch(
  () => !!popup.value,
  (open) => emit("editing", open),
  { flush: "sync" },
);
const activeFields = computed(
  () => new Set(props.filters.map((filter) => filter.field)),
);
const available = computed(() =>
  (Object.keys(filterLabels) as FilterField[]).filter(
    (field) => !activeFields.value.has(field),
  ),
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
const menu = ref<HTMLElement>();
const popoverContent = { align: "start" as const, sideOffset: 6 };
const menuUi = {
  content:
    "w-[min(92vw,16rem)] max-h-[min(75dvh,var(--reka-popper-available-height))] overflow-y-auto p-2",
};
const editorUi = {
  content:
    "w-[min(92vw,26rem)] max-h-[min(75dvh,var(--reka-popper-available-height))] overflow-y-auto p-3 sm:p-4",
};
function toggleAdd(open: boolean) {
  if (open) {
    newField.value = undefined;
    popup.value = { kind: "add" };
  } else if (adding.value) popup.value = undefined;
}
function chooseField(field: FilterField) {
  newField.value = field;
}
function backToFields() {
  newField.value = undefined;
  void nextTick(() =>
    menu.value
      ?.querySelector<HTMLElement>("button")
      ?.focus({ preventScroll: true }),
  );
}
function toggleEditor(filter: ActiveFilter, open: boolean) {
  if (open) {
    popup.value = {
      kind: "chip",
      field: filter.field,
      label: filter.label,
      index: displayed.value.findIndex((item) => item.field === filter.field),
    };
  } else if (openFilter.value?.field === filter.field) {
    popup.value = undefined;
    void nextTick(() => {
      // A removed condition no longer has an anchor to return focus to.
      // Do not steal focus from an outside click.
      const active = document.activeElement;
      if (
        !popup.value &&
        !activeFields.value.has(filter.field) &&
        (!active ||
          active === document.body ||
          active.closest("[data-active-filter-editor]"))
      )
        emit("focus-results");
    });
  }
}
</script>

<template>
  <div class="flex flex-wrap items-center gap-2 border-b border-default pb-3">
    <UPopover
      :open="adding"
      :content="popoverContent"
      :ui="newField ? editorUi : menuUi"
      @update:open="toggleAdd"
    >
      <UButton
        type="button"
        icon="i-lucide-filter"
        color="neutral"
        variant="outline"
        class="shrink-0 min-h-11 sm:min-h-9"
        >絞り込み</UButton
      >
      <template #content="{ close }">
        <fieldset
          v-if="!newField"
          ref="menu"
          class="space-y-1 min-w-0"
          aria-label="追加する条件"
        >
          <legend class="px-2 py-1 text-xs font-medium text-muted">
            追加する条件
          </legend>
          <UButton
            v-for="field in available"
            :key="field"
            type="button"
            color="neutral"
            variant="ghost"
            trailing-icon="i-lucide-chevron-right"
            class="w-full min-h-11 justify-between"
            @click="chooseField(field)"
            >{{
              filterLabels[field]
            }}</UButton
          >
          <template v-if="!available.length">
            <p class="p-2 text-sm text-muted">すべての条件を追加済みです。</p>
            <UButton
              class="min-h-10 w-full justify-center"
              variant="soft"
              @click="close"
              >完了</UButton
            >
          </template>
        </fieldset>
        <div v-else class="space-y-3">
          <UButton
            type="button"
            variant="ghost"
            color="neutral"
            icon="i-lucide-chevron-left"
            class="min-h-11 sm:min-h-9"
            @click="backToFields"
            >条件を選ぶ</UButton
          >
          <TransactionFilterEditor
            :key="newField"
            v-model="query"
            v-model:period="period"
            :field="newField"
            :rows="rows"
            :options="options"
            :limits="limits"
            auto-focus
            @close="close"
          />
        </div>
      </template>
    </UPopover>
    <ul
      v-if="displayed.length"
      class="flex min-w-0 max-w-full flex-wrap gap-2"
      aria-label="絞り込み中の条件"
    >
      <li
        v-for="filter in displayed"
        :key="filter.field"
        class="inline-flex min-w-0 max-w-full items-stretch overflow-hidden rounded-lg border border-primary/30 bg-primary/5 text-sm"
      >
        <UPopover
          :open="openFilter?.field === filter.field"
          :content="popoverContent"
          :ui="editorUi"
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
            <TransactionFilterEditor
              v-model="query"
              v-model:period="period"
              :field="filter.field"
              :rows="rows"
              :options="options"
              :limits="limits"
              @close="close"
            />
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
    <UButton
      v-if="filters.length"
      variant="ghost"
      color="neutral"
      class="ml-auto shrink-0 min-h-11 sm:min-h-9"
      @click="emit('reset')"
      >すべて解除</UButton
    >
  </div>
</template>
