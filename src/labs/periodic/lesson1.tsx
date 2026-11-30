// 元素周期律 · 第 1 课 电子一层层排：墙前西头的原子模型台。
// 选一种元素，把电子装到模型的环上，记下原子结构示意图；到钾的时候先试一次 2、8、9，看第 19 个电子去了哪。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useEffect, useRef, useState } from 'react'
import { Glass as Panel, Control, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import Scene1, { NUCLEUS_TOP, ringLabelAt } from './scene1'
import { LESSONS, goLesson } from './lessons'
import { Fin } from './fin'
import { L1_ELEMENTS, SHELL_NAMES, capacity, cname, shells, validShells, type L1Key } from './physics'
import { cn } from '@/lib/utils'

const TASKS: Task[] = [
  { id: 'na', text: '给钠装电子，记下示意图', note: '钠是 2、8、1：K 层排满 2 个、L 层排满 8 个，剩下 1 个排在 M 层' },
  { id: 'clar', text: '给氯和氩装电子，各记下示意图', note: '氯 2、8、7，氩 2、8、8：氩的最外层是 8 个，是稳定的排法' },
  { id: 'm18', text: '看一看 M 层最多能装几个', note: 'M 层是第 3 层，最多 2 × 3² = 18 个' },
  { id: 'k', text: '给钾装电子：先试试 2、8、9', note: 'M 层做最外层时不能超过 8 个，第 19 个电子只好排到 N 层：2、8、8、1' },
  { id: 'ca', text: '给钙装电子，记下示意图', note: '钙是 2、8、8、2' },
]
const ORDER: L1Key[] = ['na', 'cl', 'ar', 'k', 'ca']

export default function Lesson1() {
  const [el, setEl] = useState<L1Key>('na')
  const [goal, setGoal] = useState(0)          // 要装到几个电子
  const [count, setCount] = useState(0)        // 已经装上几个（一个一个加）
  const [tried, setTried] = useState(false)    // 钾：试过 2、8、9 了
  const [fixed, setFixed] = useState(false)    // 钾：第 19 个电子已经改排到 N 层
  const [rec, setRec] = useState<L1Key[]>([])
  const [info, setInfo] = useState(-1)
  const T = useTasks('gewu:periodic:1', TASKS)
  const Z = L1_ELEMENTS[el]
  const arr = el === 'k' && tried && !fixed ? [2, 8, 9] : shells(Z)
  const bad = (() => { const v = validShells(arr); return v.ok ? -1 : v.layer - 1 })()
  // 电子一个一个吸上去：每 0.16 秒一个
  const timer = useRef(0)
  useEffect(() => {
    if (count >= goal) return
    timer.current = window.setTimeout(() => setCount(c => c + 1), 160)
    return () => clearTimeout(timer.current)
  }, [count, goal])
  const running = count < goal
  const full = count >= Z && !running
  const ready = full && bad < 0
  const settle = useRef(0)
  const [steady, setSteady] = useState(false)   // 最后一个电子到位，停稳了
  useEffect(() => { setSteady(false); if (!full) return; settle.current = window.setTimeout(() => setSteady(true), fixed && el === 'k' ? 1500 : 600); return () => clearTimeout(settle.current) }, [full, arr.join(), el, fixed])

  const pick = (k: L1Key) => { setEl(k); setGoal(0); setCount(0); setTried(false); setFixed(false); setInfo(-1) }
  const fill = () => { if (el === 'k' && tried) { setFixed(true); return } setGoal(Z) }
  const try289 = () => { setTried(true); setFixed(false); setGoal(19) }
  const record = () => {
    if (!ready || !steady || rec.includes(el)) return
    const n = [...rec, el]; setRec(n)
    T.check(id => id === 'na' ? n.includes('na') : id === 'clar' ? n.includes('cl') && n.includes('ar') : id === 'k' ? n.includes('k') : id === 'ca' ? n.includes('ca') : false)
  }
  const seeRing = (L: number) => { setInfo(L); if (L === 2) T.check(id => id === 'm18') }
  const resetAll = () => { pick('na'); setRec([]); T.reset() }

  const task = T.current
  const want: L1Key | null = !task ? null : task.id === 'na' ? 'na' : task.id === 'clar' ? (rec.includes('cl') ? 'ar' : 'cl') : task.id === 'k' ? 'k' : task.id === 'ca' ? 'ca' : null
  const nm = cname(Z)
  const { hint, next }: { hint: string; next: 'el' | 'fill' | 'try' | 'rec' | 'ring' | null } = (() => {
    if (!task) return { hint: '电子先排里层再排外层；第 n 层最多 2n² 个，最外层不超过 8 个。', next: null }
    if (task.id === 'm18') return { hint: 'M 层最多能装几个？点模型上的 M 层看一看', next: 'ring' }
    if (want && el !== want) return { hint: `选“${cname(L1_ELEMENTS[want])}”`, next: 'el' }
    if (running) return { hint: '电子一个个吸到环上…', next: null }
    if (el === 'k' && !tried) return { hint: '钾有 19 个电子。先试试 2、8、9：把第 19 个电子放在 M 层', next: 'try' }
    if (el === 'k' && tried && !fixed && full) return { hint: 'M 层做了最外层，有 9 个电子。再按“装电子”，看这个电子去哪', next: 'fill' }
    if (count < Z) return { hint: `给${nm}的原子模型装上 ${Z} 个电子`, next: 'fill' }
    if (!steady) return { hint: '电子停在各自的层上…', next: null }
    return { hint: `记下${nm}的原子结构示意图`, next: 'rec' }
  })()

  const filledOf = (L: number) => { let left = count; for (let i = 0; i < L; i++) left -= arr[i] ?? 0; return Math.max(0, Math.min(arr[L] ?? 0, left)) }
  const layers = arr.length
  const labels: Label[] = [
    { id: 'z', at: NUCLEUS_TOP, ax: 0.5, className: 'scene-tag key -translate-y-full', children: <><small>核电荷数</small>+{Z}</> },
    ...[0, 1, 2, 3].map(L => ({ id: `r${L}`, at: ringLabelAt(L), ax: 1, className: cn('scene-tag -translate-y-1/2 transition-opacity', L === bad && full ? '!bg-[#ff6b6b] !text-white' : ''), style: { opacity: L < layers || info === L ? 1 : 0.55 }, children: <><small>{SHELL_NAMES[L]} 层 · 最多 {capacity(L + 1)}</small>{L < layers ? filledOf(L) : 0}</> })),
    ...(bad >= 0 && full ? [{ id: 'bad', at: ringLabelAt(3), ax: 1, className: 'scene-tag key translate-y-6 !bg-[#c8372d]', children: '最外层不能超过 8 个' }] : []),
  ]
  const autoStep = () => { if (next === 'ring') { seeRing(2); return true } return false }
  return (
    <LabShell title="元素周期律" lessons={LESSONS} current="1" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} autoStep={autoStep} narration={voiced(NARRATION['1'], VOICE)} actionsLabel="原子模型"
      stage={<Scene1 Z={Z} arr={arr} count={count} bad={full ? bad : -1} info={info} onRing={seeRing} labels={labels} />}
      lesson={<LessonBlock no="1" title="电子一层层排" concept="先排里层，最外层不超过 8 个" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>核外电子是分层排布的。电子层由内向外依次叫 K、L、M、N……层，离核越远，能量越高。电子总是先排在能量低的电子层里，排满了再排下一层。</p>
          <ul className="mt-3 flex flex-col gap-1.5 text-[14px] text-white/80">
            <li>第 n 层最多容纳 2n² 个电子：K 层 2 个，L 层 8 个，M 层 18 个，N 层 32 个</li>
            <li>最外层不超过 8 个（K 层是最外层时不超过 2 个）</li>
            <li>稀有气体的最外层都是 8 个电子（氦是 2 个），这是最稳定的排法</li>
          </ul>
          <p className="mt-3 text-[13.5px] text-white/65">模型上电子画成停在环上的小球，是课本上的原子结构模型，不是电子真实的运动情况；模型只画了四层。</p>
        </>} />}
      finale={T.finale && <Fin tag="五种原子都排好了" big="先排里层再排外层，最外层不超过 8 个">钠 2、8、1，氯 2、8、7，氩 2、8、8，钾 2、8、8、1，钙 2、8、8、2。M 层最多能装 18 个，但它做最外层时只能装 8 个。</Fin>}
      panel={
        <Panel className="px-4 py-4">
          <div className="text-center">
            <div className="text-[13px] text-white/55">{nm}原子 · 各层电子数（由内向外）</div>
            <div className={cn('mt-1 text-[40px] leading-none font-bold tracking-tight tabular-nums', bad >= 0 && full && 'text-[#ff8a8a]')}>{full ? arr.join('、') : count ? `已装 ${count} 个` : '—'}</div>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2">
            <ParamTile symbol="核电荷数" value={`+${Z}`} unit="= 电子数" />
            <ParamTile symbol="电子层数" value={full ? String(layers) : '—'} unit="层" />
            <ParamTile symbol="最外层" value={full ? String(arr[layers - 1]) : '—'} unit={bad >= 0 && full ? '超过 8 个' : '个电子'} />
          </div>
          <h2 className="mt-4 text-[12.5px] text-white/55">每层最多容纳 2n² 个（点一行看这一层）</h2>
          <div className="mt-2 flex flex-col gap-1">
            {[0, 1, 2, 3].map(L => <button key={L} onClick={() => seeRing(L)} className={cn('flex h-9 items-center justify-between rounded-lg px-3 text-[14px]', info === L ? 'bg-white/18' : 'bg-white/8 hover:bg-white/12')}>
              <span>{SHELL_NAMES[L]} 层 · n = {L + 1}</span><span className="tabular-nums text-white/75">2 × {L + 1}² = {capacity(L + 1)}</span>
            </button>)}
          </div>
          {rec.length > 0 && <>
            <h2 className="mt-4 text-[12.5px] text-white/55">记下的示意图</h2>
            <div className="mt-2 flex flex-col gap-1 text-[14px]">{ORDER.filter(k => rec.includes(k)).map(k => <div key={k} className="flex justify-between rounded-lg bg-white/8 px-3 py-1.5"><span>{cname(L1_ELEMENTS[k])} +{L1_ELEMENTS[k]}</span><span className="tabular-nums">{shells(L1_ELEMENTS[k]).join('、')}</span></div>)}</div>
          </>}
        </Panel>
      }
      actions={<>
        <LabButton primary={next === 'fill'} pulse={next === 'fill'} onClick={fill} disabled={running || (full && !(el === 'k' && tried && !fixed))}>装电子</LabButton>
        <LabButton pulse={next === 'rec'} onClick={record} disabled={!ready || !steady || rec.includes(el)}>记下示意图</LabButton>
        <LabButton pulse={next === 'try'} onClick={try289} disabled={el !== 'k' || tried || running}>试试 2、8、9</LabButton>
      </>}
      extras={
        <Control label="元素">
          <Segmented label="元素" pulse={next === 'el'} want={next === 'el' ? want : null} value={el} onChange={k => pick(k as L1Key)} disabled={running} options={ORDER.map(k => ({ value: k, label: cname(L1_ELEMENTS[k]) }))} />
        </Control>
      }
    />
  )
}
