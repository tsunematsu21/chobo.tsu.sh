<script setup lang="ts">
import {
  type Analysis,
  analysisCategories,
} from "../composables/useAnalysisLibrary";

const props = defineProps<{
  analyses: Analysis[];
  pinned: readonly number[];
}>();
const emit = defineEmits<{ save: [ids: number[]]; cancel: [] }>();
const ids = ref([...props.pinned]);
function toggle(id: number) {
  ids.value = ids.value.includes(id)
    ? ids.value.filter((item) => item !== id)
    : [...ids.value, id];
}
</script>

<template>
  <section aria-label="ピン留めする分析を選ぶ">
    <div class="hig-widget-sheet-toolbar">
      <UButton
        icon="i-lucide-x"
        color="neutral"
        variant="ghost"
        class="hig-widget-sheet-button"
        aria-label="キャンセル"
        @click="emit('cancel')"
      />
      <h2 class="hig-widget-sheet-title">ピン留めを選ぶ</h2>
      <UButton
        icon="i-lucide-check"
        class="hig-widget-sheet-button hig-widget-sheet-save"
        aria-label="確定"
        @click="emit('save', ids)"
      />
    </div>
    <div class="hig-widget-sheet-content space-y-5">
      <p class="px-2 text-sm text-muted">
        チェックした分析をホームに表示します。
      </p>
      <section
        v-for="category in analysisCategories.filter((category) =>
          analyses.some((item) => item.category === category.id),
        )"
        :key="category.id"
        :aria-label="category.label"
      >
        <h3 class="hig-setting-heading">{{ category.label }}</h3>
        <AnalysisRows
          :items="analyses.filter((item) => item.category === category.id)"
          :pinned="ids"
          picker
          @pin="toggle"
        />
      </section>
    </div>
  </section>
</template>
