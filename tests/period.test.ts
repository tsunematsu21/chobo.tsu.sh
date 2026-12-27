import { expect, it } from "vitest";
import { demoLedger } from "../app/utils/demo";
import { parseLedger } from "../app/utils/ledger";
import {
  compare,
  comparisons,
  defaults,
  monthlyReport,
  pieSlices,
  singleMonth,
  validRange,
  within,
} from "../app/utils/period";
import { balances } from "../app/utils/statements";
import fixture from "./fixtures/hledger-synthetic.json";

const rows = demoLedger();
const range = { start: "2025-12", end: "2026-01" };
it("includes both endpoints across years and preserves source selection", () => {
  const records = within(rows, range);
  expect(records[0]?.date).toBe("2025-12-01");
  expect(records.at(-1)?.date).toBe("2026-01-22");
  expect(
    within(rows, range, "assets:cash").every((t) =>
      t.sources.includes("assets:cash"),
    ),
  ).toBe(true);
  expect(monthlyReport(records, range).map((m) => m.month)).toEqual([
    "2025-12",
    "2026-01",
  ]);
  expect(monthlyReport(records, range).map((m) => m.label)).toEqual([
    "2025/12",
    "2026/01",
  ]);
  expect(
    monthlyReport(records, { start: "2026-01", end: "2026-02" }).map(
      (m) => m.label,
    ),
  ).toEqual(["1月", "2月"]);
  expect(validRange({ start: range.end, end: range.start })).toBe(false);
  expect(validRange(singleMonth("2026-13"))).toBe(false);
});
it("defaults to latest year and independent latest recorded month, carrying opening balances through cutoff", () => {
  const limits = defaults(rows);
  expect(limits.latest).toBe("2026-03");
  expect(limits.range).toEqual({ start: "2026-01", end: "2026-12" });
  expect(within(rows, limits.all)).toEqual(rows);
  const report = balances(rows, range.end, [range.end]);
  expect(report.count).toBe(within(rows, range).length);
  expect(report.opening).toBe(true);
  expect(
    report.groups[0]?.entries.find((a) => a.name === "assets:bank:demo")?.ids,
  ).toContain(0);
});
it("shifts inclusive periods by length and one year", () => {
  expect(comparisons(range)).toEqual([
    { start: "2025-10", end: "2025-11" },
    { start: "2024-12", end: "2025-01" },
  ]);
  expect(comparisons(singleMonth("2026-01"))).toEqual([
    singleMonth("2025-12"),
    singleMonth("2025-01"),
  ]);
});
it("nets refunds and includes prior-only categories in signed differences", () => {
  const data = parseLedger(fixture);
  const month = singleMonth("2026-02");
  const report = monthlyReport(data, month)[0];
  expect(report?.entries).toMatchObject([
    { key: "food", amount: 200 },
    { key: "household", amount: 100 },
  ]);
  expect(report?.ratios).toEqual(["66.7", "33.3"]);
  const [prior, year] = compare(data, month, "");
  expect(prior).toMatchObject({
    income: -200000,
    expense: -1300,
    net: -198700,
  });
  expect(prior?.differences?.reduce((sum, c) => sum + c.amount, 0)).toBe(-1300);
  expect(prior?.differences).toContainEqual({
    key: "uncategorized",
    name: "未分類",
    amount: -500,
  });
  expect(year?.differences).toBeUndefined();
  expect(compare(data, month, "assets:bank")[0]?.differences).toBeUndefined();
});
it("withholds shares for mixed negative categories, net zero and missing months", () => {
  const data = parseLedger(fixture);
  const refund = data.find((t) => t.expense < 0);
  const other = data.find((t) => t.categories.includes("uncategorized"));
  if (!refund || !other) throw new Error("fixture");
  const period = singleMonth("2026-01");
  const mixed = monthlyReport([refund, other], period)[0];
  expect(mixed?.expense).toBeGreaterThan(0);
  expect(mixed?.ratios).toBeNull();
  expect(monthlyReport([refund], period)[0]?.ratios).toBeNull();
  const purchase = {
    ...refund,
    id: 100,
    expense: -refund.expense,
    postings: refund.postings.map((p) => ({ ...p, amount: -p.amount })),
  };
  const zero = monthlyReport([refund, purchase], period)[0];
  expect(zero?.expense).toBe(0);
  expect(zero?.ratios).toBeNull();
  const refundOnly = compare(
    [purchase, { ...refund, date: "2026-02-01" }],
    singleMonth("2026-02"),
    "",
  )[0];
  expect(refundOnly?.expense).toBe(2 * refund.expense);
  expect(refundOnly?.net).toBe(-2 * refund.expense);
  expect(monthlyReport([], period)[0]?.ratios).toBeNull();
  expect(
    compare(rows, { start: "2026-03", end: "2026-04" }, "")[0]?.differences,
  ).toBeUndefined();
});

it("builds full-period pie slices without rounding gaps and rejects negative or zero amounts", () => {
  expect(pieSlices([{ amount: 1 }, { amount: 2 }, { amount: 0 }])).toEqual([
    { start: 0, end: (1 / 3) * 100 },
    { start: (1 / 3) * 100, end: 100 },
    { start: 100, end: 100 },
  ]);
  expect(pieSlices([{ amount: 10 }, { amount: -1 }])).toBeNull();
  expect(pieSlices([{ amount: 0 }])).toBeNull();
  expect(pieSlices([])).toBeNull();
});
