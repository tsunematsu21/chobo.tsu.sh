<script setup lang="ts">
import { formatYen, type Transaction } from "../utils/ledger";
import type { balances, Detail } from "../utils/statements";

const props = defineProps<{
  report: ReturnType<typeof balances>;
  rows: Transaction[];
  end: string;
  first?: string;
}>();
defineEmits<{ drill: [item: Detail] }>();
const difference = computed(
  () => props.report.net - props.report.equity - props.report.result,
);
</script>
<template>
  <section class="space-y-4" aria-label="資産・負債">
    <h2 class="text-2xl font-semibold">資産・負債</h2>
    <p v-if="!report.count" class="text-muted">
      この時点までの取引はありません。
    </p>
    <template v-else>
      <p class="text-sm text-muted">
        {{ first }} から
        {{ end }}
        月末までの全口座の累計。資産は借方、負債は貸方を正とします。円建ての記帳額で、時価評価は行いません。
      </p>
      <p class="text-sm text-warning">
        {{
          report.opening
            ? "開始残高の仕訳あり。"
            : "開始残高の仕訳を確認できません。"
        }}記録の網羅性は不明です。実際の残高と異なる場合があります。
      </p>
      <div class="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <MetricCard
          label="資産"
          :value="formatYen(report.assets)"
          icon="i-lucide-wallet"
        />
        <MetricCard
          label="負債"
          :value="formatYen(report.liabilities)"
          icon="i-lucide-credit-card"
        />
        <MetricCard
          class="col-span-2 sm:col-span-1"
          label="帳簿上の純資産"
          :value="formatYen(report.net)"
          icon="i-lucide-scale"
        />
      </div>
      <UCard>
        <h3 class="font-semibold">資産 − 負債</h3>
        <p class="mt-2 text-sm">
          資本 {{ formatYen(report.equity) }} ＋ 累積収支
          {{ formatYen(report.result) }}
        </p>
        <p
          v-if="difference || report.unbalanced"
          class="mt-2 text-sm text-warning"
        >
          差額 {{ formatYen(difference) }}。{{
            report.unbalanced
              ? "貸借が一致しない取引があります。"
              : "その他の科目を確認してください。"
          }}
        </p>
      </UCard>
      <UCard>
        <h3 class="font-semibold">月末の帳簿上の純資産</h3>
        <p class="text-xs text-muted">
          取引のない月は前月の記帳額を繰り越します。
        </p>
        <StatementChart :history="report.history" />
        <div class="overflow-x-auto">
          <table class="mt-3 w-full text-right text-xs tabular-nums">
            <thead>
              <tr>
                <th class="text-left">月</th>
                <th>資産</th>
                <th>負債</th>
                <th>純資産</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="m in report.history"
                :key="m.month"
                class="border-t border-default"
              >
                <td class="py-2 text-left">{{ m.month }}</td>
                <td>{{ formatYen(m.assets) }}</td>
                <td>{{ formatYen(m.liabilities) }}</td>
                <td>{{ formatYen(m.net) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </UCard>
      <div class="grid gap-4 lg:grid-cols-2">
        <AccountList
          v-for="(group, index) in report.groups"
          :key="group.name"
          :title="group.name"
          :entries="group.entries"
          :rows="rows"
          kind="balance"
          :bars="index < 2"
          :composition="index < 2"
          @drill="
            $emit('drill', {
              ...$event,
              name: `${$event.name} · ${end} 月末まで`,
            })
          "
        />
      </div>
    </template>
  </section>
</template>
