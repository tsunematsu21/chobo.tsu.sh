<script setup lang="ts">
import type { Widget } from "../composables/useDashboard";

const props = defineProps<{
  boards: { id: string; name: string; widgets: Widget[] }[];
  selected: string;
}>();
const emit = defineEmits<{
  back: [];
  select: [id: string];
  create: [name: string];
}>();
const open = ref(false);
const name = ref("");
const duplicate = computed(() =>
  props.boards.some((board) => board.name === name.value.trim()),
);
function create() {
  if (!name.value.trim() || duplicate.value) return;
  open.value = false;
  emit("create", name.value.trim());
  name.value = "";
}
</script>

<template>
  <section aria-label="ダッシュボード一覧">
    <ContextToolbar title="ダッシュボード一覧" heading-id="boards-title">
      <template #actions>
        <UModal
          v-model:open="open"
          title="ダッシュボードを追加"
          description="新しいダッシュボードの名前を指定します。"
        >
          <UButton
            icon="i-lucide-plus"
            color="neutral"
            variant="ghost"
            class="hig-toolbar-icon"
            aria-label="ダッシュボードを追加"
            title="ダッシュボードを追加"
            @click="name = ''"
          />
          <template #body>
            <form class="space-y-4" @submit.prevent="create">
              <UFormField label="ダッシュボード名">
                <UInput
                  v-model="name"
                  aria-label="ダッシュボード名"
                  maxlength="40"
                  class="w-full"
                />
              </UFormField>
              <p v-if="duplicate" class="text-error text-sm">
                その名前は使われています。
              </p>
              <div class="flex justify-end gap-2">
                <UButton color="neutral" variant="outline" @click="open = false"
                  >キャンセル</UButton
                >
                <UButton type="submit" :disabled="!name.trim() || duplicate"
                  >追加</UButton
                >
              </div>
            </form>
          </template>
        </UModal>
      </template>
      <template #primary>
        <UButton
          icon="i-lucide-check"
          color="primary"
          variant="solid"
          class="hig-toolbar-icon hig-toolbar-primary shrink-0 justify-center p-0"
          aria-label="ダッシュボードに戻る"
          title="ダッシュボードに戻る"
          @click="emit('back')"
        />
      </template>
    </ContextToolbar>
    <p v-if="!boards.length" class="py-10 text-center text-muted">
      ダッシュボードがありません。
    </p>
    <ul v-else class="hig-board-overview hig-setting-group">
      <li v-for="board in boards" :key="board.id">
        <button
          type="button"
          class="hig-setting-row hig-board-overview-row"
          :aria-label="`${board.name}を開く`"
          :aria-current="board.id === selected ? 'true' : undefined"
          @click="emit('select', board.id)"
        >
          <span class="min-w-0 flex-1 [overflow-wrap:anywhere]">{{
            board.name
          }}</span>
          <UIcon
            v-if="board.id === selected"
            name="i-lucide-check"
            class="size-5 shrink-0 text-primary"
            aria-hidden="true"
          />
        </button>
      </li>
    </ul>
  </section>
</template>
