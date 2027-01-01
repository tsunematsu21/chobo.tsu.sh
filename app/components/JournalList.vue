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
  <div v-if="journals.length" class="ds-stack-dense text-left ds-text-xs">
    <p v-if="journals.length > 1 && !loading" class="ds-note">
      連結するファイルを選びます。追加分は表示中の帳簿に連結します。
    </p>
    <ul aria-label="ファイル一覧" class="ds-group">
      <li v-for="j in journals" :key="j.id" class="ds-file-row">
        <component
          :is="selectable(j) ? 'label' : 'div'"
          class="ds-file-choice"
          :class="{ 'ds-file-selectable': selectable(j) && !loading }"
        >
          <input
            v-if="selectable(j)"
            v-model="chosen"
            type="checkbox"
            class="ds-check-input"
            :value="j.id"
            :disabled="loading"
            :aria-label="`${identifier(j)}を連結対象にする`"
          >
          <span class="ds-stack-tight min-w-0">
            <span class="block break-all ds-text-sm font-semibold"
              >{{ j.name
              }}<span
                v-if="duplicates.has(j.name)"
                class="ds-text-xs font-normal ds-muted"
                >#{{ j.id }}</span
              ></span
            >
            <span v-if="j.error" class="block ds-danger" role="alert">{{
              j.error
            }}</span>
            <span v-else-if="j.rows.length" class="ds-file-meta tabular-nums">
              <span>{{ j.rows[0]?.date }} ～ {{ j.rows.at(-1)?.date }}</span>
              <span>{{ j.rows.length.toLocaleString("ja-JP") }}件</span>
            </span>
            <span v-else class="block ds-muted" role="status">読み込み中…</span>
          </span>
        </component>
        <div class="ds-file-actions">
          <span v-if="active.includes(j.id)" class="ds-status-badge">{{
            active.length > 1 ? "連結表示" : "表示中"
          }}</span>
          <DesignButton
            v-if="j.rows.length && (active.length !== 1 || active[0] !== j.id)"
            :disabled="loading"
            :aria-label="`${identifier(j)}を単独表示`"
            @click="$emit('select', j)"
            >単独表示</DesignButton
          >
          <DesignButton
            :disabled="loading"
            :aria-label="`${identifier(j)}を閉じる`"
            @click="$emit('remove', j.id)"
            >閉じる</DesignButton
          >
        </div>
      </li>
    </ul>
  </div>
</template>
