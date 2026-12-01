// 三角函数 · 各课共用的舞台：选一处机位，把这一课自己的东西和对世界的要求（轮子转角、潮位）交上去。
// 同一处机位始终是同一个对象，换课、换机位时镜头才会飞过去。
import type { ReactNode } from 'react'
import { LabStage, type Label } from '@/lab-kit'
import { SPOT, type WorldWant } from './world'

const FOG: [number, number] = [1800, 9000]
export default function At({ at, labels, want, children = null, bloom = 0.18 }: { at: keyof typeof SPOT; labels: Label[]; want?: WorldWant; children?: ReactNode; bloom?: number }) {
  const s = SPOT[at]
  return <LabStage<WorldWant> labels={labels} target={s.target} span={s.span} view={s.view} fog={FOG} bloom={bloom} env={0.8} world={want}>{children}</LabStage>
}
