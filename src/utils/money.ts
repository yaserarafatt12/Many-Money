import type { CurrencyCode } from '../types';
import { CURRENCIES } from './format.ts';

// Keep v8 amounts in major units. Do all ledger arithmetic in hundredths.
export const units = (amount: number) => Math.round(amount * 100);
export function validMoney(amount: number, currency?: CurrencyCode) {
  return Number.isFinite(amount) && Number.isSafeInteger(units(amount)) &&
    units(amount) / 100 === amount &&
    (!currency || CURRENCIES[currency].decimals > 0 || Number.isInteger(amount));
}

export function parseMoney(input: string, currency?: CurrencyCode): number | null {
  let value = input.trim();
  if (currency) {
    for (const prefix of [currency, CURRENCIES[currency].symbol]) {
      if (value.toLowerCase().startsWith(prefix.toLowerCase())) {
        value = value.slice(prefix.length).trim();
        break;
      }
    }
  }
  const sign = value.startsWith('-') ? -1 : 1;
  if (sign < 0) value = value.slice(1);
  const fraction = value.match(/([.,])(\d{1,2})$/);
  const whole = fraction ? value.slice(0, -fraction[0].length) : value;
  if (!/^\d+$/.test(whole)) {
    const grouped = whole.match(/^[1-9]\d{0,2}([.,])\d{3}(?:\1\d{3})*$/);
    if (!grouped || grouped[1] === fraction?.[1]) return null;
  }
  const cents = Number(whole.replace(/[.,]/g, '') + (fraction?.[2] ?? '').padEnd(2, '0'));
  const amount = sign * cents / 100;
  return units(Math.abs(amount)) === cents && validMoney(amount, currency) ? amount : null;
}

// Operators are accepted only when the calculator is open.
export function calculate(input: string, currency: CurrencyCode) {
  const tokens = input.split(/([+*/-])/);
  let sum = 0;
  let term = 0;
  for (let i = 0; i < tokens.length; i += 2) {
    const n = parseMoney(tokens[i], currency);
    if (n === null) return null;
    const op = tokens[i - 1];
    if (op === '*') term *= n;
    else if (op === '/') term /= n;
    else {
      sum += term;
      term = op === '-' ? -n : n;
    }
  }
  const result = units(sum + term) / 100;
  return validMoney(result, currency) ? result : null;
}
