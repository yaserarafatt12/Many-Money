import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  Account,
  AppSettings,
  Budget,
  Category,
  MemoNote,
  RecurringRule,
  Transaction,
} from '../types';
import {
  DEFAULT_ACCOUNTS,
  DEFAULT_BUDGETS,
  DEFAULT_CATEGORIES,
  DEFAULT_MEMOS,
  DEFAULT_RECURRING,
  DEFAULT_SETTINGS,
  DEFAULT_TRANSACTIONS,
} from '../data/seed';
import { supabase } from '../lib/supabase';

import { balancesAt, budgetPlan, transactionError, type Plan } from '../utils/ledger';
import { periodOf, validMonth } from '../utils/periods';
import { validMoney } from '../utils/money';
import { toISODate } from '../utils/format';
import { STORAGE_KEY, RECOVERY_KEY, readBook, readLocalBook, replaceBook, portableBook, summary, type PersistedState } from './backup';

const emptyBook: PersistedState = {
  transactions: DEFAULT_TRANSACTIONS, categories: DEFAULT_CATEGORIES, accounts: DEFAULT_ACCOUNTS,
  budgets: DEFAULT_BUDGETS, memos: DEFAULT_MEMOS, recurring: DEFAULT_RECURRING, settings: DEFAULT_SETTINGS,
};

function loadState() {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem('many-money-state-v7');
    return { book: raw === null ? emptyBook : readLocalBook(JSON.parse(raw)), blocked: false, raw };
  } catch {
    return { book: emptyBook, blocked: true, raw };
  }
}

function download(text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'many-money-' + toISODate(new Date()) + '.json';
  a.click();
  URL.revokeObjectURL(url);
}

interface MoneyContextValue {
  transactions: Transaction[];
  categories: Category[];
  accounts: Account[];
  accountBalances: Record<string, number>;
  budgets: Budget[];
  memos: MemoNote[];
  recurring: RecurringRule[];
  settings: AppSettings;
  // Transaction CRUD
  addTransaction: (tx: Omit<Transaction, 'id'>) => void;
  updateTransaction: (id: string, patch: Partial<Transaction>) => void;
  deleteTransaction: (id: string) => void;
  toggleFavorite: (id: string) => void;
  // Category CRUD
  addCategory: (cat: Omit<Category, 'id'>) => void;
  deleteCategory: (id: string) => void;
  // Account CRUD
  addAccount: (acc: Omit<Account, 'id'>) => void;
  updateAccount: (id: string, patch: Partial<Account>) => void;
  deleteAccount: (id: string) => void;
  reorderAccount: (fromId: string, toId: string) => void;
  // Budget CRUD
  today: string;
  plan: Plan;
  needsReview: Transaction[];
  selectPeriod: (key: string) => void;
  saveBudgets: (key: string, amounts: Record<string, number>) => void;
  // Memo CRUD
  addMemo: (memo: Omit<MemoNote, 'id'>) => void;
  updateMemo: (id: string, patch: Partial<MemoNote>) => void;
  deleteMemo: (id: string) => void;
  // Recurring CRUD
  addRecurring: (rule: Omit<RecurringRule, 'id'>) => void;
  toggleRecurring: (id: string) => void;
  deleteRecurring: (id: string) => void;
  // Settings & Backup
  updateSettings: (patch: Partial<AppSettings>) => void;
  exportBackupJSON: () => void;
  importBackupJSON: (jsonText?: string) => boolean;
  clearTransactions: () => boolean;
  // Cloud Sync (Supabase)
  cloudUser: { id: string; email?: string } | null;
  cloudSyncStatus: 'idle' | 'syncing' | 'synced' | 'error' | 'offline';
  signInWithGoogle: () => Promise<{ ok: boolean; error?: string }>;
  signInWithEmail: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  signUpWithEmail: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  signOutCloud: () => Promise<void>;
  syncNow: () => Promise<boolean>;
}

const MoneyContext = createContext<MoneyContextValue | null>(null);

export const MoneyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [initial] = useState(loadState);
  const [state, setState] = useState(initial.book);
  const latest = useRef(state);
  const [saveError, setSaveError] = useState(false);
  const [today, setToday] = useState(() => toISODate(new Date()));
  const [selected, setSelected] = useState<string>();
  const active = periodOf(today, state.settings);
  const period = selected ?? active;
  const plan = useMemo(() => budgetPlan(state, period, today), [state, period, today]);
  const needsReview = useMemo(() => state.transactions.filter(t => transactionError(t, state)), [state]);
  const preserveOriginal = useRef(needsReview.length > 0);
  useEffect(() => {
    const refresh = () => setToday(toISODate(new Date()));
    const timer = setInterval(refresh, 30000);
    document.addEventListener('visibilitychange', refresh);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', refresh); };
  }, []);

  const replace = useCallback((next: PersistedState, action: string, word: string) => {
    const before = latest.current;
    if (before.transactions.some(t => transactionError(t, before))) {
      window.alert('Periksa dan perbaiki transaksi lama di Harian sebelum mengganti buku.');
      return false;
    }
    if (initial.blocked || window.prompt(action + '\nSekarang ' + summary(before) +
      '\nSesudah ' + summary(next) + '\nSalinan lokal sebelumnya akan diganti. Ketik ' + word + ' untuk lanjut.') !== word)
      return false;
    try {
      replaceBook(localStorage, before, next);
      setSaveError(false);
      latest.current = next;
      setState(next);
      setSelected(undefined);
      return true;
    } catch {
      window.alert('Tidak bisa membuat salinan atau menyimpan perubahan. Muat ulang dan periksa ruang penyimpanan.');
      return false;
    }
  }, [initial]);
  const [cloudUser, setCloudUser] = useState<{ id: string; email?: string } | null>(null);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<
    'idle' | 'syncing' | 'synced' | 'error' | 'offline'
  >(supabase ? 'idle' : 'offline');
  // Never upload until the initial read has completed. Compare server revisions on write.
  const sync = useRef<{ id: string; revision?: string | null; saved?: PersistedState; busy?: boolean } | null>(null);
  const push = useCallback(async () => {
    const session = sync.current;
    if (!supabase || !session || session.busy || session.revision === undefined) return false;
    session.busy = true;
    setCloudSyncStatus('syncing');
    try {
      do {
        const book = latest.current;
        const row = { user_id: session.id, state: portableBook(readBook(book)), updated_at: new Date().toISOString() };
        const table = supabase.from('many_money_workspaces');
        const revision: string | null | undefined = session.revision;
        if (revision === undefined) return false;
        const query = revision === null ? table.insert(row) :
          table.update(row).eq('user_id', session.id).eq('updated_at', revision);
        const result: {data: {updated_at: string} | null; error: unknown} = await query.select('updated_at').single();
        const { data, error } = result;
        if (session !== sync.current) return false;
        if (error || !data?.updated_at) throw new Error();
        session.revision = data.updated_at;
        session.saved = book;
      } while (session.saved !== latest.current);
      setCloudSyncStatus('synced');
      return true;
    } catch {
      if (session === sync.current) setCloudSyncStatus('error');
      return false;
    } finally { session.busy = false; }
  }, []);

  useEffect(() => {
    if (!supabase || initial.blocked) return;
    const client = supabase;
    let active = true;
    const connect = async (u?: {id: string; email?: string}) => {
      if (!active || (u && sync.current?.id === u.id)) return;
      setCloudUser(u ? { id: u.id, email: u.email } : null);
      if (!u) {
        sync.current = null;
        setCloudSyncStatus('idle');
        return;
      }
      const session: NonNullable<typeof sync.current> = { id: u.id };
      sync.current = session;
      const before = latest.current;
      setCloudSyncStatus('syncing');
      try {
        const { data, error } = await client.from('many_money_workspaces')
          .select('state,updated_at').eq('user_id', u.id).maybeSingle();
        if (!active || sync.current !== session) return;
        if (error || before !== latest.current) throw new Error();
        if (data) {
          if (!data.updated_at) throw new Error();
          const remote = readBook(data.state, before.settings);
          if (JSON.stringify(portableBook(remote)) !== JSON.stringify(portableBook(before)) &&
              !replace(remote, 'Buku cloud berbeda. Ganti buku lokal dengan isi cloud?', 'PULIHKAN')) throw new Error();
          session.saved = latest.current;
          session.revision = data.updated_at;
          setCloudSyncStatus('synced');
        } else {
          session.revision = null;
          await push();
        }
      } catch {
        if (sync.current === session) setCloudSyncStatus('error');
      }
    };
    const { data: sub } = client.auth.onAuthStateChange((_event, session) => { void connect(session?.user); });
    return () => { active = false; sync.current = null; sub.subscription.unsubscribe(); };
  }, [initial, push, replace]);

  useEffect(() => {
    if (initial.blocked) return;
    if (latest.current !== state) {
      latest.current = state;
      try {
        if (preserveOriginal.current && initial.raw) {
          localStorage.setItem(STORAGE_KEY + '-before-repair-' + Date.now(), initial.raw);
          preserveOriginal.current = false;
        }
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        setSaveError(false);
      } catch { setSaveError(true); }
    }
    if (!cloudUser || sync.current?.revision === undefined || sync.current.saved === state) return;
    const timer = window.setTimeout(push, 800);
    return () => window.clearTimeout(timer);
  }, [state, initial, cloudUser, push]);

  useEffect(() => {
    const root = document.documentElement;
    if (state.settings.theme === 'light') {
      root.classList.add('light');
      root.classList.remove('dark');
    } else {
      root.classList.remove('light');
      root.classList.add('dark');
    }
  }, [state.settings.theme]);

  const accountBalances = useMemo(() => balancesAt(state.accounts, state.transactions, today),
    [state.accounts, state.transactions, today]);

  const uid = (prefix: string) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  const value: MoneyContextValue = {
    ...state,
    accountBalances,
    today, plan, needsReview,
    selectPeriod: key => setSelected(key === active ? undefined : key),
    addTransaction: (tx) => setState(prev => transactionError(tx, prev) ? prev : ({
      ...prev, transactions: [{ ...tx, id: uid('tx') }, ...prev.transactions],
    })),
    updateTransaction: (id, patch) => setState(prev => ({
      ...prev, transactions: prev.transactions.map(t => {
        const next = { ...t, ...patch };
        return t.id === id && !transactionError(next, prev) ? next : t;
      }),
    })),
    deleteTransaction: (id) =>
      setState((prev) => ({
        ...prev,
        transactions: prev.transactions.filter((t) => t.id !== id),
      })),
    toggleFavorite: (id) =>
      setState((prev) => ({
        ...prev,
        transactions: prev.transactions.map((t) =>
          t.id === id ? { ...t, isFavorite: !t.isFavorite } : t
        ),
      })),
    addCategory: (cat) =>
      setState((prev) => ({
        ...prev,
        categories: [...prev.categories, { ...cat, id: uid('cat') }],
      })),
    deleteCategory: id => {
      if (state.transactions.some(t => t.categoryId === id || t.allocations?.some(r => r.categoryId === id)) ||
          state.budgets.some(b => b.categoryId === id) || state.recurring.some(r => r.categoryId === id))
        return window.alert('Kategori masih dipakai di transaksi, anggaran atau jadwal.');
      if (window.confirm('Hapus kategori ini?')) setState(prev => ({ ...prev, categories: prev.categories.filter(c => c.id !== id) }));
    },
    addAccount: (acc) =>
      setState((prev) => ({
        ...prev,
        accounts: [...prev.accounts, { ...acc, id: uid('acc') }],
      })),
    updateAccount: (id, patch) =>
      setState((prev) => ({
        ...prev,
        accounts: prev.accounts.map((a) => (a.id === id ? { ...a, ...patch } : a)),
      })),
    deleteAccount: id => {
      if (state.accounts.length < 2 || state.transactions.some(t => t.accountId === id || t.toAccountId === id) ||
          state.recurring.some(r => r.accountId === id)) return window.alert('Rekening masih dipakai.');
      if (window.confirm('Hapus rekening beserta saldo awal dan tagihannya?'))
        setState(prev => ({ ...prev, accounts: prev.accounts.filter(a => a.id !== id) }));
    },
    reorderAccount: (fromId, toId) =>
      setState((prev) => {
        if (fromId === toId) return prev;
        const list = [...prev.accounts];
        const fromIdx = list.findIndex((a) => a.id === fromId);
        const toIdx = list.findIndex((a) => a.id === toId);
        if (fromIdx === -1 || toIdx === -1) return prev;
        const [moved] = list.splice(fromIdx, 1);
        list.splice(toIdx, 0, moved);
        return { ...prev, accounts: list };
      }),
    saveBudgets: (key, amounts) => setState(prev => {
      if (!validMonth(key)) return prev;
      const budgets = [...prev.budgets];
      for (const [categoryId, amount] of Object.entries(amounts)) {
        if (!validMoney(amount, prev.settings.currency) || amount < 0) return prev;
        const idx = budgets.findIndex(b => b.period === key && b.categoryId === categoryId);
        if (idx < 0) budgets.push({ id: uid('b'), categoryId, period: key, amount });
        else budgets[idx] = { ...budgets[idx], amount };
      }
      return { ...prev, budgets };
    }),
    addMemo: (memo) =>
      setState((prev) => ({
        ...prev,
        memos: [{ ...memo, id: uid('memo') }, ...prev.memos],
      })),
    updateMemo: (id, patch) =>
      setState((prev) => ({
        ...prev,
        memos: prev.memos.map((m) => (m.id === id ? { ...m, ...patch } : m)),
      })),
    deleteMemo: (id) =>
      setState((prev) => ({
        ...prev,
        memos: prev.memos.filter((m) => m.id !== id),
      })),
    addRecurring: (rule) =>
      setState((prev) => ({
        ...prev,
        recurring: [{ ...rule, id: uid('rec') }, ...prev.recurring],
      })),
    toggleRecurring: (id) =>
      setState((prev) => ({
        ...prev,
        recurring: prev.recurring.map((r) => (r.id === id ? { ...r, active: !r.active } : r)),
      })),
    deleteRecurring: (id) =>
      setState((prev) => ({
        ...prev,
        recurring: prev.recurring.filter((r) => r.id !== id),
      })),
    updateSettings: patch => {
      if (patch.currency && patch.currency !== state.settings.currency &&
          (state.transactions.length || state.budgets.length || state.recurring.length ||
           state.accounts.some(a => a.initialBalance || a.payable || a.unpaid))) {
        window.alert('Buku sudah berisi nominal. Perubahan mata uang memerlukan konversi.');
        return;
      }
      if (patch.monthStartDay) setSelected(undefined);
      setState(prev => ({ ...prev, settings: { ...prev.settings, ...patch } }));
    },
    exportBackupJSON: () => download(JSON.stringify(portableBook(state), null, 2)),
    importBackupJSON: text => {
      try {
        const raw = text ?? localStorage.getItem(RECOVERY_KEY);
        if (!raw) throw new Error();
        const next = readBook(JSON.parse(raw), latest.current.settings);
        return replace(next, 'Ganti seluruh buku dan pengaturan dari cadangan? PIN perangkat tetap.', 'PULIHKAN');
      } catch {
        window.alert('Cadangan tidak tersedia, tidak lengkap, atau tidak valid. Buku aktif tetap utuh.');
        return false;
      }
    },
    clearTransactions: () => replace({ ...state, transactions: [] },
      'Kosongkan transaksi dan alokasinya? Saldo kembali ke saldo awal. Data lain tetap.', 'KOSONGKAN'),
    cloudUser,
    cloudSyncStatus,
    signInWithGoogle: async () => {
      if (!supabase) return { ok: false, error: 'Supabase belum dikonfigurasi' };
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: window.location.origin },
      });
      if (error) return { ok: false, error: error.message };
      return { ok: true };
    },
    signInWithEmail: async (email, password) => {
      if (!supabase) return { ok: false, error: 'Supabase belum dikonfigurasi' };
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) return { ok: false, error: error.message };
      return { ok: true };
    },
    signUpWithEmail: async (email, password) => {
      if (!supabase) return { ok: false, error: 'Supabase belum dikonfigurasi' };
      const { error } = await supabase.auth.signUp({ email, password });
      if (error) return { ok: false, error: error.message };
      return { ok: true };
    },
    signOutCloud: async () => {
      if (!supabase) return;
      await supabase.auth.signOut();
      setCloudUser(null);
      setCloudSyncStatus('idle');
    },
    syncNow: push,
  };

  if (initial.blocked) return <main className="p-5">
    <h1 className="type-page">Buku tidak bisa dibaca</h1>
    <p>Data asli tetap di perangkat. Penyimpanan dan sinkronisasi dihentikan untuk mencegah penimpaan.</p>
    {initial.raw && <button className="ios-card p-3" onClick={() => download(initial.raw!)}>Unduh salinan asli</button>}
  </main>;
  return <MoneyContext.Provider value={value}>
    {saveError && <div role="alert" className="sticky top-0 z-50 ios-card p-3">
      Belum tersimpan di perangkat. <button onClick={value.exportBackupJSON}>Unduh cadangan</button>
    </div>}
    {children}
  </MoneyContext.Provider>;
};

export function useMoneyStore() {
  const ctx = useContext(MoneyContext);
  if (!ctx) throw new Error('useMoneyStore must be used inside MoneyProvider');
  return ctx;
}
