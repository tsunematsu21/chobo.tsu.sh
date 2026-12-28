<script setup lang="ts">
import type { Journal } from "../utils/journals";

defineProps<{ journals: Journal[]; active: number[]; loading: boolean }>();
defineEmits<{ select: [journal: Journal]; remove: [id: number] }>();
const chosen = defineModel<number[]>({ required: true });
</script>

<template>
  <div v-if="journals.length" class="space-y-2 text-left text-xs">
    <p v-if="journals.length > 1" class="text-muted">
      追加分は表示中の帳簿に連結します。組み合わせはチェックで変更できます。
    </p>
    <div
      v-for="j in journals"
      :key="j.id"
      class="flex items-center gap-2 border-t border-default pt-2"
    >
      <input
        v-if="journals.length > 1 && j.rows.length"
        v-model="chosen"
        type="checkbox"
        :value="j.id"
        :disabled="loading"
        :aria-label="`${j.name} を連結対象にする`"
      >
      <div class="min-w-0 flex-1">
        <p class="break-all font-medium">#{{ j.id }} {{ j.name }}</p>
        <p v-if="j.error" class="text-error" role="alert">{{ j.error }}</p>
        <p v-else-if="j.rows.length" class="text-muted">
          <span v-if="active.includes(j.id)" class="text-primary">{{
            active.length > 1 ? "連結中" : "表示中"
          }}</span>
          {{ j.rows.length }}件 · {{ j.rows[0]?.date }} ～
          {{ j.rows.at(-1)?.date }}
        </p>
        <p v-else role="status">読込中…</p>
      </div>
      <UButton
        v-if="j.rows.length && (active.length !== 1 || active[0] !== j.id)"
        size="xs"
        variant="soft"
        :disabled="loading"
        @click="$emit('select', j)"
        >単独表示</UButton
      >
      <UButton
        size="xs"
        color="neutral"
        variant="ghost"
        :disabled="loading"
        :aria-label="`${j.name} を削除`"
        @click="$emit('remove', j.id)"
        >削除</UButton
      >
    </div>
  </div>
</template>
