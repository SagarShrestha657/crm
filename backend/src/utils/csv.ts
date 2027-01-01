const FORMULA_PREFIX = /^[=+\-@\t\r]/;

/**
 * Prevents CSV/Excel formula injection (CWE-1236) and formats per RFC-4180.
 */
export function sanitizeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  const safe = FORMULA_PREFIX.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function buildCsv<T extends Record<string, unknown>>(
  rows: T[],
  columns: Array<{ key: keyof T; header: string }>
): string {
  const headerLine = columns.map((c) => sanitizeCsvCell(c.header)).join(',');
  const dataLines = rows.map((row) => columns.map((c) => sanitizeCsvCell(row[c.key])).join(','));
  return [headerLine, ...dataLines].join('\r\n');
}
