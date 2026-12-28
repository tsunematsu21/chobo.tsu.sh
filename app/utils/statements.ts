import {
  category,
  isExpense,
  isIncome,
  type Posting,
  type Transaction,
} from "./ledger";

export type Detail = {
  name: string;
  ids: number[];
  month?: string;
  categoryKeys?: string[];
};
export type Account = Detail & { amount: number };
type Accounts = Map<string, Account>;

function add(accounts: Accounts, name: string, amount: number, id: number) {
  const entry = accounts.get(name) ?? { name, amount: 0, ids: [] };
  entry.amount += amount;
  if (entry.ids.at(-1) !== id) entry.ids.push(id);
  accounts.set(name, entry);
}
const sum = (entries: Account[]) => entries.reduce((n, a) => n + a.amount, 0);
const sorted = (accounts: Accounts) =>
  [...accounts.values()].sort(
    (a, b) => Math.abs(b.amount) - Math.abs(a.amount),
  );

export function incomeAccounts(rows: Transaction[]) {
  const accounts: Accounts = new Map();
  for (const t of rows) {
    for (const p of t.postings) {
      if (isIncome(p.account)) add(accounts, p.account, -p.amount, t.id);
    }
  }
  return sorted(accounts);
}

export function expenseAccounts(rows: Transaction[]) {
  const accounts: Accounts = new Map();
  for (const t of rows) {
    for (const p of t.postings) {
      if (isExpense(p.account)) add(accounts, p.account, p.amount, t.id);
    }
  }
  return sorted(accounts);
}

export type AccountGroup = {
  key: string;
  amount: number;
  ids: number[];
  accounts: Account[];
};

/** Use the same top-level categories as the expense report without losing leaf accounts. */
export function accountGroups(entries: Account[]): AccountGroup[] {
  const groups = new Map<string, AccountGroup>();
  for (const entry of entries) {
    const key = category(entry.name);
    const group = groups.get(key) ?? { key, amount: 0, ids: [], accounts: [] };
    group.amount += entry.amount;
    for (const id of entry.ids) group.ids.push(id);
    group.accounts.push(entry);
    groups.set(key, group);
  }
  return [...groups.values()]
    .map((group) => ({ ...group, ids: [...new Set(group.ids)] }))
    .sort((a, b) => b.amount - a.amount);
}

export type CategoryMerchant = Detail & {
  key: string;
  amount: number;
  count: number;
};

/** Group only matching postings, rather than the whole transaction, once per merchant and category. */
export function categoryMerchants(rows: Transaction[], expense: boolean) {
  const groups = new Map<string, Map<string, CategoryMerchant>>();
  for (const t of rows) {
    const amounts = new Map<string, number>();
    for (const p of t.postings) {
      if (!(expense ? isExpense(p.account) : isIncome(p.account))) continue;
      const key = category(p.account);
      amounts.set(
        key,
        (amounts.get(key) ?? 0) + (expense ? p.amount : -p.amount),
      );
    }
    for (const [key, amount] of amounts) {
      const merchants = groups.get(key) ?? new Map<string, CategoryMerchant>();
      const item = merchants.get(t.merchant) ?? {
        key: t.merchant,
        name: t.description,
        amount: 0,
        count: 0,
        ids: [],
      };
      item.amount += amount;
      item.count++;
      item.ids.push(t.id);
      merchants.set(t.merchant, item);
      groups.set(key, merchants);
    }
  }
  return new Map(
    [...groups].map(([key, entries]) => [
      key,
      [...entries.values()].sort(
        (a, b) => b.amount - a.amount || a.name.localeCompare(b.name),
      ),
    ]),
  );
}

/** Account entries already identify the exact included transactions. Preserve each report's sign and allocation rules. */
export function statementMerchants(
  entry: Account,
  rows: ReadonlyMap<number, Transaction>,
  kind: "balance" | "cash",
  selected: ReadonlySet<string>,
): CategoryMerchant[] {
  const merchants = new Map<string, CategoryMerchant>();
  for (const id of entry.ids) {
    const t = rows.get(id);
    if (!t) continue;
    const amount = t.postings.reduce((sum, p) => {
      if (kind === "cash" && !entry.name)
        return sum + (selected.has(p.account) ? p.amount : 0);
      return sum + (p.account === entry.name ? p.amount : 0);
    }, 0);
    const group = balanceGroup(entry.name);
    const value =
      kind === "cash"
        ? Math.abs(amount)
        : group === "assets" || group === "other"
          ? amount
          : -amount;
    const item = merchants.get(t.merchant) ?? {
      key: t.merchant,
      name: t.description,
      amount: 0,
      count: 0,
      ids: [],
    };
    item.amount += value;
    item.count++;
    item.ids.push(id);
    merchants.set(t.merchant, item);
  }
  return [...merchants.values()].sort(
    (a, b) =>
      Math.abs(b.amount) - Math.abs(a.amount) || a.name.localeCompare(b.name),
  );
}

export function shares(entries: { amount: number }[]) {
  const total = entries.reduce((n, a) => n + a.amount, 0);
  if (total <= 0 || entries.some((a) => a.amount < 0)) return null;
  return entries.map((a) => ((a.amount / total) * 100).toFixed(1));
}

function balanceGroup(account: string) {
  if (/^assets?(?::|$)/i.test(account)) return "assets";
  if (/^liabilit(?:y|ies)(?::|$)/i.test(account)) return "liabilities";
  if (/^equity(?::|$)/i.test(account)) return "equity";
  if (isIncome(account) || isExpense(account)) return "result";
  return "other";
}

export const isOpening = (account: string) =>
  /^equity:opening-balances?(?::|$)/i.test(account);
export const defaultCash = (account: string) =>
  /^assets?:(?:bank|cash)(?::|$)/i.test(account);

export function balances(rows: Transaction[], end: string, months: string[]) {
  const groups: Record<ReturnType<typeof balanceGroup>, Accounts> = {
    assets: new Map(),
    liabilities: new Map(),
    equity: new Map(),
    result: new Map(),
    other: new Map(),
  };
  const history = [];
  let assets = 0;
  let liabilities = 0;
  let index = 0;
  let opening = false;
  let unbalanced = false;
  // Parsed transactions are in date order. Carry earlier postings into each snapshot.
  for (const month of [...new Set([...months, end])].sort()) {
    if (month > end) break;
    while (index < rows.length) {
      const t = rows[index];
      if (!t) break;
      if (t.date.slice(0, 7) > month) break;
      index++;
      if (t.postings.reduce((n, p) => n + p.amount, 0)) unbalanced = true;
      for (const p of t.postings) {
        const group = balanceGroup(p.account);
        const amount =
          group === "assets" || group === "other" ? p.amount : -p.amount;
        if (group === "assets") assets += amount;
        if (group === "liabilities") liabilities += amount;
        if (isOpening(p.account)) opening = true;
        add(groups[group], p.account, amount, t.id);
      }
    }
    if (index)
      history.push({ month, assets, liabilities, net: assets - liabilities });
  }
  const equity = sorted(groups.equity);
  const result = sorted(groups.result);
  return {
    count: index,
    opening,
    unbalanced,
    history,
    assets,
    liabilities,
    net: assets - liabilities,
    equity: sum(equity),
    result: sum(result),
    groups: [
      { name: "資産", entries: sorted(groups.assets) },
      { name: "負債", entries: sorted(groups.liabilities) },
      { name: "純資産の内訳 · 資本", entries: equity },
      { name: "累積収支 · 収入は正、支出は負", entries: result },
      { name: "その他の科目 · 仕訳の符号", entries: sorted(groups.other) },
    ],
  };
}

function counterparts(postings: Posting[], change: number) {
  const byAccount = new Map<string, number>();
  for (const p of postings) {
    byAccount.set(p.account, (byAccount.get(p.account) ?? 0) - p.amount);
  }
  const parts = [...byAccount].filter(([, amount]) => amount !== 0);
  if (
    parts.some(([, amount]) => Math.sign(amount) !== Math.sign(change)) ||
    parts.reduce((n, [, amount]) => n + amount, 0) !== change
  )
    return null;
  return parts;
}

export function cashFlow(rows: Transaction[], selected: string[]) {
  const scope = new Set(selected);
  const incoming: Accounts = new Map();
  const outgoing: Accounts = new Map();
  const history = new Map<
    string,
    {
      month: string;
      inflow: number;
      outflow: number;
      ids: number[];
    }
  >();
  const opening: Account = { name: "期首残高", amount: 0, ids: [] };
  const zero: Detail = { name: "差引ゼロの混合取引", ids: [] };
  const transfers: Detail = { name: "対象内の振替", ids: [] };
  const mixed: Detail = { name: "期首残高を含む混合取引（分離不可）", ids: [] };
  let mixedChange = 0;
  for (const t of rows) {
    const cash = t.postings.filter((p) => scope.has(p.account));
    if (!cash.length) continue;
    const change = cash.reduce((n, p) => n + p.amount, 0);
    const other = t.postings.filter((p) => !scope.has(p.account) && p.amount);
    const month = t.date.slice(0, 7);
    const bucket = history.get(month) ?? {
      month,
      inflow: 0,
      outflow: 0,
      ids: [],
    };
    history.set(month, bucket);
    bucket.ids.push(t.id);
    if (other.some((p) => isOpening(p.account))) {
      if (
        other.every((p) => isOpening(p.account)) &&
        other.reduce((n, p) => n + p.amount, 0) === -change
      ) {
        opening.amount += change;
        opening.ids.push(t.id);
      } else {
        mixed.ids.push(t.id);
        mixedChange += change;
      }
      continue;
    }
    if (!change) {
      if (!other.length && cash.some((p) => p.amount)) transfers.ids.push(t.id);
      else zero.ids.push(t.id);
      continue;
    }
    const accounts = change > 0 ? incoming : outgoing;
    if (change > 0) bucket.inflow += change;
    else bucket.outflow -= change;
    const parts = counterparts(other, change);
    if (!parts) add(accounts, "", Math.abs(change), t.id);
    else
      for (const [name, amount] of parts)
        add(accounts, name, Math.abs(amount), t.id);
  }
  const inflows = sorted(incoming);
  const outflows = sorted(outgoing);
  const inflow = sum(inflows);
  const outflow = sum(outflows);
  return {
    inflows,
    outflows,
    inflow,
    outflow,
    net: inflow - outflow,
    opening,
    transfers,
    zero,
    change: inflow - outflow + opening.amount + mixedChange,
    mixed,
    mixedChange,
    history: [...history.values()],
  };
}
