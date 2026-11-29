// 面板里的小图：坐标轴、几条线、几个点。高中的课要读曲线，图里的数都从计算核心来。
import type { ReactNode } from 'react'

export interface Series { pts: [number, number][]; color: string; dash?: boolean }
export interface Dot { x: number; y: number; color: string; label?: string }
/** xs、ys：两个坐标轴的范围；xt、yt：刻度；xl、yl：轴的名字 */
export function Chart({ xs, ys, xt, yt, xl, yl, lines = [], dots = [], h = 132, children }: { xs: [number, number]; ys: [number, number]; xt: number[]; yt: number[]; xl: string; yl: string; lines?: Series[]; dots?: Dot[]; h?: number; children?: ReactNode }) {
  const W = 290, L = 40, R = 10, T = 16, B = 24
  const X = (x: number) => L + (x - xs[0]) / (xs[1] - xs[0]) * (W - L - R), Y = (y: number) => h - B - (y - ys[0]) / (ys[1] - ys[0]) * (h - T - B)
  return <svg viewBox={`0 0 ${W} ${h}`} className="mt-2 w-full">
    {yt.map(y => <g key={y}><line x1={L} x2={W - R} y1={Y(y)} y2={Y(y)} stroke="rgb(255 255 255 / 0.1)" /><text x={L - 5} y={Y(y) + 4} textAnchor="end" fontSize="10.5" fill="rgb(255 255 255 / 0.55)">{y}</text></g>)}
    {xt.map(x => <g key={x}><line x1={X(x)} x2={X(x)} y1={h - B} y2={h - B + 3} stroke="rgb(255 255 255 / 0.4)" /><text x={X(x)} y={h - B + 14} textAnchor="middle" fontSize="10.5" fill="rgb(255 255 255 / 0.55)">{x}</text></g>)}
    <line x1={L} x2={W - R} y1={h - B} y2={h - B} stroke="rgb(255 255 255 / 0.4)" /><line x1={L} x2={L} y1={T - 4} y2={h - B} stroke="rgb(255 255 255 / 0.4)" />
    <text x={W - R} y={h - B - 5} textAnchor="end" fontSize="10.5" fill="rgb(255 255 255 / 0.6)">{xl}</text><text x={L - 30} y={10} fontSize="10.5" fill="rgb(255 255 255 / 0.6)">{yl}</text>
    {lines.map((s, i) => <polyline key={i} fill="none" stroke={s.color} strokeWidth="2" strokeDasharray={s.dash ? '4 3' : undefined} strokeLinejoin="round" points={s.pts.map(p => `${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join(' ')} />)}
    {dots.map((d, i) => <g key={i}><circle cx={X(d.x)} cy={Y(d.y)} r="4.5" fill={d.color} stroke="#0f1418" strokeWidth="1.5" />{d.label && <text x={X(d.x) + 7} y={Y(d.y) - 6} fontSize="10.5" fill="#fff">{d.label}</text>}</g>)}
    {children}
  </svg>
}
