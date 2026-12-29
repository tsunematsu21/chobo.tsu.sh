import type { Definition } from "./explore";

export type GridItem = {
  id: number;
  width: Definition["width"];
  slot?: number;
};
export type GridPlacement = {
  id: number;
  width: Definition["width"];
  slot: number;
};
const columns = 3;

function boundSlot(slot: number, width: GridItem["width"]) {
  const safe = Math.max(0, Math.floor(slot));
  return (
    Math.floor(safe / columns) * columns +
    Math.min(safe % columns, columns - width)
  );
}
function cells(slot: number, width: GridItem["width"]) {
  return Array.from({ length: width }, (_, i) => slot + i);
}
function free(occupied: Set<number>, slot: number, width: GridItem["width"]) {
  return (
    slot === boundSlot(slot, width) &&
    cells(slot, width).every((cell) => !occupied.has(cell))
  );
}
function reserve(
  occupied: Set<number>,
  slot: number,
  width: GridItem["width"],
) {
  for (const cell of cells(slot, width)) occupied.add(cell);
}
function findFree(
  occupied: Set<number>,
  start: number,
  width: GridItem["width"],
) {
  let slot = Math.max(0, start);
  while (!free(occupied, slot, width)) slot++;
  return slot;
}
export function widgetLayout(items: readonly GridItem[]): GridPlacement[] {
  const occupied = new Set<number>();
  const assigned = new Map<number, GridPlacement>();
  for (const item of items) {
    if (item.slot === undefined) continue;
    const slot = boundSlot(item.slot, item.width);
    if (!free(occupied, slot, item.width)) continue;
    reserve(occupied, slot, item.width);
    assigned.set(item.id, { id: item.id, width: item.width, slot });
  }
  let cursor = occupied.size ? Math.max(...occupied) + 1 : 0;
  for (const item of items) {
    if (assigned.has(item.id)) continue;
    const slot = findFree(occupied, cursor, item.width);
    reserve(occupied, slot, item.width);
    assigned.set(item.id, { id: item.id, width: item.width, slot });
    cursor = slot + item.width;
  }
  return items.flatMap((item) => {
    const position = assigned.get(item.id);
    return position ? [position] : [];
  });
}
export function placeWidget(
  items: readonly GridItem[],
  id: number,
  target: number,
  width?: GridItem["width"],
): GridPlacement[] {
  const layout = widgetLayout(items);
  const original = layout.find((item) => item.id === id);
  if (!original) return layout;
  const moving = { ...original, width: width ?? original.width };
  const slot = boundSlot(target, moving.width);
  const occupied = new Set(cells(slot, moving.width));
  const moved: GridPlacement[] = [{ ...moving, slot }];
  const displaced: GridPlacement[] = [];
  for (const item of layout) {
    if (item.id === id) continue;
    if (!free(occupied, item.slot, item.width)) displaced.push(item);
    else {
      reserve(occupied, item.slot, item.width);
      moved.push(item);
    }
  }
  for (const item of displaced) {
    const destination = findFree(occupied, original.slot, item.width);
    reserve(occupied, destination, item.width);
    moved.push({ ...item, slot: destination });
  }
  return moved.sort((a, b) => a.slot - b.slot);
}
export function vacantSlots(layout: readonly GridPlacement[]) {
  const occupied = new Set(
    layout.flatMap((item) => cells(item.slot, item.width)),
  );
  const rows = occupied.size
    ? Math.floor(Math.max(...occupied) / columns) + 2
    : 1;
  return Array.from({ length: rows * columns }, (_, slot) => slot).filter(
    (slot) => !occupied.has(slot),
  );
}
