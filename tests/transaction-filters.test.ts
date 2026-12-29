import { describe, expect, it } from "vitest";
import { sourceLine } from "../app/utils/explore";
import {
  activeTransactionFilters,
  clearTransactionFilter,
} from "../app/utils/transaction-filters";

const all = { start: "2025-12", end: "2026-03", all: true };
const allScope = () => sourceLine("A", "all").scope;
const merchantLabel = (key: string) => (key === "shop" ? "架空商店" : key);

describe("transaction filter summary", () => {
  it("does not show unset or all-period filters", () => {
    expect(activeTransactionFilters(allScope(), all, merchantLabel)).toEqual(
      [],
    );
  });

  it("shows one chip per filter field, including zero bounds and a selected month", () => {
    const chips = activeTransactionFilters(
      {
        ...allScope(),
        accounts: ["expenses:food", "expenses:housing"],
        merchants: ["shop", "other"],
        min: 0,
        max: 1000,
        terms: ["架空", "商店"],
        sources: ["assets:cash"],
        unclassified: true,
      },
      { start: "2026-01", end: "2026-01" },
      merchantLabel,
    );
    expect(chips.map((chip) => chip.field)).toEqual([
      "period",
      "accounts",
      "merchants",
      "minMax",
      "terms",
      "sources",
      "unclassified",
    ]);
    expect(chips.find((chip) => chip.field === "minMax")?.value).toBe(
      "0円以上・1,000円以下",
    );
    expect(chips.find((chip) => chip.field === "merchants")).toMatchObject({
      value: "架空商店 ＋1件",
      fullValue: "架空商店、other",
    });
    expect(chips.find((chip) => chip.field === "period")?.value).toBe(
      "2026-01",
    );
  });

  it("removes a field without changing other active filters or mutating the original", () => {
    const scope = {
      ...allScope(),
      accounts: ["expenses:food"],
      merchants: ["shop"],
      min: 0,
      max: 500,
      terms: ["架空"],
      sources: ["assets:cash"],
      unclassified: true,
    };
    const fields = [
      "accounts",
      "merchants",
      "minMax",
      "terms",
      "sources",
      "unclassified",
    ] as const;
    for (const field of fields) {
      const before = activeTransactionFilters(scope, all, merchantLabel);
      const after = activeTransactionFilters(
        clearTransactionFilter(scope, field),
        all,
        merchantLabel,
      );
      expect(after).toEqual(before.filter((chip) => chip.field !== field));
      expect(activeTransactionFilters(scope, all, merchantLabel)).toEqual(
        before,
      );
    }
  });
});
