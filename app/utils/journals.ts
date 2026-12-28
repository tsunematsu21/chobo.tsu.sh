import { parseLedgerText, type Transaction } from "./ledger";
import { isOpening } from "./statements";

export type Journal = {
  id: number;
  name: string;
  rows: Transaction[];
  error?: string;
};

export async function readJournal(file: File, id: number): Promise<Journal> {
  const journal: Journal = { name: file.name, id, rows: [] };
  try {
    if (file.size > 50 * 1024 * 1024)
      throw new Error("50 MB以下のJSONを選んでください。");
    const text = await file.text();
    if (!text.trim()) throw new Error("空のファイルです。");
    journal.rows = parseLedgerText(text);
    if (!journal.rows.length) journal.error = "取引がありません。";
  } catch (e) {
    journal.error =
      e instanceof SyntaxError
        ? "JSONの形式が正しくありません。"
        : e instanceof Error && !(e instanceof DOMException)
          ? e.message
          : "読み込みに失敗しました。";
  }
  return journal;
}

// Each file is already sorted by transaction date.
export function joinWarnings(selected: Journal[]) {
  if (selected.length < 2) return [];
  const ordered = [...selected].sort((a, b) =>
    (a.rows[0]?.date ?? "").localeCompare(b.rows[0]?.date ?? ""),
  );
  const warnings: string[] = [];
  if (
    ordered.some(
      (j, i) =>
        i > 0 &&
        (j.rows[0]?.date ?? "") <= (ordered[i - 1]?.rows.at(-1)?.date ?? ""),
    )
  )
    warnings.push("取引期間が重なっています。");
  if (
    ordered
      .slice(1)
      .some((j) =>
        j.rows.some((row) => row.postings.some((p) => isOpening(p.account))),
      )
  )
    warnings.push("後続ファイルに開始残高があります。");
  return warnings;
}

export function joinJournals(selected: Journal[]) {
  if (selected.length < 2 || selected.some((j) => !j.rows.length || j.error))
    throw new Error("読込済みのファイルを2つ以上選択してください。");
  const rows: Transaction[] = [];
  let absolute = 0;
  for (const journal of selected) {
    for (const row of journal.rows) {
      for (const { amount } of row.postings) {
        absolute += Math.abs(amount);
        if (!Number.isSafeInteger(absolute))
          throw new Error("集計できる金額の上限を超えています。");
      }
      rows.push(row);
    }
  }
  // Stable sort keeps file and entry order for ties. Leave originals untouched.
  return rows
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((row, id) => ({ ...row, id }));
}

// Only the displayed journals participate in an addition or a removal.
export function defaultSelection(
  previous: Journal[],
  active: number[],
  batch: Journal[],
  replace = false,
) {
  const added = batch.filter((j) => j.rows.length && !j.error);
  const displayed = previous.filter((j) => active.includes(j.id));
  return replace && added.length ? added : [...displayed, ...added];
}
