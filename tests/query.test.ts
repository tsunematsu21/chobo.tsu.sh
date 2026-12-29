import { expect, it } from "vitest";
import { useDashboard } from "../app/composables/useDashboard";
import { analyze, validGroup } from "../app/utils/analysis";
import { barLayout } from "../app/utils/bar-layout";
import { demoLedger } from "../app/utils/demo";
import {
  chartReason,
  comparison,
  preset,
  runQuery,
  subgroupReason,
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
    board.widgets.value.map((widget) => widget.query.accounts);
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
    const report = runQuery(demo, march, preset(target).query);
    expect(report.total, target).toBe(amount);
    expect(report.details().reduce((sum, d) => sum + d.amount, 0)).toBe(amount);
  }
  const cash = preset("cash").query;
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
    ...preset("expense", "category").query,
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
  const q = { ...preset("assets").query, accounts: ["assets:bank:demo"] };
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
  config.query.accounts = ["expenses:food"];
  d.save(config);
  d.duplicate(0);
  const [first, copy] = d.widgets.value;
  expect(copy?.id).not.toBe(first?.id);
  if (copy && Array.isArray(copy.query.accounts))
    copy.query.accounts.push("assets");
  expect(first?.query.accounts).toEqual(["expenses:food"]);
});
it("keeps merchant and source unions independent of the selected posting scope", () => {
  const criteria = {
    ...preset("food").query,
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
  const q = comparison().query;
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
    ...preset("food").query,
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
  const query = preset("balance").query;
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
  const cash = preset("cash").query;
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
