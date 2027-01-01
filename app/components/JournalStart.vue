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
      <h1>帳簿を、見やすく。</h1>
      <p>hledgerの帳簿から、資産・収支・お金の流れをひと目で。</p>
    </div>
    <section class="ds-card ds-start-card" aria-label="帳簿を読み込む">
      <!-- biome-ignore lint/a11y/noStaticElementInteractions: drag and drop is an optional complement to the keyboard-accessible file selection button. -->
      <div
        class="ds-start-drop"
        :data-dragging="dragging"
        @dragover.prevent="dragging = true"
        @dragleave="dragging = false"
        @drop.prevent="drop"
      >
        <UIcon name="i-lucide-file-json" class="ds-icon" aria-hidden="true" />
        <strong>帳簿を読み込む</strong>
        <p class="ds-basis">hledger JSONファイルを選択、またはここにドロップ</p>
        <DesignButton
          id="ledger-upload-button"
          appearance="primary"
          icon="i-lucide-folder-open"
          :disabled="loading"
          @click="emit('pick')"
          >{{
            loading ? "読み込み中…" : "JSONファイルを選ぶ"
          }}</DesignButton
        >
        <p class="ds-basis">
          複数のJSONファイルを連結できます。日本円（JPY）に対応。
        </p>
      </div>
      <slot />
      <details class="ds-start-help">
        <summary>hledgerからファイルを書き出す方法</summary>
        <p>ターミナルで次のコマンドを実行して、JSON形式で書き出します。</p>
        <code>hledger -f main.journal print -O json &gt; ledger.json</code>
      </details>
      <div class="ds-start-privacy">
        <span class="ds-start-privacy-icon"
          ><UIcon
            name="i-lucide-lock-keyhole"
            class="ds-icon"
            aria-hidden="true"
          /></span
        >
        <div>
          <strong>帳簿は端末内だけで処理します</strong>
          <p>ファイルを外部へ送信しません。再読み込みすると消去されます。</p>
        </div>
      </div>
      <div class="ds-start-sample">
        <p>帳簿をお持ちでない方は、架空データでお試しください。</p>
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
