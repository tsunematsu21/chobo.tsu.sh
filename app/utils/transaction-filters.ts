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

export type ActiveFilter = {
  field: FilterField;
  label: string;
  value: string;
  fullValue: string;
};

function groupValue(
  field: FilterField,
  label: string,
  values: string[],
): ActiveFilter[] {
  const first = values[0];
  if (first === undefined) return [];
  return [
    {
      field,
      label,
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
    ...(!period.all ? groupValue("period", "期間", [rangeLabel(period)]) : []),
    ...groupValue(
      "accounts",
      "勘定科目",
      Array.isArray(scope.accounts)
        ? scope.accounts.map((a) => accountLabel(a))
        : scope.accounts === "all"
          ? []
          : [scope.accounts],
    ),
    ...groupValue("merchants", "取引先", scope.merchants.map(merchantLabel)),
    ...groupValue("minMax", "金額", amount.length ? [amount.join("・")] : []),
    ...groupValue("terms", "摘要", scope.terms),
    ...groupValue(
      "sources",
      "支払・入金元",
      scope.sources.map((a) => accountLabel(a)),
    ),
    ...groupValue(
      "unclassified",
      "分類",
      scope.unclassified ? ["未分類のみ"] : [],
    ),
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
