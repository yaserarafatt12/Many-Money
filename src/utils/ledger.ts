import type { Account, AppSettings, Budget, Category, Transaction } from '../types';
import { units, validMoney } from './money.ts';
import { periodOf, periodRange, validDate, validMonth } from './periods.ts';

type Book = { accounts: Account[]; categories: Category[]; settings: AppSettings };
export function transactionError(tx: Omit<Transaction, 'id'>, book: Book): string | null {
  const { accounts, categories, settings } = book;
  if (!validDate(tx.date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(tx.time)) return 'Periksa tanggal dan waktu.';
  if (!validMoney(tx.amount, settings.currency) || tx.amount <= 0) return 'Periksa nominal dan mata uang.';
  if (!accounts.some(a => a.id === tx.accountId)) return 'Pilih rekening asal.';
  if (tx.type === 'transfer') {
    if (tx.accountId === tx.toAccountId || !accounts.some(a => a.id === tx.toAccountId))
      return 'Pilih dua rekening berbeda. Tambah rekening di Aset bila perlu.';
  } else if (!categories.some(c => c.id === tx.categoryId && c.type === tx.type)) {
    return 'Pilih kategori yang sesuai.';
  }
  if (tx.allocations !== undefined) {
    if (tx.type !== 'income' || !Array.isArray(tx.allocations)) return 'Hanya pemasukan yang bisa dibagi.';
    let left = units(tx.amount);
    for (const row of tx.allocations) {
      if (!validMonth(row.period) || row.period < periodOf(tx.date, settings))
        return 'Pilih periode mulai tanggal penerimaan atau setelahnya.';
      if (row.categoryId !== undefined && !categories.some(c => c.id === row.categoryId && c.type === 'expense'))
        return 'Pilih pos pengeluaran yang tersedia.';
      if (!validMoney(row.amount, settings.currency) || row.amount <= 0) return 'Periksa jumlah yang disisihkan.';
      left -= units(row.amount);
    }
    if (left < 0) return 'Pembagian melebihi pemasukan.';
  }
  return null;
}

export function balancesAt(accounts: Account[], transactions: Transaction[], today: string) {
  const map = new Map(accounts.map(a => [a.id, units(a.initialBalance)]));
  for (const tx of transactions) {
    if (tx.date > today || !validDate(tx.date)) continue;
    const n = units(tx.amount);
    map.set(tx.accountId, (map.get(tx.accountId) ?? 0) + (tx.type === 'income' ? n : -n));
    if (tx.type === 'transfer' && tx.toAccountId)
      map.set(tx.toAccountId, (map.get(tx.toAccountId) ?? 0) + n);
  }
  return Object.fromEntries([...map].map(([id, amount]) => [id, amount / 100]));
}

export function limitsFor(budgets: Budget[], key: string) {
  const map = new Map(budgets.filter(b => !b.period).map(b => [b.categoryId, b]));
  for (const b of budgets) if (b.period === key) map.set(b.categoryId, b);
  return [...map.values()];
}

export function budgetPlan(book: Book & { transactions: Transaction[]; budgets: Budget[] }, key: string, today: string) {
  const { settings, accounts, transactions, categories } = book;
  const range = periodRange(key, settings);
  const sources: { tx: Transaction; amount: number }[] = [];
  const reserved = new Map<string, number>();
  const positions = new Map<string, { spent: number; funded: number }>();
  const history = new Map<string, Map<string, number>>();
  function record(period: string, id: string, delta: number) {
    if (!settings.carryOverBalance || !settings.carryOverCategories) return;
    const changes = history.get(period) ?? new Map<string,number>();
    changes.set(id, (changes.get(id) ?? 0) + delta);
    history.set(period, changes);
  }
  for (const c of categories) if (c.type === 'expense') positions.set(c.id, { spent: 0, funded: 0 });
  let opening = accounts.reduce((sum,a) => sum + (a.includeInTotal ? units(a.initialBalance) : 0), 0);
  let income = 0;
  let spent = 0;
  let planned = 0;
  for (const tx of transactions) {
    if (tx.date >= range.end || !validDate(tx.date) || tx.type === 'transfer') continue;
    const earlier = tx.date < range.start;
    const n = units(tx.amount);
    if (tx.date > today) {
      if (!earlier && tx.type === 'expense') planned += n;
      continue;
    }
    if (tx.type === 'expense') {
      const pos = positions.get(tx.categoryId);
      if (earlier) {
        opening -= n;
        if (pos) record(periodOf(tx.date, settings), tx.categoryId, -n);
      } else {
        spent += n;
        if (pos) pos.spent += n;
      }
      continue;
    }
    // Assign each part exactly once. The unsplit remainder follows the receipt date.
    let remainder = n;
    let assigned = 0;
    for (const row of tx.allocations ?? []) {
      const part = units(row.amount);
      remainder -= part;
      const pos = row.categoryId && positions.get(row.categoryId);
      if (row.period < key) {
        opening += part;
        if (row.categoryId) record(row.period, row.categoryId, part);
      } else if (row.period === key) {
        assigned += part;
        if (pos) pos.funded += part;
      } else if (!earlier) {
        reserved.set(row.period, (reserved.get(row.period) ?? 0) + part);
      }
    }
    if (earlier) opening += remainder;
    else assigned += remainder;
    if (assigned) {
      income += assigned;
      sources.push({ tx, amount: assigned / 100 });
    }
  }
  const carry = settings.carryOverBalance ? opening : Math.min(0, opening);
  const available = carry + income - spent;
  let divided = 0;
  const periods = [...history.keys()].sort();
  for (const [id, pos] of positions) {
    // Unfunded spending already reduced the free balance in that cycle.
    let left = 0;
    for (const period of periods) left = Math.max(0, left + (history.get(period)?.get(id) ?? 0));
    pos.funded += left;
    divided += Math.max(0, pos.funded - pos.spent);
    pos.spent /= 100;
    pos.funded /= 100;
  }
  return { key, range, sources, positions, reserved: [...reserved].map(([period, n]) => ({period, amount:n / 100})),
    limits: limitsFor(book.budgets, key), available: available / 100, carry: carry / 100,
    spent: spent / 100, planned: planned / 100, free: (available - divided) / 100 };
}

export type Plan = ReturnType<typeof budgetPlan>;
