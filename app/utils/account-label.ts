import { shallowRef } from "vue";
import { aliases } from "./aliases";

const labels = new Map<string, string>([
  ["assets", "資産"],
  ["assets:bank", "預金"],
  ["assets:investments", "投資資産"],
  ["assets:transfers", "振替"],
  ["assets:cash", "現金"],
  ["assets:receivables", "未収金"],
  ["liabilities", "負債"],
  ["liabilities:cards", "クレジットカード"],
  ["liabilities:loans", "借入金"],
  ["liabilities:payables", "未払金"],
  ["equity", "資本"],
  ["equity:opening-balances", "期首残高"],
  ["equity:opening-balance", "期首残高"],
  ["equity:investment-valuation", "投資評価額調整"],
  ["equity:investment-cost-adjustment", "投資取得原価調整"],
  ["income", "収入"],
  ["income:salary", "給与"],
  ["income:bonus", "賞与"],
  ["income:dividends", "配当"],
  ["income:interest", "利息"],
  ["income:reimbursements", "精算・払戻"],
  ["income:rewards", "ポイント・還元"],
  ["income:pension", "年金"],
  ["income:other", "その他"],
  ["income:uncategorized", "未分類"],
  ["expenses", "支出"],
  ["expenses:food", "食費"],
  ["expenses:housing", "住居費"],
  ["expenses:utilities", "水道光熱費"],
  ["expenses:communications", "通信費"],
  ["expenses:household", "日用品費"],
  ["expenses:transport", "交通費"],
  ["expenses:car", "車関連費"],
  ["expenses:health", "医療費"],
  ["expenses:entertainment", "娯楽費"],
  ["expenses:clothing-beauty", "衣服・美容費"],
  ["expenses:insurance-taxes", "保険・税金"],
  ["expenses:convenience", "コンビニ"],
  ["expenses:shopping", "ショッピング"],
  ["expenses:cash", "現金支出"],
  ["expenses:other", "その他"],
  ["expenses:uncategorized", "未分類"],
  ["expenses:education", "教育費"],
  ["expenses:travel", "旅行費"],
  ["expenses:gifts", "贈答費"],
]);

export function standardName(path: string) {
  return labels.get(path);
}

export function editableName(path: string) {
  return aliases.names.get(path) ?? standardName(path) ?? "";
}

export function setAlias(path: string, value: string) {
  const name = value.trim();
  if (name && name !== standardName(path)) aliases.names.set(path, name);
  else aliases.names.delete(path);
}

export function accountPaths(accounts: Iterable<string>) {
  const paths = new Set<string>();
  for (const account of accounts) {
    let path = account;
    while (!paths.has(path)) {
      paths.add(path);
      const end = path.lastIndexOf(":");
      if (end < 0) break;
      path = path.slice(0, end);
    }
  }
  return paths;
}

// Aggregates can combine differently spelled paths. Only apply an alias
// when the normalized key identifies one original path in the active ledger.
const originals = shallowRef(new Map<string, string | null>());
export function indexCategories(paths: Iterable<string>) {
  const index = new Map<string, string | null>();
  for (const path of paths) {
    const [root, group, tail] = path.toLowerCase().split(":");
    if (tail !== undefined) continue;
    const flow =
      root === "expenses" || root === "expense"
        ? "expenses"
        : root === "income" || root === "revenue"
          ? "income"
          : null;
    if (!flow) continue;
    const key = group === undefined ? flow : `${flow}:${group}`;
    index.set(key, index.has(key) && index.get(key) !== path ? null : path);
  }
  originals.value = index;
}

function categoryPart(key: string) {
  const path = originals.value.has(key) ? originals.value.get(key) : key;
  const raw = (path ?? key).split(":").at(-1) ?? key;
  if (!aliases.enabled) return raw;
  return (path && aliases.names.get(path)) ?? labels.get(key) ?? raw;
}
export function categoryName(key: string, flow: "income" | "expense") {
  return categoryPart(flow === "income" ? `income:${key}` : `expenses:${key}`);
}
export function flowPrefix(key: string) {
  return (
    categoryPart(key.startsWith("income:") ? "income" : "expenses") +
    (aliases.enabled ? " · " : ":")
  );
}

// Resolve conflicts within the displayed list, never across unrelated reports.
export function distinctLabels(
  keys: Iterable<string>,
  display: (key: string) => string,
  qualifier: (key: string) => string = (key) => key,
  original: (key: string, part: string) => boolean = () => false,
) {
  const result = new Map<string, string>();
  const counts = new Map<string, number>();
  for (const key of new Set(keys)) {
    const label = display(key);
    result.set(key, label);
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  const used = new Set(counts.keys());
  const kept = new Set<string>();
  for (const [key, label] of result) {
    if (counts.get(label) === 1) continue;
    const part = qualifier(key);
    // Prefer the original spelling when it is already visible.
    if (!kept.has(label) && (key === label || original(key, part))) {
      kept.add(label);
      continue;
    }
    let candidate = `${label}（${part}）`;
    if (used.has(candidate)) candidate = `${label}（${key}）`;
    while (used.has(candidate)) candidate = `「${candidate}」`;
    result.set(key, candidate);
    used.add(candidate);
  }
  return (key: string) => result.get(key) ?? display(key);
}

function parts(account: string, omitRoot: boolean) {
  if (!aliases.enabled) return [account];
  const segments = account.split(":");
  let path = "";
  let mapped = false;
  const names = segments.map((segment, index) => {
    path = index ? `${path}:${segment}` : segment;
    const name = aliases.names.get(path) ?? standardName(path);
    if (name) mapped = true;
    return name ?? segment;
  });
  if (!mapped) return [account];
  return omitRoot && names.length > 1 ? names.slice(1) : names;
}
export function accountPrefix(account: string, omitRoot = false) {
  const parents = parts(account, omitRoot).slice(0, -1);
  return parents.length ? `${parents.join(" · ")} · ` : "";
}
export function accountLabel(account: string, omitRoot = false) {
  return parts(account, omitRoot).join(" · ");
}

export function accountLabels(accounts: Iterable<string>, omitRoot = false) {
  return distinctLabels(
    accounts,
    (key) => accountLabel(key, omitRoot),
    (key) => key.split(":")[1] || key,
    (key, part) => parts(key, omitRoot).includes(part),
  );
}
