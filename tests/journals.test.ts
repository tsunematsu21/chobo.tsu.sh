import { expect, it } from "vitest";
import { afterRemoval, joinJournals, readJournal } from "../app/utils/journals";
import { totals } from "../app/utils/ledger";
import { singleMonth, within } from "../app/utils/period";
import { balances, cashFlow } from "../app/utils/statements";

function entry(tdate: string, account: string, n: number) {
  const post = (paccount: string, decimalMantissa: number) => ({
    paccount,
    preal: "RealPosting",
    pamount: [
      { acommodity: "JPY", aquantity: { decimalMantissa, decimalPlaces: 0 } },
    ],
  });
  return {
    tdate,
    tdescription: "Sample",
    tindex: 1,
    tpostings: [post("assets:bank", n), post(account, -n)],
  };
}
function read(id: number, ...items: unknown[]) {
  return readJournal(new File([JSON.stringify(items)], "same.json"), id);
}
const opening = entry("2026-01-01", "equity:opening-balances", 100);
const salary = entry("2026-12-31", "income:work", 50);
const food = entry("2027-01-01", "expenses:food", -20);
it("orders files and entries, preserves repeated purchases and separates local IDs", async () => {
  const a = await read(1, salary, opening);
  const b = await read(2, food, food);
  const rows = joinJournals([b, a]);
  expect(rows.map((t) => t.id)).toEqual([0, 1, 2, 3]);
  expect(totals(rows)).toMatchObject({ income: 50, expense: 40, net: 10 });
  expect(balances(rows, "2026-12", []).net).toBe(150);
  expect(balances(rows, "2027-01", []).net).toBe(110);
  expect(cashFlow(rows, ["assets:bank"])).toMatchObject({
    change: 110,
    net: 10,
    opening: { amount: 100 },
  });
  expect(totals(within(rows, singleMonth("2027-01"))).net).toBe(-40);
  expect(b.rows[0]?.id).toBe(0);
  const restored = afterRemoval([a, b], [2, 3]);
  expect(restored).toBe(b);
  expect(balances(restored?.rows ?? [], "2027-01", []).net).toBe(-40);
  expect(afterRemoval([], [1])).toBeUndefined();
});
it("blocks re-selection, inclusive overlaps, ambiguous dates and carry forwards", async () => {
  const a = await read(1, salary, opening);
  for (const item of [
    salary,
    entry("2026-06-01", "expenses:food", -1),
    { ...opening, tdate: food.tdate },
    entry(food.tdate, "equity:custom", 1),
    { ...food, tdate2: salary.tdate },
    { ...food, tpostings: food.tpostings.slice(1) },
  ]) {
    const b = await read(2, item);
    expect(() => joinJournals([a, b])).toThrow();
  }
  expect(() => joinJournals([a, a])).toThrow(/重複/);
});
it.each(["", "[]", "{", "{}"])("isolates invalid input %s", async (text) => {
  const bad = await readJournal(new File([text], "bad.json"), 1);
  expect(bad.error).toBeTruthy();
  expect(bad.rows).toEqual([]);
});
