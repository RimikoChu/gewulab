// 各课共用的界面小件：结论条的内容、读数面板里的小表、场景标签的写法、面板上的曲线图。
import { useRef, type ReactNode } from 'react'
import type { Label } from '@/lab-kit'

type V3 = [number, number, number]
/** 结论条的内容：一行小字、一句结论、一两句说明 */
export function Fin({ kicker, big, small }: { kicker: string; big: string; small?: ReactNode }) {
  return <div className="text-left">
    <p className="text-[12.5px] tracking-[0.16em] text-[#7fe3d4]">{kicker}</p>
    <p className="mt-1 text-[18px] leading-snug font-bold">{big}</p>
    {small && <p className="mt-1.5 text-[13.5px] leading-relaxed text-white/70">{small}</p>}
  </div>
}

/** 读数面板里的一张小表；hi 是要加亮的行 */
export function Rows({ head, rows, hi = -1 }: { head: string[]; rows: ReactNode[][]; hi?: number }) {
  return <table className="mt-2 w-full text-[13px] tabular-nums">
    <thead><tr className="text-white/50">{head.map((h, i) => <th key={i} className={`pb-1 font-normal ${i ? 'text-right' : 'text-left'}`}>{h}</th>)}</tr></thead>
    <tbody>{rows.map((r, i) => <tr key={i} className={`border-t border-white/10 ${i === hi ? 'text-[#ffe9a8]' : ''}`}>{r.map((c, j) => <td key={j} className={`py-1.5 ${j ? 'text-right' : 'text-left'}`}>{c}</td>)}</tr>)}</tbody>
  </table>
}

/** 面板上的大读数 */
export function Big({ label, value, unit, sub }: { label: string; value: ReactNode; unit?: string; sub?: ReactNode }) {
  return <div className="text-center">
    <div className="text-[13px] text-white/60">{label}</div>
    <div className="mt-1 text-[40px] leading-none font-bold tracking-tight tabular-nums">{value}{unit && <span className="ml-1 text-[15px] font-medium text-white/55">{unit}</span>}</div>
    {sub && <div className="mt-1.5 font-formula text-[15px] text-white/65">{sub}</div>}
  </div>
}
export const H2 = ({ children }: { children: ReactNode }) => <h2 className="mt-4 text-[12.5px] text-white/55">{children}</h2>

/** 器材名称（开头显示几秒后淡出） */
export const nameTag = (id: string, at: V3, text: string, ax = 0.5): Label => ({ id, at, ax, name: true, className: 'scene-name -translate-y-1/2', children: text })
/** 读数标签：key 为真时用强调色 */
export const valTag = (id: string, at: V3, small: string, text: ReactNode, key = false, show = true, ax = 0): Label =>
  ({ id, at, ax, className: `scene-tag ${key ? 'key' : ''} -translate-y-1/2 transition-opacity`, style: { opacity: show ? 1 : 0 }, children: <><small>{small}</small>{text}</> })
/** 只有一行字的小标签（方位、刻度） */
export const textTag = (id: string, at: V3, text: string, show = true, ax = 0.5): Label =>
  ({ id, at, ax, className: 'scene-name -translate-y-1/2 transition-opacity', style: { opacity: show ? 1 : 0 }, children: text })

// ---------- 曲线图 ----------
export interface Series { pts: [number, number][]; color: string; width?: number; dash?: boolean; label?: string }
export interface Dot { x: number; y: number; color: string; r?: number }
interface ChartProps {
  x: [number, number]; y: [number, number]; xTicks: { v: number; t: string }[]; yTicks: { v: number; t: string }[]
  series: Series[]; dots?: Dot[]; cursor?: number | null; onCursor?: (x: number) => void; yUnit?: string; h?: number; bands?: { from: number; to: number; color: string }[]
}
/** 一张小曲线图：横轴、纵轴、几条线、几个点；cursor 是一条竖线，可以拖（onCursor） */
export function Chart({ x, y, xTicks, yTicks, series, dots = [], cursor, onCursor, yUnit, h = 150, bands = [] }: ChartProps) {
  const W = 290, H = h, L = 46, R = 8, T = 10, B = 22
  const sx = (v: number) => L + (v - x[0]) / (x[1] - x[0]) * (W - L - R), sy = (v: number) => T + (1 - (v - y[0]) / (y[1] - y[0])) * (H - T - B)
  const ref = useRef<SVGSVGElement>(null), drag = useRef(false)
  const at = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect(), px = (e.clientX - r.left) / r.width * W
    onCursor?.(Math.min(x[1], Math.max(x[0], x[0] + (px - L) / (W - L - R) * (x[1] - x[0]))))
  }
  return (
    <svg ref={ref} viewBox={`0 0 ${W} ${H}`} className={`mt-2 w-full select-none ${onCursor ? 'cursor-ew-resize touch-none' : ''}`}
      onPointerDown={e => { if (!onCursor) return; drag.current = true; (e.target as Element).setPointerCapture?.(e.pointerId); at(e) }}
      onPointerMove={e => { if (drag.current) at(e) }} onPointerUp={() => { drag.current = false }} onPointerCancel={() => { drag.current = false }}>
      {bands.map((b, i) => <rect key={i} x={L} width={W - L - R} y={sy(b.to)} height={sy(b.from) - sy(b.to)} fill={b.color} />)}
      {yTicks.map(t => <g key={t.v}><line x1={L} x2={W - R} y1={sy(t.v)} y2={sy(t.v)} stroke="rgba(255,255,255,0.12)" /><text x={L - 5} y={sy(t.v) + 4} textAnchor="end" fontSize="10.5" fill="rgba(255,255,255,0.55)">{t.t}</text></g>)}
      {xTicks.map(t => <g key={t.v}><line x1={sx(t.v)} x2={sx(t.v)} y1={T} y2={H - B} stroke="rgba(255,255,255,0.07)" /><text x={sx(t.v)} y={H - 7} textAnchor="middle" fontSize="10.5" fill="rgba(255,255,255,0.55)">{t.t}</text></g>)}
      {yUnit && <text x={L - 5} y={T - 1} textAnchor="end" fontSize="10" fill="rgba(255,255,255,0.45)">{yUnit}</text>}
      {series.map((s, i) => <polyline key={i} fill="none" stroke={s.color} strokeWidth={s.width ?? 2} strokeDasharray={s.dash ? '4 3' : undefined} strokeLinejoin="round"
        points={s.pts.map(([a, b]) => `${sx(a).toFixed(1)},${sy(b).toFixed(1)}`).join(' ')} />)}
      {series.filter(s => s.label).map((s, i) => { const p = s.pts[s.pts.length - 1]; return <text key={i} x={sx(p[0]) - 2} y={sy(p[1]) - 4} textAnchor="end" fontSize="10.5" fill={s.color}>{s.label}</text> })}
      {cursor != null && <g><line x1={sx(cursor)} x2={sx(cursor)} y1={T} y2={H - B} stroke="#ffe9a8" strokeWidth={1.5} /><rect x={sx(cursor) - 5} y={H - B - 4} width={10} height={8} rx={2} fill="#ffe9a8" /></g>}
      {dots.map((d, i) => <circle key={i} cx={sx(d.x)} cy={sy(d.y)} r={d.r ?? 3.6} fill={d.color} stroke="#0f1418" strokeWidth={1} />)}
    </svg>
  )
}
/** 一年的横轴刻度：每个月初一个 */
export const MONTH_TICKS = [[1, '1月'], [91, '4月'], [182, '7月'], [274, '10月'], [365, '12月']].map(([v, t]) => ({ v: v as number, t: t as string }))
