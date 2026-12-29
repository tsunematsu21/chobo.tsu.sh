import { describe, expect, it } from "vitest";
import { accountLabels } from "../app/utils/account-label";
import { filterPeriod, parseLedger } from "../app/utils/ledger";
import {
  accountGroups,
  balances,
  cashFlow,
  categoryMerchants,
  defaultCash,
  expenseAccounts,
  incomeAccounts,
  shares,
  statementMerchants,
} from "../app/utils/statements";
import fixture from "./fixtures/hledger-synthetic.json";

const rows = parseLedger(fixture);
const cash = ["assets:cash", "assets:bank"];
const transaction = (postings: [string, number][], date = "2026-01-01") => ({
  tdate: date,
  tdescription: "架空",
  tpostings: postings.map(([paccount, decimalMantissa]) => ({
    paccount,
    preal: "RealPosting",
    pamount: [
      { acommodity: "JPY", aquantity: { decimalMantissa, decimalPlaces: 0 } },
    ],
  })),
});

describe("cumulative balances", () => {
  it("includes prior years, carries balances and excludes future activity", () => {
    const data = parseLedger([
      transaction(
        [
          ["assets:bank:a", 100],
          ["equity:opening-balances", -100],
        ],
        "2025-12-01",
      ),
      transaction([
        ["assets:bank:b", 30],
        ["assets:bank:a", -30],
      ]),
      transaction([
        ["expenses:food:snacks", 15],
        ["liabilities:card", -15],
      ]),
      transaction([
        ["assets:bank:a", 20],
        ["income:salary", -20],
      ]),
      transaction(
        [
          ["liabilities:card", 15],
          ["assets:bank:a", -15],
        ],
        "2026-03-01",
      ),
    ]);
    const result = balances(data, "2026-02", ["2026-01", "2026-02"]);
    expect(result).toMatchObject({
      count: 4,
      assets: 120,
      liabilities: 15,
      net: 105,
      result: 5,
      equity: 100,
      opening: true,
    });
    expect(result.history.map((m) => m.net)).toEqual([105, 105]);
    expect(result.groups[0]?.entries).toEqual([
      { name: "assets:bank:a", amount: 90, ids: [0, 1, 3] },
      { name: "assets:bank:b", amount: 30, ids: [1] },
    ]);
    expect(balances(data, "2026-03", [])).toMatchObject({
      assets: 105,
      liabilities: 0,
      net: 105,
    });
    expect(balances(data, "2025-01", []).history).toEqual([]);
  });
  it("exposes missing openings, reversed signs, unknown accounts and unbalanced postings", () => {
    const data = parseLedger([
      transaction([
        ["asset:cash", -10],
        ["liability:credit", 4],
        ["unknown", 5],
      ]),
    ]);
    const result = balances(data, "2026-01", []);
    expect(result).toMatchObject({
      opening: false,
      assets: -10,
      liabilities: -4,
      net: -6,
      unbalanced: true,
    });
    expect(result.groups[4]?.entries[0]?.amount).toBe(5);
  });
  it("reconciles refunds, card payments and equity adjustments", () => {
    expect(balances(rows, "2026-02", [])).toMatchObject({
      assets: 296100,
      liabilities: 0,
      net: 296100,
      equity: 98000,
      result: 198100,
    });
  });
});

describe("cash scope", () => {
  it("excludes opening and internal transfers, includes settlement once", () => {
    const flow = cashFlow(rows, cash);
    expect(flow).toMatchObject({
      inflow: 200000,
      outflow: 23900,
      net: 176100,
      change: 276100,
      opening: { amount: 100000 },
      transfers: { ids: [4] },
    });
    expect(
      flow.outflows.find((a) => a.name === "liabilities:card"),
    ).toMatchObject({ amount: 800, ids: [6] });
    expect(flow.outflows.find((a) => a.name === "expenses:food")).toMatchObject(
      { amount: 500, ids: [5, 11] },
    );
    expect(
      flow.outflows.find((a) => a.name === "assets:investments")?.amount,
    ).toBe(10000);
    expect(cashFlow(rows, [...cash, "assets:savings"]).outflow).toBe(13900);
    expect(cashFlow(rows, []).history).toEqual([]);
    expect(
      cashFlow(
        filterPeriod(rows, { year: "2026", month: "02", source: "" }),
        cash,
      ).net,
    ).toBe(-300);
  });
  it("keeps loans and refunds separate and avoids inventing a split", () => {
    const data = parseLedger([
      transaction([
        ["assets:bank", 100],
        ["liabilities:loan", -100],
      ]),
      transaction([
        ["assets:cash", 20],
        ["expenses:food", -20],
      ]),
      transaction([
        ["assets:cash", -10],
        ["assets:bank", -20],
        ["expenses:food", 30],
      ]),
      transaction([
        ["assets:cash", -10],
        ["liabilities:card", -30],
        ["expenses:food", 40],
      ]),
      transaction([
        ["assets:cash", 100],
        ["equity:opening-balances", -90],
        ["income:salary", -10],
      ]),
      transaction([
        ["assets:bank", -10],
        ["assets:cash", 10],
        ["expenses:food", 5],
        ["liabilities:card", -5],
      ]),
    ]);
    const flow = cashFlow(data, cash);
    expect(flow).toMatchObject({
      inflow: 120,
      outflow: 40,
      net: 80,
      change: 180,
      mixedChange: 100,
      mixed: { ids: [4] },
      zero: { ids: [5] },
    });
    expect(flow.outflows).toEqual([
      { name: "expenses:food", amount: 30, ids: [2] },
      { name: "", amount: 10, ids: [3] },
    ]);
    expect(flow.inflows.map((a) => a.name)).toEqual([
      "liabilities:loan",
      "expenses:food",
    ]);
  });
  it("only defaults to conventional cash roots", () => {
    expect(
      [
        "asset:bank:a",
        "assets:cash",
        "assets:cashback",
        "assets:investments",
        "liabilities:card",
      ].filter(defaultCash),
    ).toEqual(["asset:bank:a", "assets:cash"]);
  });
});

it("shows account shares only for a meaningful denominator", () => {
  expect(shares(expenseAccounts(rows))).toEqual(["68.4", "26.3", "5.3"]);
  expect(shares([])).toBeNull();
  expect(shares([{ amount: 0 }])).toBeNull();
  expect(shares([{ amount: 10 }, { amount: -1 }])).toBeNull();
});

it("aggregates income by account, with reversals and other accounts excluded", () => {
  const data = parseLedger([
    transaction([
      ["assets:bank", 100],
      ["income:salary", -100],
    ]),
    transaction([
      ["assets:bank", 25],
      ["income:interest", -25],
    ]),
    transaction([
      ["assets:bank", -5],
      ["income:salary", 5],
    ]),
    transaction([
      ["assets:bank", -40],
      ["expenses:food", 40],
    ]),
  ]);
  expect(incomeAccounts(data)).toEqual([
    { name: "income:salary", amount: 95, ids: [0, 2] },
    { name: "income:interest", amount: 25, ids: [1] },
  ]);
  expect(shares(incomeAccounts(data))).toEqual(["79.2", "20.8"]);
});

it("limits month-end snapshots to the cutoff and preserves mixed signs on each side", () => {
  const data = parseLedger([
    transaction(
      [
        ["assets:bank", 100],
        ["equity:opening-balances", -100],
      ],
      "2025-12-01",
    ),
    transaction([
      ["assets:cash", -20],
      ["liabilities:card", -90],
      ["expenses:food", 110],
    ]),
    transaction(
      [
        ["liabilities:loan", 5],
        ["assets:bank", -5],
      ],
      "2026-02-01",
    ),
    transaction(
      [
        ["assets:cash", 50],
        ["income:salary", -50],
      ],
      "2026-03-01",
    ),
  ]);
  const report = balances(data, "2026-02", ["2026-01", "2026-02", "2026-03"]);
  expect(report.history.map((m) => m.net)).toEqual([-10, -10]);
  for (const group of report.groups.slice(0, 2)) {
    expect(shares(group.entries)).toBeNull();
  }
  expect(report.groups[0]?.entries.map((a) => a.amount)).toEqual([95, -20]);
  expect(report.groups[1]?.entries.map((a) => a.amount)).toEqual([90, -5]);
});

it("keeps transfer-only months at zero and splits cash counterparts by direction", () => {
  const data = parseLedger([
    transaction([
      ["assets:bank", 50],
      ["assets:cash", -50],
    ]),
    transaction(
      [
        ["assets:cash", 20],
        ["expenses:food", -20],
      ],
      "2026-02-01",
    ),
    transaction(
      [
        ["assets:bank", -30],
        ["expenses:food", 10],
        ["expenses:rent", 20],
      ],
      "2026-02-02",
    ),
  ]);
  expect(cashFlow(data, []).history).toEqual([]);
  const report = cashFlow(data, cash);
  expect(report.history.map((m) => [m.inflow, m.outflow])).toEqual([
    [0, 0],
    [20, 30],
  ]);
  expect(report.inflows.map((a) => a.amount)).toEqual([20]);
  expect(report.outflows.map((a) => a.amount)).toEqual([20, 10]);
  expect(cashFlow(data, ["assets:bank"]).history[0]?.inflow).toBe(50);
});

it("groups accounts for composition without losing subaccount amounts or duplicating transaction ids", () => {
  const groups = accountGroups([
    { name: "expenses:food:groceries", amount: 100, ids: [1, 2] },
    { name: "expenses:food:dining", amount: 50, ids: [1, 3] },
    { name: "expenses:food", amount: -20, ids: [4] },
    { name: "expenses:transport", amount: 20, ids: [5] },
  ]);
  expect(groups.map(({ key, amount, ids }) => ({ key, amount, ids }))).toEqual([
    { key: "food", amount: 130, ids: [1, 2, 3, 4] },
    { key: "transport", amount: 20, ids: [5] },
  ]);
  expect(groups[0]?.accounts.map((a) => a.amount)).toEqual([100, 50, -20]);
  expect(shares(groups)).toEqual(["86.7", "13.3"]);
  expect(accountGroups(incomeAccounts(rows))).toMatchObject([
    { key: "salary", amount: 200000 },
  ]);
});

it("aggregates merchant amounts for the selected category only, with signed refunds and one count per transaction", () => {
  const data = parseLedger([
    transaction([
      ["assets:bank", -100],
      ["expenses:food:groceries", 50],
      ["expenses:food:dining", 20],
      ["expenses:transport", 30],
    ]),
    transaction([
      ["assets:bank", 20],
      ["expenses:food", -20],
    ]),
    transaction([
      ["assets:bank", 150],
      ["income:salary:base", -100],
      ["income:salary:bonus", -25],
      ["income:interest", -25],
    ]),
    transaction([
      ["assets:bank", -5],
      ["income:salary", 5],
    ]),
    transaction([
      ["assets:bank", 10],
      ["assets:cash", -10],
    ]),
  ]);
  const expenses = categoryMerchants(data, true);
  expect(expenses.get("food")).toMatchObject([
    { amount: 50, count: 2, ids: [0, 1] },
  ]);
  expect(expenses.get("transport")).toMatchObject([
    { amount: 30, count: 1, ids: [0] },
  ]);
  expect(expenses.size).toBe(2);
  const income = categoryMerchants(data, false);
  expect(income.get("salary")).toMatchObject([
    { amount: 120, count: 2, ids: [2, 3] },
  ]);
  expect(income.get("interest")).toMatchObject([
    { amount: 25, count: 1, ids: [2] },
  ]);
  expect(income.size).toBe(2);
});

it("reconciles merchant amounts to every balance and cash statement account", () => {
  const index = new Map(rows.map((t) => [t.id, t]));
  for (const group of balances(rows, "2026-02", []).groups) {
    for (const entry of group.entries) {
      const list = statementMerchants(entry, index, "balance", new Set());
      expect(list.reduce((sum, item) => sum + item.amount, 0)).toBe(
        entry.amount,
      );
      expect(list.reduce((sum, item) => sum + item.count, 0)).toBe(
        entry.ids.length,
      );
    }
  }
  const flow = cashFlow(rows, cash);
  for (const entry of [...flow.inflows, ...flow.outflows]) {
    const list = statementMerchants(entry, index, "cash", new Set(cash));
    expect(list.reduce((sum, item) => sum + item.amount, 0)).toBe(entry.amount);
    expect(list.reduce((sum, item) => sum + item.count, 0)).toBe(
      entry.ids.length,
    );
  }
  const split = parseLedger([
    transaction([
      ["assets:cash", 10],
      ["income:salary", -40],
      ["expenses:food", 30],
    ]),
  ]);
  const unallocated = cashFlow(split, cash).inflows[0];
  if (!unallocated) throw new Error("fixture");
  expect(unallocated.name).toBe("");
  expect(
    statementMerchants(
      unallocated,
      new Map(split.map((t) => [t.id, t])),
      "cash",
      new Set(cash),
    ),
  ).toMatchObject([{ amount: 10, count: 1 }]);
});

it("keeps separate balances and drill IDs for both opening spellings", () => {
  const names = ["equity:opening-balance", "equity:opening-balances"];
  const data = parseLedger(
    names.map((name, i) =>
      transaction([
        [name, -(i + 1)],
        ["assets:cash", i + 1],
      ]),
    ),
  );
  const entries = balances(data, "2026-01", ["2026-01"]).groups[2]?.entries;
  const accountLabel = accountLabels(names, true);
  for (const [i, name] of names.entries()) {
    expect(accountLabel(name)).toBe(`期首残高（${name.split(":")[1]}）`);
    expect(entries).toContainEqual({ name, amount: i + 1, ids: [i] });
  }
});

it("keeps the first merchant spelling and counts net-zero activity in both reports", () => {
  const data = parseLedger([
    {
      ...transaction([
        ["expenses:food", 35],
        ["expenses:food", -5],
        ["liabilities:card", -30],
      ]),
      tdescription: "Ｓｈｏｐ",
    },
    {
      ...transaction([
        ["expenses:food", -30],
        ["liabilities:card", 20],
        ["liabilities:card", 10],
      ]),
      tdescription: "shop",
    },
  ]);
  const expected = [
    { key: "shop", name: "Ｓｈｏｐ", amount: 0, count: 2, ids: [0, 1] },
  ];
  expect(categoryMerchants(data, true).get("food")).toEqual(expected);
  const card = balances(data, "2026-01", []).groups[1]?.entries[0];
  if (!card) throw new Error("fixture");
  expect(card).toEqual({ name: "liabilities:card", amount: 0, ids: [0, 1] });
  const index = new Map(data.map((t) => [t.id, t]));
  expect(statementMerchants(card, index, "balance", new Set())).toEqual(
    expected,
  );
});

it("keeps signed category order distinct from absolute balance order", () => {
  const data = parseLedger([
    transaction([
      ["expenses:food", 10],
      ["assets:cash", -10],
    ]),
    {
      ...transaction([
        ["expenses:food", -25],
        ["assets:cash", 25],
      ]),
      tdescription: "Refund",
    },
  ]);
  expect(categoryMerchants(data, true).get("food")).toMatchObject([
    { amount: 10, ids: [0] },
    { amount: -25, ids: [1] },
  ]);
  const food = balances(data, "2026-01", []).groups[3]?.entries[0];
  if (!food) throw new Error("fixture");
  expect(food.amount).toBe(15);
  const index = new Map(data.map((t) => [t.id, t]));
  expect(statementMerchants(food, index, "balance", new Set())).toMatchObject([
    { amount: 25, ids: [1] },
    { amount: -10, ids: [0] },
  ]);
});
