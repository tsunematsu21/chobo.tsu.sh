<script setup lang="ts">
import type { Scope } from "../utils/explore";
import type { Transaction } from "../utils/ledger";
import type { defaults, Range } from "../utils/period";
import type { FilterField } from "../utils/transaction-filters";

const props = defineProps<{
  field: FilterField;
  rows: Transaction[];
  options: string[];
  limits: ReturnType<typeof defaults>;
  autoFocus?: boolean;
}>();
const query = defineModel<Scope>({ required: true });
const period = defineModel<Range>("period", { required: true });
const emit = defineEmits<{ close: [] }>();
const editorId = useId();
const editor = ref<HTMLElement>();
function applyPeriod(next: Range) {
  period.value = next;
  emit("close");
}
onMounted(() => {
  if (props.autoFocus)
    void nextTick(() =>
      editor.value
        ?.querySelector<HTMLElement>(
          "button:not([disabled]), input:not([disabled])",
        )
        ?.focus({ preventScroll: true }),
    );
});
</script>

<template>
  <div ref="editor" class="min-w-0" data-active-filter-editor>
    <PeriodPicker
      v-if="field === 'period'"
      :range="period"
      :limits="limits"
      @apply="applyPeriod"
      @cancel="emit('close')"
    />
    <template v-else>
      <QueryFilterField
        v-model="query"
        :field="field"
        :line-id="editorId"
        :rows="rows"
        :options="options"
      />
      <div class="mt-3 flex justify-end border-t border-default pt-3">
        <UButton class="min-h-10" variant="soft" @click="emit('close')"
          >完了</UButton
        >
      </div>
    </template>
  </div>
</template>
