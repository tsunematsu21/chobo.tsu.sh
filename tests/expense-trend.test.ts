import { expect, it } from "vitest";
import { demoLedger } from "../app/utils/demo";
import { expenseTrend, trendSeries } from "../app/utils/expense-trend";
import { categories, parseLedger } from "../app/utils/ledger";
import { monthlyReport, within } from "../app/utils/period";
import { categoryMerchants } from "../app/utils/statements";
import fixture from "./fixtures/hledger-synthetic.json";

const range = { start: "2026-01", end: "2026-04" };

it("reconciles all category stacks to each month's net expense, including empty months", () => {
  const records = within(demoLedger(), range);
  const trend = expenseTrend(demoLedger(), range);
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
  const trend = expenseTrend(records, range, "food");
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
  const food = expenseTrend(demoLedger(), range, "food");
  expect(food.series.find((s) => s.label === "返金（架空）")?.amounts).toEqual([
    0, 0, -500, 0,
  ]);
});

it("keeps synthetic chart IDs and colors stable while grouping the tail without losing signed amounts", () => {
  const entries = Array.from({ length: 9 }, (_, i) => ({
    key: `merchant-${i}`,
    label: `架空の店${i}`,
    total: 10 - i,
    amounts: [12 - i, -2],
  }));
  const individual = trendSeries(entries);
  const grouped = trendSeries(entries, 7);
  expect(grouped).toHaveLength(8);
  expect(grouped[7]).toMatchObject({
    id: "remaining",
    index: -1,
    amounts: [9, -4],
    total: 5,
  });
  expect(grouped.slice(0, 7)).toEqual(individual.slice(0, 7));
  for (const month of [0, 1])
    expect(
      grouped.reduce((sum, entry) => sum + (entry.amounts[month] ?? 0), 0),
    ).toBe(
      individual.reduce((sum, entry) => sum + (entry.amounts[month] ?? 0), 0),
    );
});

it("honors source-filtered rows and cross-year labels", () => {
  const crossYear = { start: "2025-12", end: "2026-01" };
  const records = within(demoLedger(), crossYear, "assets:cash");
  const trend = expenseTrend(records, crossYear, "food");
  expect(trend.labels).toEqual(["2025/12", "2026/01"]);
  expect(trend.series.map((s) => s.label)).toEqual(["青空カフェ"]);
  expect(trend.series[0]?.amounts).toEqual([0, 1400]);
});
