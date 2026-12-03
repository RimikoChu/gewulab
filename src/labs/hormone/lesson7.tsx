// 激素调节和稳态 · 第 7 课 喝一升水以后：喝清水、吃咸的、喝生理盐水、大量出汗，各读一次渗透压的变化、抗利尿激素和尿量。
import { useEffect, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { cn } from '@/lib/utils'
import { useTasks } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { useStory } from './kit'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { DRINKS, RAMP7, T7, urineSum, water, waterAt, type Drink } from './physics'
import Scene7 from './scene7'
import { Ask, Chart, Finale, H, Legend } from './ui'
import { VOICE } from './voice'

const KS = Object.keys(DRINKS) as Drink[]
const pct = (d: number) => d === 0 ? '不变' : `${d > 0 ? '+' : '−'}${Math.abs(d).toFixed(d % 1 ? 1 : 0)}%`
const W = (k: Drink) => water(k), f = (x: number) => x.toFixed(1)
const TASKS: Task[] = [
  { id: 'water', text: '喝 1 L 清水，读抗利尿激素和尿量', note: `渗透压降低，抗利尿激素 ${W('water').adh}，尿量 ${f(W('water').urine)} mL/min` },
  { id: 'salty', text: '吃得很咸，再读一次', note: `渗透压升高，抗利尿激素 ${W('salty').adh}，尿量 ${f(W('salty').urine)} mL/min，还觉得渴` },
  { id: 'saline', text: '喝 1 L 生理盐水，和清水比一比', note: '渗透压不变，抗利尿激素和尿量都不变' },
  { id: 'sweat', text: '大量出汗，看抗利尿激素和醛固酮', note: `抗利尿激素 ${W('sweat').adh}，醛固酮 ${W('sweat').ald}，尿量 ${f(W('sweat').urine)} mL/min` },
  { id: 'where', text: '指出抗利尿激素在哪里分泌、从哪里释放', note: '下丘脑分泌，垂体释放' },
]
const COL: Record<Drink, string> = { water: '#62b6ff', salty: '#ffb04a', saline: '#c9d4d8', sweat: '#ff8fb8' }

export default function Lesson7() {
  const T = useTasks('gewu:hormone:7', TASKS)
  const st = useStory()
  const [kind, setKind] = useState<Drink>('water')
  const [began, setBegan] = useState(false)
  const [zoom, setZoom] = useState(false)
  const [looked, setLooked] = useState(false)
  const [rec, setRec] = useState<Drink[]>([])
  const [ans, setAns] = useState<(number | null)[]>([null, null])
  const [tip, setTip] = useState<string | null>(null)
  const PRE = 9                                              // 前 9 个单位是喝（吃）的动作，后面才是时间（min）
  const t = began ? Math.max(0, st.now - PRE) : 0, v = waterAt(kind, t), sum = urineSum(kind, t), over = began && !st.busy && st.now >= PRE + T7
  const start = () => { if (st.busy) return; setBegan(true); setLooked(false); setZoom(false); st.reset(); st.play(PRE + T7, 7.5) }
  const look = () => { if (!over) return; setZoom(z => !z); setLooked(true) }
  const record = () => { if (!over || rec.includes(kind)) return; setRec([...rec, kind]); setZoom(false); T.check(i => i === kind) }
  const change = (k: Drink) => { if (st.busy) return; setKind(k); setBegan(false); setZoom(false); setLooked(false); st.reset() }
  const asking = KS.every(k => rec.includes(k)) && !T.done.where
  const answer = (q: number, i: number) => { const n = ans.map((a, j) => j === q ? i : a); setAns(n); if (i !== q) { setTip(q === 0 ? '看小图：细胞体在上面的下丘脑，激素是在那里合成、分泌的' : '看小图：轴突一直伸到下面的垂体，激素从那里进血管'); return } if (n[0] === 0 && n[1] === 1) T.check(x => x === 'where') }
  useEffect(() => { if (!tip) return; const x = setTimeout(() => setTip(null), 3800); return () => clearTimeout(x) }, [tip])
  const reset = () => { st.reset(); setKind('water'); setBegan(false); setZoom(false); setLooked(false); setRec([]); setAns([null, null]); setTip(null); T.reset() }
  const pick3d = (i: 0 | 1) => { if (!asking) return; answer(ans[0] === 0 ? 1 : 0, i) }
  useEffect(() => { const on = (e: KeyboardEvent) => { if (e.key === ' ') { if (asking) return; if (!began) start(); else if (over && !looked) look(); else record() } else if (asking && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) answer(ans[0] === 0 ? 1 : 0, e.key === 'ArrowUp' ? 0 : 1); else return; e.preventDefault() }; window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on) })

  const todo = KS.find(k => !rec.includes(k)), D = DRINKS[kind]
  const next: 'kind' | 'start' | 'look' | 'rec' | null = st.busy || !todo ? null : kind !== todo ? 'kind' : !over ? 'start' : !looked ? 'look' : 'rec'
  const auto = () => { if (asking) { answer(ans[0] === 0 ? 1 : 0, ans[0] === 0 ? 1 : 0); return true } return false }
  const hint = tip ?? (T.finale || !T.current ? '渗透压变了，抗利尿激素跟着变，尿量随之增减。'
    : asking ? (ans[0] === 0 ? '它从哪里释放到血液里？' : '最后指一指：抗利尿激素是在哪里分泌的？')
    : st.busy ? (t <= 0 ? `${D.name}…` : t < RAMP7 ? (D.d < 0 ? '渗透压降低，垂体释放的抗利尿激素变少…' : D.d > 0 ? '渗透压升高，垂体释放的抗利尿激素变多…' : '渗透压没有变，抗利尿激素也没有变…') : '看集尿瓶，等满一小时…')
    : next === 'kind' ? `换一种情形：${DRINKS[todo!].name}` : next === 'start' ? (kind === 'water' ? '口干了，一口气喝下 1 L 清水' : kind === 'salty' ? '吃了一碟很咸的菜，不喝水' : kind === 'saline' ? '同样是 1 L，这次喝的是生理盐水' : '跑了很久，出了一身大汗')
    : next === 'look' ? '过了一小时。推近看看集合管的管壁' : kind === 'water' ? '水通道关掉大半，水直接流走。记录' : kind === 'salty' ? '水通道开得多，水被收回血管。记录' : kind === 'saline' ? '和平时一样。记录' : '水收回得多，钠也多收回一些。记录')
  const series = KS.filter(k => rec.includes(k) || (k === kind && began)).map(k => { const end = k === kind && began ? t : T7; return { color: COL[k], faint: k !== kind, pts: Array.from({ length: 41 }, (_, i) => [end * i / 40, waterAt(k, end * i / 40).urine] as [number, number]) } })

  return <LabShell title={TITLE} lessons={LESSONS} current="7" narration={voiced(NARRATION['7'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={reset} hint={hint} actionsLabel="受检者" autoStep={auto}
    stage={<Scene7 kind={kind} adh={v.adh} ald={v.ald} d={v.d} urine={v.urine} sum={sum} raise={began && kind !== 'sweat' && st.now > 0.8 && st.now < PRE - 1 ? 1 : 0} cup={kind === 'sweat' ? 0 : began ? Math.max(0.02, 1 - Math.max(0, st.now - 2.5) / (PRE - 3.5)) : 1} zoom={zoom} picked={[...(ans[0] === 0 ? [0 as const] : []), ...(ans[1] === 1 ? [1 as const] : [])]} onPick={pick3d} />}
    lesson={<LessonBlock no="7" title="喝一升水以后" concept="渗透压升高，抗利尿激素增多，尿量减少" tasks={TASKS} done={T.done} current={T.current?.id}
      theory={<>
        <p>细胞外液渗透压升高，下丘脑的渗透压感受器兴奋：一方面传到大脑皮层，产生渴觉，人主动饮水；另一方面下丘脑分泌、垂体释放的抗利尿激素增多，肾小管和集合管对水的重吸收增强，尿量减少。</p>
        <p className="mt-2">血钠含量降低时，肾上腺皮质分泌的醛固酮增加，促进肾小管和集合管对 Na⁺ 的重吸收。</p>
        <p className="mt-2">喝生理盐水后身体里的液体总量多了，尿量实际上也会慢慢增加，这里的模型只管渗透压这一条路。</p>
      </>} />}
    finale={T.finale && <Finale kicker="四种情形都记完了" title="渗透压升高，抗利尿激素增多，尿量减少" text="下丘脑分泌、垂体释放的抗利尿激素增多，肾小管和集合管重吸收的水增多；同时大脑皮层产生渴觉。渗透压降低时相反。" notes="数值来自示意模型；肾单位和垂体画大了很多倍。" />}
    panel={<Glass className="px-4 py-4">
      <div className="grid grid-cols-2 gap-2">{([['渗透压', pct(Math.round(v.d * 10) / 10), '和平时比'], ['尿量', f(v.urine), 'mL/min'], ['抗利尿激素', v.adh.toFixed(0), '相对值'], ['醛固酮', v.ald.toFixed(0), '相对值']] as const).map(([n, x, u]) => <div key={n} className="rounded-xl bg-white/7 px-3 py-2"><div className="text-[12.5px] text-white/60">{n}</div><div className="mt-0.5 text-[25px] leading-tight font-bold tabular-nums">{x}<span className="ml-1 text-[12px] font-medium text-white/50">{u}</span></div></div>)}</div>
      <H>尿量随时间的变化（模型）· {t.toFixed(0)} min</H>
      <Chart x={[0, 60]} y={[0, 6]} yTicks={[0, 1, 2, 4, 6]} xTicks={[0, 15, 30, 45, 60]} xLabel="min" yLabel="尿量 / (mL/min)" series={series} dots={[[t, v.urine]]} h={138} />
      <Legend items={KS.map(k => [COL[k], DRINKS[k].short])} />
      {asking || T.done.where ? <>
        <Ask q="抗利尿激素在哪里分泌？" options={['下丘脑', '垂体']} right={0} picked={ans[0]} onPick={i => answer(0, i)} pulse={ans[0] !== 0} />
        <Ask q="从哪里释放到血液里？" options={['下丘脑', '垂体']} right={1} picked={ans[1]} onPick={i => answer(1, i)} disabled={ans[0] !== 0} pulse={ans[0] === 0 && ans[1] !== 1} />
      </> : <>
        <H>记录表</H>
        <div className="overflow-hidden rounded-xl bg-white/6 text-[13px] tabular-nums">
          <div className="grid grid-cols-[66px_1fr_1fr_1fr] px-3 py-1.5 text-[11.5px] text-white/50"><span>情形</span><span>渗透压</span><span>抗利尿激素</span><span>尿量</span></div>
          {KS.map(k => { const on = rec.includes(k), w = water(k); return <div key={k} className={cn('grid grid-cols-[66px_1fr_1fr_1fr] border-t border-white/8 px-3 py-1.5', k === kind && 'bg-[#35c7b3]/15')}><b>{DRINKS[k].short}</b><span>{on ? pct(w.d) : '—'}</span><span>{on ? w.adh : '—'}</span><span>{on ? f(w.urine) : '—'}</span></div> })}
        </div>
      </>}
    </Glass>}
    actions={<>
      <LabButton primary={next === 'start'} pulse={next === 'start'} disabled={st.busy || asking} onClick={start}>开始</LabButton>
      <LabButton primary={next === 'look'} pulse={next === 'look'} disabled={!over} onClick={look}>{zoom ? '拉远' : '看集合管'}</LabButton>
      <LabButton primary={next === 'rec'} pulse={next === 'rec'} disabled={!over || rec.includes(kind)} onClick={record}>记录</LabButton>
    </>}
    extras={<Control label="情形">
      <Segmented label="情形" pulse={next === 'kind'} want={todo ?? null} value={kind} disabled={st.busy} onChange={k => change(k as Drink)} options={KS.map(k => ({ value: k, label: DRINKS[k].short }))} />
    </Control>}
  />
}
