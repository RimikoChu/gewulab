// 统计和概率分布 · 第 1 课的三维场景：料架和取样台。被抽到的零件亮成琥珀色，取样盘里排着这 100 件，数轴上落珠子。
import type { Label } from '@/lab-kit'
import At from './at'
import { AXIS, RackSet, axisX, boxAt, type RackState } from './rack'
import { fmt } from './physics'

export interface Scene1Props { s: RackState; quota: [number, number, number] | null; means: [number, number, number] | null; last: number | null; selInfo: string | null }

export default function Scene1({ s, quota, means, last, selInfo }: Scene1Props) {
  const lb = (b: number, dy = 0): [number, number, number] => { const o = boxAt(b); return [o.x, o.y + 0.34 + 0.1 + dy, o.z + 0.25] }
  const groups: { id: string; at: [number, number, number]; name: string; n: number }[] = [
    { id: 'gA', at: lb(4), name: '机床 A', n: 1000 },
    { id: 'gB', at: lb(12.5), name: '机床 B', n: 600 },
    { id: 'gC', at: lb(18.5), name: '机床 C', n: 400 },
  ]
  const labels: Label[] = groups.map((g, i) => ({
    id: g.id, at: g.at, ax: 0.5, className: 'scene-tag -translate-y-1/2 !text-[15px]',
    children: <>{g.name} · {g.n} 件{quota && <span className="delta">抽 {quota[i]}</span>}{means && <span className="delta eq">平均 {fmt(means[i], 4)}</span>}</>,
  }))
  labels.push({ id: 'nTray', at: [AXIS.x0 - 0.02, AXIS.y + 0.22, AXIS.z], name: true, className: 'scene-name', children: '取样台' })
  if (last !== null) labels.push({ id: 'bead', at: [axisX(last), AXIS.y + 0.035, AXIS.z + 0.02], ax: 0.5, className: 'scene-tag key -translate-y-full', children: <><small>样本平均</small>{fmt(last, 4)}</> })
  if (s.popLine !== null) labels.push({ id: 'pop', at: [axisX(s.popLine), AXIS.y - 0.19, AXIS.z], ax: 0.5, className: 'scene-tag', children: <><small>总体</small>{fmt(s.popLine, 4)}</> })
  if (s.sel && selInfo) { const o = boxAt(s.sel); labels.push({ id: 'sel', at: [o.x, o.y + 0.17, o.z + 0.3], ax: 0.5, className: 'scene-tag key -translate-y-1/2', children: selInfo }) }
  return <At at="rack" labels={labels} live="1"><RackSet s={s} /></At>
}
