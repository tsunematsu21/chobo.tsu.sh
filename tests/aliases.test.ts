import { afterEach, expect, it, vi } from "vitest";
import {
  accountLabel,
  accountLabels,
  accountPaths,
  accountPrefix,
  categoryName,
  editableName,
  indexCategories,
  setAlias,
} from "../app/utils/account-label";
import {
  aliases,
  persistAliases,
  resetAliases,
  restoreAliases,
} from "../app/utils/aliases";
import {
  parseLedger,
  selectedCategoryAmounts,
  transactionCategoryOptions,
} from "../app/utils/ledger";
import { statementTrend } from "../app/utils/statement-trend";
import fixture from "./fixtures/hledger-synthetic.json";

afterEach(() => {
  Object.assign(aliases, { saved: false, error: "" });
  resetAliases();
  indexCategories([]);
  vi.unstubAllGlobals();
});

it("keeps arbitrary path components, separators and collisions distinct", () => {
  const paths = ["assets:bank:a:x", "assets:bank:b:x"];
  expect(accountPaths(paths).size).toBe(6);
  for (const path of paths) aliases.names.set(path, "a:b · c");
  aliases.names.set("assets:bank:b", "a");
  const display = accountLabels(paths, true);
  expect(new Set(paths.map(display)).size).toBe(2);
  expect(accountPrefix("assets:bank:a:x", true)).toBe("預金 · a · ");
  expect(accountLabel("custom:unknown")).toBe("custom:unknown");
  aliases.enabled = false;
  expect(paths.map((path) => accountLabel(path, true))).toEqual(paths);
  aliases.enabled = true;
  expect(accountLabel("assets:bank:b:x")).toBe("資産 · 預金 · a · a:b · c");
});

it("does not apply one file's spelling to a combined category", () => {
  aliases.names.set("Expense:Food", "Lunch");
  indexCategories(accountPaths(["Expense:Food:Cafe"]));
  expect(categoryName("food", "expense")).toBe("Lunch");
  indexCategories(accountPaths(["Expense:Food:Cafe", "expenses:food"]));
  expect(categoryName("food", "expense")).toBe("食費");
  expect(accountLabel("Expense:Food:Cafe")).toBe("Expense · Lunch · Cafe");
});

it("relabels trends and filters without changing selected amounts or IDs", () => {
  const rows = parseLedger(fixture);
  const selection = new Set(["expense:food"]);
  const amounts = () =>
    rows.map((row) => selectedCategoryAmounts(row, selection));
  const trend = () =>
    statementTrend(rows, { start: "2026-01", end: "2026-02" }).series.find(
      (s) => s.key === "food",
    );
  const before = amounts();
  const series = trend();
  aliases.names.set("expenses:food", "Lunch");
  expect(trend()).toEqual({ ...series, label: "Lunch" });
  expect(transactionCategoryOptions(rows)).toContainEqual(
    expect.objectContaining({ key: "expense:food", label: "支出 · Lunch" }),
  );
  expect(amounts()).toEqual(before);
});

it("stores only explicit preferences and removes only its own key", () => {
  const store = new Map([["theme", "dark"]]);
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (k: string, v: string) => store.set(k, v),
    removeItem: (k: string) => store.delete(k),
  });
  aliases.names.set("__proto__", "Example");
  aliases.enabled = false;
  persistAliases();
  expect(store.size).toBe(1);
  persistAliases(true);
  expect(JSON.parse(store.get("chobo.account-labels") ?? "")).toEqual({
    version: 1,
    enabled: false,
    names: [["__proto__", "Example"]],
  });
  aliases.names.clear();
  restoreAliases();
  expect(aliases.names.get("__proto__")).toBe("Example");
  persistAliases(false);
  expect(store.size).toBe(1);
  persistAliases(true);
  resetAliases();
  expect(store).toEqual(new Map([["theme", "dark"]]));
});
it.each(["{", '{"version":1,"enabled":true,"names":[["x",2]]}', null])(
  "handles broken or blocked storage (%s)",
  (raw) => {
    vi.stubGlobal("localStorage", raw === null ? null : { getItem: () => raw });
    restoreAliases();
    expect(aliases.error).toBeTruthy();
    persistAliases(true);
    expect(aliases.saved).toBe(false);
    expect(aliases.names.size).toBe(0);
  },
);

it("prefills only exact defaults and stores only overrides", () => {
  const path = "assets:bank";
  aliases.enabled = false;
  expect(editableName(path)).toBe("預金");
  expect(editableName("assets:bank:demo:cash")).toBe("");
  setAlias(path, editableName(path));
  expect(aliases.names.size).toBe(0);
  setAlias(path, "Example");
  expect(editableName(path)).toBe("Example");
  setAlias(path, " 預金 ");
  expect(aliases.names.size).toBe(0);
  setAlias(path, "Example");
  setAlias(path, " ");
  expect(editableName(path)).toBe("預金");
});
