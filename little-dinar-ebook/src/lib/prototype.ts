// Prototype builds show a few pages of the book, for demos.
// Set VITE_PROTOTYPE_PAGES at build time, e.g. "1,4,7,9" (see vite.prototype.config.ts).
// Without it PROTOTYPE_PAGES is null and the book behaves exactly as the full 15-page build.

export function parsePrototypePages(raw: string | undefined, total: number): number[] | null {
  if (!raw) return null;
  const list = [...new Set(raw.split(',').map((x) => Number(x.trim())))]
    .filter((n) => Number.isInteger(n) && n >= 1 && n <= total)
    .sort((a, b) => a - b);
  return list.length ? list : null;
}

export const PROTOTYPE_PAGES: readonly number[] | null = parsePrototypePages(
  import.meta.env?.VITE_PROTOTYPE_PAGES as string | undefined,
  15,
);

export const inBook = (n: number, list: readonly number[] | null = PROTOTYPE_PAGES) => !list || list.includes(n);

/**
 * The page a request for `target` lands on when coming from `from`.
 * A page outside the prototype resolves to the nearest included page in the direction of travel,
 * so "Next" on page 4 opens page 7. Returns null when there is nothing further that way.
 */
export function resolvePage(from: number, target: number, total: number, list: readonly number[] | null = PROTOTYPE_PAGES): number | null {
  if (target < 1 || target > total) return null;
  if (!list || list.includes(target)) return target;
  if (target > from) return list.find((n) => n > target) ?? null;
  if (target < from) return [...list].reverse().find((n) => n < target) ?? null;
  return list[0] ?? null;
}

export const prototypeCopy = {
  banner: { ar: 'نسخة تجريبية داخلية · {n} صفحات من 15', en: 'Internal prototype · {n} of 15 pages' },
  fullBook: { ar: 'في الكتاب الكامل', en: 'In the full book' },
} as const;
