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

// Group keys are already normalized by the ledger. Never use labels as IDs.
export function categoryName(key: string, flow: "income" | "expense") {
  return (
    labels.get(flow === "income" ? `income:${key}` : `expenses:${key}`) ?? key
  );
}

// Resolve conflicts within the displayed list, never across unrelated reports.
export function distinctLabels(
  keys: Iterable<string>,
  display: (key: string) => string,
  qualifier: (key: string) => string = (key) => key,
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
    if (
      !kept.has(label) &&
      (key === label || label.split(" · ").includes(part))
    ) {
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

export function accountLabel(account: string, omitRoot = false) {
  const [root, group, ...tail] = account.split(":");
  const title = labels.get(root ?? "");
  if (!title) return account;
  if (group === undefined) return title;
  const parts = [labels.get(`${root}:${group}`) ?? group, ...tail];
  if (!omitRoot) parts.unshift(title);
  return parts.join(" · ");
}

export function accountLabels(accounts: Iterable<string>, omitRoot = false) {
  return distinctLabels(
    accounts,
    (key) => accountLabel(key, omitRoot),
    (key) => key.split(":")[1] || key,
  );
}
