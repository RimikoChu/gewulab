// 立体几何 · 拓展课的三维场景：东北角的木工作台。三件事各有一处机位：纸盒、泡沫球、图板。
import type { Label } from '@/lab-kit'
import At from './at'
import { BALL_AT, BenchSet, BOX_AT, onBoard, type XState } from './stationx'
import { BALL, BOX, boxPaths, fx, obliqueArea, PLATE, sphereCut, type V3 } from './physics'
import { DESK, toW } from './spots'

const BP = boxPaths(BOX.a, BOX.b, BOX.c)
export default function SceneX({ st, lens }: { st: XState; lens: number[] }) {
  const w = (p: V3) => toW(DESK.x, p)
  const labels: Label[] = [
    { id: 'nb', at: w([BOX_AT[0] + 2, 3.2, BOX_AT[2] - 1.5]), ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '纸盒 4 × 3 × 2 dm' },
    { id: 'nd', at: w(onBoard(0, 6.6)), ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '图板' },
  ]
  if (st.topic === 'ball') labels.push({ id: 'ns', at: w([BALL_AT[0], BALL_AT[1] + 3.6, BALL_AT[2]]), ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '泡沫球 直径 6 dm' })
  if (st.topic === 'box' && st.line > 0.999) labels.push({ id: 'len', at: w([BOX_AT[0] + 2, 3.4, BOX_AT[2] + 0.5]), ax: 0.5, className: 'scene-tag key -translate-y-full', children: <><small>红线</small>{fx(BP.paths[st.way])} dm</> })
  if (st.topic === 'box' && lens.length === 3) labels.push({ id: 'min', at: w([BOX_AT[0] + 2, 0.2, BOX_AT[2] + 3.4]), ax: 0.5, className: 'scene-tag', children: <><small>最短</small>{fx(BP.min)} dm</> })
  if (st.topic === 'ball' && st.d !== null) {
    const c = sphereCut(BALL, st.d)
    if (st.lift > 0.999) labels.push({ id: 'r', at: w([BALL_AT[0] + c.r / 2, BALL_AT[1] + st.d + 0.3, BALL_AT[2]]), ax: 0.5, className: 'scene-tag key -translate-y-full', children: <><small>r</small>{fx(c.r)} dm</> })
    if (st.cut > 0.999 && st.d >= BALL) labels.push({ id: 'pt', at: w([BALL_AT[0], BALL_AT[1] + BALL + 0.4, BALL_AT[2]]), ax: 0.5, className: 'scene-tag key -translate-y-full', children: '只碰到一个点' })
  }
  if (st.topic === 'draw') {
    if (st.h > 0.999) labels.push({ id: 'hx', at: w(onBoard(-0.6, 1.2)), ax: 0.5, className: 'scene-tag', children: `${fx(PLATE)} dm` })
    if (st.dpt > 0.999) labels.push({ id: 'dy', at: w(onBoard(1.9, 2.3)), ax: 0, className: 'scene-tag -translate-y-1/2', children: <><small>45°</small>{fx(PLATE / 2)} dm</> })
    if (st.area) labels.push({ id: 'ar', at: w(onBoard(0.1, 2.3)), ax: 0.5, className: 'scene-tag key -translate-y-1/2', children: `${fx(obliqueArea(PLATE * PLATE))} dm²` })
  }
  return (
    <At at={st.topic === 'box' ? 'bench' : st.topic === 'ball' ? 'benchBall' : 'benchDraw'} labels={labels} want={{ live: 'x' }}>
      <BenchSet s={st} />
    </At>
  )
}
