import { computed, ref } from "vue";
import type { Display, Query } from "../utils/query";

export type Analysis = {
  query: Query;
  display: Display;
  followMonth: boolean;
};
export type Widget = Analysis & { id: number };
type Board = { id: string; name: string; widgets: Widget[] };

export function useDashboard() {
  let serial = 0;
  const activeBoard = ref("all");
  const editingId = ref<number>();
  function preset(
    metric: Display["metric"],
    group: Display["group"] = "month",
    chart: Display["chart"] = "number",
  ): Widget {
    return {
      id: ++serial,
      display: { metric, group, chart },
      followMonth: chart === "number" || group !== "month",
      query: {
        range: { start: "", end: "", all: true },
        sources: null,
        categories: null,
        flow: metric === "income" || metric === "expense" ? metric : "all",
        merchant: "",
        terms: [],
        unclassified: false,
      },
    };
  }
  function initialBoards(): Board[] {
    return [
      {
        id: "all",
        name: "全体",
        widgets: [
          preset("net"),
          preset("balance"),
          preset("cash"),
          preset("expense", "category", "bar"),
          preset("net", "month", "line"),
        ],
      },
      {
        id: "income",
        name: "収支",
        widgets: [
          preset("net"),
          preset("income", "month", "bar"),
          preset("expense", "month", "bar"),
          preset("expense", "category", "bar"),
          preset("expense", "merchant", "bar"),
        ],
      },
      {
        id: "assets",
        name: "資産・負債",
        widgets: [
          preset("balance"),
          preset("assets", "account", "bar"),
          preset("liabilities", "account", "bar"),
        ],
      },
      {
        id: "cash",
        name: "資金の流れ",
        widgets: [
          preset("cash"),
          preset("inflow", "account", "bar"),
          preset("outflow", "account", "bar"),
        ],
      },
    ];
  }
  const boards = ref(initialBoards());
  const current = computed(() =>
    boards.value.find((board) => board.id === activeBoard.value),
  );
  const widgets = computed(() => current.value?.widgets ?? []);
  function reset() {
    activeBoard.value = "all";
    editingId.value = undefined;
    boards.value = initialBoards();
  }
  function addBoard(name: string) {
    if (!name.trim()) return;
    const id = String(++serial);
    boards.value.push({ id, name: name.trim(), widgets: [] });
    activeBoard.value = id;
  }
  function renameBoard(name: string) {
    if (current.value && name.trim()) current.value.name = name.trim();
  }
  function deleteBoard() {
    const index = boards.value.findIndex(
      (board) => board.id === activeBoard.value,
    );
    if (index < 0) return;
    boards.value.splice(index, 1);
    activeBoard.value =
      (boards.value[index] ?? boards.value[index - 1])?.id ?? "";
    editingId.value = undefined;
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
  function save(config: Analysis) {
    if (!current.value) return;
    const index = widgets.value.findIndex(
      (item) => item.id === editingId.value,
    );
    if (editingId.value === undefined)
      widgets.value.unshift({ ...config, id: ++serial });
    else if (index >= 0)
      widgets.value[index] = { ...config, id: editingId.value };
    editingId.value = undefined;
  }
  return {
    boards,
    activeBoard,
    widgets,
    editingId,
    reset,
    addBoard,
    renameBoard,
    deleteBoard,
    remove,
    move,
    save,
  };
}
