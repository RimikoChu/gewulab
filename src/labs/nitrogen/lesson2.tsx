// 氮的旅程 · 第 2 课 雷雨发庄稼（样板课）：往一氧化氮里通氧气、倒扣进水槽、再通氧气，然后测两份雨水的 pH。
import { useEffect, useRef, useState } from 'react'
import { Glass, LabButton, LabShell, LessonBlock, type Task } from '@/components/lab/lab-shell'
import { useTasks } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { usePlay } from './kit'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { PH, TUBE, afterO2, no2Water, o2Needed, o2ToNO2 } from './physics'
import Scene2 from './scene2'
import { Eq, Route, Row } from './ui'
import { VOICE } from './voice'

const TASKS: Task[] = [
  { id: 'gas', text: '往一氧化氮里通入氧气', note: '无色变红棕色，氮从 +2 价到 +4 价' },
  { id: 'sink', text: '把试管倒扣进水槽', note: '水进来 20 mL，剩 10 mL 无色气体，石蕊变红' },
  { id: 'last', text: '再通入氧气，直到水充满试管', note: '用了 7.5 mL 氧气，氮全部变成硝酸，+5 价' },
  { id: 'rain', text: '到棚外测两份雨水的 pH', note: '田野 5.6，工厂下风向 4.5' },
]
const NEED1 = o2ToNO2(TUBE), LEFT = no2Water(TUBE).no, NEED2 = o2Needed(LEFT), MAX2 = 10

export default function Lesson2() {
  const [v1, setV1] = useState(0)
  const [v2, setV2] = useState(0)
  const [rain, setRain] = useState(false)
  const [rx, setRx] = useState(0)
  const [say, setSay] = useState<string | null>(null)
  const [auto, setAuto] = useState<null | 1 | 2>(null)
  const T = useTasks('gewu:nitrogen:2', TASKS)
  const S = usePlay(9, () => T.check(id => id === 'sink')), M = usePlay(4.5, () => T.check(id => id === 'rain'))
  const sunk = S.k >= 1, step = S.k === 0 ? 'gas' : sunk ? (v2 > 0 ? 'last' : 'sink') : 'sink', busy = auto !== null || S.busy || M.busy
  const left = afterO2(LEFT, v2), gas = sunk ? left.no + left.o2 : TUBE - no2Water(TUBE).water * Math.max(0, (S.k - 0.4) / 0.6)
  const timer = useRef(0), tell = (s: string) => { setSay(s); clearTimeout(timer.current); timer.current = window.setTimeout(() => setSay(null), 4200) }
  useEffect(() => () => clearTimeout(timer.current), [])
  // 按钮通气：匀速推活塞，推到刚好够
  useEffect(() => {
    if (!auto) return
    let raf = 0, last = performance.now(); const to = auto === 1 ? NEED1 : NEED2, sp = auto === 1 ? 4.2 : 1.7
    const f = (n: number) => { const d = Math.min(0.05, Math.max(0, n - last) / 1000) * sp; last = n; let done = false; (auto === 1 ? setV1 : setV2)(v => { const x = Math.min(to, v + d); done = x >= to; return x }); setRx(1); if (done) { setAuto(null) } else raf = requestAnimationFrame(f) }
    raf = requestAnimationFrame(f); return () => cancelAnimationFrame(raf)
  }, [auto])
  useEffect(() => { if (v1 >= NEED1 && S.k === 0) T.check(id => id === 'gas') }, [v1 >= NEED1])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (sunk && v2 >= NEED2 && !auto) { const t = setTimeout(() => T.check(id => id === 'last'), 700); return () => clearTimeout(t) } }, [v2 >= NEED2, sunk, auto])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!rx || auto) return; const t = setTimeout(() => setRx(0), 900); return () => clearTimeout(t) }, [rx, auto, v1, v2])
  /** 活塞推到总共用了 used mL（拖动和键盘共用）：推进去的收不回来 */
  const push = (used: number) => {
    if (busy || rain) return
    if (S.k === 0) { if (used > NEED1) tell('氧气够了，颜色不再变深'); const v = Math.min(NEED1, Math.max(v1, used)); if (v > v1) { setV1(v); setRx(1) } }
    else if (sunk) { const v = Math.min(MAX2, Math.max(v2, used - NEED1)); if (v > v2) { setV2(v); setRx(1) } }
  }
  const settle = () => { if (S.k === 0 && v1 > 0 && v1 < NEED1) tell('还有一些一氧化氮没变色，再通一点氧气'); if (sunk && v2 > 0) { if (v2 < NEED2) tell('还剩一些一氧化氮，再通一点氧气'); else if (v2 > NEED2) tell('氧气通多了，多出来的留在上面') } }
  const P = useRef({ push, settle, used: 0 }); P.current = { push, settle, used: v1 + v2 }
  useEffect(() => { const on = (e: KeyboardEvent) => { if (e.key === 'ArrowDown') { e.preventDefault(); P.current.push(P.current.used + 0.5); P.current.settle() } }; window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on) }, [])
  const blow = () => { if (busy) return; setSay(null); if (S.k === 0) setAuto(1); else if (sunk) setAuto(2) }
  const sinkIt = () => { if (busy) return; if (v1 < NEED1) { tell('先通入氧气，等气体全变成红棕色'); return } S.go() }
  const rainIt = () => { if (busy) return; setRain(true); setTimeout(() => M.go(), 1800) }
  const resetAll = () => { setV1(0); setV2(0); setRain(false); setAuto(null); setRx(0); setSay(null); S.set(0); M.set(0); T.reset() }
  const task = T.current
  const { hint, next }: { hint: string; next: 'blow' | 'sink' | 'rain' | null } = (() => {
    if (!task) return { hint: '都做完了。硝酸随雨水落进土里，就是庄稼能吸收的硝酸盐。', next: null }
    if (auto === 1) return { hint: '氧气进去了，看气体的颜色…', next: null }
    if (auto === 2) return { hint: '氧气从水下进去，看水面…', next: null }
    if (S.busy) return { hint: '水正沿着试管往上爬…', next: null }
    if (M.busy || rain) return { hint: '把 pH 计插进两份雨水里…', next: null }
    if (task.id === 'gas') return { hint: '按“通入氧气”，也可以往下拖注射器的活塞', next: 'blow' }
    if (task.id === 'sink') return { hint: '按“倒扣进水槽”，塞子在水下拔掉', next: 'sink' }
    if (task.id === 'last' && sunk && v2 >= NEED2) return { hint: '气体没了，水升到顶了…', next: null }
    if (task.id === 'last') return { hint: '上面剩的是一氧化氮，再按“通入氧气”', next: 'blow' }
    return { hint: '氮全变成了硝酸。去棚外测测雨水', next: 'rain' }
  })()
  const phase = step === 'gas' ? (v1 >= NEED1 ? 2 : 1) : step === 'sink' ? 3 : 4
  const lit = ['air', 'no', ...(phase >= 2 ? ['no2'] : []), ...(phase >= 3 && S.k > 0.5 ? ['no3'] : [])]
  return (
    <LabShell title={TITLE} lessons={LESSONS} current="2" narration={voiced(NARRATION['2'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={say ?? hint} actionsLabel="实验"
      stage={<Scene2 v1={v1} sink={S.k} v2={v2} step={step} rx={rx} rain={rain} meter={M.k} onO2={push} onEnd={settle} />}
      lesson={<LessonBlock no="2" title="雷雨发庄稼" concept="一氧化氮遇氧气变红棕，溶进水成硝酸" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>闪电造出的<b className="text-white">一氧化氮</b>没有颜色。它一遇到空气里的氧气就变成红棕色的<b className="text-white">二氧化氮</b>。</p>
          <p className="mt-2">二氧化氮溶进水里，生成硝酸，同时放出三分之一的一氧化氮。再有氧气，剩下的也会变成硝酸。</p>
          <p className="mt-2">正常的雨水溶有二氧化碳，pH 约 5.6。pH 小于 <b className="text-white">5.6</b> 的降水叫酸雨，汽车和电厂排出的氮氧化物是原因之一。</p>
          <p className="mt-2">这两种气体都有毒，真做这个实验要在通风橱里，由老师操作。</p>
        </>} />}
      finale={T.finale && <><p className="text-[17px] leading-snug font-bold">一氧化氮遇氧气变成二氧化氮，溶进水生成硝酸；氧气够，氮就全变成硝酸</p><p className="mt-1 text-[14px] text-white/70">硝酸随雨落进土里，成了庄稼能吸收的硝酸盐。氮氧化物排得太多，雨就成了酸雨。</p></>}
      panel={
        <Glass className="px-4 py-4">
          <div className="flex h-[54px] items-center justify-center rounded-xl bg-white/8">{phase <= 2 ? <Eq l="2NO + O₂" r="2NO₂" /> : phase === 3 ? <Eq l="3NO₂ + H₂O" r="2HNO₃ + NO" /> : <Eq l="4NO + 3O₂ + 2H₂O" r="4HNO₃" />}</div>
          <div className="mt-2.5 flex flex-col gap-1">
            <Row name="试管里的气体">{gas.toFixed(1)} mL</Row>
            <Row name="进来的水">{(TUBE - gas).toFixed(1)} mL</Row>
            <Row name="先通的氧气">{v1.toFixed(1)} mL</Row>
            <Row name="后通的氧气" hot={step === 'last'}>{v2 > 0 ? `${v2.toFixed(1)} mL` : '—'}</Row>
          </div>
          <h2 className="mt-3.5 mb-1.5 text-[12.5px] text-white/55">雨水的 pH（小于 {PH.limit} 是酸雨）</h2>
          <div className="grid grid-cols-2 gap-1.5 text-center">{([['田野', PH.field, '#9fd06a'], ['工厂下风向', PH.works, '#f0875a']] as const).map(([n, v, c]) => <div key={n} className="rounded-lg bg-white/7 py-1.5"><div className="text-[12.5px] text-white/60">{n}</div><div className="text-[21px] font-bold tabular-nums" style={{ color: M.k > 0.9 ? c : undefined }}>{M.k > 0.9 ? v.toFixed(1) : '—'}</div></div>)}</div>
          <div className="mt-3.5"><Route lit={lit} now={phase === 1 ? 'no' : phase === 2 ? 'no2' : S.k > 0.5 ? 'no3' : 'no2'} /></div>
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'blow'} pulse={next === 'blow'} onClick={blow} disabled={busy || rain || (S.k === 0 ? v1 >= NEED1 : v2 >= NEED2)}>通入氧气</LabButton>
        <LabButton primary={next === 'sink'} pulse={next === 'sink'} onClick={sinkIt} disabled={busy || rain || S.k > 0}>倒扣进水槽</LabButton>
        <LabButton primary={next === 'rain'} pulse={next === 'rain'} onClick={rainIt} disabled={busy || rain || !T.done.last}>测雨水</LabButton>
      </>}
      extras={null}
    />
  )
}
