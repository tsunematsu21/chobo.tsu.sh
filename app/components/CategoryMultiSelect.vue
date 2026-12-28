<script setup lang="ts">
const props = defineProps<{ options: { key: string; label: string }[] }>();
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
const text = computed(() => {
  if (selected.value === null) return "すべてのカテゴリ";
  if (!count.value) return "選択なし";
  if (count.value === 1)
    return (
      props.options.find((option) => checked.value.has(option.key))?.label ??
      "1件選択"
    );
  return `${count.value}件選択`;
});
</script>
<template>
  <div class="min-w-0 grid gap-1 text-xs text-muted">
    <span>カテゴリ</span>
    <details
      class="group rounded-lg border border-default bg-default text-default"
      aria-label="カテゴリの絞り込み"
    >
      <summary
        class="flex cursor-pointer list-none items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm [&::-webkit-details-marker]:hidden"
      >
        <span class="min-w-0 truncate">{{ text }}</span><UIcon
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
              class="underline underline-offset-4"
              @click="selected = null"
            >
              すべて選択
            </button>
            <button
              type="button"
              class="underline underline-offset-4"
              @click="selected = []"
            >
              すべて解除
            </button>
          </div>
        </div>
        <div class="mt-1 max-h-48 overflow-y-auto">
          <label
            v-for="option in options"
            :key="option.key"
            class="flex cursor-pointer items-center gap-2 py-2 text-sm"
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
      </div>
    </details>
  </div>
</template>
