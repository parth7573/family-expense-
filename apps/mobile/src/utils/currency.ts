export const MAX_EXPENSE_AMOUNT_PAISE = 10_000_000_000;

export function formatPaise(amountPaise: number, locale = 'en-IN'): string {
  if (!Number.isSafeInteger(amountPaise)) {
    throw new RangeError('Amount must be a safe integer in paise.');
  }

  const isNegative = amountPaise < 0;
  const absolutePaise = Math.abs(amountPaise);
  const rupees = Math.floor(absolutePaise / 100);
  const paise = absolutePaise % 100;
  const formattedRupees = new Intl.NumberFormat(locale, {
    maximumFractionDigits: 0,
  }).format(rupees);

  return `${isNegative ? '-' : ''}₹${formattedRupees}.${paise.toString().padStart(2, '0')}`;
}

export function formatShortPaise(amountPaise: number, locale = 'en-IN'): string {
  if (!Number.isSafeInteger(amountPaise)) {
    throw new RangeError('Amount must be a safe integer in paise.');
  }
  return formatShortRupees(amountPaise / 100, locale);
}

export function formatShortRupees(amountRupees: number, locale = 'en-IN'): string {
  if (!Number.isFinite(amountRupees)) {
    throw new RangeError('Amount must be a finite number in rupees.');
  }
  const absolute = Math.abs(amountRupees);
  const [divisor, suffix] =
    absolute >= 10_000_000
      ? [10_000_000, 'Cr']
      : absolute >= 100_000
        ? [100_000, 'L']
        : absolute >= 1_000
          ? [1_000, 'k']
          : [1, ''];
  const formatted = new Intl.NumberFormat(locale, {
    maximumFractionDigits: suffix ? 1 : 0,
  }).format(amountRupees / divisor);
  return `${formatted}${suffix}`;
}

export function parseRupeesToPaise(input: string, allowZero = false): number | null {
  const value = input.replace(/[₹,\s]/g, '');
  if (!value || !/^\d+(?:\.\d{0,2})?$/.test(value)) return null;

  const [rupeesText, paiseText = ''] = value.split('.');
  const rupees = Number(rupeesText);
  const paise = Number(paiseText.padEnd(2, '0'));
  const amountPaise = rupees * 100 + paise;

  if (!Number.isSafeInteger(amountPaise) || amountPaise < (allowZero ? 0 : 1)) return null;
  return amountPaise <= MAX_EXPENSE_AMOUNT_PAISE ? amountPaise : null;
}

export function formatRupeeInput(input: string): string {
  const sanitized = input.replace(/[₹,\s]/g, '').replace(/[^\d.]/g, '');
  const decimalIndex = sanitized.indexOf('.');
  const integerPart = (decimalIndex < 0 ? sanitized : sanitized.slice(0, decimalIndex))
    .replace(/^0+(?=\d)/, '')
    .slice(0, 9);
  const decimalPart =
    decimalIndex < 0
      ? undefined
      : sanitized
          .slice(decimalIndex + 1)
          .replace(/\./g, '')
          .slice(0, 2);
  const formattedInteger = integerPart
    ? new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(Number(integerPart))
    : '';

  if (decimalPart === undefined) return formattedInteger;
  return `${formattedInteger || '0'}.${decimalPart}`;
}
