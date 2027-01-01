<script setup lang="ts">
import { colorSchemeGroups, type Scheme } from "../composables/useColorScheme";

defineProps<{ selected: Scheme }>();
const mode = defineModel<string>("mode", { required: true });
const emit = defineEmits<{ select: [scheme: Scheme] }>();
const modes = [
  { value: "light", label: "ライト", icon: "i-lucide-sun" },
  { value: "dark", label: "ダーク", icon: "i-lucide-moon" },
  { value: "system", label: "システム", icon: "i-lucide-monitor" },
];
</script>
<template>
  <section class="ds-analysis">
    <h3 class="ds-panel-title">表示モード</h3>
    <DesignSegments v-model="mode" :options="modes" label="表示モード" />
    <h3 class="ds-section-title">配色</h3>
    <template v-for="(group, i) in colorSchemeGroups" :key="group.label">
      <h4 class="ds-basis">{{ i === 0 ? "和モダン" : "Developer" }}</h4>
      <div class="ds-group">
        <DesignRow
          v-for="option in group.options"
          :key="option.id"
          :aria-pressed="selected.id === option.id"
          @click="emit('select', option)"
        >
          <span
            class="ds-scheme-preview"
            :data-preview-scheme="option.id"
            aria-hidden="true"
          >
            <i data-tone="page" title="背景"></i>
            <i data-tone="surface" title="カード面"></i>
            <i data-tone="accent" title="アクセント"></i>
            <i data-tone="positive" title="正"></i>
            <i data-tone="negative" title="負"></i>
          </span>
          <span class="ds-rank-label">{{ option.label }}</span><UIcon
            v-if="selected.id === option.id"
            name="i-lucide-check"
            class="ds-icon"
            aria-hidden="true"
          />
        </DesignRow>
      </div>
    </template>
  </section>
</template>
