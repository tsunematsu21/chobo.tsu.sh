<script setup lang="ts">
const props = defineProps<{
  label: string;
  options: { value: string; label: string }[];
}>();
const selected = defineModel<string[]>({ required: true });
const query = ref("");
const normalize = (text: string) => text.normalize("NFKC").toLowerCase();
const filtered = computed(() =>
  props.options.filter(
    (item) =>
      normalize(item.label).includes(normalize(query.value)) ||
      normalize(item.value).includes(normalize(query.value)),
  ),
);
</script>
<template>
  <details class="ds-select-field">
    <summary>
      <span>{{ label }}</span
      ><small>{{
        selected.length ? selected.length + "件選択" : "すべて"
      }}</small><UIcon
        name="i-lucide-chevron-down"
        class="ds-icon"
        aria-hidden="true"
      />
    </summary>
    <div class="ds-select-body">
      <input
        v-model="query"
        type="search"
        :aria-label="label + 'を検索'"
        :placeholder="label + 'を検索'"
        class="ds-input"
      >
      <div class="ds-selection-list">
        <label v-for="item in filtered" :key="item.value" class="ds-select-row"
          ><input v-model="selected" type="checkbox" :value="item.value"><span
            >{{
              item.label
            }}</span
          ></label
        >
        <p v-if="!filtered.length" class="ds-note">
          該当する候補がありません。
        </p>
      </div>
      <DesignButton v-if="selected.length" @click="selected = []"
        >選択を解除</DesignButton
      >
    </div>
  </details>
</template>
