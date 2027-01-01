<script setup lang="ts">
import { basicReports, type ReportKind } from "../utils/basic-report";

type Page = "home" | "analysis" | "transactions" | "settings";
defineProps<{ page: Page; report?: ReportKind; detail: boolean }>();
const expanded = defineModel<boolean>("expanded", { required: true });
const emit = defineEmits<{
  navigate: [page: Page];
  report: [kind: ReportKind];
}>();
const tabs = [
  { page: "home" as const, label: "ホーム", icon: "i-lucide-house" },
  { page: "analysis" as const, label: "分析", icon: "i-lucide-chart-column" },
  { page: "transactions" as const, label: "取引一覧", icon: "i-lucide-list" },
  { page: "settings" as const, label: "設定", icon: "i-lucide-settings" },
];
</script>
<template>
  <aside class="ds-sidebar" :class="{ 'ds-sidebar-collapsed': !expanded }">
    <div class="ds-sidebar-top">
      <div class="ds-brand">
        <UIcon
          name="i-lucide-book-open"
          class="ds-icon"
          aria-hidden="true"
        /><span>chobo.</span>
      </div>
      <DesignButton
        appearance="round"
        :icon="
          expanded ? 'i-lucide-panel-left-close' : 'i-lucide-panel-left-open'
        "
        :aria-label="expanded ? 'メニューを折りたたむ' : 'メニューを展開'"
        :aria-expanded="expanded"
        aria-controls="ds-sidebar-links"
        @click="expanded = !expanded"
      />
    </div>
    <nav id="ds-sidebar-links" aria-label="メインメニュー">
      <button
        type="button"
        class="ds-nav-link"
        :aria-current="page === 'home' ? 'page' : undefined"
        title="ホーム"
        aria-label="ホーム"
        @click="emit('navigate', 'home')"
      >
        <UIcon name="i-lucide-house" class="ds-icon" aria-hidden="true" /><span
          >ホーム</span
        >
      </button>
      <div class="ds-sidebar-report-group">
        <p class="ds-sidebar-group-label">分析</p>
        <button
          v-for="item in basicReports"
          :key="item.kind"
          type="button"
          class="ds-nav-link"
          :aria-current="
            page === 'analysis' && report === item.kind ? 'page' : undefined
          "
          :title="item.label"
          :aria-label="item.label"
          @click="emit('report', item.kind)"
        >
          <UIcon :name="item.icon" class="ds-icon" aria-hidden="true" /><span>{{
            item.label
          }}</span>
        </button>
      </div>
      <button
        v-for="item in tabs.slice(2)"
        :key="item.page"
        type="button"
        class="ds-nav-link"
        :aria-current="page === item.page ? 'page' : undefined"
        :title="item.label"
        :aria-label="item.label"
        @click="emit('navigate', item.page)"
      >
        <UIcon :name="item.icon" class="ds-icon" aria-hidden="true" /><span>{{
          item.label
        }}</span>
      </button>
    </nav>
  </aside>
  <div class="ds-dock" :class="{ 'ds-dock-detail': detail }">
    <nav
      v-if="!detail"
      class="ds-tabs"
      aria-label="メインナビゲーション"
      :style="{ '--index': tabs.findIndex((tab) => tab.page === page) }"
    >
      <button
        v-for="tab in tabs"
        :key="tab.page"
        type="button"
        :aria-label="tab.label"
        :title="tab.label"
        :aria-current="page === tab.page ? 'page' : undefined"
        @click="emit('navigate', tab.page)"
      >
        <UIcon :name="tab.icon" class="ds-icon" aria-hidden="true" />
      </button>
    </nav>
    <div id="chobo-dock-action" class="ds-dock-action"></div>
  </div>
</template>
