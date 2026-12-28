<script setup lang="ts">
import type { Journal } from "../utils/journals";

defineProps<{
  incoming: Journal;
  matches: Journal[];
  active: number[];
  remaining: number;
  target: number | undefined;
  notices: string[];
  error: string;
}>();
defineEmits<{
  target: [id: number];
  resolve: [action: "replace" | "add" | "cancel"];
}>();
const approved = defineModel<boolean>("approved", { required: true });
function summary(file: Journal) {
  return `${file.rows[0]?.date} ～ ${file.rows.at(-1)?.date} · ${file.rows.length.toLocaleString("ja-JP")} 件`;
}
</script>

<template>
  <UModal
    :open="true"
    title="同名のファイルがあります"
    description="内容が異なります。更新版なら置き換えてください。"
    :close="false"
    @update:open="!$event && $emit('resolve', 'cancel')"
  >
    <template #body>
      <div class="space-y-4 text-sm">
        <div>
          <p class="break-all font-semibold">{{ incoming.name }}</p>
          <p class="text-xs text-muted">
            今回のファイル · {{ summary(incoming) }}
          </p>
        </div>
        <fieldset class="space-y-1">
          <legend class="font-medium">
            {{
              matches.length > 1 ? "置き換えるファイルを選択" : "読み込み済み"
            }}
          </legend>
          <label
            v-for="file in matches"
            :key="file.id"
            class="flex min-h-11 items-center gap-2 rounded-lg bg-muted p-2 text-xs"
          >
            <input
              v-if="matches.length > 1"
              type="radio"
              name="replace-journal"
              :checked="target === file.id"
              class="size-4 shrink-0 accent-primary"
              @change="$emit('target', file.id)"
            >
            <span
              ><span v-if="matches.length > 1">#{{ file.id }} · </span>{{
                summary(file)
              }}
              <span v-if="active.includes(file.id)" class="text-primary"
                >表示中</span
              ></span
            >
          </label>
        </fieldset>
        <JoinNotice v-model="approved" :notices="notices" />
        <p v-if="error" role="alert" class="text-error">{{ error }}</p>
        <p v-if="remaining > 1" class="text-xs text-muted">
          このあと {{ remaining - 1 }} 件の確認があります。
        </p>
        <div class="flex flex-wrap gap-2">
          <UButton
            :disabled="target === undefined || (!!notices.length && !approved)"
            @click="$emit('resolve', 'replace')"
            >置き換える</UButton
          >
          <UButton
            color="neutral"
            variant="outline"
            @click="$emit('resolve', 'add')"
            >別ファイルとして追加</UButton
          >
          <UButton
            color="neutral"
            variant="ghost"
            @click="$emit('resolve', 'cancel')"
            >キャンセル</UButton
          >
        </div>
      </div>
    </template>
  </UModal>
</template>
