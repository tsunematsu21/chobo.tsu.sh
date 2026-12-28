import { describe, expect, it } from "vitest";
import {
  accountLabel,
  accountLabels,
  categoryName,
} from "../app/utils/account-label";
import {
  categories,
  categoryExpense,
  filterPeriod,
  merchants,
  monthly,
  parseLedger,
  parseLedgerText,
  totals,
  transactionKind,
} from "../app/utils/ledger";
import fixture from "./fixtures/hledger-synthetic.json";

const rows = parseLedger(fixture);
const all = { year: "2026", month: "", source: "" };
describe("hledger print JSON compatibility (synthetic 2.0.2 output)", () => {
  it("sums only real income and expenses, nets refunds", () => {
    expect(totals(rows)).toEqual({
      income: 200000,
      expense: 1900,
      net: 198100,
      count: 12,
      uncategorized: 2,
    });
  });
  it("does not double count card settlement, opening, transfers, ATM, or asset purchase", () => {
    for (const name of [
      "Opening",
      "ATM",
      "Card statement settlement",
      "Transfer",
      "Investment",
      "Unknown",
    ]) {
      const tx = rows.find((r) => r.description === name);
      expect(tx).toBeDefined();
      expect([tx?.income, tx?.expense]).toEqual([0, 0]);
    }
  });
  it("includes cash and card in the same merchant; does not count non-expenses", () => {
    expect(merchants(rows)).toEqual([
      { key: "cafe", name: "Cafe", amount: 1400, refunds: 200, count: 4 },
      {
        key: "unknown merchant",
        name: "Unknown merchant",
        amount: 500,
        refunds: 0,
        count: 1,
      },
    ]);
  });
  it("splits categories without double counting the merchant", () => {
    expect(categories(rows)).toEqual([
      { key: "food", name: "食費", amount: 1300 },
      { key: "uncategorized", name: "未分類", amount: 500 },
      { key: "household", name: "日用品費", amount: 100 },
    ]);
    expect(monthly(rows, "2026", "food")[1]?.categoryAmount).toBe(200);
    const split = rows.find((t) => t.categories.includes("household"));
    if (!split) throw new Error("missing split transaction");
    expect(categoryExpense(split, "food")).toBe(200);
    expect(split.expense).toBe(300);
  });
  it("filters by year, month and account", () => {
    expect(totals(filterPeriod(rows, { ...all, month: "01" })).expense).toBe(
      1600,
    );
    expect(
      totals(filterPeriod(rows, { ...all, source: "assets:cash" })).expense,
    ).toBe(600);
    expect(
      totals(filterPeriod(rows, { ...all, source: "liabilities:card" }))
        .expense,
    ).toBe(800);
    expect(filterPeriod(rows, { ...all, year: "2025" })).toHaveLength(0);
    expect(monthly(rows, "2026")[2]?.count).toBe(0);
  });
  it("selects the same month across all years in every report", () => {
    const previous = structuredClone(fixture).map((t) => ({
      ...t,
      tdate: t.tdate.replace(/^2026/, "2025"),
    }));
    const multiYear = parseLedger([...previous, ...fixture]);
    const january = filterPeriod(multiYear, { ...all, year: "", month: "01" });
    expect(totals(january).expense).toBe(3200);
    expect(merchants(january).reduce((n, m) => n + m.amount, 0)).toBe(3200);
    expect(january.every((t) => t.date.slice(5, 7) === "01")).toBe(true);
    expect(new Set(january.map((t) => t.date.slice(0, 4))).size).toBe(2);
    const trend = monthly(multiYear, "", "", "01");
    expect(trend.map((m) => [m.month, m.expense])).toEqual([
      ["2025-01", 1600],
      ["2026-01", 1600],
    ]);
    expect(monthly(multiYear, "2026", "", "01")).toHaveLength(1);
    expect(monthly(multiYear, "", "food", "01")).toHaveLength(2);
  });
  it("handles unknown category names including inherited object keys", () => {
    expect(categoryName("education", "expense")).toBe("教育費");
    expect(categoryName("constructor", "expense")).toBe("constructor");
    expect(categoryName("__proto__", "expense")).toBe("__proto__");
  });
  it("distinguishes refunds and unclassified bank movements from expense", () => {
    const refund = rows[3];
    const unknown = rows.find((r) => r.description === "Unknown");
    if (!refund || !unknown) throw new Error("fixture missing transaction");
    expect(transactionKind(refund)).toBe("返金");
    expect(transactionKind(unknown)).toBe("未分類");
  });
  it("checks original integer literals before the JSON parser can round them", () => {
    const text = JSON.stringify(fixture);
    expect(parseLedgerText(text)).toEqual(rows);
    for (const literal of [
      "1.00000000000000001",
      "1e-400",
      "9007199254740991.1",
    ]) {
      expect(() =>
        parseLedgerText(
          text.replace(
            /"decimalMantissa":-?\d+/,
            `"decimalMantissa":${literal}`,
          ),
        ),
      ).toThrow("整数表現");
    }
  });
  it("rejects unknown posting types and empty real amounts, ignoring known virtual postings", () => {
    const changed = JSON.parse(JSON.stringify(fixture)) as typeof fixture;
    const posting = changed[0]?.tpostings[0];
    if (!posting) throw new Error("fixture missing posting");
    for (const preal of ["typo", ["VirtualPosting"], null, undefined]) {
      Object.assign(posting, { preal });
      expect(() => parseLedger(changed)).toThrow("仕訳の種類");
    }
    const originalAccount = posting.paccount;
    Object.assign(posting, { preal: "RealPosting" });
    for (const paccount of ["", "  "]) {
      Object.assign(posting, { paccount });
      expect(() => parseLedger(changed)).toThrow("仕訳の形式");
    }
    Object.assign(posting, { paccount: originalAccount });
    Object.assign(posting, { preal: "RealPosting", pamount: [] });
    expect(() => parseLedger(changed)).toThrow("仕訳の種類");
    const virtual = structuredClone(fixture);
    const tx = virtual[0];
    const p = tx?.tpostings[0];
    if (!tx || !p) throw new Error("fixture missing posting");
    for (const type of ["VirtualPosting", "BalancedVirtualPosting"]) {
      const v = structuredClone(p);
      Object.assign(v, { preal: type, paccount: "expenses:virtual" });
      tx.tpostings.push(v);
    }
    expect(totals(parseLedger(virtual))).toEqual(totals(rows));
  });
  it("rejects malformed or unsupported data rather than misreporting it", () => {
    expect(() => parseLedger({})).toThrow();
    expect(() =>
      parseLedger([
        { tdate: "2026-02-30", tdescription: "bad", tpostings: [] },
      ]),
    ).toThrow();
    const changed = structuredClone(fixture);
    const amount = changed[0]?.tpostings[0]?.pamount[0];
    if (!amount) throw new Error("fixture missing amount");
    Object.assign(amount, { acommodity: ["JPY"] });
    expect(() => parseLedger(changed)).toThrow("通貨の形式");
    amount.acommodity = "USD";
    expect(() => parseLedger(changed)).toThrow("円建て");
    amount.acommodity = "JPY";
    amount.aquantity.decimalMantissa = 1;
    amount.aquantity.decimalPlaces = 1;
    expect(() => parseLedger(changed)).toThrow("円未満");
  });
});

it("supports distinct income and expense categories and selected posting amounts in transaction filters", async () => {
  const {
    transactionCategoryOptions,
    matchesTransactionCategories,
    selectedCategoryAmounts,
  } = await import("../app/utils/ledger");
  const base = rows[0];
  if (!base) throw new Error("fixture");
  const tx = {
    ...base,
    postings: [
      { account: "income:other", amount: -100 },
      { account: "expenses:other", amount: 30 },
      { account: "expenses:food", amount: 20 },
      { account: "assets:cash", amount: 50 },
    ],
  };
  expect(
    transactionCategoryOptions([tx]).map((option) => option.label),
  ).toEqual(["支出 · 食費", "支出 · その他", "収入 · その他"]);
  expect(transactionCategoryOptions([tx]).map((option) => option.key)).toEqual([
    "expense:food",
    "expense:other",
    "income:other",
  ]);
  const selected = new Set(["income:other", "expense:food"]);
  expect(matchesTransactionCategories(tx, selected)).toBe(true);
  expect(matchesTransactionCategories(tx, new Set())).toBe(false);
  expect(matchesTransactionCategories(tx, null)).toBe(true);
  expect(selectedCategoryAmounts(tx, selected)).toEqual({
    income: 100,
    expense: 20,
    hasExpense: true,
    hasIncome: true,
  });
  expect(selectedCategoryAmounts(tx, null)).toEqual({
    income: 100,
    expense: 50,
    hasExpense: true,
    hasIncome: true,
  });
  const cancellation = {
    ...tx,
    postings: [
      { account: "income:salary", amount: -1000 },
      { account: "income:other", amount: 1000 },
      { account: "expenses:food", amount: 500 },
      { account: "assets:cash", amount: -500 },
    ],
  };
  const incomeOnly = new Set(["income:salary", "income:other"]);
  expect(matchesTransactionCategories(cancellation, incomeOnly)).toBe(true);
  expect(selectedCategoryAmounts(cancellation, incomeOnly)).toEqual({
    income: 0,
    expense: 0,
    hasExpense: false,
    hasIncome: true,
  });
});

it("resolves labels by full path and preserves arbitrary suffixes", () => {
  expect(accountLabel("assets:cash")).toBe("資産 · 現金");
  expect(accountLabel("expenses:cash")).toBe("支出 · 現金支出");
  expect(categoryName("cash", "income")).toBe("cash");
  expect(accountLabel("custom:cash")).toBe("custom:cash");
  expect(accountLabel("assets:bank:Demo:food")).toBe(
    "資産 · 預金 · Demo · food",
  );
  expect(accountLabel("assets:salary")).toBe("資産 · salary");
});

it("shortens labels only in scoped views and qualifies collisions locally", () => {
  const names = [
    "assets:bank:sample-bank",
    "assets:investments:example:funds",
    "assets:預金:sample-bank",
    "custom:bank:demo",
  ];
  const display = accountLabels(names, true);
  expect(display("assets:investments:example:funds")).toBe(
    "投資資産 · example · funds",
  );
  expect(display("custom:bank:demo")).toBe("custom:bank:demo");
  expect(display("assets:預金:sample-bank")).toBe("預金 · sample-bank");
  expect(display("assets:bank:sample-bank")).toBe("預金 · sample-bank（bank）");
  expect(new Set(names.map(display)).size).toBe(4);
  expect(
    accountLabels(names.slice(0, 1), true)("assets:bank:sample-bank"),
  ).toBe("預金 · sample-bank");
  expect(accountLabel("liabilities:cards:sample-card", true)).toBe(
    "クレジットカード · sample-card",
  );
  expect(accountLabel("assets:bank:sample-bank")).toBe(
    "資産 · 預金 · sample-bank",
  );
});
