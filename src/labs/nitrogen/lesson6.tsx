// 氮的旅程 · 第 6 课 多出来的氮流进了湖：选上游怎么施肥，过一个夏天，测水质，看湖底为什么没氧气。
import { useEffect, useRef, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { usePlay } from './kit'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { DEPTH, HECTARES, LIMITS, PLAN, oxygenAt, planOf, type Plan } from './physics'
import Scene6 from './scene6'
import { Row } from './ui'
import { VOICE } from './voice'

const KEYS: Plan[] = ['n300', 'n150', 'buffer'], SHORT: Record<Plan, string> = { n300: '300 千克', n150: '150 千克', buffer: '150 加缓冲带' }
const TASKS: Task[] = [
  { id: 'n300', text: '每公顷施 300 千克，过一个夏天，测水质', note: '进湖 84 吨氮，升高 2.80 mg/L，超过Ⅴ类' },
  { id: 'look', text: '看湖底，氧气去了哪儿', note: '死藻被分解，底层只剩 1 mg/L，鱼浮头' },
  { id: 'n150', text: '换成每公顷 150 千克', note: '进湖 21 吨，升高 0.70 mg/L' },
  { id: 'buffer', text: '再加一条河岸缓冲带', note: '进湖 10.5 吨，升高 0.35 mg/L，水是清的' },
]
/** 湖水的氮升高了多少，对照水质标准的几道线 */
function Scale({ c }: { c: number | null }) {
  const X = (v: number) => 8 + v / 3 * 270
  return <svg viewBox="0 0 290 62" className="w-full"><rect x="8" y="24" width="270" height="14" rx="4" fill="rgb(255 255 255 / 0.1)" />{c !== null && <rect x="8" y="24" width={X(c) - 8} height="14" rx="4" fill={c > 2 ? '#e0704c' : c > 1 ? '#e0b04c' : '#4fb88a'} />}{LIMITS.map(([n, v]) => <g key={n}><line x1={X(v)} x2={X(v)} y1="18" y2="44" stroke="#fff" opacity="0.7" /><text x={X(v)} y="13" textAnchor="middle" fontSize="12" fill="rgb(255 255 255 / 0.75)">{n}类</text><text x={X(v)} y="57" textAnchor="middle" fontSize="11.5" fill="rgb(255 255 255 / 0.55)">{v.toFixed(1)}</text></g>)}</svg>
}
/** 溶解氧随深度的变化：竖着是深度，探头在哪里就点在哪里 */
function Profile({ plan, on, d }: { plan: Plan; on: boolean; d: number }) {
  const X = (o: number) => 40 + o / 12 * 230, Y = (z: number) => 10 + z / DEPTH * 92, pts = Array.from({ length: 31 }, (_, i) => i / 30 * DEPTH), o = (z: number) => (on ? oxygenAt(plan, z) : 9 - 1.5 * z / DEPTH)
  return <svg viewBox="0 0 290 128" className="w-full">{[0, 1, 2, 3].map(z => <g key={z}><line x1="40" x2="270" y1={Y(z)} y2={Y(z)} stroke="rgb(255 255 255 / 0.1)" /><text x="33" y={Y(z) + 4} textAnchor="end" fontSize="12" fill="rgb(255 255 255 / 0.6)">{z} m</text></g>)}{[0, 3, 6, 9, 12].map(v => <text key={v} x={X(v)} y="120" textAnchor="middle" fontSize="12" fill="rgb(255 255 255 / 0.6)">{v}</text>)}<polyline points={pts.map(z => `${X(o(z)).toFixed(1)},${Y(z).toFixed(1)}`).join(' ')} fill="none" stroke="#9fdcff" strokeWidth="2.4" /><circle cx={X(o(d))} cy={Y(d)} r="6" fill="#fff" stroke="#10151a" /></svg>
}

export default function Lesson6() {
  const [plan, setPlan] = useState<Plan>('n300')
  const [tested, setTested] = useState<Plan[]>([])
  const [test, setTest] = useState(false)
  const [look, setLook] = useState(0)
  const [d, setD] = useState(0.5)
  const [say, setSay] = useState<string | null>(null)
  const T = useTasks('gewu:nitrogen:6', TASKS), G = usePlay(9), full = G.k >= 1, P = planOf(plan)
  const timer = useRef(0), tell = (s: string) => { setSay(s); clearTimeout(timer.current); timer.current = window.setTimeout(() => setSay(null), 4200) }
  useEffect(() => () => clearTimeout(timer.current), [])
  const summer = () => { if (G.busy) return; setTest(false); setLook(0); setD(0.5); G.go() }
  const measure = () => { if (G.busy) return; if (!full) { tell('先过一个夏天，再测水质'); return } setTest(true); setTested(t => (t.includes(plan) ? t : [...t, plan])); setTimeout(() => T.check(id => id === plan), 1400) }
  const bottom = () => { if (G.busy) return; if (!full) { tell('先过一个夏天，再看湖底'); return } setLook(1); setD(DEPTH); if (plan === 'n300') setTimeout(() => T.check(id => id === 'look'), 3200) }
  const pick = (k: Plan) => { if (G.busy) return; setPlan(k); setTest(false); setLook(0); setD(0.5); G.set(0) }
  const move = (v: number) => setD(Math.min(DEPTH, Math.max(0, v)))
  const resetAll = () => { setPlan('n300'); setTested([]); setTest(false); setLook(0); setD(0.5); setSay(null); G.set(0); T.reset() }
  const K = useRef({ d, move }); K.current = { d, move }
  useEffect(() => { const on = (e: KeyboardEvent) => { const s = e.key === 'ArrowDown' ? 0.5 : e.key === 'ArrowUp' ? -0.5 : 0; if (!s) return; e.preventDefault(); K.current.move(K.current.d + s) }; window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on) }, [])
  const task = T.current, want: Plan = task?.id === 'n150' ? 'n150' : task?.id === 'buffer' ? 'buffer' : 'n300'
  const { hint, next }: { hint: string; next: 'plan' | 'summer' | 'test' | 'look' | null } = (() => {
    if (!task) return { hint: '都做完了。把探头往下放，看越深氧气越少。', next: null }
    if (G.busy) return { hint: G.k < 0.3 ? '硝酸根顺着河水进了湖…' : G.k < 0.55 ? (plan === 'n300' ? '藻类越长越多，水变绿了…' : '藻类长得不多…') : plan === 'n300' ? '水草照不到光，死藻往下沉…' : '夏天快过去了…', next: null }
    if (plan !== want) return { hint: want === 'n150' ? '要是少施一半呢？换成 150 千克' : want === 'buffer' ? '再加一条河岸缓冲带试试' : '先换回每公顷 300 千克', next: 'plan' }
    if (!full) return { hint: plan === 'n300' ? '上游每公顷施 300 千克。按“过一个夏天”' : '按“过一个夏天”，看湖水还绿不绿', next: 'summer' }
    if (task.id === 'look') return look ? { hint: '看湖底的细菌在干什么…', next: null } : { hint: '鱼都浮上来了。按“看湖底”找原因', next: 'look' }
    return test ? { hint: '水样的结果出来了…', next: null } : { hint: plan === 'n300' ? '水面盖了一层浮沫。按“测水质”' : plan === 'n150' ? '只是有点发绿。按“测水质”' : '水是清的。按“测水质”', next: 'test' }
  })()
  const on = full
  return (
    <LabShell title={TITLE} lessons={LESSONS} current="6" narration={voiced(NARRATION['6'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={say ?? hint} actionsLabel="这片湖"
      stage={<Scene6 plan={plan} k={G.k} d={d} test={test} look={look} onD={move} />}
      lesson={<LessonBlock no="6" title="氮流进了湖" concept="藻疯长，死后分解把氧气耗光" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>田里的氮随雨水和排水进了河湖，来自一大片地方，没有一个固定的排污口，这叫<b className="text-white">面源污染</b>。</p>
          <p className="mt-2">水里氮、磷过多叫<b className="text-white">富营养化</b>。淡水里藻类大量繁殖，叫水华。多数湖里磷也很关键，这里只看氮。</p>
          <p className="mt-2">藻类白天光合作用放氧，表层的氧会高一些；到了夜里只呼吸，氧又掉下来。死藻沉到湖底，<b className="text-white">分解者</b>分解它们要消耗氧气。</p>
          <p className="mt-2">算浓度时假设这些氮都留在湖里、和湖水混匀。溶解氧的数是示意的。</p>
        </>} />}
      finale={T.finale && <><p className="text-[17px] leading-snug font-bold">2000 公顷麦田，每公顷流走 42 千克，一年就是 84 吨氮进了湖</p><p className="mt-1 text-[14px] text-white/70">藻类疯长遮住阳光，死后被分解，把湖底的氧气耗光。少施一半，再留一条缓冲带，进湖的氮只剩八分之一。</p></>}
      panel={
        <Glass className="px-4 py-4">
          <div className="rounded-xl bg-white/8 px-3 py-2 text-center"><div className="text-[12.5px] text-white/60">一年流进湖的氮</div><div className="text-[16px] font-semibold tabular-nums">{HECTARES} 公顷 × {PLAN[plan].loss} kg{PLAN[plan].cut ? ' × ½' : ''}</div><div className="text-[21px] font-bold tabular-nums text-[#ffbf7a]">{G.k > 0 ? `= ${P.t % 1 ? P.t.toFixed(1) : P.t} t` : '= ？'}</div></div>
          <h2 className="mt-3 text-[12.5px] text-white/55">如果都留在湖里，浓度升高多少（mg/L）</h2>
          <Scale c={test ? P.c : null} />
          <Row name="对照水质标准" hot={test}>{test ? `${P.c.toFixed(2)} mg/L，${P.cls}` : '—'}</Row>
          <h2 className="mt-3 text-[12.5px] text-white/55">不同深度的溶解氧（mg/L，示意）</h2>
          <Profile plan={plan} on={on} d={d} />
          <div className="mt-1 grid grid-cols-3 gap-1.5 text-center">{KEYS.map(k => <div key={k} className={`rounded-lg py-1.5 ${k === plan ? 'bg-[#35c7b3]/20' : 'bg-white/7'}`}><div className="text-[12px] text-white/60">{SHORT[k]}</div><div className="text-[15px] font-semibold tabular-nums">{tested.includes(k) ? planOf(k).c.toFixed(2) : '—'}</div></div>)}</div>
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'summer'} pulse={next === 'summer'} onClick={summer} disabled={G.busy}>过一个夏天</LabButton>
        <LabButton primary={next === 'test'} pulse={next === 'test'} onClick={measure} disabled={G.busy}>测水质</LabButton>
        <LabButton primary={next === 'look'} pulse={next === 'look'} onClick={bottom} disabled={G.busy}>看湖底</LabButton>
      </>}
      extras={<Control label="上游每公顷施氮"><Segmented label="上游每公顷施氮" pulse={next === 'plan'} want={want} disabled={G.busy} value={plan} onChange={k => pick(k as Plan)} options={KEYS.map(k => ({ value: k, label: SHORT[k] }))} /></Control>}
    />
  )
}
