<script setup lang="ts">
type Choice = { value: string; label: string; description?: string };
defineProps<{
  items: Choice[];
  label: string;
  inMenu?: boolean;
}>();
const emit = defineEmits<{ remove: [value: string] }>();
function fullLabel(item: Choice) {
  return item.description && item.description !== item.label
    ? `${item.label}（${item.description}）`
    : item.label;
}
</script>
<template>
  <div
    v-if="items.length"
    class="flex min-h-0 min-w-0 flex-col gap-1"
    :class="
      inMenu ? 'shrink-0 border-b border-default px-2 py-2' : 'max-h-full'
    "
  >
    <p v-if="inMenu" class="shrink-0 text-xs font-medium text-muted">
      選択中 {{ items.length }}件
    </p>
    <ul
      :aria-label="`${label}の選択済み項目${inMenu ? '（入力中）' : ''}`"
      class="flex min-h-0 min-w-0 max-w-full flex-wrap items-start gap-1 overflow-y-auto"
      :class="
        inMenu
          ? 'max-h-[min(6rem,24dvh,calc(var(--reka-combobox-content-available-height,19rem)*0.4))]'
          : 'max-h-24'
      "
    >
      <li v-for="item in items" :key="item.value" class="min-w-0 max-w-full">
        <button
          type="button"
          :aria-label="`${fullLabel(item)}を外す`"
          :title="fullLabel(item)"
          class="flex min-w-0 max-w-full min-h-11 sm:min-h-9 pointer-coarse:min-h-11 pointer-coarse:min-w-11 items-center gap-1 rounded-lg bg-primary/10 px-2 py-1 text-left text-xs hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-[-2px]"
          @click="emit('remove', item.value)"
        >
          <span class="min-w-0" :class="inMenu ? 'break-all' : 'truncate'">{{
            item.label
          }}</span>
          <UIcon
            name="i-lucide-x"
            class="size-3.5 shrink-0"
            aria-hidden="true"
          />
        </button>
      </li>
    </ul>
  </div>
</template>
