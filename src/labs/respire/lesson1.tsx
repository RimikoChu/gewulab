// 酶和细胞呼吸 · 第 1 课 酶让反应快起来：四支试管各装 2 mL 过氧化氢溶液，1 号不处理、2 号水浴加热、3 号滴氯化铁、4 号滴肝脏研磨液，
// 比气泡，再用卫生香比放出的氧气；最后在变量卡上选出自变量和因变量。
import { useEffect, useState } from 'react'
import { Glass, LabButton, LabShell, LessonBlock, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { useRun, useTick, type V3 } from './kit'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { TREAT, VARS, bubbles, type Tube } from './physics'
import { Bench1, mouth, tubeAt } from './scene1'
import { Choice, Finale, H, Legend, Row } from './ui'
import { VOICE } from './voice'
import { BZ, M, Place, ST, TOP } from './world'

const TASKS: Task[] = [
  { id: 'ctrl', text: '看一眼 1 号试管：常温下几乎不冒泡，它是对照组', note: '1 号不做处理，用来和其他三支比' },
  { id: 'heat', text: '把 2 号放进 90 ℃ 水浴，看气泡', note: '加热后冒出少量小气泡' },
  { id: 'drip', text: '3 号滴氯化铁溶液、4 号滴肝脏研磨液，比一比哪支冒得多', note: '4 号的气泡又多又快，泡沫涌了上来' },
  { id: 'splint', text: '把卫生香放到 3 号、4 号上方，看哪支烧得更旺', note: '4 号上方的卫生香猛烈复燃：放出的氧气最多' },
  { id: 'vars', text: '在变量卡上选出自变量和因变量', note: '自变量是对过氧化氢的处理，因变量是过氧化氢分解的快慢' },
]
const O: V3 = [ST.l1, TOP, BZ + 0.75]
const at = (p: V3, dy = 0): V3 => [O[0] + p[0], O[1] + p[1] + dy, O[2] + p[2]]

/** 活化能示意图：三座高低不同的“坡”，一个小球翻过去 */
function Slopes() {
  const [t, setT] = useState(0)
  useEffect(() => { const k = setInterval(() => setT(c => c + 0.012), 40); return () => clearInterval(k) }, [])
  const W = 290, Hh = 132, curves = [{ h: 84, c: '#9aa3a8', n: '没有催化剂' }, { h: 58, c: '#e0b25a', n: '无机催化剂' }, { h: 32, c: '#35c7b3', n: '酶' }]
  const step = (x: number) => { const k = Math.min(1, Math.max(0, (x - 0.38) / 0.3)); return k * k * (3 - 2 * k) }
  const y = (x: number, h: number) => 98 + 18 * step(x) - Math.exp(-(((x - 0.5) / 0.13) ** 2)) * h
  const X = (x: number) => 26 + x * (W - 40)
  const bx = (t % 1)
  return <svg viewBox={`0 0 ${W} ${Hh}`} className="w-full">
    <line x1={22} y1={6} x2={22} y2={118} stroke="rgba(255,255,255,0.35)" /><text x={13} y={64} fontSize="11" fill="rgba(255,255,255,0.65)" textAnchor="middle" transform="rotate(-90 13 64)">能量</text>
    <text x={30} y={98} fontSize="10.5" fill="rgba(255,255,255,0.6)">反应物</text><text x={W - 12} y={122} fontSize="10.5" fill="rgba(255,255,255,0.6)" textAnchor="end">生成物</text>
    {curves.map((c, i) => <g key={i}>
      <path d={Array.from({ length: 61 }, (_, k) => k / 60).map((x, k) => `${k ? 'L' : 'M'}${X(x).toFixed(1)},${y(x, c.h).toFixed(1)}`).join(' ')} fill="none" stroke={c.c} strokeWidth={2.2} />
      
    </g>)}
    <circle cx={X(bx)} cy={y(bx, 32) - 5} r={4.5} fill="#ffe9a8" />
  </svg>
}

export default function Lesson1() {
  const [heated, setHeated] = useState(false), [dripped, setDripped] = useState(false), [splinted, setSplinted] = useState(false)
  const [iv, setIv] = useState<number | null>(null), [dv, setDv] = useState<number | null>(null)
  const [sel, setSel] = useState<Tube | null>(null)
  const T = useTasks('gewu:respire:1', TASKS)
  const heat = useRun(3200, () => { setHeated(true); T.check(id => id === 'heat' || id === 'ctrl') })
  const drip = useRun(4600, () => { setDripped(true); T.check(id => id === 'drip') })
  const splint = useRun(5200, () => { setSplinted(true); T.check(id => id === 'splint') })
  const busy = heat.busy || drip.busy || splint.busy
  useTick(busy, 120)
  useEffect(() => { if (iv === VARS.iv.answer && dv === VARS.dv.answer) T.check(id => id === 'vars') }, [iv, dv])   // eslint-disable-line react-hooks/exhaustive-deps
  const pick = (t: Tube) => { setSel(t); if (t === 1) T.check(id => id === 'ctrl') }
  useEffect(() => {
    const on = (e: KeyboardEvent) => { const k = Number(e.key); if (k >= 1 && k <= 4) pick(k as Tube) }
    window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on)
  })
  const resetAll = () => { heat.stop(); drip.stop(); splint.stop(); setHeated(false); setDripped(false); setSplinted(false); setIv(null); setDv(null); setSel(null); T.reset() }

  const task = T.current
  const { hint, next }: { hint: string; next: 'heat' | 'drip' | 'splint' | 'vars' | null } = (() => {
    if (!task) return { hint: '酶降低活化能的作用比无机催化剂更显著。', next: null }
    if (heat.busy) return { hint: '2 号放进水浴，酒精灯在加热…', next: null }
    if (drip.busy) return { hint: '正在滴加…', next: null }
    if (splint.busy) return { hint: '卫生香伸到试管口上方…', next: null }
    if (!heated) return { hint: '1 号什么都不加，留着做对照。先给 2 号加热', next: 'heat' }
    if (!dripped) return { hint: '加热只冒出一点气泡。给 3 号滴氯化铁，4 号滴肝脏研磨液', next: 'drip' }
    if (!splinted) return { hint: '哪一支放出的氧气多？放一根卫生香比一比', next: 'splint' }
    return { hint: '这个实验的自变量和因变量各是什么？', next: 'vars' }
  })()
  const autoStep = () => {
    if (next !== 'vars') return false
    if (iv !== VARS.iv.answer) { setIv(VARS.iv.answer); return true }
    if (dv !== VARS.dv.answer) { setDv(VARS.dv.answer); return true }
    return false
  }

  const state = (t: Tube) => t === 1 ? true : t === 2 ? heated : dripped
  const focus: Tube | null = heat.busy || (heated && !dripped) ? 2 : drip.busy || (dripped && !splinted) ? 4 : sel
  const sp = splint.busy ? (splint.p.current < 0.5 ? 3 : 4) : null
  const labels: Label[] = [
    ...(focus ? [{ id: 'f', at: at(tubeAt(focus), focus === 2 && heated ? 0.03 * M : -0.02 * M), ax: 0.5, className: 'scene-tag key translate-y-2', children: <><small>{focus} 号</small>{state(focus) ? `${bubbles(focus).name}气泡` : '还没处理'}</> }] : []),
    ...(sp || splinted ? [{ id: 's', at: at(mouth(sp ?? 4), 0.07 * M), ax: 0, className: 'scene-tag key translate-x-6', children: <><small>{sp ?? 4} 号上方的卫生香</small>{splint.busy && splint.p.current % 0.5 < 0.3 ? '…' : bubbles(sp ?? 4).splint}</> }] : []),
    { id: 'n1', at: at([-0.17 * M, 0.31 * M, 0]), ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '水浴（约 90 ℃）' },
    { id: 'n2', at: at([0.19 * M, 0.12 * M, 0]), ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '滴瓶' },
  ]
  return (
    <LabShell title={TITLE} lessons={LESSONS} current="1" narration={voiced(NARRATION['1'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="四支试管" autoStep={autoStep}
      stage={<Place at="l1" labels={labels}><group position={O}>
        <Bench1 run={{ heat: heat.p, drip: drip.p, splint: splint.p }} heated={heated} dripped={dripped} splinted={splinted} sel={sel} onPick={pick} />
      </group></Place>}
      lesson={<LessonBlock no="1" title="酶让反应快起来" concept="酶能降低化学反应的活化能" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>过氧化氢在常温下分解得很慢。<b className="text-white">加热</b>是给过氧化氢分子提供能量，使更多分子达到容易发生反应的活跃状态；<b className="text-white">Fe³⁺ 和过氧化氢酶</b>都是催化剂，它们不提供能量，而是降低化学反应的活化能。</p>
          <p className="mt-2">分子从常态转变为容易发生化学反应的活跃状态所需要的能量，叫活化能。同无机催化剂相比，酶降低活化能的作用更显著，因而催化效率更高。</p>
          <p className="mt-2">实验中人为改变的变量叫自变量（对过氧化氢的处理），随自变量变化的叫因变量（过氧化氢分解的快慢），其余可能影响结果的叫无关变量（溶液的量、温度等），要保持相同。1 号是对照组，2、3、4 号是实验组。</p>
          <p className="mt-2">伤口上涂过氧化氢溶液会冒泡：人体细胞里也有过氧化氢酶。</p>
        </>} />}
      finale={T.finale && <Finale kicker="四支试管比完了" title="加热给分子提供了能量；催化剂降低了反应的活化能" text="和无机催化剂相比，酶降低活化能的作用更显著，催化效率更高。" notes="每支试管 3% 的过氧化氢溶液 2 mL；氯化铁溶液 3.5%、肝脏研磨液 20%，各 2 滴。活化能的坡是示意，不按数值画。" />}
      panel={
        <Glass className="px-4 py-4">
          <H>四支试管（各 2 mL 过氧化氢溶液）</H>
          <div className="flex flex-col gap-1.5">
            {([1, 2, 3, 4] as Tube[]).map(t => <button key={t} onClick={() => pick(t)} className="text-left"><Row name={`${t} 号`} on={sel === t || focus === t} seen={state(t)} text={<>{TREAT[t]}<span className="text-white/55"> · </span>{state(t) ? `${bubbles(t).name}气泡` : '—'}{t >= 3 && splinted ? <span className="text-[#ffe9a8]"> · 卫生香{bubbles(t).splint}</span> : null}</>} /></button>)}
          </div>
          <H>活化能（示意）</H>
          <Slopes />
          <Legend items={[{ color: '#9aa3a8', name: '没有催化剂' }, { color: '#e0b25a', name: '无机催化剂' }, { color: '#35c7b3', name: '酶' }]} />
          {splinted && <><H>变量卡</H>
          <div className="flex flex-col gap-3">
            <Choice q={VARS.iv.q} options={VARS.iv.options} answer={VARS.iv.answer} picked={iv} onPick={setIv} disabled={!splinted} wrongHint="想一想：实验里是哪一样被人为改变了？" />
            <Choice q={VARS.dv.q} options={VARS.dv.options} answer={VARS.dv.answer} picked={dv} onPick={setDv} disabled={!splinted} wrongHint="想一想：比的是哪一样随着处理不同而不同？" />
          </div></>}
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'heat'} pulse={next === 'heat'} disabled={heated || busy} onClick={() => heat.start()}>水浴加热 2 号</LabButton>
        <LabButton primary={next === 'drip'} pulse={next === 'drip'} disabled={!heated || dripped || busy} onClick={() => drip.start()}>给 3、4 号滴加</LabButton>
        <LabButton primary={next === 'splint'} pulse={next === 'splint'} disabled={!dripped || splinted || busy} onClick={() => splint.start()}>放卫生香</LabButton>
      </>}
      extras={null}
    />
  )
}
