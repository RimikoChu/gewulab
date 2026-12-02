// 面板里的图和数的写法：坐标图（点、线、虚线延长）、数据表、“ΔU = Q + W”的三格账。
// 数都是传进来的，这里只管排版；把数写成“1.0 × 10⁵”这样的格式也在这里。
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** 一个数：保留 d 位小数，负号用 −，接近 0 的负数不写成 −0 */
export const num = (v: number | null | undefined, d = 1) => v == null ? '—' : (Math.abs(v) < 0.5 * 10 ** -d ? 0 : v).toFixed(d).replace('-', '−')
/** 带符号的数：+300、−100 */
export const signed = (v: number, d = 0) => (v > 0.5 * 10 ** -d ? '+' : '') + num(v, d)
/** 压强写成“a × 10⁵ Pa”里的 a */
export const p5 = (p: number, d = 1) => num(p / 1e5, d)
/** 写成科学计数法：2.4 × 10²⁵ */
export function sci(v: number, d = 1) {
  const e = Math.floor(Math.log10(Math.abs(v))), m = v / 10 ** e
  const sup = String(e).replace('-', '⁻').replace(/\d/g, c => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+c])
  return `${m.toFixed(d)} × 10${sup}`
}

export interface Series { pts: [number, number][]; color: string; dash?: boolean; width?: number; fill?: string }
export interface Dot { x: number; y: number; color: string; r?: number; label?: string; ring?: boolean }
/**
 * 坐标图：x、y 的范围和刻度；lines 是线（可以是虚线），dots 是点；hi 是要高亮的一条竖线或横线
 * mark：在横轴上标一个点（比如 −273 ℃）
 */
export function Plot({ x, y, xTicks, yTicks, xLabel, yLabel, lines = [], dots = [], mark, h = 170, children, xFmt = String, yFmt = String }: {
  x: [number, number]; y: [number, number]; xTicks: number[]; yTicks: number[]; xLabel: string; yLabel: string
  lines?: Series[]; dots?: Dot[]; mark?: { x: number; text: string; color: string } | null; h?: number; children?: (X: (v: number) => number, Y: (v: number) => number) => ReactNode
  xFmt?: (v: number) => string; yFmt?: (v: number) => string
}) {
  const W = 270, l = 36, r = 12, t = 14, b = 26, H = h
  const X = (v: number) => l + (v - x[0]) / (x[1] - x[0]) * (W - l - r), Y = (v: number) => H - b - (v - y[0]) / (y[1] - y[0]) * (H - b - t)
  const x0 = X(Math.max(x[0], Math.min(x[1], 0))), y0 = Y(Math.max(y[0], Math.min(y[1], 0)))
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 w-full rounded-lg" role="img" aria-label={`${yLabel}和${xLabel}的图`}>
      <rect width={W} height={H} fill="#182026" />
      {yTicks.map(v => <g key={`y${v}`}><line x1={l} y1={Y(v)} x2={W - r} y2={Y(v)} stroke="#fff" strokeOpacity={0.08} /><text x={l - 5} y={Y(v) + 3.5} textAnchor="end" fontSize={10} fill="#fff" fillOpacity={0.55}>{yFmt(v)}</text></g>)}
      {xTicks.map(v => <g key={`x${v}`}><line x1={X(v)} y1={t} x2={X(v)} y2={H - b} stroke="#fff" strokeOpacity={0.06} /><text x={X(v)} y={H - b + 13} textAnchor="middle" fontSize={10} fill="#fff" fillOpacity={0.55}>{xFmt(v)}</text></g>)}
      <line x1={l} y1={y0} x2={W - r} y2={y0} stroke="#fff" strokeOpacity={0.45} />
      <line x1={x0} y1={t - 4} x2={x0} y2={H - b} stroke="#fff" strokeOpacity={0.45} />
      <text x={4} y={10} fontSize={10} fill="#fff" fillOpacity={0.65}>{yLabel}</text>
      <text x={W - 4} y={H - 3} textAnchor="end" fontSize={10} fill="#fff" fillOpacity={0.65}>{xLabel}</text>
      {lines.map((s, i) => s.pts.length > 1 && <g key={i}>
        {s.fill && <path d={`M${s.pts.map(([a, c]) => `${X(a)},${Y(c)}`).join('L')}Z`} fill={s.fill} />}
        <polyline points={s.pts.map(([a, c]) => `${X(a)},${Y(c)}`).join(' ')} fill="none" stroke={s.color} strokeWidth={s.width ?? 1.8} strokeDasharray={s.dash ? '5 4' : undefined} strokeLinejoin="round" />
      </g>)}
      {children?.(X, Y)}
      {mark && <g><circle cx={X(mark.x)} cy={y0} r={4} fill={mark.color} /><text x={X(mark.x) + 6} y={y0 - 7} fontSize={11} fontWeight={700} fill={mark.color}>{mark.text}</text></g>}
      {dots.map((d, i) => <g key={i} className="row-in">
        <circle cx={X(d.x)} cy={Y(d.y)} r={d.r ?? 4} fill={d.ring ? 'none' : d.color} stroke={d.color} strokeWidth={d.ring ? 2 : 0} />
        {d.label && <text x={X(d.x) + 6} y={Y(d.y) - 6} fontSize={10.5} fill={d.color}>{d.label}</text>}
      </g>)}
    </svg>
  )
}

/** 一张小表：heads 表头，rows 每行的格子；hi 是要高亮的那一列 */
export function Table({ heads, rows, hi, className }: { heads: ReactNode[]; rows: ReactNode[][]; hi?: number; className?: string }) {
  return (
    <table className={cn('mt-2 w-full text-[13px]', className)}>
      <thead><tr className="text-[11.5px] text-white/50">{heads.map((h, i) => <th key={i} className={cn('py-1 font-normal', i ? 'text-right' : 'text-left')}>{h}</th>)}</tr></thead>
      <tbody>{rows.map((r, k) => <tr key={k} className="row-in border-t border-white/12">{r.map((c, i) => <td key={i} className={cn('py-1.5 tabular-nums', i ? 'text-right' : 'text-white/80', i === hi && 'font-semibold text-[#7fe3d4]')}>{c}</td>)}</tr>)}</tbody>
    </table>
  )
}

/** ΔU = Q + W 的三格账：三个数和它们的颜色 */
export function Ledger({ dU, Q, W }: { dU: string; Q: string; W: string }) {
  const cell = (sym: string, v: string, c: string) => <div className="flex-1 rounded-lg bg-white/8 px-2 py-1.5 text-center"><div className="font-formula text-[14px] italic text-white/60">{sym}</div><div className="text-[18px] font-bold tabular-nums" style={{ color: c }}>{v}</div></div>
  return (
    <div className="mt-2 flex items-center gap-1.5 text-[16px]">
      {cell('ΔU', dU, '#ffffff')}<span className="text-white/50">=</span>{cell('Q', Q, '#ff9a6a')}<span className="text-white/50">+</span>{cell('W', W, '#ffd24a')}
    </div>
  )
}
