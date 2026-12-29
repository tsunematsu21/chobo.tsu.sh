import type { Transaction } from "./ledger";
import { monthlyReport, shift, singleMonth, within } from "./period";
import { balances, cashFlow, defaultCash } from "./statements";

export function homeSummary(
  rows: Transaction[],
  month: string,
  cashAccounts: string[],
) {
  const current = within(rows, singleMonth(month));
  const trend = monthlyReport(rows, {
    start: shift(month, -5),
    end: month,
  });
  const previous = trend.at(-2);
  const summary = trend.at(-1);
  const balance = balances(
    rows,
    month,
    trend.map((row) => row.month),
  );
  const scope = cashAccounts.filter(defaultCash);
  const flow = cashFlow(current, scope);
  const prior = new Map(
    previous?.entries.map((entry) => [entry.key, entry.amount]),
  );
  const changes =
    summary?.entries.length && prior.size
      ? [
          ...new Set([
            ...summary.entries.map((entry) => entry.key),
            ...prior.keys(),
          ]),
        ]
          .map((key) => ({
            key,
            change:
              (summary.entries.find((entry) => entry.key === key)?.amount ??
                0) - (prior.get(key) ?? 0),
          }))
          .filter((item) => item.change !== 0)
          .sort((a, b) => Math.abs(b.change) - Math.abs(a.change))
          .slice(0, 3)
      : [];
  return {
    trend,
    summary: summary?.count ? summary : null,
    balance,
    scope,
    cashChange: flow.history.length ? flow.change : null,
    changes,
  };
}
