import { expect, it } from "vitest";
import {
  compositionColor,
  compositionGradient,
} from "../app/utils/composition";
import { demoLedger } from "../app/utils/demo";
import { parseLedger } from "../app/utils/ledger";
import {
  defaults,
  initialPickerYear,
  monthlyReport,
  pieSlices,
  selectableMonth,
  selectableYears,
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
    within(rows, range, ["assets:cash"]).every((t) =>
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
it("bounds the custom picker by the full ledger, including unrecorded months inside the range", () => {
  const seed = rows[0];
  if (!seed) throw new Error("fixture");
  const bounds = defaults([
    { ...seed, date: "2024-11-10" },
    { ...seed, date: "2026-03-12" },
  ]).all;
  expect(selectableYears(bounds)).toEqual([2024, 2025, 2026]);
  expect(selectableMonth("2024-10", bounds)).toBe(false);
  expect(selectableMonth("2024-11", bounds)).toBe(true);
  expect(selectableMonth("2025-07", bounds)).toBe(true);
  expect(selectableMonth("2026-03", bounds)).toBe(true);
  expect(selectableMonth("2026-04", bounds)).toBe(false);
  expect(selectableMonth("2027-01", bounds)).toBe(false);
  const future = singleMonth("2027-12");
  expect(initialPickerYear(future, bounds)).toBe(2026);
  expect(future).toEqual(singleMonth("2027-12"));
  expect(initialPickerYear(singleMonth("2023-12"), bounds)).toBe(2024);
  expect(initialPickerYear(singleMonth("2025-03"), bounds)).toBe(2025);
  const single = singleMonth("2026-02");
  expect(selectableYears(single)).toEqual([2026]);
  expect(selectableMonth("2026-02", single)).toBe(true);
  expect(selectableMonth("2026-03", single)).toBe(false);
  expect(selectableYears(defaults([]).all)).toEqual([]);
  expect(selectableMonth("2026-01", defaults([]).all)).toBe(false);
});
it("nets refunds in monthly category totals and shares", () => {
  const data = parseLedger(fixture);
  const month = singleMonth("2026-02");
  const report = monthlyReport(data, month)[0];
  expect(report?.entries).toMatchObject([
    { key: "food", amount: 200 },
    { key: "household", amount: 100 },
  ]);
  expect(report?.ratios).toEqual(["66.7", "33.3"]);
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
  expect(monthlyReport([], period)[0]?.ratios).toBeNull();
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

it("uses the shared composition palette and refuses misleading signed or zero donuts", () => {
  expect(compositionGradient([{ amount: 1 }, { amount: 3 }])).toBe(
    `conic-gradient(${compositionColor(0)} 0% 25%, ${compositionColor(1)} 25% 100%)`,
  );
  expect(compositionGradient([{ amount: 100 }, { amount: -1 }])).toBeNull();
  expect(compositionGradient([{ amount: 0 }])).toBeNull();
  expect(compositionGradient([])).toBeNull();
});

it("selects multiple sources with OR semantics, includes matching transactions once, and distinguishes none from all", () => {
  const selected = ["assets:bank:demo", "assets:cash"];
  const expected = within(rows, range).filter((t) =>
    t.sources.some((s) => selected.includes(s)),
  );
  expect(within(rows, range, selected)).toEqual(expected);
  expect(within(rows, range, [])).toEqual([]);
  expect(within(rows, range, null)).toEqual(within(rows, range));
  expect(
    within(rows, range, selected).filter(
      (t) =>
        t.sources.every((s) => selected.includes(s)) && t.sources.length > 1,
    ).length,
  ).toBeGreaterThan(0);
});
