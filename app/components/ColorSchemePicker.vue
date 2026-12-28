<script setup lang="ts">
const groups = [
  {
    label: "和モダンシリーズ",
    options: [
      { id: "ai", label: "藍" },
      { id: "sumi", label: "墨" },
      { id: "forest", label: "深緑" },
    ],
  },
  {
    label: "Developerシリーズ",
    options: [
      { id: "kanagawa", label: "Kanagawa" },
      { id: "tokyo-night", label: "Tokyo Night" },
    ],
  },
] as const;
const options = groups.flatMap((group) => [...group.options]);
type Scheme = (typeof options)[number];
const storageKey = "chobo-color-scheme";
const selected = ref<Scheme>(groups[0].options[0]);
const open = ref(false);

function applyScheme(scheme: Scheme) {
  selected.value = scheme;
  document.documentElement.dataset.choboScheme = scheme.id;
}

onMounted(() => {
  try {
    const saved = localStorage.getItem(storageKey);
    const scheme = options.find(({ id }) => id === saved);
    if (scheme) applyScheme(scheme);
  } catch {
    // The picker still works for the current page when storage is unavailable.
  }
});

function selectScheme(scheme: Scheme) {
  applyScheme(scheme);
  open.value = false;
  try {
    localStorage.setItem(storageKey, scheme.id);
  } catch {
    // Storage access can be blocked by browser settings.
  }
}
</script>

<template>
  <UPopover v-model:open="open" :content="{ align: 'end', sideOffset: 8 }">
    <UButton
      icon="i-lucide-palette"
      :aria-label="`カラースキームを変更（${selected.label}）`"
      color="neutral"
      variant="ghost"
      size="md"
      class="size-11 shrink-0 justify-center p-0"
    />
    <template #content>
      <div
        class="w-[min(15rem,calc(100vw-1rem))] max-h-[var(--reka-popover-content-available-height)] overflow-y-auto p-2 motion-reduce:animate-none"
      >
        <fieldset v-for="group in groups" :key="group.label" class="space-y-1">
          <legend class="px-2 py-1 text-xs font-medium text-muted">
            {{ group.label }}
          </legend>
          <button
            v-for="option in group.options"
            :key="option.id"
            type="button"
            class="chobo-segment flex min-h-11 w-full items-center gap-2 rounded-lg px-2 text-left text-sm"
            :aria-pressed="selected.id === option.id"
            @click="selectScheme(option)"
          >
            <span
              class="chobo-scheme-swatch"
              :data-chobo-swatch="option.id"
              aria-hidden="true"
            />
            <span class="flex-1">{{ option.label }}</span>
            <UIcon
              v-if="selected.id === option.id"
              name="i-lucide-check"
              class="size-4 shrink-0 text-primary"
              aria-hidden="true"
            />
          </button>
        </fieldset>
      </div>
    </template>
  </UPopover>
</template>
