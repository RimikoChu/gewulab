// 元素周期律 · 拓展课 墙上的三个角落：防爆展柜里的铷和铯；分界线上找半导体；每个周期有多少种元素。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useState } from 'react'
import { Glass as Panel, Control, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import SceneX, { DROP_X, stripEnd } from './scenex'
import { LESSONS, goLesson } from './lessons'
import { useRun } from './parts'
import { Fin } from './fin'
import { CONDUCT, cumulative, periodLength, periodName, type ConductKey } from './physics'
import type { SpotKey } from './world'
import { cn } from '@/lib/utils'

const TASKS: Task[] = [
  { id: 'rbcs', text: '让机械手把铷、铯各投一粒进水里，和钾比', note: '铷比钾更剧烈，铯最剧烈：第 4 课的预测兑现了' },
  { id: 'semi', text: '沿分界线找到硅，把铜片、硅片、硫块接进电路比一比', note: '铜片灯亮，硅片灯微亮，硫块灯不亮：分界线附近的元素既像金属又像非金属' },
  { id: 'rows', text: '让东墙的灯带一行行亮起，累加到 118', note: '2、8、8、18、18、32、32，加起来 118 种' },
]
type Topic = 'rb' | 'line' | 'rows'
const TOPICS: { value: Topic; label: string }[] = [{ value: 'rb', label: '铷和铯' }, { value: 'line', label: '分界线' }, { value: 'rows', label: '每一行多少种' }]
const SAMPLES: ConductKey[] = ['cu', 'si', 's']

export default function LessonX() {
  const [topic, setTopic] = useState<Topic>('rb')
  const [blastN, setBlastN] = useState(0)
  const [tested, setTested] = useState<ConductKey[]>([])
  const [lit, setLit] = useState(0)
  const [atTable, setAtTable] = useState(false)
  const T = useTasks('gewu:periodic:x', TASKS)
  const blast = useRun(DROP_X.end, () => { if (blastN >= 2) T.check(id => id === 'rbcs') })
  const border = useRun(2.5)
  const pick = (k: Topic) => { setTopic(k); setAtTable(false); if (k === 'line' && border.k < 1) setTimeout(() => border.run(), 1400) }
  const drop = () => { if (blastN >= 2 || blast.busy) return; setBlastN(n => n + 1); blast.run() }
  const test = () => {
    const next = SAMPLES.find(s => !tested.includes(s)); if (!next) return
    setAtTable(true); const n = [...tested, next]; setTested(n)
    if (n.length === 3) setTimeout(() => T.check(id => id === 'semi'), 1800)
  }
  const light = () => { if (lit >= 7) return; const n = lit + 1; setLit(n); if (n === 7) setTimeout(() => T.check(id => id === 'rows'), 1200) }
  const resetAll = () => { setTopic('rb'); setBlastN(0); blast.snap(0); border.snap(0); setTested([]); setLit(0); setAtTable(false); T.reset() }

  const task = T.current
  const want: Topic | null = !task ? null : task.id === 'rbcs' ? 'rb' : task.id === 'semi' ? 'line' : 'rows'
  const cur = tested[tested.length - 1] ?? null
  const { hint, next }: { hint: string; next: 'el' | 'drop' | 'test' | 'light' | null } = (() => {
    if (!task) return { hint: '越往下越活泼，分界线附近像金属又像非金属，七个周期一共 118 种元素。', next: null }
    if (want && topic !== want) return { hint: `选“${TOPICS.find(t => t.value === want)!.label}”`, next: 'el' }
    if (task.id === 'rbcs') return blast.busy ? { hint: blast.t < DROP_X.drop ? '机械手夹起一粒，挪到水槽上方…' : '隔着厚玻璃看它和水反应…', next: null } : { hint: blastN === 0 ? '让机械手把一粒铷投进水里' : '再投一粒铯', next: 'drop' }
    if (task.id === 'semi') return border.busy || border.k < 1 ? { hint: '沿着硼、硅、锗、砷……描出金属和非金属的分界线…', next: null } : tested.length < 3 ? { hint: tested.length === 0 ? '分界线上有硅。把铜片接进电路，先看导体' : `接下来把${CONDUCT[SAMPLES[tested.length]].name}接进电路`, next: 'test' } : { hint: '比一比三只灯泡的亮度…', next: null }
    return lit < 7 ? { hint: lit === 0 ? '让第一周期的灯带亮起来' : '亮起下一行', next: 'light' } : { hint: '七行都亮了…', next: null }
  })()
  const view: SpotKey = topic === 'rb' ? 'x1' : topic === 'line' ? (atTable ? 'x2t' : 'x2') : 'x3'
  const labels: Label[] = topic === 'rows'
    ? Array.from({ length: lit }, (_, i) => ({ id: `s${i}`, at: stripEnd(i), ax: 0, className: 'scene-tag -translate-y-1/2 !text-[14px]', children: <><small>{periodName(i + 1)}</small>{periodLength(i + 1)} 种 · 共 {cumulative(i + 1)}</> }))
    : topic === 'line' && atTable && cur ? [{ id: 'c', at: [12.72, 6.15, 13.98] as [number, number, number], ax: 0.5, className: 'scene-tag key -translate-y-full', children: <><small>{CONDUCT[cur].name}</small>{CONDUCT[cur].word}</> }]
    : []
  return (
    <LabShell title="元素周期律" lessons={LESSONS} current="x" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['x'], VOICE)} actionsLabel="三个角落"
      stage={<SceneX view={view} s={{ blastN, blastT: blast.busy ? blast.t : null, border: topic === 'line' || T.done.semi ? border.k : 0, sample: cur, lit }} labels={labels} />}
      lesson={<LessonBlock no="拓展" title="墙上的三个角落" concept="越往下越活泼，分界线上找半导体" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>铷和铯在钾的下面，电子层更多，最外层那个电子更容易失去，和水反应比钾更剧烈，中学实验室里不做。</p>
          <p className="mt-2">在金属和非金属的分界线附近，可以找到既有一定金属性、又有一定非金属性的元素，例如硅、锗，可以用来做半导体材料。</p>
          <p className="mt-2">七个周期的元素种数是 2、8、8、18、18、32、32，加起来 118 种。</p>
          <p className="mt-3 text-[13.5px] text-white/65">导电性实验板上灯泡的亮暗是示意：纯硅的导电性和掺杂、温度有关。铷、铯只按“比钾更剧烈”“最剧烈”表现，不是按比例画的。</p>
        </>} />}
      finale={T.finale && <Fin tag="三个角落都看过了" big="位置决定性质，周期表一共 118 种元素">铷、铯比钾更剧烈；分界线附近的硅导电介于铜和硫之间；七个周期 2、8、8、18、18、32、32 种，加起来 118。</Fin>}
      panel={
        <Panel className="px-4 py-4">
          {topic === 'rb' && <>
            <h2 className="text-[12.5px] text-white/55">和水反应（第 ⅠA 族往下）</h2>
            <div className="mt-2 flex flex-col gap-1 text-[14px]">
              {[['锂', '较慢'], ['钠', '剧烈'], ['钾', '更剧烈'], ['铷', blastN >= 1 ? '比钾更剧烈' : '—'], ['铯', blastN >= 2 && !blast.busy ? '最剧烈' : '—']].map(([a, b]) => <div key={a} className="flex justify-between rounded-lg bg-white/8 px-3 py-1.5"><span>{a}</span><span className="text-white/75">{b}</span></div>)}
            </div>
          </>}
          {topic === 'line' && <>
            <h2 className="text-[12.5px] text-white/55">导电性（示意）</h2>
            <div className="mt-2 flex flex-col gap-1 text-[14px]">
              {SAMPLES.map(k => <div key={k} className={cn('flex justify-between rounded-lg px-3 py-1.5', k === cur ? 'bg-white/16' : 'bg-white/8')}><span>{CONDUCT[k].name}</span><span className="text-white/75">{tested.includes(k) ? CONDUCT[k].word : '—'}</span></div>)}
            </div>
            <p className="mt-3 text-[13.5px] text-white/70">分界线左下是金属，右上是非金属；线两边的硼、硅、锗、砷、锑、碲……性质介于两者之间。</p>
          </>}
          {topic === 'rows' && <>
            <h2 className="text-[12.5px] text-white/55">每个周期的元素种数</h2>
            <div className="mt-2 grid grid-cols-7 gap-1 text-center tabular-nums">
              {Array.from({ length: 7 }, (_, i) => <div key={i} className={cn('rounded-lg py-1.5', i < lit ? 'bg-white/14' : 'bg-white/6 text-white/40')}><div className="text-[11.5px] text-white/55">{i + 1}</div><div className="text-[16px] font-semibold">{periodLength(i + 1)}</div></div>)}
            </div>
            <p className="mt-3 text-center text-[30px] font-bold tabular-nums">{lit ? cumulative(lit) : 0}<span className="ml-1 text-[14px] font-medium text-white/55">种</span></p>
          </>}
        </Panel>
      }
      actions={<>
        <LabButton primary={next === 'drop'} pulse={next === 'drop'} onClick={drop} disabled={topic !== 'rb' || blast.busy || blastN >= 2}>投入水中</LabButton>
        <LabButton primary={next === 'test'} pulse={next === 'test'} onClick={test} disabled={topic !== 'line' || border.k < 1 || tested.length >= 3}>接进电路</LabButton>
        <LabButton primary={next === 'light'} pulse={next === 'light'} onClick={light} disabled={topic !== 'rows' || lit >= 7}>亮起下一行</LabButton>
      </>}
      extras={
        <Control label="角落">
          <Segmented label="角落" pulse={next === 'el'} want={next === 'el' ? want : null} value={topic} onChange={k => pick(k as Topic)} disabled={blast.busy} options={TOPICS} />
        </Control>
      }
    />
  )
}
