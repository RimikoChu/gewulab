// 三角函数 · 第 6 课的三维场景：从西南高处看，小轮、大轮、记录屏排成一行；描曲线的那只舱亮起。
// 屏上横轴是时间 t（分），纵轴是相对轴心的高度（m）。基准曲线留成灰色；和基准比时，画出振幅、周期、平移的标注。
// 屏上的纵轴和实物对齐（相对高度 0 就在轴心的高度）。换成离地高度：曲线不动，横轴从轴心落到地面，刻度换成离地高度——相对新的横轴，曲线整体抬高了 60 m。
import type { Label } from '@/lab-kit'
import At from './at'
import { Arc, DashBar, OnHub } from './marks'
import { axes, C, Curve, Dash, Dot, Panel, pt, Seg, Span, type Axes, type AxesIn } from './plot'
import { HUB, OnScreen, SCREEN, SCREEN_AT } from './world'
import { cabinAngle, CURVES, firstPeak, num, period, shift, toRad, wave, WHEELS, type CurveKey } from './physics'
import { tagStyle } from './ui'

/** 屏上的纵轴和实物对齐：相对轴心的高度 y = 0 正好在离地 60 m 处，1 m 就是 1 m */
const HUB_Y = WHEELS.big.hub
const BASE: AxesIn = { w: SCREEN.w, h: SCREEN.h, x: [0, 24], y: [-54, 58], font: 4.2, fix: { oy: HUB_Y - SCREEN.lift, sy: 1 }, xt: Array.from({ length: 13 }, (_, k) => ({ v: k * 2, t: String(k * 2) })), yt: [], xName: 't / 分', yName: '', title: '座舱高度随时间变化', yGrid: 5 }
export const A6: Axes = axes({ ...BASE, yt: [-50, -25, 0, 25, 50].map(v => ({ v, t: String(v).replace('-', '−') })), yName: 'y / m（相对轴心）' })
/** 换成离地高度：同一条曲线，刻度改成离地高度（y + 60），横轴落到最下面 */
export const A6h: Axes = axes({ ...BASE, yt: [10, 35, 60, 85, 110].map(v => ({ v: v - HUB_Y, t: String(v) })), yName: 'h / m（离地）', zeroY: -54 })
const sw = (p: [number, number, number]): [number, number, number] => [SCREEN_AT[0] + p[0], SCREEN_AT[1] + p[1], SCREEN_AT[2] + 0.3]

export interface Case { A: number; w: number; phi: number; b: number; wheel: 'big' | 'small'; cabin: number; speed: 1 | 2 }
export type Spot6 = 'row' | 'wheelScreen6' | 'screen6'

/** cur：正在看的情形；tp：描到第几分；baseDone：基准曲线描过；cmp：和基准比；lift：往上抬了多少（0–60） */
export default function Scene6({ cur, curKey, tp, baseDone, cmp, lift, spot, onCabin }: { cur: Case; curKey: CurveKey | null; tp: number; baseDone: boolean; cmp: boolean; lift: number; spot: Spot6; onCabin: (n: number) => void }) {
  const A = lift > 30 ? A6h : A6
  const f = wave(cur.A, cur.w, cur.phi, 0), base = wave(CURVES.base.A, CURVES.base.w, 0, 0)
  const ref = curKey === 'fast3' ? CURVES.fast : CURVES.base
  const refF = wave(ref.A, ref.w, ref.phi, 0)
  const angle = cur.speed * 15 * tp
  const labels: Label[] = []
  const peak = firstPeak(cur), refPeak = firstPeak(ref)
  if (cmp && curKey) {
    if (curKey === 'small') labels.push({ id: 'A', at: sw(pt(A, 6.3, 37.5)), ax: 0, style: tagStyle(C.angle), className: 'scene-tag key -translate-y-1/2', children: 'A：50 → 25' })
    if (curKey === 'fast') labels.push({ id: 'T', at: sw(pt(A, 6, -51)), ax: 0.5, style: tagStyle(C.angle), className: 'scene-tag key', children: 'T = 12 分' }, { id: 'T0', at: sw(pt(A, 12, 58)), ax: 0.5, className: 'scene-tag -translate-y-full', children: <><small>基准</small>T = 24 分</> })
    if (curKey === 'c3' || curKey === 'fast3' || curKey === 'c19') {
      const s = shift(cur.w, cur.phi)
      labels.push({ id: 'phi', at: sw(pt(A, (peak + refPeak) / 2, 56)), ax: 0.5, style: tagStyle(C.angle), className: 'scene-tag key -translate-y-full', children: s > 0 ? `向左 ${num(s, 2)} 分` : `向右 ${num(-s, 2)} 分` })
    }
  }
  if (lift > 59.9) {
    labels.push({ id: 'b', at: sw(pt(A, 23.6, 2)), ax: 1, className: 'scene-tag -translate-y-full', children: <><small>轴心高</small>b = 60 m</> })
    labels.push({ id: 'h4', at: sw(pt(A, 4.6, 35 - HUB_Y)), ax: 0, style: tagStyle(C.cur), className: 'scene-tag key -translate-y-1/2', children: <><small style={{ color: '#3b2a00' }}>t = 4 分</small>h = 35 m</> })
  }
  const hub = HUB[cur.wheel], R = WHEELS[cur.wheel].r
  const ctl = { angle, glow: { [cur.cabin]: '#ffb020' }, onCabin }
  return (
    <At at={spot} labels={labels} want={cur.wheel === 'big' ? { big: ctl, screen: true } : { small: { angle, glow: { [cur.cabin]: '#ffb020' } }, big: { angle: 0, onCabin }, screen: true }}>
      {cmp && (curKey === 'c3' || curKey === 'fast3') && <OnHub at={hub}><Arc r={R * 0.4} a0={toRad(angle)} a1={toRad(angle) + cur.phi} w={1.4} color={C.angle} arrow /></OnHub>}
      {cur.wheel === 'big' && tp > 0 && tp < 24 && <OnHub at={HUB.big}>{(() => { const a = toRad(angle + cabinAngle(cur.cabin)), px = R * Math.cos(a), py = R * Math.sin(a); return <DashBar a={[px + 2, py]} b={[SCREEN_AT[0] + pt(A, tp, py)[0] - HUB.big[0], py]} w={0.7} gap={4} color="#ffffff" opacity={0.6} /> })()}</OnHub>}
      <OnScreen>
        <Panel A={A}>
          {baseDone && lift < 0.5 && !(curKey === "base" && tp < 24) && <Curve A={A} f={base} a={0} b={24} color={C.base} width={1.2} opacity={0.8} />}
          {cmp && curKey === 'fast3' && <Curve A={A} f={refF} a={0} b={24} color="#c7cfd4" width={1.0} opacity={0.6} />}
          <Curve A={A} f={f} a={0} b={tp} color={C.cur} width={1.8} />
          {tp > 0 && tp < 24 && <Dot A={A} x={tp} y={f(tp)} color={C.cur} r={1.6} />}
          {lift > 0.5 && <Dash A={A} p={[0, 0]} q={[24, 0]} color="#eef4f6" width={0.7} gap={4} opacity={0.75} />}
          {lift > 0.5 && lift < 59.9 && <Seg A={A} p={[0, -54 * lift / 60]} q={[24, -54 * lift / 60]} color="#eef4f6" width={0.9} />}
          {lift > 59.9 && <Dot A={A} x={4} y={35 - HUB_Y} color={C.cur} r={1.8} />}
          {cmp && curKey === 'small' && <Span A={A} p={[6, 50]} q={[6, 25]} color={C.angle} width={0.9} />}
          {cmp && curKey === 'fast' && <><Span A={A} p={[0, -46]} q={[12, -46]} color={C.angle} width={0.9} /><Span A={A} p={[0, 54]} q={[24, 54]} color="#c7cfd4" width={0.6} /></>}
          {cmp && (curKey === 'c3' || curKey === 'fast3' || curKey === 'c19') && <Span A={A} p={[refPeak, 53]} q={[peak, 53]} color={C.angle} width={0.9} />}
          {cmp && curKey && curKey !== 'fast' && <Dot A={A} x={peak} y={cur.A} color={C.cur} r={1.5} />}
        </Panel>
      </OnScreen>
    </At>
  )
}
export { period }
