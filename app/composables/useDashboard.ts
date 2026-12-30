import { computed, ref, shallowRef } from "vue";
import { editSignature } from "../utils/edit-state";
import {
  comparison,
  copyDefinition,
  type Definition,
  preset as definition,
} from "../utils/explore";
import {
  type GridPlacement,
  placeWidget,
  widgetLayout,
} from "../utils/widget-grid";
export type Widget = Definition & { id: number; slot?: number };
type Board = { id: string; name: string; widgets: Widget[] };

// An implicit grid position and the same explicit position render identically.
function dashboardSignature(boards: Board[]): string {
  return editSignature(
    boards.map((board) => {
      const slots = new Map(
        widgetLayout(board.widgets).map((item) => [item.id, item.slot]),
      );
      return {
        ...board,
        widgets: board.widgets.map((widget) => ({
          ...widget,
          slot: slots.get(widget.id),
        })),
      };
    }),
  );
}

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
  const dirty = computed(() =>
    snapshot.value
      ? dashboardSignature(boards.value) !==
        dashboardSignature(snapshot.value.boards)
      : false,
  );
  function begin() {
    if (snapshot.value) return;
    snapshot.value = {
      active: activeBoard.value,
      boards: boards.value.map((board) => ({
        ...board,
        widgets: board.widgets.map((widget) => ({
          ...copyDefinition(widget),
          id: widget.id,
          slot: widget.slot,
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
  // The prototype exposes only the existing primary dashboard. Resetting it
  // leaves the other, hidden boards and their widget definitions untouched.
  function resetCurrent() {
    const primary = boards.value.find(
      (board) => board.id === activeBoard.value,
    );
    const defaults = initialBoards().find((board) => board.id === "all");
    if (primary && defaults) primary.widgets = defaults.widgets;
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
    applyLayout(widgetLayout(widgets.value));
    widgets.value.splice(index, 1);
  }
  function applyLayout(layout: GridPlacement[]) {
    for (const position of layout) {
      const item = widgets.value.find((widget) => widget.id === position.id);
      if (item) {
        item.slot = position.slot;
        item.width = position.width;
      }
    }
  }
  function place(index: number, slot: number) {
    const item = widgets.value[index];
    if (item) {
      applyLayout(placeWidget(widgets.value, item.id, slot));
      widgets.value.sort((a, b) => (a.slot ?? 0) - (b.slot ?? 0));
    }
  }
  function move(index: number, delta: number) {
    const target = index + delta;
    if (target < 0 || target >= widgets.value.length) return;
    const [item] = widgets.value.splice(index, 1);
    if (item) widgets.value.splice(target, 0, item);
    applyLayout(
      widgetLayout(
        widgets.value.map((widget) => ({ ...widget, slot: undefined })),
      ),
    );
  }
  function resize(index: number, width: Definition["width"]) {
    const widget = widgets.value[index];
    const position = widgetLayout(widgets.value).find(
      (item) => item.id === widget?.id,
    );
    if (widget && position)
      applyLayout(placeWidget(widgets.value, widget.id, position.slot, width));
  }
  function duplicate(index: number) {
    const source = widgets.value[index];
    if (!source) return;
    const custom = widgets.value.some((item) => item.slot !== undefined);
    const id = ++serial;
    widgets.value.splice(index + 1, 0, { ...copyDefinition(source), id });
    if (custom) {
      const slot = (source.slot ?? 0) + source.width;
      applyLayout(placeWidget(widgets.value, id, slot));
    }
  }
  function save(config: Definition) {
    if (!current.value) return;
    const index = widgets.value.findIndex(
      (item) => item.id === editingId.value,
    );
    if (editingId.value === undefined) {
      const custom = widgets.value.some((item) => item.slot !== undefined);
      const id = ++serial;
      widgets.value.unshift({ ...copyDefinition(config), id });
      if (custom) applyLayout(placeWidget(widgets.value, id, 0));
    } else if (index >= 0) {
      widgets.value[index] = {
        ...copyDefinition(config),
        id: editingId.value,
        slot: widgets.value[index]?.slot,
      };
      applyLayout(widgetLayout(widgets.value));
    }
    editingId.value = undefined;
  }
  return {
    boards,
    managing,
    dirty,
    begin,
    finish,
    activeBoard,
    widgets,
    editingId,
    reset,
    resetCurrent,
    addBoard,
    renameBoard,
    deleteBoard,
    remove,
    move,
    duplicate,
    resize,
    place,
    save,
  };
}
