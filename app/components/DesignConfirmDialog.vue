<script setup lang="ts">
defineProps<{
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
}>();
const emit = defineEmits<{ confirm: [] }>();
const dialog = ref<HTMLDialogElement>();
const titleId = useId();
const descriptionId = useId();
function showModal() {
  dialog.value?.showModal();
}
function close() {
  dialog.value?.close();
}
function confirm() {
  close();
  emit("confirm");
}
defineExpose({ showModal, close });
</script>
<template>
  <dialog
    ref="dialog"
    class="ds-confirm"
    :aria-labelledby="titleId"
    :aria-describedby="descriptionId"
  >
    <div class="ds-stack">
      <h2 :id="titleId" class="ds-section-title">{{ title }}</h2>
      <p :id="descriptionId" class="ds-note">{{ description }}</p>
      <div class="ds-actions ds-confirm-actions">
        <DesignButton autofocus @click="close">{{
          cancelLabel ?? "キャンセル"
        }}</DesignButton>
        <DesignButton appearance="danger" @click="confirm">{{
          confirmLabel
        }}</DesignButton>
      </div>
    </div>
  </dialog>
</template>
