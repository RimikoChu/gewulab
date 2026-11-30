// 元素周期律 · 第 5 课 右数第二列：墙第 17 列前的通风橱。
// 做三支试管的置换，排出氯、溴、碘单质氧化性的顺序；再看墙上第 17 列四格里和氢气化合的条件。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useState } from 'react'
import { Glass as Panel, Control, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import Scene5, { DRIP, TUBE_AT } from './scene5'
import { LESSONS, goLesson } from './lessons'
import { useRun } from './parts'
import { Fin } from './fin'
import { H2_COND, HALOGENS, TUBES, cname, displaces, shells, type Halogen, type TubeKey } from './physics'
import { cellAt } from './wall'
import type { SpotKey } from './world'
import { cn } from '@/lib/utils'

const TASKS: Task[] = [
  { id: 'clbr', text: '把氯水滴进溴化钾溶液，记下颜色', note: '无色变成橙黄色：氯把溴换了出来，Cl₂ + 2Br⁻ = Br₂ + 2Cl⁻' },
  { id: 'two', text: '氯水滴进碘化钾溶液，溴水滴进碘化钾溶液', note: '两支都变成棕黄色：氯和溴都能把碘换出来' },
  { id: 'order', text: '排出氧化性的顺序，和这一列的上下对一对', note: '氧化性 Cl₂ > Br₂ > I₂：正好是它们在第 ⅦA 族里从上到下的顺序' },
  { id: 'h2', text: '看和氢气化合的条件', note: '氟在暗处就爆炸化合，碘要不断加热才缓慢反应：从上到下越来越难' },
  { id: 'no', text: '想一想：碘水滴进溴化钾溶液会不会变色', note: '不会：碘在溴的下面，碘单质不能把溴从溴化钾里换出来' },
]
const ORDER: TubeKey[] = ['clbr', 'cli', 'bri']
const HAL: Halogen[] = ['F', 'Cl', 'Br', 'I']

export default function Lesson5() {
  const [tube, setTube] = useState<TubeKey>('clbr')
  const [dripped, setDripped] = useState<TubeKey[]>([])
  const [rec, setRec] = useState<TubeKey[]>([])
  const [view, setView] = useState<SpotKey>('l5')
  const T = useTasks('gewu:periodic:5', TASKS)
  const run = useRun(DRIP.back + 0.4)
  const lit = useRun(3, () => { T.check(id => id === 'h2'); setTimeout(() => T.check(id => id === 'no'), 2600) })
  const pick = (k: TubeKey) => { setTube(k); run.snap(0) }
  const drip = () => { if (dripped.includes(tube)) return; setDripped(d => [...d, tube]); run.run() }
  const record = () => {
    if (!dripped.includes(tube) || run.busy || rec.includes(tube)) return
    const n = [...rec, tube]; setRec(n)
    T.check(id => id === 'clbr' ? n.includes('clbr') : id === 'two' ? n.includes('cli') && n.includes('bri') : false)
    if (n.length === 3) setTimeout(() => T.check(id => id === 'order'), 1500)
  }
  const seeH2 = () => { setView('l5w'); setTimeout(() => lit.run(), 1800) }
  const resetAll = () => { pick('clbr'); setDripped([]); setRec([]); setView('l5'); lit.snap(0); T.reset() }

  const task = T.current
  const want: TubeKey | null = !task ? null : task.id === 'clbr' ? 'clbr' : task.id === 'two' ? (rec.includes('cli') ? 'bri' : 'cli') : null
  const now = run.busy ? (run.t < DRIP.drops[0] ? 'move' : 'mix') : null
  const { hint, next }: { hint: string; next: 'el' | 'drip' | 'rec' | 'h2' | null } = (() => {
    if (!task) return { hint: '最外层都是 7 个电子，都容易得一个电子；越往下电子层越多，得电子越难，非金属性越弱。', next: null }
    if (view === 'l5w') return { hint: '墙上第 17 列：从氟到碘，和氢气化合越来越难…', next: null }
    if (want && tube !== want) return { hint: `选“${TUBES[want].name}”`, next: 'el' }
    if (want && !dripped.includes(tube)) return { hint: `用滴管把${TUBES[tube].x === 'Cl' ? '氯水' : '溴水'}滴进${TUBES[tube].y === 'Br' ? '溴化钾' : '碘化钾'}溶液里`, next: 'drip' }
    if (now) return { hint: now === 'move' ? '吸一管，挪到试管口上方…' : '滴进去，看溶液的颜色…', next: null }
    if (want) return { hint: `记下${TUBES[tube].name}的颜色变化`, next: 'rec' }
    if (task.id === 'order') return { hint: '对照三支试管，排出氧化性的顺序…', next: null }
    return { hint: '三支试管都做完了。看墙上第 17 列和氢气化合的条件', next: 'h2' }
  })()
  const labels: Label[] = view === 'l5w'
    ? HAL.map((h, i) => ({ id: h, at: [cellAt(HALOGENS[h])[0] + 1.7, cellAt(HALOGENS[h])[1], 0.6] as [number, number, number], ax: 0, className: 'scene-tag -translate-y-1/2 transition-opacity', style: { opacity: lit.k * 4 - i > 0.2 ? 1 : 0 }, children: <><small>{h}₂ · {cname(HALOGENS[h])}</small>{H2_COND[h].cond}</> }))
    : ORDER.map(k => ({ id: k, at: [TUBE_AT[k][0], TUBE_AT[k][1] - 0.15, TUBE_AT[k][2] + 0.4] as [number, number, number], ax: 0.5, className: cn('scene-tag !text-[14px]', k === tube && 'key'), children: k === 'clbr' ? 'KBr' : 'KI' }))
  return (
    <LabShell title="元素周期律" lessons={LESSONS} current="5" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} autoStep={() => { if (next === 'h2') { seeH2(); return true } return false }} narration={voiced(NARRATION['5'], VOICE)} actionsLabel="卤素单质的置换"
      stage={<Scene5 view={view} tube={tube} t={dripped.includes(tube) && run.busy ? run.t : null} done={dripped.filter(k => !(k === tube && run.busy))} lit={lit.k} labels={labels} />}
      lesson={<LessonBlock no="5" title="右数第二列" concept="同主族从上到下，非金属性减弱" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>卤素原子的最外层都是 7 个电子，容易得到 1 个电子。从氟到碘，核电荷数增加，电子层数增多，原子半径增大，得电子能力减弱，非金属性减弱。</p>
          <ul className="mt-3 flex flex-col gap-1.5 text-[14px] text-white/80">
            {ORDER.map(k => <li key={k}>{TUBES[k].eq}</li>)}
            <li>单质和氢气化合越来越难，生成的氢化物越来越不稳定</li>
          </ul>
          <p className="mt-3 text-[13.5px] text-white/65">氟气有剧毒，样品座上只放图片牌。墙上的原子模型只画出最外层电子，大小只表示电子层多少。</p>
        </>} />}
      finale={T.finale && <Fin tag="三支试管和四种卤素都看过了" big="同主族从上到下，非金属性减弱">氧化性 Cl₂ &gt; Br₂ &gt; I₂，和氢气化合从氟到碘越来越难：最外层都是 7 个电子，越往下电子层越多，得电子越难。</Fin>}
      panel={
        <Panel className="px-4 py-4">
          <h2 className="text-[12.5px] text-white/55">三支试管</h2>
          <div className="mt-2 flex flex-col gap-1.5">
            {ORDER.map(k => <div key={k} className={cn('rounded-xl px-3 py-2', k === tube ? 'bg-white/14' : 'bg-white/8')}>
              <div className="flex justify-between text-[15px] font-semibold"><span>{TUBES[k].name}</span><span className="text-[13px] font-normal text-white/65">{rec.includes(k) ? `无色 → ${TUBES[k].to}` : '—'}</span></div>
              {rec.includes(k) && <div className="mt-0.5 text-[13.5px] tabular-nums text-white/75">{TUBES[k].eq}</div>}
            </div>)}
          </div>
          {T.done.order && <p className="mt-3 rounded-xl bg-white/8 px-3 py-2 text-[15px] font-semibold">氧化性：Cl₂ &gt; Br₂ &gt; I₂</p>}
          {view === 'l5w' && <>
            <h2 className="mt-4 text-[12.5px] text-white/55">第 ⅦA 族 · 和氢气化合</h2>
            <div className="mt-2 flex flex-col gap-1 text-[13.5px]">
              {HAL.map(h => <div key={h} className="flex justify-between rounded-lg bg-white/8 px-3 py-1.5"><span>{h}₂ {H2_COND[h].look}</span><span className="text-white/70">{shells(HALOGENS[h]).length} 层</span></div>)}
            </div>
            {T.done.no && <p className="mt-3 text-[13.5px] text-white/75">碘水 + 溴化钾：{displaces('I', 'Br') ? '能置换' : '不能置换，不变色'}</p>}
          </>}
        </Panel>
      }
      actions={<>
        <LabButton primary={next === 'drip'} pulse={next === 'drip'} onClick={drip} disabled={dripped.includes(tube) || view !== 'l5'}>滴加</LabButton>
        <LabButton pulse={next === 'rec'} onClick={record} disabled={!dripped.includes(tube) || run.busy || rec.includes(tube)}>记录</LabButton>
        <LabButton pulse={next === 'h2'} onClick={seeH2} disabled={rec.length < 3 || view !== 'l5'}>看和氢气化合</LabButton>
      </>}
      extras={
        <Control label="试管">
          <Segmented label="试管" pulse={next === 'el'} want={next === 'el' ? want : null} value={tube} onChange={k => pick(k as TubeKey)} disabled={run.busy || view !== 'l5'} options={ORDER.map(k => ({ value: k, label: TUBES[k].name }))} />
        </Control>
      }
    />
  )
}
