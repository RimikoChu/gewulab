// 三角函数 · 拓展课的三维场景。
// 大潮和小潮：潮位记录屏的时间轴换成 0–30 天，两个周期相近的分潮相加，振幅时大时小。
// 三个座舱：从上客平台一侧看大轮，三只舱各拉一条青色竖线到轴心的高度，一条绿色虚线标出三只舱的平均高度。
import type { Label } from '@/lab-kit'
import At from './at'
import { Bar, DashBar, OnHub, RefLines, Spot } from './marks'
import { axes, C, Curve, Panel, pt, Span, type Axes } from './plot'
import { DECK, TSCREEN } from './tide'
import { HUB } from './world'
import { beatDays, cabinAngle, groundHeight, m2, meanHeight, num, MOON, NEAP_RANGE, pos, SPRING_RANGE, springNeap, SUN_TIDE, toRad, WHEELS } from './physics'
import { tagStyle } from './ui'

export const AX: Axes = axes({
  w: TSCREEN.w, h: TSCREEN.h, x: [0, 30], y: [0, 8], font: 0.36,
  xt: Array.from({ length: 7 }, (_, k) => ({ v: k * 5, t: String(k * 5) })), yt: [0, 2, 4, 6, 8].map(v => ({ v, t: String(v) })),
  xName: 't / 天', yName: '水深 / m', xGrid: 1, yGrid: 1, title: '30 天潮位',
})
const ORIGIN: [number, number, number] = [TSCREEN.x - TSCREEN.w / 2, DECK + TSCREEN.lift, TSCREEN.z + 0.06]
const sw = (p: [number, number, number]): [number, number, number] => [ORIGIN[0] + p[0], ORIGIN[1] + p[1], ORIGIN[2] + 0.1]
const BEAT = beatDays(SUN_TIDE.T, MOON.T)
const R = WHEELS.big.r

export function SceneTide({ dp, range, beat }: { dp: number; range: boolean; beat: boolean }) {
  const f = (d: number) => springNeap(d * 24)
  const hiS = 4 + SPRING_RANGE / 2, loS = 4 - SPRING_RANGE / 2, hiN = 4 + NEAP_RANGE / 2, loN = 4 - NEAP_RANGE / 2
  const labels: Label[] = []
  if (range) labels.push(
    { id: 'sp', at: sw(pt(AX, 29.4, 7.1)), ax: 1, style: tagStyle(C.angle), className: 'scene-tag key -translate-y-1/2', children: <><small style={{ color: '#3b1d00' }}>大潮</small>潮差 {num(SPRING_RANGE, 1, false)} m</> },
    { id: 'np', at: sw(pt(AX, BEAT / 2, 6.3)), ax: 0.5, className: 'scene-tag -translate-y-1/2', children: <><small>小潮</small>潮差 {num(NEAP_RANGE, 1, false)} m</> },
  )
  if (beat) labels.push({ id: 'bt', at: sw(pt(AX, BEAT / 2, 7.75)), ax: 0.5, style: tagStyle(C.hi), className: 'scene-tag key -translate-y-full', children: `约 ${BEAT.toFixed(1)} 天` })
  return (
    <At at="stationScreen" labels={labels}>
      <group position={ORIGIN}>
        <Panel A={AX}>
          {dp < 30 && <Curve A={AX} f={f} a={dp} b={30} color="#9fb4c0" width={0.03} opacity={0.35} n={4000} />}
          <Curve A={AX} f={f} a={0} b={dp} color={C.cur} width={0.035} n={4000} />
          {range && <>
            <Span A={AX} p={[0.35, loS]} q={[0.35, hiS]} color={C.angle} width={0.06} />
            <Span A={AX} p={[BEAT / 2, loN]} q={[BEAT / 2, hiN]} color="#eef4f6" width={0.06} />
          </>}
          {beat && <Span A={AX} p={[0, 7.5]} q={[BEAT, 7.5]} color={C.hi} width={0.06} />}
          {beat && <Span A={AX} p={[BEAT, 7.5]} q={[2 * BEAT, 7.5]} color={C.hi} width={0.04} />}
        </Panel>
      </group>
    </At>
  )
}

export function SceneTrio({ cabins, angle }: { cabins: number[]; angle: number }) {
  const a = toRad(angle), mean = meanHeight(cabins, a)
  const world = (x: number, y: number): [number, number, number] => [HUB.big[0] + x, HUB.big[1] + y, 0]
  const glow: Record<number, string> = {}; cabins.forEach(n => { glow[n] = '#ffb020' })
  const labels: Label[] = cabins.map(n => { const p = pos(a + toRad(cabinAngle(n)), R); return { id: `c${n}`, at: world(p.x + 4, p.y), ax: 0, className: 'scene-tag -translate-y-1/2', children: <><small>{n} 号</small>{m2(groundHeight(a + toRad(cabinAngle(n)), 'big'))} m</> } })
  labels.push({ id: 'mean', at: world(R + 8, mean - HUB.big[1]), ax: 0, style: tagStyle(C.ok), className: 'scene-tag key -translate-y-1/2', children: <><small style={{ color: '#0b2a12' }}>平均</small>{m2(mean)} m</> })
  return (
    <At at="platform" labels={labels} want={{ big: { angle, glow } }}>
      <OnHub at={HUB.big}>
        <RefLines R={R + 2} w={0.5} opacity={0.6} />
        {cabins.map(n => { const p = pos(a + toRad(cabinAngle(n)), R); return <group key={n}><Bar a={[p.x, 0]} b={[p.x, p.y]} w={1.0} color={C.sin} /><Spot p={[p.x, p.y]} r={1.1} color="#ffffff" /></group> })}
        <DashBar a={[-R - 6, mean - HUB.big[1]]} b={[R + 6, mean - HUB.big[1]]} w={0.9} gap={4} color={C.ok} />
      </OnHub>
    </At>
  )
}
