// 激素调节和稳态 · 第 2 课 pH 为什么稳得住：往自来水、缓冲液、肝匀浆里滴盐酸、滴氢氧化钠溶液，每 10 滴读一次 pH，比三条曲线。
import { useEffect, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { cn } from '@/lib/utils'
import { useTasks } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { useStory } from './kit'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { DROPS_MAX, PLASMA_PH, STUFFS, ph, phText, type Kind, type Stuff } from './physics'
import Scene2 from './scene2'
import { Ask, Big, Chart, Finale, H, Legend } from './ui'
import { VOICE } from './voice'

type Run = { s: Stuff; k: Kind }
const PLAN: { s: Stuff; k: Kind; task: string }[] = [{ s: 'water', k: 'acid', task: 'water' }, { s: 'buffer', k: 'acid', task: 'buffer' }, { s: 'liver', k: 'acid', task: 'liver' }, { s: 'liver', k: 'base', task: 'liver' }]
const TASKS: Task[] = [
  { id: 'water', text: '往自来水里滴盐酸，10 滴读一次，滴到 30 滴', note: `10 滴就到 ${phText('water', 10, 'acid')}，30 滴是 ${phText('water', 30, 'acid')}` },
  { id: 'buffer', text: '换成缓冲液，同样滴 30 滴盐酸', note: `还有 ${phText('buffer', 30, 'acid')}，几乎没动` },
  { id: 'liver', text: '换成肝匀浆，滴 30 滴盐酸；换一份新的，再滴 30 滴氢氧化钠溶液', note: `滴酸约 ${phText('liver', 30, 'acid')}，滴碱约 ${phText('liver', 30, 'base')}` },
  { id: 'curve', text: '看三条曲线：肝匀浆更像哪一条？', note: '更像缓冲液：肝匀浆里有缓冲物质' },
]
const COL: Record<Stuff, string> = { water: '#62b6ff', buffer: '#7fe3d4', liver: '#ff9d7a' }
const id = (r: Run) => `${r.s}-${r.k}`
const ZERO: Record<Stuff, number> = { water: 0, buffer: 0, liver: 0 }

export default function Lesson2() {
  const T = useTasks('gewu:hormone:2', TASKS)
  const [stuff, setStuff] = useState<Stuff>('water')
  const [kind, setKind] = useState<Kind>('acid')
  const [cup, setCup] = useState<Record<Stuff, { n: number; k: Kind }>>({ water: { n: 0, k: 'acid' }, buffer: { n: 0, k: 'acid' }, liver: { n: 0, k: 'acid' } })
  const [done, setDone] = useState<Record<string, number>>({})      // 每条曲线画到第几滴
  const [pick, setPick] = useState<number | null>(null)
  const [tip, setTip] = useState<string | null>(null)
  const st = useStory()
  const c = cup[stuff], target = c.n + 10, p = st.busy ? Math.min(0.999, st.now) : 0
  const n = st.busy ? c.n + Math.round(10 * Math.min(1, Math.max(0, (p - 0.24) / 0.58))) : c.n
  const value = ph(stuff, n, c.n ? c.k : kind), text = value.toFixed(stuff === 'liver' ? 1 : 2)
  const add = () => {
    if (st.busy) return
    if (c.n && c.k !== kind) { setTip('这一杯滴过另一种溶液了，先换一份新的'); return }
    if (c.n >= DROPS_MAX) { setTip('已经滴了 30 滴，换一份新的再滴'); return }
    setCup(q => ({ ...q, [stuff]: { n: q[stuff].n, k: kind } })); st.reset(); st.play(1, 0.36)
  }
  useEffect(() => {
    if (st.now < 1) return
    const k = `${stuff}-${kind}`, m = { ...done, [k]: Math.max(done[k] ?? 0, target) }
    setCup(q => ({ ...q, [stuff]: { n: target, k: kind } })); setDone(m); st.reset()
    const full = (a: string) => (m[a] ?? 0) >= DROPS_MAX
    T.check(i => i === 'water' ? full('water-acid') : i === 'buffer' ? full('buffer-acid') : i === 'liver' ? full('liver-acid') && full('liver-base') : false)
  }, [st.now])   // eslint-disable-line react-hooks/exhaustive-deps
  const fresh = () => { if (st.busy) return; setCup(q => ({ ...q, [stuff]: { n: 0, k: kind } })) }
  const swap = (k: Kind) => { if (st.busy) return; setKind(k) }
  useEffect(() => { if (!tip) return; const t = setTimeout(() => setTip(null), 3600); return () => clearTimeout(t) }, [tip])
  const answer = (i: number) => { setPick(i); if (i === 1) T.check(t => t === 'curve'); else setTip('自来水那条两头很陡，肝匀浆那条几乎是平的') }
  const reset = () => { st.reset(); setStuff('water'); setKind('acid'); setCup({ water: { n: 0, k: 'acid' }, buffer: { n: 0, k: 'acid' }, liver: { n: 0, k: 'acid' } }); setDone({}); setPick(null); setTip(null); T.reset() }
  useEffect(() => {
    const on = (e: KeyboardEvent) => { const k = e.key.toLowerCase(); if (k === 'a') swap('acid'); else if (k === 'b') swap('base'); else if (k === ' ') add(); else return; e.preventDefault() }
    window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on)
  })

  const todo = PLAN.find(r => (done[id(r)] ?? 0) < DROPS_MAX)
  const dirty = !!todo && todo.s === stuff && c.n > 0 && (c.k !== todo.k || c.n >= DROPS_MAX)
  const next: 'stuff' | 'fresh' | 'kind' | 'add' | null = st.busy || !todo ? null : stuff !== todo.s ? 'stuff' : dirty ? 'fresh' : kind !== todo.k ? 'kind' : 'add'
  const auto = () => { if (next === 'kind') { swap(todo!.k); return true } if (!todo && !st.busy && pick !== 1) { answer(1); return true } return false }
  const solu = kind === 'acid' ? '盐酸' : '氢氧化钠溶液'
  const hint = tip ?? (T.finale || !T.current ? '生物体内有缓冲物质，pH 才稳得住。'
    : st.busy ? `正在滴${solu}，看 pH 计和色带上的指针…`
    : !todo ? '三条曲线画好了。肝匀浆更像哪一条？'
    : next === 'stuff' ? `换成${STUFFS[todo.s].name}` : next === 'fresh' ? '换一份新的肝匀浆' : next === 'kind' ? '再试试碱：换成氢氧化钠溶液'
    : c.n ? `${STUFFS[stuff].name}滴了 ${c.n} 滴${solu}，pH ${text}。再滴 10 滴` : `往${STUFFS[stuff].name}里滴 10 滴${solu}`)
  const series = (Object.keys(STUFFS) as Stuff[]).flatMap(s => (['acid', 'base'] as Kind[]).map(k => ({ color: COL[s], pts: Array.from({ length: Math.floor((done[`${s}-${k}`] ?? 0) / 5) + 1 }, (_, i) => [(k === 'acid' ? -1 : 1) * i * 5, ph(s, i * 5, k)] as [number, number]) })))

  return <LabShell title={TITLE} lessons={LESSONS} current="2" narration={voiced(NARRATION['2'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={reset} hint={hint} actionsLabel="滴加" autoStep={auto}
    stage={<Scene2 stuff={stuff} kind={kind} drops={{ ...ZERO, water: cup.water.n, buffer: cup.buffer.n, liver: cup.liver.n, [stuff]: n }} p={p} value={value} text={text} onBottle={swap} />}
    lesson={<LessonBlock no="2" title="pH 为什么稳得住" concept="内环境的稳态是相对稳定，不是一成不变" tasks={TASKS} done={T.done} current={T.current?.id}
      theory={<>
        <p>血浆里有 HCO₃⁻／H₂CO₃、HPO₄²⁻／H₂PO₄⁻ 等缓冲对，加入少量酸或碱时，pH 变化很小。剧烈运动后乳酸进入血液，血浆 pH 仍在 {PLASMA_PH[0]}–{PLASMA_PH[1]} 之间。</p>
        <p className="mt-2">正常机体通过调节作用，使各个器官、系统协调活动，共同维持内环境的相对稳定状态，叫<b>稳态</b>。神经—体液—免疫调节网络是主要的调节机制。</p>
        <p className="mt-2">调节能力有一定限度：环境变化太剧烈，或者调节功能出了问题，稳态会被破坏。</p>
      </>} />}
    finale={T.finale && <Finale kicker="三条曲线都画完了" title="生物体内有缓冲物质，稳态是相对稳定" text="肝匀浆和缓冲液一样，加入少量酸或碱，pH 变化很小。稳态是相对稳定的，调节能力也有限度。" notes="自来水按纯水计算；肝匀浆的曲线是示意，数值为约数。" />}
    panel={<Glass className="px-4 py-4">
      <div className="grid grid-cols-2"><Big label={`${STUFFS[stuff].name}的 pH`} value={text} /><Big label={`已滴${c.n ? (c.k === 'acid' ? '酸' : '碱') : solu === '盐酸' ? '酸' : '碱'}`} value={n} unit="滴" /></div>
      <H>滴的是（也可以点滴瓶，或按键盘 A、B）</H>
      <div className={cn('grid grid-cols-2 gap-1.5 rounded-xl', next === 'kind' && 'lab-pulse')}>{(['acid', 'base'] as Kind[]).map(k => <button key={k} disabled={st.busy} aria-pressed={kind === k} onClick={() => swap(k)} className={cn('h-11 rounded-xl text-[14px] font-medium', kind === k ? 'bg-white text-[#10151a]' : 'bg-white/10 text-white/80 hover:bg-white/18')}>{k === 'acid' ? '酸 · 盐酸' : '碱 · 氢氧化钠'}</button>)}</div>
      <H>pH 随滴数的变化</H>
      <Chart x={[-30, 30]} y={[2, 12]} yTicks={[2, 4, 7, 10, 12]} xTicks={[-30, -20, -10, 0, 10, 20, 30]} xLabel="← 滴酸　滴数　滴碱 →" yLabel="pH" series={series} dots={[[(c.n && c.k === 'base') || (!c.n && kind === 'base') ? n : -n, value]]} h={178} />
      <Legend items={(Object.keys(STUFFS) as Stuff[]).map(s => [COL[s], STUFFS[s].name])} />
      <Ask q="肝匀浆的曲线更像哪一条？" options={['自来水', '缓冲液']} right={1} picked={pick} onPick={answer} disabled={!!todo} pulse={!todo && pick !== 1} />
    </Glass>}
    actions={<>
      <LabButton primary pulse={next === 'add'} disabled={st.busy} onClick={add}>滴 10 滴</LabButton>
      <LabButton pulse={next === 'fresh'} disabled={st.busy || !c.n} onClick={fresh}>换一份新的</LabButton>
    </>}
    extras={<Control label="材料">
      <Segmented label="材料" pulse={next === 'stuff'} want={todo?.s ?? null} value={stuff} disabled={st.busy} onChange={s => setStuff(s as Stuff)} options={(Object.keys(STUFFS) as Stuff[]).map(k => ({ value: k, label: STUFFS[k].name }))} />
    </Control>}
  />
}
