// 统计和概率分布 · 各课共用的舞台：选一处机位，把这一课自己的东西交上去。
// 车间里自己打光：环境光用摄影棚式的柔光板，工作灯跟着这一课的器材走。同一处机位始终是同一个对象，换课时镜头飞过去。
import type { ReactNode } from 'react'
import { LabStage, type Label } from '@/lab-kit'
import { SPOT, type SpotKey } from './spots'

/** 每一课对世界的要求：live 是这一课正在用的那一处器材（世界就不画它的静止版本）；工作灯照向 aim */
export type Live = '1' | '2' | '3' | '4' | '5' | '6' | '7' | 'x'
export interface WorldWant { live?: Live; aim: [number, number, number] }

export default function At({ at, labels, live, children = null }: { at: SpotKey; labels: Label[]; live?: Live; children?: ReactNode }) {
  const s = SPOT[at]
  const want: WorldWant = { live, aim: [s.target.x, Math.min(1, s.target.y), s.target.z] }
  return <LabStage<WorldWant> labels={labels} target={s.target} span={s.span} view={s.view} studio env={0.6} sun={1.3} sky={false} backdrop="#202427" fog={[40, 160]} bloom={0.22} world={want}>{children}</LabStage>
}
