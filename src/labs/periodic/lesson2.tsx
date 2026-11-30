// 元素周期律 · 第 2 课 排进周期表：展厅中间的插卡台，对着整面周期表墙。
// 把 1~18 号的卡按电子排布排上墙；再按结构找位置、按位置说结构、给 34 号定位。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useState } from 'react'
import { Glass as Panel, LabButton, LabShell, LessonBlock, ParamTile, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import Scene2, { CARD_FLY, CARD_START, type Hi } from './scene2'
import { LESSONS, goLesson } from './lessons'
import { useRun } from './parts'
import { Fin } from './fin'
import { NOBLE, atPosition, cname, groupName, locate, periodLength, periodName, shells, sym } from './physics'
import { cellAt, cellAtRC } from './wall'

const TASKS: Task[] = [
  { id: 'wall', text: '把 1~18 号的卡排上墙', note: '层数相同的排成一行，最外层电子数相同的排成一列：第一行 2 种，第二、三行各 8 种' },
  { id: 'find', text: '找位置：三层电子、最外层 7 个', note: '三层电子在第三周期，最外层 7 个在第 ⅦA 族：17 号氯' },
  { id: 'struct', text: '说结构：第四周期第 ⅠA 族', note: '第四周期有 4 层电子，第 ⅠA 族最外层 1 个：19 号钾，2、8、8、1' },
  { id: 'se', text: '给 34 号元素定位', note: '第四周期末尾是 36 号，34 号比它少 2，从 0 族往左数两列：第四周期第 ⅥA 族（硒）' },
]
const TOTAL = 17 * CARD_START + CARD_FLY
type Q = 'find' | 'struct' | 'se'
const ACT: Record<Q, string> = { find: '找位置', struct: '说结构', se: '给 34 号定位' }

export default function Lesson2() {
  const T = useTasks('gewu:periodic:2', TASKS)
  const cards = useRun(TOTAL, () => T.check(id => id === 'wall'))
  const [placed, setPlaced] = useState(false)
  const [shown, setShown] = useState<Q | null>(null)
  const light = useRun(1.6)
  const [rec, setRec] = useState<Q[]>([])
  const resetAll = () => { cards.snap(0); light.snap(0); setPlaced(false); setShown(null); setRec([]); T.reset() }
  const task = T.current
  const q = task && task.id !== 'wall' ? task.id as Q : null
  const place = () => { if (placed) return; setPlaced(true); cards.run() }
  const show = () => { if (!q || shown === q) return; setShown(q); light.run() }
  const record = () => { if (!q || shown !== q || light.busy) return; setRec(r => [...r, q]); T.check(id => id === q) }

  const se = locate(34)!, cl = atPosition(3, 7), k = atPosition(4, 1)
  const hi: Hi | null = !shown ? null
    : shown === 'find' ? { cells: [cl.Z], row: 3, col: 17, k: light.k }
    : shown === 'struct' ? { cells: [k.Z], row: 4, col: 1, k: light.k }
    : { cells: light.k < 0.5 ? [NOBLE[3]] : [NOBLE[3], 34], row: 4, col: 16, k: Math.min(1, light.k * 1.6) }
  const { hint, next }: { hint: string; next: 'wall' | 'show' | 'rec' | null } = (() => {
    if (!task) return { hint: '知道电子怎么排，就知道它在哪一格；知道它在哪一格，就知道电子怎么排。', next: null }
    if (task.id === 'wall') return cards.busy || placed ? { hint: '卡片翻面，按电子层数和最外层电子数飞到墙上…', next: null } : { hint: '把 1~18 号的卡按电子排布排上墙', next: 'wall' }
    if (shown !== q) return { hint: q === 'find' ? '三层电子、最外层 7 个的元素在哪一格？找位置' : q === 'struct' ? '第四周期第 ⅠA 族的元素，电子怎么排？说结构' : '34 号元素在哪一格？给 34 号定位', next: 'show' }
    if (light.busy) return { hint: q === 'se' ? '先找到第四周期末尾的 36 号，再往左数…' : '行光带和列光带交在一格…', next: null }
    return { hint: '读出这一格，记录下来', next: 'rec' }
  })()

  const tag = (Z: number, text: string) => ({ id: `c${Z}`, at: [cellAt(Z)[0], cellAt(Z)[1] - 1.75, cellAt(Z)[2]] as [number, number, number], ax: 0.75, className: 'scene-tag key', children: <><small>{Z} {cname(Z)}</small>{text}</> })
  const labels: Label[] = [
    ...(shown && light.k > 0.6 ? [
      shown === 'find' ? tag(17, `${periodName(3)} · ${groupName(7)}`) : shown === 'struct' ? tag(19, k.shells.join('、')) : tag(34, `${periodName(se.period)} · ${groupName(se.group)}`),
      ...(shown === 'se' ? [{ id: 'kr', at: cellAtRC(4, 18, 0), ax: 1, className: 'scene-tag -translate-y-[170%]', children: <><small>36 − 34 = 2</small>往左数两列</> }] : []),
    ] : []),
    ...(hi?.row && light.k > 0.3 ? [{ id: 'row', at: cellAtRC(hi.row, 7, 0), ax: 0.5, className: 'scene-tag -translate-y-1/2', children: <><small>{hi.row} 层电子</small>{periodName(hi.row)}</> }] : []),
  ]
  const answer = (x: Q) => x === 'find' ? `17 号氯 · ${periodName(3)}第 ⅦA 族` : x === 'struct' ? `19 号钾 · ${k.shells.join('、')}` : `34 号硒 · ${periodName(4)}第 ⅥA 族`
  return (
    <LabShell title="元素周期律" lessons={LESSONS} current="2" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['2'], VOICE)} actionsLabel="插卡台和周期表墙"
      stage={<Scene2 t={cards.t} hi={hi} labels={labels} />}
      lesson={<LessonBlock no="2" title="排进周期表" concept="几层电子在第几周期，最外层几个在第几主族" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>原子序数 = 核电荷数 = 质子数 = 核外电子数。把电子层数相同的元素按原子序数递增排成一行，叫一个周期；把最外层电子数相同的元素排成一列，叫一个族。</p>
          <ul className="mt-3 flex flex-col gap-1.5 text-[14px] text-white/80">
            <li>周期序数 = 电子层数</li>
            <li>主族序数 = 最外层电子数</li>
            <li>周期表有 7 个周期、18 个纵列；各周期末尾的稀有气体是 2、10、18、36、54、86、118 号，用它们往回数，能给任意一种元素定位</li>
          </ul>
        </>} />}
      finale={T.finale && <Fin tag="位置和结构对上了" big="几层电子在第几周期，最外层几个在第几主族">氯：三层、最外层 7 个 → 第三周期第 ⅦA 族。第四周期第 ⅠA 族 → 钾 2、8、8、1。34 号比 36 号少 2 → 第四周期第 ⅥA 族。</Fin>}
      panel={
        <Panel className="px-4 py-4">
          <h2 className="text-[12.5px] text-white/55">墙上前三行（1~18 号）</h2>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {[1, 2, 3].map(p => <ParamTile key={p} symbol={periodName(p)} value={cards.k >= 1 ? String(periodLength(p)) : '—'} unit={`种 · ${p} 层电子`} />)}
          </div>
          <h2 className="mt-4 text-[12.5px] text-white/55">位置 ↔ 结构</h2>
          <div className="mt-2 flex flex-col gap-1.5 text-[14px]">
            {(['find', 'struct', 'se'] as Q[]).map(x => <div key={x} className="rounded-xl bg-white/8 px-3 py-2">
              <div className="text-white/60">{x === 'find' ? '三层电子、最外层 7 个 → ？' : x === 'struct' ? '第四周期第 ⅠA 族 → 电子怎么排？' : '34 号 → 在哪一格？'}</div>
              <div className="mt-0.5 font-semibold">{shown === x && !light.busy || rec.includes(x) ? answer(x) : '—'}</div>
            </div>)}
          </div>
          {shown === 'se' && !light.busy && <p className="mt-3 text-[13.5px] leading-relaxed text-white/70">第四周期末尾是 36 号 {sym(36)}（0 族）。34 号比它少 2，在它左边第二列，就是第 ⅥA 族。</p>}
          {placed && cards.k >= 1 && <p className="mt-3 text-[13.5px] leading-relaxed text-white/70">背面颜色相同的卡，最外层电子数相同，落在同一列。例：{[3, 11].map(z => `${sym(z)} ${shells(z).join('、')}`).join('；')}</p>}
        </Panel>
      }
      actions={<>
        <LabButton primary={next === 'wall'} pulse={next === 'wall'} onClick={place} disabled={placed}>排上墙</LabButton>
        <LabButton primary={next === 'show'} pulse={next === 'show'} onClick={show} disabled={!q || shown === q || cards.busy || !placed}>{q ? ACT[q] : '找位置'}</LabButton>
        <LabButton pulse={next === 'rec'} onClick={record} disabled={next !== 'rec'}>记录</LabButton>
      </>}
      extras={null}
    />
  )
}
