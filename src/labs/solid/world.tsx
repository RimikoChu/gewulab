// 立体几何实验室的大场景：西边一间建筑模型工作室，东门外一处正在装屋架的小工地。整个实验室只有这一个世界，换课时画布不重建，镜头飞过去。
// 各处的位置和机位在 spots.ts；工作室在 studio.tsx，工地在 site.tsx。
// 各课交上来 live：正在用哪一处的器材。世界就不画那一处的静止版本，由这一课自己画会动的版本。
import { Studio } from './studio'
import { Crane, CRANE_REST, KingPost, PurlinBar, Site } from './site'
import { UnfoldSet } from './station1'
import { SandSet } from './station2'
import { CutterSet } from './station3'
import { BenchSet } from './stationx'
import type { WorldWant } from './at'

export function World({ want }: { want?: WorldWant }) {
  const live = want?.live
  return (
    <group>
      <Studio />
      <Site />
      <Crane tip={live === '4' ? undefined : CRANE_REST} parked={live !== '4'} />
      {live !== '1' && <UnfoldSet />}
      {live !== '2' && <SandSet />}
      {live !== '3' && <CutterSet />}
      {live !== 'x' && <BenchSet />}
      {live !== '4' && <PurlinBar x={6} />}
      {live !== '5' && <KingPost />}
    </group>
  )
}
