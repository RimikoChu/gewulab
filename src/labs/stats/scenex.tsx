// 统计和概率分布 · 拓展课的三维场景：车间入口的追溯台和高尔顿板。
import type { Label } from '@/lab-kit'
import At from './at'
import { GALTON, GaltonSet, GB_BALL_Y, TraceSet, TRAYS, galtonBinX, type GaltonState, type TraceState } from './extras'
import { POS } from './spots'

export default function SceneX({ topic, trace, galtonS, counts }: { topic: 'trace' | 'galton'; trace: TraceState; galtonS: GaltonState; counts: number[] | null }) {
  const labels: Label[] = []
  if (topic === 'trace') {
    TRAYS.forEach((T, t) => labels.push({ id: `t${t}`, at: [T.x, 0.95, POS.trace.z - 0.32], ax: 0.5, className: 'scene-tag -translate-y-full !text-[14px]', children: <><small>机床 {'ABC'[t]}</small>{T.n} 件{trace.pick > 0.99 && <span className="delta">次品 {T.bad}</span>}</> }))
    if (trace.pick > 0.99) labels.push({ id: 'row', at: [POS.trace.x + 0.62, 0.9, POS.trace.z + 0.42], ax: 0, className: 'scene-tag key -translate-y-1/2', children: <><small>次品</small>21 件</> })
  } else if (counts) counts.forEach((n, k) => labels.push({ id: `g${k}`, at: [galtonBinX(k), GB_BALL_Y(n) + 0.02, GALTON.z + 0.03], ax: 0.5, className: 'scene-tag -translate-y-full !px-1 !text-[13px]', children: String(n) }))
  return <At at={topic === 'trace' ? 'trace' : 'galton'} labels={labels} live="x">
    <TraceSet s={trace} />
    <GaltonSet s={galtonS} />
  </At>
}
