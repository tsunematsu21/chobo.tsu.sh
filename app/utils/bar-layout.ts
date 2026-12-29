// Each side of the zero line has its own accumulator.
export function barLayout(rows: (number | null)[][], stacked: boolean) {
  let min = 0,
    max = 0;
  const groups = rows.map((row) => {
    let positive = 0,
      negative = 0;
    return row.map((value) => {
      const n = value ?? 0;
      const start = stacked ? (n < 0 ? negative : positive) : 0;
      const end = start + n;
      if (n < 0) negative = end;
      else positive = end;
      min = Math.min(min, end);
      max = Math.max(max, end);
      return { value, start, end };
    });
  });
  const pos = (n: number) => (100 * (n - min)) / (max - min || 1);
  return { groups, min, max, zero: pos(0), pos };
}
