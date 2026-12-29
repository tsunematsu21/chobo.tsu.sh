import type { Definition } from "./explore";

export function snappedWidth(
  original: Definition["width"],
  columnCount: number,
  columnStep: number,
  delta: number,
): Definition["width"] {
  if (columnStep <= 0 || columnCount < 2) return original;
  const span = Math.min(original, columnCount);
  const next = Math.max(
    1,
    Math.min(columnCount, span + Math.round(delta / columnStep)),
  );
  return (next === span ? original : next) as Definition["width"];
}
