// 激素调节和稳态 · 各课面板里共用的小块：结论条里的内容、小标题、一行一项、大读数、曲线图、图例。
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** 结论条里的内容：一行小字、一句结论、一段说明；notes 是这一课的画面做了哪些简化 */
export function Finale({ kicker, title, text, notes }: { kicker: string; title: string; text: string; notes?: string }) {
  return <div>
    <p className="text-[12.5px] tracking-[0.12em] text-[#7fe3d4]">{kicker}</p>
    <p className="mt-0.5 text-[18px] leading-snug font-bold">{title}</p>
    <p className="mt-1 text-[13.5px] leading-relaxed text-white/75">{text}</p>
    {notes && <p className="mt-1.5 text-[12px] leading-relaxed text-white/45">{notes}</p>}
  </div>
}
export const H = ({ children }: { children: ReactNode }) => <h2 className="mt-4 mb-2 text-[12.5px] text-white/55">{children}</h2>
/** 一行：左边名字，右边说明；on 是正在看的；seen 还没做到的变淡 */
export function Row({ name, text, on, seen = true, wide }: { name: ReactNode; text: ReactNode; on?: boolean; seen?: boolean; wide?: boolean }) {
  return <div className={cn('flex items-baseline gap-2.5 rounded-xl px-3 py-2 text-[13.5px] leading-snug transition-colors', on ? 'bg-[#35c7b3]/20' : 'bg-white/6')}>
    <span className={cn('flex-none font-semibold', wide ? 'w-[7.4em]' : 'w-[4.6em]', on ? 'text-[#7fe3d4]' : seen ? 'text-white' : 'text-white/45')}>{name}</span>
    <span className={cn('min-w-0 flex-1 tabular-nums', seen ? 'text-white/85' : 'text-white/35')}>{text}</span>
  </div>
}
/** 大读数 */
export function Big({ label, value, unit }: { label: string; value: ReactNode; unit?: string }) {
  return <div className="text-center">
    <div className="text-[13px] text-white/60">{label}</div>
    <div className="mt-1 text-[42px] leading-none font-bold tracking-tight tabular-nums">{value}{unit && <span className="ml-1 text-[15px] font-medium text-white/55">{unit}</span>}</div>
  </div>
}
/** 图例：一个色点加名字 */
export function Legend({ items }: { items: [string, string][] }) {
  return <div className="mt-3 flex flex-wrap justify-center gap-x-3.5 gap-y-1 text-[12.5px] text-white/70">{items.map(([c, n]) => <span key={n} className="flex items-center gap-1.5"><span className="size-2.5 rounded-full" style={{ background: c }} />{n}</span>)}</div>
}

/** 面板里的小题：一句问题、几个选项；answer 选对之前可以再选 */
export function Ask({ q, options, picked, right, onPick, disabled, pulse }: { q: string; options: string[]; picked: number | null; right: number; onPick: (i: number) => void; disabled?: boolean; pulse?: boolean }) {
  return <div className={cn('mt-3 rounded-2xl bg-white/6 px-3 py-3 transition-opacity', disabled && 'opacity-40', pulse && 'lab-pulse')}>
    <p className="text-[14px] leading-snug font-semibold">{q}</p>
    <div className="mt-2 flex gap-1.5">{options.map((o, i) => <button key={o} disabled={disabled || picked === right} onClick={() => onPick(i)}
      className={cn('h-11 min-w-0 flex-1 rounded-xl px-1.5 text-[13.5px] font-medium', picked === i ? (i === right ? 'bg-[#35c7b3] text-[#06231f]' : 'bg-[#c9574a] text-white') : 'bg-white/10 text-white/85 hover:bg-white/18')}>{o}</button>)}</div>
  </div>
}

export interface Series { pts: [number, number][]; color: string; faint?: boolean; dash?: boolean }
/** 曲线图。x、y 是坐标范围；lines 是要画出来的水平参考线；marks 是竖直的记号（哪一天打针）；dot 是曲线上现在走到的点 */
export function Chart({ x, y, yTicks, xTicks, series, lines = [], marks = [], dots = [], xLabel, yLabel, h = 150, band }: {
  band?: { from: number; to: number; label: string };
  x: [number, number]; y: [number, number]; yTicks: number[]; xTicks: number[]; series: Series[]; lines?: { v: number; label: string }[]; marks?: { t: number; label: string }[]; dots?: ([number, number] | null)[]; xLabel: string; yLabel: string; h?: number
}) {
  const W = 290, L = 34, Rr = 8, T = 18, B = 30
  const px = (t: number) => L + (t - x[0]) / (x[1] - x[0]) * (W - L - Rr), py = (v: number) => T + (y[1] - clamp(v, y[0], y[1])) / (y[1] - y[0]) * (h - T - B)
  return <svg viewBox={`0 0 ${W} ${h}`} className="w-full" role="img" aria-label={yLabel}>
    <text x={2} y={10} fontSize="10.5" fill="rgba(255,255,255,0.5)">{yLabel}</text>
    {band && <g><rect x={L} width={W - L - Rr} y={py(band.to)} height={py(band.from) - py(band.to)} fill="#35c7b3" opacity={0.22} /><text x={W - Rr - 3} y={py(band.from) + 11} fontSize="10" textAnchor="end" fill="#7fe3d4">{band.label}</text></g>}
    {yTicks.map(v => <g key={v}><line x1={L} x2={W - Rr} y1={py(v)} y2={py(v)} stroke={v === 0 ? 'rgba(255,255,255,0.3)' : 'rgba(255,255,255,0.09)'} /><text x={L - 5} y={py(v) + 3.5} fontSize="10.5" textAnchor="end" fill="rgba(255,255,255,0.6)">{v}</text></g>)}
    {xTicks.map(t => <text key={t} x={px(t)} y={h - 16} fontSize="10.5" textAnchor="middle" fill="rgba(255,255,255,0.6)">{t}</text>)}
    <text x={W - Rr} y={h - 1.5} fontSize="10.5" textAnchor="end" fill="rgba(255,255,255,0.5)">{xLabel}</text>
    {marks.map(m => <g key={m.label + m.t}><line x1={px(m.t)} x2={px(m.t)} y1={T - 2} y2={h - B} stroke="#ffe9a8" strokeOpacity={0.55} strokeDasharray="2 3" /><text x={px(m.t) + 3} y={T + 6} fontSize="10" fill="#ffe9a8">{m.label}</text></g>)}
    {lines.map(l => <g key={l.label}><line x1={L} x2={W - Rr} y1={py(l.v)} y2={py(l.v)} stroke="#ff9d8a" strokeDasharray="4 4" strokeOpacity={0.8} /><text x={W - Rr - 2} y={py(l.v) - 4} fontSize="10.5" textAnchor="end" fill="#ff9d8a">{l.label}</text></g>)}
    {series.map((s, i) => s.pts.length > 1 && <polyline key={i} fill="none" stroke={s.color} strokeOpacity={s.faint ? 0.4 : 1} strokeWidth={s.faint ? 1.6 : 2.4} strokeDasharray={s.dash ? '5 4' : undefined} strokeLinejoin="round" strokeLinecap="round" points={s.pts.map(p => `${px(p[0]).toFixed(1)},${py(p[1]).toFixed(1)}`).join(' ')} />)}
    {dots.map((d, i) => d && <circle key={i} cx={px(d[0])} cy={py(d[1])} r={4} fill="#fff" />)}
  </svg>
}
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
