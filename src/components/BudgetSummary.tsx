import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { Transaction } from '../types';
import { useMoneyStore } from '../store/useMoneyStore';
import { formatMoney, formatShortDateHeader } from '../utils/format';
import { monthName } from '../utils/periods';

export function Funding({ onEdit }: { onEdit: (tx: Transaction) => void }) {
  const { plan, settings, today } = useMoneyStore();
  const [expanded, setExpanded] = useState(false);
  const money = (n: number) => formatMoney(n, settings.currency, true, settings.showDecimals);
  const label = today < plan.range.start ? 'Disiapkan' : today >= plan.range.end ? 'Sisa akhir' : 'Bisa dipakai';
  const hasDetails = plan.carry !== 0 || plan.sources.length > 0 || plan.reserved.length > 0 || plan.spent > 0 || plan.planned > 0 || plan.free !== plan.available;
  return <section className="ios-card px-3.5 py-2.5 type-note tabular-nums">
    <div className="flex items-center justify-between gap-2">
      <div className="min-w-0">
        <div className="text-[11px] font-medium text-[var(--text-secondary)] truncate">{label} · {monthName(plan.key)}</div>
        <div className="text-[20px] font-bold tracking-tight leading-tight text-[var(--text-primary)]" data-testid="available">{money(plan.available)}</div>
      </div>
      {hasDetails && (
        <button
          type="button"
          onClick={() => setExpanded(v => !v)}
          className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold bg-white/[0.06] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition shrink-0"
          aria-expanded={expanded}
        >
          Rincian
          <ChevronDown size={13} className={`transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`} />
        </button>
      )}
    </div>
    {expanded && (
      <div className="mt-2.5 pt-2.5 border-t border-white/[0.08] space-y-1.5 text-[12px]">
        <div className="money-line text-[var(--text-secondary)]"><span>Periode</span><span>{plan.range.label}</span></div>
        {plan.carry !== 0 && <div className="money-line">
          <span>{plan.carry < 0 ? 'Defisit sebelumnya' : 'Saldo bawaan'}</span><strong>{money(plan.carry)}</strong>
        </div>}
        {!!plan.sources.length && <div className="space-y-1 pt-0.5">
          <div className="text-[var(--text-secondary)]">Asal dana ({plan.sources.length})</div>
          {plan.sources.map(({ tx, amount }) => {
            const d = formatShortDateHeader(tx.date);
            return <button key={tx.id} type="button" onClick={() => onEdit(tx)} className="money-line w-full text-left pl-2">
              <span className="truncate">{tx.title} {d.dayNum} {d.monthShort} →</span><strong className="shrink-0">{money(amount)}</strong>
            </button>;
          })}
        </div>}
        {plan.reserved.map(a => <div key={a.period} className="money-line">
          <span>Disisihkan untuk {monthName(a.period)}</span><strong>{money(a.amount)}</strong>
        </div>)}
        {plan.spent > 0 && <div className="money-line"><span>Sudah dipakai</span><strong>{money(plan.spent)}</strong></div>}
        {plan.planned > 0 && <div className="money-line"><span>Rencana belanja</span><strong>{money(plan.planned)}</strong></div>}
        {plan.free !== plan.available && <div className="money-line">
          <span>{plan.free < 0 ? 'Kekurangan dana' : 'Belum dibagi'}</span><strong>{money(Math.abs(plan.free))}</strong>
        </div>}
      </div>
    )}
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
