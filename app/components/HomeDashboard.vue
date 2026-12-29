<script setup lang="ts">
import type { Widget } from "../composables/useDashboard";
import type { Transaction } from "../utils/ledger";
import { defaults, singleMonth } from "../utils/period";
import { groups, metrics } from "../utils/query";

const props = defineProps<{
  widgets: Widget[];
  boards: { id: string; name: string }[];
  rows: Transaction[];
  months: string[];
}>();
const board = defineModel<string>("board", { required: true });
const month = defineModel<string>("month", { required: true });
const emit = defineEmits<{
  analyze: [widget?: Widget];
  move: [index: number, delta: number];
  remove: [index: number];
  addBoard: [name: string];
  renameBoard: [name: string];
  deleteBoard: [];
  reset: [];
}>();
const limits = computed(() => defaults(props.rows));
function title({ display: { metric, group, chart } }: Widget) {
  return chart === "number"
    ? metrics[metric]
    : `${metrics[metric]} · ${groups[group]}`;
}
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
const monthOpen = ref(false);
const index = computed(() => props.months.indexOf(month.value));
function move(offset: number) {
  const next = props.months[index.value + offset];
  if (next) month.value = next;
}
</script>
<template>
  <section v-if="month" class="py-2" aria-label="ダッシュボード">
    <div class="flex flex-wrap items-center justify-between gap-2 pb-3 sm:pb-5">
      <div>
        <h2
          class="text-xl sm:text-3xl font-semibold tracking-tight text-highlighted"
        >
          ダッシュボード
        </h2>
      </div>
      <div class="flex flex-wrap items-center gap-x-5 gap-y-2">
        <div class="flex items-center gap-1">
          <UButton
            icon="i-lucide-chevron-left"
            aria-label="前の月"
            color="neutral"
            variant="ghost"
            :disabled="index <= 0"
            @click="move(-1)"
          />
          <UPopover
            v-model:open="monthOpen"
            :content="{ align: 'center', sideOffset: 6 }"
          >
            <UButton
              :aria-label="`表示月 ${month}`"
              trailing-icon="i-lucide-chevron-down"
              color="neutral"
              variant="outline"
              class="min-h-11 text-base sm:text-lg font-semibold tabular-nums"
              >{{ month.replace("-", "年") }}月</UButton
            >
            <template #content>
              <div class="w-[min(19rem,calc(100vw-2rem))] p-3">
                <MonthGrid
                  :value="month"
                  :months="months"
                  label="表示月を選択"
                  @select="
                    month = $event;
                    monthOpen = false;
                  "
                />
              </div>
            </template>
          </UPopover>
          <UButton
            icon="i-lucide-chevron-right"
            aria-label="次の月"
            color="neutral"
            variant="ghost"
            :disabled="index >= months.length - 1"
            @click="move(1)"
          />
        </div>

        <p class="hidden lg:block text-xs leading-5 text-muted">
          記録日<br class="hidden sm:block">
          {{ rows[0]?.date }} ～ {{ rows.at(-1)?.date }}
        </p>
      </div>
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
      >
        <header
          class="mb-4 flex items-center gap-1 border-b border-default pb-3"
        >
          <h3 class="mr-auto font-semibold text-highlighted">
            {{ title(widget) }}
          </h3>
          <UButton
            icon="i-lucide-chevron-left"
            variant="ghost"
            color="neutral"
            size="sm"
            :disabled="!i"
            title="前へ"
            :aria-label="`${title(widget)}を前へ`"
            @click="emit('move', i, -1)"
          />
          <UButton
            icon="i-lucide-chevron-right"
            variant="ghost"
            color="neutral"
            size="sm"
            :disabled="i === widgets.length - 1"
            title="後ろへ"
            :aria-label="`${title(widget)}を後ろへ`"
            @click="emit('move', i, 1)"
          />
          <UButton
            icon="i-lucide-pencil"
            variant="ghost"
            color="neutral"
            :id="`edit-widget-${widget.id}`"
            class="scroll-mt-36"
            title="編集"
            :aria-label="`${title(widget)}を編集`"
            @click="emit('analyze', widget)"
          />
          <UButton
            icon="i-lucide-x"
            variant="ghost"
            color="neutral"
            title="削除"
            :aria-label="`${title(widget)}を削除`"
            @click="ask('remove', i)"
          />
        </header>
        <SavedQuery
          :widget="widget"
          :rows="rows"
          :range="
            widget.followMonth
              ? singleMonth(month)
              : widget.query.range.all
                ? limits.all
                : widget.query.range
          "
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
