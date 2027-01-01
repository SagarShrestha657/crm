/**
 * Returns today's calendar date (YYYY-MM-DD) in UTC.
 * All timestamps are stored and returned by the backend in UTC ISO-8601 format;
 * the browser converts between local timezone and UTC at the UI boundary.
 */
export function getUtcToday(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function toUtcIso(date: Date | string): string {
  return date instanceof Date ? date.toISOString() : new Date(date).toISOString();
}

export function isTaskOverdue(status: string, dueDate: string, today = getUtcToday()): boolean {
  return status !== 'Completed' && Boolean(dueDate) && dueDate < today;
}

const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function parseRangeStart(value: string): Date {
  return DATE_ONLY_REGEX.test(value) ? new Date(`${value}T00:00:00.000Z`) : new Date(value);
}

export function parseRangeEnd(value: string): Date {
  return DATE_ONLY_REGEX.test(value) ? new Date(`${value}T23:59:59.999Z`) : new Date(value);
}
