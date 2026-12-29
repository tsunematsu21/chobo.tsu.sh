import { computed, ref } from "vue";
import type { Display, Query } from "../utils/query";

export const boards = {
  all: "全体",
  income: "収支",
  assets: "資産・負債",
  cash: "資金の流れ",
};
export type Board = keyof typeof boards;
export const templates = {
  overview: "収支",
  balance: "月末純資産",
  cash: "現預金の入出金差",
  assets: "資産の内訳",
  liabilities: "負債の内訳",
  inflows: "入金の内訳",
  outflows: "出金の内訳",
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
  const activeBoard = ref<Board>("all");
  const editingId = ref<number>();
  function initialBoards(): Record<Board, Widget[]> {
    const preset = (kind: Template): Widget => ({ id: ++serial, kind });
    function analysis(
      metric: Display["metric"],
      group: Display["group"],
      chart: Display["chart"],
    ): Widget {
      return {
        id: ++serial,
        kind: "query",
        followMonth: group !== "month",
        display: { metric, group, chart },
        query: {
          range: { start: "", end: "", all: true },
          sources: null,
          categories: null,
          flow: metric === "expense" || metric === "income" ? metric : "all",
          merchant: "",
          terms: [],
          unclassified: false,
        },
      };
    }
    return {
      all: [
        preset("overview"),
        preset("balance"),
        preset("cash"),
        analysis("expense", "category", "bar"),
        analysis("net", "month", "line"),
      ],
      income: [
        preset("overview"),
        analysis("income", "month", "bar"),
        analysis("expense", "month", "bar"),
        analysis("expense", "category", "bar"),
        analysis("expense", "merchant", "bar"),
      ],
      assets: [preset("balance"), preset("assets"), preset("liabilities")],
      cash: [preset("cash"), preset("inflows"), preset("outflows")],
    };
  }
  const layouts = ref(initialBoards());
  const widgets = computed(() => layouts.value[activeBoard.value]);
  function reset() {
    activeBoard.value = "all";
    editingId.value = undefined;
    layouts.value = initialBoards();
  }
  function changeTemplate(index: number, kind: Template) {
    const widget = widgets.value[index];
    if (widget && widget.kind !== "query") widget.kind = kind;
  }
  function remove(index: number) {
    widgets.value.splice(index, 1);
  }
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
  return {
    activeBoard,
    widgets,
    editingId,
    reset,
    save,
    move,
    remove,
    changeTemplate,
  };
}
