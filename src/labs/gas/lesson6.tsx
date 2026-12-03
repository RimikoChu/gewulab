// 气体和热力学定律 · 第 6 课 压一压，热一热（热力学第一定律）：机房试验台上的一只试验气缸，起始 2.4 L、1.0 × 10⁵ Pa、300 K。
// 用四种办法改变它：套保温套快速压缩、泡在水槽里缓慢压缩、锁住活塞加热、套保温套快速拉出。每次记 W、Q、ΔU，都满足 ΔU = Q + W。
import { useEffect, useRef, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { useKeys } from './keys'
import { COL } from './layout'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { CYL, heatCap, process, processAt, type ProcKey } from './physics'
import { PumpRoom, TEST, perL6, type Jacket } from './station6'
import { Ledger, Plot, Table, num, p5, signed } from './views'
import { VOICE } from './voice'
import { Place } from './world'

const KEYS: ProcKey[] = ['fast', 'slow', 'lock', 'pull']
const NAME: Record<ProcKey, string> = { fast: '快速压缩', slow: '缓慢压缩', lock: '锁住加热', pull: '快速拉出' }
const JACKET: Record<ProcKey, Jacket> = { fast: 'insul', slow: 'water', lock: 'heat', pull: 'insul' }
const DUR: Record<ProcKey, number> = { fast: 1.4, slow: 4.5, lock: 3.2, pull: 1.4 }
const P = Object.fromEntries(KEYS.map(k => [k, process(k)])) as Record<ProcKey, ReturnType<typeof process>>
const TASKS: Task[] = [
  { id: 'fast', text: '快速压缩（保温）：外界做功 300 J，内能增加了多少，温度升到多少', note: `内能增加 300 J，温度升到 ${num(P.fast.T, 0)} K：来不及散热，功全变成了内能` },
  { id: 'slow', text: '缓慢压缩到同样的体积（不保温）：做了多少功，这些功去了哪里', note: `做功 ${num(P.slow.W, 0)} J，放热 ${num(-P.slow.Q, 0)} J：温度不变，功变成热散到水里` },
  { id: 'lock', text: '锁住活塞加热 200 J：谁做了功？内能增加多少', note: '没有做功（W = 0），吸热 200 J，内能增加 200 J，温度升到 400 K' },
  { id: 'pull', text: '快速拉出（保温），气体对外做功 100 J：没有放热，温度为什么降了', note: `W = −100 J，Q = 0，内能减少 100 J，温度降到 ${num(P.pull.T, 0)} K` },
]
const START: Record<ProcKey, string> = {
  fast: '按“开始”：套着保温套，快速把活塞推进去',
  slow: '按“开始”：泡在水槽里，慢慢把活塞推进去（也可以往左拖红色手柄）',
  lock: '按“开始”：锁住活塞，用加热套给气体加热 200 J',
  pull: '按“开始”：套着保温套，快速把活塞拉出来',
}

export default function Lesson6() {
  const [proc, setProc] = useState<ProcKey>('fast')
  const [s, setS] = useState(0)                      // 过程进行到哪了（0–1）
  const [run, setRun] = useState(false)
  const [rows, setRows] = useState<ProcKey[]>([])
  const T = useTasks('gewu:gas:6', TASKS)
  const raf = useRef(0)
  useEffect(() => {
    if (!run) return
    let last = performance.now()
    const f = (now: number) => { const dt = Math.min(0.05, Math.max(0, now - last) / 1000); last = now; setS(x => { const y = Math.min(1, x + dt / DUR[proc]); if (y >= 1) setRun(false); return y }); raf.current = requestAnimationFrame(f) }
    raf.current = requestAnimationFrame(f); return () => cancelAnimationFrame(raf.current)
  }, [run, proc])
  const st = processAt(proc, s), end = P[proc], done = s >= 1, dup = rows.includes(proc)
  const start = () => { if (run || done) return; setRun(true) }
  const record = () => { if (!done || dup) return; const next = [...rows, proc]; setRows(next); T.check(id => next.includes(id as ProcKey)) }
  const pick = (k: ProcKey) => { if (run) return; cancelAnimationFrame(raf.current); setProc(k); setS(0) }
  const drag = (dx: number) => { if (proc !== 'slow' || run || done) return; setS(x => Math.min(1, Math.max(0, x + dx / 260))) }
  const resetAll = () => { cancelAnimationFrame(raf.current); setRun(false); setProc('fast'); setS(0); setRows([]); T.reset() }
  useKeys({ space: () => done ? record() : start() })

  const task = T.current, want = task?.id as ProcKey | undefined
  const { hint, next }: { hint: string; next: 'proc' | 'start' | 'record' | null } = (() => {
    if (!task || !want) return { hint: '四个过程都满足 ΔU = Q + W。', next: null }
    if (proc !== want && !(done && !dup)) return { hint: `把过程换成“${NAME[want]}”`, next: 'proc' }
    if (run) return { hint: `${NAME[proc]}中…`, next: null }
    if (!done) return { hint: START[proc], next: 'start' }
    if (!dup) return { hint: `按“记录”：${NAME[proc]}做完了，把 Q、W、ΔU 记下来`, next: 'record' }
    return { hint: `把过程换成“${NAME[want]}”`, next: 'proc' }
  })()

  const C = heatCap(CYL.p, CYL.V, CYL.T), dU = C * (st.T - CYL.T)
  const curve = (k: ProcKey, to = 1) => Array.from({ length: 30 }, (_, i) => { const q = processAt(k, i / 29 * to); return [q.V, q.p / 1e5] as [number, number] })
  const PC: Record<ProcKey, string> = { fast: COL.hot, slow: COL.V, lock: '#ff6b6b', pull: COL.cold }
  const heatIn = run || (proc === 'slow' && s > 0 && !done) ? (proc === 'lock' ? 1 : proc === 'slow' ? -1 : 0) : 0
  const push = run || (proc === 'slow' && s > 0 && !done) ? (proc === 'pull' ? -1 : proc === 'lock' ? 0 : 1) : 0
  const px = TEST.head + st.V * perL6
  const labels: Label[] = [
    { id: 'T', at: [TEST.x + TEST.head + 0.12, TEST.y + TEST.r + 0.11, TEST.z], ax: 0.5, className: 'scene-tag key -translate-y-full', children: <><small>温度</small>{num(st.T, 0)} K</> },
    { id: 'V', at: [TEST.x + (TEST.head + px) / 2, TEST.y - TEST.r - 0.03, TEST.z + 0.08], ax: 0.5, className: 'scene-tag', children: <><small>V</small>{num(st.V, 2)} L</> },
    { id: 'p', at: [TEST.x + TEST.head - 0.17, TEST.y + 0.22, TEST.z], ax: 1, className: 'scene-tag -translate-y-1/2', children: <><small>p</small>{p5(st.p, 2)} × 10⁵ Pa</> },
    { id: 'W', at: [TEST.x + px + 0.55, TEST.y + 0.1, TEST.z], ax: 0.5, className: 'scene-tag -translate-y-full transition-opacity', style: { opacity: Math.abs(st.W) > 0.5 ? 1 : 0 }, children: <><small>外界做功 W</small>{signed(st.W)} J</> },
    { id: 'Q', at: [TEST.x + TEST.head + TEST.len / 2, TEST.y + TEST.r + 0.24, TEST.z], ax: 0.5, className: 'scene-tag -translate-y-full transition-opacity', style: { opacity: Math.abs(st.Q) > 0.5 ? 1 : 0 }, children: <><small>{st.Q >= 0 ? '吸热 Q' : '放热 Q'}</small>{signed(st.Q)} J</> },
    { id: 'nJ', at: [TEST.x + TEST.head + 0.05, TEST.y - TEST.r - 0.08, TEST.z + 0.1], ax: 1, name: true, className: 'scene-name', children: { insul: '保温套', water: '水槽 · 300 K', heat: '加热套' }[JACKET[proc]] },
  ]
  return (
    <LabShell title="气体和热力学定律" lessons={LESSONS} current="6" narration={voiced(NARRATION['6'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="试验气缸"
      stage={<Place at="l6" cur="pump" labels={labels}><PumpRoom V={st.V} T={st.T} p={st.p / 1e5} jacket={JACKET[proc]} lock={proc === 'lock'} heatIn={heatIn} push={push} frost={proc === 'pull' ? s * 0.9 : 0} onDrag={drag} /></Place>}
      lesson={<LessonBlock no="6" title="压一压，热一热" concept="内能的变化 = 吸的热 + 外界做的功" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>做功和热传递都能改变物体的内能。一个热力学系统的内能变化量等于外界向它传递的热量与外界对它所做的功的和：<b className="text-white">ΔU = Q + W</b>，这就是热力学第一定律。</p>
          <p className="mt-3">符号：外界对气体做功，W 取正；气体对外界做功，W 取负。气体吸热，Q 取正；放热，Q 取负。一定质量的理想气体，内能只跟温度有关。</p>
          <p className="mt-3 text-[13.5px] text-white/65">课本没有要求：这只气缸里的空气按双原子分子算，温度每变 1 K 内能变 {num(C, 1)} J（(5/2) pV/T）；快速压缩和拉出按绝热过程（TV⁰·⁴ 不变）算末态，缓慢压缩的功用 pV ln(V₁/V₂) 算。</p>
        </>} />}
      finale={T.finale && <div>
        <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">四个过程都记完了</p>
        <p className="mt-1 text-[19px] leading-snug font-bold">四个过程都满足 ΔU = Q + W</p>
        <p className="mt-1.5 text-[14px] leading-relaxed text-white/70">快速压缩来不及散热，300 J 的功全变成内能，温度升到 450 K；慢慢压，功变成热散走了，温度不变。气体对外做功又没有吸热，内能减少，温度降到 250 K。</p>
      </div>}
      panel={
        <Glass className="px-4 py-4">
          <div className="flex items-baseline justify-between"><span className="text-[13px] text-white/60">{NAME[proc]}</span><span className="text-[12.5px] text-white/50">每 1 K 内能变 {num(C, 1)} J</span></div>
          <Ledger dU={signed(dU)} Q={signed(st.Q)} W={signed(st.W)} />
          <div className="mt-3 grid grid-cols-3 gap-2">
            <ParamTile symbol="T" value={num(st.T, 0)} unit="K" />
            <ParamTile symbol="V" value={num(st.V, 2)} unit="L" />
            <ParamTile symbol="p" value={p5(st.p, 2)} unit="× 10⁵ Pa" />
          </div>
          <p className="mt-4 text-[12.5px] text-white/55">p–V 图：这一次的过程线</p>
          <Plot h={150} x={[0, 4]} y={[0, 4.5]} xTicks={[0, 1, 2, 3, 4]} yTicks={[0, 1, 2, 3, 4]} xLabel="V / L" yLabel="p / 10⁵ Pa"
            lines={[...rows.filter(k => k !== proc).map(k => ({ pts: curve(k), color: PC[k], width: 1, dash: true })), { pts: curve(proc, s), color: PC[proc], width: 2.2 }]}
            dots={[{ x: CYL.V, y: CYL.p / 1e5, color: '#ffffff', r: 3 }, { x: st.V, y: st.p / 1e5, color: PC[proc] }]} />
          {rows.length > 0 && <Table heads={['过程', 'W / J', 'Q / J', 'ΔU / J', 'T / K']} hi={3}
            rows={rows.map(k => [<><span className="mr-1 inline-block size-2 rounded-full" style={{ background: PC[k] }} />{NAME[k]}</>, signed(P[k].W), signed(P[k].Q), signed(P[k].dU), num(P[k].T, 0)])} />}
        </Glass>
      }
      actions={<>
        <LabButton pulse={next === 'start'} onClick={start} disabled={run || done}>开始</LabButton>
        <LabButton primary pulse={next === 'record'} onClick={record} disabled={!done || dup}>记录</LabButton>
      </>}
      extras={<Control label="过程"><Segmented label="过程" pulse={next === 'proc'} want={next === 'proc' ? want ?? null : null} value={proc} disabled={run} onChange={pick} options={KEYS.map(k => ({ value: k, label: NAME[k] }))} /></Control>}
    />
  )
}
