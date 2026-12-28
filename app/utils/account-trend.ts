import type { Transaction } from "./ledger";
import { type Account, balances, cashFlow } from "./statements";

export type AccountTrendSide = 0 | 1;

/** Use the same cumulative balance snapshots as the balance report (including earlier years). */
export function monthlyBalanceAccounts(
  rows: Transaction[],
  months: string[],
  side: AccountTrendSide,
): Account[][] {
  return months.map(
    (month) => balances(rows, month, [month]).groups[side]?.entries ?? [],
  );
}

/** Use the same counterpart allocation and scope as the cash report, separately for each month. */
export function monthlyCashAccounts(
  rows: Transaction[],
  months: string[],
  selected: string[],
  side: AccountTrendSide,
): Account[][] {
  const buckets = new Map<string, Transaction[]>();
  for (const t of rows) {
    const month = t.date.slice(0, 7);
    const bucket = buckets.get(month) ?? [];
    bucket.push(t);
    buckets.set(month, bucket);
  }
  return months.map((month) => {
    const flow = cashFlow(buckets.get(month) ?? [], selected);
    return side === 0 ? flow.inflows : flow.outflows;
  });
}
