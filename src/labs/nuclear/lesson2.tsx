// 原子核和核能 · 第 2 课 原子核的衰变：让铀-238 做一次 α 衰变、再做一次 β 衰变，写方程、核对两个守恒；再一路衰变到铅-206，数次数。
import { useRef, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { at } from './layout'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { ALPHA, BETA, CHAIN, PB206, U238, URANIUM_CHAIN, balance, decayCounts, nameOf, type DecayKind } from './physics'
import Scene2, { A_COLOR, B_COLOR, NUC_AT, cellAt } from './scene2'
import { Arrow, Fin, H, Line, N, Plus, useSpace } from './ui'
import { VOICE } from './voice'
import { InRoom, Place } from './world'

const CNT = decayCounts(U238, PB206), LAST = URANIUM_CHAIN.length
const TASKS: Task[] = [
  { id: 'alpha', text: '让铀-238 做一次 α 衰变，看它变成什么', note: '质量数减 4，电荷数减 2，变成钍-234' },
  { id: 'beta', text: '让钍-234 做一次 β 衰变', note: '质量数不变，电荷数加 1，变成镤-234' },
  { id: 'all', text: '一路衰变到稳定，数 α、β 各几次', note: `停在铅-206：α ${CNT.alpha} 次，β ${CNT.beta} 次` },
]
/** 第 i 步的方程：两边的账由 balance 算 */
const eq = (i: number) => { const k = URANIUM_CHAIN[i], p = k === 'alpha' ? ALPHA : BETA; return { k, from: CHAIN[i], to: CHAIN[i + 1], p, b: balance([CHAIN[i]], [CHAIN[i + 1], p]) } }
const sgn = (v: number) => v < 0 ? `(−${-v})` : String(v)

export default function Lesson2() {
  const [step, setStep] = useState(0), [run, setRun] = useState(0), n = useRef(0), [busy, setBusy] = useState(false), auto = useRef(false), [far, setFar] = useState(false)
  const [sel, setSel] = useState<number | null>(null), [wrong, setWrong] = useState(false)
  const T = useTasks('gewu:nuclear:2', TASKS)
  const kick = () => { setBusy(true); setRun(++n.current) }
  const go = (k: DecayKind) => { if (busy || step >= LAST) return; if (URANIUM_CHAIN[step] !== k) { setWrong(true); return } setWrong(false); setSel(null); kick() }
  const all = () => { if (busy || step >= LAST) return; setWrong(false); setSel(null); auto.current = true; setFar(true); kick() }
  const done = () => {
    const s = step + 1; setStep(s)
    T.check(id => id === 'alpha' ? s >= 1 : id === 'beta' ? s >= 2 : s >= LAST)
    if (auto.current && s < LAST) kick(); else { auto.current = false; setBusy(false) }
  }
  const resetAll = () => { auto.current = false; setStep(0); setRun(0); setBusy(false); setFar(false); setSel(null); setWrong(false); T.reset() }
  const task = T.current
  const { hint, next }: { hint: string; next: DecayKind | 'all' | null } = (() => {
    if (wrong) return { hint: '这种核做的是另一种衰变，换一个试试', next: URANIUM_CHAIN[step] }
    if (busy) return { hint: auto.current ? '正在一路衰变，看亮格一步步往左下走…' : URANIUM_CHAIN[step] === 'alpha' ? '放出一个 α 粒子…' : '一个中子变成质子，放出一个电子…', next: null }
    if (!task) return { hint: '可以点图上走过的任意一格，看那一步的方程。', next: null }
    if (step === 0) return { hint: '亮着的是铀-238：让它做一次 α 衰变', next: 'alpha' }
    if (step === 1) return { hint: '现在是钍-234：让它做一次 β 衰变', next: 'beta' }
    return { hint: '两种衰变都看过了：让它一路衰变到稳定', next: 'all' }
  })()
  useSpace(() => { if (next === 'all') all(); else if (next) go(next) })
  const show = sel !== null ? Math.max(0, sel - 1) : step - 1, E = step > 0 ? eq(Math.min(show, step - 1)) : null
  const cur = CHAIN[step], ca = URANIUM_CHAIN.slice(0, step).filter(k => k === 'alpha').length, cb = step - ca, c = cellAt(cur, 0.12)
  const labels: Label[] = [
    { id: 'cur', at: at('l2', c[0], c[1] + 0.13, c[2]), ax: 0.5, className: 'scene-tag key -translate-y-full', children: nameOf(cur) },
    { id: 'nuc', at: at('l2', NUC_AT[0] + (far ? 0.3 : 0.1), NUC_AT[1] + 0.5, NUC_AT[2]), ax: far ? 1 : 0.5, className: 'scene-name -translate-y-full', children: far ? <>{nameOf(cur)} 的核（示意）</> : <>{nameOf(cur)} 的核：{cur.z} 个质子、{cur.a - cur.z} 个中子（示意）</> },
    { id: 'ore', at: at('l2', 2.42, 0.9, 1.25), ax: 0.5, name: true, className: 'scene-name', children: '铀矿石标本' },
  ]
  return (
    <LabShell title={TITLE} lessons={LESSONS} current="2" narration={voiced(NARRATION['2'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="当前的核"
      stage={<Place spot={far ? 'l2w' : 'l2'} labels={labels} light={{ key: 1.15, fill: 1.4, wash: 0.1, rim: 0.8 }} bloom={0.3}><InRoom room="l2"><Scene2 step={step} run={run} dur={auto.current ? 0.85 : 2.6} onDone={done} onPick={i => !busy && setSel(i)} /></InRoom></Place>}
      lesson={<LessonBlock no="2" title="原子核的衰变" concept="衰变前后，质量数和电荷数都守恒" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>原子核放出 α 粒子或 β 粒子，变成另一种原子核，叫作原子核的<b className="text-white">衰变</b>。</p>
          <p className="mt-3">α 衰变：放出一个氦核，质量数减 4，电荷数减 2。</p>
          <p className="mt-3">β 衰变：核里的一个中子变成一个质子和一个电子，电子飞出来。质量数不变，电荷数加 1。这个电子来自原子核，不是核外的电子。</p>
          <p className="mt-3">两种衰变前后，<b className="text-white">质量数守恒、电荷数守恒</b>。质量数守恒不等于质量守恒：第 5 课会看到质量少了一点。</p>
          <p className="mt-3 text-[13.5px] text-white/65">图上只走了主要的一条路，中间有几种核还有别的衰变方式。</p>
        </>} />}
      finale={T.finale && <Fin top={`走了 ${LAST} 步，停在铅-206`} big="衰变前后，质量数和电荷数都守恒" again="看每一步的方程" onAgain={() => T.setFinale(false)}>α 衰变，质量数减 4、电荷数减 2；β 衰变，质量数不变、电荷数加 1，是核里的一个中子变成了质子。铀-238 经过 {CNT.alpha} 次 α 衰变、{CNT.beta} 次 β 衰变，变成稳定的铅-206。</Fin>}
      panel={
        <Glass className="px-4 py-4">
          <div className="flex items-center justify-between"><h2 className="text-[12.5px] text-white/55">当前的核</h2><span className="text-[15px] font-semibold">{nameOf(cur)}</span></div>
          <div className="mt-2 grid grid-cols-2 gap-2"><ParamTile symbol="A" value={String(cur.a)} unit="质量数" /><ParamTile symbol="Z" value={String(cur.z)} unit="电荷数" /></div>
          <H>{E ? (sel !== null ? `第 ${Math.min(show, step - 1) + 1} 步的方程` : '刚才的衰变方程') : '衰变方程'}</H>
          {E ? <div key={`${show}-${step}`} className="hint-in rounded-xl bg-white/8 px-3 py-3">
            <div className="flex items-center justify-center text-[25px]"><N n={E.from} /><Arrow /><N n={E.to} /><Plus /><span style={{ color: E.k === 'alpha' ? A_COLOR : B_COLOR }}><N n={E.p} /></span></div>
            <div className="mt-3 flex justify-between border-t border-white/12 pt-2 text-[14px] tabular-nums"><span className="text-white/60">质量数</span><span>{E.from.a} = {E.to.a} + {E.p.a}<b className="ml-2 text-[#7fe3d4]">{E.b.okA && '相等'}</b></span></div>
            <div className="mt-1 flex justify-between text-[14px] tabular-nums"><span className="text-white/60">电荷数</span><span>{E.from.z} = {E.to.z} + {sgn(E.p.z)}<b className="ml-2 text-[#7fe3d4]">{E.b.okZ && '相等'}</b></span></div>
          </div> : <p className="rounded-xl bg-white/8 px-3 py-3 text-[14px] text-white/55">衰变一次，这里写出方程</p>}
          <H>累计次数</H>
          <div className="grid grid-cols-2 gap-2"><ParamTile symbol={<span style={{ color: A_COLOR }}>α</span>} value={String(ca)} unit="次 α 衰变" /><ParamTile symbol={<span style={{ color: B_COLOR }}>β</span>} value={String(cb)} unit="次 β 衰变" /></div>
          {step === LAST && <><H>只用始末两个核来算</H>
            <Line>α：(238 − 206) ÷ 4 = <b className="text-[#7fe3d4]">{CNT.alpha}</b> 次<br />β：82 − (92 − 2 × {CNT.alpha}) = <b className="text-[#7fe3d4]">{CNT.beta}</b> 次</Line></>}
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'alpha'} pulse={next === 'alpha'} onClick={() => go('alpha')} disabled={busy || step >= LAST}>α 衰变</LabButton>
        <LabButton primary={next === 'beta'} pulse={next === 'beta'} onClick={() => go('beta')} disabled={busy || step >= LAST}>β 衰变</LabButton>
        <LabButton primary={next === 'all'} pulse={next === 'all'} onClick={all} disabled={busy || step >= LAST}>一路衰变到稳定</LabButton>
      </>}
      extras={step > 0 && !busy ? <Control label="走过的步骤"><LabButton onClick={() => setSel(s => { const k = s === null ? step : s; return k <= 1 ? step : k - 1 })}>看上一步</LabButton></Control> : null}
    />
  )
}
