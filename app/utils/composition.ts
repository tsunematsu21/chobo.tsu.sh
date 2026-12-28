import { pieSlices } from "./period";

const palette = [
  "#528478",
  "#b66f59",
  "#537da1",
  "#bf933e",
  "#90759f",
  "#648eab",
  "#a15d7a",
  "#839352",
  "#a56a3a",
  "#53657c",
  "#7989a7",
  "#bd907d",
  "#66866b",
  "#c4a35a",
  "#9b638f",
  "#626f9a",
];
export function compositionColor(index: number) {
  const fallback = palette[index] ?? `hsl(${(index * 137.508) % 360} 40% 50%)`;
  return `var(--chobo-series-${index + 1}, color-mix(in srgb, ${fallback}, var(--chobo-series-ink, transparent) var(--chobo-series-mix, 0%)))`;
}
export function compositionGradient(entries: { amount: number }[]) {
  const slices = pieSlices(entries);
  return slices
    ? `conic-gradient(${slices.map((s, i) => `${compositionColor(i)} ${s.start}% ${s.end}%`).join(", ")})`
    : null;
}
