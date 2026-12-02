// 统计和概率分布实验室的大场景：一座精密零件厂的质检车间。整个实验室只有这一个世界，各课在里面各占一处，换课时画布不重建，镜头飞过去。
// 厂房在 hall.tsx，各处的位置和机位在 spots.ts。各课交上来 live：正在用哪一处的器材，世界就不画那一处的静止版本，由这一课自己画会动的版本。
import { Hall } from './hall'
import { RackSet } from './rack'
import { GaugeSet } from './gauge'
import { LatheSet } from './lathe'
import { CheckSet } from './checker'
import { SorterSet } from './sorter'
import { PlateSet } from './plate'
import { BoardSet } from './board'
import { GaltonSet, TraceSet } from './extras'
import type { WorldWant } from './at'

export function World({ want }: { want?: WorldWant }) {
  const live = want?.live
  return (
    <group>
      <Hall aim={want?.aim ?? [-25, 1, -4]} />
      {live !== '1' && <RackSet />}
      {live !== '2' && <GaugeSet />}
      {live !== '3' && <LatheSet />}
      {live !== '4' && <CheckSet />}
      {live !== '5' && <SorterSet />}
      {live !== '6' && <PlateSet />}
      {live !== '7' && <BoardSet />}
      {live !== 'x' && <><TraceSet /><GaltonSet /></>}
    </group>
  )
}
