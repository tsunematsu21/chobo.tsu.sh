export type Posting = { account: string; amount: number };
export type Transaction = {
  id: number;
  date: string;
  description: string;
  merchant: string;
  postings: Posting[];
  sources: string[];
  income: number;
  expense: number;
  categories: string[];
  uncategorized: boolean;
};
export type Period = { year: string; month: string; source: string };
export type Merchant = {
  key: string;
  name: string;
  amount: number;
  refunds: number;
  count: number;
};
export const categoryNames: Record<string, string> = {
  food: "食費",
  housing: "住居",
  utilities: "水道・光熱",
  communications: "通信",
  household: "日用品",
  transport: "交通",
  car: "車",
  health: "医療",
  entertainment: "娯楽",
  "clothing-beauty": "衣服・美容",
  "insurance-taxes": "保険・税金",
  other: "その他",
  uncategorized: "未分類",
};
const yen = new Intl.NumberFormat("ja-JP", {
  style: "currency",
  currency: "JPY",
  maximumFractionDigits: 0,
});
export const formatYen = (n: number) => yen.format(n);
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const root = (account: string) => account.split(":")[0]?.toLowerCase();
export const isExpense = (account: string) =>
  ["expenses", "expense"].includes(root(account) ?? "");
export const isIncome = (account: string) =>
  ["income", "revenue"].includes(root(account) ?? "");
export const isSource = (account: string) =>
  ["assets", "asset", "liabilities", "liability"].includes(root(account) ?? "");
export const category = (account: string) =>
  account.split(":")[1]?.toLowerCase() ?? "uncategorized";
export const categoryName = (key: string) =>
  Object.hasOwn(categoryNames, key) ? (categoryNames[key] ?? key) : key;
export const normalizeMerchant = (s: string) =>
  s.normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase();
function fail(index: number, reason: string): never {
  throw new Error(`取引 ${index + 1} 件目: ${reason}`);
}
function parseAmount(value: unknown, index: number): number {
  if (!isRecord(value) || !isRecord(value.aquantity))
    fail(index, "金額の形式が不正です。");
  const { decimalMantissa, decimalPlaces } = value.aquantity;
  if (
    typeof decimalMantissa !== "number" ||
    !Number.isSafeInteger(decimalMantissa) ||
    typeof decimalPlaces !== "number" ||
    !Number.isInteger(decimalPlaces) ||
    decimalPlaces < 0 ||
    decimalPlaces > 15
  )
    fail(index, "正確に読み込めない金額です。");
  if (typeof value.acommodity !== "string")
    fail(index, "通貨の形式が不正です。");
  if (decimalMantissa === 0) return 0;
  if (!["JPY", "¥", "￥"].includes(value.acommodity))
    fail(index, "MVPでは円建ての取引のみ読み込めます。");
  const divisor = 10 ** decimalPlaces;
  if (decimalMantissa % divisor !== 0)
    fail(index, "円未満の金額は未対応です。");
  return decimalMantissa / divisor;
}
function validDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return false;
  const date = new Date(`${value}T00:00:00Z`);
  return (
    !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value
  );
}
// JSON.parse can round malformed numeric literals before Number.isSafeInteger.
// Validate the original decimal fields, not just their parsed JavaScript values.
export function parseLedgerText(
  text: string,
  onAlternateDate?: () => void,
): Transaction[] {
  const parsed: unknown = JSON.parse(
    text,
    (key: string, value: unknown, context?: { source?: string }) => {
      if (value != null && ["pdate", "pdate2", "tdate2"].includes(key))
        onAlternateDate?.();
      if (key === "decimalMantissa" || key === "decimalPlaces") {
        if (typeof value !== "number")
          throw new Error("金額の整数表現が不正です。");
        if (context?.source === undefined)
          throw new Error(
            "金額を安全に検証できる新しいブラウザをお使いください。",
          );
        if (!/^-?(0|[1-9][0-9]*)$/.test(context.source))
          throw new Error("金額の整数表現が不正です。");
      }
      return value;
    },
  );
  return parseLedger(parsed);
}
export function parseLedger(input: unknown): Transaction[] {
  if (!Array.isArray(input))
    throw new Error(
      "hledger print -O json で出力した取引の配列を選んでください。",
    );
  let totalAbsolute = 0;
  return input
    .map((entry: unknown, index) => {
      if (
        !isRecord(entry) ||
        !validDate(entry.tdate) ||
        typeof entry.tdescription !== "string" ||
        !Array.isArray(entry.tpostings)
      )
        fail(index, "hledgerの取引形式が不正です。");
      const postings: Posting[] = [];
      for (const posting of entry.tpostings as unknown[]) {
        if (
          !isRecord(posting) ||
          typeof posting.paccount !== "string" ||
          !posting.paccount.trim() ||
          !Array.isArray(posting.pamount)
        )
          fail(index, "仕訳の形式が不正です。");
        // Only recognized virtual postings may be skipped.
        if (
          posting.preal === "VirtualPosting" ||
          posting.preal === "BalancedVirtualPosting"
        )
          continue;
        if (posting.preal !== "RealPosting" || posting.pamount.length === 0)
          fail(index, "仕訳の種類または金額が不正です。");
        let amount = 0;
        for (const item of posting.pamount as unknown[]) {
          const part = parseAmount(item, index);
          totalAbsolute += Math.abs(part);
          if (!Number.isSafeInteger(totalAbsolute))
            fail(index, "集計できる金額の上限を超えています。");
          amount += part;
        }
        postings.push({ account: posting.paccount, amount });
      }
      if (!postings.length) fail(index, "実仕訳がありません。");
      const expenses = postings.filter((p) => isExpense(p.account));
      const income = -postings
        .filter((p) => isIncome(p.account))
        .reduce((n, p) => n + p.amount, 0);
      const expense = expenses.reduce((n, p) => n + p.amount, 0);
      const description = entry.tdescription.trim() || "（取引先なし）";
      return {
        id: index,
        date: entry.tdate,
        description,
        merchant: normalizeMerchant(description),
        postings,
        sources: [
          ...new Set(
            postings.filter((p) => isSource(p.account)).map((p) => p.account),
          ),
        ],
        income: income || 0,
        expense,
        categories: [...new Set(expenses.map((p) => category(p.account)))],
        uncategorized:
          expenses.some((p) => category(p.account) === "uncategorized") ||
          postings.some((p) =>
            p.account.toLowerCase().startsWith("equity:unclassified-bank"),
          ),
      };
    })
    .sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
}
export function filterPeriod(
  rows: Transaction[],
  period: Period,
): Transaction[] {
  return rows.filter(
    (t) =>
      (!period.year || t.date.startsWith(period.year)) &&
      (!period.month || t.date.slice(5, 7) === period.month) &&
      (!period.source || t.sources.includes(period.source)),
  );
}
export function totals(rows: Transaction[]) {
  const income = rows.reduce((sum, t) => sum + t.income, 0);
  const expense = rows.reduce((sum, t) => sum + t.expense, 0);
  return {
    income,
    expense,
    net: income - expense,
    count: rows.length,
    uncategorized: rows.filter((t) => t.uncategorized).length,
  };
}
export function categories(rows: Transaction[]) {
  const values = new Map<string, number>();
  for (const t of rows)
    for (const p of t.postings) {
      if (!isExpense(p.account)) continue;
      const key = category(p.account);
      values.set(key, (values.get(key) ?? 0) + p.amount);
    }
  return [...values]
    .map(([key, amount]) => ({ key, name: categoryName(key), amount }))
    .sort((a, b) => b.amount - a.amount);
}
export function merchants(rows: Transaction[]): Merchant[] {
  const values = new Map<string, Merchant>();
  for (const t of rows) {
    if (!t.postings.some((p) => isExpense(p.account))) continue;
    const item = values.get(t.merchant) ?? {
      key: t.merchant,
      name: t.description,
      amount: 0,
      refunds: 0,
      count: 0,
    };
    item.amount += t.expense;
    item.refunds += t.postings
      .filter((p) => isExpense(p.account) && p.amount < 0)
      .reduce((n, p) => n - p.amount, 0);
    item.count += 1;
    values.set(t.merchant, item);
  }
  return [...values.values()].sort(
    (a, b) => b.amount - a.amount || a.name.localeCompare(b.name),
  );
}
export function monthly(
  rows: Transaction[],
  year: string,
  categoryKey = "",
  selectedMonth = "",
) {
  const years = year
    ? [year]
    : [...new Set(rows.map((t) => t.date.slice(0, 4)))].sort();
  const byMonth = new Map<string, Transaction[]>();
  for (const row of rows) {
    const key = row.date.slice(0, 7);
    const bucket = byMonth.get(key);
    if (bucket) bucket.push(row);
    else byMonth.set(key, [row]);
  }
  // Show missing months but never describe them as complete.
  return years.flatMap((y) =>
    Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, "0"))
      .filter((month) => !selectedMonth || selectedMonth === month)
      .map((month) => {
        const monthRows = byMonth.get(`${y}-${month}`) ?? [];
        const summary = totals(monthRows);
        const categoryAmount = categoryKey
          ? (categories(monthRows).find((c) => c.key === categoryKey)?.amount ??
            0)
          : summary.expense;
        return {
          label: years.length === 1 ? `${Number(month)}月` : `${y}/${month}`,
          month: `${y}-${month}`,
          income: summary.income,
          expense: summary.expense,
          net: summary.net,
          categoryAmount,
          count: monthRows.length,
        };
      }),
  );
}
/** Distinguish income and expense category keys even when they share a name. */
export function postingCategoryKey(account: string): string | undefined {
  if (isExpense(account)) return `expense:${category(account)}`;
  if (isIncome(account)) return `income:${category(account)}`;
}
export function transactionCategoryOptions(rows: Transaction[]) {
  const options = new Map<string, string>();
  for (const row of rows)
    for (const posting of row.postings) {
      const key = postingCategoryKey(posting.account);
      if (!key) continue;
      const group = category(posting.account);
      options.set(
        key,
        isExpense(posting.account)
          ? `支出 · ${categoryName(group)}`
          : `収入 · ${group}`,
      );
    }
  return [...options]
    .map(([key, label]) => ({ key, label }))
    .sort((a, b) => a.key.localeCompare(b.key));
}
export function matchesTransactionCategories(
  t: Transaction,
  selected: ReadonlySet<string> | null,
) {
  if (selected === null) return true;
  return t.postings.some((p) => {
    const key = postingCategoryKey(p.account);
    return key !== undefined && selected.has(key);
  });
}
export function selectedCategoryAmounts(
  t: Transaction,
  selected: ReadonlySet<string> | null,
) {
  let income = 0,
    expense = 0,
    hasExpense = false,
    hasIncome = false;
  for (const p of t.postings) {
    const key = postingCategoryKey(p.account);
    if (!key || (selected !== null && !selected.has(key))) continue;
    if (isExpense(p.account)) {
      expense += p.amount;
      hasExpense = true;
    } else {
      income -= p.amount;
      hasIncome = true;
    }
  }
  return { income, expense, hasExpense, hasIncome };
}
export function categoryExpense(t: Transaction, key: string) {
  return t.postings
    .filter((p) => isExpense(p.account) && category(p.account) === key)
    .reduce((total, p) => total + p.amount, 0);
}
export function transactionKind(t: Transaction) {
  const hasIncome = t.postings.some((p) => isIncome(p.account));
  if (hasIncome && t.postings.some((p) => isExpense(p.account)))
    return "収入・支出";
  if (hasIncome) return "収入";
  if (t.postings.some((p) => isExpense(p.account)))
    return t.expense < 0 ? "返金" : "支出";
  if (t.uncategorized) return "未分類";
  if (t.postings.some((p) => root(p.account) === "equity")) return "残高・調整";
  return "資金移動";
}

export function compactYen(n: number) {
  return Math.abs(n) >= 10000 ? `${Math.round(n / 1000) / 10}万` : formatYen(n);
}
