import {
  type Chart,
  chartReason,
  conditionLabel,
  criteria,
  type Definition,
  type Drill,
  type Formula,
  lineName,
  methods,
  paths,
  runQuery,
} from "./explore";
import { formatYen, type Transaction } from "./ledger";
import type { Range } from "./period";

export const operators = {
  difference: "−",
  add: "+",
  ratio: "÷",
  savings: "貯蓄率",
};
// Presentation labels follow their current display order; stored IDs remain stable.
export function seriesLabels(config: Pick<Definition, "lines" | "formulas">) {
  return new Map(
    [...config.lines, ...config.formulas].map((s, i) => [
      s.id,
      i < 26 ? String.fromCharCode(65 + i) : `Q${i + 1}`,
    ]),
  );
}
export function expression(f: Formula, labels?: ReadonlyMap<string, string>) {
  const left = labels?.get(f.left) ?? f.left;
  const right = labels?.get(f.right) ?? f.right;
  return f.op === "savings"
    ? `(${left} − ${right}) ÷ ${left}`
    : `${left} ${operators[f.op]} ${right}`;
}
export type Unit = "円" | "件" | "%";
export function formatted(value: number | null, unit: Unit) {
  if (value === null) return "記録なし";
  if (unit === "円") return formatYen(value);
  return `${value.toLocaleString("ja-JP", { maximumFractionDigits: 2 })}${unit}`;
}
export function calculate(
  op: Formula["op"],
  a: number | null,
  b: number | null,
) {
  if (a === null || b === null) return { value: null, reason: "元の記録なし" };
  if (op === "add") return { value: a + b };
  if (op === "difference") return { value: a - b };
  const divisor = op === "ratio" ? b : a;
  if (!divisor) return { value: null, reason: "ゼロ除算" };
  return { value: (100 * (op === "ratio" ? a : a - b)) / divisor };
}
export function describe(config: Definition, period: Range, options: string[]) {
  const labels = seriesLabels(config);
  return [
    ...config.lines.map(
      (l) =>
        `${labels.get(l.id)} ${lineName(l)} ｜ ${conditionLabel(criteria(l.scope, config), period, options)}`,
    ),
    ...config.formulas.map(
      (f) => `${labels.get(f.id)} ${f.name} = ${expression(f, labels)}`,
    ),
  ].join("　/　");
}
type Cell = { value: number | null; reason?: string };
type Column = {
  key: string;
  label: string;
  unit: Unit;
  values: (number | null)[];
  reasons: (string | undefined)[];
  sources: string[];
  axis?: string;
};
export function evaluateWidget(
  rows: Transaction[],
  period: Range,
  config: Definition,
  options = paths(rows),
) {
  const displayLabels = seriesLabels(config);
  const referenced = new Set(
    config.formulas.filter((f) => f.visible).flatMap((f) => [f.left, f.right]),
  );
  const results = config.lines
    .filter((l) => l.visible || referenced.has(l.id))
    .map((line) => {
      const report = runQuery(
        rows,
        period,
        criteria(line.scope, config),
        options,
      );
      const index = new Map(report.points.map((p, i) => [p.key, i]));
      const axes = new Map(report.series.map((s) => [s.key, s]));
      const unit: Unit = line.scope.method === "count" ? "件" : "円";
      return { line, report, index, axes, unit };
    });
  const inputs = new Map(results.map((r) => [r.line.id, r]));
  const labels = new Map<string, string>();
  const axes = new Map<string, string>();
  const notes = new Set<string>();
  for (const { line, report } of results) {
    for (const p of report.points) labels.set(p.key, p.label);
    for (const s of report.series) axes.set(s.key, s.label);
    for (const note of report.notes) notes.add(`${lineName(line)} · ${note}`);
  }
  const keys = [...labels.keys()];
  const totals: (Cell & {
    key: string;
    label: string;
    unit: Unit;
    sources: string[];
  })[] = [];
  const columns: Column[] = [];
  const errors: string[] = [];
  // Join by the original keys, never by each query's independent sorted position.
  function read(id: string, key?: string, axis?: string) {
    const input = inputs.get(id);
    if (!input) return null;
    if (key === undefined) return input.report.total;
    const i = input.index.get(key);
    if (i === undefined) return null;
    return axis === undefined
      ? (input.report.points[i]?.value ?? null)
      : (input.axes.get(axis)?.values[i] ?? null);
  }
  function append(
    id: string,
    name: string,
    unit: Unit,
    sources: string[],
    cell: (key?: string, axis?: string) => Cell,
  ) {
    const label = name;
    totals.push({ key: id, label, unit, sources, ...cell() });
    function column(axis?: string) {
      const cells = keys.map((key) => cell(key, axis));
      columns.push({
        key: axis === undefined ? id : JSON.stringify([id, axis]),
        axis,
        label: axis === undefined ? label : `${label} / ${axes.get(axis)}`,
        unit,
        sources,
        values: cells.map((c) => c.value),
        reasons: cells.map((c) => c.reason),
      });
    }
    if (config.subgroup === "none") column();
    else
      for (const axis of axes.keys()) {
        if (sources.some((id) => inputs.get(id)?.axes.has(axis))) column(axis);
      }
  }
  for (const { line, unit } of results) {
    if (!line.visible) continue;
    append(line.id, lineName(line), unit, [line.id], (key, axis) => ({
      value: read(line.id, key, axis),
    }));
  }
  for (const f of config.formulas) {
    if (!f.visible) continue;
    const a = inputs.get(f.left),
      b = inputs.get(f.right);
    if (!a || !b) {
      errors.push(
        `${displayLabels.get(f.id)} の計算に使う項目を選択してください。`,
      );
      continue;
    }
    if (a.unit !== b.unit) {
      errors.push(`${displayLabels.get(f.id)} は円と件数を計算できません。`);
      continue;
    }
    const unit = f.op === "ratio" || f.op === "savings" ? "%" : a.unit;
    append(
      f.id,
      f.name.trim() || "計算式",
      unit,
      [...new Set([f.left, f.right])],
      (key, axis) =>
        calculate(f.op, read(f.left, key, axis), read(f.right, key, axis)),
    );
  }
  if (!totals.length) errors.push("集計項目を1つ以上表示してください。");
  const mixed = new Set(totals.map((t) => t.unit)).size > 1;
  const unit = totals[0]?.unit ?? "円";
  const points = keys.map((key, i) => ({
    key,
    label: labels.get(key) ?? key,
    reason: columns.length === 1 ? columns[0]?.reasons[i] : undefined,
    value: columns.length === 1 ? (columns[0]?.values[i] ?? null) : null,
  }));
  const series =
    columns.length === 1 && config.subgroup === "none" ? [] : columns;
  function reason(chart: Chart) {
    if (chart === "table" || chart === "number") return "";
    if (mixed) return "単位の異なる項目は表か数値で確認できます。";
    if (columns.length > 1 && (chart === "pie" || chart === "line"))
      return "複数の項目は棒・表・数値で表示できます。";
    const first = results[0]?.line;
    if (!first) return "対象を選択してください。";
    if (chart === "pie" && unit === "%") return "比率同士は合算できません。";
    if (
      chart === "pie" &&
      config.group === "month" &&
      results.some(({ line }) => line.scope.method === "running")
    )
      return "月末残高は合算できません。";
    return chartReason(criteria(first.scope, config), chart, points);
  }
  function selection(drill?: Drill) {
    if (!drill) return;
    if (drill.key === undefined)
      return totals.find((t) => t.key === drill.series);
    const i = keys.indexOf(drill.key);
    const column =
      columns.find((c) => c.key === drill.series) ??
      (columns.length === 1 ? columns[0] : undefined);
    const point = points[i];
    if (!point) return;
    return {
      label: [point.label, column?.label].filter(Boolean).join(" · "),
      value: column?.values[i] ?? point.value,
      unit: column?.unit ?? unit,
      sources: column?.sources ?? totals.flatMap((t) => t.sources),
    };
  }
  function evidence(drill?: Drill) {
    const ids = selection(drill)?.sources ?? totals.flatMap((t) => t.sources);
    return results
      .filter((r) => ids.includes(r.line.id))
      .map(({ line, unit }) => {
        const { method, reverse } = line.scope;
        const sign =
          method === "sum" || method === "running"
            ? reverse
              ? "符号反転"
              : "帳簿の符号"
            : methods[method];
        return `${lineName(line)}（${sign}・${unit}）`;
      })
      .join("　/　");
  }
  function details(drill?: Drill) {
    const selected = columns.find((c) => c.key === drill?.series);
    const sources =
      selected?.sources ??
      totals.find((t) => t.key === drill?.series)?.sources ??
      totals.flatMap((t) => t.sources);
    const items = new Map<
      number,
      { row: Transaction; accounts: Set<string>; parts: string[] }
    >();
    for (const id of new Set(sources)) {
      const input = inputs.get(id);
      if (!input) continue;
      for (const d of input.report.details(drill?.key, selected?.axis)) {
        const item = items.get(d.row.id) ?? {
          row: d.row,
          accounts: new Set<string>(),
          parts: [] as string[],
        };
        for (const a of d.accounts) item.accounts.add(a);
        item.parts.push(
          new Set(sources).size === 1
            ? formatted(d.amount, input.unit)
            : `${lineName(input.line)}  ${formatted(d.amount, input.unit)}`,
        );
        items.set(d.row.id, item);
      }
    }
    return [...items.values()].sort(
      (a, b) => b.row.date.localeCompare(a.row.date) || b.row.id - a.row.id,
    );
  }
  return {
    points,
    series,
    totals,
    unit,
    mixed,
    selection,
    evidence,
    details,
    notes: [...notes],
    errors,
    reason,
  };
}
export type WidgetResult = ReturnType<typeof evaluateWidget>;
