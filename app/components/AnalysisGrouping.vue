<script setup lang="ts">
import {
  criteria,
  type Definition,
  groupOptions,
  groupReason,
  type Subgroup,
  subgroupReason,
  subgroups,
} from "../utils/explore";
import type { Transaction } from "../utils/ledger";
import { defaults, type Range } from "../utils/period";

const props = defineProps<{ rows: Transaction[] }>();
const config = defineModel<Definition>({ required: true });
const period = defineModel<Range>("period", { required: true });
const limits = computed(() => defaults(props.rows));
function blocked(group: Definition["group"], subgroup: Subgroup) {
  for (const { scope } of config.value.lines) {
    const q = criteria(scope, { group, subgroup });
    const reason = groupReason(q, group) || subgroupReason(q, subgroup);
    if (reason) return reason;
  }
  return "";
}
function option(value: string, label: string, reason: string) {
  return {
    value,
    label: reason ? `${label}（利用不可）` : label,
    disabled: !!reason,
  };
}
const primary = computed(() =>
  Object.entries(groupOptions).map(([v, l]) =>
    option(v, l, blocked(v as Definition["group"], "none")),
  ),
);
const secondary = computed(() =>
  Object.entries(subgroups).map(([v, l]) =>
    option(v, l, blocked(config.value.group, v as Subgroup)),
  ),
);
const subgroupDisabled = computed(
  () =>
    !secondary.value.some((item) => item.value !== "none" && !item.disabled),
);
</script>
<template>
  <div class="grouping-control">
    <div class="space-y-2">
      <div class="common-fields grid grid-cols-1 items-start gap-3">
        <div class="min-w-0 space-y-1 text-xs text-muted">
          <span>期間</span>
          <PeriodFilter v-model:range="period" :limits="limits" />
        </div>
        <div class="grouping-fields grid grid-cols-1 items-start gap-2">
          <UFormField
            label="グループ化"
            class="min-w-0 grid gap-1 text-xs text-muted"
          >
            <USelect
              v-model="config.group"
              :items="primary"
              aria-label="グループ化"
              class="w-full min-h-10"
            />
          </UFormField>
          <UFormField
            label="サブグループ化"
            class="min-w-0 grid gap-1 text-xs text-muted"
          >
            <USelect
              v-model="config.subgroup"
              :items="secondary"
              :disabled="subgroupDisabled"
              aria-label="サブグループ化"
              class="w-full min-h-10 disabled:opacity-50"
            />
            <p v-if="subgroupDisabled" class="text-xs text-muted">
              {{
                blocked(config.group, "account") || "月別を選ぶと利用できます。"
              }}
            </p>
            <p
              v-else-if="blocked(config.group, 'account')"
              class="text-xs text-muted"
            >
              {{ blocked(config.group, "account") }}
            </p>
          </UFormField>
        </div>
      </div>
    </div>
  </div>
</template>
<style scoped>
.grouping-control {
  container-type: inline-size;
}
@container (min-width: 40rem) {
  .common-fields {
    grid-template-columns: minmax(0, 1fr) minmax(0, 2fr);
  }
}
@container (min-width: 22rem) {
  .grouping-fields {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
