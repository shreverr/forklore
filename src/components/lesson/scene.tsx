'use client';
// Drawings for the video. What is on screen depends only on the line being spoken, so jumping anywhere always works.
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import type { Chapter, Scene as SceneData } from '@/lib/schemas';
import { cn } from '@/lib/utils';
import { explain, spot } from './store';

type Part = SceneData['parts'][number];
type Edge = NonNullable<SceneData['edges']>[number];
type Drawn = Edge & { d: string; tip: string; tx: number; ty: number };

/** Boxes go one column after whatever points at them. Arrows that point back do not count. */
function layers(s: SceneData): Part[][] {
  if (!s.edges?.length) return s.parts.map(p => [p]);
  const depth = Object.fromEntries(s.parts.map(p => [p.id, 0])), order = Object.fromEntries(s.parts.map((p, i) => [p.id, i])), forward = s.edges.filter(e => order[e.from] < order[e.to]);
  for (let n = 0; n < s.parts.length; n++) for (const e of forward) depth[e.to] = Math.max(depth[e.to], depth[e.from] + 1);
  const cols: Part[][] = []; s.parts.forEach(p => (cols[depth[p.id]] ??= []).push(p));
  return cols.filter(Boolean);
}

/** Arrow routes between boxes. A box in the way means the arrow goes round it. */
function route(box: HTMLElement, edges: Edge[]): Drawn[] {
  const els = [...box.querySelectorAll<HTMLElement>('[data-id]')], by = new Map(els.map(e => [e.dataset.id!, e]));
  const at = (e: HTMLElement) => ({ x: e.offsetLeft, y: e.offsetTop, w: e.offsetWidth, h: e.offsetHeight }), cx = (r: ReturnType<typeof at>) => r.x + r.w / 2, cy = (r: ReturnType<typeof at>) => r.y + r.h / 2;
  return edges.flatMap(e => {
    const a = by.get(e.from), b = by.get(e.to); if (!a || !b) return [];
    const p = at(a), q = at(b), side = q.x >= p.x + p.w - 2 ? 1 : p.x >= q.x + q.w - 2 ? -1 : 0, down = cy(q) >= cy(p) ? 1 : -1;
    const between = els.some(el => { if (el === a || el === b) return false; const r = at(el), mid = side ? cx(r) : cy(r), [m, n] = side ? [cx(p), cx(q)] : [cy(p), cy(q)]; return mid > Math.min(m, n) + 12 && mid < Math.max(m, n) - 12; });
    if (between && side) {
      const up = side > 0, y1 = up ? p.y : p.y + p.h, y2 = up ? q.y - 8 : q.y + q.h + 8, turn = up ? Math.min(...els.map(x => x.offsetTop)) - 46 : Math.max(...els.map(x => x.offsetTop + x.offsetHeight)) + 46;
      return { ...e, d: `M${cx(p)} ${y1}C${cx(p)} ${turn} ${cx(q)} ${turn} ${cx(q)} ${y2}`, tx: (cx(p) + cx(q)) / 2, ty: turn + (up ? 4 : 0), tip: `M${cx(q)} ${y2 + (up ? 6 : -6)}l-5 ${up ? -9 : 9}h10z` };
    }
    if (between) {
      const x1 = p.x + p.w, x2 = q.x + q.w + 8, turn = Math.max(...els.map(x => x.offsetLeft + x.offsetWidth)) + 40;
      return { ...e, d: `M${x1} ${cy(p)}C${turn} ${cy(p)} ${turn} ${cy(q)} ${x2} ${cy(q)}`, tx: turn - 14, ty: (cy(p) + cy(q)) / 2, tip: `M${x2 - 6} ${cy(q)}l9 -5v10z` };
    }
    const x1 = side ? cx(p) + (side * p.w) / 2 : cx(p), y1 = side ? cy(p) : cy(p) + (down * p.h) / 2, x2 = side ? cx(q) - side * (q.w / 2 + 8) : cx(q), y2 = side ? cy(q) : cy(q) - down * (q.h / 2 + 8), mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
    return { ...e, d: side ? `M${x1} ${y1}C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}` : `M${x1} ${y1}C${x1} ${my} ${x2} ${my} ${x2} ${y2}`, tx: mx, ty: side ? my - 9 : my + 4, tip: side ? `M${x2 + side * 6} ${y2}l${-side * 9} -5v10z` : `M${x2} ${y2 + down * 6}l-5 ${-down * 9}h10z` };
  });
}

export function Scene({ ch, line, say, playing }: { ch: Chapter; line: number; say: string; playing: boolean }) {
  const s = ch.scene, box = useRef<HTMLDivElement>(null), [edges, setEdges] = useState<Drawn[]>([]);
  const show = ch.lines[line].show, first = (id: string) => Math.max(0, ch.lines.findIndex(l => l.show.includes(id)));
  const measure = useCallback(() => { if (box.current?.offsetWidth && s.kind === 'flow') setEdges(route(box.current, s.edges ?? [])); }, [s]);
  useLayoutEffect(() => { measure(); const ro = new ResizeObserver(measure); ro.observe(box.current!); box.current!.querySelectorAll('[data-id]').forEach(e => ro.observe(e)); return () => ro.disconnect(); }, [measure]);

  const part = (p: Part, style?: React.CSSProperties, extra?: string, body?: React.ReactNode) => {
    const on = first(p.id) <= line, now = on && show.includes(p.id);
    return (
      <button key={p.id} type="button" data-id={p.id} style={style} inert={!on} onClick={e => explain(spot(e.currentTarget, p.label, { passage: `${p.label}. ${say}` }))}
        className={cn('relative z-10 max-w-60 border-2 border-input bg-popover px-3.5 py-2.5 text-center text-[clamp(13px,1.7vw,16px)] leading-snug font-medium transition-[opacity,transform,border-color,box-shadow] duration-300 hover:border-lav', !on && 'border-dashed bg-transparent! text-transparent! opacity-45 [&_*]:invisible', now && 'border-gold shadow-[0_4px_0_#a5702a]', extra)}>
        {body ?? <>{p.label}{p.note && <span className="mt-0.5 block font-sans text-[max(0.8em,12px)] leading-snug font-normal text-muted-foreground">{p.note}</span>}</>}
      </button>
    );
  };
  const top = Math.max(...s.parts.map(p => p.value ?? 0));
  return (
    <div ref={box} className="relative grid h-full min-h-[inherit] w-full place-content-center px-5 py-14 sm:px-8">
      {s.kind === 'flow' && <div className="flex flex-wrap items-center justify-center gap-x-[clamp(38px,7vw,84px)] gap-y-9 max-sm:flex-col">{layers(s).map((c, i) => <div key={i} className="flex flex-col items-center gap-9 max-sm:flex-row max-sm:gap-4">{c.map(p => part(p))}</div>)}</div>}
      {s.kind === 'compare' && <div className="grid w-full gap-4 sm:gap-8" style={{ gridTemplateColumns: `repeat(${s.heads?.length || 2}, minmax(0,1fr))` }}>{(s.heads?.length ? s.heads : ['', '']).map((h, i) => <div key={i} className="grid content-start justify-items-center gap-3"><p className="font-medium tracking-tight text-lg text-lav">{h}</p>{s.parts.filter(p => p.col === i).map(p => part(p, undefined, 'w-full'))}</div>)}</div>}
      {s.kind === 'bars' && <div className="grid w-[min(680px,80vw)] max-w-full gap-3">{s.parts.map(p => part(p, undefined, 'grid w-full max-w-none gap-2 text-left', <><span className="flex justify-between gap-4"><span>{p.label}</span><span className="font-mono text-sm whitespace-nowrap">{p.value!.toLocaleString()} {s.unit}</span></span><span className="block h-3 bg-input/40"><span className="block h-full origin-left bg-lav transition-transform duration-700" style={{ width: `${Math.max(0.6, (p.value! / top) * 100)}%`, transform: `scaleX(${first(p.id) <= line ? 1 : 0})` }} /></span></>))}</div>}
      {s.kind === 'grid' && <div className="grid gap-1.5">{s.heads?.slice(0, 8).map((h, i) => <p key={i} className="self-end px-1 text-center text-xs text-muted-foreground" style={{ gridArea: `1/${i + 1}` }}>{h}</p>)}{s.parts.map(p => { const v = Math.max(-1, Math.min(1, p.value ?? 0)); return part(p, { gridArea: `${p.row! + 2}/${p.col! + 1}`, background: `color-mix(in srgb, var(${v >= 0 ? '--lav' : '--coral'}) ${Math.round(Math.abs(v) * 90)}%, var(--popover))`, color: Math.abs(v) > 0.5 ? '#221a26' : undefined }, 'px-2 sm:px-3.5'); })}</div>}
      {s.kind === 'equation' && <div className="flex flex-wrap items-center justify-center gap-2.5">{s.parts.map(p => part(p, undefined, 'font-mono text-[clamp(16px,2.6vw,22px)] [&>span]:text-sm'))}</div>}
      {s.kind === 'code' && <div className="grid w-[min(720px,82vw)] max-w-full gap-1">{s.parts.map(p => part(p, undefined, 'w-full max-w-none border-l-4 border-y-0 border-r-0 bg-background px-4 text-left font-mono whitespace-pre-wrap text-[clamp(12px,1.6vw,15px)]'))}</div>}
      {s.kind === 'flow' && (
        <svg aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 h-full w-full overflow-visible">
          {edges.map((e, i) => { if (Math.max(first(e.from), first(e.to)) > line) return null; const live = playing && show.includes(e.to); return (
            <g key={i}><path d={e.d} fill="none" stroke="var(--lav)" strokeWidth="2" /><path d={e.tip} fill="var(--lav)" />{e.label && <text x={e.tx} y={e.ty} textAnchor="middle" className="fill-foreground text-[13px] font-medium" stroke="var(--card)" strokeWidth="5" paintOrder="stroke">{e.label}</text>}{live && <rect x="-5" y="-5" width="10" height="10" fill="var(--gold)" className="motion-reduce:hidden"><animateMotion dur="1.8s" repeatCount="indefinite" path={e.d} /></rect>}</g>
          ); })}
        </svg>
      )}
    </div>
  );
}
