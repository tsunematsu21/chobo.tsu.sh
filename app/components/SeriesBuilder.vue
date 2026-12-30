<script setup lang="ts">
import {
  type Definition,
  isFlow,
  lineName,
  methods,
  sourceLine,
} from "../utils/explore";
import type { Transaction } from "../utils/ledger";
import { expression, operators, seriesLabels } from "../utils/series";

defineProps<{ rows: Transaction[]; options: string[] }>();
const config = defineModel<Definition>({ required: true });
const open = ref("");
const editorId = useId();
const labels = computed(() => seriesLabels(config.value));
const inputs = computed(() =>
  config.value.lines.map((line) => ({
    label: `${labels.value.get(line.id)} · ${lineName(line)}`,
    value: line.id,
  })),
);
const ops = Object.entries(operators).map(([value, label]) => ({
  value,
  label: value === "ratio" ? "÷（%）" : label,
}));
function nextId() {
  const used = new Set(
    [...config.value.lines, ...config.value.formulas].map((l) => l.id),
  );
  for (let i = 0; ; i++) {
    const id = i < 26 ? String.fromCharCode(65 + i) : `Q${i + 1}`;
    if (!used.has(id)) return id;
  }
}
function revealNew(id: string) {
  open.value = id;
  void nextTick(() => document.getElementById(`${editorId}-${id}`)?.focus());
}
function addLine() {
  const line = sourceLine(nextId(), "all");
  config.value.lines.push(line);
  revealNew(line.id);
}
function addFormula() {
  const [a, b] = config.value.lines;
  if (a && b) {
    const id = nextId();
    config.value.formulas.push({
      left: a.id,
      right: b.id,
      op: "difference",
      id,
      visible: true,
      name: "",
    });
    revealNew(id);
  }
}
function referenced(id: string) {
  return config.value.formulas.some((f) => f.left === id || f.right === id);
}
const methodItems = Object.entries(methods).map(([value, label]) => ({
  value,
  label,
}));
function toggle(id: string) {
  open.value = open.value === id ? "" : id;
}
</script>
<template>
  <div class="space-y-3">
    <h3 class="chobo-section-title">集計項目</h3>
    <div
      class="chobo-series-table min-w-0 overflow-hidden rounded-xl bg-default"
    >
      <table class="query-table w-full text-sm text-left">
        <thead class="bg-muted text-muted text-xs">
          <tr>
            <th scope="col" class="p-3 font-medium">ID</th>
            <th scope="col" class="p-3 font-medium">勘定科目・計算式</th>
            <th scope="col" class="p-3 font-medium">表示名</th>
            <th scope="col" class="p-3 font-medium">集計方法</th>
            <th scope="col" class="p-3 font-medium">符号</th>
            <th scope="col" class="p-3 font-medium">表示</th>
            <th scope="col" class="p-3 font-medium">
              <span class="sr-only">操作</span>
            </th>
          </tr>
        </thead>
        <tbody>
          <template v-for="(line, i) in config.lines" :key="line.id">
            <tr
              class="border-t border-muted"
              :class="{ 'bg-elevated/40': open === line.id }"
            >
              <td
                class="p-2 sm:p-3 font-semibold tabular-nums text-primary"
                data-label="ID"
              >
                {{ labels.get(line.id) }}
              </td>
              <td class="p-2 sm:p-3" data-label="勘定科目">
                <button
                  type="button"
                  :id="`${editorId}-${line.id}`"
                  class="flex w-full min-w-0 min-h-11 sm:min-h-9 items-center gap-1 rounded text-left font-medium hover:underline focus-visible:outline-2 focus-visible:outline-primary"
                  :aria-expanded="open === line.id"
                  :title="open === line.id ? '詳細を閉じる' : '詳細を開く'"
                  @click="toggle(line.id)"
                >
                  <span class="desktop-label min-w-0 break-words">{{
                    lineName({ ...line, name: "" })
                  }}</span>
                  <span class="mobile-label min-w-0 break-words">{{
                    lineName(line)
                  }}</span>
                  <UIcon
                    :name="
                      open === line.id
                        ? 'i-lucide-chevron-down'
                        : 'i-lucide-chevron-right'
                    "
                    class="size-4 shrink-0 text-muted"
                    aria-hidden="true"
                  />
                </button>
                <p class="mobile-label text-xs text-muted">
                  {{ methods[line.scope.method] }}{{
                    line.scope.reverse &&
                    (line.scope.method === "sum" ||
                      line.scope.method === "running")
                      ? " · 符号反転"
                      : ""
                  }}
                </p>
              </td>
              <td class="p-2 desktop-cell" data-label="表示名">
                <UInput
                  v-model="line.name"
                  :aria-label="`${labels.get(line.id)}の表示名`"
                  :placeholder="lineName({ ...line, name: '' })"
                  :ui="{ base: 'min-h-10' }"
                  class="w-full min-w-0"
                />
              </td>
              <td class="p-2 desktop-cell" data-label="集計方法">
                <USelect
                  v-model="line.scope.method"
                  :items="methodItems"
                  :aria-label="`${labels.get(line.id)}の集計方法`"
                  class="w-full min-w-0 min-h-10"
                />
              </td>
              <td class="p-2 desktop-cell" data-label="符号">
                <UCheckbox
                  v-if="
                    line.scope.method === 'sum' ||
                    line.scope.method === 'running'
                  "
                  v-model="line.scope.reverse"
                  label="反転"
                  :aria-label="`${labels.get(line.id)}の符号を反転`"
                />
                <span v-else class="text-muted">—</span>
              </td>
              <td class="p-2" data-label="表示">
                <SeriesVisibilityButton
                  v-model="line.visible"
                  :label="labels.get(line.id) ?? line.id"
                />
              </td>
              <td class="p-2 actions">
                <div class="flex items-center gap-1 justify-end">
                  <UButton
                    v-if="config.lines.length > 1"
                    :disabled="referenced(line.id)"
                    :title="
                      referenced(line.id)
                        ? 'この勘定科目を使う計算式を先に変更してください'
                        : '削除'
                    "
                    :aria-label="`${labels.get(line.id)}を削除`"
                    variant="ghost"
                    color="neutral"
                    icon="i-lucide-trash-2"
                    class="min-h-11 min-w-11 justify-center sm:min-h-9 sm:min-w-9"
                    @click="config.lines.splice(i, 1)"
                  />
                </div>
              </td>
            </tr>
            <tr
              v-if="open === line.id"
              class="detail-row border-t border-muted bg-muted/50"
            >
              <td colspan="7" class="px-4 py-4">
                <div class="max-w-3xl">
                  <h4 class="mb-3 font-medium text-muted text-xs">
                    {{ labels.get(line.id) }}の絞り込み条件
                  </h4>
                  <div class="mobile-fields space-y-3 mb-4">
                    <UFormField label="表示名（任意）">
                      <UInput
                        v-model="line.name"
                        :placeholder="lineName({ ...line, name: '' })"
                        :aria-label="`${labels.get(line.id)}の表示名`"
                        :ui="{ base: 'min-h-10' }"
                        class="w-full min-w-0"
                      />
                    </UFormField>
                    <UFormField label="集計方法">
                      <USelect
                        v-model="line.scope.method"
                        :items="methodItems"
                        class="w-full min-h-10"
                        :aria-label="`${labels.get(line.id)}の集計方法`"
                      />
                    </UFormField>
                    <UCheckbox
                      v-if="
                        line.scope.method === 'sum' ||
                        line.scope.method === 'running'
                      "
                      v-model="line.scope.reverse"
                      label="符号を反転"
                    />
                  </div>
                  <QueryControls
                    v-model="line.scope"
                    :line-id="line.id"
                    :rows="rows"
                    :options="options"
                    filter-only
                  />
                  <p
                    v-if="isFlow(line.scope.method)"
                    class="mt-3 text-xs text-muted"
                  >
                    対象口座間の振替と期首残高は除外します。
                  </p>
                  <p
                    v-else-if="line.scope.method === 'running'"
                    class="mt-3 text-xs text-muted"
                  >
                    期間開始前も含め、終了月末（または各月末）まで累積します。
                  </p>
                  <p
                    v-else-if="line.scope.method === 'count'"
                    class="mt-3 text-xs text-muted"
                  >
                    仕訳が複数あっても1取引につき1件です。
                  </p>
                </div>
              </td>
            </tr>
          </template>
          <template v-for="(f, i) in config.formulas" :key="f.id">
            <tr
              class="border-t border-muted"
              :class="{ 'bg-elevated/40': open === f.id }"
            >
              <td class="p-2 sm:p-3 font-semibold text-primary" data-label="ID">
                {{ labels.get(f.id) }}
              </td>
              <td class="p-2 sm:p-3" data-label="計算式">
                <button
                  type="button"
                  :id="`${editorId}-${f.id}`"
                  class="flex w-full min-w-0 min-h-11 sm:min-h-9 items-center gap-1 rounded text-left font-medium hover:underline focus-visible:outline-2 focus-visible:outline-primary"
                  :aria-expanded="open === f.id"
                  :title="open === f.id ? '詳細を閉じる' : '詳細を開く'"
                  @click="toggle(f.id)"
                >
                  <span class="desktop-label min-w-0 break-words">{{
                    expression(f, labels)
                  }}</span>
                  <span class="mobile-label min-w-0 break-words">{{
                    f.name || "計算式"
                  }}</span>
                  <UIcon
                    :name="
                      open === f.id
                        ? 'i-lucide-chevron-down'
                        : 'i-lucide-chevron-right'
                    "
                    class="size-4 shrink-0 text-muted"
                    aria-hidden="true"
                  />
                </button>
                <p class="mobile-label text-xs text-muted">
                  {{ expression(f, labels) }}
                </p>
              </td>
              <td class="p-2 desktop-cell" data-label="表示名">
                <UInput
                  v-model="f.name"
                  placeholder="計算式"
                  :aria-label="`${labels.get(f.id)}の表示名`"
                  :ui="{ base: 'min-h-10' }"
                  class="w-full min-w-0"
                />
              </td>
              <td class="p-2 text-muted desktop-cell" data-label="集計方法">
                計算式
              </td>
              <td class="p-2 text-muted desktop-cell" data-label="符号">—</td>
              <td class="p-2" data-label="表示">
                <SeriesVisibilityButton
                  v-model="f.visible"
                  :label="labels.get(f.id) ?? f.id"
                />
              </td>
              <td class="p-2 actions">
                <div class="flex items-center gap-1 justify-end">
                  <UButton
                    variant="ghost"
                    color="neutral"
                    icon="i-lucide-trash-2"
                    class="min-h-11 min-w-11 justify-center sm:min-h-9 sm:min-w-9"
                    :aria-label="`${labels.get(f.id)}を削除`"
                    title="削除"
                    @click="config.formulas.splice(i, 1)"
                  />
                </div>
              </td>
            </tr>
            <tr
              v-if="open === f.id"
              class="detail-row border-t border-muted bg-muted/50"
            >
              <td colspan="7" class="px-4 py-4">
                <h4 class="mb-2 font-medium text-muted text-xs">
                  {{ labels.get(f.id) }}の計算式
                </h4>
                <div class="mobile-fields mb-3">
                  <UFormField label="表示名（任意）">
                    <UInput
                      v-model="f.name"
                      placeholder="計算式"
                      :aria-label="`${labels.get(f.id)}の表示名`"
                      :ui="{ base: 'min-h-10' }"
                      class="w-full min-w-0"
                    />
                  </UFormField>
                </div>
                <div
                  class="formula-fields grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] gap-2 max-w-2xl"
                >
                  <USelect
                    v-model="f.left"
                    :items="inputs"
                    :aria-label="`${labels.get(f.id)}の左辺`"
                    class="min-w-0"
                  />
                  <USelect
                    v-model="f.op"
                    :items="ops"
                    :aria-label="`${labels.get(f.id)}の演算子`"
                    class="min-w-0"
                  />
                  <USelect
                    v-model="f.right"
                    :items="inputs"
                    :aria-label="`${labels.get(f.id)}の右辺`"
                    class="min-w-0"
                  />
                </div>
              </td>
            </tr>
          </template>
        </tbody>
      </table>
    </div>
    <div class="flex flex-wrap gap-2">
      <UButton
        variant="soft"
        icon="i-lucide-plus"
        color="primary"
        class="min-h-11"
        @click="addLine"
        >勘定科目を追加</UButton
      >
      <UButton
        variant="outline"
        icon="i-lucide-plus"
        color="neutral"
        class="min-h-11"
        :disabled="config.lines.length < 2"
        title="計算式には勘定科目が2つ以上必要です。"
        @click="addFormula"
        >計算式を追加</UButton
      >
    </div>
  </div>
</template>
<style scoped>
.mobile-label,
.mobile-fields {
  display: none;
}
.chobo-series-table {
  container-type: inline-size;
}
@container (max-width: 820px) {
  .query-table,
  .query-table tbody {
    display: block;
  }
  .query-table thead {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
  .query-table .detail-row,
  .query-table .detail-row td {
    display: block;
  }
  .query-table tr:not(.detail-row) {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto auto;
    align-items: center;
    padding: 0.25rem;
  }
  .query-table tr:not(.detail-row) td {
    min-width: 0;
  }
  .query-table tr:not(.detail-row) td.desktop-cell {
    display: none;
  }
  .desktop-label {
    display: none;
  }
  span.mobile-label {
    display: inline;
  }
  p.mobile-label,
  .mobile-fields {
    display: block;
  }
  .formula-fields {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
