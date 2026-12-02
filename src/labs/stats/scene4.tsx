// 统计和概率分布 · 第 4 课的三维场景：包装抽检台和 11 只料盒仓。料盒按次品数落仓，青色标杆是理论盒数。
import type { Label } from '@/lab-kit'
import At from './at'
import { CheckSet, COL, DESK, LAMP, colX, rodH, BOX, type CheckState } from './checker'
import { fmt, type CaseKey } from './physics'

export default function Scene4({ s, kase, count, near, desk }: { s: CheckState; kase: CaseKey; count: number; near: boolean; desk: boolean }) {
  const labels: Label[] = []
  if (kase === 'b10' && count > 0) s.stacks.forEach((n, k) => { if (n > 0) labels.push({ id: `n${k}`, at: [colX(k), COL.base + Math.ceil(n / 2) * BOX.h + 0.03, COL.z + 0.07], ax: 0.5, className: 'scene-tag -translate-y-full !px-1.5 !text-[15px]', children: String(n) }) })
  if (s.rods) s.rods.forEach((n, k) => { if (n >= 0.5 && (kase !== 'b10' || k < 5)) labels.push({ id: `r${k}`, at: [colX(k) + COL.w / 2 - 0.02, COL.base + rodH(n) + 0.02, COL.z + 0.04], ax: 0.5, className: 'scene-tag -translate-y-full !px-1.5 !text-[14px]', style: { color: '#0e8fa0' }, children: fmt(n, 1) }) })
  if (s.rods) labels.push({ id: 'np', at: [colX(1), COL.base - 0.16, COL.z + 0.1], ax: 0.5, className: 'scene-tag translate-y-0 !text-[14px]', style: { color: '#d35f00' }, children: kase === 'b20' ? 'np = 2' : kase === 'b10' ? 'np = 1' : '' })
  if (s.desk && s.desk.checked > 0 && kase === 'b10') labels.push({ id: 'lamp', at: [LAMP(9)[0] + 0.05, LAMP(9)[1], LAMP(9)[2]], className: 'scene-tag key -translate-y-1/2', children: <><small>次品</small>{s.desk.bad.slice(0, s.desk.checked).filter(Boolean).length} 件</> })
  labels.push({ id: 'nG', at: [DESK.x + 0.26, DESK.h + 0.12, DESK.z - 0.05], ax: 0.5, name: true, className: 'scene-name', children: '通止规' })
  return <At at={desk ? 'checkDesk' : near ? 'checkNear' : 'check'} labels={labels.filter(l => l.children !== '')} live="4"><CheckSet s={s} /></At>
}
