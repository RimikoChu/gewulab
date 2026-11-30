// 元素周期律 · 第 6 课 横着走一行：墙第 3 行前的长台。
// 镁和水比钠；氢氧化铝、氢氧化镁遇酸遇碱；把四种酸按强弱排好；再看墙上第三行的原子从左到右一个比一个小。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useState } from 'react'
import { Glass as Panel, Control, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import Scene6, { HY_T, MG, MG_T, TUBES4, acidAt } from './scene6'
import { LESSONS, goLesson } from './lessons'
import { useRun } from './parts'
import { Fin } from './fin'
import { ACIDS, HYDROXIDE, L6_EXP, cname, dissolves, fix, radius, valence, type L6Key } from './physics'
import { cellAt } from './wall'
import type { SpotKey } from './world'
import { cn } from '@/lib/utils'

const TASKS: Task[] = [
  { id: 'mg', text: '镁条放进冷水，再加热到沸腾；和钠比', note: '冷水里几乎不反应，加热后才冒气泡、溶液变浅红：镁不如钠活泼' },
  { id: 'al', text: '制出氢氧化铝，一份加盐酸，一份加氢氧化钠溶液', note: '白色絮状沉淀遇酸、遇碱都溶解：氢氧化铝是两性氢氧化物' },
  { id: 'mgoh', text: '氢氧化镁也这样做一遍', note: '氢氧化镁只溶于盐酸，不溶于氢氧化钠溶液：碱性比氢氧化铝强' },
  { id: 'acid', text: '把四种酸按酸性从弱到强排好', note: 'H₂SiO₃ < H₃PO₄ < H₂SO₄ < HClO₄：越往右酸性越强' },
  { id: 'row', text: '读这一行的原子半径', note: '从 0.186 nm 减小到 0.099 nm：同一周期从左到右原子越来越小' },
]
const EXPS: L6Key[] = ['mg', 'al', 'mgoh', 'acid']
const ACT: Record<L6Key, string> = { mg: '放进冷水并加热', al: '加酸、加碱', mgoh: '加酸、加碱', acid: '排一排' }
const SPOT6: Record<L6Key, SpotKey> = { mg: 'l6', al: 'l6b', mgoh: 'l6b', acid: 'l6c' }
const RUN: Record<L6Key, number> = { mg: MG_T.end, al: HY_T.end, mgoh: HY_T.end, acid: 3.8 }
const SEEN: Record<L6Key, string> = {
  mg: '冷水里几乎没有变化；加热后冒出气泡，溶液变浅红',
  al: '白色絮状沉淀；加盐酸溶解，加氢氧化钠溶液也溶解',
  mgoh: '白色沉淀；加盐酸溶解，加氢氧化钠溶液不溶',
  acid: 'H₂SiO₃ 弱酸 < H₃PO₄ 中强酸 < H₂SO₄ 强酸 < HClO₄',
}
const ROW = [11, 12, 13, 14, 15, 16, 17]

export default function Lesson6() {
  const [exp, setExp] = useState<L6Key>('mg')
  const [ran, setRan] = useState<L6Key[]>([])
  const [rec, setRec] = useState<L6Key[]>([])
  const [row, setRow] = useState(false)
  const T = useTasks('gewu:periodic:6', TASKS)
  const run = useRun(RUN[exp])
  const pick = (k: L6Key) => { setExp(k); run.snap(0) }
  const go = () => { if (ran.includes(exp)) return; setRan(r => [...r, exp]); run.run() }
  const record = () => { if (!ran.includes(exp) || run.busy || rec.includes(exp)) return; const n = [...rec, exp]; setRec(n); T.check(id => n.includes(id as L6Key)) }
  const seeRow = () => { setRow(true); setTimeout(() => T.check(id => id === 'row'), 3200) }
  const resetAll = () => { pick('mg'); setRan([]); setRec([]); setRow(false); T.reset() }

  const task = T.current
  const want: L6Key | null = task && task.id !== 'row' ? task.id as L6Key : null
  const { hint, next }: { hint: string; next: 'el' | 'go' | 'rec' | 'row' | null } = (() => {
    if (!task) return { hint: '同一周期电子层数相同，从左到右核电荷数增大、半径减小，金属性减弱，非金属性增强。', next: null }
    if (row) return { hint: '墙上第三行：从钠到氯，原子一个比一个小…', next: null }
    if (want && exp !== want) return { hint: `选“${L6_EXP[want]}”`, next: 'el' }
    if (want && !ran.includes(exp)) return {
      hint: exp === 'mg' ? '把打磨过的镁条放进滴了酚酞的冷水里，再加热' : exp === 'acid' ? '把四种酸按酸性从弱到强排一排' : `制出${exp === 'al' ? '氢氧化铝' : '氢氧化镁'}，一份加盐酸，一份加氢氧化钠溶液`, next: 'go' }
    if (run.busy) return { hint: exp === 'mg' ? (run.t < MG_T.cold ? '冷水里，镁条几乎没有变化…' : '点燃酒精灯，加热到沸腾…') : exp === 'acid' ? '按酸性从弱到强挪一挪…' : run.t < HY_T.acid ? '先滴加沉淀剂，生成白色沉淀…' : '左边一支加盐酸，右边一支加氢氧化钠溶液…', next: null }
    if (want) return { hint: `记下“${L6_EXP[exp]}”的现象`, next: 'rec' }
    return { hint: '四个实验都做完了。看墙上的第三行', next: 'row' }
  })()
  const view: SpotKey = row ? 'l6w' : SPOT6[exp]
  const L = (id: string, at: [number, number, number], text: React.ReactNode, cls = '') => ({ id, at, ax: 0.5, className: cn('scene-tag !text-[14px]', cls), children: text })
  const labels: Label[] = row
    ? ROW.map(z => ({ id: `w${z}`, at: [cellAt(z)[0], cellAt(z)[1] - 1.75, 0.6] as [number, number, number], ax: 0.5, className: 'scene-tag !px-1.5 !text-[14px]', children: fix(radius(z), 3) }))
    : exp === 'mg' ? [L('mg', [MG[0] + 0.6, MG[1] + 1.4, MG[2] + 0.3], ran.includes('mg') && !run.busy ? '加热后：冒气泡、变浅红' : '镁条 + 冷水（滴了酚酞）')]
    : exp === 'acid' ? (ran.includes('acid') && !run.busy ? ACIDS.map((z, i) => L(`a${z}`, [acidAt(i)[0], acidAt(i)[1] - 0.12, acidAt(i)[2] + 0.45], HYDROXIDE[z].kind, i === 3 ? 'key' : '')) : [])
    : [0, 1].map(k => L(`t${k}`, [TUBES4[(exp === 'al' ? 0 : 2) + k][0], TUBES4[0][1] - 0.15, TUBES4[0][2] + 0.4], k ? '加 NaOH' : '加盐酸'))
  return (
    <LabShell title="元素周期律" lessons={LESSONS} current="6" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['6'], VOICE)} actionsLabel="第三周期"
      stage={<Scene6 view={view} s={{ exp, t: ran.includes(exp) && run.busy ? run.t : null, done: ran.filter(k => !(k === exp && run.busy)), sorted: ran.includes('acid') && !(exp === 'acid' && run.busy) }} labels={labels} />}
      lesson={<LessonBlock no="6" title="横着走一行" concept="同周期从左到右，金属性减弱，非金属性增强" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>同一周期的元素电子层数相同。从左到右，核电荷数逐渐增大，原子半径逐渐减小，原子核对最外层电子的引力增强，失电子能力减弱、得电子能力增强，金属性减弱，非金属性增强。</p>
          <ul className="mt-3 flex flex-col gap-1.5 text-[14px] text-white/80">
            <li>Mg + 2H₂O =(△) Mg(OH)₂ + H₂↑</li>
            <li>AlCl₃ + 3NH₃·H₂O = Al(OH)₃↓ + 3NH₄Cl</li>
            <li>Al(OH)₃ + 3HCl = AlCl₃ + 3H₂O；氢氧化铝也能溶于氢氧化钠溶液</li>
            <li>最高价氧化物对应的水化物：NaOH 强碱、Mg(OH)₂ 中强碱、Al(OH)₃ 两性；H₂SiO₃ 弱酸、H₃PO₄ 中强酸、H₂SO₄ 强酸、HClO₄ 酸性比 H₂SO₄ 强</li>
          </ul>
          <p className="mt-3 text-[13.5px] text-white/65">墙上的原子模型只画出最外层电子，大小按原子半径的比例；氩的原子半径测定依据不同，不参加比较，画得暗一些。</p>
        </>} />}
      finale={T.finale && <Fin tag="第三周期走了一遍" big="同周期从左到右，金属性减弱，非金属性增强">镁比钠难和水反应，氢氧化铝是两性的，酸性 H₂SiO₃ &lt; H₃PO₄ &lt; H₂SO₄ &lt; HClO₄；原子半径从 0.186 nm 减小到 0.099 nm。</Fin>}
      panel={
        <Panel className="px-4 py-4">
          <h2 className="text-[12.5px] text-white/55">四个实验</h2>
          <div className="mt-2 flex flex-col gap-1.5">
            {EXPS.map(k => <div key={k} className={cn('rounded-xl px-3 py-2', k === exp && !row ? 'bg-white/14' : 'bg-white/8')}>
              <div className="text-[15px] font-semibold">{L6_EXP[k]}</div>
              <div className="mt-0.5 text-[13.5px] text-white/75">{rec.includes(k) ? SEEN[k] : '—'}</div>
            </div>)}
          </div>
          {rec.includes('mgoh') && <p className="mt-3 text-[13.5px] text-white/75">遇氢氧化钠溶液：Al(OH)₃ {dissolves('al', 'base') ? '溶解' : '不溶'}，Mg(OH)₂ {dissolves('mgoh', 'base') ? '溶解' : '不溶'}</p>}
          {row && <>
            <h2 className="mt-4 text-[12.5px] text-white/55">第三周期 · 原子半径（nm）和化合价</h2>
            <div className="mt-2 grid grid-cols-7 gap-1 text-center text-[12.5px] tabular-nums">
              {ROW.map(z => { const v = valence(z)!; return <div key={z} className="rounded-lg bg-white/8 px-0.5 py-1.5"><div className="text-[14px] font-semibold">{cname(z)}</div><div>{fix(radius(z), 3).slice(1)}</div><div className="text-white/60">+{v.max}{v.min !== null ? ` ${v.min}` : ''}</div></div> })}
            </div>
          </>}
        </Panel>
      }
      actions={<>
        <LabButton primary={next === 'go'} pulse={next === 'go'} onClick={go} disabled={ran.includes(exp) || row}>{ACT[exp]}</LabButton>
        <LabButton pulse={next === 'rec'} onClick={record} disabled={!ran.includes(exp) || run.busy || rec.includes(exp)}>记录</LabButton>
        <LabButton pulse={next === 'row'} onClick={seeRow} disabled={rec.length < 4 || row}>看这一行</LabButton>
      </>}
      extras={
        <Control label="实验">
          <Segmented label="实验" pulse={next === 'el'} want={next === 'el' ? want : null} value={exp} onChange={k => pick(k as L6Key)} disabled={run.busy || row} options={EXPS.map(k => ({ value: k, label: L6_EXP[k] }))} />
        </Control>
      }
    />
  )
}
