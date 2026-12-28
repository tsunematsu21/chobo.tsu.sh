<script setup lang="ts">
import { formatYen, type Transaction } from "../utils/ledger";
import type { balances, Detail } from "../utils/statements";

const props = defineProps<{
  report: ReturnType<typeof balances>;
  rows: Transaction[];
  end: string;
  first?: string;
  detailed?: boolean;
}>();
defineEmits<{ drill: [item: Detail] }>();
const difference = computed(
  () => props.report.net - props.report.equity - props.report.result,
);
</script>
<template>
  <section class="space-y-4" aria-label="資産・負債">
    <h2 class="text-2xl font-semibold">
      資産・負債{{ detailed ? "の詳細分析" : "の概要" }}
    </h2>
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
      <AccountAnalysis
        v-if="detailed"
        kind="balance"
        :rows="rows"
        :months="report.history.map((m) => m.month)"
        :groups="[
          report.groups[0]?.entries ?? [],
          report.groups[1]?.entries ?? [],
        ]"
        @drill="
          $emit('drill', {
            ...$event,
            name: `${$event.name} · ${end} 月末まで`,
          })
        "
      />
      <template v-else>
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
        <div class="grid items-start gap-4 lg:grid-cols-2">
          <AccountList
            v-for="(group, index) in report.groups.slice(0, 2)"
            :key="group.name"
            :title="`${group.name}の内訳`"
            :donut-label="`${group.name}合計`"
            :subtitle="`${end} 月末の記帳残高`"
            :entries="group.entries"
            :rows="rows"
            kind="balance"
            :expense="index === 1"
            bars
            composition
            @drill="
              $emit('drill', {
                ...$event,
                name: `${$event.name} · ${end} 月末まで`,
              })
            "
          />
        </div>
        <UCard as="section" aria-label="純資産の内訳">
          <h3 class="font-semibold">純資産の内訳</h3>
          <p class="mt-1 text-xs text-muted">
            資本（開始残高・調整など）と累積収支を合計します。
          </p>
          <div class="mt-3 divide-y divide-default">
            <details
              v-for="(group, index) in report.groups.slice(2, 4)"
              :key="group.name"
              class="py-3"
            >
              <summary
                class="flex cursor-pointer list-none items-center justify-between gap-2 text-sm [&::-webkit-details-marker]:hidden"
              >
                <span class="font-medium">{{
                  index === 0 ? "資本" : "累積収支"
                }}</span>
                <span class="ml-auto tabular-nums">{{
                  formatYen(index === 0 ? report.equity : report.result)
                }}</span>
                <UIcon
                  name="i-lucide-chevron-down"
                  class="size-4 shrink-0 text-muted"
                />
              </summary>
              <AccountList
                v-if="group.entries.length"
                :title="index === 0 ? '資本' : '累積収支'"
                :entries="group.entries"
                :rows="rows"
                kind="balance"
                embedded
                @drill="
                  $emit('drill', {
                    ...$event,
                    name: `${$event.name} · ${end} 月末まで`,
                  })
                "
              />
              <p v-else class="mt-2 text-xs text-muted">
                該当する科目はありません。
              </p>
            </details>
            <div
              class="flex items-center justify-between gap-2 pt-3 font-semibold"
            >
              <span>{{
                difference ? "資本＋累積収支" : "合計（純資産）"
              }}</span>
              <span class="tabular-nums">{{
                formatYen(report.equity + report.result)
              }}</span>
            </div>
          </div>
          <p class="mt-2 text-xs text-muted">
            資産 − 負債 = {{ formatYen(report.net) }}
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
        <AccountList
          v-for="group in report.groups.slice(4)"
          :key="group.name"
          :title="group.name"
          :entries="group.entries"
          :rows="rows"
          kind="balance"
          @drill="
            $emit('drill', {
              ...$event,
              name: `${$event.name} · ${end} 月末まで`,
            })
          "
        />
      </template>
    </template>
  </section>
</template>
