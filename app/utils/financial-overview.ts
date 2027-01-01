import { accountLabels } from "./account-label";
import { type Transaction, totals } from "./ledger";
import { monthKeys, type Range, shift, within } from "./period";
import { statementTrend } from "./statement-trend";
import { type Account, balances, cashFlow, defaultCash } from "./statements";

export type OverviewPoint = {
  month: string;
  positive: number | null;
  negative: number | null;
  net: number | null;
};
export type OverviewEntry = { key: string; label: string; amount: number };
export type FlowBand = OverviewEntry & {
  tone: "in" | "out" | "balance" | "mixed";
};
export type CashDiagram = { incoming: FlowBand[]; outgoing: FlowBand[] };

function cashBalance(rows: Transaction[], scope: ReadonlySet<string>) {
  return rows.reduce(
    (sum, tx) =>
      sum +
      tx.postings.reduce(
        (n, p) => n + (scope.has(p.account) ? p.amount : 0),
        0,
      ),
    0,
  );
}

function accountEntries(entries: Account[]): OverviewEntry[] {
  const labels = accountLabels(
    entries.map((entry) => entry.name),
    true,
  );
  return entries.map(({ name, amount }) => ({
    key: name,
    label: labels(name) || "配賦できない混合取引",
    amount,
  }));
}

function bands(entries: Account[], tone: "in" | "out"): FlowBand[] {
  const items = accountEntries(entries).filter((entry) => entry.amount > 0);
  const visible = items.slice(0, 8).map((entry) => ({ ...entry, tone }));
  const rest = items.slice(8);
  if (rest.length)
    visible.push({
      key: "other",
      label: "その他",
      amount: rest.reduce((n, entry) => n + entry.amount, 0),
      tone,
    });
  return visible;
}

/** Reconcile with the exact cash scopes and adjustment handling of cashFlow.
 * Never fabricate counterpart allocations or render a negative balance as a positive band.
 */
export function reconciledCashDiagram(
  opening: number,
  ending: number,
  flow: ReturnType<typeof cashFlow>,
): CashDiagram | null {
  if (opening < 0 || ending < 0) return null;
  const incoming = bands(flow.inflows, "in");
  const outgoing = bands(flow.outflows, "out");
  const addAdjustment = (
    key: string,
    label: string,
    amount: number,
    tone: FlowBand["tone"],
  ) => {
    if (!amount) return;
    const band = { key, label, amount: Math.abs(amount), tone };
    if (amount > 0) incoming.unshift(band);
    else outgoing.push(band);
  };
  addAdjustment("mixed", "混合取引（分離不可）", flow.mixedChange, "mixed");
  addAdjustment(
    "registration",
    "開始残高登録・調整",
    flow.opening.amount,
    "balance",
  );
  if (opening)
    incoming.unshift({
      key: "opening",
      label: "期首残高",
      amount: opening,
      tone: "balance",
    });
  if (ending)
    outgoing.push({
      key: "ending",
      label: "期末残高",
      amount: ending,
      tone: "balance",
    });
  const sum = (items: FlowBand[]) =>
    items.reduce((n, item) => n + item.amount, 0);
  if (
    opening + flow.change !== ending ||
    sum(incoming) !== sum(outgoing) ||
    !sum(incoming)
  )
    return null;
  return { incoming, outgoing };
}

const missingPoint = (month: string): OverviewPoint => ({
  month,
  positive: null,
  negative: null,
  net: null,
});

export function financialOverview(rows: Transaction[], range: Range) {
  const selected = within(rows, range);
  const months = monthKeys(range);
  const previous = range.start ? shift(range.start, -1) : "";
  const balance = balances(
    rows,
    range.end,
    previous ? [previous, ...months] : months,
  );
  const snapshots = new Map(balance.history.map((row) => [row.month, row]));
  const balanceTrend = months.map((month): OverviewPoint => {
    const r = snapshots.get(month);
    return r
      ? { month, positive: r.assets, negative: r.liabilities, net: r.net }
      : missingPoint(month);
  });
  const balanceChange = months.map((month): OverviewPoint => {
    const r = snapshots.get(month);
    const prior = snapshots.get(shift(month, -1));
    return r && prior
      ? {
          month,
          positive: r.assets - prior.assets,
          negative: r.liabilities - prior.liabilities,
          net: r.net - prior.net,
        }
      : missingPoint(month);
  });
  const monthly = new Map<string, Transaction[]>();
  for (const row of selected) {
    const month = row.date.slice(0, 7);
    const bucket = monthly.get(month) ?? [];
    bucket.push(row);
    monthly.set(month, bucket);
  }
  const profitTrend = months.map((month): OverviewPoint => {
    const bucket = monthly.get(month);
    if (!bucket) return missingPoint(month);
    const { income, expense, net } = totals(bucket);
    return { month, positive: income, negative: expense, net };
  });
  const scope = new Set(
    rows.flatMap((tx) => tx.postings.map((p) => p.account)).filter(defaultCash),
  );
  const cash = cashFlow(selected, [...scope]);
  const opening = cashBalance(
    rows.filter((tx) => tx.date.slice(0, 7) < range.start),
    scope,
  );
  const ending = cashBalance(
    rows.filter((tx) => tx.date.slice(0, 7) <= range.end),
    scope,
  );
  const cashMonths = new Map(cash.history.map((month) => [month.month, month]));
  const cashTrend = months.map((month): OverviewPoint => {
    if (!monthly.has(month)) return missingPoint(month);
    const r = cashMonths.get(month);
    const positive = r?.inflow ?? 0,
      negative = r?.outflow ?? 0;
    return { month, positive, negative, net: positive - negative };
  });
  const rank = (
    kind: "income" | "expense",
    dimension: "category" | "merchant",
  ) =>
    statementTrend(selected, range, kind, dimension).series.map(
      ({ key, label, total }) => ({ key, label, amount: total }),
    );
  return {
    balance,
    balanceTrend,
    balanceChange,
    assets: accountEntries(balance.groups[0]?.entries ?? []),
    liabilities: accountEntries(balance.groups[1]?.entries ?? []),
    profit: totals(selected),
    profitTrend,
    incomeCategories: rank("income", "category"),
    expenseCategories: rank("expense", "category"),
    incomeMerchants: rank("income", "merchant"),
    expenseMerchants: rank("expense", "merchant"),
    cash,
    cashTrend,
    opening,
    ending,
    cashDiagram: reconciledCashDiagram(opening, ending, cash),
  };
}
