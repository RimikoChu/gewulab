// 立体几何 · 第 2 课的三维场景：沙台。三组容器各有一处机位；光幕打开时，半球里亮一个圆、圆柱筒里亮一个环，旁边标面积。
import type { Label } from '@/lab-kit'
import At from './at'
import { P2, RIM, SandSet, type SandState } from './station2'
import { coneVol, fx, sliceHemisphere, sliceRing, type GroupKey, type V3 } from './physics'
import { DESK, toW } from './spots'

export default function Scene2({ group, s }: { group: GroupKey; s: SandState }) {
  const w = (p: V3, q: V3 = [0, 0, 0]) => toW(DESK.two, [p[0] + q[0], p[1] + q[1], p[2] + q[2]])
  const labels: Label[] = []
  if (group === 'cone') {
    labels.push({ id: 'nt', at: w(P2.tube, [0.5, 4.6, 0]), ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '圆柱筒 r 3 dm，高 4 dm' })
    labels.push({ id: 'nc', at: w(P2.cup, [0, 5.6, 0]), ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '圆锥杯 r 3 dm，高 4 dm' })
    if (s.tube > 0.05) labels.push({ id: 'lv', at: w(P2.tube, [3.3, s.tube, 2]), ax: 0, className: 'scene-tag -translate-y-1/2', children: <><small>沙面</small>{fx(s.tube)} dm</> })
  }
  if (group === 'hemi') {
    labels.push({ id: 'nb', at: w(P2.bowl, [-3.2, 3.4, 0]), ax: 1, name: true, className: 'scene-name -translate-y-1/2', children: '半球碗 R 3 dm' })
    labels.push({ id: 'nr', at: w(P2.ring, [0, 4.2, -2]), ax: 0.5, name: true, className: 'scene-name -translate-y-1/2', children: '圆柱筒挖去圆锥' })
    if (s.cut !== null) {
      const y = RIM - s.cut
      labels.push({ id: 'sb', at: w(P2.bowl, [0, y + 0.1, 3.4]), ax: 0.5, className: 'scene-tag key', children: <><small>圆</small>{fx(sliceHemisphere(3, s.cut))} dm²</> })
      labels.push({ id: 'sr', at: w(P2.ring, [0, y + 0.1, 3.4]), ax: 0.5, className: 'scene-tag key', children: <><small>环</small>{fx(sliceRing(3, s.cut))} dm²</> })
      labels.push({ id: 'd', at: w(P2.pole, [-1.2, y, 0]), ax: 1, className: 'scene-tag -translate-y-full', children: <><small>口沿下</small>{fx(s.cut)} dm</> })
    }
  }
  if (group === 'frus') {
    labels.push({ id: 'nf', at: w(P2.frus, [3.2, 1.4, 0]), ax: 0, name: true, className: 'scene-name -translate-y-1/2', children: '圆台杯' })
    if (s.showSmall) labels.push({ id: 'sm', at: w(P2.frus, [0.4, 3.6, 0]), ax: 0, className: 'scene-tag -translate-y-1/2', children: <><small>补出的小圆锥</small>{fx(coneVol(1.5, 2))} dm³</> })
  }
  return (
    <At at={group === 'cone' ? 'sand' : group === 'hemi' ? 'sandHemi' : 'sandFrus'} labels={labels} want={{ live: '2' }}>
      <SandSet s={s} />
    </At>
  )
}
