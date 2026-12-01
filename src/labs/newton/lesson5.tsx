// 牛顿运动定律 · 第 5 课 滑槽上的包裹：包裹从夹层的滑槽（高 3.0 m、底 4.0 m、斜长 5.0 m）由静止滑下，底端光电门测速，再在缓冲段上滑行到停。
// 由受力求运动（不锈钢衬板）；换 10 kg 的包裹看加速度跟质量无关；由运动求受力（橡胶衬板，从量到的速度反推摩擦因数）；毛毡衬板上滑不动。
import { useRef, useState, type RefObject } from 'react'
import * as THREE from 'three'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { CH_Y, ChuteRig, LinerRack, THETA } from './chute'
import { Carton, Vec, useRun, type VecHandle } from './gear'
import { useSpace } from './keys'
import { CH, COL, type SpotKey, type V3 } from './layout'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { CHUTE, G, LINERS, RUBBER_V, chuteAFromV, chuteForces, chutePath, chuteRun, muFromSpeed, type LinerKey } from './physics'
import { Finale, Row, num } from './views'
import { VOICE } from './voice'
import { Place } from './world'

type Kg = 2 | 10
const SIZE: Record<Kg, V3> = { 2: [0.36, 0.24, 0.3], 10: [0.56, 0.4, 0.46] }
const steel = chuteRun(LINERS.steel.mu), rub = chuteRun(LINERS.rubber.mu)
const TASKS: Task[] = [
  { id: 'steel2', text: '不锈钢衬板，放 2 kg 的包裹：读加速度、到底的速度，看它在水平段滑了多远', note: `a = ${num(steel.a)} m/s²，到底 ${num(steel.v)} m/s，用时 ${num(steel.t)} s；水平段滑了 ${num(steel.run, 1)} m` },
  { id: 'steel10', text: '换 10 kg 的包裹再放一次：到底的速度变了吗', note: `各个力都变成 5 倍，加速度还是 ${num(steel.a)} m/s²，到底还是 ${num(steel.v)} m/s` },
  { id: 'rubber', text: `换橡胶衬板：量出到底的速度是 ${num(RUBBER_V)} m/s，反推摩擦因数`, note: `a = v²/(2L) = ${num(chuteAFromV(RUBBER_V))} m/s²，μ = ${num(muFromSpeed(RUBBER_V))}` },
  { id: 'felt', text: '换毛毡衬板：包裹为什么不往下滑', note: '重力沿斜面的分力比最大静摩擦力小：静摩擦力把它托住了' },
]
type Rec = { liner: LinerKey; kg: Kg }
/** 箭头：每 1 N 画多长（m） */
const KF = 0.02
const B = new THREE.Vector3(CH.top - CHUTE.b, CH_Y, CH.z), TOP = B.clone().add(new THREE.Vector3(CHUTE.b, CHUTE.h, 0))
const DOWN = new THREE.Vector3(-CHUTE.cos, -CHUTE.sin, 0), OUT = new THREE.Vector3(-CHUTE.sin, CHUTE.cos, 0)

function Parcel({ kg, liner, run, back, show, onGate, onDone, tag }: { kg: Kg; liner: LinerKey; run: number; back: number; show: boolean; onGate: () => void; onDone: () => void; tag: V3 }) {
  const g = useRef<THREE.Group>(null), tilt = useRef<THREE.Group>(null)
  const Gv = useRef<VecHandle>(null), N = useRef<VecHandle>(null), f = useRef<VecHandle>(null), net = useRef<VecHandle>(null), ga = useRef<VecHandle>(null), gn = useRef<VecHandle>(null), fmax = useRef<VecHandle>(null)
  const mu = LINERS[liner].mu, F = chuteForces(kg, mu), r = chuteRun(mu), sz = SIZE[kg], sent = useRef(0)
  const c = new THREE.Vector3(), p = new THREE.Vector3()
  const set = (h: RefObject<VecHandle | null>, from: THREE.Vector3, v: THREE.Vector3) => h.current?.set(from.toArray() as V3, v.toArray() as V3)
  useRun(run, t => {
    const q = run ? chutePath(mu, t) : { s: 0, x: 0, v: 0, on: 'slope' as const, done: false }
    const pop = back ? Math.min(1, (performance.now() - back) / 600) : 1
    if (q.on === 'slope') p.copy(TOP).addScaledVector(DOWN, Math.min(q.s, CHUTE.L - 0.02)).addScaledVector(OUT, 0.013)
    else p.copy(B).add(new THREE.Vector3(-q.x, 0.013, 0))
    // 过了斜槽和缓冲段的拐角，包裹转平
    const ang = q.on === 'slope' ? THETA : 0
    g.current?.position.copy(p); if (g.current) g.current.scale.setScalar(pop)
    if (tilt.current) tilt.current.rotation.z = ang
    tag[0] = p.x; tag[1] = p.y + 0.75; tag[2] = p.z
    // 力：作用点画在包裹中心
    c.copy(p).addScaledVector(q.on === 'slope' ? OUT : new THREE.Vector3(0, 1, 0), sz[1] / 2); const z = new THREE.Vector3(0, 0, sz[2] / 2 + 0.06)
    const o = c.clone().add(z), slope = q.on === 'slope', moving = run !== 0 && !q.done && q.v > 1e-6
    const vis = show && (slope || moving)
    set(Gv, o, vis ? new THREE.Vector3(0, -kg * G * KF, 0) : new THREE.Vector3())
    set(ga, o, vis && slope ? DOWN.clone().multiplyScalar(F.along * KF) : new THREE.Vector3())
    set(gn, o, vis && slope ? OUT.clone().multiplyScalar(-F.N * KF) : new THREE.Vector3())
    set(N, o, vis ? (slope ? OUT : new THREE.Vector3(0, 1, 0)).clone().multiplyScalar((slope ? F.N : kg * G) * KF) : new THREE.Vector3())
    const fric = slope ? F.f : moving ? mu * kg * G : 0
    set(f, o.clone().addScaledVector(slope ? OUT : new THREE.Vector3(0, 1, 0), -sz[1] / 2), vis ? (slope ? DOWN.clone().negate() : new THREE.Vector3(1, 0, 0)).multiplyScalar(fric * KF) : new THREE.Vector3())
    set(fmax, o.clone().addScaledVector(slope ? OUT : new THREE.Vector3(0, 1, 0), -sz[1] / 2 - 0.06), vis && F.stuck ? DOWN.clone().negate().multiplyScalar(F.max * KF) : new THREE.Vector3())
    set(net, o.clone().addScaledVector(slope ? OUT : new THREE.Vector3(0, 1, 0), sz[1] / 2 + 0.12), vis && !F.stuck ? (slope ? DOWN.clone().multiplyScalar(F.net * KF) : new THREE.Vector3(-fric * KF, 0, 0)) : new THREE.Vector3())
    if (run && r.a > 0 && q.on === 'run' && sent.current !== -run) { sent.current = -run; onGate() }
    if (run && q.done && sent.current !== run * 1000) { sent.current = run * 1000; onDone() }
  })
  return <>
    <group ref={g} position={TOP.toArray()}><group ref={tilt} rotation-z={THETA}><Carton size={sz} seed={kg === 2 ? 1 : 3} /></group></group>
    <Vec ref={Gv} color={COL.G} thick={0.03} /><Vec ref={N} color={COL.N} thick={0.03} /><Vec ref={f} color={COL.f} thick={0.03} /><Vec ref={net} color={COL.net} thick={0.036} />
    <Vec ref={ga} color={COL.G} thick={0.022} dash /><Vec ref={gn} color={COL.G} thick={0.022} dash /><Vec ref={fmax} color={COL.f} thick={0.02} dash opacity={0.7} />
  </>
}

export default function Lesson5() {
  const T = useTasks('gewu:newton:5', TASKS)
  const [liner, setLiner] = useState<LinerKey>('steel')
  const [kg, setKg] = useState<Kg>(2)
  const [run, setRun] = useState(0), n = useRef(0)
  const [back, setBack] = useState(0)
  const [phase, setPhase] = useState<'ready' | 'run' | 'stop'>('ready')
  const [read, setRead] = useState<number | null>(null)
  const [rows, setRows] = useState<Rec[]>([])
  const [show, setShow] = useState(true)
  const tag = useRef<V3>([TOP.x, TOP.y + 0.8, TOP.z]).current
  const mu = LINERS[liner].mu, F = chuteForces(kg, mu), r = chuteRun(mu)
  const go = () => { if (phase !== 'ready') return; setRead(null); setRun(++n.current); setBack(0); setPhase('run') }
  const record = () => {
    if (phase !== 'stop') return
    const next = [...rows, { liner, kg }]; setRows(next)
    T.check(id => id === 'steel2' ? next.some(x => x.liner === 'steel' && x.kg === 2) : id === 'steel10' ? next.some(x => x.liner === 'steel' && x.kg === 10) : next.some(x => x.liner === id))
    setRun(0); setBack(performance.now()); setPhase('ready'); setRead(null)
  }
  const onDone = () => setPhase('stop')
  const resetAll = () => { setLiner('steel'); setKg(2); setRun(0); setBack(0); setPhase('ready'); setRead(null); setRows([]); setShow(true); T.reset() }
  useSpace(() => phase === 'stop' ? record() : go())

  const task = T.current
  const want: Rec | null = !task ? null : task.id === 'steel2' ? { liner: 'steel', kg: 2 } : task.id === 'steel10' ? { liner: 'steel', kg: 10 } : { liner: task.id as LinerKey, kg }
  const next: 'go' | 'rec' | 'kg' | 'liner' | null = !task || !want || phase === 'run' ? null : phase === 'stop' ? 'rec' : want.liner !== liner ? 'liner' : want.kg !== kg ? 'kg' : 'go'
  const stuck = F.stuck
  const hint = !task ? '受力和运动，知道一头就能算出另一头。'
    : phase === 'run' ? (read == null ? '包裹沿滑槽加速滑下…' : '包裹在水平段上减速…')
    : next === 'rec' ? (stuck ? '记录：包裹停在槽顶不动' : '读光电门的速度，记录这一组')
    : next === 'liner' ? `把衬板换成${LINERS[want!.liner].name}`
    : next === 'kg' ? '换成 10 kg 的包裹'
    : liner === 'rubber' ? '放包裹：这一次先量速度，再反推摩擦因数'
    : liner === 'felt' ? '放包裹：看它滑不滑' : '放包裹：先由受力算出加速度，再看光电门'
  const spot: SpotKey = liner === 'felt' ? 'l5t' : read != null && r.a > 0 ? 'l5w' : 'l5'
  const mid = (a: THREE.Vector3, b: THREE.Vector3) => a.clone().add(b).multiplyScalar(0.5).toArray() as V3
  const corner = new THREE.Vector3(TOP.x, B.y, B.z)
  const labels: Label[] = [
    { id: 'p', at: tag, ax: 0.5, className: 'scene-tag -translate-y-full', children: <><small>{kg} kg</small>{phase === 'run' || phase === 'stop' ? `v = ${num(phase === 'stop' ? 0 : r.v)} m/s` : stuck ? '静止' : liner === 'rubber' ? 'a = ?' : `a = ${num(r.a)} m/s²`}</> },
    { id: 'gate', at: [B.x + 0.4, B.y + 0.62, B.z + 0.45], ax: 0.5, className: 'scene-tag key -translate-y-full', children: <><small>光电门</small>{read != null ? `${num(read)} m/s` : '— m/s'}</> },
    { id: 'h', at: [TOP.x + 0.15, (TOP.y + B.y) / 2, B.z + 0.5], className: 'scene-name -translate-y-1/2', children: `高 ${num(CHUTE.h, 1)} m` },
    { id: 'b', at: [(TOP.x + B.x) / 2, B.y - 0.25, B.z + 0.5], ax: 0.5, className: 'scene-name', children: `底 ${num(CHUTE.b, 1)} m` },
    { id: 'l', at: mid(TOP, B).map((v, i) => v + [-0.45, 0.45, 0.5][i]) as V3, ax: 1, className: 'scene-name -translate-y-full', children: `斜长 ${num(CHUTE.L, 1)} m · 倾角约 37°` },
    ...(phase === 'stop' && r.a > 0 ? [{ id: 'run', at: [B.x - r.run / 2, B.y + 0.45, B.z + 0.45] as V3, ax: 0.5, className: 'scene-tag -translate-y-full', children: <><small>水平段滑行</small>{num(r.run, 1)} m</> }] : []),
  ]
  return (
    <LabShell title="牛顿运动定律" lessons={LESSONS} current="5" narration={voiced(NARRATION['5'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="滑槽"
      stage={<Place at={spot} cur={['chute']} labels={labels}>
        <group position={B.toArray()}><ChuteRig liner={liner} lit={read != null && phase === 'run'} /></group>
        <group position={[CH.top - 2.2, 0, CH.z - 1.6]}><LinerRack /></group>
        {/* 三角形的三条边：竖直的高、水平的底 */}
        <mesh position={[corner.x, (TOP.y + B.y) / 2, B.z + 0.42]}><boxGeometry args={[0.012, CHUTE.h, 0.012]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.6} toneMapped={false} /></mesh>
        <mesh position={[(corner.x + B.x) / 2, B.y - 0.04, B.z + 0.42]}><boxGeometry args={[CHUTE.b, 0.012, 0.012]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.6} toneMapped={false} /></mesh>
        <group onClick={e => { e.stopPropagation(); setShow(s => !s) }}><Parcel kg={kg} liner={liner} run={run} back={back} show={show} onGate={() => setRead(r.v)} onDone={onDone} tag={tag} /></group>
      </Place>}
      lesson={<LessonBlock no="5" title="滑槽上的包裹" concept="受力和运动，知道一头就能算出另一头" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p><b className="text-white">由受力求运动</b>：把重力分解到沿斜面和垂直斜面两个方向。垂直斜面：N = mg cosθ；沿斜面：mg sinθ − μN = ma，所以 a = g(sinθ − μcosθ)。再用 v² = 2aL 求到底的速度。</p>
          <p className="mt-3"><b className="text-white">由运动求受力</b>：量出到底的速度 v，a = v²/(2L)，再由 a = g(sinθ − μcosθ) 倒推 μ。</p>
          <p className="mt-3">a 里没有 m：轻重两只包裹，加速度一样。</p>
          <p className="mt-3 text-[13.5px] text-white/65">滑槽高 {num(CHUTE.h, 1)} m、底 {num(CHUTE.b, 1)} m、斜长 {num(CHUTE.L, 1)} m，sinθ = {CHUTE.sin}，cosθ = {CHUTE.cos}。μ ≥ tanθ = 0.75 时，重力沿斜面的分力不超过最大静摩擦力，包裹滑不下来（最大静摩擦力按 μN 算）。斜槽和水平段之间是一小段圆弧，按速率不变处理。</p>
        </>} />}
      finale={T.finale && <Finale kicker="三种衬板都试过了" title="受力和运动，知道一头就能算出另一头" more={`由受力算出 a = ${num(steel.a)} m/s²、到底 ${num(steel.v)} m/s，和光电门量到的一样；量到 ${num(RUBBER_V)} m/s，倒推出摩擦因数 ${num(muFromSpeed(RUBBER_V))}。包裹轻重不影响加速度；摩擦因数大于 0.75，包裹就停在槽里。`} />}
      panel={
        <Glass className="px-4 py-4">
          <div className="text-center"><div className="font-formula text-[17px] italic text-white/65">a = g(sinθ − μcosθ)</div>
            <div className="mt-1 text-[42px] leading-none font-bold tracking-tight tabular-nums">{liner === 'rubber' && read == null ? '?' : num(r.a)}<span className="ml-1 text-[15px] font-medium text-white/55">m/s²</span></div></div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <ParamTile symbol="m" value={String(kg)} unit="kg · 包裹" />
            <ParamTile symbol="μ" value={liner === 'rubber' && read == null ? '?' : num(mu)} unit={`${LINERS[liner].name}衬板`} />
            <ParamTile symbol="v" value={read != null ? num(read) : '—'} unit="m/s · 到底" />
          </div>
          <h2 className="mt-3 text-[12.5px] text-white/55">受力（点包裹可以收起箭头）</h2>
          <Row k={<>重力沿斜面的分力 <i className="font-formula">mg</i> sinθ</>} v={`${num(F.along, 1)} N`} />
          <Row k={<>支持力 <i className="font-formula">N</i> = <i className="font-formula">mg</i> cosθ</>} v={`${num(F.N, 1)} N`} color={COL.N} />
          <Row k={stuck ? '静摩擦力（最大 ' + num(F.max, 1) + ' N）' : <>摩擦力 μ<i className="font-formula">N</i></>} v={liner === 'rubber' && read == null ? '? N' : `${num(F.f, 1)} N`} color={COL.f} />
          <Row k="合力" v={liner === 'rubber' && read == null ? '? N' : `${num(F.net, 1)} N`} color={COL.net} strong />
          {liner === 'rubber' && read != null && <div className="mt-2 rounded-lg bg-white/8 px-3 py-2 text-[13.5px] leading-relaxed">
            <p>a = v²/(2L) = {num(RUBBER_V)}² ÷ (2 × {num(CHUTE.L, 1)}) = {num(chuteAFromV(RUBBER_V))} m/s²</p>
            <p>μ = (g sinθ − a)/(g cosθ) = {num(muFromSpeed(RUBBER_V))}</p>
            <p>水平段：x = v²/(2μg) = {num(rub.run, 1)} m</p>
          </div>}
          {liner !== 'rubber' && !stuck && <p className="mt-2 text-[13px] text-white/70">到底 {num(r.v)} m/s，用时 {num(r.t)} s；水平段滑 {num(r.run, 1)} m</p>}
          {rows.length > 0 && <p className="mt-2 text-[12.5px] text-white/55">记录：{rows.map(x => `${LINERS[x.liner].name} ${x.kg} kg`).join('、')}</p>}
        </Glass>
      }
      actions={<>
        <LabButton primary pulse={next === 'go'} onClick={go} disabled={phase !== 'ready'}>放包裹</LabButton>
        <LabButton pulse={next === 'kg'} onClick={() => setKg(k => k === 2 ? 10 : 2)} disabled={phase !== 'ready'}>{kg === 2 ? '换成 10 kg' : '换成 2 kg'}</LabButton>
        <LabButton pulse={next === 'rec'} onClick={record} disabled={phase !== 'stop'}>记录</LabButton>
      </>}
      extras={<Control label="衬板"><Segmented label="衬板" pulse={next === 'liner'} want={next === 'liner' ? want?.liner : null} value={liner} disabled={phase !== 'ready'} onChange={setLiner} options={(Object.keys(LINERS) as LinerKey[]).map(k => ({ value: k, label: LINERS[k].name }))} /></Control>}
    />
  )
}
