import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { DEFAULT_ACCOUNTS, DEFAULT_SETTINGS, DEFAULT_CATEGORIES } from '../src/data/seed.ts';
import { STORAGE_KEY } from '../src/store/backup.ts';

const browser = await chromium.launch({ channel:'chrome', headless:true });
const errors = [];
const widths = [360,390,430];
async function setup(currency = 'IDR', theme = 'dark', transactions = []) {
  const page = await browser.newPage({ viewport:{width:360,height:800}, isMobile:true, hasTouch:true,
    timezoneId:'Africa/Cairo', locale:'id-ID', serviceWorkers:'block' });
  page.setDefaultTimeout(4500);
  page.on('pageerror',e => errors.push(e.message));
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== 'https://money.test' || !/^\/(?:assets\/[\w.-]+\.(?:js|css))?$/.test(url.pathname))
      return route.abort();
    return route.fulfill({path:'dist'+(url.pathname === '/' ? '/index.html' : url.pathname)});
  });
  await page.addInitScript(([key,book]) => {
    // Shift only wall time. Keep browser animation clocks and timers native across reloads.
    const RealDate = Date;
    const start = (sessionStorage.getItem('day') || '2026-12-28') + 'T12:00:00+02:00';
    const offset = RealDate.parse(start) - RealDate.now();
    window.Date = class extends RealDate {
      static now() { return RealDate.now() + offset; }
      constructor(...args) { super(...(args.length ? args : [RealDate.now() + offset])); }
    };
    if (!localStorage.getItem(key)) localStorage.setItem(key,JSON.stringify(book));
  },[STORAGE_KEY,{transactions,accounts:DEFAULT_ACCOUNTS,categories:DEFAULT_CATEGORIES,
    settings:{...DEFAULT_SETTINGS,hasOnboarded:true,reminderEnabled:false,currency,theme,bgPreset:theme==='dark'?'obsidian':'cloud'},
    budgets:[],memos:[],recurring:[]}]);
  await page.goto('https://money.test/');
  return page;
}

async function layout(page, name) {
  await page.waitForTimeout(420);
  for (const width of widths) {
    await page.setViewportSize({width,height:800});
    await page.waitForTimeout(150);
    const problems = await page.evaluate(() => {
      const list = [];
      if (document.documentElement.scrollWidth > innerWidth) list.push('document');
      for (const el of document.querySelectorAll('button, [role=tab] span, .type-amount, .money-line, .money-strip, .ios-sheet, .tabular-nums, .ios-sheet .overflow-y-auto')) {
        const r = el.getBoundingClientRect();
        if (r.width && (r.left < -1 || r.right > innerWidth + 1 ||
            (el.clientWidth && el.scrollWidth > el.clientWidth + 2 && !el.matches('input'))))
          list.push([el.className,el.textContent.slice(0,50),el.clientWidth,el.scrollWidth]);
      }
      return list;
    });
    if (process.env.MM_SHOTS && width === 360) await page.screenshot({path:process.env.MM_SHOTS + '/' + name + '.png'});
    if (problems.length) errors.push({name,width,problems});
  }
  console.log(name,'360/390/430');
}

let page;
try {
  page = await setup();
  const read = () => page.evaluate(key=>JSON.parse(localStorage.getItem(key)),STORAGE_KEY);
  const text = label => page.getByText(label,{exact:true}).first().click();
  const nav = label => page.locator('[aria-label="'+label+'"]').click();
  const add = () => page.locator('[aria-label^="Tambah transaksi"]').click();
  const available = async n => assert.equal((await page.getByTestId('available').innerText()).replace(/\D/g,''),String(n));
  const saved = async () => {
    await page.getByLabel('Nominal',{exact:true}).waitFor({state:'hidden'});
    return (await read()).transactions;
  };
  await add();
  await page.getByPlaceholder('Tulis catatan...').fill('terima transfer gaji 3 juta ke bank');
  await text('Terapkan');
  await text('Januari 2027');
  await layout(page,'pemasukan');
  await text('Simpan Transaksi');
  let rows = await saved();
  assert.equal(rows.length,1);
  assert.deepEqual([rows[0].type,rows[0].accountId,rows[0].date,rows[0].amount],['income','acc-bank','2026-12-28',3000000]);
  assert.deepEqual(rows[0].allocations,[{period:'2027-01',amount:3000000}]);
  await available(0);
  await layout(page,'desember');
  await text('Kalender');
  await layout(page,'kalender');
  await nav('Periode berikutnya');
  await available(3000000);
  await text('Ringkas');
  await layout(page,'ringkas');
  await nav('Statistik');
  await layout(page,'statistik');
  await text('Anggaran');
  const limit = async (month,value) => {
    await text('Atur batas '+month);
    await page.getByLabel(/Total Anggaran Bulanan/).fill(value);
    await page.getByLabel('Batas Konsumsi').fill('25.000');
    if (month==='Januari 2027') await layout(page,'editor');
    await text('Simpan batas');
    await page.getByText('Simpan batas').waitFor({state:'hidden'});
  };
  await limit('Januari 2027','700.000');
  await layout(page,'januari');
  await nav('Periode sebelumnya');
  await limit('Desember 2026','450.000');
  await nav('Periode berikutnya');
  await limit('Januari 2027','800.000');
  const limits = (await read()).budgets;
  assert.equal(limits.find(b=>b.period==='2026-12'&&b.categoryId==='total').amount,450000);
  assert.equal(limits.find(b=>b.period==='2027-01'&&b.categoryId==='total').amount,800000);
  await nav('Transaksi');
  await text('Harian');
  await add();
  await page.getByLabel('Nominal',{exact:true}).fill('120.000');
  await page.locator('input[type=date]').fill('2027-01-02');
  await text('Bank');
  await text('Simpan Transaksi');
  rows = await saved();
  assert.equal(rows[0].amount,120000);
  await nav('Aset');
  await page.locator('.type-amount').first().waitFor();
  assert.match(await page.locator('.type-amount').first().innerText(),/3\.000\.000/);
  await layout(page,'aset');
  for (const day of ['01','01','02']) {
    await page.evaluate(day => sessionStorage.setItem('day','2027-01-'+day),day);
    await page.reload();
    await available(day==='01'?3000000:2880000);
    assert.equal((await read()).transactions.length,2);
    assert.match(await page.locator('.money-strip').innerText(),/Masuk\s+Rp\s*0/);
  }
  await nav('Menu');
  await page.getByText('Cadangan & Reset',{exact:true}).waitFor();
  await layout(page,'menu');
  await text('Cadangan & Reset');
  await layout(page,'cadangan');
  const original = await read();
  page.once('dialog',d=>d.dismiss());
  await text('Kosongkan Semua Transaksi');
  assert.deepEqual(await read(),original);
  page.once('dialog',d=>d.accept());
  await page.locator('input[type=file]').first().setInputFiles({name:'incomplete.json',mimeType:'application/json',buffer:Buffer.from('{"transactions":[]}')});
  await page.waitForTimeout(300);
  assert.deepEqual(await read(),original);
  page.once('dialog',d=>d.accept('KOSONGKAN'));
  await text('Kosongkan Semua Transaksi');
  assert.deepEqual(await read(),{...original,transactions:[]});
  await page.getByText('Kosongkan Semua Transaksi',{exact:true}).waitFor({state:'hidden'});
  await text('Cadangan & Reset');
  page.once('dialog',d=>d.accept('PULIHKAN'));
  await text('Pulihkan salinan sebelum perubahan terakhir');
  assert.deepEqual(await read(),original);
  const file = {name:'complete.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({
    ...original, settings:{...original.settings,pinCode:'9999',pinEnabled:true},
    memos:[{id:'m1',title:'Januari',content:'Catatan uji',date:'2027-01-01'}]
  }))};
  for (const accept of [false,true]) {
    const prompt = page.waitForEvent('dialog');
    const upload = page.locator('input[type=file]').first().setInputFiles(file);
    const dialog = await prompt;
    assert.equal(dialog.type(),'prompt');
    if (accept) await dialog.accept('PULIHKAN');
    else await dialog.dismiss();
    await upload;
    if (accept) await page.waitForFunction(key=>JSON.parse(localStorage.getItem(key)).memos.length===1,STORAGE_KEY);
    const after = await read();
    assert.equal(after.memos.length,accept?1:0);
    assert.deepEqual(after.transactions,original.transactions);
    assert.deepEqual(after.settings,original.settings);
  }
  console.log('PASS impor lengkap, batal dan PIN lokal');
  await page.close();

  const old = {id:'old',accountId:'acc-bank',toAccountId:'acc-bank',title:'Transfer gaji',
    date:'2026-12-28',time:'12:00',amount:3000000,type:'transfer',categoryId:''};
  page = await setup('IDR','dark',[old]);
  await page.getByText('Perlu diperiksa (1)').waitFor();
  assert.deepEqual((await read()).transactions,[old]);
  await text('Transfer gaji 2026-12-28');
  await text('Simpan Perubahan');
  assert.deepEqual((await read()).transactions,[old]);
  await text('Pemasukan');
  await text('Januari 2027');
  await page.getByLabel('Disisihkan').fill('2.400.000');
  await text('Simpan Perubahan');
  const fixed = (await saved())[0];
  assert.equal(fixed.id,old.id);
  assert.equal(fixed.type,'income');
  assert.equal(fixed.toAccountId,undefined);
  assert.equal(fixed.allocations[0].amount,2400000);
  await available(600000);
  await nav('Periode berikutnya');
  await available(3000000);
  await nav('Menu');
  page.once('dialog',d=>d.accept());
  await page.getByLabel('Awal anggaran').selectOption('28');
  assert.equal((await read()).settings.monthStartDay,28);
  await nav('Transaksi');
  await available(3000000);
  await page.getByText(/28 Des 2026 – 27 Jan 2027/).waitFor();
  await page.reload();
  await available(3000000);
  assert.equal((await read()).transactions.length,1);
  await page.close();
  console.log('PASS koreksi, alokasi sebagian dan siklus 28');

  for (const [code,input,amount] of [['EGP','12,50',12.5],['IDR','Rp25.000',25000]]) {
    page = await setup(code,'light');
    await add();
    await page.getByLabel('Nominal',{exact:true}).fill(input);
    await text('Simpan Transaksi');
    assert.equal((await saved())[0].amount,amount);
    await page.locator('.tx-row').first().click();
    await page.getByLabel('Nominal',{exact:true}).fill(code==='IDR'?'1.233.292.890':'1.233.292.890,75');
    await page.getByPlaceholder('Tulis catatan...').fill('Kiriman uang saku Januari');
    await text('Simpan Perubahan');
    assert.equal((await saved())[0].amount,code==='IDR'?1233292890:1233292890.75);
    await layout(page,'panjang-'+code);
    await page.close();
  }
  assert.deepEqual(errors,[]);
  console.log('PASS Chrome');
} catch(e) {
  console.log(errors);
  if (page && !page.isClosed()) console.log((await page.locator('body').innerText()).slice(0,1400));
  throw e;
} finally { await browser.close(); }
