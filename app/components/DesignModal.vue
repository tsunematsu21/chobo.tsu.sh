<script setup lang="ts">
defineOptions({ inheritAttrs: false });
defineProps<{ title: string; description?: string }>();
const open = defineModel<boolean>("open", { required: true });
</script>
<template>
  <UModal
    v-model:open="open"
    v-bind="$attrs"
    :title="title"
    :description="description"
    :close="false"
    :ui="{ content: 'ds-filter-modal', overlay: 'ds-modal-overlay' }"
  >
    <template #content>
      <slot v-if="$slots.content" name="content" />
      <div v-else class="ds-filter-content">
        <DesignPanelHeader
          class="ds-filter-header"
          :title="title"
          @close="open = false"
        />
        <div class="ds-filter-body ds-stack">
          <p v-if="description" class="ds-note">{{ description }}</p>
          <slot name="body" />
        </div>
      </div>
    </template>
  </UModal>
</template>
