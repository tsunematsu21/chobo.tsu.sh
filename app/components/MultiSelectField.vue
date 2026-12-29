<script setup lang="ts">
const props = defineProps<{
  items: { value: string; label: string; description?: string }[];
  label: string;
  placeholder: string;
  searchPlaceholder?: string;
  filterFields?: string[];
}>();
const selection = defineModel<string[]>({ required: true });
const id = useId();
const triggerId = `multi-select-${id}`;
const searchId = `multi-search-${id}`;
const chipArea = ref<HTMLElement>();
const menuOpen = ref(false);
const frozenHeight = ref<number>();

const selected = computed(() => {
  const choices = new Map(props.items.map((item) => [item.value, item]));
  return selection.value.map(
    (value) => choices.get(value) ?? { value, label: value },
  );
});
const searchInput = computed(() => ({
  id: searchId,
  ...(props.searchPlaceholder ? { placeholder: props.searchPlaceholder } : {}),
}));
function setOpen(open: boolean) {
  if (open && !menuOpen.value) {
    // Keep the trigger anchored while selections change. The menu itself
    // shows every current choice; the outer chips resize after closing.
    frozenHeight.value = chipArea.value?.getBoundingClientRect().height ?? 0;
  }
  menuOpen.value = open;
  if (!open) frozenHeight.value = undefined;
}
function remove(value: string, inMenu = false) {
  // Move focus before the focused removal chip disappears. When the menu is
  // open, keep the user in its search input so they can continue selecting.
  document
    .getElementById(inMenu ? searchId : triggerId)
    ?.focus({ preventScroll: true });
  selection.value = selection.value.filter((item) => item !== value);
}
</script>
<template>
  <div class="w-full min-w-0 max-w-full">
    <div
      ref="chipArea"
      :inert="menuOpen"
      :style="
        frozenHeight === undefined
          ? undefined
          : { height: `${frozenHeight}px`, overflow: 'hidden' }
      "
      :class="{
        'mb-1':
          frozenHeight === undefined ? selected.length > 0 : frozenHeight > 0,
      }"
    >
      <SelectedValueChips
        :items="selected"
        :label="label"
        @remove="remove($event)"
      />
    </div>
    <USelectMenu
      :id="triggerId"
      v-model="selection"
      :open="menuOpen"
      :items="items"
      multiple
      value-key="value"
      :filter-fields="filterFields"
      :search-input="searchInput"
      :content="{ prioritizePosition: true, sticky: 'always' }"
      :aria-label="label"
      :placeholder="placeholder"
      class="w-full min-w-0 min-h-11 sm:min-h-10 pointer-coarse:min-h-11"
      :ui="{
        content:
          'max-w-[calc(100vw-1rem)] max-h-[min(19rem,var(--reka-combobox-content-available-height,19rem))]',
        input: 'shrink-0',
        item: 'pointer-coarse:min-h-11',
        viewport: 'min-h-10',
      }"
      @update:open="setOpen"
    >
      <span class="min-w-0 truncate" :class="!selected.length && 'text-dimmed'">
        {{ selected.length ? `${selected.length}件選択中` : placeholder }}
      </span>
      <template #content-top>
        <SelectedValueChips
          :items="selected"
          :label="label"
          in-menu
          @remove="remove($event, true)"
        />
      </template>
    </USelectMenu>
  </div>
</template>
