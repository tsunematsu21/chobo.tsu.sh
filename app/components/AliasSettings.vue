<script setup lang="ts">
import { editableName, setAlias, standardName } from "../utils/account-label";
import { aliases, persistAliases, resetAliases } from "../utils/aliases";
import { uiCopy } from "../utils/ui-copy";

const props = defineProps<{ paths: Set<string> }>();
const query = ref("");
const search = useTemplateRef("search");
const open = ref(false);
const drafts = reactive(new Map<string, string>());
let composing = false;

function focusName(event: FocusEvent) {
  const input = event.target;
  if (input instanceof HTMLInputElement)
    input.setSelectionRange(input.value.length, input.value.length);
}

async function finish(path: string, event: Event, value?: string) {
  const form =
    event.currentTarget instanceof Element
      ? event.currentTarget.closest("form")
      : null;
  drafts.delete(path);
  if (value !== undefined) {
    setAlias(path, value);
    if (aliases.saved) persistAliases();
  }
  await nextTick();
  const input = form?.isConnected
    ? form.querySelector("input")
    : search.value?.inputRef;
  input?.focus({ preventScroll: true });
}

function cancelOnEscape(path: string, event: KeyboardEvent) {
  if (composing || event.isComposing || event.keyCode === 229) {
    event.stopPropagation();
    return;
  }
  if (!drafts.has(path)) return;
  event.preventDefault();
  finish(path, event);
}

watch(open, () => {
  drafts.clear();
  composing = false;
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
function reset() {
  if (
    !window.confirm(
      "すべての表示名の変更と保存設定を削除し、標準表示に戻しますか？",
    )
  )
    return;
  resetAliases();
  drafts.clear();
  query.value = "";
}
</script>

<template>
  <UModal
    v-model:open="open"
    title="勘定科目の表示名"
    description="科目ごとに表示名を変更できます。"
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
          description="このオリジンの localStorage に変更した名前・元パスと表示設定を保存します。個人名や口座情報にご注意ください。オフで保存値を削除します。"
          @update:model-value="persistAliases"
        />
        <p v-if="aliases.error" role="alert" class="text-error text-sm">
          {{ aliases.error }}
        </p>
        <div class="flex gap-2">
          <UInput
            ref="search"
            v-model="query"
            aria-label="科目を検索"
            placeholder="科目名・表示名で検索"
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
        <form
          v-for="path in matches"
          :key="path"
          class="space-y-1 text-sm"
          @reset.prevent="finish(path, $event)"
          @compositionstart="composing = true"
          @compositionend="composing = false"
          @keydown.esc="cancelOnEscape(path, $event)"
          @submit.prevent="!composing && finish(path, $event, drafts.get(path))"
        >
          <p class="break-all text-muted">
            {{ path }}
            <span v-if="!paths.has(path)" class="text-xs">（未読込）</span>
          </p>
          <UInput
            :model-value="drafts.get(path) ?? editableName(path)"
            :aria-label="`${path} の表示名`"
            placeholder="元の科目名を使用"
            class="w-full"
            size="lg"
            :ui="{ base: 'min-h-11 pe-12', trailing: 'pe-0' }"
            @focus="focusName"
            @update:model-value="drafts.set(path, $event)"
          >
            <template #trailing>
              <UButton
                v-if="aliases.names.has(path) && !drafts.has(path)"
                type="button"
                icon="i-lucide-rotate-ccw"
                class="size-11 justify-center p-0"
                color="neutral"
                variant="ghost"
                :aria-label="`${path} の表示名をリセット`"
                title="表示名をリセット"
                @click="finish(path, $event, '')"
              />
            </template>
          </UInput>
          <div v-if="drafts.has(path)" class="flex justify-end gap-2">
            <UButton type="reset" size="lg" variant="ghost">{{
              uiCopy.cancel
            }}</UButton>
            <UButton type="submit" size="lg">{{ uiCopy.apply }}</UButton>
          </div>
        </form>
      </div>
    </template>
  </UModal>
</template>
