<script setup lang="ts">
import { uiCopy } from "../utils/ui-copy";

const props = defineProps<{ options: { key: string; label: string }[] }>();
const panel = ref<HTMLDetailsElement>();
const selected = defineModel<string[] | null>({ required: true });
const checked = computed(
  () => new Set(selected.value ?? props.options.map((option) => option.key)),
);
const count = computed(
  () => props.options.filter((option) => checked.value.has(option.key)).length,
);
function toggle(key: string, value: boolean) {
  const next = new Set(checked.value);
  if (value) next.add(key);
  else next.delete(key);
  const keys = props.options
    .filter((option) => next.has(option.key))
    .map((option) => option.key);
  selected.value = keys.length === props.options.length ? null : keys;
}
const selectedLabels = computed(() =>
  props.options
    .filter((option) => checked.value.has(option.key))
    .map((option) => option.label),
);
function close() {
  if (!panel.value) return;
  panel.value.open = false;
  panel.value.querySelector("summary")?.focus();
}
const text = computed(() => {
  if (selected.value === null) return "すべてのカテゴリ";
  if (!count.value) return "選択なし";
  if (count.value === 1)
    return (
      props.options.find((option) => checked.value.has(option.key))?.label ??
      "1件選択"
    );
  return `${count.value}件選択 · ${selectedLabels.value.join("、")}`;
});
</script>
<template>
  <div class="min-w-0 grid gap-1 text-xs text-muted">
    <span>カテゴリ</span>
    <details
      ref="panel"
      class="group rounded-lg border border-default bg-default text-default"
      aria-label="カテゴリの絞り込み"
    >
      <summary
        class="flex min-h-10 cursor-pointer list-none items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm [&::-webkit-details-marker]:hidden"
      >
        <span class="min-w-0 truncate" :title="text">{{ text }}</span><UIcon
          name="i-lucide-chevron-down"
          class="size-4 shrink-0 text-muted group-open:rotate-180"
        />
      </summary>
      <div class="border-t border-default px-3 py-2">
        <div
          class="flex flex-wrap items-center justify-between gap-2 text-xs text-muted"
        >
          <span>{{ count }} / {{ options.length }} 件選択</span>
          <div class="flex gap-3 text-primary">
            <button
              type="button"
              class="inline-flex min-h-9 items-center rounded px-1 underline underline-offset-4 hover:bg-muted/40"
              @click="selected = null"
            >
              {{ uiCopy.selectAll }}
            </button>
            <button
              type="button"
              class="inline-flex min-h-9 items-center rounded px-1 underline underline-offset-4 hover:bg-muted/40"
              @click="selected = []"
            >
              {{ uiCopy.clearSelection }}
            </button>
          </div>
        </div>
        <div class="mt-1 max-h-48 overflow-y-auto">
          <label
            v-for="option in options"
            :key="option.key"
            class="flex min-h-11 cursor-pointer items-center gap-2 py-2 text-sm"
          >
            <input
              type="checkbox"
              :checked="checked.has(option.key)"
              :value="option.key"
              class="size-4 shrink-0 accent-primary"
              @change="
                toggle(option.key, ($event.target as HTMLInputElement).checked)
              "
            ><span class="break-all">{{ option.label }}</span>
          </label>
          <p v-if="!options.length" class="py-2 text-xs text-muted">
            カテゴリはありません。
          </p>
        </div>
        <div
          class="mt-2 flex items-center justify-between gap-2 border-t border-default pt-2 text-xs text-muted"
        >
          <span>選択はすぐに反映されます。</span
          ><UButton
            size="sm"
            variant="soft"
            type="button"
            class="min-h-10"
            @click="close"
            >選択を閉じる</UButton
          >
        </div>
      </div>
    </details>
  </div>
</template>
