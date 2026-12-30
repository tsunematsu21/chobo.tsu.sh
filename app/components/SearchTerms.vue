<script setup lang="ts">
import {
  appendSearchTerm,
  isSearchEnter,
  type SearchMode,
} from "../utils/search";

const props = defineProps<{
  id: string;
  label: string;
  placeholder: string;
  mode: SearchMode;
}>();
const terms = defineModel<string[]>({ required: true });
const draft = ref("");
const composing = ref(false);
const input = ref<HTMLInputElement>();
function add() {
  if (composing.value || !draft.value.trim()) return;
  terms.value = appendSearchTerm(terms.value, draft.value);
  draft.value = "";
  input.value?.focus();
}
function keydown(event: KeyboardEvent) {
  if (!isSearchEnter(event, composing.value)) return;
  event.preventDefault();
  add();
}
function remove(index: number) {
  terms.value = terms.value.filter((_, i) => i !== index);
  input.value?.focus();
}
const hint = computed(() =>
  props.mode === "any" ? "いずれかの語句に一致" : "すべての語句に一致",
);
</script>

<template>
  <div class="grid min-w-0 gap-1 text-xs text-muted">
    <label :for="id">{{ label }}</label>
    <div
      class="chobo-token-field flex min-h-11 min-w-0 flex-wrap items-center gap-1.5 rounded-lg border border-default bg-default p-1.5 text-sm text-default focus-within:border-primary"
    >
      <ul
        v-if="terms.length"
        class="flex min-w-0 max-w-full flex-wrap gap-1.5"
        aria-label="検索語"
      >
        <li
          v-for="(term, index) in terms"
          :key="term"
          class="inline-flex max-w-full items-center gap-1 rounded-lg bg-primary/10 pl-2.5 text-xs text-highlighted"
        >
          <span class="min-w-0 break-all">{{ term }}</span>
          <button
            type="button"
            :aria-label="`${term}の条件を解除`"
            class="grid min-h-9 min-w-9 pointer-coarse:min-h-11 pointer-coarse:min-w-11 shrink-0 place-items-center rounded-lg text-primary hover:bg-elevated focus-visible:outline-2 focus-visible:outline-primary"
            @click="remove(index)"
          >
            <UIcon name="i-lucide-x" class="size-3.5" />
          </button>
        </li>
      </ul>
      <div class="flex min-h-10 min-w-0 flex-1 items-center gap-1.5 basis-36">
        <UIcon name="i-lucide-search" class="ml-1 size-4 shrink-0 text-muted" />
        <input
          :id="id"
          ref="input"
          v-model="draft"
          type="text"
          enterkeyhint="search"
          autocomplete="off"
          :placeholder="placeholder"
          :aria-describedby="`${id}-hint`"
          class="min-w-0 flex-1 bg-transparent py-2 text-base outline-none placeholder:text-dimmed sm:text-sm"
          @compositionstart="composing = true"
          @compositionend="composing = false"
          @keydown="keydown"
        >
        <button
          type="button"
          class="min-h-9 pointer-coarse:min-h-11 shrink-0 rounded-md px-2 text-xs font-semibold text-primary hover:bg-elevated focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-40"
          :disabled="!draft.trim() || composing"
          @click="add"
        >
          追加
        </button>
      </div>
    </div>
    <p :id="`${id}-hint`" class="text-xs text-muted">
      Enterまたは「追加」で確定 · {{ hint }}
    </p>
  </div>
</template>
