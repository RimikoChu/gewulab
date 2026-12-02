// 统计和概率分布 · 第 7 课的三维场景：分拣台和班组看板。四只料格就是列联表，灰色标杆是“假如无关”时的件数，看板上的珠子是 χ²。
import type { Label } from '@/lab-kit'
import At from './at'
import { BEAD_Y, BOARD, BoardSet, CELLS, CELL_H, TBL, chiX, pileH, type BoardState } from './board'
import { fmt } from './physics'

const NAME = ['白班 · 合格', '白班 · 次品', '夜班 · 合格', '夜班 · 次品']
export default function Scene7({ s, verdict }: { s: BoardState; verdict: string | null }) {
  const labels: Label[] = CELLS.map((C, c) => ({ id: `n${c}`, at: [C.x - (C.bad ? 0 : 0.12), TBL.h + CELL_H + 0.02, C.z], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: NAME[c] }))
  if (s.expect) CELLS.forEach((C, c) => C.bad && labels.push({ id: `e${c}`, at: [C.x + C.w / 2 + 0.03, TBL.h + pileH(c, s.expect![c]) + 0.01, C.z - C.d / 2 + 0.02], ax: 0, className: 'scene-tag -translate-y-1/2 !px-1.5 !text-[13px]', style: { color: '#5f676d' }, children: <><small>无关时</small>{fmt(s.expect![c], 0)}</> }))
  if (s.chi !== null && s.bead > 0.99) labels.push({ id: 'chi', at: [chiX(s.chi), BEAD_Y + 0.05, BOARD.z + 0.04], ax: 0.5, className: 'scene-tag key -translate-y-full', children: <><small>χ²</small>{fmt(s.chi, 3)}{verdict && <span className="delta">{verdict}</span>}</> })
  return <At at="board" labels={labels} live="7"><BoardSet s={s} /></At>
}
