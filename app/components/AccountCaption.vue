<script setup lang="ts">
import { accountPrefix } from "../utils/account-label";

const props = defineProps<{
  label: string;
  secondary?: boolean;
  account?: string;
  omitRoot?: boolean;
  prefix?: string;
}>();
const start = computed(
  () =>
    (props.prefix ?? accountPrefix(props.account ?? "", props.omitRoot)).length,
);
</script>

<template>
  <span
    ><span
      v-if="start"
      class="text-muted font-normal"
      :class="{ 'text-xs': !secondary }"
      >{{
        label.slice(0, start)
      }}</span
    ><span :class="secondary ? 'text-toned' : 'font-medium text-highlighted'">{{
      label.slice(start)
    }}</span></span
  >
</template>
