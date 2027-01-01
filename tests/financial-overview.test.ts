import { describe, expect, it } from "vitest";
import { financialOverview } from "../app/utils/financial-overview";
import { parseLedger } from "../app/utils/ledger";

const tx = (date: string, postings: [string, number][]) => ({
  tdate: date,
  tdescription: "架空",
  tpostings: postings.map(([paccount, decimalMantissa]) => ({
    paccount,
    preal: "RealPosting",
    pamount: [
      { acommodity: "JPY", aquantity: { decimalMantissa, decimalPlaces: 0 } },
    ],
  })),
});

describe("financial overview", () => {
  it("keeps prior balances and cash opening separate from selected period flow", () => {
    const data = parseLedger([
      tx("2025-12-01", [
        ["assets:bank:a", 1000],
        ["equity:opening-balances", -1000],
      ]),
      tx("2026-01-01", [
        ["assets:bank:a", 200],
        ["income:salary", -200],
      ]),
      tx("2026-01-02", [
        ["expenses:food", 40],
        ["liabilities:cards:a", -40],
      ]),
      tx("2026-01-03", [
        ["assets:bank:b", 100],
        ["assets:bank:a", -100],
      ]),
      tx("2026-01-04", [
        ["liabilities:cards:a", 40],
        ["assets:bank:a", -40],
      ]),
      tx("2026-01-05", [
        ["assets:bank:a", 10],
        ["expenses:food", -10],
      ]),
      tx("2026-03-01", [
        ["assets:bank:a", 900],
        ["income:salary", -900],
      ]),
    ]);
    const r = financialOverview(data, { start: "2026-01", end: "2026-02" });
    expect(r.balance).toMatchObject({
      assets: 1170,
      liabilities: 0,
      net: 1170,
    });
    expect(r.profit).toMatchObject({ income: 200, expense: 30, net: 170 });
    expect(r.cash).toMatchObject({ inflow: 210, outflow: 40, net: 170 });
    expect([r.opening, r.ending]).toEqual([1000, 1170]);
    expect(r.balanceTrend.map((x) => x.net)).toEqual([1170, 1170]);
    expect(r.balanceChange.map((x) => x.net)).toEqual([170, 0]);
    expect(r.profitTrend.map((x) => x.net)).toEqual([170, null]);
    expect(r.cashTrend.map((x) => x.net)).toEqual([170, null]);
    expect(r.cashDiagram?.incoming.reduce((n, x) => n + x.amount, 0)).toBe(
      1210,
    );
    expect(r.cashDiagram?.outgoing.reduce((n, x) => n + x.amount, 0)).toBe(
      1210,
    );
  });
  it("separates mixed opening adjustments without inventing counterpart allocations", () => {
    const data = parseLedger([
      tx("2026-01-01", [
        ["assets:cash", 100],
        ["equity:opening-balances", -80],
        ["income:salary", -20],
      ]),
      tx("2026-01-02", [
        ["expenses:food", 25],
        ["assets:cash", -25],
      ]),
    ]);
    const r = financialOverview(data, { start: "2026-01", end: "2026-01" });
    expect(r.cash).toMatchObject({
      inflow: 0,
      outflow: 25,
      net: -25,
      mixedChange: 100,
      change: 75,
    });
    expect(r.cashDiagram?.incoming).toEqual([
      {
        key: "mixed",
        label: "混合取引（分離不可）",
        amount: 100,
        tone: "mixed",
      },
    ]);
    expect(r.cashDiagram?.outgoing).toContainEqual({
      key: "ending",
      label: "期末残高",
      amount: 75,
      tone: "balance",
    });
    expect(r.balanceChange[0]?.net).toBeNull();
  });
  it("does not draw a false chart for a negative or irreconcilable cash balance", () => {
    const rows = parseLedger([
      tx("2026-01-01", [
        ["assets:cash", -10],
        ["expenses:food", 10],
      ]),
    ]);
    expect(
      financialOverview(rows, { start: "2026-01", end: "2026-01" }).cashDiagram,
    ).toBeNull();
  });
});
