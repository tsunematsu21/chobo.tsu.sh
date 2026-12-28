import { describe, expect, it } from "vitest";
import {
  appendSearchTerm,
  isSearchEnter,
  matchesSearchTerms,
} from "../app/utils/search";

describe("committed search terms", () => {
  it("trims labels and ignores blank or normalized duplicates", () => {
    const terms = appendSearchTerm([], "  ＡＢＣ店  ");
    expect(terms).toEqual(["ＡＢＣ店"]);
    expect(appendSearchTerm(terms, "abc店")).toBe(terms);
    expect(appendSearchTerm(terms, "　")).toBe(terms);
    expect(appendSearchTerm(terms, "食料品")).toEqual(["ＡＢＣ店", "食料品"]);
  });
  it("uses any-match for merchants and all-match for transactions", () => {
    expect(
      matchesSearchTerms("架空スーパー", ["スーパー", "書店"], "any"),
    ).toBe(true);
    expect(
      matchesSearchTerms("架空スーパー", ["スーパー", "書店"], "all"),
    ).toBe(false);
    expect(
      matchesSearchTerms(
        "2026-01-01 架空スーパー JPY 1000",
        ["スーパー", "１０００"],
        "all",
      ),
    ).toBe(true);
    expect(matchesSearchTerms("架空スーパー", [], "any")).toBe(true);
    expect(matchesSearchTerms("架空スーパー", [], "all")).toBe(true);
  });
  it("does not confirm a term while the IME is composing", () => {
    const enter = { key: "Enter", isComposing: false, keyCode: 13 };
    expect(isSearchEnter(enter, false)).toBe(true);
    expect(isSearchEnter(enter, true)).toBe(false);
    expect(isSearchEnter({ ...enter, isComposing: true }, false)).toBe(false);
    expect(isSearchEnter({ ...enter, keyCode: 229 }, false)).toBe(false);
    expect(isSearchEnter({ ...enter, key: "a" }, false)).toBe(false);
  });
});
