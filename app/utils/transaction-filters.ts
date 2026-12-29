import { accountLabel } from "./account-label";
import { type Scope, sourceLine } from "./explore";
import { type Range, rangeLabel } from "./period";

export type FilterField =
  | "period"
  | "accounts"
  | "merchants"
  | "minMax"
  | "terms"
  | "sources"
  | "unclassified";

export const filterLabels = {
  period: "期間",
  accounts: "勘定科目",
  merchants: "取引先",
  minMax: "金額",
  terms: "摘要",
  sources: "支払・入金元",
  unclassified: "分類",
} satisfies Record<FilterField, string>;

export type ActiveFilter = {
  field: FilterField;
  label: string;
  value: string;
  fullValue: string;
};

function groupValue(field: FilterField, values: string[]): ActiveFilter[] {
  const first = values[0];
  if (first === undefined) return [];
  return [
    {
      field,
      label: filterLabels[field],
      value: values.length === 1 ? first : `${first} ＋${values.length - 1}件`,
      fullValue: values.join("、"),
    },
  ];
}

export function activeTransactionFilters(
  scope: Scope,
  period: Range,
  merchantLabel: (key: string) => string,
): ActiveFilter[] {
  const amount = [
    scope.min !== undefined ? `${scope.min.toLocaleString("ja-JP")}円以上` : "",
    scope.max !== undefined ? `${scope.max.toLocaleString("ja-JP")}円以下` : "",
  ].filter(Boolean);
  return [
    ...(!period.all ? groupValue("period", [rangeLabel(period)]) : []),
    ...groupValue(
      "accounts",
      Array.isArray(scope.accounts)
        ? scope.accounts.map((a) => accountLabel(a))
        : scope.accounts === "all"
          ? []
          : [scope.accounts],
    ),
    ...groupValue("merchants", scope.merchants.map(merchantLabel)),
    ...groupValue("minMax", amount.length ? [amount.join("・")] : []),
    ...groupValue("terms", scope.terms),
    ...groupValue(
      "sources",
      scope.sources.map((a) => accountLabel(a)),
    ),
    ...groupValue("unclassified", scope.unclassified ? ["未分類のみ"] : []),
  ];
}

export function clearTransactionFilter(
  scope: Scope,
  field: Exclude<FilterField, "period">,
): Scope {
  const base = sourceLine("A", "all").scope;
  if (field === "minMax") return { ...scope, min: undefined, max: undefined };
  return { ...scope, [field]: base[field] };
}
