import { category, categoryName, isExpense, type Transaction } from "./ledger";
import { monthKeys, type Range } from "./period";

export type TrendSeries = {
  key: string;
  label: string;
  amounts: number[];
  total: number;
};

/** Aggregate only matching expense postings, with one slot for each selected month. */
export function expenseTrend(
  rows: Transaction[],
  range: Range,
  selectedCategory = "",
) {
  const months = monthKeys(range);
  const indices = new Map(months.map((month, index) => [month, index]));
  const entries = new Map<string, TrendSeries>();
  for (const t of rows) {
    const index = indices.get(t.date.slice(0, 7));
    if (index === undefined) continue;
    for (const p of t.postings) {
      if (!isExpense(p.account)) continue;
      const group = category(p.account);
      if (selectedCategory && group !== selectedCategory) continue;
      const key = selectedCategory ? t.merchant : group;
      const entry = entries.get(key) ?? {
        key,
        label: selectedCategory ? t.description : categoryName(group),
        amounts: Array<number>(months.length).fill(0),
        total: 0,
      };
      entry.amounts[index] = (entry.amounts[index] ?? 0) + p.amount;
      entry.total += p.amount;
      entries.set(key, entry);
    }
  }
  return {
    labels: months.map((month) =>
      range.start.slice(0, 4) === range.end.slice(0, 4)
        ? `${Number(month.slice(5))}月`
        : month.replace("-", "/"),
    ),
    series: [...entries.values()].sort(
      (a, b) => b.total - a.total || a.key.localeCompare(b.key),
    ),
  };
}

export function trendSeries(series: TrendSeries[], limit?: number) {
  // The position-based ID avoids collisions between ledger-derived names and chart fields.
  const indexed = series.map((entry, index) => ({
    ...entry,
    id: `series${index}`,
    index,
  }));
  if (limit === undefined || indexed.length <= limit) return indexed;
  const remaining = indexed.slice(limit);
  return [
    ...indexed.slice(0, limit),
    {
      id: "remaining",
      key: "",
      label: `その他の取引先（${remaining.length}件）`,
      index: -1,
      amounts:
        remaining[0]?.amounts.map((_, month) =>
          remaining.reduce(
            (sum, entry) => sum + (entry.amounts[month] ?? 0),
            0,
          ),
        ) ?? [],
      total: remaining.reduce((sum, entry) => sum + entry.total, 0),
    },
  ];
}
