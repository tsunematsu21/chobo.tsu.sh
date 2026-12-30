import { describe, expect, it } from "vitest";
import { sourceLine } from "../app/utils/explore";
import { addTransactionQuery } from "../app/utils/transaction-query";

const all = { start: "2025-01", end: "2026-03", all: true };
const scope = () => sourceLine("A", "all").scope;
const options = {
  account: [
    { value: "expenses:food", label: "食費" },
    { value: "expenses:travel", label: "旅行費" },
  ],
  payee: [{ value: "shop a", label: "架空商店 A" }],
  source: [{ value: "assets:cash", label: "現金" }],
  all,
};

describe("transaction search qualifiers", () => {
  it("maps syntax onto the same filter state as manual controls", () => {
    const result = addTransactionQuery(
      'account:expenses:food account:旅行費 payee:"shop a" source:現金 min:0 max:2500 period:2026-01..2026-03 is:unclassified memo:"買い物 A" レジ',
      scope(),
      all,
      options,
    );
    expect(result.scope).toMatchObject({
      accounts: ["expenses:food", "expenses:travel"],
      merchants: ["shop a"],
      sources: ["assets:cash"],
      min: 0,
      max: 2500,
      unclassified: true,
      terms: ["買い物 A", "レジ"],
      method: "count",
    });
    expect(result.period).toEqual({ start: "2026-01", end: "2026-03" });
  });
  it("adds values without duplicates and preserves existing filters", () => {
    const state = { ...scope(), accounts: ["expenses:food"], terms: ["レジ"] };
    const result = addTransactionQuery(
      "account:食費 account:旅行費 レジ",
      state,
      all,
      options,
    );
    expect(result.scope.accounts).toEqual(["expenses:food", "expenses:travel"]);
    expect(result.scope.terms).toEqual(["レジ"]);
    expect(state.accounts).toEqual(["expenses:food"]);
  });
  it("rejects the complete input without mutating the draft", () => {
    const state = scope();
    for (const query of [
      "account:unknown",
      "payee:",
      "foo:bar",
      "min:3 max:2",
      "min:-1",
      "period:2027-01",
      "period:2026-03..2026-01",
      'memo:"open',
    ]) {
      expect(() =>
        addTransactionQuery(`レジ ${query}`, state, all, options),
      ).toThrow();
      expect(state).toEqual(scope());
    }
  });
  it("allows resetting the period and selecting a single month", () => {
    const result = addTransactionQuery("period:2026-02", scope(), all, options);
    expect(result.period).toEqual({ start: "2026-02", end: "2026-02" });
    expect(
      addTransactionQuery("period:all", result.scope, result.period, options)
        .period,
    ).toEqual(all);
  });
  it("rejects ambiguous labels but accepts exact original values", () => {
    const ambiguous = {
      ...options,
      account: [
        { value: "expenses:a", label: "その他" },
        { value: "expenses:b", label: "その他" },
      ],
    };
    expect(() =>
      addTransactionQuery("account:その他", scope(), all, ambiguous),
    ).toThrow();
    expect(
      addTransactionQuery("account:expenses:b", scope(), all, ambiguous).scope
        .accounts,
    ).toEqual(["expenses:b"]);
  });
});
