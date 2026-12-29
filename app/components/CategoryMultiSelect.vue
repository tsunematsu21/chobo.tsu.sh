<script setup lang="ts">
import { uiCopy } from "../utils/ui-copy";

const props = defineProps<{
  quickPick?: boolean;
  options: { key: string; label: string; prefix?: string }[];
}>();
const open = ref(false);
const query = ref("");
const selected = defineModel<string[] | null>({ required: true });
const checked = computed(
  () => new Set(selected.value ?? props.options.map((option) => option.key)),
);
const count = computed(
  () => props.options.filter((option) => checked.value.has(option.key)).length,
);
const matching = computed(() => {
  const q = query.value.trim().toLocaleLowerCase();
  return props.options.filter((option) =>
    `${option.label} ${option.key}`.toLocaleLowerCase().includes(q),
  );
});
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
const text = computed(() => {
  if (selected.value === null) return "すべてのカテゴリ";
  if (!count.value) return "選択なし";
  if (count.value === 1) return selectedLabels.value[0] ?? "1件選択";
  return `${count.value}件選択 · ${selectedLabels.value.join("、")}`;
});
watch(open, (next) => {
  if (!next) query.value = "";
});
</script>
<template>
  <div class="min-w-0 grid gap-1 text-xs text-muted">
    <span>カテゴリ</span>
    <UPopover v-model:open="open" :content="{ align: 'start', sideOffset: 6 }">
      <button
        type="button"
        :aria-label="`カテゴリの絞り込み ${text}`"
        :title="text"
        class="flex h-11 w-full items-center justify-between gap-2 rounded-lg border border-default bg-default px-3 py-2 text-left text-sm text-default hover:bg-elevated"
      >
        <span class="min-w-0 truncate">{{ text }}</span>
        <UIcon
          name="i-lucide-chevron-down"
          class="size-4 shrink-0 text-muted transition-transform motion-reduce:transition-none"
          :class="open && 'rotate-180'"
        />
      </button>
      <template #content>
        <fieldset
          aria-label="カテゴリの選択"
          class="w-[min(22rem,calc(100vw-2rem))] space-y-2 p-3 text-default"
        >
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
          <UInput
            v-if="options.length > 10"
            v-model="query"
            icon="i-lucide-search"
            aria-label="カテゴリを検索"
            placeholder="カテゴリを検索"
            class="w-full"
          />
          <div class="max-h-[min(16rem,40dvh)] overflow-y-auto">
            <div
              v-for="option in matching"
              :key="option.key"
              class="flex items-center gap-1"
            >
              <label
                class="flex flex-1 min-w-0 min-h-11 cursor-pointer items-center gap-2 rounded-lg px-2 py-2 text-sm hover:bg-muted/40"
              >
                <input
                  type="checkbox"
                  :checked="checked.has(option.key)"
                  :value="option.key"
                  class="size-4 shrink-0 accent-primary"
                  @change="
                    toggle(
                      option.key,
                      ($event.target as HTMLInputElement).checked,
                    )
                  "
                ><span class="sr-only">{{ option.label }}</span><AccountCaption
                  aria-hidden="true"
                  class="break-all"
                  :prefix="option.prefix"
                  :label="option.label"
                />
              </label>
              <button
                v-if="quickPick"
                type="button"
                class="min-h-11 shrink-0 rounded px-2 text-xs font-medium text-primary hover:bg-elevated"
                :aria-label="`${option.label}のみ選択`"
                @click="
                  selected = [option.key];
                  open = false;
                "
              >
                これだけ
              </button>
            </div>
            <p v-if="!matching.length" class="py-2 text-xs text-muted">
              {{
                options.length
                  ? "一致するカテゴリがありません。"
                  : "カテゴリはありません。"
              }}
            </p>
          </div>
          <div
            class="flex items-center justify-between gap-2 border-t border-default pt-2 text-xs text-muted"
          >
            <span>選択はすぐに反映されます。</span>
            <UButton
              size="sm"
              variant="soft"
              type="button"
              class="min-h-10"
              @click="open = false"
              >選択を閉じる</UButton
            >
          </div>
        </fieldset>
      </template>
    </UPopover>
  </div>
</template>
