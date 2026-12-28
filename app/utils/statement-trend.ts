import { categoryName, distinctLabels } from "./account-label";
import { category, isExpense, isIncome, type Transaction } from "./ledger";
import { monthKeys, type Range } from "./period";

export type Flow = "income" | "expense";
export type Dimension = "category" | "merchant";

export type TrendSeries = {
  key: string;
  label: string;
  amounts: number[];
  total: number;
  count: number;
  refunds: number;
  ids: number[];
};

/** Aggregate only matching income or expense postings; count each transaction once per series. */
export function statementTrend(
  rows: Transaction[],
  range: Range,
  flow: Flow = "expense",
  dimension: Dimension = "category",
  selectedCategories: readonly string[] | null = null,
) {
  const byMerchant = dimension === "merchant";
  const selected =
    selectedCategories === null ? null : new Set(selectedCategories);
  const months = monthKeys(range);
  const indices = new Map(months.map((month, index) => [month, index]));
  const entries = new Map<string, TrendSeries>();
  for (const t of rows) {
    const index = indices.get(t.date.slice(0, 7));
    if (index === undefined) continue;
    const counted = new Set<string>();
    for (const p of t.postings) {
      if (!(flow === "income" ? isIncome(p.account) : isExpense(p.account)))
        continue;
      const amount = flow === "income" ? -p.amount : p.amount;
      const group = category(p.account);
      if (selected !== null && !selected.has(group)) continue;
      const key = byMerchant ? t.merchant : group;
      const entry = entries.get(key) ?? {
        key,
        label: byMerchant ? t.description : group,
        amounts: Array<number>(months.length).fill(0),
        total: 0,
        count: 0,
        refunds: 0,
        ids: [],
      };
      entry.amounts[index] = (entry.amounts[index] ?? 0) + amount;
      entry.total += amount;
      if (amount < 0) entry.refunds -= amount;
      if (!counted.has(key)) {
        entry.count++;
        entry.ids.push(t.id);
        counted.add(key);
      }
      entries.set(key, entry);
    }
  }
  if (!byMerchant) {
    const label = distinctLabels(entries.keys(), (key) =>
      categoryName(key, flow),
    );
    for (const entry of entries.values()) entry.label = label(entry.key);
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
