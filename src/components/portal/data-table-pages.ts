/** Page numbers to render (no gaps), at most `max`, window centred on `page` when possible. */
export function visiblePages(page: number, totalPages: number, max = 5): number[] {
  if (totalPages <= 0) return [];
  const count = Math.min(max, totalPages);
  let start = Math.max(1, page - Math.floor(count / 2));
  if (start + count - 1 > totalPages) start = totalPages - count + 1;
  return Array.from({ length: count }, (_, i) => start + i);
}
