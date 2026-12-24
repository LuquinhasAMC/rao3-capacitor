export { cn } from "cn"

/** Abrevia números grandes: 1000 -> 1.0K, 1500000 -> 1.5M. */
export function compactNumber(n: number): string {
  const abs = Math.abs(n);
  if (abs <= 999) return String(n);
  const units = [
    { v: 1_000_000_000, s: 'B' },
    { v: 1_000_000, s: 'M' },
    { v: 1_000, s: 'K' },
  ];
  for (const u of units) {
    if (abs >= u.v) {
      const value = abs / u.v;
      const truncated = Math.trunc(value * 10) / 10;
      const text = truncated.toFixed(1);
      return `${n < 0 ? '-' : ''}${text}${u.s}`;
    }
  }
  return String(n);
}
