// 氮的旅程 · 第 4 课 氨变硝酸，工厂和细菌：硝酸车间三步，土壤里的细菌两步，都把 −3 价的氮氧化到 +5 价；淹水没了氧气，硝化就停。
import { useEffect, useRef, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { usePlay, useRun } from './kit'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { SOIL, WORKS, acidFromAmmonia, ammoniaForAN, electrons, nitrify, vText, valence, type Species } from './physics'
import Scene4 from './scene4'
import { Eq, Ladder, Row } from './ui'
import { VOICE } from './voice'

const TASKS: Task[] = [
  { id: 'works', text: '在硝酸车间走三步', note: '−3 → +2 → +4 → +5，一共失去 8 个电子' },
  { id: 'make', text: '算一算 1 吨氨能做多少硝酸', note: '最多 3.71 吨' },
  { id: 'soil', text: '到土壤里，看细菌走两步', note: '−3 → +3 → +5，常温，靠酶' },
  { id: 'wet', text: '把田淹上水', note: '硝化停了。硝化细菌要氧气' },
]
const NAMES: Record<string, [string, string]> = { NH3: ['NH₃', '#35c7b3'], NO: ['NO', '#eef2f4'], NO2: ['NO₂', '#c8643a'], HNO3: ['HNO₃', '#ff9a3c'], NH4: ['NH₄⁺', '#35c7b3'], 'NO2-': ['NO₂⁻', '#e8d27a'], NO3: ['NO₃⁻', '#ff9a3c'] }
const WHAT: Record<string, string> = { NH3: '氨，和空气一起进氧化炉', NO: '一氧化氮，无色，从网下面出来', NO2: '二氧化氮，红棕色，在冷却器里', HNO3: '硝酸，从吸收塔底流出去', NH4: '铵根，化肥和腐烂的东西给的', 'NO2-': '亚硝酸根，第一类细菌做出来的', NO3: '硝酸根，庄稼能吸收，也容易随水走' }
const AN = ammoniaForAN(80)

export default function Lesson4() {
  const [at, setAt] = useState<'works' | 'soil'>('works')
  const [n1, setN1] = useState(0)
  const [n2, setN2] = useState(0)
  const [make, setMake] = useState(false)
  const [flood, setFlood] = useState(false)
  const [pick, setPick] = useState<number | null>(null)
  const [say, setSay] = useState<string | null>(null)
  const T = useTasks('gewu:nitrogen:4', TASKS)
  const P1 = usePlay(4.5, () => { if (n1 === 3) T.check(id => id === 'works') }), P2 = usePlay(4.5, () => { if (n2 === 2) T.check(id => id === 'soil') })
  const wet = useRun(flood ? 1 : 0, 3), moving = wet > 0 && wet < 1, busy = P1.busy || P2.busy || moving
  const s = n1 === 0 ? 0 : n1 - 1 + (P1.busy ? P1.k : 1), g = n2 === 0 ? 0 : n2 - 1 + (P2.busy ? P2.k : 1)
  const steps = at === 'works' ? WORKS : SOIL, n = at === 'works' ? n1 : n2, cur = steps[Math.max(0, n - 1)], nodes: Species[] = [steps[0].from, ...steps.map(x => x.to)]
  const timer = useRef(0), tell = (t: string) => { setSay(t); clearTimeout(timer.current); timer.current = window.setTimeout(() => setSay(null), 4200) }
  useEffect(() => () => clearTimeout(timer.current), [])
  useEffect(() => { if (flood && wet >= 1) T.check(id => id === 'wet') }, [flood, wet >= 1])   // eslint-disable-line react-hooks/exhaustive-deps
  const step = () => {
    if (busy) return
    setPick(null)
    if (at === 'works') { setN1(n1 >= 3 ? 1 : n1 + 1); P1.go() } else { if (!nitrify(!flood)) { tell('没有氧气，硝化细菌不干活。先按“排水”'); return } setN2(n2 >= 2 ? 1 : n2 + 1); P2.go() }
  }
  const calc = () => { if (at === 'soil') { tell('产量是工厂的事，这里看细菌怎么做'); return } if (n1 < 3) { tell('先走完三步，再算产量'); return } setMake(true); setTimeout(() => T.check(id => id === 'make'), 900) }
  const floodIt = () => { if (busy) return; if (at !== 'soil') { tell('这是工厂。换到“土壤里”再淹水'); return } setFlood(!flood) }
  const go = (k: 'works' | 'soil') => { if (busy) return; setAt(k); setPick(null) }
  const resetAll = () => { setAt('works'); setN1(0); setN2(0); setMake(false); setFlood(false); setPick(null); setSay(null); P1.set(0); P2.set(0); T.reset() }
  const K = useRef({ n, pick }); K.current = { n, pick }
  useEffect(() => { const on = (e: KeyboardEvent) => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return; e.preventDefault(); const { n, pick } = K.current; setPick(Math.min(n, Math.max(0, (pick ?? (d > 0 ? -1 : n + 1)) + d))) }; window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on) }, [])
  const task = T.current
  const { hint, next }: { hint: string; next: 'at' | 'step' | 'make' | 'flood' | null } = (() => {
    if (!task) return { hint: '都做完了。点台阶上的一个点，看它是什么。', next: null }
    if (P1.busy) return { hint: ['', '氨和空气穿过发红的网…', '一氧化氮冷下来，遇到空气…', '二氧化氮进塔，水从上面淋下来…'][n1], next: null }
    if (P2.busy) return { hint: ['', '第一类细菌在氧化铵根…', '第二类细菌接着氧化…'][n2], next: null }
    if (moving) return { hint: flood ? '水正灌进土壤的孔隙…' : '水正退下去…', next: null }
    if (task.id === 'works') return at !== 'works' ? { hint: '先换到“硝酸车间”', next: 'at' } : { hint: n1 === 0 ? '按“走下一步”，让氨穿过催化剂网' : n1 === 1 ? '得到一氧化氮。再按“走下一步”' : '变成了红棕色的二氧化氮。再走一步', next: 'step' }
    if (task.id === 'make') return at !== 'works' ? { hint: '先换到“硝酸车间”', next: 'at' } : { hint: '三步走完了，按“算产量”', next: 'make' }
    if (at !== 'soil') return { hint: '换到“土壤里”，看细菌怎么做同一件事', next: 'at' }
    if (task.id === 'soil') return flood ? { hint: '先按“排水”，让空气回到土里', next: 'flood' } : { hint: n2 === 0 ? '按“走下一步”，铵根先变成亚硝酸根' : '再走一步，变成硝酸根', next: 'step' }
    return { hint: '按“淹水”，看没了氧气会怎样', next: 'flood' }
  })()
  const total = electrons(steps[0].from, nodes[Math.max(0, n)])
  return (
    <LabShell title={TITLE} lessons={LESSONS} current="4" narration={voiced(NARRATION['4'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={say ?? hint} actionsLabel="氧化"
      stage={<Scene4 at={at} s={s} g={g} wet={wet} make={make} />}
      lesson={<LessonBlock no="4" title="氨变硝酸" concept="从 −3 价到 +5 价，氮失去 8 个电子" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>工厂把氨和空气混在一起，通过灼热的催化剂网，这叫<b className="text-white">氨的催化氧化</b>，是制硝酸的第一步。</p>
          <p className="mt-2">吸收塔里放出的一氧化氮送回去再氧化，所以氮最终都能变成硝酸。</p>
          <p className="mt-2">土壤里的<b className="text-white">硝化细菌</b>也把氨氧化成硝酸。它利用放出的能量，把二氧化碳合成有机物，这叫<b className="text-white">化能合成作用</b>。</p>
          <p className="mt-2">两处都要氧气。田里长期淹水，硝化作用就弱。</p>
        </>} />}
      finale={T.finale && <><p className="text-[17px] leading-snug font-bold">工厂三步，细菌两步，都把 −3 价的氮氧化到 +5 价，每个氮原子失去 8 个电子</p><p className="mt-1 text-[14px] text-white/70">工厂靠烧红的催化剂网，细菌在常温下靠酶，还从中得到能量。两处都少不了氧气。</p></>}
      panel={
        <Glass className="px-4 py-4">
          <div className="flex items-center justify-between text-[13px] text-white/60"><span>{at === 'works' ? '硝酸车间' : '麦田的土壤里'}</span><span>{n ? `第 ${n} 步` : '还没开始'}</span></div>
          <div className="mt-1.5 flex h-[54px] items-center justify-center rounded-xl bg-white/8">{n ? <Eq l={cur.l} r={cur.r} over={cur.over} /> : <span className="font-formula text-[20px] text-white/50">{NAMES[steps[0].from][0]} ⟶ ？</span>}</div>
          <div className="mt-2"><Ladder steps={steps} at={n} pick={pick} onPick={setPick} names={NAMES} /></div>
          {pick !== null && pick <= n ? <div className="rounded-lg bg-[#35c7b3]/20 px-2.5 py-1.5 text-[13.5px]"><b>{NAMES[nodes[pick]][0]}</b>，{vText(valence(nodes[pick]))} 价：{WHAT[nodes[pick]]}</div> : <Row name="一共失去">{total} 个电子</Row>}
          {at === 'works' ? <div className="mt-1.5 flex flex-col gap-1"><Row name="1 t 氨最多得到" hot={make}>{make ? `${acidFromAmmonia(1).toFixed(2)} t 硝酸` : '—'}</Row><Row name="做 80 t 硝酸铵">{make ? `要 ${AN.total} t 氨` : '—'}</Row><Row name="其中先做成硝酸">{make ? `${AN.toAcid} t 氨` : '—'}</Row></div>
            : <div className="mt-1.5 flex flex-col gap-1"><Row name="温度">20 ℃，靠酶</Row><Row name="氧气">{wet > 0.5 ? '没有' : '有'}</Row><Row name="硝化作用" hot={wet > 0.5}>{nitrify(wet < 0.5) ? (n2 ? '在进行' : '—') : '停止'}</Row></div>}
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'step'} pulse={next === 'step'} onClick={step} disabled={busy}>走下一步</LabButton>
        <LabButton primary={next === 'make'} pulse={next === 'make'} onClick={calc} disabled={busy}>算产量</LabButton>
        <LabButton primary={next === 'flood'} pulse={next === 'flood'} onClick={floodIt} disabled={busy}>{flood ? '排水' : '淹水'}</LabButton>
      </>}
      extras={<Control label="在哪儿"><Segmented label="在哪儿" pulse={next === 'at'} want={task?.id === 'works' || task?.id === 'make' ? 'works' : 'soil'} disabled={busy} value={at} onChange={k => go(k as 'works' | 'soil')} options={[{ value: 'works', label: '硝酸车间' }, { value: 'soil', label: '土壤里' }]} /></Control>}
    />
  )
}
