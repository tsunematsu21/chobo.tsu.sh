import { describe, expect, it } from "vitest";
import {
  filterContributions,
  reportContributions,
  reportEvidence,
  reportGroups,
  reportTotal,
} from "../app/utils/basic-report";
import { demoLedger } from "../app/utils/demo";
import { financialOverview } from "../app/utils/financial-overview";
import { defaults, singleMonth } from "../app/utils/period";

describe("basic report exploration", () => {
  const rows = demoLedger();
  const period = defaults(rows).all;
  it("matches overview BS, PL and ordinary CF amounts and reconciles selected evidence", () => {
    const o = financialOverview(rows, period);
    for (const [kind, totals] of [
      ["bs", [o.balance.assets, o.balance.liabilities, o.balance.net]],
      ["pl", [o.profit.income, o.profit.expense, o.profit.net]],
      ["cf", [o.cash.inflow, o.cash.outflow, o.cash.net]],
    ] as const) {
      const c = reportContributions(rows, kind, period);
      for (const [i, metric] of (
        ["positive", "negative", "net"] as const
      ).entries()) {
        const filtered = filterContributions(c, metric, []);
        expect(reportTotal(filtered)).toBe(totals[i]);
        for (const axis of ["account", "merchant", "month"] as const)
          expect(
            reportGroups(filtered, axis).reduce(
              (n, entry) => n + entry.amount,
              0,
            ),
          ).toBe(totals[i]);
        expect(
          new Set(reportEvidence(filtered).map((entry) => entry.row.id)).size,
        ).toBe(reportEvidence(filtered).length);
      }
    }
  });
  it("carries BS opening balances but uses only postings from the selected month for change", () => {
    const range = singleMonth("2026-02"),
      o = financialOverview(rows, range);
    expect(
      reportTotal(
        filterContributions(reportContributions(rows, "bs", range), "net", []),
      ),
    ).toBe(o.balance.net);
    expect(
      reportTotal(
        filterContributions(
          reportContributions(rows, "bs", range, true),
          "net",
          [],
        ),
      ),
    ).toBe(o.balanceChange[0]?.net);
  });
  it("keeps only matching category, merchant and month postings", () => {
    const items = reportContributions(rows, "pl", period);
    const slice = filterContributions(items, "negative", [
      { axis: "category", key: "food", label: "食費" },
      { axis: "merchant", key: "ひだまり商店", label: "ひだまり商店" },
      { axis: "month", key: "2026-02", label: "2026年2月" },
    ]);
    expect(reportTotal(slice)).toBe(8200);
    expect(reportEvidence(slice)).toHaveLength(1);
  });
});
