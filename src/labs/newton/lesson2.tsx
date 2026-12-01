// 牛顿运动定律 · 第 2 课 加速度和质量：同一条测试轨道（垫块保留），拉力固定 20 N，往车上加配重箱，
// 四种总质量各拉一次；a–m 的四个点连成弯线，把横轴换成 1/m 就排成过原点的直线，斜率就是拉力。
import { useRef, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useSlide, useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { useSpace } from './keys'
import { COL, TRK, type V3 } from './layout'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { LOADS, MASSES, PULL, TRACK, fitOrigin, pullRun, type MassKg } from './physics'
import { RAIL } from './track'
import { TrackRig, type Move, type MoveSpec } from './trackrig'
import { Finale, Plot, Table, num } from './views'
import { VOICE } from './voice'
import { Place } from './world'

const r = (m: number) => pullRun(PULL, m, true)
const TASKS: Task[] = [
  { id: 'm20', text: `空车（${TRACK.cart} kg）用 ${PULL} N 拉一次，记下加速度`, note: `a = ${num(r(20).a)} m/s²` },
  { id: 'more', text: '把总质量加到 40 kg、50 kg、80 kg，各拉一次', note: '车越重，起步越慢：0.50、0.40、0.25 m/s²' },
  { id: 'curve', text: '看 a–m 图：四个点连起来是直线吗', note: '是一条弯线：看不出是不是反比' },
  { id: 'inv', text: '把横轴换成 1/m，读出直线的斜率，和拉力比一比', note: `换成 1/m 后是过原点的直线，斜率 ${PULL} N，正好是拉力` },
]

export default function Lesson2() {
  const T = useTasks('gewu:newton:2', TASKS)
  const [m, setM] = useState<MassKg>(20)
  const [move, setMove] = useState<Move>({ kind: 'idle', id: 0 })
  const ids = useRef(0)
  const [phase, setPhase] = useState<'ready' | 'run' | 'stop' | 'back'>('ready')
  const [read, setRead] = useState<{ ms: number; v: number; a: number } | null>(null)
  const [rows, setRows] = useState<MassKg[]>([])
  const [inv, setInv] = useState(false)
  const k = useSlide(inv ? 1 : 0, 0.8)
  const speed = useRef({ v: 0, s: 0 }).current
  const tag = useRef<V3>([TRK.x0 + RAIL.s0, TRK.top + 0.5, TRK.z]).current
  const busy = phase === 'run' || phase === 'back', cur = r(m), dup = rows.includes(m)
  const go = (s: MoveSpec) => setMove({ ...s, id: ++ids.current })
  const release = () => { if (busy || phase === 'stop' || dup) return; setRead(null); setPhase('run'); go({ kind: 'pull', a: cur.a }) }
  const record = () => {
    if (phase !== 'stop' || !read) return
    const next = [...rows, m]; setRows(next)
    T.check(id => id === 'm20' ? next.includes(20) : id === 'more' || id === 'curve' ? MASSES.every(x => next.includes(x)) : false)
    setPhase('back'); go({ kind: 'back', from: speed.s })
  }
  const toInv = () => { if (rows.length < 4 || busy) return; setInv(true); T.check(id => id === 'inv') }
  const onDone = () => { if (move.kind === 'pull') setPhase('stop'); else if (move.kind === 'back') setPhase('ready') }
  const resetAll = () => { setM(20); setMove({ kind: 'idle', id: 0 }); setPhase('ready'); setRead(null); setRows([]); setInv(false); T.reset() }
  useSpace(() => phase === 'stop' ? record() : release())

  const task = T.current
  const todo: MassKg | null = task?.id === 'm20' ? 20 : task?.id === 'more' ? MASSES.find(x => !rows.includes(x)) ?? null : null
  const next: 'm' | 'go' | 'rec' | 'inv' | null = !task || busy ? null : phase === 'stop' ? 'rec' : task.id === 'inv' ? 'inv' : todo != null && m !== todo ? 'm' : todo != null ? 'go' : null
  const hint = !task ? '力一定时，加速度跟质量成反比。'
    : phase === 'run' ? '小车加速冲过光电门…' : phase === 'back' ? '小车退回出发处…'
    : next === 'rec' ? '读光电门的遮光时间，记录这一组'
    : next === 'inv' ? 'a–m 是弯线。把横轴换成 1/m 再看'
    : next === 'm' ? `往车上加配重，把总质量换成 ${todo} kg`
    : `释放小车：拉力还是 ${PULL} N`

  // 图：横轴在 m 和 1/m 之间渐变（k 从 0 到 1），点跟着滑到新位置
  const X = (mm: number) => (1 - k) * mm / 90 + k * (1 / mm) / 0.06
  const pts = rows.map(x => [X(x), r(x).a] as [number, number])
  const curve = rows.length >= 4 ? Array.from({ length: 40 }, (_, i) => { const mm = 18 + i * 1.8; return [X(mm), PULL / mm] as [number, number] }) : []
  const slope = inv ? fitOrigin(rows.map(x => [1 / x, r(x).a])) : null
  const axis = k < 0.5 ? { ticks: [0, 20, 40, 60, 80].map(v => v / 90), fmt: (v: number) => String(Math.round(v * 90)), label: 'm / kg' } : { ticks: [0, 0.02, 0.04, 0.06].map(v => v / 0.06), fmt: (v: number) => (v * 0.06).toFixed(2), label: '1/m / kg⁻¹' }
  const load = LOADS[m]
  const labels: Label[] = [
    { id: 'cart', at: tag, ax: 0.5, className: 'scene-tag -translate-y-full', children: <><small>总质量</small>{m} kg</> },
    { id: 'gate', at: [TRK.x0 + RAIL.s0 + TRACK.gate, TRK.top + 0.3, TRK.z + RAIL.gauge / 2 + 0.07], ax: 0.5, className: 'scene-tag key -translate-y-full', children: <><small>遮光时间</small>{read ? `${num(read.ms)} ms` : '— ms'}</> },
    { id: 'pull', at: [TRK.x0 + RAIL.drum, TRK.top + 0.42, TRK.z], ax: 0.5, className: 'scene-tag -translate-y-full', children: <><small>拉力</small>{PULL} N</> },
    { id: 'shim', at: [TRK.x0 + 0.15, 0.05, TRK.z + RAIL.gauge / 2 + 0.1], name: true, className: 'scene-name -translate-y-full', children: '垫块没动：阻力已补偿' },
  ]
  return (
    <LabShell title="牛顿运动定律" lessons={LESSONS} current="2" narration={voiced(NARRATION['2'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="测试轨道"
      stage={<Place at="l2" cur={['track']} labels={labels}><TrackRig tilt F={PULL} load={load} move={move} onGate={() => { if (move.kind === 'pull') setRead({ ms: cur.ms, v: cur.v, a: cur.a }) }} onDone={onDone} tag={tag} speed={speed} lit={phase === 'run' && !!read} /></Place>}
      lesson={<LessonBlock no="2" title="加速度和质量" concept="力不变，质量大几倍，加速度就小到几分之一" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p><b className="text-white">控制变量</b>：拉力保持 {PULL} N，只改小车的总质量（车上加 20 kg 和 10 kg 的配重箱）。</p>
          <p className="mt-3"><b className="text-white">为什么要换横轴</b>：a–m 图线是一条弯线，看不出 a 是不是跟 m 成反比。如果 a = F/m，那么 a 跟 1/m 成正比，a–1/m 图线就是过原点的直线，斜率等于 F。</p>
          <p className="mt-3 text-[13.5px] text-white/65">这条轨道的阻力按跟车重成正比处理，所以第 1 课垫好的角度，加了配重以后仍然正好补偿，不用重新垫。</p>
        </>} />}
      finale={T.finale && <Finale kicker="四种质量都测完了" title="力一定时，加速度跟质量成反比" more={`a–m 是曲线，换成 a–1/m 才是过原点的直线，斜率 ${PULL} N 就是拉力；每一组 m × a 都是 ${PULL} N。两课合起来：a 跟 F 成正比、跟 m 成反比。`} />}
      panel={
        <Glass className="px-4 py-4">
          <div className="text-center"><div className="font-formula text-[17px] italic text-white/65">a = v² / (2x)</div>
            <div className="mt-1 text-[42px] leading-none font-bold tracking-tight tabular-nums">{read ? num(read.a) : '—'}<span className="ml-1 text-[15px] font-medium text-white/55">m/s²</span></div></div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <ParamTile symbol="m" value={String(m)} unit="kg · 总质量" />
            <ParamTile symbol="1/m" value={(1 / m).toFixed(m === 80 ? 4 : 3)} unit="kg⁻¹" />
            <ParamTile symbol="Δt" value={read ? num(read.ms) : '—'} unit="ms · 遮光" />
          </div>
          <h2 className="mt-3 text-[12.5px] text-white/55">{inv ? 'a–1/m 图线' : 'a–m 图线'}（F = {PULL} N）</h2>
          <Plot x={{ min: 0, max: 1, ...axis }} y={{ min: 0, max: 1.2, ticks: [0, 0.25, 0.5, 0.75, 1], label: 'a / (m/s²)' }}
            series={[{ pts, color: COL.ok }, ...(curve.length && !inv ? [{ pts: curve, color: COL.ok, line: true, dash: true, width: 1.4 }] : [])]}
            segs={slope ? [{ from: [0, 0], to: [X(17.4), slope / 17.4], color: COL.ok }] : []} />
          {slope && <p className="mt-1.5 text-[13px] text-[#7fe3d4]">斜率 {num(slope, 1)} N，就是拉力</p>}
          {rows.length > 0 && <Table head={['m / kg', '1/m / kg⁻¹', 'a / (m/s²)', 'm × a / N']} rows={rows.map(x => [x, (1 / x).toFixed(x === 80 ? 4 : 3), num(r(x).a), num(x * r(x).a, 0)])} />}
        </Glass>
      }
      actions={<>
        <LabButton primary pulse={next === 'go'} onClick={release} disabled={busy || phase === 'stop' || dup}>释放小车</LabButton>
        <LabButton pulse={next === 'rec'} onClick={record} disabled={phase !== 'stop'}>记录</LabButton>
        <LabButton pulse={next === 'inv'} onClick={toInv} disabled={rows.length < 4 || busy || inv}>换成 1/m</LabButton>
      </>}
      extras={<Control label="总质量"><Segmented label="总质量" pulse={next === 'm'} want={next === 'm' && todo ? String(todo) as `${MassKg}` : null} value={String(m) as `${MassKg}`} disabled={busy || phase === 'stop'} onChange={v => { setM(Number(v) as MassKg); setRead(null) }} options={MASSES.map(x => ({ value: String(x) as `${MassKg}`, label: `${x} kg` }))} /></Control>}
    />
  )
}
