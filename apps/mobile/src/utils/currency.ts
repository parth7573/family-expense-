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
