<script setup lang="ts">
import { formatYen } from "../utils/ledger";

defineProps<{ gradient: string; label: string; total: number }>();
</script>
<template>
  <div
    aria-hidden="true"
    class="relative mx-auto mb-5 grid aspect-square w-52 max-w-full place-items-center rounded-full"
    :style="{ background: gradient }"
  >
    <div
      class="grid size-[62%] place-content-center rounded-full bg-default px-2 text-center"
    >
      <span class="text-xs text-muted">{{ label }}</span>
      <span class="break-all text-lg font-semibold tabular-nums">{{
        formatYen(total)
      }}</span>
    </div>
  </div>
</template>
