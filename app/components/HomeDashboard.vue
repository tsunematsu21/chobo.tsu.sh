<script setup lang="ts">
import type { Widget } from "../composables/useDashboard";
import { paths, title } from "../utils/explore";
import type { Transaction } from "../utils/ledger";
import { defaults, type Range } from "../utils/period";

const range = defineModel<Range>("range", { required: true });
const dragging = ref<number>();
const over = ref<number>();
const options = computed(() => paths(props.rows));
function drop(i: number) {
  if (dragging.value !== undefined)
    emit("move", dragging.value, i - dragging.value);
  dragging.value = undefined;
  over.value = undefined;
}
const props = defineProps<{
  widgets: Widget[];
  boards: { id: string; name: string }[];
  rows: Transaction[];
}>();
const board = defineModel<string>("board", { required: true });
const emit = defineEmits<{
  analyze: [widget?: Widget, key?: string];
  duplicate: [index: number];
  move: [index: number, delta: number];
  remove: [index: number];
  addBoard: [name: string];
  renameBoard: [name: string];
  deleteBoard: [];
  reset: [];
}>();
const limits = computed(() => defaults(props.rows));
const actions = {
  add: "タブを追加",
  rename: "タブ名を変更",
  delete: "タブを削除",
  remove: "ウィジェットを削除",
  reset: "初期状態に戻す",
};
const action = ref<keyof typeof actions>("add");
const dialog = ref<HTMLDialogElement>();
const name = ref("");
const selected = ref(0);
const selectedWidget = computed(() => props.widgets[selected.value]);
const active = computed(() => props.boards.find((b) => b.id === board.value));
const naming = computed(
  () => action.value === "add" || action.value === "rename",
);
const duplicate = computed(() =>
  props.boards.some(
    (b) =>
      b.name === name.value.trim() &&
      (action.value === "add" || b.id !== board.value),
  ),
);
const toolbar = ref<HTMLElement>();
async function ask(next: keyof typeof actions, index = 0) {
  action.value = next;
  selected.value = index;
  name.value = next === "rename" ? (active.value?.name ?? "") : "";
  await nextTick();
  dialog.value?.showModal();
  dialog.value?.querySelector("input")?.select();
}
function confirm() {
  if (naming.value && (!name.value.trim() || duplicate.value)) return;
  dialog.value?.close();
  switch (action.value) {
    case "add":
      emit("addBoard", name.value);
      break;
    case "rename":
      emit("renameBoard", name.value);
      break;
    case "delete":
      emit("deleteBoard");
      break;
    case "remove":
      emit("remove", selected.value);
      break;
    case "reset":
      emit("reset");
      break;
  }
  nextTick(() =>
    toolbar.value
      ?.querySelector<HTMLButtonElement>(
        'button[aria-pressed="true"],button[aria-label="タブを追加"]',
      )
      ?.focus(),
  );
}

function menu(widget: Widget, i: number) {
  return [
    [
      {
        label: "編集",
        icon: "i-lucide-pencil",
        onSelect: () => emit("analyze", widget),
      },
      {
        label: "複製",
        icon: "i-lucide-copy",
        onSelect: () => emit("duplicate", i),
      },
    ],
    [
      {
        label: "前へ移動",
        disabled: i === 0,
        onSelect: () => emit("move", i, -1),
      },
      {
        label: "後ろへ移動",
        disabled: i === props.widgets.length - 1,
        onSelect: () => emit("move", i, 1),
      },
    ],
    [
      {
        label: "削除",
        icon: "i-lucide-trash-2",
        onSelect: () => ask("remove", i),
      },
    ],
  ];
}
</script>
<template>
  <section v-if="rows.length" aria-label="ダッシュボード" class="py-2">
    <div class="mb-5 flex flex-wrap items-center justify-between gap-3">
      <h2
        class="text-xl sm:text-3xl font-semibold tracking-tight text-highlighted"
      >
        ダッシュボード
      </h2>
      <PeriodFilter v-model:range="range" :limits="limits" />
    </div>
    <div
      class="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-default pb-3"
    >
      <nav
        ref="toolbar"
        aria-label="ダッシュボードの切替"
        class="flex flex-wrap gap-1"
      >
        <button
          v-for="tab in boards"
          :key="tab.id"
          type="button"
          class="chobo-segment min-h-10 rounded-lg px-3 text-sm break-all"
          :aria-pressed="board === tab.id"
          @click="board = tab.id"
        >
          {{ tab.name }}
        </button>
        <UButton
          icon="i-lucide-plus"
          color="neutral"
          variant="ghost"
          title="タブを追加"
          aria-label="タブを追加"
          @click="ask('add')"
        />
        <UButton
          v-if="active"
          icon="i-lucide-pencil"
          color="neutral"
          variant="ghost"
          title="タブ名を変更"
          aria-label="タブ名を変更"
          @click="ask('rename')"
        />
        <UButton
          v-if="active"
          icon="i-lucide-trash-2"
          color="neutral"
          variant="ghost"
          title="タブを削除"
          aria-label="タブを削除"
          @click="ask('delete')"
        />
      </nav>
      <UButton
        v-if="active"
        icon="i-lucide-plus"
        class="min-h-10"
        @click="emit('analyze')"
        >ウィジェットを追加</UButton
      >
    </div>
    <p v-if="!widgets.length" class="py-10 text-center text-muted">
      {{
        active
          ? "ウィジェットを追加して集計を表示しましょう。"
          : "タブを追加してダッシュボードを作成しましょう。"
      }}
    </p>
    <div class="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
      <article
        v-for="(widget, i) in widgets"
        :key="widget.id"
        class="min-w-0 rounded-2xl border border-default bg-default p-5"
        :class="{ 'ring-2 ring-primary': over === i }"
        draggable="true"
        @dragstart="
          dragging = i;
          $event.dataTransfer?.setData('text/plain', String(i));
        "
        @dragend="
          dragging = undefined;
          over = undefined;
        "
        @dragover.prevent="dragging !== undefined && (over = i)"
        @drop.prevent="drop(i)"
      >
        <header
          class="flex items-center gap-2 mb-3 cursor-grab active:cursor-grabbing"
        >
          <UIcon
            name="i-lucide-grip-vertical"
            class="text-muted size-4 shrink-0"
          />
          <h3 class="mr-auto font-semibold text-highlighted break-all">
            {{ title(widget) }}
          </h3>
          <UDropdownMenu :items="menu(widget, i)">
            <UButton
              :id="`edit-widget-${widget.id}`"
              icon="i-lucide-ellipsis"
              color="neutral"
              variant="ghost"
              :aria-label="`${title(widget)}のメニュー`"
              class="scroll-mt-36"
            />
          </UDropdownMenu>
        </header>
        <SavedQuery
          :widget="widget"
          :rows="rows"
          :options="options"
          :range="range"
          @drill="emit('analyze', widget, $event)"
        />
      </article>
    </div>
    <div
      class="mt-6 flex flex-wrap items-center justify-between gap-3 text-xs text-muted"
    >
      <p>設定は再読み込みや帳簿の消去でリセットされます。</p>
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
      class="m-auto w-[min(92vw,26rem)] rounded-2xl border border-default bg-default p-6 text-default shadow-xl backdrop:bg-black/40"
    >
      <form class="space-y-5" @submit.prevent="confirm">
        <h2 id="dashboard-action" class="text-lg font-semibold">
          {{ actions[action] }}
        </h2>
        <label v-if="naming" class="grid gap-2 text-sm"
          >タブ名
          <input
            v-model="name"
            required
            maxlength="40"
            class="rounded-lg border border-default bg-default p-3"
          >
          <span v-if="duplicate" class="text-error"
            >同じ名前のタブがあります。</span
          >
        </label>
        <p v-else-if="action === 'delete'" class="break-all">
          「{{ active?.name }}」と、中のウィジェット{{
            widgets.length
          }}件を削除しますか？
        </p>
        <p v-else-if="action === 'reset'">
          すべてのタブとウィジェットの変更を破棄し、初期状態に戻しますか？
        </p>
        <p v-else-if="selectedWidget">
          「{{ title(selectedWidget) }}」を削除しますか？
        </p>
        <div class="flex justify-end gap-2">
          <UButton
            type="button"
            variant="outline"
            color="neutral"
            @click="dialog?.close()"
            >キャンセル</UButton
          >
          <UButton
            type="submit"
            :color="naming ? 'primary' : 'error'"
            :disabled="naming && (!name.trim() || duplicate)"
            >{{
              naming
                ? action === "add"
                  ? "追加"
                  : "変更"
                : action === "reset"
                  ? "初期状態に戻す"
                  : "削除"
            }}</UButton
          >
        </div>
      </form>
    </dialog>
  </section>
  <p v-else>取引記録がありません。</p>
</template>
