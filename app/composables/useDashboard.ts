import { computed, ref, shallowRef } from "vue";
import {
  comparison,
  copyDefinition,
  type Definition,
  preset as definition,
} from "../utils/explore";
export type Widget = Definition & { id: number };
type Board = { id: string; name: string; widgets: Widget[] };

export function useDashboard() {
  let serial = 0;
  const activeBoard = ref("all");
  const editingId = ref<number>();
  function preset(
    target: Parameters<typeof definition>[0],
    group: Definition["group"] = "none",
    chart: Definition["chart"] = "number",
  ): Widget {
    return { ...definition(target, group, chart), id: ++serial };
  }
  function movement(method: "inflow" | "outflow") {
    const item = preset("cash", "month", "bar");
    const first = item.lines[0];
    if (first) first.scope.method = method;
    return item;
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
          { ...comparison(), id: ++serial },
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
        widgets: [preset("cash"), movement("inflow"), movement("outflow")],
      },
    ];
  }
  const boards = ref(initialBoards());
  const snapshot = shallowRef<{ boards: Board[]; active: string }>();
  const managing = computed(() => !!snapshot.value);
  function begin() {
    if (snapshot.value) return;
    snapshot.value = {
      active: activeBoard.value,
      boards: boards.value.map((board) => ({
        ...board,
        widgets: board.widgets.map((widget) => ({
          ...copyDefinition(widget),
          id: widget.id,
        })),
      })),
    };
  }
  function finish(cancel = false) {
    if (cancel && snapshot.value) {
      boards.value = snapshot.value.boards;
      activeBoard.value = snapshot.value.active;
    }
    snapshot.value = undefined;
  }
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
  function renameBoard(name: string, id = activeBoard.value) {
    const board = boards.value.find((b) => b.id === id);
    if (board && name.trim()) board.name = name.trim();
  }
  function deleteBoard(id = activeBoard.value) {
    const index = boards.value.findIndex((board) => board.id === id);
    if (index < 0) return;
    boards.value.splice(index, 1);
    if (id !== activeBoard.value) return;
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
  function resize(index: number, width: Definition["width"]) {
    const widget = widgets.value[index];
    if (widget) widget.width = width;
  }
  function duplicate(index: number) {
    const source = widgets.value[index];
    if (source)
      widgets.value.splice(index + 1, 0, {
        ...copyDefinition(source),
        id: ++serial,
      });
  }
  function save(config: Definition) {
    if (!current.value) return;
    const index = widgets.value.findIndex(
      (item) => item.id === editingId.value,
    );
    if (editingId.value === undefined)
      widgets.value.unshift({ ...copyDefinition(config), id: ++serial });
    else if (index >= 0)
      widgets.value[index] = { ...copyDefinition(config), id: editingId.value };
    editingId.value = undefined;
  }
  return {
    boards,
    managing,
    begin,
    finish,
    activeBoard,
    widgets,
    editingId,
    reset,
    addBoard,
    renameBoard,
    deleteBoard,
    remove,
    move,
    duplicate,
    resize,
    save,
  };
}
