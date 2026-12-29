import { accountLabels } from "./account-label";
import { formatYen, type Transaction } from "./ledger";
import { monthKeys, within } from "./period";
import { type Display, type Query, selectRows, summarize } from "./query";
import { type Account, balances, cashFlow, defaultCash } from "./statements";

type Metric = Display["metric"];
export function isBalance(metric: Metric) {
  return (
    metric === "balance" || metric === "assets" || metric === "liabilities"
  );
}
export function isCash(metric: Metric) {
  return metric === "cash" || metric === "inflow" || metric === "outflow";
}
export function validGroup(metric: Metric, group: Display["group"]) {
  if (group === "month") return true;
  if (isBalance(metric) || isCash(metric))
    return group === "account" && metric !== "balance" && metric !== "cash";
  return group !== "account" && !(group === "category" && metric === "count");
}
function breakdown(entries: Account[]) {
  const label = accountLabels(entries.map((e) => e.name));
  return entries.map(({ name, amount }) => ({
    key: name,
    label: name ? label(name) : "配分不可（取引全体）",
    value: amount,
  }));
}
export function analyze(rows: Transaction[], query: Query, display: Display) {
  const { metric, group } = display;
  const { range } = query;
  const notes: string[] = [];
  if (isBalance(metric)) {
    const months = monthKeys(range);
    const bs = balances(rows, range.end, months);
    const key = metric === "balance" ? "net" : metric;
    const entries =
      key === "net"
        ? [...(bs.groups[0]?.entries ?? []), ...(bs.groups[1]?.entries ?? [])]
        : (bs.groups[key === "assets" ? 0 : 1]?.entries ?? []);
    const ids = new Set(entries.flatMap((entry) => entry.ids));
    const matches = rows.filter((t) => ids.has(t.id));
    const history = new Map(bs.history.map((m) => [m.month, m[key]]));
    const first = matches[0]?.date.slice(0, 7);
    const points =
      group === "account"
        ? breakdown(entries)
        : months.map((month) => ({
            key: month,
            label: month,
            value:
              first && month >= first ? (history.get(month) ?? null) : null,
          }));
    if (!bs.opening) notes.push("期首残高の仕訳を確認できません。");
    if (bs.unbalanced) notes.push("貸借が一致しない仕訳があります。");
    return {
      matches,
      selection: null,
      notes,
      points,
      count: matches.length,
      parts:
        metric === "balance"
          ? [
              { label: "資産", value: bs.assets },
              { label: "負債", value: bs.liabilities },
            ]
          : [],
      total: first ? bs[key] : null,
    };
  }
  if (isCash(metric)) {
    const current = within(rows, range);
    const scope = query.sources ?? [
      ...new Set(rows.flatMap((t) => t.sources.filter(defaultCash))),
    ];
    const flow = cashFlow(current, scope);
    const entries =
      metric === "inflow"
        ? flow.inflows
        : metric === "outflow"
          ? flow.outflows
          : [...flow.inflows, ...flow.outflows];
    const ids = new Set(entries.flatMap((entry) => entry.ids));
    if (metric === "cash") {
      for (const id of flow.zero.ids) ids.add(id);
      for (const id of flow.transfers.ids) ids.add(id);
    }
    const matches = current.filter((t) => ids.has(t.id));
    const history = new Map(flow.history.map((m) => [m.month, m]));
    const points =
      group === "account"
        ? breakdown(entries)
        : monthKeys(range).map((month) => {
            const m = history.get(month);
            const value = m?.ids.some((id) => ids.has(id))
              ? metric === "cash"
                ? m.inflow - m.outflow
                : m[metric]
              : null;
            return { key: month, label: month, value };
          });
    if (!scope.length) notes.push("対象口座なし");
    if (flow.opening.ids.length)
      notes.push(`期首残高 ${formatYen(flow.opening.amount)} を除外`);
    if (flow.mixed.ids.length) notes.push("期首残高と分離できない取引を除外");
    if (flow.transfers.ids.length) notes.push("対象口座間の振替は増減ゼロ");
    return {
      matches,
      selection: null,
      notes,
      points,
      count: matches.length,
      parts:
        metric === "cash"
          ? [
              { label: "入金", value: flow.inflow },
              { label: "出金", value: flow.outflow },
            ]
          : [],
      total: matches.length ? flow[metric === "cash" ? "net" : metric] : null,
    };
  }
  const selected = selectRows(rows, query);
  return { ...selected, ...summarize(selected, range, display), notes };
}
