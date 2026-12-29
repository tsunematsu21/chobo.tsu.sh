import { expect, it } from "vitest";
import { useDashboard } from "../app/composables/useDashboard";
import { demoLedger } from "../app/utils/demo";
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
  board.save({
    kind: "query",
    query: { ...all, range: singleMonth("2026-03") },
    display: bars,
    followMonth: false,
  });
  const id = board.widgets.value[0]?.id;
  board.move(0, 1);
  board.editingId.value = id;
  board.save({
    kind: "query",
    query: all,
    display: { ...bars, chart: "line" },
    followMonth: false,
  });
  expect(board.widgets.value).toHaveLength(6);
  expect(board.widgets.value[1]).toMatchObject({
    id,
    display: { chart: "line" },
  });
  expect(board.widgets.value[1]).not.toHaveProperty("total");
  board.reset();
  expect(board.widgets.value).toHaveLength(5);
});
it("isolates widget edits between presets and restores all tabs on reset", () => {
  const board = useDashboard();
  const kinds = () => board.widgets.value.map((widget) => widget.kind);
  const original = kinds();
  board.activeBoard.value = "assets";
  const assets = ["balance", "assets", "liabilities"];
  expect(kinds()).toEqual(assets);
  board.changeTemplate(0, "cash");
  board.save({ kind: "overview" });
  board.move(0, 1);
  board.remove(2);
  board.activeBoard.value = "all";
  expect(kinds()).toEqual(original);
  board.activeBoard.value = "assets";
  expect(kinds()).toEqual(["cash", "overview", "liabilities"]);
  board.reset();
  expect(board.activeBoard.value).toBe("all");
  board.activeBoard.value = "assets";
  expect(kinds()).toEqual(assets);
});
