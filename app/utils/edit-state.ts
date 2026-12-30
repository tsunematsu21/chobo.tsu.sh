import type { Range } from "./period";

// Compare editable data, not reactive proxies or object insertion order.
// Arrays retain ordering because series and widget positions are meaningful.
export function editSignature(value: unknown): string {
  return JSON.stringify(value, (_key, item: unknown) => {
    if (item && typeof item === "object" && !Array.isArray(item)) {
      const object = item as Record<string, unknown>;
      return Object.fromEntries(
        Object.keys(object)
          .sort()
          .map((key) => [key, object[key]]),
      );
    }
    return item;
  });
}

export function sameRange(a: Range, b: Range): boolean {
  return a.start === b.start && a.end === b.end && !!a.all === !!b.all;
}
