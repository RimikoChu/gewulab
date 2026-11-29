// 各课面板里共用的小部件：大读数、记录表、结论卡、力的横条、曲线图。
import type { ReactNode } from 'react'
import { Glass, LabButton } from '@/components/lab/lab-shell'

/** 各种箭头和读数的颜色：全实验室统一 */
export const COL = { v: '#5ad1ff', a: '#ffb84d', f: '#ff7a59', g: '#b6c2cc', n: '#7fe3d4', net: '#ffe27a', bad: '#ff6b6b' }

/** 面板顶上的大读数 */
export function Big({ formula, value, unit, color }: { formula: ReactNode; value: string; unit: string; color?: string }) {
  return <div className="text-center">
    <div className="font-formula text-[18px] italic text-white/65">{formula}</div>
    <div className="mt-1 text-[46px] leading-none font-bold tracking-tight tabular-nums" style={{ color }}>{value}<span className="ml-1 text-[15px] font-medium text-white/55">{unit}</span></div>
  </div>
}
/** 记录表：head 是表头，rows 是每一行的格子（最后一格加粗） */
export function Records({ title, head, rows }: { title: string; head: string[]; rows: ReactNode[][] }) {
  if (!rows.length) return null
  return <>
    <h2 className="mt-4 text-[12.5px] text-white/55">{title}</h2>
    <table className="mt-1 w-full text-[13px]">
      <thead><tr className="text-left text-[12px] text-white/50">{head.map((h, i) => <th key={h} className={`py-1 font-normal ${i ? 'text-right' : ''}`}>{h}</th>)}</tr></thead>
      <tbody>{rows.map((r, k) => <tr key={k} className="row-in border-t border-white/12">{r.map((c, i) => <td key={i} className={`py-1.5 tabular-nums ${i ? 'text-right' : 'text-white/80'} ${i === r.length - 1 ? 'font-semibold text-[#7fe3d4]' : ''}`}>{c}</td>)}</tr>)}</tbody>
    </table>
  </>
}
/** 结论卡：小标题、一句结论、补充说明 */
export function Finale({ kicker, title, more, onClose }: { kicker: string; title: string; more?: ReactNode; onClose: () => void }) {
  return <Glass className="w-[min(92vw,440px)] px-6 py-5 text-center">
    <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">{kicker}</p>
    <p className="mt-2 text-[21px] leading-snug font-bold">{title}</p>
    {more && <p className="mt-3 text-[14px] leading-relaxed text-white/70">{more}</p>}
    <LabButton primary className="mx-auto mt-4" onClick={onClose}>再看一看</LabButton>
  </Glass>
}
/** 一组横条：比较几个力的大小。max 是满格对应的值 */
export function Bars({ items, max, unit = 'N' }: { items: { name: string; value: number | null; color: string }[]; max: number; unit?: string }) {
  return <div className="flex flex-col gap-2.5">
    {items.map(b => <div key={b.name}>
      <div className="flex items-baseline justify-between text-[13px]"><span style={{ color: b.color }}>{b.name}</span><span className="font-semibold tabular-nums">{b.value === null ? '—' : b.value.toFixed(0)} <span className="text-[12px] font-normal text-white/55">{unit}</span></span></div>
      <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full transition-[width] duration-200" style={{ width: `${Math.max(0, Math.min(1, (b.value ?? 0) / max)) * 100}%`, background: b.color }} /></div>
    </div>)}
  </div>
}
/** 曲线图：几条曲线加几个点。x、y 的范围自己给；标注写在轴的两头 */
export function Plot({ curves, dots, xr, yr, xl, yl, marks = [] }: { curves: { f: (x: number) => number; color: string; name: string }[]; dots: { x: number; y: number; color: string }[]; xr: [number, number]; yr: [number, number]; xl: string; yl: string; marks?: { y: number; text: string }[] }) {
  const Wd = 300, Hd = 150, L = 34, B = 20, T = 8, R = 8
  const X = (x: number) => L + (x - xr[0]) / (xr[1] - xr[0]) * (Wd - L - R), Y = (y: number) => Hd - B - (y - yr[0]) / (yr[1] - yr[0]) * (Hd - B - T)
  return <svg viewBox={`0 0 ${Wd} ${Hd}`} className="mt-3 w-full">
    <line x1={L} y1={Hd - B} x2={Wd - R} y2={Hd - B} stroke="rgba(255,255,255,0.35)" /><line x1={L} y1={T} x2={L} y2={Hd - B} stroke="rgba(255,255,255,0.35)" />
    {marks.map(m => <g key={m.text}><line x1={L} y1={Y(m.y)} x2={Wd - R} y2={Y(m.y)} stroke="rgba(255,255,255,0.25)" strokeDasharray="3 4" /><text x={Wd - R} y={Y(m.y) - 3} textAnchor="end" fontSize="10" fill="rgba(255,255,255,0.6)">{m.text}</text></g>)}
    {curves.map(c => { const pts: string[] = []; for (let i = 0; i <= 60; i++) { const x = xr[0] + (xr[1] - xr[0]) * i / 60, y = c.f(x); if (y >= yr[0] && y <= yr[1]) pts.push(`${X(x).toFixed(1)},${Y(y).toFixed(1)}`) } return <g key={c.name}><polyline points={pts.join(' ')} fill="none" stroke={c.color} strokeWidth="2" /><text x={X(xr[0]) + 6} y={Y(c.f(xr[0])) + (c.f(xr[1]) > c.f(xr[0]) ? -5 : 13)} fontSize="10.5" fill={c.color}>{c.name}</text></g> })}
    {dots.map((d, i) => <circle key={i} cx={X(d.x)} cy={Y(d.y)} r="4.5" fill={d.color} stroke="#0f1418" strokeWidth="1.5" />)}
    <text x={Wd - R} y={Hd - 5} textAnchor="end" fontSize="10.5" fill="rgba(255,255,255,0.6)">{xl}</text><text x={2} y={T + 8} fontSize="10.5" fill="rgba(255,255,255,0.6)">{yl}</text>
    {[xr[0], (xr[0] + xr[1]) / 2, xr[1]].map(x => <text key={x} x={X(x)} y={Hd - 6} textAnchor="middle" fontSize="10" fill="rgba(255,255,255,0.5)">{x}</text>)}
  </svg>
}
