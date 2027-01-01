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
  return `${file.rows[0]?.date} ～ ${file.rows.at(-1)?.date} · ${file.rows.length.toLocaleString("ja-JP")}件`;
}
</script>

<template>
  <DesignModal
    :open="true"
    title="同名のファイルがあります"
    description="内容が異なります。更新版なら置き換えてください。"
    @update:open="!$event && $emit('resolve', 'cancel')"
  >
    <template #body>
      <div class="ds-stack ds-text-sm">
        <div>
          <p class="break-all font-semibold">{{ incoming.name }}</p>
          <p class="ds-text-xs ds-muted">
            今回のファイル · {{ summary(incoming) }}
          </p>
        </div>
        <fieldset class="ds-stack-tight">
          <legend class="font-medium">
            {{
              matches.length > 1 ? "置き換えるファイルを選択" : "読み込み済み"
            }}
          </legend>
          <label
            v-for="file in matches"
            :key="file.id"
            class="ds-file-choice ds-notice ds-text-xs"
          >
            <input
              v-if="matches.length > 1"
              type="radio"
              name="replace-journal"
              :checked="target === file.id"
              class="ds-check-input"
              @change="$emit('target', file.id)"
            >
            <span
              ><span v-if="matches.length > 1">#{{ file.id }} · </span>{{
                summary(file)
              }}
              <span v-if="active.includes(file.id)" class="ds-accent"
                >表示中</span
              ></span
            >
          </label>
        </fieldset>
        <JoinNotice v-model="approved" :notices="notices" />
        <p v-if="error" role="alert" class="ds-danger">{{ error }}</p>
        <p v-if="remaining > 1" class="ds-text-xs ds-muted">
          残り{{ remaining - 1 }}件の確認があります。
        </p>
        <div class="ds-actions">
          <DesignButton
            appearance="primary"
            :disabled="target === undefined || (!!notices.length && !approved)"
            @click="$emit('resolve', 'replace')"
            >置き換える</DesignButton
          >
          <DesignButton @click="$emit('resolve', 'add')"
            >別ファイルとして追加</DesignButton
          >
          <DesignButton @click="$emit('resolve', 'cancel')"
            >キャンセル</DesignButton
          >
        </div>
      </div>
    </template>
  </DesignModal>
</template>
