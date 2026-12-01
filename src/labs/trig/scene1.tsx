// 三角函数 · 第 1 课的三维场景：正对大轮平视。始边是一条白色的水平线，终边是轴心到 1 号舱的那根亮起的辐条；
// 转过的角拖出一条橙色的弧（逆时针实线、顺时针虚线），多转一圈就往外再绕一层；记过的弧淡淡留在轮上。1 号舱所在的象限淡淡亮起。
import type { Label } from '@/lab-kit'
import At from './at'
import { Arc, Bar, OnHub, Sector, Spot } from './marks'
import { C } from './plot'
import { HUB } from './world'
import { degText, normalize, quadrant, QUAD_NAME, toRad, WHEELS } from './physics'
import { tagStyle } from './ui'

const R = WHEELS.big.r
/** 第 i 次记录的弧从多大的半径起 */
export const arcR = (i: number) => 12 + i * 4.6
const STEP = 4
const at = (r: number, a: number): [number, number, number] => [HUB.big[0] + r * Math.cos(a), HUB.big[1] + r * Math.sin(a), 0]

export default function Scene1({ angle, onDrag, onDragEnd, past, settled }: { angle: number; onDrag: (d: number) => void; onDragEnd: () => void; past: number[]; settled: boolean }) {
  const a = toRad(angle), i = past.length, r0 = arcR(i), turns = Math.abs(angle) / 360, rEnd = r0 + STEP * turns
  const q = quadrant(angle), pos = normalize(angle).pos
  const labels: Label[] = [
    { id: 'init', at: at(R * 0.5, -0.09), ax: 0.5, className: 'scene-tag -translate-y-1/2', children: <><small>始边</small>0°</> },
    { id: 'n1', at: at(R + 1, a), name: true, ax: 0, className: 'scene-name translate-x-3 -translate-y-1/2', children: '1 号舱' },
  ]
  if (Math.abs(angle) > 0.5) labels.push({ id: 'alpha', at: at(rEnd + 3, a + (angle > 0 ? -0.12 : 0.12)), ax: 0.5, style: tagStyle(C.angle), className: 'scene-tag key -translate-y-1/2', children: <><small style={{ color: '#3b1d00' }}>转过</small>{degText(angle)}</> })
  if (settled && q) { const mid = toRad(q * 90 - 45); labels.push({ id: 'q', at: at(33, mid), ax: 0.5, className: 'scene-tag -translate-y-1/2', children: QUAD_NAME[q] }) }
  if (settled && Math.abs(angle) > 0.5) labels.push({ id: 'pos', at: at(R + 7, a), ax: 0, className: 'scene-tag -translate-y-1/2', children: <><small>停在</small>{degText(pos)}</> })
  return (
    <At at="front" labels={labels} want={{ big: { angle, onDrag, onDragEnd } }}>
      <OnHub at={HUB.big}>
        {settled && q > 0 && <Sector r={R} a0={toRad((q - 1) * 90)} a1={toRad(q * 90)} color={C.angle} opacity={0.2} />}
        {/* 始边：固定的白线；终边：轴心到 1 号舱 */}
        <Bar a={[0, 0]} b={[R, 0]} w={0.7} color={C.ref} opacity={0.95} />
        <Bar a={[0, 0]} b={[R * Math.cos(a), R * Math.sin(a)]} w={1.1} color={C.angle} />
        {/* 记过的弧：淡淡留着 */}
        {past.map((p, k) => <Arc key={k} r={arcR(k)} a0={0} a1={toRad(p)} step={STEP} w={1.0} color={C.angle} opacity={0.45} dashed={p < 0} arrow />)}
        <Arc r={r0} a0={0} a1={a} step={STEP} w={1.6} color={C.angle} dashed={angle < 0} arrow />
        <Spot p={[0, 0]} r={1.2} color="#ffffff" />
      </OnHub>
    </At>
  )
}
