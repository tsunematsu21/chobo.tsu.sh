<script setup lang="ts">
import type { Journal } from "../utils/journals";

const props = defineProps<{
  journals: Journal[];
  active: number[];
  loading: boolean;
}>();
defineEmits<{ select: [journal: Journal]; remove: [id: number] }>();
const chosen = defineModel<number[]>({ required: true });

const duplicates = computed(() => {
  const seen = new Set<string>();
  const names = new Set<string>();
  for (const { name } of props.journals) {
    if (seen.has(name)) names.add(name);
    seen.add(name);
  }
  return names;
});
function identifier(j: Journal) {
  return duplicates.value.has(j.name) ? `${j.name} #${j.id}` : j.name;
}
function selectable(j: Journal) {
  return props.journals.length > 1 && j.rows.length > 0;
}
</script>

<template>
  <div v-if="journals.length" class="space-y-2 text-left text-xs">
    <p v-if="journals.length > 1 && !loading" class="leading-5 text-muted">
      連結するファイルを選びます。追加分は表示中の帳簿に連結します。
    </p>
    <ul
      aria-label="ファイル一覧"
      class="divide-y divide-default border-y border-default"
    >
      <li v-for="j in journals" :key="j.id" class="py-2">
        <component
          :is="selectable(j) ? 'label' : 'div'"
          class="flex min-h-11 items-center gap-2 rounded-lg px-2 py-2"
          :class="{ 'hover:bg-muted/40': selectable(j) && !loading }"
        >
          <input
            v-if="selectable(j)"
            v-model="chosen"
            type="checkbox"
            class="size-4 shrink-0 accent-primary"
            :value="j.id"
            :disabled="loading"
            :aria-label="`${identifier(j)}を連結対象にする`"
          >
          <span class="block min-w-0 space-y-1">
            <span class="block break-all text-sm font-semibold"
              >{{ j.name
              }}<span
                v-if="duplicates.has(j.name)"
                class="ml-1 text-xs font-normal text-muted"
                >#{{ j.id }}</span
              ></span
            >
            <span v-if="j.error" class="block text-error" role="alert">{{
              j.error
            }}</span>
            <span
              v-else-if="j.rows.length"
              class="flex flex-wrap gap-x-3 whitespace-nowrap tabular-nums text-muted"
            >
              <span>{{ j.rows[0]?.date }} ～ {{ j.rows.at(-1)?.date }}</span>
              <span>{{ j.rows.length.toLocaleString("ja-JP") }}件</span>
            </span>
            <span v-else class="block text-muted" role="status"
              >読み込み中…</span
            >
          </span>
        </component>
        <div
          class="flex flex-wrap items-center justify-end gap-2"
          :class="selectable(j) ? 'pl-8' : 'pl-2'"
        >
          <UBadge
            v-if="active.includes(j.id)"
            class="mr-auto"
            size="sm"
            variant="subtle"
            color="primary"
            >{{
              active.length > 1 ? "連結表示" : "表示中"
            }}</UBadge
          >
          <UButton
            v-if="j.rows.length && (active.length !== 1 || active[0] !== j.id)"
            size="sm"
            color="neutral"
            variant="outline"
            :disabled="loading"
            :aria-label="`${identifier(j)}を単独表示`"
            @click="$emit('select', j)"
            >単独表示</UButton
          >
          <UButton
            size="sm"
            color="neutral"
            variant="ghost"
            :disabled="loading"
            :aria-label="`${identifier(j)}を閉じる`"
            @click="$emit('remove', j.id)"
            >閉じる</UButton
          >
        </div>
      </li>
    </ul>
  </div>
</template>
