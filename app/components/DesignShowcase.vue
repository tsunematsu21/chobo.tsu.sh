<script setup lang="ts">
import type { Range } from "../utils/period";

const period = ref<Range>({ start: "2026-01", end: "2026-03" });
const limits = {
  latest: "2026-03",
  all: { start: "2026-01", end: "2026-03", all: true },
  range: { start: "2026-01", end: "2026-12" },
};
const selection = ref("one");
const enabled = ref(true);
const query = ref("");
const showChip = ref(true);
const roles = [
  ["ページ背景", "page-bg"],
  ["カード・リスト・入力", "surface-bg"],
  ["カード上ホバー", "surface-hover"],
  ["カード上選択中", "surface-selected"],
  ["操作面", "control-surface"],
  ["操作中・有効な条件", "control-selected"],
  ["ページ上ホバー", "page-hover"],
  ["境界線", "border-color"],
  ["主文字", "text-primary"],
  ["補助文字", "text-secondary"],
  ["アクセント", "accent"],
  ["正", "chart-positive"],
  ["負", "chart-negative"],
  ["成功", "text-positive"],
  ["エラー", "text-negative"],
];
const multi = ref<string[]>([]);
const choices = [
  { value: "one", label: "選択1" },
  { value: "two", label: "選択2" },
  { value: "three", label: "選択3" },
];
</script>
<template>
  <div class="ds-analysis">
    <p class="ds-note">
      実際の画面で使用する共通コンポーネントとトークンです。
    </p>
    <section class="ds-card ds-report-card">
      <h3 class="ds-section-title">カラートークン</h3>
      <div class="ds-role-grid">
        <div v-for="[ label, token ] in roles" :key="token" class="ds-role">
          <span
            class="ds-role-swatch"
            :style="{ '--sample': 'var(--' + token + ')' }"
          ></span>
          <strong>{{ label }}</strong><small>{{ token }}</small>
        </div>
      </div>
    </section>
    <section class="ds-card ds-report-card">
      <h3 class="ds-section-title">検索・リスト・絞り込み</h3>
      <DesignSearchField v-model="query" label="検索" />
      <div class="ds-group">
        <DesignRow
          ><UIcon name="i-lucide-list" class="ds-icon" /><span
            class="ds-rank-label"
            >項目</span
          ><UIcon name="i-lucide-chevron-right" class="ds-icon" /></DesignRow
        >
        <DesignRow
          ><span class="ds-rank-label">選択済み</span><UIcon
            name="i-lucide-check"
            class="ds-icon"
          /></DesignRow
        >
      </div>
      <div class="ds-chips">
        <DesignChip
          v-if="showChip"
          label="食費"
          @remove="showChip = false"
        /><DesignButton v-else @click="showChip = true"
          >チップを表示</DesignButton
        >
      </div>
      <DesignPanelHeader title="期間を指定" apply />
    </section>
    <section class="ds-card ds-report-card">
      <h3 class="ds-section-title">ボタン</h3>
      <div class="ds-example-row">
        <DesignButton appearance="primary">保存</DesignButton
        ><DesignButton>キャンセル</DesignButton><DesignButton
          appearance="round"
          icon="i-lucide-chevron-left"
          aria-label="戻る"
        /><DesignButton
          appearance="calendar"
          icon="i-lucide-calendar"
          aria-label="期間を指定"
        /><DesignButton appearance="more" trailing-icon="i-lucide-chevron-right"
          >すべて見る</DesignButton
        >
      </div>
    </section>
    <section class="ds-card ds-report-card">
      <h3 class="ds-section-title">選択と入力</h3>
      <DesignSegments
        v-model="selection"
        :options="choices"
        label="セグメント"
      /><PeriodFilter
        v-model:range="period"
        :limits="limits"
      /><DesignMultiSelect
        v-model="multi"
        label="複数選択"
        :options="choices"
      /><DesignSwitch v-model="enabled" label="スイッチ" /><label
        >入力欄<input class="ds-input" placeholder="テキスト"></label
      >
    </section>
    <section class="ds-card ds-report-card">
      <h3 class="ds-section-title">グラフと数値</h3>
      <div class="ds-metrics">
        <OverviewMetric label="純資産" :value="180000" /><OverviewMetric
          label="資産"
          :value="250000"
        /><OverviewMetric label="負債" :value="70000" />
      </div>
      <div class="ds-pl-grid">
        <OverviewBalance
          :assets="250000"
          :liabilities="70000"
          :net="180000"
        /><OverviewComposition
          label="資産の内訳"
          :entries="[
            { key: 'bank', label: '預金', amount: 200000 },
            { key: 'cash', label: '現金', amount: 50000 },
          ]"
        />
      </div>
    </section>
  </div>
</template>
