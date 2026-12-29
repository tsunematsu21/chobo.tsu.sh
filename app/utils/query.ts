import {
  matchesTransactionCategories,
  postingCategoryKey,
  type Transaction,
  transactionCategoryOptions,
} from "./ledger";
import { monthKeys, type Range, within } from "./period";
import { matchesSearchTerms } from "./search";

export const metrics = {
  expense: "支出",
  income: "収入",
  net: "差引収支",
  count: "取引件数",
  balance: "月末純資産",
  assets: "月末資産",
  liabilities: "月末負債",
  cash: "現預金の入出金差",
  inflow: "入金",
  outflow: "出金",
};
export const groups = {
  month: "月別",
  category: "カテゴリ別",
  merchant: "取引先別",
  account: "勘定科目別",
};
export const charts = {
  bar: "棒グラフ",
  line: "折れ線",
  pie: "構成比",
  number: "合計のみ",
};
export type FlowFilter = "all" | "income" | "expense";
export type Query = {
  range: Range;
  sources: string[] | null;
  categories: string[] | null;
  flow: FlowFilter;
  merchant: string;
  terms: string[];
  unclassified: boolean;
};
export type Display = {
  metric: keyof typeof metrics;
  group: keyof typeof groups;
  chart: keyof typeof charts;
};
export type Point = { key: string; label: string; value: number | null };
export function selectRows(
  rows: Transaction[],
  query: Query,
  ids?: ReadonlySet<number>,
) {
  const base = within(rows, query.range, query.sources);
  const categories =
    query.categories === null ? null : new Set(query.categories);
  // Restrict both the displayed amounts and the matching transactions to the same keys.
  let selection = categories;
  if (query.flow !== "all") {
    selection = new Set<string>();
    for (const row of base) {
      for (const posting of row.postings) {
        const key = postingCategoryKey(posting.account);
        if (
          key?.startsWith(`${query.flow}:`) &&
          (!categories || categories.has(key))
        )
          selection.add(key);
      }
    }
  }
  const matches = base.filter(
    (t) =>
      (!ids || ids.has(t.id)) &&
      (!query.merchant || t.merchant === query.merchant) &&
      matchesTransactionCategories(t, selection) &&
      (!query.unclassified || t.uncategorized) &&
      (!query.terms.length ||
        matchesSearchTerms(
          [
            t.date,
            t.description,
            ...t.postings.map((p) => p.account),
            t.income,
            t.expense,
            ...t.postings.map((p) => p.amount),
          ].join(" "),
          query.terms,
          "all",
        )),
  );
  return { matches, selection };
}

export function summarize(
  result: ReturnType<typeof selectRows>,
  range: Range,
  { metric, group }: Display,
) {
  const { matches, selection } = result;
  const buckets = new Map<string, number>();
  const labels = new Map<string, string>();
  let income = 0,
    expense = 0;
  let total = 0;
  let count = 0;
  if (group === "category")
    for (const option of transactionCategoryOptions(matches))
      labels.set(option.key, option.label);
  for (const row of matches) {
    const key = group === "month" ? row.date.slice(0, 7) : row.merchant;
    if (group === "merchant" && !labels.has(key))
      labels.set(key, row.description);
    if (metric === "count") {
      buckets.set(key, (buckets.get(key) ?? 0) + 1);
      total++;
      count++;
      continue;
    }
    let included = false;
    for (const p of row.postings) {
      const category = postingCategoryKey(p.account);
      if (!category || (selection && !selection.has(category))) continue;
      if (metric !== "net" && !category.startsWith(`${metric}:`)) continue;
      // Income is a credit. Net income subtracts expenses, including refunds.
      const amount = metric === "expense" ? p.amount : -p.amount;
      if (metric === "net") {
        if (category.startsWith("income:")) income += amount;
        else expense -= amount;
      }
      const bucket = group === "category" ? category : key;
      buckets.set(bucket, (buckets.get(bucket) ?? 0) + amount);
      total += amount;
      included = true;
    }
    if (included) count++;
  }
  const points: Point[] =
    group === "month"
      ? monthKeys(range).map((key) => ({
          key,
          label: key,
          value: buckets.get(key) ?? null,
        }))
      : [...buckets]
          .sort((a, b) => b[1] - a[1])
          .map(([key, value]) => ({
            key,
            label: labels.get(key) || "名称なし",
            value,
          }));
  return {
    parts:
      metric === "net"
        ? [
            { label: "収入", value: income },
            { label: "支出", value: expense },
          ]
        : [],
    points,
    total: count ? total : null,
    count,
  };
}

export function canShare(points: Point[]) {
  return (
    points.some((p) => p.value !== null && p.value > 0) &&
    points.every((p) => p.value === null || p.value >= 0)
  );
}
