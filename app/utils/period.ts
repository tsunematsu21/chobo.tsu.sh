import { categories, type Transaction, totals } from "./ledger";
import { shares } from "./statements";

export type Range = { start: string; end: string; all?: boolean };
export const yearRange = (year: string): Range => ({
  start: `${year}-01`,
  end: `${year}-12`,
});
export const singleMonth = (month: string): Range => ({
  start: month,
  end: month,
});
export function defaults(rows: Transaction[]) {
  if (!rows.length)
    return {
      latest: "",
      all: { start: "", end: "", all: true },
      range: { start: "", end: "" },
    };
  const start = rows[0]?.date.slice(0, 7) ?? "";
  const end = rows.at(-1)?.date.slice(0, 7) ?? "";
  return {
    latest: end,
    all: { start, end, all: true },
    range: yearRange(end.slice(0, 4)),
  };
}
export function validRange({ start, end }: Range) {
  const month = /^\d{4}-(0[1-9]|1[0-2])$/;
  return month.test(start) && month.test(end) && start <= end;
}
export function rangeLabel(range: Range) {
  if (range.all) return "全期間";
  return range.start === range.end
    ? range.start
    : `${range.start} ～ ${range.end}`;
}
const index = (month: string) =>
  Number(month.slice(0, 4)) * 12 + Number(month.slice(5)) - 1;
function shift(month: string, offset: number) {
  const n = index(month) + offset;
  return (
    String(Math.floor(n / 12)).padStart(4, "0") +
    "-" +
    String((n % 12) + 1).padStart(2, "0")
  );
}
export function comparisons(range: Range) {
  const length = index(range.end) - index(range.start) + 1;
  return [-length, -12].map((offset) => ({
    start: shift(range.start, offset),
    end: shift(range.end, offset),
  }));
}
export function within(rows: Transaction[], range: Range, source = "") {
  return rows.filter((t) => {
    const month = t.date.slice(0, 7);
    return (
      month >= range.start &&
      month <= range.end &&
      (!source || t.sources.includes(source))
    );
  });
}
export function monthKeys(range: Range) {
  if (!validRange(range)) return [];
  return Array.from(
    { length: index(range.end) - index(range.start) + 1 },
    (_, i) => shift(range.start, i),
  );
}
export function monthlyReport(rows: Transaction[], range: Range) {
  const buckets = new Map<string, Transaction[]>();
  for (const row of rows) {
    const month = row.date.slice(0, 7);
    const bucket = buckets.get(month);
    if (bucket) bucket.push(row);
    else buckets.set(month, [row]);
  }
  return monthKeys(range).map((month) => {
    const records = buckets.get(month) ?? [];
    const summary = totals(records);
    const entries = categories(records);
    return {
      month,
      label:
        range.start.slice(0, 4) === range.end.slice(0, 4)
          ? `${Number(month.slice(5))}月`
          : month.replace("-", "/"),
      ...summary,
      entries,
      ratios: shares(entries),
    };
  });
}
export function compare(rows: Transaction[], range: Range, source: string) {
  const current = within(rows, range, source);
  const base = totals(current);
  const breakdown = categories(current);
  const hasRecordsEachMonth = (records: Transaction[], period: Range) =>
    new Set(records.map((t) => t.date.slice(0, 7))).size ===
    index(period.end) - index(period.start) + 1;
  return comparisons(range).map((period) => {
    const prior = within(rows, period, source);
    if (
      !hasRecordsEachMonth(current, range) ||
      !hasRecordsEachMonth(prior, period)
    )
      return { period };
    const other = totals(prior);
    const previous = categories(prior);
    const amounts = new Map(previous.map((c) => [c.key, c.amount]));
    const keys = new Set(breakdown.map((c) => c.key));
    return {
      period,
      income: base.income - other.income,
      expense: base.expense - other.expense,
      net: base.net - other.net,
      differences: [
        ...breakdown.map((c) => ({
          ...c,
          amount: c.amount - (amounts.get(c.key) ?? 0),
        })),
        ...previous
          .filter((c) => !keys.has(c.key))
          .map((c) => ({ ...c, amount: -c.amount })),
      ],
    };
  });
}

/** Exact cumulative positions for a composition chart; signed categories cannot form a pie. */
export function pieSlices(entries: { amount: number }[]) {
  const total = entries.reduce((sum, entry) => sum + entry.amount, 0);
  if (total <= 0 || entries.some((entry) => entry.amount < 0)) return null;
  let cumulative = 0;
  return entries.map(({ amount }) => {
    const start = (cumulative / total) * 100;
    cumulative += amount;
    return { start, end: (cumulative / total) * 100 };
  });
}
