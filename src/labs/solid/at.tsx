// 立体几何 · 各课共用的舞台：选一处机位，把这一课自己的东西交上去。
// 工作室里的机位用摄影棚式的环境光，外面的工地用天空。同一处机位始终是同一个对象，换课、换机位时镜头才会飞过去。
import type { ReactNode } from 'react'
import { LabStage, type Label } from '@/lab-kit'
import { SPOT } from './spots'

/** 每一课对世界的要求：live 是正在用的那一处器材（世界就不再画它的静止版本） */
export interface WorldWant { live?: '1' | '2' | '3' | '4' | '5' | 'x' }
const INDOOR = new Set(['unfold', 'unfoldSide', 'sand', 'sandHemi', 'sandFrus', 'cut', 'cutWide', 'bench', 'benchBall', 'benchDraw'])

export default function At({ at, labels, want, children = null }: { at: keyof typeof SPOT; labels: Label[]; want?: WorldWant; children?: ReactNode }) {
  const s = SPOT[at], indoor = INDOOR.has(at)
  return indoor
    ? <LabStage<WorldWant> labels={labels} target={s.target} span={s.span} view={s.view} studio env={0.75} sun={1.6} sky={false} backdrop="#1a1d21" fog={[30, 120]} bloom={0.12} world={want}>{children}</LabStage>
    : <LabStage<WorldWant> labels={labels} target={s.target} span={s.span} view={s.view} env={0.95} sun={3.0} fog={[60, 240]} bloom={0.12} world={want}>{children}</LabStage>
}
