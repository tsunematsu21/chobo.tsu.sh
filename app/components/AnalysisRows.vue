<script setup lang="ts">
import type { Analysis } from "../composables/useAnalysisLibrary";
import { title } from "../utils/explore";
import { rangeLabel } from "../utils/period";

const props = defineProps<{
  items: Analysis[];
  pinned: readonly number[];
  picker?: boolean;
}>();
const emit = defineEmits<{
  open: [id: number];
  pin: [id: number];
}>();
function selected(item: Analysis) {
  return props.pinned.includes(item.id);
}
</script>

<template>
  <ul class="hig-setting-group hig-analysis-rows">
    <li v-for="item in items" :key="item.id" class="hig-analysis-row">
      <button
        :id="picker ? undefined : `analysis-row-${item.id}`"
        type="button"
        class="hig-analysis-row-main"
        :aria-label="
          picker ? title(item.definition) : `${title(item.definition)}を表示`
        "
        :aria-pressed="picker ? selected(item) : undefined"
        @click="picker ? emit('pin', item.id) : emit('open', item.id)"
      >
        <div class="min-w-0 flex-1">
          <div class="font-medium [overflow-wrap:anywhere]">
            {{ title(item.definition) }}
          </div>
          <p v-if="item.period" class="text-xs text-muted">
            固定期間：{{ rangeLabel(item.period) }}
          </p>
          <p v-else-if="!item.builtin" class="text-xs text-muted">
            ホームの期間に連動
          </p>
        </div>
        <UIcon
          v-if="picker && selected(item)"
          name="i-lucide-check"
          class="size-5 shrink-0 text-primary"
          aria-hidden="true"
        />
        <UIcon
          v-else-if="!picker"
          name="i-lucide-chevron-right"
          class="hig-setting-chevron"
          aria-hidden="true"
        />
      </button>
      <UButton
        v-if="!picker"
        :icon="selected(item) ? 'i-lucide-pin-off' : 'i-lucide-pin'"
        :color="selected(item) ? 'primary' : 'neutral'"
        :variant="selected(item) ? 'soft' : 'ghost'"
        class="hig-analysis-pin"
        :aria-label="`${title(item.definition)}を${selected(item) ? 'ホームから解除' : 'ホームにピン留め'}`"
        :aria-pressed="selected(item)"
        :title="selected(item) ? 'ホームから解除' : 'ホームにピン留め'"
        @click="emit('pin', item.id)"
      />
    </li>
  </ul>
</template>
