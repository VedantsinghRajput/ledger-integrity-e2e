/**
 * Money helpers.
 *
 * Never compare money as floating point numbers: 0.1 + 0.2 !== 0.3 in JavaScript.
 * We convert every amount to integer cents first and compare those.
 */

/** "$1,234.56" | "-$50.00" | "($50.00)" -> 123456 | -5000 | -5000 */
export function toCents(text: string): number {
  const trimmed = text.trim();
  const negative = trimmed.startsWith('-') || /^\(.*\)$/.test(trimmed);
  const digits = trimmed.replace(/[^0-9.]/g, '');
  if (!digits) throw new Error(`Cannot parse money value from "${text}"`);
  const [whole, fraction = ''] = digits.split('.');
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0').slice(0, 2));
  return negative ? -cents : cents;
}

/**
 * 515.5 -> 51550. For numbers that come from ParaBank's JSON API.
 * Math.round removes floating point noise such as 19.99 * 100 = 1998.9999999999998.
 */
export function dollarsToCents(dollars: number): number {
  return Math.round(dollars * 100);
}

/** 123456 -> "1234.56" (the format ParaBank's amount inputs expect) */
export function centsToInput(cents: number): string {
  return (cents / 100).toFixed(2);
}

/** 123456 -> "$1,234.56" (the format ParaBank displays) */
export function formatUsd(cents: number): string {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(cents);
  const whole = Math.floor(abs / 100).toLocaleString('en-US');
  return `${sign}$${whole}.${String(abs % 100).padStart(2, '0')}`;
}
