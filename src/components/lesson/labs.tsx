'use client';
import { Reorder } from 'motion/react';
import { ArrowDown, ArrowUp, Check, GripVertical, TriangleAlert } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { formula } from '@/lib/logic';
import type { Explore } from '@/lib/schemas';
import { cn } from '@/lib/utils';

const nice = (x: number) => (!Number.isFinite(x) ? '–' : Math.abs(x) >= 1e9 || (x && Math.abs(x) < 0.001) ? x.toExponential(2) : x.toLocaleString(undefined, { maximumFractionDigits: Math.abs(x) >= 100 ? 0 : 3 }));
const brief = (x: number) => x.toLocaleString('en', { notation: 'compact', maximumSignificantDigits: 3 });
type Props = { x: Explore; onDone: () => void };
export const Lab = (p: Props) => (p.x.kind === 'sliders' ? <Sliders {...p} /> : p.x.kind === 'order' ? <Order {...p} /> : <Sort {...p} />);

function Sliders({ x, onDone }: Props) {
  const vars = x.vars!, [val, setVal] = useState(() => Object.fromEntries(vars.map(v => [v.id, v.value]))), [moves, setMoves] = useState(0);
  const f = useMemo(() => { const names = vars.map(v => v.id), of = (s: string) => formula(s, names); return { outs: x.outputs!.map(o => of(o.formula)), says: x.says!.map(s => of(s.when)), curve: x.curve && of(x.curve.formula) }; }, [x, vars]);
  const say = x.says!.find((_, i) => f.says[i](val))?.text, c = x.curve, cv = c && vars.find(v => v.id === c.x)!;
  const move = (id: string, v: number) => { setVal(s => ({ ...s, [id]: v })); setMoves(m => m + 1); if (moves === 4) onDone(); };
  let art: React.ReactNode = null;
  if (c && cv && f.curve) {
    const pts = Array.from({ length: 81 }, (_, i) => { const a = cv.min + ((cv.max - cv.min) * i) / 80; return [a, f.curve!({ ...val, [cv.id]: a })]; }).filter(p => Number.isFinite(p[1])), ys = pts.map(p => p[1]), lo = Math.min(0, ...ys), hi = Math.max(...ys, lo + 1e-9);
    const X = (a: number) => 56 + ((a - cv.min) / (cv.max - cv.min)) * 570, Y = (b: number) => 232 - ((b - lo) / (hi - lo)) * 196, now = f.curve(val);
    art = (
      <svg viewBox="0 0 640 280" role="img" aria-label={`${c.label} against ${cv.label}. Now ${nice(now)}.`} className="w-full fill-muted-foreground text-[14px] max-sm:text-[24px]">
        {[0, 0.25, 0.5, 0.75, 1].map(t => <path key={t} d={`M56 ${232 - t * 196}H626`} stroke="var(--border)" />)}
        <path d={`M${pts.map(p => `${X(p[0]).toFixed(1)} ${Y(p[1]).toFixed(1)}`).join('L')}`} fill="none" stroke="var(--lav)" strokeWidth="3" />
        {Number.isFinite(now) && <><path d={`M${X(val[cv.id])} ${Y(now)}V232`} stroke="var(--gold)" strokeDasharray="3 4" /><rect x={X(val[cv.id]) - 7} y={Y(now) - 7} width="14" height="14" fill="var(--gold)" /></>}
        <text x="56" y="20">{c.label}</text><text x="626" y="266" textAnchor="end">{cv.label}</text><text x="48" y="237" textAnchor="end">{brief(lo)}</text><text x="48" y="42" textAnchor="end">{brief(hi)}</text>
      </svg>
    );
  }
  return (
    <div className="rounded-[20px] grid gap-7 border bg-card p-5 sm:p-7">
      {art}
      <div className="grid gap-5">{vars.map(v => <label key={v.id} className="grid gap-1"><span className="flex justify-between gap-4"><span>{v.label}</span><output className="font-mono text-gold">{nice(val[v.id])}</output></span><input type="range" min={v.min} max={v.max} step={v.step} value={val[v.id]} onChange={e => move(v.id, +e.target.value)} style={{ '--fill': `${((val[v.id] - v.min) / (v.max - v.min)) * 100}%` } as React.CSSProperties} /></label>)}</div>
      {!!x.outputs!.length && <dl className="flex flex-wrap gap-x-12 gap-y-5 border-t pt-5">{x.outputs!.map((o, i) => <div key={i}><dt className="text-sm text-muted-foreground">{o.label}</dt><dd className="mt-1 font-medium tracking-tight text-3xl">{nice(f.outs[i](val))} <span className="font-sans text-base text-muted-foreground">{o.unit}</span></dd></div>)}</dl>}
      {say && <p role="status" className="border-l-2 border-gold pl-4 leading-7">{say}</p>}
      {moves >= 5 && <p className="leading-7 text-muted-foreground">{x.why}</p>}
    </div>
  );
}

function Order({ x, onDone }: Props) {
  const items = x.items!;   // a fixed shuffle that is never already right
  const [order, setOrder] = useState(() => { const s = items.map((_, i) => (i * 2 + 1) % items.length); return new Set(s).size === items.length ? s : items.map((_, i) => items.length - 1 - i); }), [checked, setChecked] = useState(false), ok = order.every((n, i) => n === i);
  const move = (i: number, by: number) => { const o = [...order]; [o[i], o[i + by]] = [o[i + by], o[i]]; setOrder(o); setChecked(false); };
  return (
    <div className="grid gap-5">
      <Reorder.Group axis="y" values={order} onReorder={o => { setOrder(o); setChecked(false); }} className="grid gap-2">
        {order.map((n, i) => (
          <Reorder.Item key={n} value={n} className={cn('rounded-[20px] flex items-center gap-3 border border-input bg-card py-2 pr-2 pl-3 select-none', checked && (n === i ? 'border-mint' : 'border-dashed border-coral'))}>
            <GripVertical className="size-4 shrink-0 cursor-grab text-muted-foreground" /><span className="flex-1 leading-6">{items[n].text}</span>{checked && (n === i ? <Check aria-label="In place" className="size-4 text-mint" /> : <TriangleAlert aria-label="Out of place" className="size-4 text-coral" />)}
            <Button variant="ghost" size="icon-sm" disabled={!i} aria-label={`Move “${items[n].text}” up`} onClick={() => move(i, -1)}><ArrowUp /></Button><Button variant="ghost" size="icon-sm" disabled={i === order.length - 1} aria-label={`Move “${items[n].text}” down`} onClick={() => move(i, 1)}><ArrowDown /></Button>
          </Reorder.Item>
        ))}
      </Reorder.Group>
      <Result checked={checked} ok={ok} why={x.why} bad="Not yet. The marked ones are out of place." onCheck={() => { setChecked(true); if (ok) onDone(); }} label="Check the order" />
    </div>
  );
}
function Sort({ x, onDone }: Props) {
  const items = x.items!, [put, setPut] = useState<(number | null)[]>(() => items.map(() => null)), [checked, setChecked] = useState(false), miss = items.filter((it, i) => put[i] !== it.bucket).length;
  return (
    <div className="grid gap-5">
      <ul className="grid gap-2">{items.map((it, i) => { const good = put[i] === it.bucket; return (
        <li key={i} className={cn('rounded-[20px] flex flex-wrap items-center justify-between gap-3 border border-input bg-card p-3 pl-4', checked && (good ? 'border-mint' : 'border-dashed border-coral'))}>
          <span className="flex items-center gap-2 leading-6">{checked && (good ? <Check aria-label="Right" className="size-4 shrink-0 text-mint" /> : <TriangleAlert aria-label="Look again" className="size-4 shrink-0 text-coral" />)}{it.text}</span>
          <span role="group" aria-label={it.text} className="flex flex-wrap gap-1.5">{x.buckets!.map((b, k) => <button key={k} type="button" aria-pressed={put[i] === k} onClick={() => { setPut(p => p.map((v, n) => (n === i ? k : v))); setChecked(false); }} className={cn('rounded-lg min-h-10 border px-3 text-sm transition-colors pointer-coarse:min-h-11', put[i] === k ? 'border-lav bg-lav font-medium text-primary-foreground' : 'border-input hover:border-lav')}>{b}</button>)}</span>
        </li>
      ); })}</ul>
      <Result checked={checked} ok={!miss} why={x.why} bad={`${miss} to look at again.`} disabled={put.includes(null)} onCheck={() => { setChecked(true); if (!miss) onDone(); }} label="Check" />
    </div>
  );
}
const Result = ({ checked, ok, why, bad, label, onCheck, disabled }: { checked: boolean; ok: boolean; why: string; bad: string; label: string; onCheck: () => void; disabled?: boolean }) => (
  <div className="grid gap-4"><p role="status" className={cn('leading-7', !checked && 'sr-only')}>{checked && (ok ? <><b className="text-mint">Right.</b> {why}</> : <span className="text-gold">{bad}</span>)}</p>{!(checked && ok) && <Button variant="secondary" className="justify-self-start" disabled={disabled} onClick={onCheck}><Check />{label}</Button>}</div>
);
