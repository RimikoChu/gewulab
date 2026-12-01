// 三角函数 · 第 3 课的三维场景：稍偏东平视，轴心在画面中央。轴心亮起一横一竖两条基准线；
// 1 号舱到位、量过以后，舱到水平基准线拉出青色竖线（y），到竖直基准线拉出粉色横线（x），和半径围成一个直角三角形。
// 四个象限角上各有一对小字“sin ＋ cos ＋”，座舱所在象限的那一对亮起。
import type { Label } from '@/lab-kit'
import At from './at'
import { Arc, Legs, OnHub, RefLines } from './marks'
import { C } from './plot'
import { HUB } from './world'
import { degText, m2, normalize, pos, quadrant, toRad, WHEELS, type WheelKey } from './physics'
import { tagStyle } from './ui'

const SIGNS = ['', 'sin ＋　cos ＋', 'sin ＋　cos －', 'sin －　cos －', 'sin －　cos ＋']

export default function Scene3({ wheel, angle, measured, onDrag, onDragEnd }: { wheel: WheelKey; angle: number; measured: boolean; onDrag: (d: number) => void; onDragEnd: () => void }) {
  const R = WHEELS[wheel].r, hub = HUB[wheel], k = R / 50, a = toRad(normalize(angle).pos), p = pos(a, R), q = quadrant(angle)
  const world = (x: number, y: number): [number, number, number] => [hub[0] + x, hub[1] + y, 0]
  const labels: Label[] = [1, 2, 3, 4].map(i => {
    const m = toRad(i * 90 - 45)
    return { id: `q${i}`, at: world(R * 1.02 * Math.sign(Math.cos(m)), R * 1.04 * Math.sign(Math.sin(m))), ax: 0.5, className: `scene-tag ${measured && q === i ? 'key' : ''} -translate-y-1/2 transition-opacity`, style: { opacity: measured && q === i ? 1 : 0.55 }, children: SIGNS[i] }
  })
  if (normalize(angle).pos > 0.5) labels.push({ id: 'a', at: world(12 * k * Math.cos(a / 2) + 2 * k, 12 * k * Math.sin(a / 2)), ax: 0, style: tagStyle(C.angle), className: 'scene-tag key -translate-y-1/2', children: <><small style={{ color: '#3b1d00' }}>α</small>{degText(normalize(angle).pos)}</> })
  if (measured) {
    labels.push({ id: 'y', at: world(p.x + (p.x >= 0 ? 3 : -3) * k, p.y / 2), ax: p.x >= 0 ? 0 : 1, style: tagStyle(C.sin), className: 'scene-tag key -translate-y-1/2', children: <><small style={{ color: '#06303a' }}>y</small>{m2(p.y)} m</> })
    if (Math.abs(p.x) > 0.01) labels.push({ id: 'x', at: world(p.x / 2, p.y + (p.y >= 0 ? 5 : -5) * k), ax: 0.5, style: tagStyle(C.cos), className: 'scene-tag key -translate-y-1/2', children: <><small style={{ color: '#4a0f2b' }}>x</small>{m2(p.x)} m</> })
    else labels.push({ id: 'x', at: world(3 * k, p.y + 5 * k), ax: 0, style: tagStyle(C.cos), className: 'scene-tag key -translate-y-1/2', children: <><small style={{ color: '#4a0f2b' }}>x</small>0：缩成一个点</> })
  }
  const W = wheel === 'big' ? { big: { angle, onDrag, onDragEnd } } : { small: { angle, onDrag, onDragEnd } }
  return (
    <At at={wheel === 'big' ? 'axisBig' : 'axisSmall'} labels={labels} want={W}>
      <OnHub at={hub}>
        <RefLines R={R + 2 * k} w={0.55 * k} />
        <Arc r={10 * k} a0={0} a1={a} w={0.9 * k} color={C.angle} arrow />
        <Legs p={[p.x, p.y]} w={1.0 * k} sin={measured} cos={measured} />
      </OnHub>
    </At>
  )
}
