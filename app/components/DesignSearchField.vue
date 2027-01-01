<script setup lang="ts">
const props = defineProps<{ label: string; placeholder?: string }>();
const query = defineModel<string>({ required: true });
const input = ref<HTMLInputElement>();
function focus(options?: FocusOptions) {
  input.value?.focus(options);
}
function clear() {
  query.value = "";
  focus();
}
defineExpose({ focus });
</script>
<template>
  <search class="ds-search-field">
    <UIcon name="i-lucide-search" class="ds-icon" aria-hidden="true" />
    <input
      ref="input"
      v-model="query"
      class="ds-input"
      type="search"
      autocomplete="off"
      enterkeyhint="search"
      :aria-label="props.label"
      :placeholder="props.placeholder ?? props.label"
    >
    <DesignButton
      v-if="query"
      appearance="disclosure"
      icon="i-lucide-x"
      aria-label="検索語を消去"
      @click="clear"
    />
  </search>
</template>
