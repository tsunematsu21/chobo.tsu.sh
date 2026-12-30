import type { Scope } from "./explore";
import { type Range, singleMonth, validRange } from "./period";
import { appendSearchTerm } from "./search";

export type QueryChoice = { value: string; label: string };
export type QueryOptions = {
  account: QueryChoice[];
  payee: QueryChoice[];
  source: QueryChoice[];
  all: Range;
};
export const qualifiers = [
  { key: "account", label: "勘定科目", example: "account:" },
  { key: "payee", label: "取引先", example: "payee:" },
  { key: "source", label: "支払・入金元", example: "source:" },
  { key: "period", label: "期間", example: "period:" },
  { key: "min", label: "金額の下限", example: "min:" },
  { key: "max", label: "金額の上限", example: "max:" },
  { key: "memo", label: "摘要", example: "memo:" },
  { key: "is", label: "分類", example: "is:unclassified" },
] as const;

export function copyScope(scope: Scope): Scope {
  return {
    ...scope,
    accounts: Array.isArray(scope.accounts)
      ? [...scope.accounts]
      : scope.accounts,
    merchants: [...scope.merchants],
    sources: [...scope.sources],
    terms: [...scope.terms],
  };
}

function tokenize(input: string): string[] {
  const tokens: string[] = [];
  let word = "";
  let quoted = false;
  let escaped = false;
  for (const c of input) {
    if (escaped) {
      word += c;
      escaped = false;
    } else if (quoted && c === "\\") escaped = true;
    else if (c === '"') quoted = !quoted;
    else if (!quoted && /\s/u.test(c)) {
      if (word) tokens.push(word);
      word = "";
    } else word += c;
  }
  if (quoted || escaped) throw new Error("引用符を閉じてください。");
  if (word) tokens.push(word);
  return tokens;
}

function resolveChoice(value: string, options: QueryChoice[]): string {
  if (options.some((option) => option.value === value)) return value;
  const matches = options.filter((option) => option.label === value);
  if (matches.length === 1 && matches[0]) return matches[0].value;
  throw new Error(
    matches.length > 1
      ? "同名の候補があります。候補から選んでください。"
      : "該当する候補がありません。候補から選んでください。",
  );
}

function append(values: string[], value: string) {
  return [...new Set([...values, value])];
}

export function addTransactionQuery(
  input: string,
  current: Scope,
  currentPeriod: Range,
  options: QueryOptions,
): { scope: Scope; period: Range } {
  // Parse a whole draft before committing; invalid text cannot partially change it.
  const scope = copyScope(current);
  let period = { ...currentPeriod };
  for (const token of tokenize(input)) {
    const colon = token.indexOf(":");
    if (colon < 0) {
      scope.terms = appendSearchTerm(scope.terms, token);
      continue;
    }
    const key = token.slice(0, colon).toLowerCase();
    const value = token.slice(colon + 1);
    if (!value) throw new Error("条件の値を入力してください。");
    switch (key) {
      case "account":
        scope.accounts = append(
          Array.isArray(scope.accounts) ? scope.accounts : [],
          resolveChoice(value, options.account),
        );
        break;
      case "payee":
        scope.merchants = append(
          scope.merchants,
          resolveChoice(value, options.payee),
        );
        break;
      case "source":
        scope.sources = append(
          scope.sources,
          resolveChoice(value, options.source),
        );
        break;
      case "memo":
        scope.terms = appendSearchTerm(scope.terms, value);
        break;
      case "min":
      case "max": {
        const amount = Number(value);
        if (!/^\d+$/u.test(value) || !Number.isSafeInteger(amount))
          throw new Error("金額は0以上の整数で入力してください。");
        scope[key] = amount;
        break;
      }
      case "period": {
        if (value === "all") {
          period = { ...options.all };
          break;
        }
        const [start, end, ...extra] = value.split("..");
        if (!start || extra.length)
          throw new Error(
            "期間は YYYY-MM または YYYY-MM..YYYY-MM で指定してください。",
          );
        period = end === undefined ? singleMonth(start) : { start, end };
        if (
          !validRange(period) ||
          period.start < `${options.all.start.slice(0, 4)}-01` ||
          period.end > `${options.all.end.slice(0, 4)}-12`
        )
          throw new Error("帳簿の範囲内で正しい期間を指定してください。");
        break;
      }
      case "is":
        if (value !== "unclassified")
          throw new Error("分類は is:unclassified で指定してください。");
        scope.unclassified = true;
        break;
      default:
        throw new Error(
          "不明な検索条件です。摘要を指定する場合は memo: を使ってください。",
        );
    }
  }
  if (
    scope.min !== undefined &&
    scope.max !== undefined &&
    scope.min > scope.max
  )
    throw new Error("金額の下限を上限以下にしてください。");
  return { scope, period };
}
