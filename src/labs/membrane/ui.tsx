// 物质进出细胞 · 各课面板里共用的小块：结论条里的内容、小标题、一行一项、大读数、曲线图。
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** 结论条里的内容：一行小字、一句结论、一段说明；notes 是这一课的画面做了哪些简化 */
export function Finale({ kicker, title, text, notes }: { kicker: string; title: string; text?: string; notes?: string }) {
  return <div>
    <p className="text-[12.5px] tracking-[0.12em] text-[#7fe3d4]">{kicker}</p>
    <p className="mt-0.5 text-[18px] leading-snug font-bold">{title}</p>
    {text && <p className="mt-1 text-[13.5px] leading-relaxed text-white/75">{text}</p>}
    {notes && <p className="mt-1.5 text-[12px] leading-relaxed text-white/45">{notes}</p>}
  </div>
}
export const H = ({ children }: { children: ReactNode }) => <h2 className="mt-4 mb-2 text-[12.5px] text-white/55 first:mt-0">{children}</h2>
/** 一行：左边名字，右边内容；on 是正在看的；seen 为假时发灰 */
export function Row({ name, text, on, seen = true, dot }: { name: ReactNode; text: ReactNode; on?: boolean; seen?: boolean; dot?: string }) {
  return <div className={cn('flex items-baseline gap-2.5 rounded-xl px-3 py-2 text-[13.5px] leading-snug transition-colors', on ? 'bg-[#35c7b3]/20' : 'bg-white/6')}>
    {dot && <span className="size-2.5 flex-none translate-y-[1px] rounded-full" style={{ background: dot, opacity: seen ? 1 : 0.3 }} />}
    <span className={cn('w-[5.4em] flex-none font-semibold', on ? 'text-[#7fe3d4]' : seen ? 'text-white' : 'text-white/45')}>{name}</span>
    <span className={cn('min-w-0 flex-1 tabular-nums', seen ? 'text-white/85' : 'text-white/35')}>{text}</span>
  </div>
}
/** 大读数 */
export function Big({ label, value, unit, note }: { label: string; value: ReactNode; unit?: string; note?: string }) {
  return <div className="text-center">
    <div className="text-[13px] text-white/60">{label}</div>
    <div className="mt-1 text-[40px] leading-none font-bold tracking-tight tabular-nums">{value}{unit && <span className="ml-1 text-[15px] font-medium text-white/55">{unit}</span>}</div>
    {note && <div className="mt-1 text-[12px] text-white/50">{note}</div>}
  </div>
}

export interface Pt { x: number; y: number }
/**
 * 曲线图：横轴 x、纵轴 y。lines 是模型曲线（虚线淡画，表示“模型”）；dots 是测到的点；band 是横轴上要标出来的一段区间。
 * xt、yt 是刻度
 */
export function Chart({ lines = [], dots = [], xr, yr, xt, yt, xLabel, yLabel, band, fmtX = (x: number) => String(x) }: {
  lines?: { pts: Pt[]; color: string; dash?: boolean; name?: string }[]; dots?: (Pt & { color: string; label?: string })[]
  xr: [number, number]; yr: [number, number]; xt: number[]; yt: number[]; xLabel: string; yLabel: string; band?: [number, number] | null; fmtX?: (x: number) => string
}) {
  const W = 290, Hh = 178, L = 34, R = 10, T = 10, B = 30
  const X = (x: number) => L + (x - xr[0]) / (xr[1] - xr[0]) * (W - L - R), Y = (y: number) => T + (1 - (y - yr[0]) / (yr[1] - yr[0])) * (Hh - T - B)
  return <svg viewBox={`0 0 ${W} ${Hh}`} className="w-full">
    {band && <><rect x={X(band[0])} y={T} width={X(band[1]) - X(band[0])} height={Hh - T - B} fill="#ffe9a8" opacity={0.16} /><line x1={X(band[0])} x2={X(band[1])} y1={Hh - B} y2={Hh - B} stroke="#ffe9a8" strokeWidth={5} strokeLinecap="round" /></>}
    {yt.map(t => <g key={t}><line x1={L} x2={W - R} y1={Y(t)} y2={Y(t)} stroke="rgba(255,255,255,0.08)" /><text x={L - 5} y={Y(t) + 3.5} textAnchor="end" fontSize="10.5" fill="rgba(255,255,255,0.55)">{t}</text></g>)}
    <line x1={L} y1={T} x2={L} y2={Hh - B} stroke="rgba(255,255,255,0.35)" /><line x1={L} y1={Hh - B} x2={W - R} y2={Hh - B} stroke="rgba(255,255,255,0.35)" />
    {xt.map(t => <text key={t} x={X(t)} y={Hh - B + 13} textAnchor="middle" fontSize="10.5" fill="rgba(255,255,255,0.55)">{fmtX(t)}</text>)}
    <text x={(L + W - R) / 2} y={Hh - 3} textAnchor="middle" fontSize="11.5" fill="rgba(255,255,255,0.7)">{xLabel}</text>
    <text x={11} y={(T + Hh - B) / 2} textAnchor="middle" fontSize="11.5" fill="rgba(255,255,255,0.7)" transform={`rotate(-90 11 ${(T + Hh - B) / 2})`}>{yLabel}</text>
    {lines.map((l, i) => <path key={i} d={l.pts.map((p, k) => `${k ? 'L' : 'M'}${X(p.x).toFixed(1)},${Y(p.y).toFixed(1)}`).join(' ')} fill="none" stroke={l.color} strokeWidth={l.dash ? 1.6 : 2.4} strokeDasharray={l.dash ? '4 4' : undefined} opacity={l.dash ? 0.6 : 1} strokeLinejoin="round" />)}
    {dots.map((d, i) => <g key={i}><circle cx={X(d.x)} cy={Y(d.y)} r={4.4} fill={d.color} stroke="#0f1418" strokeWidth={1.4} />{d.label && <text x={X(d.x) + (X(d.x) > W - 60 ? -7 : 7)} y={Y(d.y) - 7} textAnchor={X(d.x) > W - 60 ? 'end' : 'start'} fontSize="11" fontWeight="600" fill={d.color}>{d.label}</text>}</g>)}
  </svg>
}
/** 一组图例 */
export function Legend({ items }: { items: { color: string; name: string }[] }) {
  return <div className="mt-1 flex flex-wrap justify-center gap-x-3 gap-y-1 text-[12.5px] text-white/65">{items.map(k => <span key={k.name} className="flex items-center gap-1.5"><span className="size-2.5 rounded-full" style={{ background: k.color }} />{k.name}</span>)}</div>
}
