import { ref } from "vue";
import type { Display, Query } from "../utils/query";

export const templates = {
  overview: "収支",
  balance: "月末純資産",
  cash: "現預金の入出金差",
};
export type Template = keyof typeof templates;
export type Analysis = {
  kind: "query";
  query: Query;
  display: Display;
  followMonth: boolean;
};
export type Widget = ({ kind: Template } | Analysis) & { id: number };

export function useDashboard() {
  let serial = 0;
  const widgets = ref<Widget[]>([]);
  const editingId = ref<number>();
  function reset() {
    const base: Query = {
      range: { start: "", end: "", all: true },
      sources: null,
      categories: null,
      flow: "all",
      merchant: "",
      terms: [],
      unclassified: false,
    };
    editingId.value = undefined;
    widgets.value = [
      { id: ++serial, kind: "overview" },
      { id: ++serial, kind: "balance" },
      { id: ++serial, kind: "cash" },
      {
        id: ++serial,
        kind: "query",
        followMonth: true,
        query: { ...base, flow: "expense" },
        display: { metric: "expense", group: "category", chart: "bar" },
      },
      {
        id: ++serial,
        kind: "query",
        followMonth: false,
        query: base,
        display: { metric: "net", group: "month", chart: "line" },
      },
    ];
  }
  reset();
  function move(index: number, delta: number) {
    const target = index + delta;
    if (target < 0 || target >= widgets.value.length) return;
    const [item] = widgets.value.splice(index, 1);
    if (item) widgets.value.splice(target, 0, item);
  }
  function save(config: Analysis | { kind: Template }) {
    const index = widgets.value.findIndex(
      (item) => item.id === editingId.value,
    );
    const widget = { ...config, id: editingId.value ?? ++serial };
    if (index < 0) widgets.value.unshift(widget);
    else widgets.value[index] = widget;
    editingId.value = undefined;
  }
  return { widgets, editingId, reset, save, move };
}
