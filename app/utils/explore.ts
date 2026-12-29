import { accountLabel, accountLabels, accountPaths } from "./account-label";
import { isExpense, isIncome, isSource, type Transaction } from "./ledger";
import { monthKeys, type Range, rangeLabel } from "./period";
import { matchesSearchTerms } from "./search";
import { cashFlow, defaultCash, isOpening } from "./statements";

export const methods = {
  sum: "合計",
  count: "取引件数",
  running: "累積合計",
  cash: "入出金差",
  inflow: "入金のみ",
  outflow: "出金のみ",
};
export const groupOptions = {
  none: "なし",
  month: "月別",
  category: "科目別（第2階層）",
  account: "科目別（全階層）",
  merchant: "取引先別",
};
export const chartOptions = {
  bar: "棒",
  line: "折れ線",
  pie: "構成比",
  table: "表",
  number: "数値",
};
export type Chart = keyof typeof chartOptions;
export type Target =
  | "all"
  | "food"
  | "expense"
  | "income"
  | "net"
  | "assets"
  | "liabilities"
  | "balance"
  | "cash";
export const subgroups = {
  none: "なし",
  root: "科目区分（収入・支出など）",
  category: "科目別（第2階層）",
  account: "勘定科目・口座（全階層）",
  merchant: "取引先別",
};
export type Subgroup = keyof typeof subgroups;
export type Drill = { key?: string; series?: string };
export type Criteria = {
  subgroup: Subgroup;
  accounts: Target | string[];
  merchants: string[];
  min?: number;
  max?: number;
  terms: string[];
  sources: string[];
  unclassified: boolean;
  reverse: boolean;
  method: keyof typeof methods;
  group: keyof typeof groupOptions;
};
export type Scope = Omit<Criteria, "group" | "subgroup">;
export type Line = { id: string; name: string; visible: boolean; scope: Scope };
export type Formula = {
  id: string;
  name: string;
  visible: boolean;
  left: string;
  right: string;
  op: "difference" | "add" | "ratio" | "savings";
};
export type Definition = {
  lines: Line[];
  formulas: Formula[];
  group: Criteria["group"];
  subgroup: Subgroup;
  chart: Chart;
  name: string;
  orientation: "auto" | "vertical" | "horizontal";
  stacked: boolean;
  width: 1 | 2 | 3;
};
export function sourceLine(id: string, target: Target = "expense"): Line {
  const method =
    target === "all"
      ? "count"
      : target === "cash"
        ? "cash"
        : ["assets", "liabilities", "balance"].includes(target)
          ? "running"
          : "sum";
  return {
    id,
    name: "",
    visible: true,
    scope: {
      accounts: target,
      method,
      reverse: ["net", "income", "liabilities"].includes(target),
      merchants: [],
      sources: [],
      terms: [],
      unclassified: false,
    },
  };
}
export function criteria(
  scope: Scope,
  { group, subgroup }: Pick<Definition, "group" | "subgroup">,
): Criteria {
  return { ...scope, group, subgroup };
}
export function preset(
  target: Target,
  group: Definition["group"] = "month",
  chart: Chart = "bar",
): Definition {
  return {
    lines: [sourceLine("A", target)],
    formulas: [],
    group,
    subgroup: "none",
    chart,
    name: "",
    orientation: "auto",
    stacked: false,
    width: 1,
  };
}
export function copyDefinition({
  lines,
  formulas,
  group,
  subgroup,
  name,
  width,
  orientation,
  stacked,
  chart,
}: Definition): Definition {
  return {
    name,
    width,
    orientation,
    stacked,
    chart,
    group,
    subgroup,
    formulas: formulas.map((f) => ({ ...f })),
    lines: lines.map(({ scope, ...line }) => ({
      ...line,
      scope: {
        ...scope,
        accounts: Array.isArray(scope.accounts)
          ? [...scope.accounts]
          : scope.accounts,
        merchants: [...scope.merchants],
        sources: [...scope.sources],
        terms: [...scope.terms],
      },
    })),
  };
}
export function paths(rows: Transaction[]) {
  return [
    ...accountPaths(rows.flatMap((t) => t.postings.map((p) => p.account))),
  ].sort();
}
export function targets(accounts: Criteria["accounts"], options: string[]) {
  if (Array.isArray(accounts)) return accounts;
  return options.filter((path) => {
    const depth = path.split(":").length;
    if (accounts === "food")
      return (
        depth === 2 && isExpense(path) && path.toLowerCase().endsWith(":food")
      );
    if (accounts === "cash") return depth === 2 && defaultCash(path);
    if (depth !== 1) return false;
    switch (accounts) {
      case "all":
        return true;
      case "income":
        return isIncome(path);
      case "expense":
        return isExpense(path);
      case "net":
        return isIncome(path) || isExpense(path);
      case "assets":
        return /^assets?$/i.test(path);
      case "liabilities":
        return /^liabilit(y|ies)$/i.test(path);
      case "balance":
        return isSource(path);
      default:
        return false;
    }
  });
}
export const isFlow = (method: Criteria["method"]) =>
  method === "cash" || method === "inflow" || method === "outflow";
export function comparison(op?: "difference" | "savings") {
  const item = preset("income");
  item.lines.push(sourceLine("B", "expense"));
  item.width = 2;
  if (op) {
    for (const line of item.lines) line.visible = false;
    item.formulas.push({
      id: "C",
      name: op === "difference" ? "差引収支" : "貯蓄率",
      visible: true,
      op,
      left: "A",
      right: "B",
    });
  }
  return item;
}
export function subgroupReason(q: Criteria, axis: Subgroup) {
  if (axis === "none") return "";
  if (q.group !== "month") return "サブグループ化は月別のときに利用できます。";
  if (axis === "merchant") return "";
  return groupReason(q, "account");
}
export function groupReason(q: Criteria, group: Criteria["group"]) {
  if (group !== "category" && group !== "account") return "";
  if (q.method === "count")
    return "複数科目を含む取引の重複を防ぐため科目別は選べません。";
  if (isFlow(q.method))
    return "対象口座をまとめて振替を除くため、科目別は選べません。";
  return "";
}
type Point = { key: string; label: string; value: number | null };
export function chartReason(q: Criteria, chart: Chart, points: Point[]) {
  if (q.subgroup !== "none" && (chart === "line" || chart === "pie"))
    return "複数の項目は棒・表・数値で表示できます。";
  if (chart === "number") return "";
  if (q.group === "none")
    return "グループを選択するとグラフや表を表示できます。";
  if (chart === "line" && q.group !== "month")
    return "折れ線は月別で利用できます。";
  if (chart === "pie") {
    if (q.method === "running" && q.group === "month")
      return "各月末の残高は合算できません。";
    if (
      !points.some((p) => (p.value ?? 0) > 0) ||
      points.some((p) => (p.value ?? 0) < 0)
    )
      return "構成比は負の値がなく合計が正のときに表示できます。";
  }
  return "";
}
const names = {
  all: "全取引",
  food: "食費",
  expense: "支出",
  income: "収入",
  net: "差引収支",
  assets: "資産",
  liabilities: "負債",
  balance: "純資産",
  cash: "現預金",
};
export function lineName({ scope: q, name }: Line) {
  if (name.trim()) return name.trim();
  let target = Array.isArray(q.accounts)
    ? q.accounts.map((a) => accountLabel(a)).join("・") || "対象なし"
    : names[q.accounts];
  if (q.accounts === "net" && (!q.reverse || q.method !== "sum"))
    target = "収入・支出";
  if (q.accounts === "balance" && (q.reverse || q.method !== "running"))
    target = "資産・負債";
  return target;
}
export function title(q: Definition) {
  if (q.name.trim()) return q.name.trim();
  const names = [
    ...q.lines.filter((l) => l.visible).map(lineName),
    ...q.formulas
      .filter((f) => f.visible)
      .map((f) => f.name.trim() || "計算式"),
  ];
  return [
    names.join("・") || "表示する項目なし",
    q.group === "none" ? "" : groupOptions[q.group],
    q.subgroup === "none" ? "" : subgroups[q.subgroup],
  ]
    .filter(Boolean)
    .join(" · ");
}
type Entry = { row: Transaction; amount: number; account: string };
function matchesPath(account: string, selection: Set<string>) {
  let path = account;
  while (path) {
    if (selection.has(path)) return true;
    const end = path.lastIndexOf(":");
    if (end < 0) return false;
    path = path.slice(0, end);
  }
  return false;
}
export function runQuery(
  rows: Transaction[],
  range: Range,
  q: Criteria,
  options = paths(rows),
) {
  const running = q.method === "running";
  const flow = isFlow(q.method);
  const selected = new Set(
    flow && q.accounts === "all" ? [] : targets(q.accounts, options),
  );
  const merchants = new Set(q.merchants);
  const sources = new Set(q.sources);
  const notes: string[] = [];
  const accepts = (n: number) =>
    (q.min === undefined || Math.abs(n) >= q.min) &&
    (q.max === undefined || Math.abs(n) <= q.max);
  const base = rows.filter((t) => {
    const month = t.date.slice(0, 7);
    return (
      month <= range.end &&
      (running || month >= range.start) &&
      (!merchants.size || merchants.has(t.merchant)) &&
      (!sources.size || t.sources.some((a) => sources.has(a))) &&
      (!q.unclassified || t.uncategorized) &&
      (!q.terms.length || matchesSearchTerms(t.description, q.terms, "all"))
    );
  });
  const entries: Entry[] = [];
  if (flow) {
    // Classify the complete transaction before applying amount bounds to its net movement.
    const scope = options.filter((path) => matchesPath(path, selected));
    const cf = cashFlow(base, scope);
    const ids = new Set(
      (q.method === "inflow"
        ? cf.inflows
        : q.method === "outflow"
          ? cf.outflows
          : [...cf.inflows, ...cf.outflows]
      ).flatMap((a) => a.ids),
    );
    if (q.method === "cash") {
      for (const id of cf.transfers.ids) ids.add(id);
      for (const id of cf.zero.ids) ids.add(id);
    }
    for (const row of base) {
      if (!ids.has(row.id)) continue;
      const delta = row.postings.reduce(
        (sum, p) => sum + (matchesPath(p.account, selected) ? p.amount : 0),
        0,
      );
      if (accepts(delta))
        entries.push({
          row,
          account: "",
          amount: q.method === "outflow" ? -delta : delta,
        });
    }
    if (cf.opening.ids.length) notes.push("期首残高を除外");
    if (cf.mixed.ids.length) notes.push("期首残高と分離できない取引を除外");
    if (cf.transfers.ids.length) notes.push("対象内振替は増減ゼロ");
  } else {
    for (const row of base) {
      let counted = false;
      for (const p of row.postings) {
        if (!matchesPath(p.account, selected) || !accepts(p.amount)) continue;
        entries.push({
          row,
          account: p.account,
          amount:
            q.method === "count"
              ? Number(!counted)
              : q.reverse
                ? -p.amount
                : p.amount,
        });
        counted = true;
      }
    }
    if (
      running &&
      !base.some((t) => t.postings.some((p) => isOpening(p.account)))
    )
      notes.push("期首残高の仕訳を確認できません。");
  }
  const keyOf = ({ row, account }: Entry) => {
    switch (q.group) {
      case "none":
        return "";
      case "month":
        return row.date.slice(0, 7);
      case "merchant":
        return row.merchant;
      case "account":
        return account;
      case "category":
        return account.split(":").slice(0, 2).join(":");
    }
  };
  function seriesKey({ account, row }: Entry) {
    switch (q.subgroup) {
      case "root":
        return account.split(":")[0] ?? account;
      case "category":
        return account.split(":").slice(0, 2).join(":");
      case "account":
        return account;
      case "merchant":
        return row.merchant;
      case "none":
        return "";
    }
  }
  const breakdown = new Map<string, Map<string, number>>();
  const seriesLabels = new Map<string, string>();
  const sums = new Map<string, number>();
  const labels = new Map<string, string>();
  let total = 0,
    carry: number | null = null;
  for (const e of entries) {
    total += e.amount;
    const key = keyOf(e);
    if (q.subgroup !== "none") {
      const id = seriesKey(e);
      if (q.subgroup === "merchant" && !seriesLabels.has(id))
        seriesLabels.set(id, e.row.description);
      const values = breakdown.get(id) ?? new Map<string, number>();
      // Fold all earlier entries into one opening bucket per series.
      const bucket = key < range.start ? "" : key;
      values.set(bucket, (values.get(bucket) ?? 0) + e.amount);
      breakdown.set(id, values);
    }
    if (running && q.group === "month" && key < range.start) {
      carry = (carry ?? 0) + e.amount;
      continue;
    }
    sums.set(key, (sums.get(key) ?? 0) + e.amount);
    if (q.group === "merchant" && !labels.has(key))
      labels.set(key, e.row.description);
  }
  const label = accountLabels(sums.keys());
  const points: Point[] =
    q.group === "none"
      ? []
      : q.group === "month"
        ? monthKeys(range).map((key) => {
            const value = sums.get(key) ?? null;
            if (running && value !== null) carry = (carry ?? 0) + value;
            return { key, label: key, value: running ? carry : value };
          })
        : [...sums]
            .sort((a, b) => b[1] - a[1])
            .map(([key, value]) => ({
              key,
              label: labels.get(key) || label(key) || "名称なし",
              value,
            }));
  const seriesName = accountLabels(breakdown.keys());
  const series = Array.from(breakdown, ([key, buckets]) => {
    let balance = buckets.get("") ?? null;
    const values = points.map((point) => {
      const value = buckets.get(point.key) ?? null;
      if (!running) return value;
      if (value !== null) balance = (balance ?? 0) + value;
      return balance;
    });
    return {
      key,
      label: seriesLabels.get(key) || seriesName(key) || "名称なし",
      values,
    };
  });
  function details(key?: string, axis?: string) {
    const grouped = new Map<
      number,
      { row: Transaction; amount: number; accounts: Set<string> }
    >();
    for (const entry of entries) {
      if (axis !== undefined && seriesKey(entry) !== axis) continue;
      if (
        key !== undefined &&
        (running && q.group === "month"
          ? keyOf(entry) > key
          : keyOf(entry) !== key)
      )
        continue;
      const item = grouped.get(entry.row.id) ?? {
        row: entry.row,
        amount: 0,
        accounts: new Set<string>(),
      };
      item.amount += entry.amount;
      if (entry.account) item.accounts.add(entry.account);
      else
        for (const p of entry.row.postings)
          if (matchesPath(p.account, selected)) item.accounts.add(p.account);
      grouped.set(entry.row.id, item);
    }
    return [...grouped.values()].reverse();
  }
  return {
    total: entries.length ? total : null,
    points,
    series,
    notes,
    details,
  };
}
export function conditionLabel(q: Criteria, range: Range, options: string[]) {
  return [
    rangeLabel(range),
    methods[q.method],
    groupOptions[q.group],
    q.subgroup === "none" ? "" : subgroups[q.subgroup],
    q.accounts === "all"
      ? "すべての勘定科目"
      : targets(q.accounts, options)
          .map((a) => accountLabel(a))
          .join("、") || "対象なし",
    ...q.merchants,
    ...q.terms,
    q.min !== undefined ? `${q.min}円以上` : "",
    q.max !== undefined ? `${q.max}円以下` : "",
    q.reverse && (q.method === "sum" || q.method === "running")
      ? "貸方を正"
      : "",
    ...q.sources.map((a) => accountLabel(a)),
    q.unclassified ? "未分類" : "",
  ]
    .filter(Boolean)
    .join(" / ");
}
