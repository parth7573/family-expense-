const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;

export interface ReportWeekDateRange {
  startDate: string;
  endDate: string;
}

export function getReportWeekDateRange(
  year: number,
  month: number,
  now: Date,
): ReportWeekDateRange {
  if (!Number.isInteger(year) || year < 2000 || year > 9999) {
    throw new RangeError('Provide a valid report year.');
  }
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    throw new RangeError('Provide a valid report month (1-12).');
  }
  if (Number.isNaN(now.getTime())) throw new RangeError('Provide a valid current date.');

  const today = getIstDateParts(now);
  const isCurrentMonth = today.year === year && today.month === month;
  const endDay = isCurrentMonth ? today.day : new Date(Date.UTC(year, month, 0)).getUTCDate();
  const end = new Date(Date.UTC(year, month - 1, endDay));
  const start = new Date(end.getTime() - 6 * DAY_IN_MILLISECONDS);

  return {
    startDate: start.toISOString().slice(0, 10),
    endDate: end.toISOString().slice(0, 10),
  };
}

function getIstDateParts(date: Date): { year: number; month: number; day: number } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return {
    year: Number(values.year),
    month: Number(values.month),
    day: Number(values.day),
  };
}
