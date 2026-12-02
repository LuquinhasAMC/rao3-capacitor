export function formatCount(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
  return String(n);
}
export function parseCount(raw: string): number {
  const s = raw.replace(/,/g, '').trim().toLowerCase();
  if (s.endsWith('k')) return Math.round(parseFloat(s) * 1000);
  if (s.endsWith('m')) return Math.round(parseFloat(s) * 1_000_000);
  const n = parseInt(s, 10);
  return Number.isNaN(n) ? 0 : n;
}
export function truncate(s: string, max = 120): string {
  return s.length > max ? `${s.slice(0, max - 1).trim()}…` : s;
}
export function nowIso(): string { return new Date().toISOString(); }
