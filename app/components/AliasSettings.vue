<script setup lang="ts">
import { hasStandardAncestor, standardName } from "../utils/account-label";
import { aliases, persistAliases, resetAliases } from "../utils/aliases";
import { uiCopy } from "../utils/ui-copy";

const props = defineProps<{ paths: Set<string> }>();
const query = ref("");
const editing = ref<string>();
const draft = ref("");
const open = ref(false);
const editor = useTemplateRef<HTMLFormElement[]>("editor");
let trigger: HTMLElement | undefined;
let composing = false;

function focusVisible(element: HTMLElement) {
  element.focus({ preventScroll: true });
  element.scrollIntoView({ block: "nearest", inline: "nearest" });
}

async function edit(path: string, event: MouseEvent) {
  if (!(event.currentTarget instanceof HTMLElement)) return;
  trigger = event.currentTarget;
  composing = false;
  draft.value = aliases.names.get(path) ?? "";
  editing.value = path;
  await nextTick();
  const input = editor.value?.[0]?.querySelector("input");
  if (!input) return;
  focusVisible(input);
  input.setSelectionRange(input.value.length, input.value.length);
}

async function finish() {
  const button = trigger;
  trigger = undefined;
  editing.value = undefined;
  await nextTick();
  if (button?.isConnected) focusVisible(button);
}

function cancelOnEscape(event: KeyboardEvent) {
  if (composing || event.isComposing || event.keyCode === 229) return;
  event.preventDefault();
  finish();
}

watch(open, () => {
  trigger = undefined;
  editing.value = undefined;
  query.value = "";
});
const matches = computed(() => {
  const q = query.value.trim().toLocaleLowerCase();
  return [...new Set([...props.paths, ...aliases.names.keys()])]
    .sort()
    .filter((path) =>
      [path, standardName(path), aliases.names.get(path)].some((value) =>
        value?.toLocaleLowerCase().includes(q),
      ),
    );
});
function update(path: string, value = "") {
  if (value.trim()) aliases.names.set(path, value.trim());
  else aliases.names.delete(path);
  if (editing.value === path) finish();
  if (aliases.saved) persistAliases();
}
function reset() {
  if (
    !window.confirm("すべての個別名と保存設定を削除し、標準表示に戻しますか？")
  )
    return;
  resetAliases();
  editing.value = undefined;
  query.value = "";
}
</script>

<template>
  <UModal
    v-model:open="open"
    title="勘定科目の表示名"
    description="個別名 → 標準名 → 原名の順に表示します。"
  >
    <UButton
      icon="i-lucide-settings"
      aria-label="勘定科目の表示名"
      variant="ghost"
      color="neutral"
      class="size-11 shrink-0 justify-center p-0"
    />
    <template #body>
      <div class="space-y-3">
        <USwitch
          v-model="aliases.enabled"
          label="表示名を使う"
          description="オフにすると元のパスを表示します。"
          @update:model-value="aliases.saved && persistAliases()"
        />
        <USwitch
          :model-value="aliases.saved"
          label="このブラウザに保存"
          description="このオリジンの localStorage に個別名・対応する元パスと表示設定を保存します。個人名や口座情報にご注意ください。オフにすると保存値を削除し、再読み込みまで保持します。"
          @update:model-value="persistAliases"
        />
        <p v-if="aliases.error" role="alert" class="text-error text-sm">
          {{ aliases.error }}
        </p>
        <div class="flex gap-2">
          <UInput
            v-model="query"
            aria-label="科目を検索"
            placeholder="原名・標準名・個別名で検索"
            class="min-w-0 flex-1"
            size="lg"
          />
          <UButton color="error" variant="ghost" @click="reset"
            >全リセット</UButton
          >
        </div>
        <p v-if="!matches.length" class="text-sm text-muted">
          {{
            query
              ? "該当する科目がありません"
              : "帳簿を読み込むと科目が表示されます"
          }}
        </p>
        <div
          v-for="path in matches"
          :key="path"
          class="border-t border-default pt-3 text-sm break-all"
        >
          <div class="flex flex-wrap items-center justify-end gap-2">
            <div class="w-full min-w-0 space-y-1 sm:flex-1">
              <p class="font-medium">
                {{ path }}
                <span v-if="!paths.has(path)" class="text-xs text-muted"
                  >（未読込）</span
                >
              </p>
              <p
                v-if="standardName(path) !== undefined"
                class="flex items-center gap-2"
              >
                <UBadge size="sm" variant="subtle" class="shrink-0"
                  >標準名あり</UBadge
                >
                <span>{{ standardName(path) }}</span>
              </p>
              <p v-else class="text-xs text-muted">
                標準名なし<span v-if="hasStandardAncestor(path)"
                  >（上位科目のみ標準名あり）</span
                >
              </p>
              <p v-if="aliases.names.has(path)" class="text-primary">
                個別名 {{ aliases.names.get(path) }}
              </p>
              <p v-else class="text-xs text-muted">個別名 未設定</p>
            </div>
            <UButton
              v-show="editing !== path"
              variant="soft"
              @click="edit(path, $event)"
              >編集</UButton
            >
            <UButton
              v-if="aliases.names.has(path)"
              color="neutral"
              variant="ghost"
              @click="update(path)"
              >リセット</UButton
            >
          </div>
          <form
            v-if="editing === path"
            class="mt-2 flex flex-wrap justify-end gap-2"
            ref="editor"
            @keydown.esc.stop="cancelOnEscape"
            @compositionstart="composing = true"
            @compositionend="composing = false"
            @submit.prevent="!composing && update(path, draft)"
          >
            <UInput
              v-model="draft"
              aria-label="個別名"
              placeholder="個別名"
              class="w-full"
            />
            <UButton type="button" size="lg" variant="ghost" @click="finish">{{
              uiCopy.cancel
            }}</UButton>
            <UButton type="submit" size="lg" :disabled="!draft.trim()">{{
              uiCopy.apply
            }}</UButton>
          </form>
        </div>
      </div>
    </template>
  </UModal>
</template>
