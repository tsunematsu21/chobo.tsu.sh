<script setup lang="ts">
import { editableName, setAlias, standardName } from "../utils/account-label";
import { aliases, persistAliases, resetAliases } from "../utils/aliases";

const props = defineProps<{ paths: Set<string> }>();
const query = ref("");
const search = useTemplateRef<{ focus(options?: FocusOptions): void }>(
  "search",
);
const drafts = reactive(new Map<string, string>());
const composing = ref(false);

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
  const input = form?.isConnected ? form.querySelector("input") : search.value;
  input?.focus({ preventScroll: true });
}

function cancelOnEscape(path: string, event: KeyboardEvent) {
  if (composing.value || event.isComposing || event.keyCode === 229) {
    event.stopPropagation();
    return;
  }
  if (!drafts.has(path)) return;
  event.preventDefault();
  finish(path, event);
}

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
const resetDialog = ref<{ showModal(): void; close(): void }>();
function reset() {
  resetDialog.value?.close();
  resetAliases();
  drafts.clear();
  query.value = "";
}
</script>

<template>
  <div class="ds-analysis">
    <div class="ds-group">
      <DesignSwitch
        v-model="aliases.enabled"
        label="表示名を使う"
        description="オフで元の科目パスを表示。"
        @update:model-value="aliases.saved && persistAliases()"
      />
      <DesignSwitch
        :model-value="aliases.saved"
        label="このブラウザに保存"
        description="表示名・科目パス・設定を保存。個人情報の保存にご注意ください。"
        @update:model-value="persistAliases"
      />
    </div>
    <p v-if="aliases.error" role="alert" class="ds-note">{{ aliases.error }}</p>
    <div class="ds-search-row">
      <DesignSearchField
        ref="search"
        v-model="query"
        label="勘定科目を検索"
        placeholder="勘定科目名・表示名で検索"
      />
      <DesignButton appearance="danger" @click="resetDialog?.showModal()"
        >すべてリセット</DesignButton
      >
    </div>
    <DesignConfirmDialog
      ref="resetDialog"
      title="表示名をリセットしますか？"
      description="保存した表示名と設定を削除します。"
      confirm-label="リセット"
      @confirm="reset"
    />
    <p v-if="!matches.length" class="ds-note">
      {{ query ? "該当する勘定科目なし" : "帳簿を読み込んでください。" }}
    </p>
    <form
      v-for="path in matches"
      :key="path"
      class="ds-panel"
      @reset.prevent="finish(path, $event)"
      @compositionstart="composing = true"
      @compositionend="composing = false"
      @keydown.esc="cancelOnEscape(path, $event)"
      @submit.prevent="!composing && finish(path, $event, drafts.get(path))"
    >
      <p class="ds-note">
        {{ path }}<span v-if="!paths.has(path)">（未読み込み）</span>
      </p>
      <div class="ds-search-row">
        <input
          class="ds-input"
          :value="drafts.get(path) ?? editableName(path)"
          :aria-label="`${path} の表示名`"
          placeholder="元の勘定科目名"
          @focus="focusName"
          @input="drafts.set(path, ($event.target as HTMLInputElement).value)"
        >
        <DesignButton
          v-if="drafts.has(path)"
          appearance="round"
          type="reset"
          icon="i-lucide-x"
          :aria-label="`${path} の表示名の編集をキャンセル`"
        />
        <DesignButton
          v-if="drafts.has(path)"
          appearance="round"
          type="submit"
          class="ds-apply"
          icon="i-lucide-check"
          :aria-label="`${path} の表示名を適用`"
        />
        <DesignButton
          v-if="aliases.names.has(path) && !drafts.has(path)"
          appearance="round"
          icon="i-lucide-rotate-ccw"
          :aria-label="`${path} の表示名をリセット`"
          @click="finish(path, $event, '')"
        />
      </div>
    </form>
  </div>
</template>
