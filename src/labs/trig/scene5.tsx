// 三角函数 · 第 5 课的三维场景：大轮在左，记录屏紧挨在右边，屏上 y = 0 那条线和轴心一样高、y = 1 和轮顶一样高。
// 1 号舱拉出一条淡色水平虚线连到屏上当前点，屏上描出琥珀色的曲线：横轴是转过的角 x（下面一行小字是分钟），纵轴是 sin x（右边一列小字是离地高度）。
import type { Label } from '@/lab-kit'
import At from './at'
import { Bar, DashBar, OnHub, RefLines, Spot } from './marks'
import { axes, Band, C, Curve, Dash, Dot, Panel, pt, Seg, Span, type Axes } from './plot'
import { HUB, OnScreen, SCREEN, SCREEN_AT } from './world'
import { aboveSpan, fivePoints, groundHeight, m2, piText, PI, pos, WHEELS, type Fn } from './physics'
import { tagStyle } from './ui'

const R = WHEELS.big.r
/** 屏上的纵轴和实物对齐：sin x = 0 正好在轴心的高度（离地 60 m），sin x = 1 高出 50 m，和座舱一样高 */
export const A5: Axes = axes({
  w: SCREEN.w, h: SCREEN.h, x: [0, 4 * PI], y: [-1.06, 1.06], font: 4.2, fix: { oy: WHEELS.big.hub - SCREEN.lift, sy: R },
  xt: Array.from({ length: 9 }, (_, k) => ({ v: k * PI / 2, t: piText(k * PI / 2), t2: `${k * 6} 分` })),
  yt: [-1, -0.5, 0, 0.5, 1].map(v => ({ v, t: v === 0.5 ? '½' : v === -0.5 ? '−½' : String(v).replace('-', '−') })),
  yr: [{ v: -1, t: '10 m' }, { v: -0.5, t: '35 m' }, { v: 0, t: '60 m' }, { v: 0.5, t: '85 m' }, { v: 1, t: '110 m' }],
  xName: 'x', yName: 'y', title: '1 号舱的高度：y = sin x',
})
/** 屏面坐标 → 世界坐标 */
const sw = (p: [number, number, number]): [number, number, number] => [SCREEN_AT[0] + p[0], SCREEN_AT[1] + p[1], SCREEN_AT[2] + 0.3]

export type Spot5 = 'wheelScreen' | 'screen'
export default function Scene5({ fn, xs, xc, five, line, bands, spot }: { fn: Fn; xs: number; xc: number; five: boolean; line: boolean; bands: boolean; spot: Spot5 }) {
  const x = fn === 'sin' ? xs : xc, deg = x * 180 / PI, p = pos(x, R), y = fn === 'sin' ? Math.sin(x) : Math.cos(x), cur = pt(A5, x, y)
  const span = aboveSpan(0.5, 1, 1, 0, 0, 0, 2 * PI)[0]
  const labels: Label[] = []
  if (five) fivePoints('sin').forEach(([px, py], i) => labels.push({ id: `f${i}`, at: sw(pt(A5, px, py + (py >= 0 ? 0.24 : -0.24))), ax: 0.5, className: 'scene-tag -translate-y-1/2', children: `(${piText(px)}, ${py})` }))
  if (xc > 0 && !line && xc >= 2 * PI - 1e-6) labels.push({ id: 'shift', at: sw(pt(A5, PI / 4, 1.16)), ax: 0.5, style: tagStyle(C.angle), className: 'scene-tag key -translate-y-full', children: <>向左平移 π/2</> })
  if (line) {
    labels.push({ id: 'l85', at: sw(pt(A5, 3.4 * PI, 0.5)), ax: 0, className: 'scene-tag -translate-y-full', children: <><small>y = ½</small>85 m</> })
    labels.push({ id: 'a', at: sw(pt(A5, span[0], -0.18)), ax: 0.5, style: tagStyle(C.hi), className: 'scene-tag key', children: 'π/6' })
    labels.push({ id: 'b', at: sw(pt(A5, span[1], -0.18)), ax: 0.5, style: tagStyle(C.hi), className: 'scene-tag key', children: '5π/6' })
    labels.push({ id: 'm', at: sw(pt(A5, PI / 2, -0.62)), ax: 0.5, className: 'scene-tag', children: <><small>高于 85 m</small>8 分</> })
  }
  if (spot === 'wheelScreen') labels.push({ id: 'h', at: [HUB.big[0] + p.x + 4, HUB.big[1] + p.y, 0], ax: 0, className: 'scene-tag -translate-y-1/2', children: fn === 'sin' ? <><small>离地</small>{m2(groundHeight(x, 'big'))} m</> : <><small>x</small>{m2(p.x)} m</> })
  const sinTo = fn === 'sin' ? xs : Math.max(xs, 0)
  return (
    <At at={spot} labels={labels} want={{ big: { angle: deg, glow: { 1: '#ff5a3c' } }, screen: true }}>
      <OnHub at={HUB.big}>
        <RefLines R={R + 2} w={0.5} opacity={0.7} />
        <Bar a={[0, 0]} b={[p.x, p.y]} w={0.9} color={C.angle} />
        {fn === 'sin' ? <Bar a={[p.x, 0]} b={[p.x, p.y]} w={1.1} color={C.sin} /> : <Bar a={[0, p.y]} b={[p.x, p.y]} w={1.1} color={C.cos} />}
        <Spot p={[p.x, p.y]} r={1.2} color="#ffffff" />
        {/* 座舱的高度连到屏上当前点：一条淡色水平虚线 */}
        {fn === 'sin' && <DashBar a={[p.x + 2, p.y]} b={[SCREEN_AT[0] + cur[0] - HUB.big[0], p.y]} w={0.7} gap={4} color="#ffffff" opacity={0.6} />}
      </OnHub>
      <OnScreen>
        <Panel A={A5}>
          {bands && [0, 2].map(k => <Band key={k} A={A5} x0={k * PI} x1={(k + 2) * PI} color={k ? '#7fb8d6' : '#ffffff'} opacity={k ? 0.07 : 0.03} />)}
          <Curve A={A5} f={Math.sin} a={0} b={sinTo} color={fn === 'cos' ? C.base : C.cur} width={1.6} opacity={fn === 'cos' ? 0.75 : 1} />
          {xc > 0 && <Curve A={A5} f={Math.cos} a={0} b={xc} color={fn === 'cos' ? C.cur : C.base} width={1.6} opacity={fn === 'cos' ? 1 : 0.6} />}
          {xc >= 2 * PI - 1e-6 && !line && <Span A={A5} p={[PI / 2, 1.1]} q={[0.12, 1.1]} color={C.angle} width={1.0} />}
          {five && fivePoints('sin').map(([px, py], i) => <Dot key={i} A={A5} x={px} y={py} r={1.8} />)}
          {line && <>
            <Dash A={A5} p={[0, 0.5]} q={[4 * PI, 0.5]} color={C.hi} width={0.8} gap={4} />
            <Band A={A5} x0={span[0]} x1={span[1]} color={C.hi} opacity={0.14} />
            <Curve A={A5} f={Math.sin} a={span[0]} b={span[1]} color={C.hi} width={3} />
            <Seg A={A5} p={[span[0], 0]} q={[span[1], 0]} color={C.hi} width={1.8} />
          </>}
          {/* 当前点：从横轴竖到曲线上 */}
          <Seg A={A5} p={[x, 0]} q={[x, y]} color={fn === 'sin' ? C.sin : C.cos} width={1.3} />
          <Dot A={A5} x={x} y={y} color="#ffffff" r={1.6} />
        </Panel>
      </OnScreen>
    </At>
  )
}
