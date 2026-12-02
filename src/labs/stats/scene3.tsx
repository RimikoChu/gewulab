// 统计和概率分布 · 第 3 课的三维场景：两台车床的首件检验台。零件按读数立在刻度尺上，方板的面积是偏差的平方。
import type { Label } from '@/lab-kit'
import At from './at'
import { LatheSet, PLATE, UM, laneZ, umX, type InspectState, type McKey } from './lathe'
import { fmt, sgn } from './physics'
import { INSPECT } from './spots'

export default function Scene3({ m, s, wide }: { m: McKey; s: InspectState; wide: boolean }) {
  const top = PLATE.top, labels: Label[] = []
  if (s.under === null) s.devs.forEach((u, k) => {
    if (u === null || s.mean === null || s.sq < 0.99) return
    const d = u - s.mean
    if (Math.abs(d) < 0.05 || (s.blank && k < 5)) return   // 混进毛坯以后只标毛坯那一块，免得挤成一团
    const side = Math.abs(d) * UM
    labels.push({ id: `d${k}`, at: [umX(m, (u + s.mean) / 2), top + side + 0.006, laneZ(m, k)], ax: 0.5, className: 'scene-tag -translate-y-full !px-1.5 !text-[14px]', style: { color: '#c2185b' }, children: <>({sgn(d, Math.abs(d % 1) > 0.01 ? 1 : 0)})² = {fmt(d * d, d % 1 ? 1 : 0)}</> })
  })
  if (s.mean !== null) labels.push({ id: 'mean', at: [umX(m, s.mean), top + 0.1, laneZ(m, 0) - 0.06], ax: 0.5, className: 'scene-tag -translate-y-full !text-[15px]', style: { color: '#d35f00' }, children: <><small>平均数</small>{fmt(10 + s.mean / 1000, 3)}</> })
  if (s.median !== null && s.mean !== null && Math.abs(s.median - s.mean) > 3) labels.push({ id: 'med', at: [umX(m, s.median), top + 0.07, laneZ(m, Math.max(5, s.devs.length)) + 0.0], ax: 0.5, className: 'scene-tag translate-y-1 !text-[15px]', style: { color: '#7a35c8' }, children: <><small>中位数</small>{fmt(10 + s.median / 1000, 3)}</> })
  if (s.sd !== null && s.mean !== null && s.sq > 0.99) labels.push({ id: 'sd', at: [umX(m, s.mean) + s.sd * UM + 0.012, top + s.sd * UM / 2, laneZ(m, -1)], className: 'scene-tag key -translate-y-1/2 !text-[15px]', children: <><small>边长 = 标准差</small>{fmt(s.sd, 2)} μm</> })
  const I = INSPECT[m]
  labels.push({ id: 'nD', at: [I.x - 0.5, top + 0.36, I.z - 0.22], ax: 0.5, name: true, className: 'scene-name', children: '千分表' })
  labels.push({ id: 'nL', at: [I.x + 0.1, top + 0.9, I.z - 1.6], ax: 0.5, name: true, className: 'scene-name', children: m === 'A' ? '机床 A（新）' : '机床 C（旧）' })
  return <At at={wide ? 'inspWide' : m === 'A' ? 'inspA' : 'inspC'} labels={labels} live="3"><LatheSet live sA={m === 'A' ? s : undefined} sC={m === 'C' ? s : undefined} /></At>
}
