import { accountLabel, categoryName } from "./account-label";
import {
  category,
  formatYen,
  isExpense,
  isIncome,
  type Transaction,
} from "./ledger";
import { monthKeys, type Range, within } from "./period";
import { cashFlow, defaultCash } from "./statements";

export const basicReports = [
  {
    kind: "bs",
    label: "資産・負債",
    icon: "i-lucide-wallet",
    net: "純資産",
    positive: "資産",
    negative: "負債",
    description: "期間末の残高",
  },
  {
    kind: "pl",
    label: "収支",
    icon: "i-lucide-chart-column",
    net: "差引収支",
    positive: "収入",
    negative: "支出",
    description: "期間中の収支",
  },
  {
    kind: "cf",
    label: "お金の流れ",
    icon: "i-lucide-arrow-left-right",
    net: "現預金の入出金差",
    positive: "入金",
    negative: "出金",
    description: "期間中の現金・預金の動き",
  },
] as const;
export type ReportKind = (typeof basicReports)[number]["kind"];
export type Metric = "net" | "positive" | "negative";
export type Axis = "account" | "merchant" | "month";
export type Filter = { axis: Axis | "category"; key: string; label: string };
export type ReportSelection = {
  kind: ReportKind;
  metric: Metric;
  period?: Range;
  filters?: Filter[];
  delta?: boolean;
  graph?: string;
  balanceMode?: "balance" | "change";
  breakdownMonth?: string;
};
export type Contribution = {
  row: Transaction;
  account: string;
  metric: Exclude<Metric, "net">;
  amount: number;
};
export type ReportEvidence = {
  row: Transaction;
  accounts: Set<string>;
  parts: string[];
};
export type ReportGroup = {
  key: string;
  label: string;
  amount: number;
  count: number;
};
export const reportDefinition = (kind: ReportKind) =>
  basicReports.find((report) => report.kind === kind) ?? basicReports[0];
const isAsset = (account: string) => /^assets?(?::|$)/i.test(account);
const isDebt = (account: string) => /^liabilit(?:y|ies)(?::|$)/i.test(account);

export function reportContributions(
  rows: Transaction[],
  kind: ReportKind,
  period: Range,
  delta = false,
): Contribution[] {
  const source =
    kind === "bs" && !delta
      ? rows.filter((row) => row.date.slice(0, 7) <= period.end)
      : within(rows, period);
  const cashAccounts =
    kind === "cf"
      ? [
          ...new Set(
            rows
              .flatMap((row) => row.postings.map((p) => p.account))
              .filter(defaultCash),
          ),
        ]
      : [];
  const result: Contribution[] = [];
  for (const row of source) {
    const add = (
      account: string,
      metric: Exclude<Metric, "net">,
      amount: number,
    ) => {
      if (amount !== 0) result.push({ row, account, metric, amount });
    };
    if (kind === "cf") {
      // Retain the established allocation rules; mixed opening balances and internal transfers are not ordinary flows.
      const flow = cashFlow([row], cashAccounts);
      for (const entry of flow.inflows)
        add(entry.name, "positive", entry.amount);
      for (const entry of flow.outflows)
        add(entry.name, "negative", entry.amount);
    } else {
      for (const p of row.postings) {
        if (kind === "pl") {
          if (isIncome(p.account)) add(p.account, "positive", -p.amount);
          if (isExpense(p.account)) add(p.account, "negative", p.amount);
        } else {
          if (isAsset(p.account)) add(p.account, "positive", p.amount);
          if (isDebt(p.account)) add(p.account, "negative", -p.amount);
        }
      }
    }
  }
  return result;
}
export function filterContributions(
  items: Contribution[],
  metric: Metric,
  filters: Filter[],
) {
  return items
    .filter(
      (item) =>
        (metric === "net" || item.metric === metric) &&
        filters.every((filter) => {
          if (filter.axis === "account") return item.account === filter.key;
          if (filter.axis === "category")
            return category(item.account) === filter.key;
          if (filter.axis === "merchant")
            return item.row.merchant === filter.key;
          return item.row.date.slice(0, 7) === filter.key;
        }),
    )
    .map((item) => ({
      ...item,
      amount:
        metric === "net" && item.metric === "negative"
          ? -item.amount
          : item.amount,
    }));
}
export function reportGroups(items: Contribution[], axis: Axis): ReportGroup[] {
  const result = new Map<string, ReportGroup & { ids: Set<number> }>();
  for (const item of items) {
    const key =
      axis === "account"
        ? item.account
        : axis === "merchant"
          ? item.row.merchant
          : item.row.date.slice(0, 7);
    const label =
      axis === "account"
        ? key
          ? accountLabel(key, true)
          : "その他・混合取引"
        : axis === "merchant"
          ? item.row.description
          : `${key.replace("-", "年")}月`;
    const group = result.get(key) ?? {
      key,
      label,
      amount: 0,
      count: 0,
      ids: new Set<number>(),
    };
    group.amount += item.amount;
    group.ids.add(item.row.id);
    group.count = group.ids.size;
    result.set(key, group);
  }
  return [...result.values()]
    .sort((a, b) =>
      axis === "month"
        ? a.key.localeCompare(b.key)
        : Math.abs(b.amount) - Math.abs(a.amount) || a.key.localeCompare(b.key),
    )
    .map(({ ids: _, ...entry }) => entry);
}
/** A balance breakdown includes contributions before the visible period.
 * Use the same months as the evidence list, retaining gaps as null. */
export function reportMonthPoints(groups: ReportGroup[], range: Range) {
  const byMonth = new Map(groups.map((row) => [row.key, row.amount]));
  let start = range.start;
  for (const row of groups) {
    if (row.key < start) start = row.key;
  }
  return monthKeys({ ...range, start }).map((month) => ({
    month,
    positive: null,
    negative: null,
    net: byMonth.get(month) ?? null,
  }));
}
export const reportTotal = (items: Contribution[]) =>
  items.reduce((sum, item) => sum + item.amount, 0);
export function reportEvidence(items: Contribution[]): ReportEvidence[] {
  const rows = new Map<
    number,
    { row: Transaction; accounts: Set<string>; amount: number }
  >();
  for (const item of items) {
    const current = rows.get(item.row.id) ?? {
      row: item.row,
      accounts: new Set<string>(),
      amount: 0,
    };
    if (item.account) current.accounts.add(item.account);
    current.amount += item.amount;
    rows.set(item.row.id, current);
  }
  return [...rows.values()]
    .sort((a, b) => b.row.date.localeCompare(a.row.date) || b.row.id - a.row.id)
    .map(({ row, accounts, amount }) => ({
      row,
      accounts,
      parts: [formatYen(amount)],
    }));
}
export const categoryFilter = (key: string, metric: Metric): Filter => ({
  axis: "category",
  key,
  label: categoryName(key, metric === "positive" ? "income" : "expense"),
});
