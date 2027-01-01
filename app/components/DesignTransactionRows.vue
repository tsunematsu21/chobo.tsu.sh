<script setup lang="ts">
import { accountLabel } from "../utils/account-label";
import type { ReportEvidence } from "../utils/basic-report";
import { formatYen } from "../utils/ledger";

const props = defineProps<{ entries: ReportEvidence[]; showDebit: boolean }>();
const expanded = ref<number[]>([]);
watch(
  () => props.entries,
  () => {
    expanded.value = [];
  },
);
function toggle(id: number) {
  expanded.value = expanded.value.includes(id)
    ? expanded.value.filter((key) => key !== id)
    : [...expanded.value, id];
}
const months = computed(() => {
  const result = new Map<string, ReportEvidence[]>();
  for (const entry of props.entries) {
    const month = entry.row.date.slice(0, 7);
    const bucket = result.get(month) ?? [];
    bucket.push(entry);
    result.set(month, bucket);
  }
  return [...result.entries()];
});
function amount(entry: ReportEvidence) {
  return props.showDebit
    ? formatYen(
        entry.row.postings.reduce((sum, p) => sum + Math.max(0, p.amount), 0),
      )
    : entry.parts.join(" / ");
}
function accounts(entry: ReportEvidence) {
  return [...entry.accounts].map((value) => accountLabel(value)).join(" / ");
}
</script>
<template>
  <div class="ds-tx-months">
    <section
      v-for="[ month, entries ] in months"
      :key="month"
      class="ds-tx-month"
    >
      <h3 class="ds-panel-title">
        {{ month.slice(0, 4) }}年{{ Number(month.slice(5)) }}月
      </h3>
      <div class="ds-group ds-tx-desktop">
        <table class="ds-tx-table" :aria-label="month + 'の取引'">
          <colgroup>
            <col class="ds-tx-date-col">
            <col>
            <col class="ds-tx-account-col">
            <col class="ds-tx-amount-col">
            <col class="ds-tx-action-col">
          </colgroup>
          <thead>
            <tr>
              <th scope="col">日付</th>
              <th scope="col">取引先</th>
              <th scope="col">勘定科目</th>
              <th scope="col">金額</th>
              <th scope="col">明細</th>
            </tr>
          </thead>
          <tbody>
            <template v-for="entry in entries" :key="entry.row.id">
              <tr
                class="ds-tx-table-row"
                :data-expanded="expanded.includes(entry.row.id)"
                @click="toggle(entry.row.id)"
              >
                <td class="ds-tx-date">
                  <time :datetime="entry.row.date">{{ entry.row.date }}</time>
                </td>
                <td class="ds-tx-payee">{{ entry.row.description }}</td>
                <td class="ds-tx-account">{{ accounts(entry) }}</td>
                <td class="ds-tx-amount">{{ amount(entry) }}</td>
                <td class="ds-tx-action">
                  <DesignButton
                    appearance="disclosure"
                    icon="i-lucide-chevron-right"
                    :aria-label="
                      entry.row.date +
                      ' ' +
                      entry.row.description +
                      'の仕訳明細'
                    "
                    :aria-expanded="expanded.includes(entry.row.id)"
                    :aria-controls="'tx-desktop-' + entry.row.id"
                    @click.stop="toggle(entry.row.id)"
                  />
                </td>
              </tr>
              <tr
                v-show="expanded.includes(entry.row.id)"
                :id="'tx-desktop-' + entry.row.id"
              >
                <td colspan="5" class="ds-postings">
                  <p class="ds-basis">仕訳（借方＋・貸方−）</p>
                  <p v-for="(posting, i) in entry.row.postings" :key="i">
                    <span>{{ posting.account }}</span
                    ><strong>{{ formatYen(posting.amount) }}</strong>
                  </p>
                </td>
              </tr>
            </template>
          </tbody>
        </table>
      </div>
      <div class="ds-group ds-tx-mobile">
        <div
          v-for="entry in entries"
          :key="entry.row.id"
          class="ds-tx-row-wrap"
        >
          <DesignRow
            class="ds-tx-list-row"
            :aria-expanded="expanded.includes(entry.row.id)"
            :aria-controls="'tx-mobile-' + entry.row.id"
            @click="toggle(entry.row.id)"
          >
            <time class="ds-tx-date" :datetime="entry.row.date">{{
              entry.row.date
            }}</time>
            <span class="ds-tx-payee">{{ entry.row.description }}</span>
            <strong class="ds-tx-amount">{{ amount(entry) }}</strong>
            <span class="ds-tx-account">{{ accounts(entry) }}</span>
            <UIcon
              name="i-lucide-chevron-right"
              class="ds-icon ds-tx-chevron"
              aria-hidden="true"
            />
          </DesignRow>
          <div
            v-show="expanded.includes(entry.row.id)"
            :id="'tx-mobile-' + entry.row.id"
            class="ds-postings"
          >
            <p class="ds-basis">仕訳（借方＋・貸方−）</p>
            <p v-for="(posting, i) in entry.row.postings" :key="i">
              <span>{{ posting.account }}</span>
              <strong>{{ formatYen(posting.amount) }}</strong>
            </p>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>
