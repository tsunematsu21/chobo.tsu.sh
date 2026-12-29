<script setup lang="ts">
import { type defaults, type Range, rangeLabel } from "../utils/period";

const props = withDefaults(
  defineProps<{
    limits: ReturnType<typeof defaults>;
    showLabel?: boolean;
  }>(),
  { showLabel: true },
);
const range = defineModel<Range>("range", { required: true });
const dialog = ref<HTMLDialogElement>();
const opened = ref(false);
const headingId = useId();
async function open() {
  opened.value = true;
  await nextTick();
  dialog.value?.showModal();
}
function close() {
  dialog.value?.close();
}
function apply(next: Range) {
  range.value = next;
  close();
}
</script>
<template>
  <div>
    <UButton
      block
      class="min-h-10 justify-start"
      color="neutral"
      variant="outline"
      icon="i-lucide-calendar-days"
      aria-haspopup="dialog"
      :aria-label="`期間 ${rangeLabel(range)}`"
      @click="open"
      >{{ props.showLabel ? "期間　" : "" }}{{ rangeLabel(range) }}</UButton
    >
    <dialog
      ref="dialog"
      :aria-labelledby="headingId"
      class="m-auto max-h-[90dvh] w-[min(92vw,28rem)] rounded-2xl border border-default bg-default p-5 text-default shadow-xl backdrop:bg-black/40"
      @close="opened = false"
    >
      <PeriodPicker
        v-if="opened"
        :range="range"
        :limits="limits"
        :heading-id="headingId"
        @apply="apply"
        @cancel="close"
      />
    </dialog>
  </div>
</template>
