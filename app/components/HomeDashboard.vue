<script setup lang="ts">
import { categoryName, distinctLabels } from "../utils/account-label";
import { homeSummary } from "../utils/home";
import { formatYen, type Transaction } from "../utils/ledger";

const props = defineProps<{
  rows: Transaction[];
  months: string[];
  cashAccounts: string[];
}>();
const month = defineModel<string>("month", { required: true });
const emit = defineEmits<{ open: [report: "overview" | "balance" | "cash"] }>();
const data = computed(() =>
  homeSummary(props.rows, month.value, props.cashAccounts),
);
const changeLabel = computed(() =>
  distinctLabels(
    data.value.changes.map((item) => item.key),
    (key) => categoryName(key, "expense"),
  ),
);
const monthOpen = ref(false);
const index = computed(() => props.months.indexOf(month.value));
function move(offset: number) {
  const next = props.months[index.value + offset];
  if (next) month.value = next;
}
</script>

<template>
  <section v-if="month" class="space-y-5" aria-label="ホーム">
    <div>
      <h2 class="text-2xl font-semibold tracking-tight">家計の概要</h2>
      <p class="mt-1 text-sm text-muted">
        取り込んだ帳簿から選択月の家計を振り返ります。
      </p>
    </div>
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-1">
        <UButton
          icon="i-lucide-chevron-left"
          aria-label="前の月"
          color="neutral"
          variant="ghost"
          :disabled="index <= 0"
          @click="move(-1)"
        />
        <UPopover
          v-model:open="monthOpen"
          :content="{ align: 'center', sideOffset: 6 }"
        >
          <UButton
            :aria-label="`表示月 ${month}`"
            trailing-icon="i-lucide-chevron-down"
            color="neutral"
            variant="outline"
            class="min-h-11 text-lg font-semibold tabular-nums"
            >{{ month.replace("-", "年") }}月</UButton
          >
          <template #content>
            <div class="w-[min(19rem,calc(100vw-2rem))] p-3">
              <MonthGrid
                :value="month"
                :months="months"
                label="表示月を選択"
                @select="
                  month = $event;
                  monthOpen = false;
                "
              />
            </div>
          </template>
        </UPopover>
        <UButton
          icon="i-lucide-chevron-right"
          aria-label="次の月"
          color="neutral"
          variant="ghost"
          :disabled="index >= months.length - 1"
          @click="move(1)"
        />
      </div>
      <div class="text-xs leading-5 text-muted sm:text-right">
        <p>記録日 {{ rows[0]?.date }} ～ {{ rows.at(-1)?.date }}</p>
        <p>
          記録ベース · リアルタイムの残高や集計期間の網羅性は確認できません。
        </p>
      </div>
    </div>
    <div class="grid gap-4 md:grid-cols-2">
      <UCard>
        <div class="flex items-center justify-between gap-2">
          <h3 class="font-semibold">当月の収支</h3>
          <UButton
            variant="ghost"
            trailing-icon="i-lucide-arrow-right"
            @click="emit('open', 'overview')"
            >収支を見る</UButton
          >
        </div>
        <template v-if="data.summary">
          <p class="mt-4 text-sm text-muted">差引収支</p>
          <p
            class="mt-1 break-all text-3xl font-semibold tabular-nums"
            :class="
              data.summary.net < 0
                ? 'chobo-unfavorable'
                : data.summary.net > 0
                  ? 'chobo-favorable'
                  : 'text-highlighted'
            "
          >
            <AnimatedYen :value="data.summary.net" />
          </p>
          <dl class="mt-5 grid grid-cols-2 gap-3 border-t border-default pt-4">
            <div>
              <dt class="text-sm text-muted">収入</dt>
              <dd class="break-all text-xl font-semibold tabular-nums">
                <AnimatedYen :value="data.summary.income" />
              </dd>
            </div>
            <div>
              <dt class="text-sm text-muted">支出</dt>
              <dd class="break-all text-xl font-semibold tabular-nums">
                <AnimatedYen :value="data.summary.expense" />
              </dd>
            </div>
          </dl>
        </template>
        <p v-else class="mt-5 text-muted">この月の取引記録はありません。</p>
      </UCard>
      <UCard>
        <div class="flex items-center justify-between gap-2">
          <h3 class="font-semibold">選択月までの残高</h3>
          <UButton
            variant="ghost"
            trailing-icon="i-lucide-arrow-right"
            @click="emit('open', 'balance')"
            >資産・負債を見る</UButton
          >
        </div>
        <p class="mt-4 text-sm text-muted">純資産</p>
        <p
          class="mt-1 break-all text-3xl font-semibold text-highlighted tabular-nums"
        >
          <AnimatedYen :value="data.balance.net" />
        </p>
        <dl class="mt-5 grid grid-cols-2 gap-3 border-t border-default pt-4">
          <div>
            <dt class="text-sm text-muted">資産</dt>
            <dd class="break-all text-xl font-semibold tabular-nums">
              <AnimatedYen :value="data.balance.assets" />
            </dd>
          </div>
          <div>
            <dt class="text-sm text-muted">負債</dt>
            <dd class="break-all text-xl font-semibold tabular-nums">
              <AnimatedYen :value="data.balance.liabilities" />
            </dd>
          </div>
        </dl>
        <p v-if="!data.balance.opening" class="mt-3 text-xs text-warning">
          期首残高の仕訳を確認できません。
        </p>
      </UCard>
      <UCard>
        <div class="flex items-center justify-between gap-2">
          <h3 class="font-semibold">当月の資金増減</h3>
          <UButton
            variant="ghost"
            trailing-icon="i-lucide-arrow-right"
            @click="emit('open', 'cash')"
            >資金の流れを見る</UButton
          >
        </div>
        <p class="mt-3 text-sm text-muted">預金・現金口座（期首残高を含む）</p>
        <p
          v-if="data.cashChange !== null"
          class="mt-1 break-all text-2xl font-semibold tabular-nums"
        >
          <AnimatedYen :value="data.cashChange" />
        </p>
        <p v-else class="mt-2 text-muted">
          {{
            data.scope.length
              ? "この月の対象口座に記録はありません。"
              : "対象口座がありません。"
          }}
        </p>
      </UCard>
      <UCard v-if="data.changes.length">
        <h3 class="font-semibold">
          カテゴリ別の支出増減
          <span class="text-xs font-normal text-muted"
            >前月との差・記録ベース</span
          >
        </h3>
        <dl class="mt-3 space-y-2 text-sm">
          <div
            v-for="item in data.changes"
            :key="item.key"
            class="flex justify-between gap-3"
          >
            <dt class="break-all">{{ changeLabel(item.key) }}</dt>
            <dd
              class="shrink-0 font-semibold tabular-nums"
              :class="item.change > 0 ? 'chobo-unfavorable' : 'chobo-favorable'"
            >
              {{ item.change > 0 ? "+" : "" }}{{ formatYen(item.change) }}
            </dd>
          </div>
        </dl>
      </UCard>
    </div>
  </section>
  <p v-else>取引記録がありません。</p>
</template>
