// 元素周期律 · 第 4 课 最左边一列：墙第 1 列前的碱金属台。
// 用镊子取一小块锂、钠、钾，分别投进滴了酚酞的水里，比剧烈程度；再看墙上第 1 列的原子一个比一个大。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useState } from 'react'
import { Glass as Panel, Control, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import Scene4, { DROP, TROUGH } from './scene4'
import { LESSONS, goLesson } from './lessons'
import { useRun, ease, seg } from './parts'
import { Fin } from './fin'
import { ALKALI, cname, fix, metallicRank, radius, shells, type AlkaliKey } from './physics'
import { cellAt } from './wall'
import type { SpotKey } from './world'
import { cn } from '@/lib/utils'

const TASKS: Task[] = [
  { id: 'na', text: '把一小块钠投进水里，记下现象', note: '钠浮在水面，熔成闪亮的小球四处游动，嘶嘶作响，溶液变红' },
  { id: 'k', text: '换成钾：比钠剧烈还是缓和', note: '钾比钠剧烈得多：立刻熔成小球并燃烧' },
  { id: 'li', text: '换成锂：和钠比', note: '锂浮在水面慢慢冒气泡，不熔化：比钠缓和' },
  { id: 'r', text: '对照墙上的原子半径，说出金属性的顺序', note: '半径 0.152、0.186、0.227 nm 逐渐增大：金属性 K > Na > Li' },
  { id: 'rb', text: '预测：铷和水反应会比钾怎样', note: '铷在钾下面，半径更大：和水反应比钾更剧烈（拓展课里看）' },
]
const SEEN: Record<AlkaliKey, string> = { li: '浮在水面，慢慢冒气泡，不熔化，溶液变红', na: '熔成闪亮的小球，四处游动，嘶嘶作响，溶液变红', k: '立刻熔成小球并燃烧，溶液变红' }
const LEVEL = ['', '较慢', '剧烈', '更剧烈']
const PINK: Record<AlkaliKey, number> = { li: 0.7, na: 0.85, k: 0.95 }

export default function Lesson4() {
  const [kind, setKind] = useState<AlkaliKey>('na')
  const [dropped, setDropped] = useState(false)
  const [rec, setRec] = useState<AlkaliKey[]>([])
  const [view, setView] = useState<SpotKey>('l4')
  const T = useTasks('gewu:periodic:4', TASKS)
  const run = useRun(DROP.end)
  const pick = (k: AlkaliKey) => { setKind(k); setDropped(false); run.snap(0) }
  const drop = () => { if (dropped) return; setDropped(true); run.run() }
  const record = () => { if (!dropped || run.busy || rec.includes(kind)) return; const n = [...rec, kind]; setRec(n); T.check(id => (id === 'na' || id === 'k' || id === 'li') && n.includes(id as AlkaliKey)) }
  const seeR = () => { setView('l4w'); setTimeout(() => T.check(id => id === 'r'), 1800); setTimeout(() => T.check(id => id === 'rb'), 4200) }
  const resetAll = () => { pick('na'); setRec([]); setView('l4'); T.reset() }

  const task = T.current
  const want: AlkaliKey | null = task && ['na', 'k', 'li'].includes(task.id) ? task.id as AlkaliKey : null
  const { hint, next }: { hint: string; next: 'el' | 'drop' | 'rec' | 'r' | null } = (() => {
    if (!task) return { hint: '最外层都是一个电子，所以性质相似；越往下电子层越多，这个电子越容易失去，金属性越强。', next: null }
    if (view === 'l4w') return { hint: '墙上第 1 列：从锂到铯，原子一个比一个大…', next: null }
    if (want && kind !== want) return { hint: `换一槽水，选“${cname(ALKALI[want].Z)}”`, next: 'el' }
    if (want && !dropped) return { hint: `用镊子取一小块${cname(ALKALI[want].Z)}，投进滴了酚酞的水里`, next: 'drop' }
    if (run.busy) return { hint: run.t < DROP.close ? '挪开玻璃片，投进去，再盖上…' : '看水面上的金属…', next: null }
    if (want) return { hint: `记下${cname(ALKALI[kind].Z)}和水反应的现象`, next: 'rec' }
    return { hint: '三种都做过了。看墙上第 1 列的原子半径', next: 'r' }
  })()
  const pink = dropped ? PINK[kind] * ease(seg(run.t, DROP.drop + 0.3, DROP.end - 1)) : 0
  const labels: Label[] = view === 'l4w'
    ? [3, 11, 19, 37, 55].map(z => ({ id: `r${z}`, at: [cellAt(z)[0] + 1.55, cellAt(z)[1], cellAt(z)[2] + 0.2] as [number, number, number], ax: 0, className: cn('scene-tag -translate-y-1/2', z === 37 && 'key'), children: z === 37 ? <><small>铷 · 预测</small>比钾更剧烈</> : <><small>{cname(z)} · {shells(z).length} 层</small>{fix(radius(z), 3)} nm</> }))
    : [
      { id: 'tr', at: [TROUGH[0], TROUGH[1] - 0.05, TROUGH[2] + 0.95], ax: 0.5, name: true, className: 'scene-name', children: '水槽（滴了酚酞）' },
      ...(dropped && !run.busy && rec.includes(kind) ? [{ id: 'seen', at: [TROUGH[0], TROUGH[1] + 1.2, TROUGH[2]] as [number, number, number], ax: 0.5, className: 'scene-tag key -translate-y-full', children: <><small>{cname(ALKALI[kind].Z)}</small>{LEVEL[ALKALI[kind].level]}</> }] : []),
    ]
  const rank = metallicRank([3, 11, 19])
  return (
    <LabShell title="元素周期律" lessons={LESSONS} current="4" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} autoStep={() => { if (next === 'r') { seeR(); return true } return false }} narration={voiced(NARRATION['4'], VOICE)} actionsLabel="碱金属和水"
      stage={<Scene4 view={view} run={dropped ? { kind, t: run.t } : null} pink={pink} labels={labels} />}
      lesson={<LessonBlock no="4" title="最左边一列" concept="同主族从上到下，金属性增强" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>碱金属元素原子的最外层都只有 1 个电子，化学性质相似：都能和水反应，生成碱和氢气。从锂到铯，核电荷数增加，电子层数增多，原子半径增大，原子核对最外层电子的引力减弱，失电子能力增强，金属性增强。</p>
          <ul className="mt-3 flex flex-col gap-1.5 text-[14px] text-white/80">
            {(['li', 'na', 'k'] as AlkaliKey[]).map(k => <li key={k}>{ALKALI[k].eq}</li>)}
            <li>钠和钾存放在煤油里</li>
          </ul>
          <p className="mt-3 text-[13.5px] text-white/65">金属块画得比“绿豆大”大一些，为了看得清；钾的燃烧按安全的小量表现。墙上的原子模型只画出最外层电子，大小按原子半径的比例。</p>
        </>} />}
      finale={T.finale && <Fin tag="三种碱金属都试过了" big="同主族从上到下，金属性增强">最外层都是 1 个电子，所以性质相似；从锂到钾电子层增多，半径 0.152 → 0.186 → 0.227 nm，最外层那个电子越来越容易失去：和水反应锂较慢、钠剧烈、钾更剧烈。</Fin>}
      panel={
        <Panel className="px-4 py-4">
          <h2 className="text-[12.5px] text-white/55">和水反应</h2>
          <div className="mt-2 flex flex-col gap-1.5">
            {(['li', 'na', 'k'] as AlkaliKey[]).map(k => { const z = ALKALI[k].Z, on = rec.includes(k); return <div key={k} className={cn('rounded-xl px-3 py-2', k === kind ? 'bg-white/14' : 'bg-white/8')}>
              <div className="flex items-baseline justify-between"><span className="text-[15px] font-semibold">{cname(z)} {z} · {shells(z).join('、')}</span><span className="text-[13px] text-white/60 tabular-nums">{view === 'l4w' || T.done.r ? `${fix(radius(z), 3)} nm` : `${shells(z).length} 层`}</span></div>
              <div className="mt-0.5 text-[13.5px] text-white/75">{on ? `${LEVEL[ALKALI[k].level]}：${SEEN[k]}` : '—'}</div>
            </div> })}
          </div>
          {rec.includes(kind) && <p className="mt-3 rounded-xl bg-white/8 px-3 py-2 text-[14px] tabular-nums">{ALKALI[kind].eq}</p>}
          {T.done.r && <p className="mt-3 text-[14px] leading-relaxed text-white/80">金属性由强到弱：{rank.map(z => cname(z)).join(' > ')}</p>}
        </Panel>
      }
      actions={<>
        <LabButton primary={next === 'drop'} pulse={next === 'drop'} onClick={drop} disabled={dropped || view !== 'l4'}>投入水中</LabButton>
        <LabButton pulse={next === 'rec'} onClick={record} disabled={!dropped || run.busy || rec.includes(kind)}>记录</LabButton>
        <LabButton pulse={next === 'r'} onClick={seeR} disabled={rec.length < 3 || view !== 'l4'}>看原子半径</LabButton>
      </>}
      extras={
        <Control label="金属">
          <Segmented label="金属" pulse={next === 'el'} want={next === 'el' ? want : null} value={kind} onChange={k => pick(k as AlkaliKey)} disabled={run.busy || view !== 'l4'} options={(['li', 'na', 'k'] as AlkaliKey[]).map(k => ({ value: k, label: cname(ALKALI[k].Z) }))} />
        </Control>
      }
    />
  )
}
