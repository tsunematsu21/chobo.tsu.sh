import { normalizeMerchant } from "./ledger";

export type SearchMode = "any" | "all";

/** Preserve the typed label; compare with the same normalization as the ledger. */
export function appendSearchTerm(terms: string[], input: string): string[] {
  const label = input.trim();
  const normalized = normalizeMerchant(label);
  if (
    !normalized ||
    terms.some((term) => normalizeMerchant(term) === normalized)
  )
    return terms;
  return [...terms, label];
}

export function matchesSearchTerms(
  text: string,
  terms: string[],
  mode: SearchMode,
): boolean {
  if (!terms.length) return true;
  const normalized = normalizeMerchant(text);
  const matches = (term: string) =>
    normalized.includes(normalizeMerchant(term));
  return mode === "any" ? terms.some(matches) : terms.every(matches);
}

/** Safari may report keyCode 229 instead of isComposing on the IME Enter. */
export function isSearchEnter(
  event: Pick<KeyboardEvent, "key" | "isComposing" | "keyCode">,
  composing: boolean,
): boolean {
  return (
    event.key === "Enter" &&
    !composing &&
    !event.isComposing &&
    event.keyCode !== 229
  );
}
