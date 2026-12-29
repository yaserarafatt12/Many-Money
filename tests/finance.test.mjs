import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_ACCOUNTS as accounts, DEFAULT_CATEGORIES as categories, DEFAULT_SETTINGS as settings } from '../src/data/seed.ts';
import { calculate, parseMoney } from '../src/utils/money.ts';
import { parseVoiceToTransaction, parseReceiptText } from '../src/utils/smartParser.ts';
import { budgetPlan, balancesAt, limitsFor, transactionError } from '../src/utils/ledger.ts';
import { periodOf, periodRange, changeCycle } from '../src/utils/periods.ts';
import { portableBook, readBook, readLocalBook, replaceBook, STORAGE_KEY, RECOVERY_KEY } from '../src/store/backup.ts';

const dec = '2026-12', jan = '2027-01';
const salary = { id:'salary', date:'2026-12-28', title:'Gaji', time:'12:00', categoryId:'cat-gaji', accountId:'acc-bank',
  type:'income', amount:3000000, allocations:[{period:jan,amount:3000000}] };
const meal = { id:'meal', date:'2027-01-02', title:'Makan', time:'12:00', categoryId:'cat-makanan', accountId:'acc-bank',
  type:'expense', amount:120000 };
const book = { accounts, categories, settings, transactions:[salary,meal], memos:[], recurring:[], budgets:[] };
const parse = text => parseVoiceToTransaction(text, categories, accounts, []);

test('28 Des → 1 Jan → 2 Jan, satu gaji dan saldo aktual per tanggal', () => {
  for (const [today,balance,available] of [['2026-12-28',3000000,3000000],['2027-01-01',3000000,3000000],['2027-01-02',2880000,2880000]]) {
    assert.equal(balancesAt(accounts,book.transactions,today)['acc-bank'], balance);
    const plan = budgetPlan(book,jan,today);
    assert.equal(plan.available,available);
    assert.equal(plan.carry,0);
    assert.equal(plan.planned,today < meal.date ? 120000 : 0);
    assert.equal(plan.sources.length,1);
    assert.equal(budgetPlan(book,dec,today).available,0);
  }
  assert.equal(budgetPlan(book,jan,'2026-12-27').available,0);
  assert.equal(book.transactions.filter(t => t.type === 'income' && t.date.startsWith(jan)).length,0);
});

test('sebagian, sisa bebas dan pos hanya dihitung sekali', () => {
  const partial = { ...book, transactions:[{...salary, allocations:[
    {period:jan,amount:800000,categoryId:'cat-makanan'}, {period:jan,amount:1600000}
  ]}, {...meal,date:'2026-12-30',amount:400000},meal] };
  const p = budgetPlan(partial,jan,'2026-12-31');
  assert.equal(p.carry,200000);
  assert.equal(p.available,2600000);
  assert.equal(p.sources[0].amount,2400000);
  assert.equal(budgetPlan(partial,jan,meal.date).positions.get('cat-makanan').funded,800000);
  assert.equal(budgetPlan({...partial,settings:{...settings,carryOverBalance:false}},jan,meal.date).available,2280000);
  for (const carryOverCategories of [true,false]) {
    const feb = budgetPlan({...partial,settings:{...settings,carryOverCategories}},'2027-02','2027-02-01');
    assert.equal(feb.positions.get('cat-makanan').funded,carryOverCategories ? 680000 : 0);
    assert.equal(feb.available,2480000);
  }
});

test('siklus 25, 28, 31, tahun kabisat dan batas periode lama', () => {
  for (const day of [25,28,31]) {
    const cycle = changeCycle(settings,day,'2026-12-20');
    assert.equal(periodOf(dec+'-'+(day-1),cycle),dec);
    assert.equal(periodOf(dec+'-'+day,cycle),jan);
    assert.equal(periodOf(jan+'-'+day,cycle),'2027-02');
    assert.equal(periodRange('2026-11',cycle).start,'2026-11-01');
  }
  const cycle = {...settings,monthStartDay:31};
  assert.equal(periodRange('2027-03',cycle).start,'2027-02-28');
  assert.equal(periodRange('2028-03',cycle).start,'2028-02-29');
  assert.equal(periodRange('2028-03',cycle).end,'2028-03-31');
  const p = budgetPlan({...book,settings:{...settings,monthStartDay:28},transactions:[{...salary,allocations:undefined}]},jan,salary.date);
  assert.equal(p.available,3000000);
  assert.equal(p.range.end,'2027-01-28');
});

test('batas per bulan dan templat lama', () => {
  const b = [{categoryId:'total',amount:450000},{categoryId:'total',amount:700000,period:jan}];
  assert.equal(limitsFor(b,dec)[0].amount,450000);
  assert.equal(limitsFor(b,jan)[0].amount,700000);
  assert.equal(limitsFor(b,'2028-01')[0].amount,450000);
});

test('nominal, kalkulator dan salah format', () => {
  for (const [value,code,n] of [['Rp25.000','IDR',25000],['1.500.000','IDR',1500000],['EGP 12,50','EGP',12.5],
    ['1,234.56','EGP',1234.56], ['1.234,56','EGP',1234.56], ['1.5','IDR',null], ['12,50,00','EGP',null],
    ['-50.000','IDR',-50000],['25x000','IDR',null],['1e4','IDR',null]]) assert.equal(parseMoney(value,code),n);
  assert.equal(calculate('25.000+1.500*2','IDR'),28000);
  assert.equal(calculate('12,50+0.75','EGP'),13.25);
});

test('catatan cepat dan struk dari audit', () => {
  for (const [text,n] of [['kopi 25rb',25000],['kopi 25.000',25000],['gaji 1,5jt',1500000],['gaji 3.000.000',3000000],['gaji 3 juta 28 desember',3000000]])
    assert.equal(parse(text).amount,n,text);
  const g = parse('terima transfer gaji 3 juta ke bank');
  assert.equal(g.type,'income');
  assert.equal(g.accountId,'acc-bank');
  assert.equal(g.categoryId,'cat-gaji');
  assert.equal(g.amount,3000000);
  assert.equal(parse('uang saku 3 juta').confirmDirection,true);
  assert.equal(parse('spp 100rb').categoryId,'cat-pendidikan');
  assert.equal(parse('air pdam 125rb').categoryId,'cat-kebutuhan');
  for (const [text,n] of [['EGP 12.5',12.5],['EGP 0.75',0.75],['Rp 1.500.000',1500000]])
    assert.equal(parseReceiptText('TOTAL '+text,categories).amount,n);
  assert.equal(parseReceiptText('31/02/2027',categories).date,undefined);
});

test('transfer dua sisi netral dan wajib beda rekening', () => {
  const t = {...meal,...parse('transfer dari bank ke tunai 50rb'),date:meal.date,categoryId:''};
  assert.equal(t.accountId,'acc-bank');
  assert.equal(t.toAccountId,'acc-tunai');
  assert.equal(transactionError(t,book),null);
  const balances = balancesAt(accounts,[t],meal.date);
  assert.equal(balances['acc-bank'],-50000);
  assert.equal(balances['acc-tunai'],50000);
  assert.ok(transactionError({...t,toAccountId:t.accountId},book));
});

test('impor parsial, tipe, tanggal, relasi, duplikat dan jumlah salah ditolak', () => {
  for (const patch of [{transactions:[{...salary,date:''}]},{transactions:[salary,salary]},
    {transactions:[{...salary,date:'2027-02-31'}]}, {transactions:[{...salary,amount:2000000}]},
    {transactions:[{...meal,amount:'120000'}]}, {accounts:[]}, {categories:[]},
    {schemaVersion:99}, {settings:{...settings,currency:'abc'}}, {budgets:[{id:'b',categoryId:'missing',amount:1}]}])
    assert.throws(() => readBook({...book,...patch},settings));
  assert.throws(() => readBook({transactions:[]},settings));
  const out = portableBook(book);
  assert.equal(out.settings.pinCode,undefined);
  assert.equal(readBook(out,{...settings,pinCode:'2468'}).settings.pinCode,'2468');
});

test('salinan sebelum ganti, kuota dan konflik buku aktif', () => {
  const raw = JSON.stringify(book);
  const map = new Map([[STORAGE_KEY,raw]]);
  const storage = {getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};
  const cleared = {...book,transactions:[]};
  assert.throws(()=>replaceBook({...storage,setItem:()=>{throw Error('Quota')}},book,cleared));
  assert.equal(map.get(STORAGE_KEY),raw);
  replaceBook(storage,book,cleared);
  assert.equal(map.get(RECOVERY_KEY),raw);
  assert.throws(()=>replaceBook(storage,book,cleared));
  replaceBook(storage,cleared,JSON.parse(map.get(RECOVERY_KEY)));
  assert.equal(map.get(STORAGE_KEY),raw);
});

test('catatan lama tetap bisa dikoreksi, impor dengan kesalahan sama ditolak', () => {
  for (const row of [{...meal,date:''},{...meal,type:'transfer',categoryId:'',toAccountId:meal.accountId}]) {
    const old = {...book,transactions:[row]};
    assert.deepEqual(readLocalBook(old),old);
    assert.throws(() => readBook(old,settings));
  }
});

test('saldo awal, pecahan dan defisit tidak menggandakan dana', () => {
  const b = {...book,settings:{...settings,currency:'EGP'},accounts:[{...accounts[1],initialBalance:12.5}],
    transactions:[{...meal,amount:12.6}]};
  assert.equal(budgetPlan(b,jan,meal.date).available,-0.1);
  assert.equal(budgetPlan(b,'2027-02','2027-02-01').carry,-0.1);
  assert.equal(balancesAt(b.accounts,b.transactions,meal.date)['acc-bank'],-0.1);
});
