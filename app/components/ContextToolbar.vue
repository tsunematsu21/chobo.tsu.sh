<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    title: string;
    compactTitle?: string;
    subtitle?: string;
    headingId?: string;
    backLabel?: string;
    cancel?: boolean;
    active?: boolean;
    editing?: boolean;
    primaryInToolbar?: boolean;
    dirty?: boolean;
  }>(),
  { active: true },
);
const emit = defineEmits<{ back: [] }>();
const mobile = ref(false);
const pageTitle = ref<HTMLElement>();
const context = ref<HTMLElement>();
const leading = ref<HTMLElement>();
const actions = ref<HTMLElement>();
const stickyTitle = ref(false);
const titleInset = ref(48);
let frame = 0;
let observer: ResizeObserver | undefined;
function updateTitle() {
  if (!props.active || !pageTitle.value || !context.value) {
    stickyTitle.value = false;
    return;
  }
  const header = context.value.closest("header");
  if (!header) return;
  stickyTitle.value =
    pageTitle.value.getBoundingClientRect().bottom <=
    header.getBoundingClientRect().bottom;
  // Reserve symmetric clear space for the larger command group. Its size
  // can change with the current mode or when commands move to the dock.
  const bounds = context.value.getBoundingClientRect();
  const left = leading.value?.querySelector("button")?.getBoundingClientRect();
  const right = actions.value?.firstElementChild?.getBoundingClientRect();
  const leftUsed = left?.width ? left.right - bounds.left : 0;
  const rightUsed = right?.width ? bounds.right - right.left : 0;
  titleInset.value = Math.ceil(Math.max(leftUsed, rightUsed)) + 8;
}
function scheduleTitle() {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(updateTitle);
}
function observeTitle() {
  observer?.disconnect();
  if (typeof ResizeObserver !== "undefined") {
    observer = new ResizeObserver(scheduleTitle);
    for (const node of [
      pageTitle.value,
      context.value,
      leading.value,
      actions.value,
    ]) {
      if (node) observer.observe(node);
    }
  }
  scheduleTitle();
}
const discardDialog = ref<{ showModal(): void; close(): void }>();
function requestBack() {
  if (props.editing && props.dirty) {
    discardDialog.value?.showModal();
    return;
  }
  emit("back");
}
function confirmDiscard() {
  discardDialog.value?.close();
  emit("back");
}
onMounted(() => {
  const media = window.matchMedia("(width < 64rem)");
  const update = () => {
    mobile.value = media.matches;
  };
  update();
  media.addEventListener("change", update);
  window.addEventListener("scroll", scheduleTitle, { passive: true });
  window.addEventListener("resize", scheduleTitle);
  observeTitle();
  onBeforeUnmount(() => {
    media.removeEventListener("change", update);
    window.removeEventListener("scroll", scheduleTitle);
    window.removeEventListener("resize", scheduleTitle);
    observer?.disconnect();
    cancelAnimationFrame(frame);
  });
});
watch(
  () => [
    props.active,
    props.title,
    props.editing,
    mobile.value,
    context.value,
    actions.value,
  ],
  () => void nextTick(observeTitle),
  { flush: "post" },
);
</script>

<template>
  <h2 :id="headingId" ref="pageTitle" tabindex="-1" class="hig-page-title">
    {{ title }}
  </h2>
  <Teleport v-if="active" defer to="#chobo-context-toolbar">
    <div
      ref="context"
      class="hig-context-toolbar"
      :style="{ '--hig-title-inset': `${titleInset}px` }"
    >
      <div ref="leading" class="hig-toolbar-leading">
        <DesignButton
          v-if="backLabel"
          appearance="round"
          :icon="editing || cancel ? 'i-lucide-x' : 'i-lucide-chevron-left'"
          :aria-label="backLabel"
          :title="backLabel"
          @click="requestBack"
        />
      </div>
      <div
        class="hig-toolbar-title hig-sticky-title"
        :data-visible="stickyTitle"
        aria-hidden="true"
      >
        <span class="ds-compact-title">{{ compactTitle ?? title }}</span>
        <span v-if="subtitle" class="ds-compact-subtitle">{{ subtitle }}</span>
      </div>
      <div v-if="$slots.center" class="hig-toolbar-center">
        <slot name="center" />
      </div>
      <div
        v-if="$slots.actions || $slots.primary || $slots.dock"
        ref="actions"
        class="hig-toolbar-actions"
      >
        <Teleport
          v-if="$slots.dock"
          defer
          to="#chobo-dock-action"
          :disabled="!mobile"
        >
          <slot name="dock" />
        </Teleport>
        <slot name="actions" />
        <Teleport
          v-if="$slots.primary"
          defer
          to="#chobo-dock-action"
          :disabled="!mobile || editing || primaryInToolbar"
        >
          <slot name="primary" />
        </Teleport>
      </div>
    </div>
  </Teleport>
  <DesignConfirmDialog
    v-if="editing"
    ref="discardDialog"
    title="変更を破棄しますか？"
    description="保存していない変更は失われます。"
    cancel-label="編集を続ける"
    confirm-label="変更を破棄"
    @confirm="confirmDiscard"
  />
</template>
