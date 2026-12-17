const IST_OFFSET_MINUTES = 5 * 60 + 30;
const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;

export interface DateRange {
  start: Date;
  end: Date;
}

export interface IstDateParts {
  year: number;
  month: number;
  day: number;
}

export function getIstDayRange(date: Date | string): DateRange {
  const { year, month, day } = getIstDateParts(date);
  const start = istMidnightUtc(year, month, day);
  return { start, end: new Date(start.getTime() + DAY_IN_MILLISECONDS) };
}

export function getIstMonthRange(year: number, month: number): DateRange {
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    throw new RangeError('Provide a valid year and month (1-12).');
  }

  const start = istMidnightUtc(year, month, 1);
  const nextMonth = month === 12 ? 1 : month + 1;
  const nextYear = month === 12 ? year + 1 : year;
  return { start, end: istMidnightUtc(nextYear, nextMonth, 1) };
}

export function getIstDateParts(date: Date | string): IstDateParts {
  if (typeof date === 'string') {
    const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
    if (dateOnly) {
      const [, yearText, monthText, dayText] = dateOnly;
      const year = Number(yearText);
      const month = Number(monthText);
      const day = Number(dayText);
      if (isValidDateParts(year, month, day)) return { year, month, day };
      throw new RangeError('Provide a valid calendar date.');
    }
  }

  const instant = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(instant.getTime())) throw new RangeError('Provide a valid date.');

  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(instant);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return {
    year: Number(values.year),
    month: Number(values.month),
    day: Number(values.day),
  };
}

function istMidnightUtc(year: number, month: number, day: number): Date {
  return new Date(Date.UTC(year, month - 1, day) - IST_OFFSET_MINUTES * 60 * 1000);
}

function isValidDateParts(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const candidate = new Date(Date.UTC(year, month - 1, day));
  return (
    candidate.getUTCFullYear() === year &&
    candidate.getUTCMonth() === month - 1 &&
    candidate.getUTCDate() === day
  );
}
