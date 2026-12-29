import type { AppSettings } from '../types';
import { parseISODate, toISODate } from './format.ts';

export const validDate = (s: string) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s)
  && toISODate(parseISODate(s)) === s;
export const validMonth = (s: string) => typeof s === 'string' && validDate(s + '-01');

export function shiftMonth(key: string, delta: number) {
  const d = parseISODate(key + '-01');
  d.setMonth(d.getMonth() + delta);
  return toISODate(d).slice(0, 7);
}

export const monthName = (key: string) => parseISODate(key + '-01')
  .toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });

export function periodStart(key: string, settings: AppSettings) {
  const day = settings.previousCycles?.find(c => key < c.until)?.day ?? settings.monthStartDay;
  const date = parseISODate(key + '-01');
  if (day > 1) {
    date.setDate(0);
    date.setDate(Math.min(date.getDate(), day));
  }
  return toISODate(date);
}

export function periodOf(date: string, settings: AppSettings) {
  const key = date.slice(0, 7);
  const next = shiftMonth(key, 1);
  return date >= periodStart(next, settings) ? next : key;
}

export function periodRange(key: string, settings: AppSettings) {
  const start = periodStart(key, settings);
  const end = periodStart(shiftMonth(key, 1), settings);
  const last = parseISODate(end);
  last.setDate(last.getDate() - 1);
  const fmt = (d: Date) => d.toLocaleDateString('id-ID', {day: 'numeric', month: 'short', year: 'numeric'});
  return { start, end, label: fmt(parseISODate(start)) + ' – ' + fmt(last) };
}

// Only the currently open cycle can be shortened or extended.
export function changeCycle(settings: AppSettings, day: number, today: string) {
  const until = shiftMonth(periodOf(today, settings), 1);
  const history = settings.previousCycles ?? [];
  const previousCycles = history.at(-1)?.until === until ? history :
    [...history, { until, day: settings.monthStartDay }];
  return { ...settings, previousCycles, monthStartDay: day };
}
