import {
  isExpense,
  isIncome,
  isSource,
  parseLedgerText,
  type Transaction,
} from "./ledger";
import { isOpening } from "./statements";

export type Journal = {
  id: number;
  name: string;
  rows: Transaction[];
  alternateDate?: boolean;
  error?: string;
};

export async function readJournal(file: File, id: number): Promise<Journal> {
  const journal: Journal = { name: file.name, id, rows: [] };
  try {
    if (file.size > 50 * 1024 * 1024)
      throw new Error("50 MB以下のJSONを選んでください。");
    const text = await file.text();
    if (!text.trim()) throw new Error("空のファイルです。");
    journal.rows = parseLedgerText(text, () => {
      journal.alternateDate = true;
    });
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

// Inputs are sorted by the parser. Never infer duplicate or carry-forward rows.
export function joinJournals(selected: Journal[]) {
  if (selected.length < 2 || selected.some((j) => !j.rows.length || j.error))
    throw new Error("読込済みのファイルを2つ以上選択してください。");
  const ordered = [...selected].sort((a, b) =>
    (a.rows[0]?.date ?? "").localeCompare(b.rows[0]?.date ?? ""),
  );
  const rows: Transaction[] = [];
  let absolute = 0;
  for (const journal of ordered) {
    const first = journal.rows[0];
    if (!first || first.date <= (rows.at(-1)?.date ?? ""))
      throw new Error(
        "取引期間が重複しています。同じファイルや取引が含まれていないか確認してください。",
      );
    if (journal.alternateDate)
      throw new Error("仕訳日・副日付を含むため期間を確定できません。");
    for (const row of journal.rows) {
      let sum = 0;
      const opening = row.postings.some((p) => isOpening(p.account));
      if (
        opening &&
        (journal !== ordered[0] ||
          row.date !== first.date ||
          !row.postings.some((p) => isSource(p.account)))
      )
        throw new Error("開始残高の繰越を二重計上する可能性があります。");
      for (const { amount, account } of row.postings) {
        if (
          !isSource(account) &&
          !(opening
            ? isOpening(account)
            : isIncome(account) || isExpense(account))
        )
          throw new Error(
            "資本・未対応科目または混合仕訳があり、繰越の有無を判断できません。",
          );
        absolute += Math.abs(amount);
        if (!Number.isSafeInteger(absolute))
          throw new Error("集計できる金額の上限を超えています。");
        sum += amount;
      }
      if (sum !== 0) throw new Error("貸借が一致しない取引があります。");
      rows.push({ ...row, id: rows.length });
    }
  }
  return rows;
}

// A removal can break continuity, so restore one surviving journal.
export function afterRemoval(remaining: Journal[], active: number[]) {
  return (
    remaining.find((j) => active.includes(j.id)) ??
    remaining.find((j) => j.rows.length)
  );
}
