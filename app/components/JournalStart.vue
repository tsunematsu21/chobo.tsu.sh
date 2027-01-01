<script setup lang="ts">
defineProps<{ loading: boolean }>();
const emit = defineEmits<{
  pick: [];
  files: [files: File[]];
  sample: [];
  appearance: [];
}>();
const dragging = ref(false);
function drop(event: DragEvent) {
  dragging.value = false;
  const files = Array.from(event.dataTransfer?.files ?? []);
  if (files.length) emit("files", files);
}
</script>
<template>
  <div class="ds-start-content">
    <div class="ds-start-brand">
      <UIcon
        name="i-lucide-book-open"
        class="ds-icon"
        aria-hidden="true"
      />chobo.
    </div>
    <div class="ds-start-intro">
      <h1>ひらけ、帳簿。</h1>
      <p>hledgerの帳簿を可視化。</p>
    </div>
    <section class="ds-card ds-start-card" aria-label="帳簿を読み込む">
      <div class="ds-start-step">
        <h2 class="ds-section-title">1. hledgerでJSONを書き出す</h2>
        <code>hledger -f main.journal print -O json &gt; ledger.json</code>
        <p class="ds-basis">main.journal は帳簿のファイル名に置き換え。</p>
      </div>
      <div class="ds-start-step">
        <h2 class="ds-section-title">2. JSONを読み込む</h2>
        <!-- biome-ignore lint/a11y/noStaticElementInteractions: drag and drop is an optional complement to the keyboard-accessible file selection button. -->
        <div
          class="ds-start-drop"
          :data-dragging="dragging"
          @dragover.prevent="dragging = true"
          @dragleave="dragging = false"
          @drop.prevent="drop"
        >
          <UIcon name="i-lucide-file-json" class="ds-icon" aria-hidden="true" />
          <p class="ds-basis">JSONファイルを選択またはドロップ</p>
          <DesignButton
            id="ledger-upload-button"
            appearance="primary"
            icon="i-lucide-folder-open"
            :disabled="loading"
            @click="emit('pick')"
            >{{
              loading ? "読み込み中…" : "JSONを選ぶ"
            }}</DesignButton
          >
          <p class="ds-basis">複数ファイルの連結・日本円（JPY）に対応</p>
        </div>
        <slot />
      </div>
      <div class="ds-start-privacy">
        <span class="ds-start-privacy-icon"
          ><UIcon
            name="i-lucide-lock-keyhole"
            class="ds-icon"
            aria-hidden="true"
          /></span
        >
        <div>
          <strong>帳簿は端末内で処理</strong>
          <p>外部送信なし。再読み込みで表示データを消去します。</p>
        </div>
      </div>
      <div class="ds-start-sample">
        <DesignButton @click="emit('sample')"
          >サンプルデータで試す</DesignButton
        >
      </div>
    </section>
    <DesignButton
      id="start-appearance"
      class="ds-start-appearance"
      icon="i-lucide-palette"
      @click="emit('appearance')"
      >外観</DesignButton
    >
  </div>
</template>
