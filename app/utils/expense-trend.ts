import { category, categoryName, isExpense, type Transaction } from "./ledger";
import { monthKeys, type Range } from "./period";

export type TrendSeries = {
  key: string;
  label: string;
  amounts: number[];
  total: number;
  count: number;
  refunds: number;
};

/** Aggregate only matching expense postings; count each transaction once per series. */
export function expenseTrend(
  rows: Transaction[],
  range: Range,
  byMerchant = false,
  selectedCategory = "",
) {
  const months = monthKeys(range);
  const indices = new Map(months.map((month, index) => [month, index]));
  const entries = new Map<string, TrendSeries>();
  for (const t of rows) {
    const index = indices.get(t.date.slice(0, 7));
    if (index === undefined) continue;
    const counted = new Set<string>();
    for (const p of t.postings) {
      if (!isExpense(p.account)) continue;
      const group = category(p.account);
      if (selectedCategory && group !== selectedCategory) continue;
      const key = byMerchant ? t.merchant : group;
      const entry = entries.get(key) ?? {
        key,
        label: byMerchant ? t.description : categoryName(group),
        amounts: Array<number>(months.length).fill(0),
        total: 0,
        count: 0,
        refunds: 0,
      };
      entry.amounts[index] = (entry.amounts[index] ?? 0) + p.amount;
      entry.total += p.amount;
      if (p.amount < 0) entry.refunds -= p.amount;
      if (!counted.has(key)) {
        entry.count++;
        counted.add(key);
      }
      entries.set(key, entry);
    }
  }
  return {
    labels: months.map((month) =>
      range.start.slice(0, 4) === range.end.slice(0, 4)
        ? `${Number(month.slice(5))}月`
        : month.replace("-", "/"),
    ),
    series: [...entries.values()]
      .sort((a, b) => b.total - a.total || a.key.localeCompare(b.key))
      .map((entry, index) => ({ ...entry, id: `series${index}`, index })),
  };
}
