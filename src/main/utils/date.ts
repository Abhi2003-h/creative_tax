import { format, parse, isValid, differenceInDays, startOfDay, addDays } from 'date-fns';

export const DATE_FORMAT = 'dd-MM-yyyy';
export const DB_DATE_FORMAT = 'yyyy-MM-dd';
export const DISPLAY_DATE_FORMAT = 'dd/MM/yyyy';

export function formatDate(date: Date | string, fmt: string = DISPLAY_DATE_FORMAT): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return isValid(d) ? format(d, fmt) : '';
}

export function formatDbDate(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return isValid(d) ? format(d, DB_DATE_FORMAT) : '';
}

export function parseDate(dateStr: string, fmt: string = DATE_FORMAT): Date | null {
  const parsed = parse(dateStr, fmt, new Date());
  return isValid(parsed) ? parsed : null;
}

export function daysBetween(date1: Date | string, date2: Date | string): number {
  const d1 = typeof date1 === 'string' ? new Date(date1) : date1;
  const d2 = typeof date2 === 'string' ? new Date(date2) : date2;
  return differenceInDays(startOfDay(d1), startOfDay(d2));
}

export function getFinancialYear(date: Date = new Date()): { start: Date; end: Date; label: string } {
  const year = date.getMonth() >= 3 ? date.getFullYear() : date.getFullYear() - 1;
  const start = new Date(year, 3, 1); // April 1
  const end = new Date(year + 1, 2, 31); // March 31
  return {
    start,
    end,
    label: `${year}-${(year + 1).toString().slice(-2)}`,
  };
}

export function getGSTReturnPeriod(date: Date = new Date()): string {
  // Format: MMYYYY
  return format(date, 'MMyyyy');
}

export function isDateInRange(date: Date | string, start: Date | string, end: Date | string): boolean {
  const d = typeof date === 'string' ? new Date(date) : date;
  const s = typeof start === 'string' ? new Date(start) : start;
  const e = typeof end === 'string' ? new Date(end) : end;
  return d >= startOfDay(s) && d <= startOfDay(addDays(e, 1));
}
