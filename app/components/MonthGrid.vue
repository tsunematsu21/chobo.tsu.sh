<script setup lang="ts">
const props = defineProps<{
  months: string[];
  label: string;
  value: string;
}>();
const emit = defineEmits<{ select: [month: string] }>();
const years = computed(() =>
  [...new Set(props.months.map((month) => month.slice(0, 4)))].sort(),
);
const year = ref(props.value.slice(0, 4) || years.value.at(-1) || "");
const available = computed(() => new Set(props.months));
const index = computed(() => years.value.indexOf(year.value));
const cells = computed(() =>
  Array.from({ length: 12 }, (_, i) => ({
    label: `${i + 1}月`,
    key: `${year.value}-${String(i + 1).padStart(2, "0")}`,
  })),
);
watch(
  () => props.value,
  (next) => {
    if (next) year.value = next.slice(0, 4);
  },
);
function move(offset: number) {
  const next = years.value[index.value + offset];
  if (next) year.value = next;
}
</script>

<template>
  <fieldset class="space-y-3" :aria-label="label">
    <div class="flex items-center justify-between gap-2">
      <UButton
        type="button"
        icon="i-lucide-chevron-left"
        aria-label="前年"
        variant="ghost"
        color="neutral"
        class="min-h-10 min-w-10 justify-center"
        :disabled="index <= 0"
        @click="move(-1)"
      />
      <p class="font-semibold tabular-nums" aria-live="polite">{{ year }}年</p>
      <UButton
        type="button"
        icon="i-lucide-chevron-right"
        aria-label="翌年"
        variant="ghost"
        color="neutral"
        class="min-h-10 min-w-10 justify-center"
        :disabled="index >= years.length - 1"
        @click="move(1)"
      />
    </div>
    <div class="grid grid-cols-4 gap-1.5">
      <button
        v-for="cell in cells"
        :key="cell.key"
        type="button"
        class="chobo-month hig-month min-h-11 rounded-full px-1 text-sm tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40"
        :class="
          value === cell.key
            ? 'bg-primary text-inverted font-semibold'
            : 'hover:bg-elevated'
        "
        :aria-pressed="value === cell.key"
        :aria-label="`${year}年${cell.label}`"
        :disabled="!available.has(cell.key)"
        @click="emit('select', cell.key)"
      >
        {{ cell.label }}
      </button>
    </div>
  </fieldset>
</template>
