// 牛顿运动定律 · 第 1 课 加速度和力：调试间的测试轨道上，同一辆穿梭车用 10、20、30、40 N 各拉一次，
// 光电门记下遮光时间，算出加速度，画 a–F 图线；先垫高轨道补偿阻力，最后撤掉垫块再拉两次，看图线还过不过原点。
import { useRef, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { useSpace } from './keys'
import { COL, TRK, type V3 } from './layout'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { FORCES, RISE, TRACK, fitOrigin, fitSlope, pullRun, type ForceN } from './physics'
import { RAIL } from './track'
import { TrackRig, type Move, type MoveSpec } from './trackrig'
import { Finale, Plot, Table, num } from './views'
import { VOICE } from './voice'
import { Place } from './world'

const M = TRACK.cart
const r = (F: number, tilt: boolean) => pullRun(F, M, tilt)
const TASKS: Task[] = [
  { id: 'tilt', text: '把轨道一端垫高，轻推小车，看它匀速滑下', note: `垫高 ${RISE.toFixed(0)} mm：重力沿轨道的分力正好抵掉 ${TRACK.f} N 的阻力` },
  { id: 'f10', text: '用 10 N 拉一次，记下遮光时间和加速度', note: `遮光 ${num(r(10, true).ms)} ms，v = ${num(r(10, true).v)} m/s，a = ${num(r(10, true).a)} m/s²` },
  { id: 'fall', text: '换 20、30、40 N 各拉一次，连成 a–F 图线，读出斜率', note: `四个点在一条过原点的直线上，斜率 0.050，倒数正好是 ${M} kg` },
  { id: 'raw', text: '撤掉垫块，用 10 N 和 40 N 再各拉一次：图线还过原点吗', note: `不过原点了：直线和横轴交在 ${TRACK.f} N，就是阻力` },
]
type Rec = { F: ForceN; tilt: boolean }
const key = (x: Rec) => `${x.tilt ? 'c' : 'r'}${x.F}`

export default function Lesson1() {
  const T = useTasks('gewu:newton:1', TASKS)
  const [tilt, setTilt] = useState(false)
  const [F, setF] = useState<ForceN>(10)
  const [move, setMove] = useState<Move>({ kind: 'idle', id: 0 })
  const ids = useRef(0)
  const [phase, setPhase] = useState<'ready' | 'shim' | 'push' | 'run' | 'stop' | 'back'>('ready')
  const [read, setRead] = useState<{ ms: number; v: number; a: number } | null>(null)
  const [rows, setRows] = useState<Rec[]>([])
  const [info, setInfo] = useState(false)
  const speed = useRef({ v: 0, s: 0 }).current
  const tag = useRef<V3>([TRK.x0 + RAIL.s0, TRK.top + 0.42, TRK.z]).current
  const busy = phase === 'shim' || phase === 'push' || phase === 'run' || phase === 'back'
  const cur = r(F, tilt), dup = rows.some(x => key(x) === key({ F, tilt }))

  const go = (m: MoveSpec) => setMove({ ...m, id: ++ids.current })
  const toggleShim = () => {
    if (busy || phase === 'stop') return
    const on = !tilt; setTilt(on); setRead(null); setPhase('shim')
    setTimeout(() => { if (on) { setPhase('push'); go({ kind: 'push' }) } else setPhase('ready') }, 1300)
  }
  const release = () => { if (busy || phase === 'stop' || dup) return; setRead(null); setPhase('run'); go({ kind: 'pull', a: cur.a }) }
  const record = () => {
    if (phase !== 'stop' || !read) return
    const next = [...rows, { F, tilt }]; setRows(next)
    T.check(id => id === 'f10' ? next.some(x => x.tilt && x.F === 10) : id === 'fall' ? [20, 30, 40].every(f => next.some(x => x.tilt && x.F === f)) && next.some(x => x.tilt && x.F === 10) : id === 'raw' ? [10, 40].every(f => next.some(x => !x.tilt && x.F === f)) : false)
    setPhase('back'); go({ kind: 'back', from: speed.s })
  }
  const onDone = () => {
    if (move.kind === 'push') { T.check(id => id === 'tilt'); setPhase('back'); go({ kind: 'back', from: speed.s }) }
    else if (move.kind === 'pull') setPhase('stop')
    else if (move.kind === 'back') setPhase('ready')
  }
  const onGate = () => { if (move.kind === 'pull') setRead({ ms: cur.ms, v: cur.v, a: cur.a }) }
  const resetAll = () => { setTilt(false); setF(10); setMove({ kind: 'idle', id: 0 }); setPhase('ready'); setRead(null); setRows([]); setInfo(false); T.reset() }
  useSpace(() => phase === 'stop' ? record() : release())

  // 下一步
  const task = T.current
  const wantTilt = task?.id === 'tilt' ? true : task?.id === 'raw' ? false : tilt
  const todo: ForceN | null = !task ? null : task.id === 'f10' ? 10 : task.id === 'fall' ? ([20, 30, 40] as ForceN[]).find(f => !rows.some(x => x.tilt && x.F === f)) ?? null
    : task.id === 'raw' ? ([10, 40] as ForceN[]).find(f => !rows.some(x => !x.tilt && x.F === f)) ?? null : null
  const next: 'shim' | 'F' | 'go' | 'rec' | null = !task || busy ? null : phase === 'stop' ? 'rec' : wantTilt !== tilt ? 'shim' : todo != null && F !== todo ? 'F' : todo != null ? 'go' : null
  const hint = !task ? '质量一定时，加速度跟合力成正比。'
    : phase === 'shim' ? (tilt ? '正在垫垫片…' : '正在撤掉垫片…')
    : phase === 'push' ? '轻推一下：看小车是不是匀速滑下去'
    : phase === 'run' ? '小车加速冲过光电门…'
    : phase === 'back' ? '小车退回出发处…'
    : next === 'rec' ? `读遮光时间，记录这一组（${F} N${tilt ? '' : '，没补偿'}）`
    : next === 'shim' ? (tilt ? '撤掉垫块，不再补偿阻力' : '先把轨道起点一端垫高，补偿阻力')
    : next === 'F' ? `把拉力换成 ${todo} N${tilt ? '' : '（没补偿阻力）'}`
    : `释放小车：卷线器用 ${F} N 拉它${tilt ? '' : '（没补偿阻力）'}`

  const comp = rows.filter(x => x.tilt).map(x => [x.F, r(x.F, true).a] as [number, number])
  const raw = rows.filter(x => !x.tilt).map(x => [x.F, r(x.F, false).a] as [number, number])
  const k = comp.length >= 4 ? fitOrigin(comp) : null, line = raw.length >= 2 ? fitSlope(raw) : null
  const labels: Label[] = [
    { id: 'cart', at: tag, ax: 0.5, className: 'scene-tag -translate-y-full', children: <><small>{phase === 'push' ? '轻推后' : '小车'} · {M} kg</small>{phase === 'push' ? `v = ${num(0.4)} m/s` : read ? `a = ${num(read.a)} m/s²` : `F = ${F} N`}</> },
    { id: 'gate', at: [TRK.x0 + RAIL.s0 + TRACK.gate, TRK.top + 0.32, TRK.z + RAIL.gauge / 2 + 0.07], ax: 0.5, className: 'scene-tag key -translate-y-full', children: <><small>光电门 · 遮光时间</small>{read ? `${num(read.ms)} ms` : '— ms'}</> },
    { id: 'shim', at: [TRK.x0 + 0.15, 0.05, TRK.z + RAIL.gauge / 2 + 0.1], className: 'scene-name -translate-y-full', style: { opacity: tilt ? 1 : 0, transition: 'opacity .4s' }, children: `垫高 ${RISE.toFixed(0)} mm` },
    { id: 'info', at: [TRK.x0 + RAIL.s0 + TRACK.gate + 0.06, TRK.top - 0.1, TRK.z + RAIL.gauge / 2 + 0.1], className: 'scene-name', style: { opacity: info ? 1 : 0, transition: 'opacity .3s' }, children: `离出发处 ${num(TRACK.gate)} m · 遮光条宽 ${(TRACK.flag * 100).toFixed(1)} cm` },
    { id: 'winch', at: [TRK.x0 + RAIL.drum + 0.1, TRK.top + 0.42, TRK.z], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '电动卷线器（恒定拉力）' },
  ]
  return (
    <LabShell title="牛顿运动定律" lessons={LESSONS} current="1" narration={voiced(NARRATION['1'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="测试轨道"
      stage={<Place at="l1" cur={['track']} labels={labels}><TrackRig tilt={tilt} F={F} move={move} onGate={onGate} onDone={onDone} onClickGate={() => setInfo(i => !i)} tag={tag} speed={speed} lit={phase === 'run' && !!read} /></Place>}
      lesson={<LessonBlock no="1" title="加速度和力" concept="质量不变，力大几倍，加速度就大几倍" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p><b className="text-white">控制变量</b>：小车质量保持 {M} kg 不变，只改拉力，看加速度怎样变。</p>
          <p className="mt-3"><b className="text-white">怎样测加速度</b>：遮光条宽 d = {(TRACK.flag * 100).toFixed(1)} cm，挡光时间 Δt，过光电门的速度 v = d/Δt；小车从静止出发走了 x = {num(TRACK.gate)} m，由 v² = 2ax 得 a = v²/(2x)。</p>
          <p className="mt-3"><b className="text-white">补偿阻力</b>：轨道有 {TRACK.f} N 的阻力，拉力就不等于合力。把起点一端垫高，让重力沿轨道的分力正好抵掉阻力：轻推一下小车能匀速滑下，就垫好了。这时拉力就是合力。</p>
          <p className="mt-3 text-[13.5px] text-white/65">不补偿时，合力 = F − {TRACK.f} N，a–F 图线整体右移，和横轴交在 {TRACK.f} N。</p>
        </>} />}
      finale={T.finale && <Finale kicker="四组补偿、两组不补偿都测完了" title="质量一定时，加速度跟合力成正比，a–F 图线是过原点的直线，斜率是质量的倒数" more={`斜率 0.050 m/(s²·N)，倒数 ${M} kg。不补偿阻力，拉力就不是合力，图线和横轴交在 ${TRACK.f} N，不过原点。`} />}
      panel={
        <Glass className="px-4 py-4">
          <div className="text-center"><div className="font-formula text-[17px] italic text-white/65">a = v² / (2x)，v = d / Δt</div>
            <div className="mt-1 text-[42px] leading-none font-bold tracking-tight tabular-nums">{read ? num(read.a) : '—'}<span className="ml-1 text-[15px] font-medium text-white/55">m/s²</span></div></div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <ParamTile symbol="F" value={String(F)} unit="N · 拉力" />
            <ParamTile symbol="Δt" value={read ? num(read.ms) : '—'} unit="ms · 遮光" />
            <ParamTile symbol="v" value={read ? num(read.v) : '—'} unit="m/s" />
          </div>
          <p className="mt-2 text-[12.5px] text-white/55">器材：m = {M} kg，x = {num(TRACK.gate)} m，d = {(TRACK.flag * 100).toFixed(1)} cm，{tilt ? '阻力已补偿' : '没有补偿阻力'}</p>
          <h2 className="mt-3 text-[12.5px] text-white/55">a–F 图线</h2>
          <Plot x={{ min: 0, max: 45, ticks: [0, 10, 20, 30, 40], label: 'F / N' }} y={{ min: 0, max: 2.2, ticks: [0, 0.5, 1, 1.5, 2], label: 'a / (m/s²)' }}
            series={[{ pts: comp, color: COL.ok }, { pts: raw, color: COL.warn }]}
            segs={[...(k ? [{ from: [0, 0] as [number, number], to: [44, 44 * k] as [number, number], color: COL.ok }] : []), ...(line ? [{ from: [-line.b / line.k, 0] as [number, number], to: [44, line.k * 44 + line.b] as [number, number], color: COL.warn, dash: true }] : [])]} />
          {k && <p className="mt-1.5 text-[13px] text-[#7fe3d4]">斜率 {(k).toFixed(3)} m/(s²·N)，倒数 {num(1 / k, 0)} kg</p>}
          {line && <p className="mt-1 text-[13px] text-[#ff9a7a]">没补偿：和横轴交在 {num(-line.b / line.k, 0)} N</p>}
          {rows.length > 0 && <Table head={['', 'F / N', 'Δt / ms', 'a / (m/s²)']} rows={rows.map(x => [x.tilt ? '补偿' : '不补偿', x.F, num(r(x.F, x.tilt).ms), num(r(x.F, x.tilt).a)])} />}
        </Glass>
      }
      actions={<>
        <LabButton pulse={next === 'shim'} onClick={toggleShim} disabled={busy || phase === 'stop'}>{tilt ? '撤掉垫块' : '垫高轨道'}</LabButton>
        <LabButton primary pulse={next === 'go'} onClick={release} disabled={busy || phase === 'stop' || dup}>释放小车</LabButton>
        <LabButton pulse={next === 'rec'} onClick={record} disabled={phase !== 'stop'}>记录</LabButton>
      </>}
      extras={<Control label="拉力"><Segmented label="拉力" pulse={next === 'F'} want={next === 'F' ? todo ? String(todo) as `${ForceN}` : null : null} value={String(F) as `${ForceN}`} disabled={busy || phase === 'stop'} onChange={v => { setF(Number(v) as ForceN); setRead(null) }} options={FORCES.map(f => ({ value: String(f) as `${ForceN}`, label: `${f} N` }))} /></Control>}
    />
  )
}
