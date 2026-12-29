import type { Account, AppSettings, Budget, Category, MemoNote, RecurringRule, Transaction } from '../types';
import { CURRENCIES } from '../utils/format.ts';
import { transactionError } from '../utils/ledger.ts';
import { validMoney } from '../utils/money.ts';
import { validDate, validMonth } from '../utils/periods.ts';

export interface PersistedState {
  transactions: Transaction[];
  categories: Category[];
  accounts: Account[];
  budgets: Budget[];
  memos: MemoNote[];
  recurring: RecurringRule[];
  settings: AppSettings;
}

export const STORAGE_KEY = 'many-money-state-v8';
export const RECOVERY_KEY = STORAGE_KEY + '-recovery';
const groups = ['cash','bank','card','debit','savings','prepaid','investment','overdraft','loan','insurance','other'];
const string = (x: unknown): x is string => typeof x === 'string';
const name = (x: unknown) => string(x) && x.trim().length > 0;
const strings = (x: unknown) => Array.isArray(x) && x.every(string);
const day = (d: number) => Number.isInteger(d) && d >= 1 && d <= 31;

export function portableBook(book: PersistedState) {
  const { pinEnabled, pinCode, ...settings } = book.settings;
  return { ...book, schemaVersion: 1, settings };
}

// Accept complete pre-version v8 exports too. Never fill missing financial collections.
export function readBook(input: unknown, device?: AppSettings): PersistedState {
  return validateBook(input, device, false);
}

// Old forms allowed empty dates and self-transfers. Keep such local rows editable
// without permitting a file or cloud download to introduce them.
export function readLocalBook(input: unknown): PersistedState {
  return validateBook(input, undefined, true);
}

function validateBook(input: unknown, device: AppSettings | undefined, local: boolean): PersistedState {
  const b = input as PersistedState & {schemaVersion?: number};
  const fail = () => { throw new Error('Cadangan tidak lengkap atau berisi data yang tidak valid.'); };
  if (!b || (b.schemaVersion !== undefined && b.schemaVersion !== 1)) fail();
  for (const list of [b.accounts,b.categories,b.transactions,b.budgets,b.memos,b.recurring]) {
    if (!Array.isArray(list) || !list.every(x => x && name(x.id)) ||
        new Set(list.map(x => x.id)).size !== list.length) fail();
  }
  const s = b.settings;
  if (!s || !string(s.currency) || !Object.hasOwn(CURRENCIES,s.currency) ||
      !['dark','light'].includes(s.theme) || !['cloud','obsidian'].includes(s.bgPreset) ||
      !['id','en'].includes(s.language) || !strings(s.tags) || !day(s.monthStartDay) ||
      ![s.hasOnboarded,s.showDecimals,s.reminderEnabled,s.carryOverBalance].every(v => typeof v === 'boolean') ||
      (s.carryOverCategories !== undefined && typeof s.carryOverCategories !== 'boolean') ||
      !string(s.reminderTime) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(s.reminderTime)) fail();
  if ((!device || b.schemaVersion === undefined) &&
      (!string(s.pinCode) || !/^\d{4}$/.test(s.pinCode) || typeof s.pinEnabled !== 'boolean')) fail();
  if (s.previousCycles !== undefined && (!Array.isArray(s.previousCycles) ||
      !s.previousCycles.every((c,i,arr) => validMonth(c.until) && day(c.day) && (!i || arr[i-1].until < c.until)))) fail();

  const money = (n: number) => validMoney(n,s.currency);
  if (!b.accounts.length || !b.accounts.every(a => name(a.name) && groups.includes(a.group) &&
      money(a.initialBalance) && typeof a.includeInTotal === 'boolean' &&
      (a.description === undefined || string(a.description)) &&
      [a.payable,a.unpaid].every(n => n === undefined || (money(n) && n >= 0)))) fail();
  if (!b.categories.every(c => c.id !== 'total' && name(c.name) && string(c.emoji) && string(c.color) &&
      ['income','expense'].includes(c.type))) fail();
  for (const t of b.transactions) {
    if (!string(t.title) || !string(t.time) || !string(t.categoryId) ||
        (t.type === 'transfer' ? t.categoryId !== '' : t.toAccountId !== undefined) ||
        (t.tags !== undefined && !strings(t.tags)) || (t.description !== undefined && !string(t.description)) ||
        (t.isFavorite !== undefined && typeof t.isFavorite !== 'boolean')) fail();
    const editable = local && !t.allocations && ['income','expense','transfer'].includes(t.type)
      && string(t.date) && string(t.accountId) && validMoney(t.amount) && t.amount > 0;
    if (!editable && transactionError(t,b)) fail();
  }
  const keys = new Set<string>();
  for (const limit of b.budgets) {
    const key = (limit.period ?? '*') + '/' + limit.categoryId;
    if (keys.has(key) || !money(limit.amount) || limit.amount < 0 ||
        (limit.period !== undefined && !validMonth(limit.period)) ||
        (limit.categoryId !== 'total' && !b.categories.some(c => c.id === limit.categoryId && c.type === 'expense'))) fail();
    keys.add(key);
  }
  if (!b.memos.every(m => validDate(m.date) && string(m.title) && string(m.content))) fail();
  if (!b.recurring.every(r => name(r.title) && money(r.amount) && r.amount > 0 &&
      typeof r.active === 'boolean' && ['daily','weekly','monthly','yearly'].includes(r.frequency) &&
      (r.dayOfMonth === undefined || day(r.dayOfMonth)) && b.accounts.some(a => a.id === r.accountId) &&
      b.categories.some(c => c.id === r.categoryId && c.type === r.type))) fail();
  return { ...b, settings: device ? {...s,pinCode:device.pinCode,pinEnabled:device.pinEnabled} : s };
}

export function summary(b: PersistedState) {
  return [b.settings.currency, b.transactions.length + ' transaksi', b.accounts.length + ' rekening',
    b.categories.length + ' kategori', b.budgets.length + ' batas', b.memos.length + ' memo',
    b.recurring.length + ' jadwal'].join(', ');
}

// Write the recovery copy first. A failed setItem leaves the active key intact.
export function replaceBook(storage: Storage, before: PersistedState, after: PersistedState) {
  readBook(after);
  const raw = storage.getItem(STORAGE_KEY);
  readBook(before);
  if (raw !== null && JSON.stringify(readBook(JSON.parse(raw))) !== JSON.stringify(before))
    throw new Error('Buku telah berubah.');
  storage.setItem(RECOVERY_KEY, raw ?? JSON.stringify(before));
  storage.setItem(STORAGE_KEY, JSON.stringify(after));
}
