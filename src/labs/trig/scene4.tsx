// 三角函数 · 第 4 课的三维场景：轮子停着不动，正对轮面稍远。基准舱亮橙色，对称轴是紫色虚线（对称中心是轴心上一颗紫色的点），
// 对称的那只舱亮紫色，两只舱之间一条白色细虚线。比读数时，两只舱各拉出青色竖线和粉色横线。
import type { Label } from '@/lab-kit'
import At from './at'
import { Bar, DashBar, Legs, OnHub, RefLines, Spot } from './marks'
import { C } from './plot'
import { HUB } from './world'
import { cabinAngle, mirror, pos, toRad, WHEELS, type MirrorKey } from './physics'

const R = WHEELS.big.r
const AXIS: Record<MirrorKey, [[number, number], [number, number]] | null> = {
  vert: [[0, -R - 6], [0, R + 6]], horiz: [[-R - 6, 0], [R + 6, 0]], center: null,
  diag: [[-(R + 6) * Math.SQRT1_2, -(R + 6) * Math.SQRT1_2], [(R + 6) * Math.SQRT1_2, (R + 6) * Math.SQRT1_2]],
}

export default function Scene4({ base, kind, lit, compared, onCabin }: { base: number; kind: MirrorKey; lit: boolean; compared: boolean; onCabin: (n: number) => void }) {
  const a = toRad(cabinAngle(base)), m = mirror(kind, a), p = pos(a, R), q = pos(m.rad, R)
  const world = (x: number, y: number): [number, number, number] => [HUB.big[0] + x, HUB.big[1] + y, 0]
  const glow: Record<number, string> = { [base]: '#ff8a1f' }
  if (lit) glow[m.cabin] = '#9b6bff'
  const labels: Label[] = [
    { id: 'b', at: world(p.x * 1.2 + 2, p.y * 1.2), ax: 0, className: 'scene-tag -translate-y-1/2', style: { background: '#ff9a3c', color: '#2b1300', boxShadow: 'none' }, children: <><small style={{ color: '#4a2400' }}>基准舱</small>{base} 号</> },
  ]
  if (lit) labels.push({ id: 'm', at: world(q.x * 1.2 + (q.x < 0 ? -2 : 2), q.y * 1.2), ax: q.x < 0 ? 1 : 0, className: 'scene-tag -translate-y-1/2', style: { background: '#b48cff', color: '#1d0b3a', boxShadow: 'none' }, children: <><small style={{ color: '#2e1660' }}>对称舱</small>{m.cabin} 号</> })
  return (
    <At at="mirror" labels={labels} want={{ big: { angle: 0, glow, onCabin } }}>
      <OnHub at={HUB.big}>
        <RefLines R={R + 2} w={0.5} opacity={compared ? 0.9 : 0.4} />
        {AXIS[kind] ? <DashBar a={AXIS[kind]![0]} b={AXIS[kind]![1]} w={0.9} gap={4} color={C.sym} /> : <Spot p={[0, 0]} r={2.2} color={C.sym} />}
        <Bar a={[0, 0]} b={[p.x, p.y]} w={0.8} color="#ff9a3c" />
        {lit && <>
          <Bar a={[0, 0]} b={[q.x, q.y]} w={0.8} color={C.sym} />
          <DashBar a={[p.x, p.y]} b={[q.x, q.y]} w={0.4} gap={2.4} color="#ffffff" />
        </>}
        {compared && <>
          <Legs p={[p.x, p.y]} radius={false} />
          <Legs p={[q.x, q.y]} radius={false} />
        </>}
      </OnHub>
    </At>
  )
}
