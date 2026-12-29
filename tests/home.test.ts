import { describe, expect, it } from "vitest";
import { homeSummary } from "../app/utils/home";
import { parseLedger } from "../app/utils/ledger";
import { defaults } from "../app/utils/period";

const entry = (tdate: string, postings: [string, number][]) => ({
  tdate,
  tdescription: "架空",
  tpostings: postings.map(([paccount, decimalMantissa]) => ({
    paccount,
    preal: "RealPosting",
    pamount: [
      { acommodity: "JPY", aquantity: { decimalMantissa, decimalPlaces: 0 } },
    ],
  })),
});
const bank = "assets:bank:demo";
const card = "liabilities:card";
const investment = "assets:investments:demo";
const scope = [bank, investment, "assets:cash"];
const rows = parseLedger([
  entry("2025-12-01", [
    [bank, 1000],
    ["equity:opening-balances", -1000],
  ]),
  entry("2026-01-01", [
    [bank, 200],
    ["income:salary", -200],
  ]),
  entry("2026-01-04", [
    ["expenses:food", 50],
    [card, -50],
  ]),
  entry("2026-02-04", [
    ["expenses:food", 80],
    [card, -80],
  ]),
  entry("2026-02-05", [
    [card, 20],
    ["expenses:food", -20],
  ]),
  entry("2026-02-06", [
    ["expenses:utilities", 30],
    [bank, -30],
  ]),
  entry("2026-02-07", [
    [investment, 10],
    [bank, -10],
  ]),
  entry("2026-04-01", [
    [bank, 100],
    ["income:salary", -100],
  ]),
]);

describe("home overview", () => {
  it("ends the six-month trend at the selection and carries only recorded balances", () => {
    const report = homeSummary(rows, "2026-03", scope);
    expect(report.trend.map(({ month, count }) => [month, count])).toEqual([
      ["2025-10", 0],
      ["2025-11", 0],
      ["2025-12", 1],
      ["2026-01", 2],
      ["2026-02", 4],
      ["2026-03", 0],
    ]);
    expect(report.balance.history.map(({ net }) => net)).toEqual([
      1000, 1150, 1060, 1060,
    ]);
    expect(report.trend.at(-2)?.entries.map(({ amount }) => amount)).toEqual([
      60, 30,
    ]);
  });
  it("uses the latest recorded month, not the current date", () => {
    expect(defaults(rows).latest).toBe("2026-04");
  });
  it("matches period income and expenses, cumulative balances and default cash", () => {
    const report = homeSummary(rows, "2026-02", scope);
    expect(report.summary).toMatchObject({ income: 0, expense: 90, net: -90 });
    expect(report.balance).toMatchObject({
      assets: 1170,
      liabilities: 110,
      net: 1060,
    });
    expect(report.scope).toEqual([bank, "assets:cash"]);
    expect(report.cashChange).toBe(-40);
    expect(report.changes).toEqual([
      { key: "utilities", change: 30 },
      { key: "food", change: 10 },
    ]);
  });
  it("distinguishes missing months from actual zero and carries earlier balances", () => {
    const report = homeSummary(rows, "2026-03", scope);
    expect(report.summary).toBeNull();
    expect(report.cashChange).toBeNull();
    expect(report.balance.net).toBe(1060);
    expect(report.changes).toEqual([]);
    expect(homeSummary(rows, "2026-04", scope).changes).toEqual([]);
    const transfer = parseLedger([
      entry("2026-01-01", [
        [bank, -100],
        ["assets:cash", 100],
      ]),
    ]);
    expect(homeSummary(transfer, "2026-01", scope)).toMatchObject({
      summary: { income: 0, expense: 0, net: 0 },
      cashChange: 0,
    });
  });
  it("does not compare missing expense records or treat credit transactions as cash activity", () => {
    const data = parseLedger([
      entry("2026-01-01", [
        [bank, 100],
        ["income:salary", -100],
      ]),
      entry("2026-02-01", [
        ["expenses:food", 30],
        [card, -30],
      ]),
    ]);
    const report = homeSummary(data, "2026-02", scope);
    expect(report.cashChange).toBeNull();
    expect(report.changes).toEqual([]);
    expect(homeSummary(data, "2026-02", []).cashChange).toBeNull();
  });
});
