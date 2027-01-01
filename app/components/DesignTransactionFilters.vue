<script setup lang="ts">
import { accountLabel } from "../utils/account-label";
import { paths, type Scope, sourceLine } from "../utils/explore";
import type { Transaction } from "../utils/ledger";
import { defaults, type Range, rangeLabel } from "../utils/period";
import { copyScope } from "../utils/transaction-query";

const props = defineProps<{
  rows: Transaction[];
  initialScope: Scope;
  period: Range;
}>();
const emit = defineEmits<{
  apply: [scope: Scope, period: Range];
  cancel: [];
}>();
const draft = ref(copyScope(props.initialScope));
const period = ref({ ...props.period });
const limits = computed(() => defaults(props.rows));
const accounts = computed({
  get: () => (Array.isArray(draft.value.accounts) ? draft.value.accounts : []),
  set: (value: string[]) => {
    draft.value.accounts = value.length ? value : "all";
  },
});
const accountOptions = computed(() =>
  paths(props.rows).map((value) => ({ value, label: accountLabel(value) })),
);
const merchants = computed(() =>
  Array.from(
    new Map(props.rows.map((row) => [row.merchant, row.description])),
    ([value, label]) => ({ value, label }),
  ).sort((a, b) => a.label.localeCompare(b.label)),
);
const sources = computed(() =>
  [...new Set(props.rows.flatMap((row) => row.sources))].map((value) => ({
    value,
    label: accountLabel(value),
  })),
);
const invalid = computed(
  () =>
    [draft.value.min, draft.value.max].some(
      (value) =>
        value !== undefined && (!Number.isSafeInteger(value) || value < 0),
    ) ||
    (draft.value.min !== undefined &&
      draft.value.max !== undefined &&
      draft.value.min > draft.value.max),
);
const min = computed({
  get: () => draft.value.min ?? "",
  set: (value: string | number) => {
    draft.value.min = value === "" ? undefined : Number(value);
  },
});
const max = computed({
  get: () => draft.value.max ?? "",
  set: (value: string | number) => {
    draft.value.max = value === "" ? undefined : Number(value);
  },
});
type Field =
  "accounts" | "merchants" | "sources" | "period" | "amount" | "terms";
const fields = [
  { key: "accounts", label: "勘定科目", icon: "i-lucide-list" },
  { key: "merchants", label: "取引先", icon: "i-lucide-user" },
  { key: "sources", label: "入出金先", icon: "i-lucide-wallet" },
  { key: "period", label: "期間", icon: "i-lucide-calendar" },
  { key: "amount", label: "金額", icon: "i-lucide-coins" },
  { key: "terms", label: "摘要", icon: "i-lucide-search" },
] as const;
const page = ref<Field>();
const selected = computed<string[]>({
  get: () =>
    page.value === "accounts"
      ? accounts.value
      : page.value === "merchants"
        ? draft.value.merchants
        : draft.value.sources,
  set: (value) => {
    if (page.value === "accounts") accounts.value = value;
    else if (page.value === "merchants") draft.value.merchants = value;
    else if (page.value === "sources") draft.value.sources = value;
  },
});
const options = computed(() =>
  page.value === "accounts"
    ? accountOptions.value
    : page.value === "merchants"
      ? merchants.value
      : sources.value,
);
const query = ref("");
const normalize = (value: string) =>
  value.normalize("NFKC").trim().toLowerCase();
const choices = computed(() =>
  options.value.filter((item) =>
    normalize(item.label + " " + item.value).includes(normalize(query.value)),
  ),
);
const choiceGroups = computed(() => {
  const groups = new Map<string, typeof choices.value>();
  for (const item of choices.value) {
    const key =
      page.value === "accounts"
        ? accountLabel(item.value.split(":")[0] ?? "")
        : "";
    const entries = groups.get(key) ?? [];
    entries.push(item);
    groups.set(key, entries);
  }
  return [...groups];
});
const label = computed(
  () => fields.find((field) => field.key === page.value)?.label ?? "絞り込み",
);
const memo = ref(draft.value.terms.join(" "));
watch(memo, (value) => {
  draft.value.terms = value.trim().split(/\s+/).filter(Boolean);
});
function summary(key: Field) {
  if (key === "period") return rangeLabel(period.value);
  if (key === "amount") {
    const min = draft.value.min;
    const max = draft.value.max;
    if (min !== undefined && max !== undefined)
      return (
        min.toLocaleString("ja-JP") +
        "円〜" +
        max.toLocaleString("ja-JP") +
        "円"
      );
    if (min !== undefined) return min.toLocaleString("ja-JP") + "円以上";
    if (max !== undefined) return max.toLocaleString("ja-JP") + "円以下";
    return "指定なし";
  }
  if (key === "terms") return memo.value || "指定なし";
  const selected =
    key === "accounts"
      ? accounts.value
      : key === "merchants"
        ? draft.value.merchants
        : draft.value.sources;
  const first = selected[0];
  if (!first) return "すべて";
  const name =
    key === "merchants"
      ? (merchants.value.find((item) => item.value === first)?.label ?? first)
      : accountLabel(first);
  return (
    name + (selected.length > 1 ? " ほか" + (selected.length - 1) + "件" : "")
  );
}
const body = ref<HTMLElement>();
const rootScroll = ref(0);
function openField(key: Field) {
  rootScroll.value = body.value?.scrollTop ?? 0;
  page.value = key;
  query.value = "";
  nextTick(() => {
    if (body.value) body.value.scrollTop = 0;
  });
}
function back() {
  if (page.value === "amount" && invalid.value) return;
  page.value = undefined;
  nextTick(() => {
    if (body.value) body.value.scrollTop = rootScroll.value;
  });
}
function toggle(value: string) {
  selected.value = selected.value.includes(value)
    ? selected.value.filter((item) => item !== value)
    : [...selected.value, value];
}
function reset() {
  draft.value = sourceLine("A", "all").scope;
  memo.value = "";
  period.value = { ...limits.value.all };
}
</script>
<template>
  <div class="ds-filter-content">
    <DesignPanelHeader
      class="ds-filter-header"
      :title="label"
      :back="!!page"
      :apply="!page"
      :disabled="invalid"
      @close="page ? back() : emit('cancel')"
      @apply="emit('apply', draft, period)"
    />
    <div ref="body" class="ds-filter-body">
      <template v-if="!page">
        <section
          v-for="(group, i) in [fields.slice(0, 3), fields.slice(3)]"
          :key="i"
          class="ds-filter-section"
        >
          <h3 class="ds-panel-title">{{ i === 0 ? "対象" : "条件" }}</h3>
          <div class="ds-group">
            <DesignRow
              v-for="field in group"
              :key="field.key"
              class="ds-filter-row"
              @click="openField(field.key)"
            >
              <UIcon :name="field.icon" class="ds-icon" aria-hidden="true" />
              <span class="ds-rank-label">{{ field.label }}</span>
              <span class="ds-filter-value">{{ summary(field.key) }}</span>
              <UIcon
                name="i-lucide-chevron-right"
                class="ds-icon ds-filter-chevron"
                aria-hidden="true"
              />
            </DesignRow>
            <DesignSwitch
              v-if="i === 1"
              v-model="draft.unclassified"
              label="未分類のみ"
              icon="i-lucide-list-filter"
              class="ds-filter-switch"
            />
          </div>
        </section>
        <div class="ds-filter-reset">
          <DesignButton icon="i-lucide-undo" @click="reset"
            >リセット</DesignButton
          >
        </div>
      </template>
      <template
        v-else-if="
          page === 'accounts' || page === 'merchants' || page === 'sources'
        "
      >
        <DesignSearchField v-model="query" :label="label + 'を検索'" />
        <div class="ds-filter-selection">
          <span aria-live="polite">{{
            selected.length ? selected.length + "件を選択" : "すべて"
          }}</span><DesignButton @click="selected = []"
            >選択を解除</DesignButton
          >
        </div>
        <section
          v-for="[ group, entries ] in choiceGroups"
          :key="group"
          class="ds-filter-section"
        >
          <h3 v-if="group" class="ds-panel-title">{{ group }}</h3>
          <div class="ds-group">
            <DesignRow
              v-for="item in entries"
              :key="item.value"
              class="ds-filter-choice"
              :aria-pressed="selected.includes(item.value)"
              @click="toggle(item.value)"
            >
              <span class="ds-rank-label">{{ item.label }}</span>
              <span class="ds-filter-check"
                ><UIcon
                  v-if="selected.includes(item.value)"
                  name="i-lucide-check"
                  class="ds-icon"
                  aria-hidden="true"
                /></span
              >
            </DesignRow>
          </div>
        </section>
        <p v-if="!choices.length" class="ds-note">一致する項目がありません。</p>
      </template>
      <PeriodPicker
        v-else-if="page === 'period'"
        :range="period"
        :limits="limits"
        embedded
        @change="period = $event"
      />
      <template v-else-if="page === 'amount'">
        <div class="ds-group ds-filter-fields">
          <label
            >下限（円）<input
              v-model="min"
              class="ds-input"
              type="number"
              min="0"
              step="1"
              inputmode="numeric"
              placeholder="指定なし"
            ></label
          >
          <label
            >上限（円）<input
              v-model="max"
              class="ds-input"
              type="number"
              min="0"
              step="1"
              inputmode="numeric"
              placeholder="指定なし"
            ></label
          >
          <p v-if="invalid" role="alert" class="ds-note">
            0以上の整数で、下限を上限以下にしてください。
          </p>
        </div>
        <DesignButton
          @click="
            min = '';
            max = '';
          "
          >指定を解除</DesignButton
        >
      </template>
      <template v-else>
        <div class="ds-group ds-filter-fields">
          <label
            >摘要に含む言葉<input
              v-model="memo"
              class="ds-input"
              type="text"
              placeholder="キーワード"
            ></label
          >
        </div>
        <DesignButton @click="memo = ''">指定を解除</DesignButton>
      </template>
    </div>
  </div>
</template>
