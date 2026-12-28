<script setup lang="ts">
defineProps<{
  label: string;
  value: number;
  icon: string;
  tone?: "positive" | "negative" | "neutral";
}>();
</script>

<template>
  <UCard :ui="{ body: 'p-4 sm:p-5' }">
    <div class="flex items-center justify-between gap-2">
      <p class="text-sm font-medium text-muted">{{ label }}</p>
      <UIcon
        :name="icon"
        class="size-5"
        :class="
          tone === 'positive'
            ? 'chobo-favorable'
            : tone === 'negative'
              ? 'chobo-unfavorable'
              : 'text-muted'
        "
      />
    </div>
    <p
      class="mt-2 break-all text-lg font-semibold tracking-tight tabular-nums sm:text-3xl"
      :class="
        tone === 'positive'
          ? 'chobo-favorable'
          : tone === 'negative'
            ? 'chobo-unfavorable'
            : 'text-highlighted'
      "
    >
      <AnimatedYen :value="value" />
    </p>
  </UCard>
</template>
