// 面板里的图线：坐标轴、刻度、数据点、折线、拟合直线。数都是传进来的，这里只管排版，不做物理计算。
import { useId, type ReactNode } from 'react'

/** 一个数：null 画成短横线；接近 0 的负数不写成 −0；负号用 − */
export const num = (v: number | null | undefined, d = 2) => v == null ? '—' : (Math.abs(v) < 0.5 * 10 ** -d ? 0 : v).toFixed(d).replace('-', '−')

export interface Axis { min: number; max: number; ticks: number[]; label: string; fmt?: (v: number) => string }
export interface Series { pts: [number, number][]; color: string; line?: boolean; dots?: boolean; dash?: boolean; width?: number; label?: string; labelAt?: number }
export interface Seg { from: [number, number]; to: [number, number]; color: string; dash?: boolean; width?: number }

/** 一张直角坐标图。series：数据（点或折线）；segs：直线段（拟合线、虚线）；marks：竖直的虚线和它的字 */
export function Plot({ x, y, series = [], segs = [], marks = [], h = 168, children }: {
  x: Axis; y: Axis; series?: Series[]; segs?: Seg[]; marks?: { at: number; text: string; color?: string }[]; h?: number; children?: ReactNode
}) {
  const id = useId().replace(/:/g, '')
  const W = 280, H = h, l = 40, r = 12, t = 14, b = 30
  const X = (v: number) => l + (v - x.min) / (x.max - x.min) * (W - l - r), Y = (v: number) => H - b - (v - y.min) / (y.max - y.min) * (H - t - b)
  const fx = x.fmt ?? (v => String(v)), fy = y.fmt ?? (v => String(v))
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 w-full rounded-lg" role="img" aria-label={`${y.label} 和 ${x.label} 的图线`}>
      <rect width={W} height={H} fill="#182026" />
      {y.ticks.map(v => <g key={`y${v}`}><line x1={l} y1={Y(v)} x2={W - r} y2={Y(v)} stroke="#ffffff" strokeOpacity={v === 0 ? 0.4 : 0.08} /><text x={l - 5} y={Y(v) + 3.5} textAnchor="end" fontSize={10} fill="#ffffff" fillOpacity={0.6}>{fy(v)}</text></g>)}
      {x.ticks.map(v => <g key={`x${v}`}><line x1={X(v)} y1={t} x2={X(v)} y2={H - b} stroke="#ffffff" strokeOpacity={v === 0 ? 0.4 : 0.06} /><text x={X(v)} y={H - b + 13} textAnchor="middle" fontSize={10} fill="#ffffff" fillOpacity={0.6}>{fx(v)}</text></g>)}
      <line x1={l} y1={t - 4} x2={l} y2={H - b} stroke="#ffffff" strokeOpacity={0.45} />
      <text x={4} y={10} fontSize={10.5} fill="#ffffff" fillOpacity={0.7}>{y.label}</text>
      <text x={W - 4} y={H - 4} textAnchor="end" fontSize={10.5} fill="#ffffff" fillOpacity={0.7}>{x.label}</text>
      <defs><clipPath id={`c${id}`}><rect x={l} y={t - 6} width={W - l - r + 6} height={H - t - b + 6} /></clipPath></defs>
      <g clipPath={`url(#c${id})`}>
        {marks.map((m, i) => <g key={i}><line x1={X(m.at)} y1={t} x2={X(m.at)} y2={H - b} stroke={m.color ?? '#ffffff'} strokeOpacity={0.55} strokeDasharray="3 3" /><text x={X(m.at) + 3} y={t + 9} fontSize={9.5} fill={m.color ?? '#ffffff'} fillOpacity={0.8}>{m.text}</text></g>)}
        {segs.map((s, i) => <line key={i} x1={X(s.from[0])} y1={Y(s.from[1])} x2={X(s.to[0])} y2={Y(s.to[1])} stroke={s.color} strokeWidth={s.width ?? 1.6} strokeDasharray={s.dash ? '5 4' : undefined} />)}
        {series.map((s, i) => <g key={i}>
          {s.line && s.pts.length > 1 && <polyline points={s.pts.map(p => `${X(p[0])},${Y(p[1])}`).join(' ')} fill="none" stroke={s.color} strokeWidth={s.width ?? 2.2} strokeDasharray={s.dash ? '5 4' : undefined} strokeLinejoin="round" />}
          {s.dots !== false && !s.line && s.pts.map((p, k) => <circle key={k} cx={X(p[0])} cy={Y(p[1])} r={4} fill={s.color} stroke="#182026" strokeWidth={1.2} className="row-in" />)}
          {s.label && s.pts.length > 0 && (() => { const p = s.pts[Math.min(s.pts.length - 1, s.labelAt ?? s.pts.length - 1)]; return <text x={Math.min(W - r - 2, X(p[0]) + 5)} y={Y(p[1]) - 6} textAnchor={X(p[0]) > W - 60 ? 'end' : 'start'} fontSize={10} fill={s.color}>{s.label}</text> })()}
        </g>)}
      </g>
      {children}
    </svg>
  )
}

/** 面板里的一行：名字在左，数在右 */
export function Row({ k, v, color, strong }: { k: ReactNode; v: ReactNode; color?: string; strong?: boolean }) {
  return <div className={`flex items-baseline justify-between border-t border-white/10 py-1.5 text-[13.5px] ${strong ? 'font-semibold' : ''}`}><span className="text-white/75">{k}</span><span className="tabular-nums" style={{ color }}>{v}</span></div>
}

/** 记录表：表头一行，每次记录一行 */
export function Table({ head, rows, hi }: { head: string[]; rows: (string | number)[][]; hi?: number }) {
  return <table className="mt-1.5 w-full text-[13px]">
    <thead><tr className="text-[11.5px] text-white/50">{head.map((h, i) => <th key={i} className={`py-1 font-normal ${i ? 'text-right' : 'text-left'}`}>{h}</th>)}</tr></thead>
    <tbody>{rows.map((r, i) => <tr key={i} className={`row-in border-t border-white/12 ${i === hi ? 'text-[#7fe3d4]' : ''}`}>{r.map((c, j) => <td key={j} className={`py-1.5 tabular-nums ${j ? 'text-right' : 'text-white/80'}`}>{c}</td>)}</tr>)}</tbody>
  </table>
}

/** 结论卡：一行小字、一句结论、一段补充（外壳把它放进底部的结论条） */
export function Finale({ kicker, title, more }: { kicker: string; title: string; more?: ReactNode }) {
  return <div className="w-[min(92vw,440px)] px-6 py-5 text-center">
    <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">{kicker}</p>
    <p className="mt-2 text-[21px] leading-snug font-bold">{title}</p>
    {more && <p className="mt-3 text-[14px] leading-relaxed text-white/70">{more}</p>}
  </div>
}
