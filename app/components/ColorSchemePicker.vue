<script setup lang="ts">
import { colorSchemeGroups, type Scheme } from "../composables/useColorScheme";

defineProps<{ selected: Scheme }>();
defineEmits<{ select: [scheme: Scheme] }>();
</script>

<template>
  <div class="space-y-3">
    <fieldset
      v-for="group in colorSchemeGroups"
      :key="group.label"
      class="space-y-1"
    >
      <legend class="px-2 py-1 text-xs font-medium text-muted">
        {{ group.label }}
      </legend>
      <button
        v-for="option in group.options"
        :key="option.id"
        type="button"
        class="chobo-segment flex min-h-11 w-full items-center gap-2 rounded-lg px-2 text-left text-sm"
        :aria-pressed="selected.id === option.id"
        @click="$emit('select', option)"
      >
        <span
          class="chobo-scheme-swatch"
          :data-chobo-swatch="option.id"
          aria-hidden="true"
        />
        <span class="flex-1">{{ option.label }}</span>
        <UIcon
          v-if="selected.id === option.id"
          name="i-lucide-check"
          class="size-4 shrink-0 text-primary"
          aria-hidden="true"
        />
      </button>
    </fieldset>
  </div>
</template>
