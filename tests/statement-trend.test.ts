import { expect, it } from "vitest";
import { demoLedger } from "../app/utils/demo";
import { categories, merchants, parseLedger } from "../app/utils/ledger";
import { monthlyReport, within } from "../app/utils/period";
import { statementTrend } from "../app/utils/statement-trend";
import { categoryMerchants } from "../app/utils/statements";
import fixture from "./fixtures/hledger-synthetic.json";

const range = { start: "2026-01", end: "2026-04" };

it("reconciles all category stacks to each month's net expense, including empty months", () => {
  const records = within(demoLedger(), range);
  const trend = statementTrend(demoLedger(), range);
  expect(trend.labels).toEqual(["1月", "2月", "3月", "4月"]);
  expect(
    trend.series.map(({ key, total }) => ({ key, amount: total })),
  ).toEqual(
    expect.arrayContaining(
      categories(records).map(({ key, amount }) => ({ key, amount })),
    ),
  );
  expect(
    trend.labels.map((_, i) =>
      trend.series.reduce((sum, s) => sum + (s.amounts[i] ?? 0), 0),
    ),
  ).toEqual(monthlyReport(records, range).map((m) => m.expense));
});

it("uses only the selected category postings for merchant stacks, including split purchases and refunds", () => {
  const records = within(parseLedger(fixture), range);
  const trend = statementTrend(records, range, "expense", "merchant", ["food"]);
  const expected = categoryMerchants(records, true).get("food") ?? [];
  expect(
    trend.series.map(({ key, total }) => ({ key, amount: total })),
  ).toEqual(
    expect.arrayContaining(
      expected.map(({ key, amount }) => ({ key, amount })),
    ),
  );
  expect(trend.series).toHaveLength(expected.length);
  expect(
    trend.labels.map((_, i) =>
      trend.series.reduce((sum, s) => sum + (s.amounts[i] ?? 0), 0),
    ),
  ).toEqual(
    monthlyReport(records, range).map(
      (m) => m.entries.find((e) => e.key === "food")?.amount ?? 0,
    ),
  );
  const food = statementTrend(demoLedger(), range, "expense", "merchant", [
    "food",
  ]);
  expect(food.series.find((s) => s.label === "返金（架空）")?.amounts).toEqual([
    0, 0, -500, 0,
  ]);
});

it("keeps every merchant separate, including those beyond the seventh, and matches merchant totals", () => {
  const base = demoLedger().find((t) => t.categories.includes("food"));
  if (!base) throw new Error("fixture");
  const records = Array.from({ length: 12 }, (_, i) => ({
    ...base,
    id: i,
    merchant: `merchant-${i}`,
    description: `架空の店${i}`,
  }));
  const trend = statementTrend(records, range, "expense", "merchant");
  expect(trend.series).toHaveLength(12);
  expect(new Set(trend.series.map((s) => s.id)).size).toBe(12);
  expect(
    trend.series.every((s) => s.count === 1 && s.total === base.expense),
  ).toBe(true);
  expect(trend.series.reduce((sum, s) => sum + s.total, 0)).toBe(
    base.expense * 12,
  );
});

it("counts split transactions once per merchant, tracks only matching refunds and supports all categories", () => {
  const records = within(parseLedger(fixture), range);
  const report = statementTrend(records, range, "expense", "merchant");
  const expected = merchants(records);
  expect(
    report.series.map(({ key, total, count, refunds }) => ({
      key,
      amount: total,
      count,
      refunds,
    })),
  ).toEqual(
    expect.arrayContaining(
      expected.map(({ key, amount, count, refunds }) => ({
        key,
        amount,
        count,
        refunds,
      })),
    ),
  );
  expect(report.series).toHaveLength(expected.length);
  const food = statementTrend(records, range, "expense", "merchant", ["food"]);
  const expectedFood = categoryMerchants(records, true).get("food") ?? [];
  expect(
    food.series.map(({ key, total, count }) => ({ key, amount: total, count })),
  ).toEqual(
    expect.arrayContaining(
      expectedFood.map(({ key, amount, count }) => ({ key, amount, count })),
    ),
  );
});

it("honors source-filtered rows and cross-year labels", () => {
  const crossYear = { start: "2025-12", end: "2026-01" };
  const records = within(demoLedger(), crossYear, ["assets:cash"]);
  const trend = statementTrend(records, crossYear, "expense", "merchant", [
    "food",
  ]);
  expect(trend.labels).toEqual(["2025/12", "2026/01"]);
  expect(trend.series.map((s) => s.label)).toEqual(["青空カフェ"]);
  expect(trend.series[0]?.amounts).toEqual([0, 1400]);
});

it("reconciles income in both dimensions and preserves independent signs, scope and exact ids", () => {
  const records = within(demoLedger(), range);
  for (const dimension of ["category", "merchant"] as const) {
    const trend = statementTrend(records, range, "income", dimension);
    expect(
      trend.labels.map((_, i) =>
        trend.series.reduce((sum, s) => sum + (s.amounts[i] ?? 0), 0),
      ),
    ).toEqual(monthlyReport(records, range).map((m) => m.income));
    expect(trend.series.every((s) => s.ids.length === s.count)).toBe(true);
  }
  const base = records[0];
  if (!base) throw new Error("fixture");
  const split = [
    {
      ...base,
      id: 100,
      date: "2026-01-02",
      postings: [
        { account: "income:salary", amount: -100 },
        { account: "income:salary:bonus", amount: -20 },
        { account: "income:interest", amount: -5 },
        { account: "expenses:food", amount: 10 },
        { account: "assets:cash", amount: 115 },
      ],
    },
    {
      ...base,
      id: 101,
      date: "2026-02-01",
      postings: [
        { account: "income:salary", amount: 10 },
        { account: "assets:cash", amount: -10 },
      ],
    },
    {
      ...base,
      id: 102,
      date: "2026-03-01",
      postings: [
        { account: "expenses:food", amount: 30 },
        { account: "assets:cash", amount: -30 },
      ],
    },
  ];
  const salary = statementTrend(split, range, "income", "merchant", ["salary"]);
  expect(salary.series).toHaveLength(1);
  expect(salary.series[0]).toMatchObject({
    total: 110,
    amounts: [120, -10, 0, 0],
    refunds: 10,
    count: 2,
    ids: [100, 101],
  });
  expect(
    statementTrend(split, range, "income", "category").series.map((s) => [
      s.key,
      s.total,
    ]),
  ).toEqual([
    ["salary", 110],
    ["interest", 5],
  ]);
});

it("merges multiple selected categories per merchant without duplicating split transactions", () => {
  const base = demoLedger()[0];
  if (!base) throw new Error("fixture");
  const rows = [
    {
      ...base,
      id: 100,
      date: "2026-01-01",
      postings: [
        { account: "expenses:food", amount: 100 },
        { account: "expenses:housing", amount: 50 },
        { account: "expenses:transport", amount: 30 },
        { account: "assets:cash", amount: -180 },
      ],
    },
  ];
  const report = statementTrend(rows, range, "expense", "merchant", [
    "food",
    "housing",
  ]);
  expect(report.series[0]).toMatchObject({ total: 150, count: 1, ids: [100] });
  expect(statementTrend(rows, range, "expense", "merchant", []).series).toEqual(
    [],
  );
  expect(
    statementTrend(rows, range, "expense", "merchant", null).series[0]?.total,
  ).toBe(180);
});
