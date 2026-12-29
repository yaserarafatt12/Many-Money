import type { Transaction } from '../types';
import { useMoneyStore } from '../store/useMoneyStore';
import { formatMoney, formatShortDateHeader } from '../utils/format';
import { monthName } from '../utils/periods';

export function Funding({ onEdit }: { onEdit: (tx: Transaction) => void }) {
  const { plan, settings, today } = useMoneyStore();
  const money = (n: number) => formatMoney(n, settings.currency, true, settings.showDecimals);
  const label = today < plan.range.start ? 'Disiapkan untuk' : today >= plan.range.end ? 'Sisa akhir' : 'Bisa dipakai';
  return <section className="funding type-note tabular-nums">
    <div className="type-section">{label} {monthName(plan.key)}</div>
    <p className="text-[var(--text-secondary)]">{plan.range.label}</p>
    <div className="type-amount my-2" data-testid="available">{money(plan.available)}</div>
    {plan.carry !== 0 && <div className="money-line">
      <span>{plan.carry < 0 ? 'Defisit sebelumnya' : 'Saldo bawaan'}</span><strong>{money(plan.carry)}</strong>
    </div>}
    {!!plan.sources.length && <details open={plan.sources.length <= 2}>
      <summary className="cursor-pointer">Asal dana ({plan.sources.length})</summary>
      {plan.sources.map(({ tx, amount }) => {
        const d = formatShortDateHeader(tx.date);
        return <button key={tx.id} type="button" onClick={() => onEdit(tx)} className="money-line w-full text-left">
          <span>{tx.title} {d.dayNum} {d.monthShort} →</span><strong>{money(amount)}</strong>
        </button>;
      })}
    </details>}
    {plan.reserved.map(a => <div key={a.period} className="money-line">
      <span>Disisihkan untuk {monthName(a.period)}</span><strong>{money(a.amount)}</strong>
    </div>)}
    {plan.spent > 0 && <div className="money-line"><span>Sudah dipakai</span><strong>{money(plan.spent)}</strong></div>}
    {plan.planned > 0 && <div className="money-line"><span>Rencana belanja</span><strong>{money(plan.planned)}</strong></div>}
    {plan.free !== plan.available && <div className="money-line">
      <span>{plan.free < 0 ? 'Kekurangan dana' : 'Belum dibagi'}</span><strong>{money(Math.abs(plan.free))}</strong>
    </div>}
  </section>;
}

export function LimitSummary() {
  const { plan, settings } = useMoneyStore();
  const money = (n: number) => formatMoney(n, settings.currency, true, settings.showDecimals);
  const total = plan.limits.find(b => b.categoryId === 'total');
  const limit = total?.amount ?? 0;
  const pct = limit ? 100 * plan.spent / limit : 0;
  return <section className="ios-card p-4 type-note tabular-nums space-y-2">
    <div className="money-line type-section">
      <span>Batas belanja</span><strong>{limit ? money(limit) : 'Belum diatur'}</strong>
    </div>
    {total && !total.period && <p>Templat batas lama</p>}
    {limit > 0 && <>
      <div className="rounded-full ios-input-well h-1.5">
        <div className="h-full rounded-full" style={{ width: Math.min(100,pct) + '%',
          backgroundColor: pct > 100 ? 'var(--sys-red)' : 'var(--sys-green)' }} />
      </div>
      <div className="money-line">
        <span>Terpakai {pct.toLocaleString('id-ID',{maximumFractionDigits:1})}%</span>
        <strong>{limit === plan.spent ? 'Habis' : (limit < plan.spent ? 'Lewat ' : 'Sisa ') + money(Math.abs(limit - plan.spent))}</strong>
      </div>
    </>}
  </section>;
}
