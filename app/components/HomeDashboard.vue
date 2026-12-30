<script setup lang="ts">
import type { PinnedWidget as Widget } from "../composables/useAnalysisLibrary";
import { paths, title } from "../utils/explore";
import type { Transaction } from "../utils/ledger";
import { defaults, type Range, rangeLabel } from "../utils/period";
import { placeWidget, vacantSlots, widgetLayout } from "../utils/widget-grid";
import { snappedWidth } from "../utils/widget-width";

const range = defineModel<Range>("range", { required: true });
const dragging = ref<number>();
const over = ref<number>();
const overSlot = ref<number>();
const options = computed(() => paths(props.rows));
function drop(i: number) {
  if (dragging.value !== undefined) {
    const target = props.widgets[i];
    const slot = layout.value.find((item) => item.id === target?.id)?.slot;
    if (slot !== undefined && wideGrid()) emit("place", dragging.value, slot);
    else emit("move", dragging.value, i - dragging.value);
  }
  dragging.value = undefined;
  over.value = undefined;
  overSlot.value = undefined;
}
function dropInSlot(slot: number) {
  if (dragging.value !== undefined) emit("place", dragging.value, slot);
  dragging.value = undefined;
  over.value = undefined;
  overSlot.value = undefined;
}
const props = defineProps<{
  managing: boolean;
  dirty: boolean;
  widgets: Widget[];
  rows: Transaction[];
}>();
const emit = defineEmits<{
  begin: [];
  "add-widget": [];
  finish: [cancel: boolean];
  detail: [widget: Widget];
  resize: [index: number, width: 1 | 2 | 3];
  move: [index: number, delta: number];
  place: [index: number, slot: number];
  remove: [index: number];
  reset: [];
}>();
const limits = computed(() => defaults(props.rows));
const actions = {
  remove: "ピン留めを解除",
  reset: "初期状態に戻す",
};
const action = ref<keyof typeof actions>("remove");
const dialog = ref<HTMLDialogElement>();
const selected = ref(0);
const selectedWidget = computed(() => props.widgets[selected.value]);
async function ask(next: keyof typeof actions, index = 0) {
  action.value = next;
  selected.value = index;
  await nextTick();
  dialog.value?.showModal();
}
function confirm() {
  dialog.value?.close();
  if (action.value === "remove") emit("remove", selected.value);
  else emit("reset");
  nextTick(() =>
    document.getElementById("home-title")?.focus({ preventScroll: true }),
  );
}
function inspect(widget: Widget) {
  emit("detail", widget);
}
const viewMenu = [
  [
    {
      label: "編集",
      icon: "i-lucide-pencil",
      onSelect: () => emit("begin"),
    },
    {
      label: "ピン留めを選ぶ",
      icon: "i-lucide-plus",
      onSelect: () => emit("add-widget"),
    },
  ],
];
const announcement = ref("");
function reorder(event: KeyboardEvent, i: number) {
  const delta =
    event.key === "ArrowLeft" || event.key === "ArrowUp"
      ? -1
      : event.key === "ArrowRight" || event.key === "ArrowDown"
        ? 1
        : 0;
  if (!delta) return;
  event.preventDefault();
  const handle = event.currentTarget as HTMLElement;
  if (wideGrid()) {
    const widget = props.widgets[i];
    const slot = layout.value.find((item) => item.id === widget?.id)?.slot;
    if (slot === undefined) return;
    const offset =
      event.key === "ArrowUp" || event.key === "ArrowDown" ? delta * 3 : delta;
    const target = Math.max(0, slot + offset);
    emit("place", i, target);
    announcement.value = "ウィジェットの位置を変更しました";
  } else {
    if (!props.widgets[i + delta]) return;
    emit("move", i, delta);
    announcement.value = `${props.widgets.length}件中${i + delta + 1}番目に移動しました`;
  }
  nextTick(() => handle.focus());
}
const grid = ref<HTMLElement>();
function wideGrid() {
  return (
    !!grid.value &&
    getComputedStyle(grid.value).gridTemplateColumns.trim().split(/\s+/)
      .length === 3
  );
}
const resizing = ref<{
  index: number;
  pointer: number;
  x: number;
  width: Widget["width"];
  columns: number;
  step: number;
  previewWidth: Widget["width"];
}>();
const layout = computed(() => {
  const active = resizing.value;
  const widget = active && props.widgets[active.index];
  const base = widgetLayout(props.widgets);
  const original = widget && base.find((item) => item.id === widget.id);
  return active && widget && original && active.previewWidth !== widget.width
    ? placeWidget(props.widgets, widget.id, original.slot, active.previewWidth)
    : base;
});
const emptySlots = computed(() => vacantSlots(layout.value));
function positionStyle(id: number) {
  const item = layout.value.find((item) => item.id === id);
  return item
    ? {
        "--slot-col": String((item.slot % 3) + 1),
        "--slot-row": String(Math.floor(item.slot / 3) + 1),
        "--slot-span": String(item.width),
      }
    : {};
}
function displayWidth(widget: Widget) {
  return (
    layout.value.find((item) => item.id === widget.id)?.width ?? widget.width
  );
}
function startResize(event: PointerEvent, widget: Widget, index: number) {
  if (!props.managing || !event.isPrimary || event.button !== 0 || !grid.value)
    return;
  const handle = event.currentTarget as HTMLElement;
  const style = getComputedStyle(grid.value);
  const columns = style.gridTemplateColumns.trim().split(/\s+/).length;
  if (columns < 2) return;
  const gap = Number.parseFloat(style.columnGap) || 0;
  const step = (grid.value.clientWidth + gap) / columns;
  event.preventDefault();
  handle.focus({ preventScroll: true });
  handle.setPointerCapture(event.pointerId);
  resizing.value = {
    index,
    pointer: event.pointerId,
    x: event.clientX,
    width: widget.width,
    columns,
    step,
    previewWidth: widget.width,
  };
}
function moveResize(event: PointerEvent) {
  const active = resizing.value;
  if (!active || active.pointer !== event.pointerId) return;
  const width = snappedWidth(
    active.width,
    active.columns,
    active.step,
    event.clientX - active.x,
  );
  active.previewWidth = width;
}
function finishResize(event: PointerEvent, cancel = false) {
  const active = resizing.value;
  if (!active || active.pointer !== event.pointerId) return;
  if (!cancel) {
    moveResize(event);
    const width = active.previewWidth;
    if (width !== active.width) emit("resize", active.index, width);
    announcement.value =
      width === 3 ? "全幅に変更しました" : `${width}列幅に変更しました`;
  }
  resizing.value = undefined;
}
function keyResize(event: KeyboardEvent, widget: Widget, index: number) {
  const delta =
    event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0;
  if (!delta && !["Home", "End"].includes(event.key)) return;
  event.preventDefault();
  const width = (
    event.key === "Home"
      ? 1
      : event.key === "End"
        ? 3
        : Math.max(1, Math.min(3, widget.width + delta))
  ) as Widget["width"];
  emit("resize", index, width);
}
function menu(widget: Widget, i: number) {
  return [
    ([1, 2, 3] as const).map((width) => ({
      label: width === 3 ? "全幅" : `${width}列幅`,
      icon: widget.width === width ? "i-lucide-check" : undefined,
      onSelect: () => emit("resize", i, width),
    })),
    [
      {
        label: "ピン留めを解除",
        icon: "i-lucide-pin-off",
        onSelect: () => ask("remove", i),
      },
    ],
  ];
}
</script>
<template>
  <section v-if="rows.length" aria-label="ホーム">
    <ContextToolbar
      :title="managing ? 'ホームを編集中' : 'ホーム'"
      :compact-title="managing ? '編集中' : undefined"
      heading-id="home-title"
      :editing="managing"
      primary-in-toolbar
      :dirty="dirty"
      :back-label="managing ? '編集をキャンセル' : undefined"
      @back="emit('finish', true)"
    >
      <template #dock>
        <UButton
          v-if="managing"
          icon="i-lucide-plus"
          variant="ghost"
          color="neutral"
          class="hig-toolbar-command"
          aria-label="ピン留めを選ぶ"
          title="ピン留めを選ぶ"
          @click="emit('add-widget')"
          ><span class="hidden lg:inline">ピン留めを選ぶ</span></UButton
        >
        <PeriodFilter
          v-else
          v-model:range="range"
          :limits="limits"
          :show-label="false"
          toolbar
        />
      </template>
      <template #primary>
        <UButton
          v-if="managing"
          icon="i-lucide-check"
          class="hig-toolbar-icon hig-toolbar-primary shrink-0 justify-center p-0"
          aria-label="完了"
          title="完了"
          @click="emit('finish', false)"
        />
        <UDropdownMenu
          v-else
          :modal="false"
          :items="viewMenu"
          :content="{ side: 'bottom', align: 'end' }"
        >
          <UButton
            id="dashboard-actions"
            color="neutral"
            variant="ghost"
            icon="i-lucide-ellipsis"
            class="hig-toolbar-icon shrink-0 justify-center p-0"
            aria-label="ホームの操作"
            title="ホームの操作"
          />
        </UDropdownMenu>
      </template>
    </ContextToolbar>
    <p class="mb-3 text-xs text-muted lg:hidden">{{ rangeLabel(range) }}</p>
    <p v-if="!widgets.length" class="py-10 text-center text-muted">
      まだ何もピン留めされていません。分析を選んで、気になる数字を並べましょう。
    </p>
    <p class="sr-only" role="status">{{ announcement }}</p>
    <div
      ref="grid"
      class="dashboard-grid grid gap-3 sm:gap-5 md:grid-cols-2 xl:grid-cols-3"
    >
      <article
        v-for="(widget, i) in widgets"
        :key="widget.id"
        class="chobo-surface dashboard-widget relative min-w-0 p-4 sm:p-5"
        :style="positionStyle(widget.id)"
        :class="[
          { 'ring-2 ring-primary': over === i || resizing?.index === i },
          displayWidth(widget) === 3
            ? 'col-span-full'
            : displayWidth(widget) === 2
              ? 'md:col-span-2'
              : '',
        ]"
        :draggable="managing && !resizing"
        @dragstart="
          dragging = i;
          $event.dataTransfer?.setData('text/plain', String(i));
        "
        @dragend="
          dragging = undefined;
          over = undefined;
          overSlot = undefined;
        "
        @dragover.prevent="dragging !== undefined && (over = i)"
        @drop.prevent="drop(i)"
      >
        <header
          class="flex items-center gap-2 mb-2 sm:mb-3"
          :class="{ 'cursor-grab active:cursor-grabbing': managing }"
        >
          <button
            type="button"
            class="inline-flex size-9 sm:size-7 shrink-0 cursor-grab items-center justify-center rounded text-muted hover:bg-muted"
            :aria-label="`${title(widget)}を並べ替え（矢印キー）`"
            v-if="managing"
            title="ドラッグまたは矢印キーで移動"
            @keydown="reorder($event, i)"
          >
            <UIcon name="i-lucide-grip-vertical" class="size-4" />
          </button>
          <h3
            class="mr-auto min-w-0 text-sm font-semibold leading-5 text-muted break-words"
          >
            {{ title(widget) }}
          </h3>
          <div v-if="!managing" class="flex shrink-0 items-center gap-0.5">
            <UTooltip text="分析を表示" :delay-duration="250">
              <UButton
                :id="`edit-widget-${widget.id}`"
                icon="i-lucide-chart-column"
                variant="ghost"
                color="neutral"
                :aria-label="`${title(widget)}の分析を表示`"
                class="size-11 sm:size-8 justify-center rounded-md p-0 text-muted hover:text-highlighted"
                :ui="{ leadingIcon: 'size-4' }"
                @click="inspect(widget)"
              />
            </UTooltip>
          </div>
          <UDropdownMenu v-else :modal="false" :items="menu(widget, i)">
            <UButton
              :id="`edit-widget-${widget.id}`"
              icon="i-lucide-ellipsis"
              color="neutral"
              variant="ghost"
              :aria-label="`${title(widget)}のメニュー`"
              class="scroll-mt-36 size-11 sm:size-8 justify-center rounded-md p-0 text-muted hover:text-highlighted"
              :ui="{ leadingIcon: 'size-4' }"
              title="ウィジェットの操作"
            />
          </UDropdownMenu>
        </header>
        <button
          v-if="managing"
          type="button"
          draggable="false"
          class="resize-corner absolute right-0 bottom-0 z-10 hidden size-8 touch-none cursor-ew-resize select-none items-end justify-end rounded-br-xl text-muted hover:text-primary focus-visible:outline-2 focus-visible:outline-primary md:flex"
          :aria-label="`${title(widget)}の幅（矢印キーで変更）`"
          role="slider"
          aria-valuemin="1"
          aria-valuemax="3"
          :aria-valuenow="widget.width"
          :aria-valuetext="widget.width === 3 ? '全幅' : `${widget.width}列幅`"
          title="ドラッグまたは矢印キーで幅を変更"
          @pointerdown.stop="startResize($event, widget, i)"
          @pointermove.stop="moveResize"
          @pointerup.stop="finishResize($event)"
          @pointercancel.stop="finishResize($event, true)"
          @lostpointercapture="finishResize($event, true)"
          @dragstart.stop.prevent
          @keydown="keyResize($event, widget, i)"
        >
          <span class="resize-grip" aria-hidden="true" />
        </button>
        <p v-if="widget.period" class="mb-2 text-xs text-muted">
          固定期間：{{ rangeLabel(widget.period) }}
        </p>
        <SavedQuery
          :widget="widget"
          :rows="rows"
          :options="options"
          :range="widget.period ?? range"
        />
      </article>
      <template v-if="managing">
        <div
          v-for="slot in emptySlots"
          :key="`empty-${slot}`"
          class="grid-empty hidden min-h-20 rounded-xl border border-dashed border-default xl:block"
          :class="{ 'border-primary bg-primary/10': overSlot === slot }"
          :style="{
            gridColumn: String((slot % 3) + 1),
            gridRow: String(Math.floor(slot / 3) + 1),
          }"
          aria-hidden="true"
          @dragover.prevent="
            overSlot = slot;
            over = undefined;
          "
          @dragleave="overSlot = undefined"
          @drop.prevent="dropInSlot(slot)"
        >
          <span
            v-if="dragging !== undefined"
            class="flex h-full min-h-20 items-center justify-center text-xs text-muted"
            >ここに移動</span
          >
        </div>
      </template>
    </div>
    <div v-if="managing" class="mt-6 flex justify-end">
      <UButton
        icon="i-lucide-rotate-ccw"
        color="neutral"
        variant="ghost"
        @click="ask('reset')"
        >初期状態に戻す</UButton
      >
    </div>
    <dialog
      ref="dialog"
      aria-labelledby="dashboard-action"
      class="hig-sheet m-auto w-[min(92vw,26rem)] rounded-2xl border border-default bg-default p-6 text-default shadow-xl backdrop:bg-black/40"
    >
      <form class="space-y-5" @submit.prevent="confirm">
        <h2 id="dashboard-action" class="text-lg font-semibold">
          {{ actions[action] }}
        </h2>
        <p v-if="action === 'reset'">
          ホームのピン留めと配置を初期状態に戻しますか？分析は残ります。
        </p>
        <p v-else-if="selectedWidget">
          「{{
            title(selectedWidget)
          }}」をホームから外しますか？分析は残ります。
        </p>
        <div class="flex justify-end gap-2">
          <UButton
            type="button"
            variant="outline"
            color="neutral"
            @click="dialog?.close()"
            >キャンセル</UButton
          >
          <UButton type="submit" color="error">{{
            action === "reset" ? "初期状態に戻す" : "解除"
          }}</UButton>
        </div>
      </form>
    </dialog>
  </section>
  <p v-else>帳簿に取引がありません。</p>
</template>

<style scoped>
.resize-grip {
  width: 15px;
  height: 15px;
  margin: 4px;
  background: linear-gradient(
    135deg,
    transparent 45%,
    currentColor 45% 53%,
    transparent 53% 66%,
    currentColor 66% 74%,
    transparent 74%
  );
  clip-path: polygon(100% 0, 100% 100%, 0 100%);
}
@media (min-width: 1280px) {
  .dashboard-widget {
    grid-column: var(--slot-col) / span var(--slot-span);
    grid-row: var(--slot-row);
  }
}
</style>
