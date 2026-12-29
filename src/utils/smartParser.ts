import { parseMoney, units } from './money.ts';
import { validDate } from './periods.ts';
import type { Account, Category, Transaction, TransactionType } from '../types';

export interface ParsedTransactionDraft {
  type?: TransactionType;
  amount?: number;
  title?: string;
  categoryId?: string;
  accountId?: string;
  date?: string;
  toAccountId?: string;
  currency?: string;
  confirmDirection?: boolean;
}

const EXPENSE_KEYWORDS: Record<string, string[]> = {
  'cat-makanan': [
    'makan',
    'sarapan',
    'siang',
    'malam',
    'minum',
    'air',
    'aer',
    'kopi',
    'coffee',
    'cafe',
    'kafe',
    'teh',
    'roti',
    'nasi',
    'ayam',
    'bakso',
    'mie',
    'soto',
    'warung',
    'resto',
    'restoran',
    'jajan',
    'snack',
    'kue',
    'boba',
    'es',
    'shawarma',
    'pizza',
    'burger',
    'lunch',
    'dinner',
    'breakfast',
    'food',
    'drink',
    'konsumsi',
  ],
  'cat-transport': [
    'transport',
    'bensin',
    'bbm',
    'pertamina',
    'pertamax',
    'pertalite',
    'shell',
    'ojol',
    'gojek',
    'grab',
    'maxim',
    'indrive',
    'taxi',
    'taksi',
    'uber',
    'bus',
    'kereta',
    'krl',
    'mrt',
    'lrt',
    'tol',
    'parkir',
    'ongkos',
    'pp',
    'tiket',
    'fuel',
    'gas',
    'parking',
  ],
  'cat-kebutuhan': [
    'wifi',
    'internet',
    'kuota',
    'pulsa',
    'paket data',
    'listrik',
    'pln',
    'token',
    'air pdam',
    'pdam',
    'gas elpiji',
    'elpiji',
    'galon',
    'sabun',
    'shampo',
    'odol',
    'deterjen',
    'tisu',
    'sewa',
    'kos',
    'kontrakan',
    'utilitas',
    'electricity',
    'rent',
    'bill',
  ],
  'cat-belanja': [
    'belanja',
    'indomaret',
    'alfamart',
    'alfamidi',
    'superindo',
    'hypermart',
    'transmart',
    'lotte',
    'tokopedia',
    'shopee',
    'lazada',
    'blibli',
    'baju',
    'celana',
    'sepatu',
    'tas',
    'skincare',
    'parfum',
    'mall',
    'minimarket',
    'supermarket',
    'shopping',
    'groceries',
  ],
  'cat-pendidikan': [
    'buku',
    'edukasi',
    'pendidikan',
    'kursus',
    'les',
    'kuliah',
    'sekolah',
    'spp',
    'ukt',
    'seminar',
    'webinar',
    'udemy',
    'coursera',
    'alat tulis',
    'pena',
    'pulpen',
    'kertas',
    'print',
    'fotokopi',
    'fotocopy',
    'book',
    'course',
    'tuition',
  ],
  'cat-kesehatan': [
    'obat',
    'apotek',
    'kimia farma',
    'k24',
    'dokter',
    'klinik',
    'rumah sakit',
    'rs',
    'vitamin',
    'suplemen',
    'gym',
    'fitness',
    'olahraga',
    'kesehatan',
    'gigi',
    'medicine',
    'pharmacy',
    'doctor',
    'health',
  ],
  'cat-hiburan': [
    'hiburan',
    'nonton',
    'bioskop',
    'xxi',
    'cgv',
    'netflix',
    'spotify',
    'youtube',
    'icloud',
    'cloud',
    'game',
    'steam',
    'topup',
    'top up',
    'karaoke',
    'konser',
    'liburan',
    'hotel',
    'movie',
    'music',
    'entertainment',
  ],
};

const INCOME_KEYWORDS: Record<string, string[]> = {
  'cat-gaji': ['gaji', 'salary', 'payroll', 'upah', 'bulanan'],
  'cat-kiriman': ['freelance', 'proyek', 'project', 'klien', 'client', 'kiriman', 'jasa'],
  'cat-bonus': ['bonus', 'thr', 'hadiah', 'cashback', 'komisi', 'reward', 'dividen'],
};

const INCOME_TRIGGER_WORDS = [
  'gaji',
  'pemasukan',
  'masuk',
  'terima',
  'diterima',
  'dapat',
  'bonus',
  'thr',
  'freelance',
  'kiriman',
  'cashback',
  'refund',
  'income',
  'salary',
];

function parseSpokenAmount(text: string): { amount?: number; matchedToken?: string } {
  const normalized = text.toLowerCase();

  // Handle "setengah juta"
  if (normalized.includes('setengah juta')) {
    return { amount: 500000, matchedToken: 'setengah juta' };
  }

  const tokens = [...normalized.matchAll(/(\d+(?:[.,]\d+)*)\s*(juta|jt|ribu|rb|k|m)?\b/gi)];
  const weighted = tokens.filter(m => m[2]);
  const choices = weighted.length ? weighted : tokens;
  if (choices.length !== 1) return {};
  const [matchedToken, raw, unit] = choices[0];
  const n = parseMoney(raw);
  if (!n) return {};
  const factor = !unit ? 1 : /^(juta|jt|m)$/.test(unit) ? 1_000_000 : 1_000;
  return { amount: units(n) * factor / 100, matchedToken: matchedToken.trim() };
}

function currencyOf(text: string) {
  if (/\b(?:egp|le|geneh)\b|e£/i.test(text)) return 'EGP';
  if (/\b(?:idr|rupiah)\b|\brp(?=\b|\d)/i.test(text)) return 'IDR';
  return text.match(/\b(usd|eur|sgd|myr|jpy|gbp|sar)\b/i)?.[0].toUpperCase();
}

const escapeWord = (s: string) => s.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&');
const containsWord = (s: string, word: string) => new RegExp('\\b' + escapeWord(word) + '\\b', 'i').test(s);

function capitalizeTitle(s: string): string {
  const trimmed = s.replace(/\s+/g, ' ').trim();
  if (!trimmed) return '';
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

export function parseVoiceToTransaction(
  transcript: string,
  categories: Category[],
  accounts: Account[],
  pastTransactions: Transaction[]
): ParsedTransactionDraft {
  const lower = transcript.toLowerCase().trim();
  if (!lower) return {};

  const months = 'januari februari maret april mei juni juli agustus september oktober november desember'.split(' ');
  const stamp = lower.match(/\b(\d{1,2})\s+(januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember)\b(?:\s+(\d{4}))?/);
  const date = stamp && stamp[3] ? [stamp[3], String(months.indexOf(stamp[2]) + 1).padStart(2,'0'), stamp[1].padStart(2,'0')].join('-') : undefined;
  const { amount, matchedToken } = parseSpokenAmount(stripNoiseTokens(lower.replace(stamp?.[0] ?? '', ' ')));
  const income = INCOME_TRIGGER_WORDS.some(w => containsWord(lower, w));
  const type: TransactionType = income ? 'income' : /\b(transfer|pindah saldo|tf)\b/.test(lower) ? 'transfer' : 'expense';
  const accountFor = (part: string) => {
    const exact = [...accounts].sort((a,b) => b.name.length - a.name.length).find(a => containsWord(part, a.name));
    if (exact) return exact.id;
    if (/\b(cash|tunai|dompet)\b/.test(part)) return accounts.find(a => a.group === 'cash')?.id;
    if (/\b(bank|bca|bri|bni|mandiri|jago|blu|qris|debit|rekening)\b/.test(part))
      return accounts.find(a => a.group === 'bank' || a.group === 'debit')?.id;
    if (/\b(kartu|kredit|cc)\b/.test(part)) return accounts.find(a => a.group === 'card')?.id;
  };
  const [origin, destination] = lower.split(/\b(?:ke|menuju)\b/);
  const accountId = type === 'transfer' ? accountFor(origin) : accountFor(destination || '') ?? accountFor(lower);
  const toAccountId = type === 'transfer' && destination ? accountFor(destination) : undefined;

  // 4. Clean title (strip amount token, currency words, and account filler phrases)
  let cleaned = transcript;
  if (matchedToken) {
    const escaped = matchedToken.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    cleaned = cleaned.replace(new RegExp(escaped, 'i'), ' ');
  }
  cleaned = cleaned
    .replace(/\b(rp|rupiah|idr|egp|le|pound|geneh|usd|dollar|sar|riyal|sgd|myr|jpy|beli|bayar|buat|untuk|pakai|via|di|ke|dari|sebesar|senilai)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Remove trailing account name from title if matched
  if (accountId) {
    const accName = accounts.find((a) => a.id === accountId)?.name;
    if (accName) {
      cleaned = cleaned.replace(new RegExp(`\\b${escapeWord(accName)}\\b`, 'gi'), ' ').replace(/\s+/g, ' ').trim();
    }
  }

  const title = capitalizeTitle(cleaned);

  // 5. Category match: first check user's own past transactions, then keyword dictionary
  let categoryId: string | undefined;
  if (type !== 'transfer') {
    const titleLower = title.toLowerCase();
    const pastMatch = pastTransactions.find(
      (tx) =>
        tx.type === type &&
        titleLower.length >= 2 &&
        (tx.title.toLowerCase().includes(titleLower) ||
          titleLower.includes(tx.title.toLowerCase()))
    );
    if (pastMatch) {
      categoryId = pastMatch.categoryId;
    } else {
      const dict = type === 'income' ? INCOME_KEYWORDS : EXPENSE_KEYWORDS;
      if (type === 'expense' && containsWord(lower, 'air pdam')) categoryId = 'cat-kebutuhan';
      for (const [catId, words] of Object.entries(dict)) {
        if (
          categories.some((c) => c.id === catId && c.type === type) &&
          !categoryId && words.some(w => containsWord(lower, w))
        ) {
          categoryId = catId;
          break;
        }
      }
      // Fallback: match category name directly
      if (!categoryId) {
        categoryId = categories.find(
          (c) => c.type === type && lower.includes(c.name.toLowerCase())
        )?.id;
      }
    }
  }

  return {
    type,
    amount,
    title: title || undefined,
    categoryId,
    accountId, toAccountId,
    date: date && validDate(date) ? date : undefined,
    currency: currencyOf(lower),
    confirmDirection: !income && lower.includes('uang saku'),
  };
}

function stripNoiseTokens(line: string): string {
  return (
    line
      // Remove dates: 24/11/2026, 2026-11-24, 24.11.26
      .replace(/\b\d{1,4}[-/.]\d{1,2}[-/.]\d{2,4}\b/g, ' ')
      // Remove times: 19:51, 19:51:02
      .replace(/\b\d{1,2}:\d{2}(?::\d{2})?\b/g, ' ')
      // Remove percentages: 14%, 11.5%
      .replace(/\b\d+(?:[.,]\d+)?\s*%/g, ' ')
      // Remove reference/invoice/phone/qty prefixes: #1234, No: 123, Tel: 010..., Qty 2
      .replace(/(?:#|no\.?|id|ref|inv|trx|telp?|hp|fax|npwp|qty|pcs|items?)\s*[:.]?\s*\d[\d\-/.]*/gi, ' ')
      // Remove multiplier quantities like 2x, 3 x
      .replace(/\b\d+\s*[xX×]\b/g, ' ')
  );
}

function extractAmountFromReceiptLine(line: string): number | null {
  const cleaned = stripNoiseTokens(line);

  // 1. Prefer explicit currency-tagged amount on this line (e.g. EGP 145.50, Rp 45.000, S$ 12.50, 145 LE)
  const currencyRegex =
    /(?:rp|idr|egp|l\.?e\.?|e£|sgd|s\$|gbp|£|usd|\$|eur|€)\s*[:.]?\s*(\d[\d.,]*\d|\d+)|(\d[\d.,]*\d|\d+)\s*(?:idr|egp|l\.?e\.?|le|sgd|gbp|usd|eur)\b/gi;
  const currencyCandidates: number[] = [];
  for (const m of cleaned.matchAll(currencyRegex)) {
    const raw = m[1] || m[2];
    if (!raw) continue;
    const parsed = parseReceiptNumberToken(raw);
    if (parsed !== null) currencyCandidates.push(parsed);
  }
  if (currencyCandidates.length > 0) {
    return currencyCandidates[currencyCandidates.length - 1];
  }

  // 2. Fallback to rightmost plausible numeric token on the cleaned line
  const matches = cleaned.match(/\d[\d.,]*\d|\d+/g);
  if (!matches) return null;
  const candidates: number[] = [];
  for (const raw of matches) {
    // Skip phone numbers or zero-padded codes (e.g. 010123456, 00123)
    if (/^0\d{2,}$/.test(raw)) continue;
    const parsed = parseReceiptNumberToken(raw);
    if (parsed !== null) candidates.push(parsed);
  }
  return candidates.length > 0 ? candidates[candidates.length - 1] : null;
}

function parseReceiptNumberToken(raw: string): number | null {
  const value = parseMoney(raw);
  return value && value > 0 ? value : null;
}

export function parseReceiptText(
  ocrText: string,
  categories: Category[]
): ParsedTransactionDraft {
  const lines = ocrText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 1);

  if (lines.length === 0) return {};

  // 1. Extract Merchant Name from top lines
  const skipMerchantRegex =
    /^(struk|nota|receipt|welcome|selamat|jl\.|jalan|telp|npwp|tanggal|date|kasir|cashier|\d+[-/]\d+)/i;
  let merchant = '';
  for (const line of lines.slice(0, 5)) {
    const alphaCount = (line.match(/[a-zA-Z]/g) || []).length;
    if (alphaCount >= 3 && !skipMerchantRegex.test(line)) {
      merchant = line.replace(/[^a-zA-Z0-9\s&.'-]/g, '').trim();
      if (merchant.length >= 3) break;
    }
  }

  // 2. Extract Total Amount (prioritize lines with TOTAL / DUE / BAYAR / TAGIHAN)
  let totalAmount: number | undefined;
  const totalKeywords =
    /(grand\s*t[o0]tal|t[o0]tal\s*due|t[o0]tal\s*bayar|t[o0]tal\s*belanja|t[o0]tal\s*tagihan|jumlah\s*bayar|amount\s*due|balance\s*due|amount\s*paid|to\s*pay|net\s*t[o0]tal|net\s*due|netto|tagihan|pembayaran|\bt[o0]tal\b|\bdue\b|\bjumlah\b)/i;
  const excludeTotalLine =
    /(sub[\s-]*t[o0]tal|diskon|discount|kembali|change|pajak|tax|vat|ppn|service\s*charge|tunai|cash|tendered|card\s*no)/i;

  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i];
    if (totalKeywords.test(line) && !excludeTotalLine.test(line)) {
      const val = extractAmountFromReceiptLine(line);
      if (val !== null) {
        totalAmount = val;
        break;
      }
      // Check next line if number is on the line below
      if (i + 1 < lines.length && !excludeTotalLine.test(lines[i + 1])) {
        const nextVal = extractAmountFromReceiptLine(lines[i + 1]);
        if (nextVal !== null) {
          totalAmount = nextVal;
          break;
        }
      }
    }
  }

  // Fallback 1: largest currency-tagged amount in bottom 60% of receipt
  if (!totalAmount) {
    let maxCurrency = 0;
    const bottomLines = lines.slice(Math.floor(lines.length * 0.4));
    const hasCurrencyTag = /(?:rp|idr|egp|l\.?e\.?|e£|sgd|s\$|gbp|£|usd|\$|eur|€)/i;
    for (const line of bottomLines) {
      if (excludeTotalLine.test(line)) continue;
      if (!hasCurrencyTag.test(line)) continue;
      const val = extractAmountFromReceiptLine(line);
      if (val !== null && val > maxCurrency) {
        maxCurrency = val;
      }
    }
    if (maxCurrency > 0) totalAmount = maxCurrency;
  }

  // Fallback 2: largest plausible clean price in bottom 60% of receipt
  if (!totalAmount) {
    let maxFound = 0;
    const bottomLines = lines.slice(Math.floor(lines.length * 0.4));
    for (const line of bottomLines) {
      if (excludeTotalLine.test(line)) continue;
      const val = extractAmountFromReceiptLine(line);
      if (val !== null && val > maxFound) {
        maxFound = val;
      }
    }
    if (maxFound > 0) totalAmount = maxFound;
  }

  // 3. Extract Date (YYYY-MM-DD or DD/MM/YYYY or DD-MM-YYYY)
  let date: string | undefined;
  for (const line of lines) {
    const isoMatch = line.match(/\b(20\d{2})[-/](\d{1,2})[-/](\d{1,2})\b/);
    if (isoMatch) {
      date = `${isoMatch[1]}-${isoMatch[2].padStart(2, '0')}-${isoMatch[3].padStart(2, '0')}`;
      break;
    }
    const dmyMatch = line.match(/\b(\d{1,2})[-/](\d{1,2})[-/](20\d{2}|\d{2})\b/);
    if (dmyMatch) {
      const yr = dmyMatch[3].length === 2 ? `20${dmyMatch[3]}` : dmyMatch[3];
      const mo = Number(dmyMatch[2]);
      const dy = Number(dmyMatch[1]);
      if (mo >= 1 && mo <= 12 && dy >= 1 && dy <= 31) {
        date = `${yr}-${String(mo).padStart(2, '0')}-${String(dy).padStart(2, '0')}`;
        break;
      }
    }
  }

  // 4. Guess Category from full receipt text
  const fullLower = ocrText.toLowerCase();
  let categoryId: string | undefined;
  for (const [catId, words] of Object.entries(EXPENSE_KEYWORDS)) {
    if (
      categories.some((c) => c.id === catId && c.type === 'expense') &&
      words.some((w) => fullLower.includes(w))
    ) {
      categoryId = catId;
      break;
    }
  }

  return {
    type: 'expense',
    amount: totalAmount,
    title: merchant ? capitalizeTitle(merchant) : 'Belanja Struk',
    categoryId,
    date: date && validDate(date) ? date : undefined,
    currency: currencyOf(ocrText),
  };
}
