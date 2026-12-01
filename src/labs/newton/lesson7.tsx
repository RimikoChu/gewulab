// 牛顿运动定律 · 第 7 课 传送带：主分拣线入口，戴手套的手把 5 kg 的包裹轻轻放上运行着的皮带。包裹比皮带慢时，滑动摩擦力向前推着它加速；
// 追上皮带后一起匀速。包裹底下一小块粉笔在皮带上留下划痕。带速 2、4、6 m/s 各放一次，v–t 图线叠在一起。位置由计算核心的 beltAt 算出来。
import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { BeltLine } from './belt'
import { Carton, Glove, Vec, gloveQuat, useRun, type VecHandle } from './gear'
import { useSpace } from './keys'
import { BELTP, COL, type V3 } from './layout'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { BELT, G, SPEEDS, beltAt, beltLimit, beltRide, type BeltV } from './physics'
import { Finale, Plot, Table, num } from './views'
import { VOICE } from './voice'
import { Place } from './world'

const R = (v: number) => beltRide(v)
const TASKS: Task[] = [
  { id: 'v2', text: '带速 2.0 m/s，放上包裹：读加速时间和总时间', note: `加速 ${num(R(2).t1)} s，走了 ${num(R(2).x1)} m；总时间 ${num(R(2).t)} s` },
  { id: 'fric', text: '看摩擦力箭头：加速时指向哪边？追上皮带之后还有吗', note: '加速时向前，是动力；追上皮带以后就没有了' },
  { id: 'v4', text: '带速调到 4.0 m/s 再放一次：总时间少了多少', note: `总时间 ${num(R(4).t)} s，比 2.0 m/s 时少了 ${num(R(2).t - R(4).t)} s` },
  { id: 'v6', text: '带速调到 6.0 m/s 再放一次：总时间还在减少吗，出口速度是多少', note: `${num(R(6).t)} s，只少了 ${num(R(4).t - R(6).t)} s；到出口才 ${num(R(6).vOut)} m/s，还没追上皮带` },
]
const SZ: V3 = [0.42, 0.28, 0.34]
/** 放下包裹要多久（s） */
const PUT = 0.6
const HOLD_Q = gloveQuat([0.15, -0.35, -1], [0, 1, 0.2])
const KF = 0.05
const sv = (v: BeltV) => String(v) as `${BeltV}`

function Rig({ v, run, onSlipEnd, onDone, tag }: { v: BeltV; run: number; onSlipEnd: () => void; onDone: () => void; tag: V3 }) {
  const off = useRef(0), p = useRef<THREE.Group>(null), hand = useRef<THREE.Group>(null), mark = useRef<THREE.Mesh>(null), fr = useRef<VecHandle>(null)
  const r = R(v), sent = useRef(''), X0 = BELTP.x0, Y = BELTP.top, Z = BELTP.z
  useFrame((_, d) => { off.current += v * Math.min(d, 1 / 30) })
  useRun(run, t => {
    const tt = Math.max(0, t - PUT), q = run ? beltAt(v, tt) : { x: 0, v: 0, slip: false }
    const put = run ? Math.min(1, t / PUT) : 0
    const onBelt = q.x <= BELT.L
    // 过了出口：沿斜溜板滑下去，然后不见
    const over = Math.max(0, q.x - BELT.L)
    const x = X0 + 0.25 + Math.min(q.x, BELT.L) + over * 0.9, y = Y + 0.004 + (onBelt ? (1 - put) * 0.18 : -over * 0.45)
    p.current?.position.set(x, y, Z); if (p.current) p.current.visible = over < 1.0
    if (hand.current) { hand.current.visible = !run || t < PUT + 0.6; const up = run ? Math.max(0, t - PUT) * 0.5 : 0; hand.current.position.set(X0 + 0.25 - 0.02 - up * 0.3, Y + 0.33 + (1 - put) * 0.18 + up, Z + 0.06) }
    fr.current?.set([x - SZ[0] / 2, Y + 0.03, Z + SZ[2] / 2 + 0.04], run && t > PUT && q.slip && onBelt ? [BELT.m * BELT.mu * G * KF, 0, 0] : [0, 0, 0])
    // 划痕：在皮带上从 (v·t − 包裹走过的) 到 v·t 这一段，随皮带走，过了出口就看不见
    const tb = Math.min(tt, r.t1), scr = run ? v * tb - beltAt(v, tb).x : 0, head = run ? v * tt : 0
    const a0 = Math.max(0, head - scr), a1 = Math.min(BELT.L + 0.25, head)
    if (mark.current) { mark.current.visible = run !== 0 && tt > 0 && a1 > a0 + 0.005; mark.current.position.set(X0 + 0.25 + (a0 + a1) / 2, Y + 0.002, Z - 0.05); mark.current.scale.set(Math.max(0.001, a1 - a0), 1, 1) }
    tag[0] = x
    if (run && tt >= r.t1 && sent.current !== `s${run}`) { sent.current = `s${run}`; onSlipEnd() }
    if (run && q.x >= BELT.L + 0.9 && sent.current !== `d${run}`) { sent.current = `d${run}`; onDone() }
  })
  return <>
    <group position={[X0, Y, Z]}><BeltLine off={off} speed={num(v, 1)} /></group>
    <group ref={p} position={[X0 + 0.25, Y + 0.18, Z]}><Carton size={SZ} seed={2} /></group>
    <group ref={hand}><group quaternion={HOLD_Q}><Glove pinch={0.4} arm={0.34} /></group></group>
    <mesh ref={mark}><boxGeometry args={[1, 0.002, 0.03]} /><meshBasicMaterial color="#f3f0e6" toneMapped={false} /></mesh>
    <Vec ref={fr} color={COL.f} thick={0.022} />
  </>
}

export default function Lesson7() {
  const T = useTasks('gewu:newton:7', TASKS)
  const [v, setV] = useState<BeltV>(2)
  const [run, setRun] = useState(0), n = useRef(0)
  const [phase, setPhase] = useState<'ready' | 'run' | 'stop'>('ready')
  const [slipped, setSlipped] = useState(false)
  const [rows, setRows] = useState<BeltV[]>([])
  const tag = useRef<V3>([BELTP.x0, BELTP.top + 0.62, BELTP.z]).current
  const t0 = useRef(0), [el, setEl] = useState(0)
  const r = R(v)
  const go = () => { if (phase !== 'ready') return; setSlipped(false); setRun(++n.current); setPhase('run'); t0.current = performance.now(); setEl(0) }
  const record = () => { if (phase !== 'stop') return; const next = [...rows, v]; setRows(next); setRun(0); setPhase('ready'); T.check(id => id === 'v2' ? next.includes(2) : id === 'v4' ? next.includes(4) : id === 'v6' ? next.includes(6) : false) }
  const onSlipEnd = () => { setSlipped(true); if (rows.length === 0 && v === 2) T.check(id => id === 'fric') }
  const resetAll = () => { setV(2); setRun(0); setPhase('ready'); setSlipped(false); setRows([]); T.reset() }
  useSpace(() => phase === 'stop' ? record() : go())
  // 用时：跑的时候按真实时间往上数，到出口就停在总时间
  useEffect(() => {
    if (phase !== 'run') return
    const id = setInterval(() => setEl(Math.min(r.t, Math.max(0, (performance.now() - t0.current) / 1000 - PUT))), 80)
    return () => clearInterval(id)
  }, [phase, r.t])

  const task = T.current
  const want: BeltV | null = !task ? null : task.id === 'v4' ? 4 : task.id === 'v6' ? 6 : 2
  const next: 'go' | 'rec' | 'v' | null = !task || want == null || phase === 'run' ? null : phase === 'stop' ? 'rec' : want !== v ? 'v' : 'go'
  const hint = !task ? '没追上皮带时，摩擦力推着包裹加速。'
    : phase === 'run' ? (!slipped ? '包裹在皮带上打滑，摩擦力向前推它加速…' : r.full ? '到出口了还没追上皮带' : '追上皮带了：摩擦力没有了，一起匀速走')
    : next === 'rec' ? `包裹到出口了。记录这一次（带速 ${num(v, 1)} m/s）`
    : next === 'v' ? `把带速调到 ${num(want!, 1)} m/s`
    : `把包裹轻轻放上皮带（带速 ${num(v, 1)} m/s）`
  const shown = phase !== 'ready'
  const curve = (b: BeltV, upto: number): [number, number][] => { const o: [number, number][] = []; for (let x = 0; x <= upto + 1e-9; x += 0.05) o.push([x, beltAt(b, x).v]); o.push([upto, beltAt(b, upto).v]); return o }
  const colors: Record<BeltV, string> = { 2: COL.v, 4: COL.N, 6: COL.a }
  const labels: Label[] = [
    { id: 'p', at: tag, ax: 0.5, className: 'scene-tag -translate-y-full', children: <><small>包裹</small>{shown ? `${num(phase === 'stop' ? r.vOut : beltAt(v, el).v)} m/s` : '0.00 m/s'}</> },
    { id: 'belt', at: [BELTP.x0 + 4.2, BELTP.top + 0.05, BELTP.z + 0.5], ax: 0.5, className: 'scene-tag key', children: <><small>皮带</small>{num(v, 1)} m/s</> },
    { id: 'in', at: [BELTP.x0 + 0.25, BELTP.top - 0.12, BELTP.z + 0.55], ax: 0.5, name: true, className: 'scene-name', children: '上包点' },
    { id: 'out', at: [BELTP.x0 + 0.25 + BELT.L, BELTP.top - 0.12, BELTP.z + 0.55], ax: 0.5, name: true, className: 'scene-name', children: `出口 · ${num(BELT.L, 1)} m` },
  ]
  return (
    <LabShell title="牛顿运动定律" lessons={LESSONS} current="7" narration={voiced(NARRATION['7'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="皮带机"
      stage={<Place at="l7" cur={['belt']} labels={labels}><Rig v={v} run={run} onSlipEnd={onSlipEnd} onDone={() => setPhase('stop')} tag={tag} /></Place>}
      lesson={<LessonBlock no="7" title="传送带" concept="没追上皮带时，摩擦力推着包裹加速" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p><b className="text-white">摩擦力可以是动力</b>：包裹刚放上去时速度为零，比皮带慢，相对皮带向后滑，滑动摩擦力就向前：f = μmg，a = μg = {num(r.a)} m/s²。</p>
          <p className="mt-3">速度和皮带相同以后，两者没有相对滑动，水平方向不再受摩擦力，包裹匀速。</p>
          <p className="mt-3"><b className="text-white">最短时间</b>：如果一直加速到出口还追不上皮带，就是全程匀加速，L = ½at²，t = √(2L/a)。带速超过 √(2μgL) = {num(beltLimit())} m/s 以后，皮带再快，时间也不会更短。</p>
          <p className="mt-3 text-[13.5px] text-white/65">包裹 {BELT.m} kg，和这条皮带之间的动摩擦因数 {BELT.mu}，上包点到出口 {num(BELT.L, 1)} m；不计皮带机的启动和包裹的大小。划痕长度 = 这段时间里皮带走的 − 包裹走的。</p>
        </>} />}
      finale={T.finale && <Finale kicker="三种带速都试过了" title="包裹比皮带慢时，摩擦力向前，追上皮带后匀速" more={`a = μg = ${num(r.a)} m/s²。带速超过 ${num(beltLimit())} m/s，包裹全程加速，最短 ${num(R(6).t)} s，皮带再快也不会更早到。`} />}
      panel={
        <Glass className="px-4 py-4">
          <div className="text-center"><div className="font-formula text-[17px] italic text-white/65">a = μg（打滑时）</div>
            <div className="mt-1 text-[42px] leading-none font-bold tracking-tight tabular-nums">{shown ? num(phase === 'stop' ? r.t : el) : '—'}<span className="ml-1 text-[15px] font-medium text-white/55">s · 用时</span></div></div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <ParamTile symbol="f" value={num(BELT.m * BELT.mu * G, 1)} unit="N · 摩擦力" />
            <ParamTile symbol="t₁" value={shown ? num(r.t1) : '—'} unit={r.full ? 's · 全程加速' : 's · 加速'} />
            <ParamTile symbol="Δx" value={phase === 'stop' ? num(r.scratch) : '—'} unit="m · 划痕" />
          </div>
          <h2 className="mt-3 text-[12.5px] text-white/55">v–t 图线</h2>
          <Plot x={{ min: 0, max: 3.2, ticks: [0, 1, 2, 3], label: 't / s' }} y={{ min: 0, max: 6.5, ticks: [0, 2, 4, 6], label: 'v / (m/s)' }}
            series={[...rows.map(b => ({ pts: curve(b, R(b).t), color: colors[b], line: true, label: `${b} m/s` })), ...(phase !== 'ready' ? [{ pts: curve(v, phase === 'stop' ? r.t : el), color: colors[v], line: true }] : [])]}
            segs={[{ from: [0, beltLimit()], to: [3.2, beltLimit()], color: '#ffffff', dash: true, width: 1 }]} />
          {rows.length > 0 && <Table head={['带速', '加速 / s', '总时间 / s', '出口 / (m/s)']} rows={rows.map(b => [`${num(b, 1)} m/s`, num(R(b).t1), num(R(b).t), num(R(b).vOut)])} />}
        </Glass>
      }
      actions={<>
        <LabButton primary pulse={next === 'go'} onClick={go} disabled={phase !== 'ready'}>放上包裹</LabButton>
        <LabButton pulse={next === 'rec'} onClick={record} disabled={phase !== 'stop'}>记录</LabButton>
      </>}
      extras={<Control label="带速"><Segmented label="带速" pulse={next === 'v'} want={next === 'v' && want ? sv(want) : null} value={sv(v)} disabled={phase !== 'ready'} onChange={x => setV(Number(x) as BeltV)} options={SPEEDS.map(b => ({ value: sv(b), label: `${num(b, 1)} m/s` }))} /></Control>}
    />
  )
}
