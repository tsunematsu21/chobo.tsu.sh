<script setup lang="ts">
import { formatYen, type Transaction } from "../utils/ledger";
import { monthKeys, type Range } from "../utils/period";
import type { cashFlow, Detail } from "../utils/statements";
import { uiCopy } from "../utils/ui-copy";

defineProps<{
  report: ReturnType<typeof cashFlow>;
  rows: Transaction[];
  accounts: string[];
  selected: string[];
  prior: boolean;
  range: Range;
  detailed?: boolean;
}>();
defineEmits<{ drill: [item: Detail] }>();
</script>
<template>
  <section class="space-y-4" aria-label="資金の流れ">
    <h2 class="text-2xl font-semibold">
      資金の流れ{{ detailed ? "の詳細分析" : "の概要" }}
    </h2>
    <p v-if="!accounts.length" class="text-muted">
      資産口座の記録がありません。
    </p>
    <p v-else-if="!selected.length" class="text-muted">
      絞り込みから対象口座を選択してください。
    </p>
    <p v-else-if="!report.history.length" class="text-muted">
      この期間に対象口座の取引はありません。
    </p>
    <template v-else>
      <p class="text-sm text-muted">
        対象口座の円建て増減を取引ごとに合算します。同じ取引内の対象口座間の振替と開始残高は入出金から除きます。差引増減は入金から出金を引いた金額です。記録の網羅性は不明です。
      </p>
      <p v-if="!prior" class="text-sm text-warning">
        期間より前の対象口座の記録はありません。期間内の記録のみを集計します。
      </p>
      <AccountAnalysis
        v-if="detailed"
        kind="cash"
        :rows="rows"
        :months="monthKeys(range)"
        :groups="[report.inflows, report.outflows]"
        :selected="selected"
        @drill="$emit('drill', $event)"
      />
      <template v-else>
        <div class="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <MetricCard
            label="入金"
            :value="formatYen(report.inflow)"
            icon="i-lucide-banknote-arrow-down"
            tone="positive"
          />
          <MetricCard
            label="出金"
            :value="formatYen(report.outflow)"
            icon="i-lucide-banknote-arrow-up"
            tone="expense"
          />
          <MetricCard
            class="col-span-2 sm:col-span-1"
            label="差引増減"
            :value="formatYen(report.net)"
            icon="i-lucide-wallet"
          />
        </div>
        <p
          v-if="report.opening.ids.length || report.mixed.ids.length"
          class="text-sm"
        >
          開始残高を含む口座の増減 {{ formatYen(report.change) }}
        </p>
        <div class="flex flex-wrap gap-2">
          <UButton
            v-if="report.zero.ids.length"
            variant="outline"
            @click="$emit('drill', report.zero)"
            >差引ゼロの混合取引の{{ uiCopy.viewDetails }}（{{
              report.zero.ids.length
            }}件）</UButton
          >
          <UButton
            v-if="report.opening.ids.length"
            variant="outline"
            @click="$emit('drill', report.opening)"
            >開始残高の{{ uiCopy.viewDetails }}（{{
              formatYen(report.opening.amount)
            }}）</UButton
          >
          <UButton
            v-if="report.transfers.ids.length"
            variant="outline"
            @click="$emit('drill', report.transfers)"
            >対象内の振替の{{ uiCopy.viewDetails }}（{{
              report.transfers.ids.length
            }}件）</UButton
          >
          <UButton
            v-if="report.mixed.ids.length"
            variant="outline"
            color="warning"
            @click="$emit('drill', report.mixed)"
            >開始残高を含む混合取引の{{ uiCopy.viewDetails }}（入出金から除外）
            {{ formatYen(report.mixedChange) }}</UButton
          >
        </div>
        <UCard>
          <h3 class="font-semibold">月別の入出金</h3>
          <p class="text-xs text-muted">
            対象口座の記録がある月のみ。月を展開すると振替・開始残高を含む明細へのリンクを表示します。
          </p>
          <StatementChart :history="report.history" cash />
          <div class="overflow-x-auto">
            <table class="mt-3 w-full text-right text-xs tabular-nums">
              <thead>
                <tr>
                  <th class="text-left">月</th>
                  <th>入金</th>
                  <th>出金</th>
                  <th>差引増減</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="m in report.history"
                  :key="m.month"
                  class="border-t border-default"
                >
                  <td class="py-2 text-left">
                    <details>
                      <summary class="cursor-pointer text-primary">
                        {{ m.month }}
                      </summary>
                      <button
                        type="button"
                        class="mt-1 text-xs text-primary underline"
                        @click="
                          $emit('drill', {
                            name: `${m.month} · 対象口座の全取引`,
                            ids: m.ids,
                            month: m.month,
                          })
                        "
                      >
                        {{ uiCopy.viewDetails }}（{{ m.ids.length }}件）
                      </button>
                    </details>
                  </td>
                  <td>{{ formatYen(m.inflow) }}</td>
                  <td>{{ formatYen(m.outflow) }}</td>
                  <td>{{ formatYen(m.inflow - m.outflow) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </UCard>
        <div class="grid items-start gap-4 lg:grid-cols-2">
          <AccountList
            title="入金の内訳"
            donut-label="入金合計"
            subtitle="選択した期間・相手勘定科目別"
            :entries="report.inflows"
            :rows="rows"
            :selected="selected"
            kind="cash"
            bars
            composition
            @drill="$emit('drill', $event)"
          />
          <AccountList
            title="出金の内訳"
            donut-label="出金合計"
            subtitle="選択した期間・相手勘定科目別"
            :entries="report.outflows"
            :rows="rows"
            :selected="selected"
            kind="cash"
            expense
            bars
            composition
            @drill="$emit('drill', $event)"
          />
        </div>
      </template>
    </template>
  </section>
</template>
