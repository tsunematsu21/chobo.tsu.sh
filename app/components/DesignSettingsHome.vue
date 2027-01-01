<script setup lang="ts">
const props = defineProps<{
  fileLabel: string;
  appearanceLabel: string;
  aliasesLabel: string;
  showComponentShowcase: boolean;
}>();
const emit = defineEmits<{
  select: [section: "files" | "palette" | "aliases" | "components"];
}>();
const query = ref("");
const search = ref<{ focus(options?: FocusOptions): void }>();
const entries = computed(() =>
  [
    {
      key: "files" as const,
      label: "ファイル管理",
      icon: "i-lucide-folder",
      value: props.fileLabel,
      search: "帳簿 読み込み JSON",
    },
    {
      key: "palette" as const,
      label: "外観",
      icon: "i-lucide-palette",
      value: props.appearanceLabel,
      search: "表示モード ライト ダーク システム 配色 カラー",
    },
    {
      key: "aliases" as const,
      label: "勘定科目の表示名",
      icon: "i-lucide-list",
      value: props.aliasesLabel,
      search: "勘定科目 別名",
    },
    {
      key: "components" as const,
      label: "コンポーネント見本",
      icon: "i-lucide-chart-no-axes-combined",
      value: "",
      search: "デザイン UI トークン",
    },
  ].filter(
    (item) =>
      (item.key !== "components" || props.showComponentShowcase) &&
      [item.label, item.value, item.search]
        .join(" ")
        .toLowerCase()
        .includes(query.value.toLowerCase()),
  ),
);
function shortcut(event: KeyboardEvent) {
  if (
    event.key === "/" &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.altKey &&
    !(
      event.target instanceof HTMLElement &&
      event.target.matches("input,textarea,[contenteditable=true]")
    )
  ) {
    event.preventDefault();
    search.value?.focus();
  }
}
onMounted(() => window.addEventListener("keydown", shortcut));
onBeforeUnmount(() => window.removeEventListener("keydown", shortcut));
function captureState() {
  return query.value;
}
function restoreState(value: string) {
  query.value = value;
}
defineExpose({ captureState, restoreState });
</script>
<template>
  <div class="ds-analysis">
    <DesignSearchField ref="search" v-model="query" label="設定を検索" />
    <div v-if="entries.length" class="ds-group">
      <DesignRow
        v-for="entry in entries"
        :key="entry.key"
        :data-settings-section="entry.key"
        @click="emit('select', entry.key)"
      >
        <UIcon :name="entry.icon" class="ds-icon" aria-hidden="true" /><span
          class="ds-rank-label"
          >{{
            entry.label
          }}</span
        ><small>{{ entry.value }}</small><UIcon
          name="i-lucide-chevron-right"
          class="ds-icon"
          aria-hidden="true"
        />
      </DesignRow>
    </div>
    <p v-else class="ds-note">該当する設定がありません。</p>
  </div>
</template>
