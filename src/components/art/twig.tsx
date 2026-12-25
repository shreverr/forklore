// Twig, the mascot: a small creature whose antlers fork. Drawn from a character grid, so it stays crisp at any size.
const GRID = [
  '.y..y........y..y.',
  '.w..w........w..w.',
  '..www........www..',
  '....ww......ww....',
  '....llllllllll....',
  '..llpppppppppplp..',
  '..lppppppppppppp..',
  '.lpppppppppppppppp',
  '.lppeeppppppeepppp',
  '.pppEeppppppEepppp',
  '.pcceeppppppeecppd',
  '.pccpppeppepppccpd',
  '.pppppppeepppppppd',
  '..ppppppppppppppd.',
  '...dppppppppppdd..',
  '....dd......dd....',
];
const INK: Record<string, string> = { y: 'var(--gold)', w: '#a5774f', l: '#e2d2ff', p: '#b795f5', d: '#7c56c4', e: '#221a26', E: '#fff', c: '#ff9fb2' };

export function Twig({ className, title }: { className?: string; title?: string }) {
  return (
    <svg viewBox="0 0 18 16" className={className} shapeRendering="crispEdges" role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      {GRID.flatMap((row, y) => [...row].map((k, x) => (INK[k] ? <rect key={`${x}-${y}`} x={x} y={y} width="1.02" height="1.02" fill={INK[k]} /> : null)))}
    </svg>
  );
}
export function Logo({ className }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 font-medium tracking-tight text-xl leading-none ${className ?? ''}`}>
      <Twig className="h-7 w-auto" />
      Forklore
    </span>
  );
}
