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
const menuMarker = ref<HTMLElement>();
const showInMenu = ref(false);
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
// Use the outer list whenever the popover leaves it in view. When there
// is no space for that list (including an initially empty selection), the
// selected values move into the open menu instead.
watch(
  menuMarker,
  (marker, _, onCleanup) => {
    const content = marker?.closest<HTMLElement>('[data-slot="content"]');
    if (!content) return;
    let clipped = false;
    function updatePlacement() {
      if (!menuOpen.value) return;
      const bounds = chipArea.value?.getBoundingClientRect();
      const viewport = window.visualViewport;
      const top = viewport?.offsetTop ?? 0;
      const bottom = top + (viewport?.height ?? window.innerHeight);
      showInMenu.value =
        !bounds ||
        !frozenHeight.value ||
        clipped ||
        content?.dataset.side !== "bottom" ||
        bounds.top < top ||
        bounds.bottom > bottom;
    }
    const observer = new MutationObserver(updatePlacement);
    observer.observe(content, {
      attributes: true,
      attributeFilter: ["data-side"],
    });
    const intersection = new IntersectionObserver(
      ([entry]) => {
        clipped = (entry?.intersectionRatio ?? 0) < 0.99;
        updatePlacement();
      },
      { threshold: 0.99 },
    );
    if (chipArea.value) intersection.observe(chipArea.value);
    window.addEventListener("scroll", updatePlacement, true);
    window.addEventListener("resize", updatePlacement);
    window.visualViewport?.addEventListener("resize", updatePlacement);
    updatePlacement();
    onCleanup(() => {
      observer.disconnect();
      intersection.disconnect();
      window.removeEventListener("scroll", updatePlacement, true);
      window.removeEventListener("resize", updatePlacement);
      window.visualViewport?.removeEventListener("resize", updatePlacement);
    });
  },
  { flush: "post" },
);

function setOpen(open: boolean) {
  if (open && !menuOpen.value) {
    // Keep the trigger anchored while selections change. Resize the outer
    // list only once the menu closes.
    frozenHeight.value = chipArea.value?.getBoundingClientRect().height ?? 0;
    showInMenu.value = true;
  }
  menuOpen.value = open;
  if (!open) {
    frozenHeight.value = undefined;
    showInMenu.value = false;
  }
}
function keepMenuOpen(event: CustomEvent<{ originalEvent: PointerEvent }>) {
  if (
    !showInMenu.value &&
    chipArea.value?.contains(event.detail.originalEvent.target as Node)
  ) {
    event.preventDefault();
  }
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
      :inert="menuOpen && showInMenu"
      :style="
        frozenHeight === undefined
          ? undefined
          : { height: `${frozenHeight}px`, overflow: 'hidden' }
      "
      :class="{
        invisible: menuOpen && showInMenu,
        'mb-1':
          frozenHeight === undefined ? selected.length > 0 : frozenHeight > 0,
      }"
    >
      <SelectedValueChips
        :items="selected"
        :label="label"
        @remove="remove($event, menuOpen)"
      />
    </div>
    <span :id="`${triggerId}-count`" class="sr-only">
      {{ selected.length }}件選択中
    </span>
    <USelectMenu
      :id="triggerId"
      v-model="selection"
      :open="menuOpen"
      :items="items"
      multiple
      value-key="value"
      :filter-fields="filterFields"
      :search-input="searchInput"
      :content="{
        prioritizePosition: true,
        sticky: 'always',
        onPointerDownOutside: keepMenuOpen,
      }"
      :aria-label="label"
      :aria-describedby="`${triggerId}-count`"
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
        {{ selected.length ? "選択を追加" : placeholder }}
      </span>
      <template #content-top>
        <div ref="menuMarker" :class="!showInMenu && 'hidden'">
          <SelectedValueChips
            :items="selected"
            :label="label"
            in-menu
            @remove="remove($event, true)"
          />
        </div>
      </template>
    </USelectMenu>
  </div>
</template>
