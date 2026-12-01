// 立体几何 · 第 1 课的三维场景：展开台上的四只卡纸模型，选中的一只挪到台子中间剪开、摊平；量一量时描出橙色的边和弧，标上尺寸。
import type { Label } from '@/lab-kit'
import At from './at'
import { CENTER, UnfoldSet } from './station1'
import { degText, fx, MODELS, piText, unfoldOf, type ModelKey, type V3 } from './physics'
import { DESK, toW } from './spots'

export default function Scene1({ model, u, measured }: { model: ModelKey; u: number; measured: boolean }) {
  const [cx, cz] = CENTER[model], w = (p: V3) => toW(DESK.one, [cx + p[0], p[1], cz + p[2]])
  const info = unfoldOf(model), flat = u > 0.999, stand = u < 0.001
  const labels: Label[] = [
    { id: 'n2', at: toW(DESK.one, [-2, 0.5, 8.6]), name: true, className: 'scene-name -translate-x-1/2', children: '钢尺' },
  ]
  if (stand && (model === 'cone' || model === 'frus')) {
    labels.push({ id: 'sl', at: w([2.3, MODELS.cone.h * (model === 'frus' ? 0.25 : 0.55), -1.6]), ax: 0, className: 'scene-tag -translate-y-1/2', children: <><small>母线</small>{model === 'frus' ? '2.50 dm' : '5.00 dm'}</> })
    if (model === 'cone') labels.push({ id: 'h', at: w([-0.3, 2, 0]), ax: 1, className: 'scene-tag -translate-y-1/2', children: <><small>高</small>4.00 dm</> })
  }
  if (stand && model === 'pyr') labels.push({ id: 'h', at: w([-0.3, 2, 0]), ax: 1, className: 'scene-tag -translate-y-1/2', children: <><small>高</small>4.00 dm</> })
  if (measured && flat) {
    if (model === 'cyl') {
      labels.push({ id: 'L', at: w([5.5, 0.3, -3]), ax: 0.5, className: 'scene-tag -translate-y-1/2', children: <><small>长 2π × 3</small>{fx(info.dims[0][1])} dm</> })
      labels.push({ id: 'W', at: w([9.9, 0.3, -5]), ax: 0, className: 'scene-tag -translate-y-1/2', children: <><small>宽</small>{fx(info.dims[1][1])} dm</> })
      labels.push({ id: 'C', at: w([3.4, 0.3, 1.6]), ax: 0, className: 'scene-tag -translate-y-1/2', children: <><small>底面周长</small>{fx(info.dims[0][1])} dm</> })
      labels.push({ id: 'S', at: w([-4.5, 0.3, -5]), ax: 0.5, className: 'scene-tag key -translate-y-1/2', children: <><small>侧面积</small>{piText(info.area.sideK!)} dm²</> })
    } else if (model === 'cone' || model === 'frus') {
      labels.push({ id: 'R', at: w([0.4, 0.3, -2.6]), ax: 0, className: 'scene-tag -translate-y-1/2', children: <><small>半径 = 母线</small>5.00 dm</> })
      labels.push({ id: 'A', at: w([4.7, 0.3, -1.6]), ax: 0, className: 'scene-tag -translate-y-1/2', children: <><small>弧长</small>{fx(2 * Math.PI * 3)} dm</> })
      labels.push({ id: 'G', at: w([0, 0.3, 1.3]), ax: 0.5, className: 'scene-tag -translate-y-1/2', children: <><small>圆心角</small>{degText((info as { angle: number }).angle)}</> })
      labels.push({ id: 'C', at: w([3.2, 0.3, -8]), ax: 0, className: 'scene-tag -translate-y-1/2', children: <><small>底面周长</small>{fx(2 * Math.PI * 3)} dm</> })
      if (model === 'frus') labels.push({ id: 'r', at: w([-1.8, 0.3, -1.2]), ax: 1, className: 'scene-tag -translate-y-1/2', children: <><small>内半径</small>2.50 dm</> })
      labels.push({ id: 'S', at: w([-4.2, 0.3, -2.6]), ax: 1, className: 'scene-tag key -translate-y-1/2', children: <><small>侧面积</small>{piText(info.area.sideK!)} dm²</> })
    } else {
      labels.push({ id: 'hs', at: w([0.5, 0.3, 5.6]), ax: 0, className: 'scene-tag -translate-y-1/2', children: <><small>斜高</small>5.00 dm</> })
      labels.push({ id: 'a', at: w([0, 0.3, 2.4]), ax: 0.5, className: 'scene-tag -translate-y-1/2', children: <><small>底</small>6.00 dm</> })
      labels.push({ id: 'S', at: w([-6.5, 0.3, 4.5]), ax: 1, className: 'scene-tag key -translate-y-1/2', children: <><small>侧面积 4 × ½ × 6 × 5</small>{fx(info.area.side)} dm²</> })
    }
  }
  return (
    <At at={stand ? 'unfoldSide' : 'unfold'} labels={labels} want={{ live: '1' }}>
      <UnfoldSet active={model} u={u} mark={measured && flat} stand={stand} />
    </At>
  )
}
