import { parseLedgerText, type Transaction } from "./ledger";
import { isOpening } from "./statements";

export type Journal = {
  id: number;
  name: string;
  rows: Transaction[];
  error?: string;
  // SHA-256 when available, otherwise exact bytes for non-secure local previews.
  identity?: Uint8Array;
};

export async function readJournal(file: File, id: number): Promise<Journal> {
  const journal: Journal = { name: file.name, id, rows: [] };
  try {
    if (file.size > 50 * 1024 * 1024)
      throw new Error("50MB以下のJSONを選んでください。");
    const bytes = await file.arrayBuffer();
    let text: string;
    try {
      text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch {
      journal.error =
        "UTF-8として読み込めません。hledgerからJSONを書き出し直してください。";
      return journal;
    }
    if (!text.trim()) throw new Error("空のファイルです。");
    const rows = parseLedgerText(text);
    if (rows.length)
      journal.identity = new Uint8Array(
        globalThis.crypto?.subtle
          ? await crypto.subtle.digest("SHA-256", bytes)
          : bytes,
      );
    journal.rows = rows;
    if (!journal.rows.length) journal.error = "帳簿に取引がありません。";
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
    warnings.push("後続ファイルに期首残高があります。");
  return warnings;
}

export function joinJournals(selected: Journal[]) {
  if (selected.length < 2 || selected.some((j) => !j.rows.length || j.error))
    throw new Error("読み込み済みのファイルを2つ以上選んでください。");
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

export function classifyImports(previous: Journal[], batch: Journal[]) {
  const known = previous.filter((j) => j.rows.length);
  const accepted: Journal[] = [];
  const conflicts: Journal[] = [];
  let skipped = 0;
  let keepPrevious = false;
  for (const journal of batch) {
    if (!journal.rows.length || journal.error) {
      keepPrevious = true;
      accepted.push(journal);
      continue;
    }
    const key = journal.identity;
    const duplicate =
      key &&
      known.find(
        (j) =>
          j.identity?.length === key.length &&
          key.every((v, i) => j.identity?.[i] === v),
      );
    if (duplicate) {
      if (previous.includes(duplicate)) keepPrevious = true;
      skipped++;
      continue;
    }
    const match = known.find((j) => j.name === journal.name);
    if (match) {
      if (previous.includes(match)) keepPrevious = true;
      conflicts.push(journal);
    } else accepted.push(journal);
    known.push(journal);
  }
  return { accepted, conflicts, skipped, keepPrevious };
}

// Preserve the target ID so both displayed and checked selections survive.
export function replaceJournal(
  current: Journal[],
  id: number,
  incoming: Journal,
) {
  if (
    !incoming.rows.length ||
    incoming.error ||
    !current.some(
      (j) => j.id === id && j.rows.length && j.name === incoming.name,
    )
  )
    throw new Error("置き換えるファイルを確認してください。");
  return current.map((j) => (j.id === id ? { ...incoming, id } : j));
}
