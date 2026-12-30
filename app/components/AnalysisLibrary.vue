<script setup lang="ts">
import {
  type Analysis,
  type AnalysisCategory,
  analysisCategories,
} from "../composables/useAnalysisLibrary";
import { transitionPage } from "../utils/page-transition";

const props = defineProps<{
  analyses: Analysis[];
  pinned: readonly number[];
}>();
const emit = defineEmits<{
  open: [id: number];
  pin: [id: number];
  create: [];
}>();
const category = defineModel<AnalysisCategory | undefined>("category", {
  required: true,
});
const builtinCategories = analysisCategories.filter(
  (item) => item.id !== "custom",
);
const current = computed(() =>
  analysisCategories.find((item) => item.id === category.value),
);
function items(id: AnalysisCategory) {
  return props.analyses.filter((item) => item.category === id);
}
function choose(id?: AnalysisCategory) {
  if (category.value === id) return;
  transitionPage(() => {
    category.value = id;
    void nextTick(() => {
      window.scrollTo(0, 0);
      document.getElementById("library-title")?.focus({ preventScroll: true });
    });
  });
}
</script>

<template>
  <section aria-label="分析ライブラリ">
    <ContextToolbar
      :title="current?.label ?? '分析'"
      heading-id="library-title"
      :back-label="category ? '分析に戻る' : undefined"
      @back="choose()"
    >
      <template #primary>
        <UButton
          id="create-analysis-button"
          icon="i-lucide-square-pen"
          color="neutral"
          variant="ghost"
          class="hig-toolbar-icon shrink-0 justify-center p-0"
          aria-label="分析を作成"
          title="分析を作成"
          @click="emit('create')"
        />
      </template>
    </ContextToolbar>
    <div v-if="!category" class="hig-settings-list space-y-5">
      <section aria-label="自作分析">
        <h3 class="hig-setting-heading">ライブラリ</h3>
        <div class="hig-setting-group">
          <button
            type="button"
            class="hig-setting-row"
            @click="choose('custom')"
          >
            <UIcon
              name="i-lucide-folder"
              class="hig-setting-icon"
              aria-hidden="true"
            />
            <span class="min-w-0 flex-1">自作分析</span>
            <span class="hig-setting-value"
              >{{ items("custom").length }}件</span
            >
            <UIcon
              name="i-lucide-chevron-right"
              class="hig-setting-chevron"
              aria-hidden="true"
            />
          </button>
        </div>
      </section>
      <section aria-label="ビルトイン分析">
        <h3 class="hig-setting-heading">カテゴリ</h3>
        <div class="hig-setting-group">
          <button
            v-for="item in builtinCategories"
            :key="item.id"
            type="button"
            class="hig-setting-row"
            @click="choose(item.id)"
          >
            <UIcon
              v-if="item.id === 'income'"
              name="i-lucide-chart-column"
              class="hig-setting-icon"
              aria-hidden="true"
            />
            <UIcon
              v-else-if="item.id === 'expense'"
              name="i-lucide-shopping-cart"
              class="hig-setting-icon"
              aria-hidden="true"
            />
            <UIcon
              v-else-if="item.id === 'assets'"
              name="i-lucide-wallet"
              class="hig-setting-icon"
              aria-hidden="true"
            />
            <UIcon
              v-else-if="item.id === 'cash'"
              name="i-lucide-arrow-left-right"
              class="hig-setting-icon"
              aria-hidden="true"
            />
            <UIcon
              v-else
              name="i-lucide-list"
              class="hig-setting-icon"
              aria-hidden="true"
            />
            <span class="min-w-0 flex-1">{{ item.label }}</span>
            <span class="hig-setting-value">{{ items(item.id).length }}件</span>
            <UIcon
              name="i-lucide-chevron-right"
              class="hig-setting-chevron"
              aria-hidden="true"
            />
          </button>
        </div>
      </section>
      <p class="px-2 text-xs text-muted">
        気になる分析を開いて、ホームにピン留めできます。
      </p>
    </div>
    <div v-else class="hig-settings-list">
      <div v-if="!items(category).length" class="py-10 text-center text-muted">
        <p>まだ自作分析がありません。</p>
        <UButton
          class="mt-4"
          icon="i-lucide-square-pen"
          color="neutral"
          variant="outline"
          @click="emit('create')"
          >分析を作成</UButton
        >
      </div>
      <AnalysisRows
        v-else
        :items="items(category)"
        :pinned="pinned"
        @open="emit('open', $event)"
        @pin="emit('pin', $event)"
      />
    </div>
  </section>
</template>
