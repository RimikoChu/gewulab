// 面板里的小图：坐标轴、几条线、几个点。高中的课要读图线，图里的数都从计算核心来。
import type { ReactNode } from 'react'

export interface Series { pts: [number, number][]; color: string; dash?: boolean; w?: number }
export interface Dot { x: number; y: number; color: string; label?: string; ring?: boolean; onClick?: () => void }
export interface Axes { X: (x: number) => number; Y: (y: number) => number }
/** xs、ys：两个坐标轴的范围；xt、yt：刻度；xl、yl：轴的名字；over：在坐标系里再画别的（拿到换算函数） */
export function Chart({ xs, ys, xt, yt, xl, yl, lines = [], dots = [], h = 150, over }: { xs: [number, number]; ys: [number, number]; xt: number[]; yt: number[]; xl: string; yl: string; lines?: Series[]; dots?: Dot[]; h?: number; over?: (a: Axes) => ReactNode }) {
  const W = 290, L = 38, R = 12, T = 16, B = 24
  const X = (x: number) => L + (x - xs[0]) / (xs[1] - xs[0]) * (W - L - R), Y = (y: number) => h - B - (y - ys[0]) / (ys[1] - ys[0]) * (h - T - B)
  return <svg viewBox={`0 0 ${W} ${h}`} className="mt-2 w-full select-none">
    <defs><clipPath id={`clip${h}${xs.join()}${ys.join()}`}><rect x={L} y={T - 6} width={W - L - R + 6} height={h - T - B + 6} /></clipPath></defs>
    {yt.map(y => <g key={y}><line x1={L} x2={W - R} y1={Y(y)} y2={Y(y)} stroke="rgb(255 255 255 / 0.1)" /><text x={L - 5} y={Y(y) + 4} textAnchor="end" fontSize="10.5" fill="rgb(255 255 255 / 0.55)">{y}</text></g>)}
    {xt.map(x => <g key={x}><line x1={X(x)} x2={X(x)} y1={h - B} y2={h - B + 3} stroke="rgb(255 255 255 / 0.4)" /><text x={X(x)} y={h - B + 14} textAnchor="middle" fontSize="10.5" fill="rgb(255 255 255 / 0.55)">{x}</text></g>)}
    <line x1={L} x2={W - R} y1={h - B} y2={h - B} stroke="rgb(255 255 255 / 0.45)" /><line x1={L} x2={L} y1={T - 4} y2={h - B} stroke="rgb(255 255 255 / 0.45)" />
    <text x={W - R} y={h - B - 5} textAnchor="end" fontSize="10.5" fill="rgb(255 255 255 / 0.6)">{xl}</text><text x={L + 5} y={T - 4} fontSize="10.5" fill="rgb(255 255 255 / 0.6)">{yl}</text>
    <g clipPath={`url(#clip${h}${xs.join()}${ys.join()})`}>
      {lines.map((s, i) => <polyline key={i} fill="none" stroke={s.color} strokeWidth={s.w ?? 2} strokeDasharray={s.dash ? '4 3' : undefined} strokeLinejoin="round" points={s.pts.map(p => `${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join(' ')} />)}
      {over?.({ X, Y })}
    </g>
    {dots.map((d, i) => <g key={i} onClick={d.onClick} className={d.onClick ? 'cursor-pointer' : undefined}>
      {d.onClick && <circle cx={X(d.x)} cy={Y(d.y)} r="11" fill="transparent" />}
      <circle cx={X(d.x)} cy={Y(d.y)} r={d.ring ? 6 : 4.2} fill={d.color} stroke={d.ring ? '#fff' : '#0f1418'} strokeWidth="1.5" />
      {d.label && <text x={X(d.x) + 7} y={Y(d.y) - 7} fontSize="10.5" fill="#fff">{d.label}</text>}
    </g>)}
  </svg>
}
