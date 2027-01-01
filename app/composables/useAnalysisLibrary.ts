import { computed, ref, shallowRef } from "vue";
import { editSignature } from "../utils/edit-state";
import {
  comparison,
  copyDefinition,
  type Definition,
  preset,
} from "../utils/explore";
import type { Range } from "../utils/period";
import {
  type GridItem,
  type GridPlacement,
  placeWidget,
  widgetLayout,
} from "../utils/widget-grid";
import type { Widget } from "./useDashboard";

export const analysisCategories = [
  { id: "custom", label: "自作分析", icon: "i-lucide-folder" },
  { id: "income", label: "収支", icon: "i-lucide-chart-column" },
  { id: "expense", label: "支出", icon: "i-lucide-shopping-cart" },
  { id: "assets", label: "資産・負債", icon: "i-lucide-wallet" },
  { id: "cash", label: "資金の流れ", icon: "i-lucide-arrow-left-right" },
  { id: "transactions", label: "取引", icon: "i-lucide-list" },
] as const;
export type AnalysisCategory = (typeof analysisCategories)[number]["id"];
export type Analysis = {
  id: number;
  category: AnalysisCategory;
  builtin: boolean;
  definition: Definition;
  // Undefined follows the dashboard's period; a chosen month/year is fixed.
  period?: Range;
};
export type PinnedWidget = Widget & { period?: Range };
type Pin = GridItem;

function movement(method: "inflow" | "outflow") {
  const item = preset("cash", "month", "bar");
  const line = item.lines[0];
  if (line) line.scope.method = method;
  return item;
}
const catalog: { category: AnalysisCategory; definition: Definition }[] = [
  // IDs 1–5 retain the initial dashboard definitions and layout order.
  { category: "income", definition: preset("net", "none", "number") },
  { category: "assets", definition: preset("balance", "none", "number") },
  { category: "cash", definition: preset("cash", "none", "number") },
  { category: "expense", definition: preset("expense", "category", "bar") },
  { category: "income", definition: preset("net", "month", "line") },
  { category: "income", definition: comparison() },
  {
    category: "income",
    definition: { ...comparison("difference"), name: "差引収支（収入−支出）" },
  },
  { category: "income", definition: comparison("savings") },
  { category: "expense", definition: preset("expense", "merchant", "bar") },
  { category: "expense", definition: preset("expense") },
  { category: "expense", definition: preset("food", "account") },
  { category: "assets", definition: preset("assets", "account", "bar") },
  { category: "assets", definition: preset("liabilities", "account", "bar") },
  { category: "assets", definition: preset("assets", "month", "line") },
  { category: "assets", definition: preset("balance", "month", "line") },
  { category: "cash", definition: movement("inflow") },
  { category: "cash", definition: movement("outflow") },
  { category: "cash", definition: preset("cash") },
  { category: "transactions", definition: preset("all", "none", "number") },
  { category: "income", definition: preset("income", "category", "bar") },
  { category: "income", definition: preset("income", "merchant", "bar") },
];
function builtins(): Analysis[] {
  return catalog.map(({ category, definition }, i) => ({
    id: i + 1,
    category,
    definition: copyDefinition(definition),
    builtin: true,
  }));
}
function defaultPins(): Pin[] {
  return catalog.slice(0, 5).map(({ definition }, i) => ({
    id: i + 1,
    width: definition.width,
  }));
}
function fixedPeriod(period?: Range): Range | undefined {
  return period && !period.all ? { ...period } : undefined;
}
export function useAnalysisLibrary() {
  let serial = catalog.length;
  const analyses = ref(builtins());
  const pins = ref<Pin[]>(defaultPins());
  const snapshot = shallowRef<Pin[]>();
  const managing = computed(() => !!snapshot.value);
  const signature = (items: Pin[]) => editSignature(widgetLayout(items));
  const dirty = computed(() =>
    snapshot.value
      ? signature(pins.value) !== signature(snapshot.value)
      : false,
  );
  const pinnedIds = computed(() => pins.value.map((pin) => pin.id));
  const widgets = computed<PinnedWidget[]>(() =>
    pins.value.flatMap((pin) => {
      const analysis = analyses.value.find((item) => item.id === pin.id);
      return analysis
        ? [
            {
              ...copyDefinition(analysis.definition),
              ...pin,
              period: analysis.period,
            },
          ]
        : [];
    }),
  );
  function find(id: number) {
    return analyses.value.find((item) => item.id === id);
  }
  function create(definition: Definition, period?: Range) {
    const id = ++serial;
    analyses.value.push({
      id,
      category: "custom",
      definition: copyDefinition(definition),
      period: fixedPeriod(period),
      builtin: false,
    });
    return id;
  }
  function update(id: number, definition: Definition, period?: Range) {
    const item = find(id);
    if (!item || item.builtin) return false;
    item.definition = copyDefinition(definition);
    item.period = fixedPeriod(period);
    return true;
  }
  function applyLayout(layout: GridPlacement[]) {
    for (const pos of layout) {
      const pin = pins.value.find((item) => item.id === pos.id);
      if (pin) {
        pin.slot = pos.slot;
        pin.width = pos.width;
      }
    }
  }
  function unpin(id: number) {
    if (!pinnedIds.value.includes(id)) return;
    applyLayout(widgetLayout(pins.value));
    pins.value = pins.value.filter((pin) => pin.id !== id);
  }
  function pin(id: number) {
    const analysis = find(id);
    if (!analysis || pinnedIds.value.includes(id)) return;
    pins.value.push({ id, width: analysis.definition.width });
  }
  function togglePin(id: number) {
    if (pinnedIds.value.includes(id)) unpin(id);
    else pin(id);
  }
  function setPins(ids: readonly number[]) {
    for (const id of pinnedIds.value) {
      if (!ids.includes(id)) unpin(id);
    }
    for (const id of ids) pin(id);
  }
  function removeAnalysis(id: number) {
    const item = find(id);
    // Deletion is never part of a layout draft.
    if (!item || item.builtin || managing.value) return false;
    unpin(id);
    analyses.value = analyses.value.filter((analysis) => analysis.id !== id);
    return true;
  }
  function begin() {
    if (!snapshot.value) snapshot.value = pins.value.map((pin) => ({ ...pin }));
  }
  function finish(cancel = false) {
    if (cancel && snapshot.value) pins.value = snapshot.value;
    snapshot.value = undefined;
  }
  function move(index: number, delta: number) {
    const target = index + delta;
    if (target < 0 || target >= pins.value.length) return;
    const [item] = pins.value.splice(index, 1);
    if (item) pins.value.splice(target, 0, item);
    applyLayout(
      widgetLayout(pins.value.map((pin) => ({ ...pin, slot: undefined }))),
    );
  }
  function place(index: number, slot: number) {
    const item = pins.value[index];
    if (!item) return;
    applyLayout(placeWidget(pins.value, item.id, slot));
    pins.value.sort((a, b) => (a.slot ?? 0) - (b.slot ?? 0));
  }
  function resize(index: number, width: Definition["width"]) {
    const pin = pins.value[index];
    const position = widgetLayout(pins.value).find(
      (item) => item.id === pin?.id,
    );
    if (pin && position)
      applyLayout(placeWidget(pins.value, pin.id, position.slot, width));
  }
  function remove(index: number) {
    const pin = pins.value[index];
    if (pin) unpin(pin.id);
  }
  function resetCurrent() {
    pins.value = defaultPins();
  }
  function reset() {
    analyses.value = builtins();
    pins.value = defaultPins();
    snapshot.value = undefined;
    serial = catalog.length;
  }
  return {
    analyses,
    pinnedIds,
    widgets,
    managing,
    dirty,
    find,
    create,
    update,
    removeAnalysis,
    pin,
    unpin,
    togglePin,
    setPins,
    begin,
    finish,
    move,
    place,
    resize,
    remove,
    resetCurrent,
    reset,
  };
}
