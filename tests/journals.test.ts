import { expect, it } from "vitest";
import {
  classifyImports,
  defaultSelection,
  joinJournals,
  joinWarnings,
  readJournal,
  replaceJournal,
} from "../app/utils/journals";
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
  expect(joinWarnings([b, a])).toEqual([]);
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
  const restored = defaultSelection([a, b], [2, 3], [])[0];
  expect(restored).toBe(b);
  expect(balances(restored?.rows ?? [], "2027-01", []).net).toBe(-40);
  expect(defaultSelection([], [1], [])).toEqual([]);
});
it("joins quarterly exports with equity adjustments, secondary dates and unbalanced entries", async () => {
  const q1 = await read(
    1,
    opening,
    entry("2026-03-31", "equity:valuation", 12),
  );
  const q2 = await read(
    2,
    { ...entry("2026-04-01", "equity:cost", 10), tdate2: salary.tdate },
    { ...food, tdate: "2026-05-01", tpostings: food.tpostings.slice(1) },
  );
  expect(joinWarnings([q2, q1])).toEqual([]);
  expect(joinJournals([q2, q1]).map((t) => t.postings)).toEqual(
    [...q1.rows, ...q2.rows].map((t) => t.postings),
  );
});
it("warns about overlaps and later openings independently and keeps every row", async () => {
  const a = await read(1, salary, opening);
  const b = await read(2, { ...opening, tdate: "2026-06-01" }, salary, food);
  const c = await read(3, { ...opening, tdate: food.tdate });
  expect(joinWarnings([b, a])).toEqual([
    "取引期間が重なっています。",
    "後続ファイルに期首残高があります。",
  ]);
  expect(joinWarnings([c, a])).toEqual(["後続ファイルに期首残高があります。"]);
  expect(joinWarnings([a, await read(4, salary)])).toEqual([
    "取引期間が重なっています。",
  ]);
  const rows = joinJournals([b, a]);
  expect(rows.map((t) => t.date)).toEqual([
    opening.tdate,
    "2026-06-01",
    salary.tdate,
    salary.tdate,
    food.tdate,
  ]);
  expect(rows.map((t) => t.id)).toEqual([0, 1, 2, 3, 4]);
  expect(joinJournals([a, a])).toHaveLength(4);
});
it("requires valid inputs and a safe combined total", async () => {
  const big = await read(
    1,
    entry(salary.tdate, "income:work", 3_000_000_000_000_000),
  );
  const empty = await read(2);
  expect(() => joinJournals([big, empty])).toThrow(/読み込み済み/);
  expect(() => joinJournals([big, big])).toThrow(/上限/);
});
it.each(["", "[]", "{", "{}"])("isolates invalid input %s", async (text) => {
  const bad = await readJournal(new File([text], "bad.json"), 1);
  expect(bad.error).toBeTruthy();
  expect(bad.rows).toEqual([]);
});

it("rejects malformed UTF-8 without silently changing an account name", async () => {
  const original = await read(1, food);
  const json = JSON.stringify([food]);
  const bytes = new TextEncoder().encode(json);
  // Corrupt one ASCII byte in the account root. Non-fatal decoding still
  // creates syntactically valid JSON, but would change the accounting scope.
  bytes[json.indexOf("expenses:food")] = 0xff;
  const bad = await readJournal(new File([bytes], "same.json"), 2);
  expect(bad.error).toContain("UTF-8");
  expect(bad.rows).toEqual([]);
  expect(bad.identity).toBeUndefined();
  expect(classifyImports([original], [bad])).toMatchObject({
    accepted: [bad],
    conflicts: [],
    keepPrevious: true,
  });
  expect(defaultSelection([original], [1], [bad], true)).toEqual([original]);
});

it("accepts valid UTF-8 with Japanese text, a replacement character and an optional BOM", async () => {
  const item = { ...food, tdescription: "架空の食費（�）" };
  const json = JSON.stringify([item]);
  for (const prefix of ["", "\uFEFF"]) {
    const file = new File([prefix + json], "valid.json");
    const result = await readJournal(file, 1);
    expect(result.error).toBeUndefined();
    expect(result.rows[0]?.description).toBe(item.tdescription);
    expect(result.identity).toBeDefined();
    expect(totals(result.rows).expense).toBe(20);
  }
});

it("defaults to valid imports and adds only to the displayed selection", async () => {
  const a = await read(1, opening);
  const b = await read(2, salary);
  const c = await read(3, food);
  const bad = await read(4);
  expect(defaultSelection([], [], [a, bad, b])).toEqual([a, b]);
  expect(defaultSelection([a, b], [b.id], [c, bad])).toEqual([b, c]);
  expect(defaultSelection([a], [a.id], [b, c], true)).toEqual([b, c]);
  expect(defaultSelection([a], [a.id], [bad], true)).toEqual([a]);
  const remaining = defaultSelection([a, c], [1, 2, 3], []);
  expect(totals(joinJournals(remaining)).net).toBe(-20);
  expect(joinWarnings(defaultSelection([a, b], [1, 2], [b]))).toHaveLength(1);
});

it("skips identical bytes within a batch and across imports regardless of name", async () => {
  const a = await read(1, food, food);
  const copy = await read(2, food, food);
  const renamed = { ...copy, name: "renamed.json" };
  const batch = classifyImports([], [a, copy, renamed]);
  expect(batch.accepted).toEqual([a]);
  expect(batch.accepted[0]?.rows).toHaveLength(2);
  expect(batch.skipped).toBe(2);
  expect(batch.keepPrevious).toBe(false);
  expect(classifyImports([a], [renamed])).toEqual({
    accepted: [],
    conflicts: [],
    skipped: 1,
    keepPrevious: true,
  });
});
it("offers same-name changes in order, distinguishing byte changes from identical transactions", async () => {
  const a = await read(1, salary);
  const formatted = await readJournal(
    new File([JSON.stringify([salary], null, 2)], a.name),
    2,
  );
  const update = await read(3, salary, food);
  const invalid = await read(4);
  const result = classifyImports([], [a, formatted, update, invalid]);
  expect(result.accepted).toEqual([a, invalid]);
  expect(result.conflicts).toEqual([formatted, update]);
  expect(result.skipped).toBe(0);
  expect(classifyImports([a], [formatted, update])).toEqual({
    ...result,
    accepted: [],
  });
  expect(() => replaceJournal([a], a.id, invalid)).toThrow();
  expect(a.rows).toHaveLength(1);
});
it("replaces only the selected same-name journal, preserving IDs and rechecking periods", async () => {
  const a = await read(1, salary);
  const b = await read(2, food);
  const updated = await read(3, food, food);
  const original = [a, b];
  const next = replaceJournal(original, b.id, updated);
  expect(next.map((j) => j.id)).toEqual([1, 2]);
  expect(next[0]).toBe(a);
  expect(totals(joinJournals(next)).net).toBe(10);
  expect(totals(joinJournals(original)).net).toBe(30);
  expect(classifyImports(next, [updated]).skipped).toBe(1);
  expect(classifyImports(next, [b]).conflicts).toEqual([b]);
  expect(
    joinWarnings(replaceJournal(original, b.id, await read(4, salary, food))),
  ).toHaveLength(1);
  expect(
    joinWarnings(
      replaceJournal(
        original,
        b.id,
        await read(5, { ...opening, tdate: food.tdate }),
      ),
    ),
  ).toHaveLength(1);
});
