import { expect, it } from "vitest";
import { useDashboard } from "../app/composables/useDashboard";
import { analyze, validGroup } from "../app/utils/analysis";
import { barLayout } from "../app/utils/bar-layout";
import { demoLedger } from "../app/utils/demo";
import {
  chartReason,
  comparison,
  criteria,
  preset,
  runQuery,
  sourceLine,
  subgroupReason,
  type Target,
} from "../app/utils/explore";
import { parseLedger, totals } from "../app/utils/ledger";
import { defaults, singleMonth } from "../app/utils/period";
import {
  canShare,
  type Display,
  type Query,
  selectRows,
  summarize,
} from "../app/utils/query";
import {
  calculate,
  evaluateWidget,
  expression,
  seriesLabels,
} from "../app/utils/series";

const scopeFor = (
  target: Target,
  group: Parameters<typeof preset>[1] = "month",
) => criteria(sourceLine("A", target).scope, { group, subgroup: "none" });
const demo = demoLedger();
const all: Query = {
  range: defaults(demo).all,
  sources: null,
  categories: null,
  flow: "all",
  terms: [],
  merchant: "",
  unclassified: false,
};
const bars: Display = { metric: "expense", group: "month", chart: "bar" };
const split = parseLedger([
  {
    tdate: "2026-01-05",
    tdescription: "Cafe",
    tpostings: [
      ["expenses:food:one", 70],
      ["expenses:food:two", 30],
      ["expenses:other", 40],
      ["income:gift", -20],
      ["assets:bank", -100],
      ["assets:cash", -20],
    ].map(([paccount, n]) => ({
      paccount,
      preal: "RealPosting",
      pamount: [
        {
          acommodity: "JPY",
          aquantity: { decimalMantissa: n, decimalPlaces: 0 },
        },
      ],
    })),
  },
]);
it("counts each transaction once while summing only selected postings", () => {
  const selection = selectRows(split, {
    ...all,
    sources: ["assets:bank", "assets:cash"],
    categories: ["expense:food", "income:gift"],
    merchant: "cafe",
    terms: ["CAFE"],
  });
  expect(summarize(selection, all.range, bars)).toMatchObject({
    total: 100,
    count: 1,
  });
  expect(
    summarize(selection, all.range, { ...bars, metric: "count" }).total,
  ).toBe(1);
  expect(
    summarize(selection, all.range, { ...bars, metric: "income" }).total,
  ).toBe(20);
  const net = summarize(selection, all.range, {
    ...bars,
    metric: "net",
    group: "category",
  });
  expect(net.total).toBe(-80);
  expect(net.points.map((p) => p.value)).toEqual([20, -100]);
  expect(canShare(net.points)).toBe(false);
  expect(selectRows(split, { ...all, sources: [] }).matches).toEqual([]);
  expect(
    selectRows(split, { ...all, flow: "income", categories: ["expense:food"] })
      .matches,
  ).toEqual([]);
});
it("matches ledger totals across groups including refunds and transfers", () => {
  const result = selectRows(demo, all);
  for (const group of ["month", "category", "merchant"] as const) {
    for (const metric of ["income", "expense", "net"] as const) {
      const report = summarize(result, all.range, { ...bars, group, metric });
      expect(report.total).toBe(totals(demo)[metric]);
      expect(report.points.reduce((sum, p) => sum + (p.value ?? 0), 0)).toBe(
        report.total,
      );
    }
  }
  expect(summarize(result, all.range, { ...bars, metric: "count" }).total).toBe(
    demo.length,
  );
});
it("keeps unrecorded months separate from zero and recalculates saved conditions", () => {
  const config = { ...all, categories: ["expense:food"] };
  const report = summarize(selectRows(demo, config), all.range, bars);
  expect(report.points.map((p) => p.value)).toEqual([null, 8200, 10000, 11400]);
  expect(canShare(report.points)).toBe(true);
  const zero = split.map((t) => ({
    ...t,
    postings: [...t.postings, { account: "expenses:food", amount: -100 }],
  }));
  const data = summarize(selectRows(zero, config), all.range, bars);
  expect(data.total).toBe(0);
  expect(canShare(data.points)).toBe(false);
  expect(summarize(selectRows([], config), all.range, bars).total).toBeNull();
});
it("edits definitions in place, reorders by id and resets the dashboard", () => {
  const board = useDashboard();
  board.save(preset("expense"));
  const id = board.widgets.value[0]?.id;
  board.move(0, 1);
  board.editingId.value = id;
  board.save(preset("expense", "month", "line"));
  expect(board.widgets.value).toHaveLength(6);
  expect(board.widgets.value[1]).toMatchObject({
    id,
    chart: "line",
  });
  expect(board.widgets.value[1]).not.toHaveProperty("total");
  board.reset();
  expect(board.widgets.value).toHaveLength(5);
});
it("isolates widget edits between presets and restores all tabs on reset", () => {
  const board = useDashboard();
  const kinds = () =>
    board.widgets.value.map((widget) => widget.lines[0]?.scope.accounts);
  const original = kinds();
  board.activeBoard.value = "assets";
  const assets = ["balance", "assets", "liabilities"];
  expect(kinds()).toEqual(assets);
  board.editingId.value = board.widgets.value[0]?.id;
  board.save(preset("cash"));
  board.save(preset("net"));
  board.move(0, 1);
  board.remove(2);
  board.activeBoard.value = "all";
  expect(kinds()).toEqual(original);
  board.activeBoard.value = "assets";
  expect(kinds()).toEqual(["cash", "net", "liabilities"]);
  board.reset();
  expect(board.activeBoard.value).toBe("all");
  board.activeBoard.value = "assets";
  expect(kinds()).toEqual(assets);
});
it("selects a neighbor when deleting tabs and recovers from an empty layout", () => {
  const board = useDashboard();
  board.renameBoard("総合");
  expect(board.boards.value[0]?.name).toBe("総合");
  board.deleteBoard();
  expect(board.activeBoard.value).toBe("income");
  board.addBoard("自由");
  expect(board.widgets.value).toHaveLength(0);
  board.deleteBoard();
  expect(board.activeBoard.value).toBe("cash");
  for (let i = 0; i < 3; i++) board.deleteBoard();
  expect(board.activeBoard.value).toBe("");
  board.addBoard("新規");
  board.save(preset("expense"));
  expect(board.widgets.value).toHaveLength(1);
  board.reset();
  expect(board.boards.value.map((b) => b.name)).toEqual([
    "全体",
    "収支",
    "資産・負債",
    "資金の流れ",
  ]);
});
it("uses cumulative month-end snapshots and returns earlier supporting transactions", () => {
  const report = analyze(
    demo,
    { ...all, range: singleMonth("2026-03") },
    { ...bars, metric: "balance" },
  );
  expect(report.total).toBe(1257700);
  expect(report.matches[0]?.date).toBe("2025-12-01");
  expect(report.points.map((p) => p.value)).toEqual([1257700]);
  for (const metric of ["assets", "liabilities"] as const) {
    const detail = analyze(demo, all, { ...bars, metric, group: "account" });
    expect(detail.points.reduce((n, p) => n + (p.value ?? 0), 0)).toBe(
      detail.total,
    );
  }
  expect(validGroup("balance", "merchant")).toBe(false);
});
it("excludes opening amounts, separates transfers from missing activity and scopes cash", () => {
  const december = { ...all, range: singleMonth("2025-12") };
  const cash = { ...bars, metric: "cash" } as const;
  const flow = analyze(demo, december, cash);
  expect(flow.total).toBe(270000);
  expect(flow.matches).toHaveLength(1);
  expect(analyze(demo, december, { ...bars, metric: "balance" }).total).toBe(
    720000,
  );
  const transfer = demo.filter((t) => t.date === "2026-01-22");
  expect(analyze(transfer, all, cash).points.map((p) => p.value)).toEqual([
    null,
    0,
    null,
    null,
  ]);
  expect(
    analyze(transfer, { ...all, sources: ["assets:cash"] }, cash).total,
  ).toBe(20000);
  expect(analyze(transfer, { ...all, sources: [] }, cash).total).toBeNull();
  expect(
    analyze(demo, { ...all, range: singleMonth("2026-03") }, cash).total,
  ).toBe(173900);
});
it("matches statement totals for preset scopes, including refunds, openings and transfers", () => {
  const march = singleMonth("2026-03");
  for (const [target, amount] of [
    ["net", 178100],
    ["food", 11400],
    ["income", 292000],
    ["expense", 113900],
    ["assets", 1378200],
    ["liabilities", 120500],
    ["balance", 1257700],
    ["cash", 173900],
  ] as const) {
    const report = runQuery(demo, march, scopeFor(target));
    expect(report.total, target).toBe(amount);
    expect(report.details().reduce((sum, d) => sum + d.amount, 0)).toBe(amount);
  }
  const cash = scopeFor("cash");
  expect(runQuery(demo, singleMonth("2025-12"), cash).total).toBe(270000);
  const transfer = demo.filter((t) => t.date === "2026-01-22");
  expect(
    runQuery(transfer, all.range, cash).points.map((p) => p.value),
  ).toEqual([null, 0, null, null]);
  expect(
    runQuery(transfer, all.range, { ...cash, accounts: ["assets:cash"] }).total,
  ).toBe(20000);
});
it("unions nested paths, matches exact amounts and counts transactions once", () => {
  const q = {
    ...scopeFor("expense", "category"),
    accounts: ["expenses:food", "expenses:food:one"],
  };
  const direct = split.map((t) => ({
    ...t,
    postings: [...t.postings, { account: "expenses:food", amount: -10 }],
  }));
  const report = runQuery(direct, all.range, q);
  expect(report.total).toBe(90);
  expect(report.details("expenses:food")[0]?.amount).toBe(90);
  expect(
    runQuery(direct, all.range, { ...q, min: 30, max: 30, merchants: ["cafe"] })
      .total,
  ).toBe(30);
  expect(
    runQuery(direct, all.range, { ...q, group: "month", method: "count" })
      .total,
  ).toBe(1);
  expect(
    runQuery(direct, all.range, { ...q, accounts: ["expenses:foo"] }).total,
  ).toBeNull();
});
it("uses earlier matching postings in a custom running balance and its drilldown", () => {
  const q = { ...scopeFor("assets"), accounts: ["assets:bank:demo"] };
  const report = runQuery(demo, { start: "2026-02", end: "2026-04" }, q);
  for (const point of report.points) {
    const expected = demo
      .filter((t) => t.date.slice(0, 7) <= point.key)
      .flatMap((t) => t.postings)
      .filter((p) => p.account === "assets:bank:demo")
      .reduce((sum, p) => sum + p.amount, 0);
    expect(point.value).toBe(expected);
    expect(
      report.details(point.key).reduce((sum, d) => sum + d.amount, 0),
    ).toBe(expected);
  }
  expect(chartReason(q, "pie", report.points)).toBeTruthy();
});
it("duplicates definitions without sharing editable conditions", () => {
  const d = useDashboard();
  const config = preset("food");
  if (config.lines[0]) config.lines[0].scope.accounts = ["expenses:food"];
  d.save(config);
  d.duplicate(0);
  const [first, copy] = d.widgets.value;
  expect(copy?.id).not.toBe(first?.id);
  if (copy?.lines[0] && Array.isArray(copy.lines[0].scope.accounts))
    copy.lines[0].scope.accounts.push("assets");
  expect(first?.lines[0]?.scope.accounts).toEqual(["expenses:food"]);
});
it("keeps merchant and source unions independent of the selected posting scope", () => {
  const criteria = {
    ...scopeFor("food"),
    merchants: ["cafe", "shop"],
    sources: ["assets:cash", "assets:bank"],
    terms: ["CAFE"],
  };
  expect(runQuery(split, all.range, criteria).total).toBe(100);
  expect(
    runQuery(split, all.range, { ...criteria, merchants: ["unknown"] }).total,
  ).toBeNull();
  const report = runQuery(split, all.range, { ...criteria, method: "count" });
  expect(report.total).toBe(1);
  expect(report.details()[0]?.accounts.size).toBe(2);
});
it("reconciles signed monthly series and their matching details", () => {
  const q = { ...scopeFor("net"), subgroup: "root" as const };
  const report = runQuery(demo, all.range, q);
  expect(report.series.find((s) => s.key === "income")?.values.at(-1)).toBe(
    292000,
  );
  expect(report.series.find((s) => s.key === "expenses")?.values.at(-1)).toBe(
    -113900,
  );
  expect(report.points.at(-1)?.value).toBe(178100);
  for (const [index, p] of report.points.entries()) {
    expect(
      report.series.reduce((sum, s) => sum + (s.values[index] ?? 0), 0),
    ).toBe(p.value);
    for (const s of report.series) {
      expect(
        report.details(p.key, s.key).reduce((sum, e) => sum + e.amount, 0),
      ).toBe(s.values[index] ?? 0);
    }
  }
});
it("separates direct parent entries, child postings, refunds, missing and zero", () => {
  const rows = split.map((t) => ({
    ...t,
    postings: [
      ...t.postings,
      { account: "expenses:food", amount: -20 },
      { account: "expenses:food:one", amount: -70 },
    ],
  }));
  const query = {
    ...scopeFor("food"),
    accounts: ["expenses:food", "expenses:food:one"],
    subgroup: "account" as const,
  };
  const report = runQuery(rows, all.range, query);
  expect(report.total).toBe(10);
  expect(
    report.series.find((s) => s.key === "expenses:food:one")?.values,
  ).toEqual([null, 0, null, null]);
  expect(report.details("2026-01", "expenses:food")[0]?.amount).toBe(-20);
  expect(report.details("2026-01", "expenses:food:two")[0]?.amount).toBe(30);
  expect(report.details("2026-02", "expenses:food")).toHaveLength(0);
});
it("carries independent opening balances and excludes internal transfers from cash series", () => {
  const query = scopeFor("balance");
  query.subgroup = "account";
  const report = runQuery(demo, { start: "2026-02", end: "2026-04" }, query);
  for (const [i, point] of report.points.entries()) {
    expect(report.series.reduce((sum, s) => sum + (s.values[i] ?? 0), 0)).toBe(
      point.value,
    );
    for (const s of report.series)
      expect(
        report.details(point.key, s.key).reduce((sum, e) => sum + e.amount, 0),
      ).toBe(s.values[i] ?? 0);
  }
  const cash = scopeFor("cash");
  cash.subgroup = "merchant";
  const flow = runQuery(demo, all.range, cash);
  expect(flow.points[0]?.value).toBe(270000);
  expect(flow.series.find((s) => s.key === "現金引き出し")?.values[1]).toBe(0);
  expect(subgroupReason(cash, "account")).toBeTruthy();
  const count = { ...cash, method: "count" as const, accounts: ["expenses"] };
  expect(subgroupReason(count, "category")).toBeTruthy();
  expect(runQuery(split, all.range, count).series[0]?.values[1]).toBe(1);
});
it("stacks positive and negative amounts independently", () => {
  const values = [[10, -3, 5, -7, null]];
  expect(barLayout(values, true).groups[0]?.map((b) => b.end)).toEqual([
    10, -3, 15, -10, 15,
  ]);
  expect(barLayout(values, false).groups[0]?.map((b) => b.start)).toEqual([
    0, 0, 0, 0, 0,
  ]);
});
it("retains chart preferences when copying, moving and editing non-active boards", () => {
  const d = useDashboard();
  d.save({ ...comparison(), stacked: true, orientation: "horizontal" });
  d.resize(0, 3);
  d.duplicate(0);
  d.resize(0, 1);
  d.move(1, 2);
  expect(d.widgets.value[3]).toMatchObject({
    width: 3,
    stacked: true,
    orientation: "horizontal",
  });
  d.renameBoard("変更", "assets");
  d.deleteBoard("income");
  expect(d.activeBoard.value).toBe("all");
  expect(d.boards.value[1]?.name).toBe("変更");
});
it("compares independently signed monthly inputs, net and savings without altering postings", () => {
  const original = JSON.stringify(demo);
  const config = comparison("difference");
  for (const line of config.lines) line.visible = true;
  const report = evaluateWidget(demo, all.range, config);
  expect(report.series.map((s) => s.values.at(-1))).toEqual([
    292000, 113900, 178100,
  ]);
  expect(report.series[2]?.values[0]).toBeNull();
  expect(report.series[2]?.reasons[0]).toBe("元の記録なし");
  expect(report.totals.map((t) => t.value)).toEqual([1132000, 321800, 810200]);
  const refund = report
    .details({ key: "2026-03", series: "B" })
    .find((d) => d.row.date === "2026-03-11");
  expect(refund?.parts).toEqual(["-￥500"]);
  const savings = evaluateWidget(demo, all.range, comparison("savings"));
  expect(savings.points.at(-1)?.value).toBeCloseTo((100 * 178100) / 292000);
  expect(savings.totals[0]?.value).toBeCloseTo((100 * 810200) / 1132000);
  expect(savings.unit).toBe("%");
  expect(JSON.stringify(demo)).toBe(original);
});
it("uses each raw transaction once in formula evidence and deduplicates overlapping account paths", () => {
  const c = comparison("difference");
  const b = c.lines[1];
  if (!b) throw new Error("missing source");
  b.scope.accounts = ["expenses:food", "expenses:food:one"];
  const result = evaluateWidget(split, all.range, c);
  expect(result.totals[0]?.value).toBe(-80);
  const details = result.details({ key: "2026-01", series: "C" });
  expect(details).toHaveLength(1);
  expect(details[0]?.parts.map((part) => part.split("  ").at(-1))).toEqual([
    "￥20",
    "￥100",
  ]);
  expect(result.details({ key: "2026-02", series: "C" })).toHaveLength(0);
  c.group = "merchant";
  expect(evaluateWidget(split, all.range, c).points[0]?.value).toBe(-80);
});
it("explains invalid divisions and incompatible units, and recomputes formulas from hidden sources", () => {
  expect(calculate("ratio", 5, 0)).toMatchObject({
    value: null,
    reason: "0では割れません",
  });
  expect(calculate("savings", 0, 1).value).toBeNull();
  expect(calculate("add", 2, -2).value).toBe(0);
  expect(calculate("difference", null, 0).value).toBeNull();
  const c = comparison("difference");
  const b = c.lines[1];
  if (!b) throw new Error("missing source");
  b.scope.method = "count";
  expect(evaluateWidget(demo, all.range, c).errors[0]).toContain("異なる単位");
  c.formulas = [];
  for (const l of c.lines) l.visible = true;
  const mixed = evaluateWidget(demo, all.range, c);
  expect(mixed.reason("bar")).toContain("単位");
  expect(mixed.reason("table")).toBe("");
  expect(mixed.totals.map((t) => t.unit)).toEqual(["円", "件"]);
});
it("aligns account series by key including prior records and preserves cash exclusions", () => {
  const c = preset("assets");
  c.subgroup = "account";
  const bs = evaluateWidget(demo, singleMonth("2026-03"), c);
  expect(bs.totals[0]?.value).toBe(1378200);
  for (const s of bs.series) {
    const supporting = bs.details({ key: "2026-03", series: s.key });
    expect(supporting.length).toBeGreaterThan(0);
  }
  expect(
    evaluateWidget(demo, singleMonth("2026-03"), preset("balance")).totals[0]
      ?.value,
  ).toBe(1257700);
  expect(evaluateWidget(demo, all.range, preset("cash")).totals[0]?.value).toBe(
    908200,
  );
});
it("discards nested widget, formula, width, order and tab changes or commits them together", () => {
  const d = useDashboard();
  d.save(comparison("difference"));
  const before = JSON.stringify(d.boards.value);
  d.begin();
  const w = d.widgets.value[0];
  if (w?.lines[0]) w.lines[0].scope.merchants.push("test");
  if (w?.formulas[0]) w.formulas[0].op = "add";
  d.resize(0, 3);
  d.duplicate(0);
  d.move(0, 1);
  d.renameBoard("仮");
  d.addBoard("追加");
  d.finish(true);
  expect(d.boards.value).toEqual(JSON.parse(before));
  expect(d.activeBoard.value).toBe("all");
  d.begin();
  d.addBoard("確定");
  d.finish();
  expect(d.boards.value.at(-1)?.name).toBe("確定");
});
it("does not create phantom account columns or include unrelated evidence when hiding a series", () => {
  const c = comparison();
  c.subgroup = "account";
  const result = evaluateWidget(demo, all.range, c);
  expect(result.series.every((s) => s.values.some((v) => v !== null))).toBe(
    true,
  );
  const column = result.series.find((s) => s.sources.includes("B"));
  expect(result.evidence({ key: "2026-03", series: column?.key })).toBe(
    "支出（借方＋・貸方−・円）",
  );
  c.group = "account";
  c.subgroup = "none";
  const a = c.lines[0];
  if (a) a.visible = false;
  expect(
    evaluateWidget(demo, all.range, c).points.every(
      (p) => !p.key.startsWith("income"),
    ),
  ).toBe(true);
});

it("uses human-readable result labels without exposing formula references or losing calculation notes", () => {
  const c = comparison("difference");
  for (const line of c.lines) line.visible = true;
  const result = evaluateWidget(demo, all.range, c);
  expect(result.totals.map(({ key, label }) => [key, label])).toEqual([
    ["A", "収入"],
    ["B", "支出"],
    ["C", "差引収支"],
  ]);
  expect(result.series.map((s) => s.label)).toEqual([
    "収入",
    "支出",
    "差引収支",
  ]);
  const cash = evaluateWidget(demo, all.range, preset("cash"));
  expect(cash.notes).toContain("現預金 · 対象内振替は増減ゼロ");
  expect(cash.notes.every((note) => !note.startsWith("A ·"))).toBe(true);
  expect(cash.totals[0]?.value).toBe(908200);
});

it("defaults to all recorded transactions, including transfers and opening entries, without double-counting postings", () => {
  const c = preset("all", "none", "number");
  const result = evaluateWidget(demo, all.range, c);
  expect(c.lines[0]?.scope.method).toBe("count");
  expect(result.totals[0]?.value).toBe(demo.length);
  expect(new Set(result.details().map((item) => item.row.id)).size).toBe(
    demo.length,
  );
  expect(result.details().every((item) => item.parts[0] === "1件")).toBe(true);
  expect(evaluateWidget(split, all.range, c).totals[0]?.value).toBe(1);
  expect(evaluateWidget(split, all.range, c).details()[0]?.accounts.size).toBe(
    6,
  );
  const line = c.lines[0];
  if (!line) throw new Error("missing source");
  line.scope.accounts = ["expenses:food"];
  const filtered = evaluateWidget(demo, all.range, c);
  expect(filtered.details().length).toBeLessThan(demo.length);
});

it("relabels surviving series in visual order without breaking formula references", () => {
  const c = comparison("difference");
  c.lines.unshift(sourceLine("unused", "all"));
  const formula = c.formulas[0];
  if (!formula) throw new Error("missing formula");
  expect(expression(formula, seriesLabels(c))).toBe("B − C");
  const before = evaluateWidget(demo, all.range, c).totals.find(
    (t) => t.key === formula.id,
  )?.value;
  c.lines.shift();
  expect(seriesLabels(c).get("A")).toBe("A");
  expect(expression(formula, seriesLabels(c))).toBe("A − B");
  expect(
    evaluateWidget(demo, all.range, c).totals.find((t) => t.key === formula.id)
      ?.value,
  ).toBe(before);
  c.formulas = [];
  c.lines.shift();
  expect(seriesLabels(c).get("B")).toBe("A");
});
