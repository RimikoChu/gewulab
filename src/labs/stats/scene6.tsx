// 统计和概率分布 · 第 6 课的三维场景：检验平台。五根标记桩是散点，钢直尺是一条直线，粉色方板是残差的平方。
import type { Label } from '@/lab-kit'
import At from './at'
import { PlateSet, at, YK, type PlateState } from './plate'
import { fmt, PAIRS, sgn } from './physics'

export default function Scene6({ s, eq, res, cx, wide }: { s: PlateState; eq: string; res: number[] | null; cx: number | null; wide: boolean }) {
  const labels: Label[] = []
  PAIRS.forEach(([x, y], i) => { if (s.posts >= i + 1) labels.push({ id: `p${i}`, at: at(x - 0.25, y, 0.1), ax: 1, className: 'scene-tag -translate-y-1/2 !px-1.5 !text-[14px]', children: `(${x}, ${y})` }) })
  if (res && s.line) res.forEach((e, i) => {
    if (Math.abs(e) < 1e-6) return
    const [x, y] = PAIRS[i]
    labels.push({ id: `e${i}`, at: at(x + 0.15 + Math.abs(e) * YK / 0.12, (y + s.line!.b * x + s.line!.a) / 2, 0.01), ax: 0, className: 'scene-tag -translate-y-1/2 !px-1.5 !text-[14px]', style: { color: '#c2185b' }, children: <>({sgn(e, Math.abs(e % 1) > 0.001 ? 1 : 0)})² = {fmt(e * e, 2)}</> })
  })
  if (eq && s.line) labels.push({ id: 'eq', at: at(12.5, s.line.b * 12.5 + s.line.a, 0.05), ax: 0, className: 'scene-tag key -translate-y-1/2 font-formula italic', children: eq })
  if (s.center) labels.push({ id: 'c', at: at(6.4, 8.2, 0.02), ax: 0, className: 'scene-tag translate-y-1 !text-[14px]', style: { color: '#d35f00' }, children: '(x̄, ȳ) = (6, 9)' })
  if (s.pred > 0.5) labels.push({ id: 'cut', at: at(0.3, 20.8, 0.01), className: 'scene-tag -translate-y-1/2 !text-[14px]', style: { color: '#d0302a' }, children: '换刀线 +20 μm' })
  if (cx !== null) labels.push({ id: 'cx', at: at(cx, -0.9, 0.01), ax: 0.5, className: 'scene-tag key -translate-y-1/2', children: <><small>x ≈</small>{fmt(cx, 1)}</> })
  if (s.pred > 0.5) labels.push({ id: 'nd', at: at(12, 4, 0.01), ax: 0.5, className: 'scene-name !text-[13px]', children: '没有数据' })
  return <At at={wide ? 'plateWide' : 'plate'} labels={labels} live="6"><PlateSet s={s} /></At>
}
