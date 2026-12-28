import { expect, it } from "vitest";
import {
  monthlyBalanceAccounts,
  monthlyCashAccounts,
} from "../app/utils/account-trend";
import { demoLedger } from "../app/utils/demo";
import { parseLedger } from "../app/utils/ledger";
import { balances, cashFlow, defaultCash } from "../app/utils/statements";
import fixture from "./fixtures/hledger-synthetic.json";

const months = ["2026-01", "2026-02", "2026-03", "2026-04"];
const total = (entries: { amount: number }[]) =>
  entries.reduce((n, e) => n + e.amount, 0);

it("reconciles every balance snapshot with overview and carries prior-month balances", () => {
  const rows = demoLedger();
  const overview = balances(rows, "2026-04", months);
  const assets = monthlyBalanceAccounts(rows, months, 0);
  const liabilities = monthlyBalanceAccounts(rows, months, 1);
  expect(assets.map(total)).toEqual(overview.history.map((m) => m.assets));
  expect(liabilities.map(total)).toEqual(
    overview.history.map((m) => m.liabilities),
  );
  expect(assets[3]).toEqual(assets[2]);
  expect(liabilities[3]).toEqual(liabilities[2]);
  const base = rows[0];
  if (!base) throw new Error("fixture");
  const earlier = {
    ...base,
    id: 100,
    date: "2025-12-01",
    postings: [
      { account: "assets:bank:prior", amount: 90 },
      { account: "equity:opening-balances", amount: -90 },
    ],
  };
  const prior = monthlyBalanceAccounts([earlier, ...rows], months, 0);
  expect(
    prior.every(
      (entries) =>
        entries.find((e) => e.name === "assets:bank:prior")?.amount === 90,
    ),
  ).toBe(true);
});

it("reconciles cash counterpart trends with total flow and respects selected account scope", () => {
  const rows = parseLedger(fixture);
  const selected = [
    ...new Set(rows.flatMap((row) => row.sources).filter(defaultCash)),
  ];
  for (const scope of [selected, selected.slice(0, 1)]) {
    const overview = cashFlow(rows, scope);
    for (const side of [0, 1] as const) {
      const trend = monthlyCashAccounts(rows, months, scope, side);
      expect(trend.map(total)).toEqual(
        months.map((month) => {
          const row = overview.history.find((r) => r.month === month);
          return side === 0 ? (row?.inflow ?? 0) : (row?.outflow ?? 0);
        }),
      );
      const groups = new Map<string, number>();
      for (const entries of trend)
        for (const entry of entries)
          groups.set(entry.name, (groups.get(entry.name) ?? 0) + entry.amount);
      expect([...groups].sort()).toEqual(
        (side === 0 ? overview.inflows : overview.outflows)
          .map((e) => [e.name, e.amount])
          .sort(),
      );
    }
  }
});
