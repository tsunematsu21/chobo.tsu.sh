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
  const amounts = new Map(
    summary?.entries.map((entry) => [entry.key, entry.amount]),
  );
  const comparison =
    summary && previous && amounts.size && prior.size
      ? {
          month: previous.month,
          expense: previous.expense,
          difference: summary.expense - previous.expense,
        }
      : null;
  const breakdown = [
    ...new Set([...amounts.keys(), ...(comparison ? prior.keys() : [])]),
  ]
    .map((key) => ({
      key,
      amount: amounts.get(key),
      month: amounts.has(key) ? month : (comparison?.month ?? month),
      change: comparison
        ? (amounts.get(key) ?? 0) - (prior.get(key) ?? 0)
        : null,
    }))
    .sort(
      (a, b) =>
        Math.abs(b.change ?? b.amount ?? 0) -
        Math.abs(a.change ?? a.amount ?? 0),
    );
  const changes = breakdown.flatMap(({ key, change }) =>
    change ? [{ key, change }] : [],
  );
  // Only the selected month is passed to cashFlow. Transfers count as a recorded zero.
  const hasActivity =
    (flow.history[0]?.ids.length ?? 0) >
    flow.opening.ids.length + flow.mixed.ids.length;
  return {
    trend,
    summary: summary?.count ? summary : null,
    balance,
    scope,
    inflows: flow.inflows,
    outflows: flow.outflows,
    cashChange: hasActivity ? flow.net : null,
    opening: flow.opening.ids.length ? flow.opening.amount : null,
    mixed: flow.mixed.ids.length > 0,
    comparison,
    breakdown,
    changes,
  };
}
