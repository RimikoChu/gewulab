// 牛顿运动定律 · 第 4 课 牵引车和挂车：北侧环线上，牵引车拉着 A、B 两节挂车起步。先把三辆车看成一个整体求加速度，
// 再隔离挂钩后面的车求挂钩的拉力；给 B 车加货、换有阻力的地坪再各做一次。每根牵引杆两头的传感器读数始终相等（牛顿第三定律）。
import { useRef, useState } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { Vec, useRun, type VecHandle } from './gear'
import { useSpace } from './keys'
import { COL, LOOP, type SpotKey, type V3 } from './layout'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { G, TRAIN, trainPath, trainRun } from './physics'
import { TUG, Train, hitchX, trailerX } from './tug'
import { Finale, Table, num } from './views'
import { VOICE } from './voice'
import { Place } from './world'

type Floor = 'smooth' | 'rough'
const K: Record<Floor, number> = { smooth: 0, rough: TRAIN.k }
const R = (loaded: boolean, f: Floor) => trainRun(loaded, K[f])
const base = R(false, 'smooth'), heavy = R(true, 'smooth'), rough = R(false, 'rough')
const TASKS: Task[] = [
  { id: 'start', text: '起步：把三辆车看成一个整体，读出加速度', note: `a = F/Σm = ${TRAIN.F} ÷ ${base.sum} = ${num(base.a)} m/s²` },
  { id: 'iso', text: '隔离挂钩后面的车：读前挂钩和后挂钩的拉力', note: `T₁ = ${num(base.T1, 0)} N，T₂ = ${num(base.T2, 0)} N：越靠前，拉的车越多` },
  { id: 'load', text: '给 B 车加货到 400 kg 再起步：加速度和两只挂钩的拉力各变成多少', note: `a = ${num(heavy.a)} m/s²，T₁ = ${num(heavy.T1, 0)} N，T₂ = ${num(heavy.T2, 0)} N` },
  { id: 'drag', text: '换到有阻力的地坪：加速度变了，挂钩的拉力变没变', note: `a 变成 ${num(rough.a)} m/s²，T₁、T₂ 还是 ${num(rough.T1, 0)} N、${num(rough.T2, 0)} N` },
  { id: 'third', text: '看前挂钩两头的两只传感器：车拉挂车的力和挂车拉车的力谁大', note: '一样大，方向相反：作用力和反作用力' },
]
type Rec = { loaded: boolean; floor: Floor }
/** 箭头：每 1 N 画多长（m） */
const KF = 0.0032
type Frame = 'all' | 1 | 2 | null

function Rig({ loaded, floor, run, back, frame, hold, onDone, tags }: { loaded: boolean; floor: Floor; run: number; back: number; frame: Frame; hold: boolean; onDone: (k: 'run' | 'back') => void; tags: Record<string, V3> }) {
  const g = useRef<THREE.Group>(null), box = useRef<THREE.Mesh>(null), edge = useRef<THREE.LineSegments>(null)
  const drive = useRef<VecHandle>(null), drags = [useRef<VecHandle>(null), useRef<VecHandle>(null), useRef<VecHandle>(null)], pulls = [useRef<VecHandle>(null), useRef<VecHandle>(null)], backs = [useRef<VecHandle>(null), useRef<VecHandle>(null)]
  const r = trainRun(loaded, K[floor]), x = useRef(0), from = useRef(0), sent = useRef('')
  const boxGeo = useRef(new THREE.BoxGeometry(1, 1, 1)).current
  // 起步：按 trainPath 走；倒车：2.4 s 退回起点
  useRun(run, t => {
    if (back) return
    const p = trainPath(r.a, t); x.current = run ? p.x : 0
    place((run !== 0 && p.acc) || hold)
    if (run && p.done && sent.current !== `r${run}`) { sent.current = `r${run}`; onDone('run') }
  })
  useRun(back, t => {
    if (!back) return
    if (t === 0 || from.current === 0) from.current = from.current || x.current
    const k = Math.min(1, t / 2.4), e = k * k * (3 - 2 * k); x.current = from.current * (1 - e)
    place(false)
    if (k >= 1 && sent.current !== `b${back}`) { sent.current = `b${back}`; from.current = 0; onDone('back') }
  })
  function place(acc: boolean) {
    const X = LOOP.x + x.current
    g.current?.position.set(X, 0, LOOP.z)
    const z = LOOP.z + 0.75, ms = r.masses
    drive.current?.set([X + 0.7, 0.25, z], acc && (frame === 'all' || frame === null) ? [TRAIN.F * KF, 0, 0] : [0, 0, 0])
    const cx = [0, trailerX(1), trailerX(2)]
    drags.forEach((d, i) => d.current?.set([X + cx[i] - 0.3, 0.12, z], acc && K[floor] > 0 && (frame === null || frame === 'all' || i >= frame) ? [-ms[i] * K[floor] * G * KF, 0, 0] : [0, 0, 0]))
    // 挂钩：隔离框只罩住后面的车时，画这只挂钩对后面那部分的拉力（向前）；推近看传感器时两根一起画
    pulls.forEach((d, i) => d.current?.set([X + hitchX(i + 1) - 0.25, 0.62, z - 0.1], acc && (frame === i + 1) ? [[r.T1, r.T2][i] * KF, 0, 0] : [0, 0, 0]))
    backs.forEach((d, i) => d.current?.set([X + hitchX(i + 1) + 0.25, 0.62, z - 0.1], acc && frame === i + 1 && i === 0 ? [-[r.T1, r.T2][i] * KF, 0, 0] : [0, 0, 0]))
    tags.t1[0] = X + hitchX(1) - 0.28; tags.t1b[0] = X + hitchX(1) + 0.28; tags.t2[0] = X + hitchX(2); tags.tug[0] = X
    // 隔离框
    const x1 = frame === 'all' || frame === null ? X + TUG.half + 0.15 : X + hitchX(frame) - 0.05, x0 = X + trailerX(2) - TUG.len / 2 - 0.15
    if (box.current && edge.current) {
      const on = frame !== null
      box.current.visible = edge.current.visible = on
      box.current.position.set((x0 + x1) / 2, 0.9, LOOP.z); box.current.scale.set(x1 - x0, 1.8, 1.4)
      edge.current.position.copy(box.current.position); edge.current.scale.copy(box.current.scale)
    }
  }
  useFrame(() => { if (!run && !back) place(false) })
  return <>
    <group ref={g} position={[LOOP.x, 0, LOOP.z]}><Train loaded={loaded} /></group>
    <mesh ref={box} geometry={boxGeo} visible={false} renderOrder={5}><meshBasicMaterial color={COL.ok} transparent opacity={0.08} depthWrite={false} toneMapped={false} /></mesh>
    <lineSegments ref={edge} visible={false} renderOrder={6}><edgesGeometry args={[boxGeo]} /><lineBasicMaterial color={COL.ok} transparent opacity={0.9} toneMapped={false} /></lineSegments>
    <Vec ref={drive} color={COL.F} thick={0.035} />
    {drags.map((d, i) => <Vec key={i} ref={d} color={COL.f} thick={0.03} />)}
    {pulls.map((d, i) => <Vec key={i} ref={d} color={COL.net} thick={0.03} />)}
    {backs.map((d, i) => <Vec key={i} ref={d} color={COL.net} thick={0.03} />)}
    {/* 有阻力的地坪：铺了一层防滑涂层的一段 */}
    <mesh rotation-x={-Math.PI / 2} position={[LOOP.x - 1.5, 0.005, LOOP.z]} visible={floor === 'rough'} receiveShadow><planeGeometry args={[18, 2.6]} /><meshStandardMaterial color="#56695d" roughness={1} /></mesh>
  </>
}

export default function Lesson4() {
  const T = useTasks('gewu:newton:4', TASKS)
  const [loaded, setLoaded] = useState(false)
  const [floor, setFloor] = useState<Floor>('smooth')
  const [run, setRun] = useState(0), [back, setBack] = useState(0), n = useRef(0)
  const [phase, setPhase] = useState<'ready' | 'run' | 'stop' | 'show' | 'back'>('ready')
  const [frame, setFrame] = useState<Frame>(null)
  const [rows, setRows] = useState<Rec[]>([])
  const [spot, setSpot] = useState<SpotKey>('l4')
  const tags = useRef<Record<string, V3>>({ t1: [0, 1.0, LOOP.z + 0.6], t1b: [0, 1.0, LOOP.z + 0.6], t2: [0, 1.0, LOOP.z + 0.6], tug: [0, 1.9, LOOP.z] }).current
  const r = R(loaded, floor), busy = phase !== 'ready' && phase !== 'stop'
  const timers = useRef<number[]>([])
  const go = () => { if (phase !== 'ready') return; setRun(++n.current); setBack(0); setPhase('run'); setFrame('all') }
  const record = () => {
    if (phase !== 'stop') return
    const rec = { loaded, floor }, next = [...rows, rec]; setRows(next)
    const first = rows.length === 0
    setPhase('show')
    // 依次看：整体框 → 隔离 A、B（前挂钩）→ 隔离 B（后挂钩）；第一次记录时镜头推近前挂钩
    const seq: [number, () => void][] = [[0, () => { setFrame(1); if (first) setSpot('l4c') }], [6000, () => setFrame(2)], [10000, () => {
      setFrame(null); setSpot('l4'); setPhase('back'); setBack(++n.current); setRun(0)
      T.check(id => id === 'start' || id === 'iso' || id === 'third' ? next.some(x => !x.loaded && x.floor === 'smooth') : id === 'load' ? next.some(x => x.loaded && x.floor === 'smooth') : id === 'drag' ? next.some(x => x.floor === 'rough') : false)
    }]]
    seq.forEach(([ms, f]) => timers.current.push(window.setTimeout(f, ms)))
  }
  const onDone = (k: 'run' | 'back') => { if (k === 'run') { setPhase('stop'); setFrame('all') } else { setPhase('ready'); setBack(0) } }
  const resetAll = () => { timers.current.forEach(clearTimeout); timers.current = []; setLoaded(false); setFloor('smooth'); setRun(0); setBack(0); setPhase('ready'); setFrame(null); setRows([]); setSpot('l4'); T.reset() }
  useSpace(() => phase === 'stop' ? record() : go())

  const task = T.current
  const want: Rec | null = !task ? null : task.id === 'load' ? { loaded: true, floor: 'smooth' } : task.id === 'drag' ? { loaded: false, floor: 'rough' } : { loaded: false, floor: 'smooth' }
  const next: 'go' | 'rec' | 'load' | 'floor' | null = !task || !want || busy ? null : phase === 'stop' ? 'rec' : want.loaded !== loaded ? 'load' : want.floor !== floor ? 'floor' : 'go'
  const hint = !task ? '先看整体求加速度，再拆开求内力。'
    : phase === 'run' ? '整列车一起加速：三辆车的加速度相同…'
    : phase === 'show' ? (frame === 1 ? '隔离前挂钩后面的 A、B 两节：只有前挂钩拉它们' : '隔离后挂钩后面的 B 车：只有后挂钩拉它')
    : phase === 'back' ? '牵引车倒回起点…'
    : next === 'rec' ? '记录：依次隔离挂钩后面的车，读两只挂钩的拉力'
    : next === 'load' ? (loaded ? '卸掉 B 车的货，B 车回到 200 kg' : '给 B 车加 200 kg 的货')
    : next === 'floor' ? '把地坪换成有阻力的那一段。猜一猜：挂钩的拉力会变吗'
    : `起步：驱动力 ${TRAIN.F} N`
  const shown = phase === 'run' || phase === 'stop' || phase === 'show'
  const labels: Label[] = [
    { id: 'tug', at: tags.tug, ax: 0.5, className: 'scene-tag -translate-y-full', children: <><small>a</small>{shown ? `${num(r.a)} m/s²` : '—'}</> },
    { id: 't1', at: tags.t1, ax: 1, className: 'scene-tag key -translate-y-full', style: { opacity: shown ? 1 : 0.35 }, children: <><small>A 拉车</small>{shown ? `${num(r.T1, 0)} N` : '—'}</> },
    { id: 't1b', at: tags.t1b, ax: 0, className: 'scene-tag key -translate-y-full', style: { opacity: shown ? 1 : 0.35 }, children: <><small>车拉 A</small>{shown ? `${num(r.T1, 0)} N` : '—'}</> },
    { id: 't2', at: tags.t2, ax: 0.5, className: 'scene-tag -translate-y-full', style: { opacity: shown ? 1 : 0.35 }, children: <><small>后挂钩</small>{shown ? `${num(r.T2, 0)} N` : '—'}</> },
  ]
  const nm = (x: Rec) => `${x.floor === 'rough' ? '有阻力' : '阻力不计'} · B ${TRAIN.B + (x.loaded ? TRAIN.Bload : 0)} kg`
  return (
    <LabShell title="牛顿运动定律" lessons={LESSONS} current="4" narration={voiced(NARRATION['4'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="牵引车"
      stage={<Place at={spot} cur={['tug']} labels={labels}><Rig loaded={loaded} floor={floor} run={run} back={back} frame={frame} hold={phase === 'stop' || phase === 'show'} onDone={onDone} tags={tags} /></Place>}
      lesson={<LessonBlock no="4" title="牵引车和挂车" concept="先看整体求加速度，再拆开求内力" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p><b className="text-white">整体法</b>：三辆车用牵引杆连着，加速度相同。把它们看成一个物体，外力只有驱动力（和阻力）：a = (F − f总)/Σm。</p>
          <p className="mt-3"><b className="text-white">隔离法</b>：要求挂钩的力，就把挂钩后面的车单独拿出来，对它用牛顿第二定律：T = m后(a + kg)。</p>
          <p className="mt-3"><b className="text-white">牛顿第三定律</b>：两个物体之间的作用力和反作用力总是大小相等、方向相反，作用在同一条直线上。车拉挂车的力和挂车拉车的力，加速时也一样大。</p>
          <p className="mt-3 text-[13.5px] text-white/65">为什么有阻力时挂钩拉力不变：a + kg = F/Σm，所以 T = F × m后/Σm，跟 k 没有关系。前提是每辆车的阻力都跟自己的重量成正比（这里取车重的 {TRAIN.k} 倍）。</p>
        </>} />}
      finale={T.finale && <Finale kicker="三种情况都记完了" title="三辆车加速度相同：先整体求 a，再隔离后面的车求挂钩的拉力" more={`越靠前的挂钩拉着的车越多，拉力越大（${num(base.T1, 0)} N 和 ${num(base.T2, 0)} N）。地面有阻力，a 从 ${num(base.a)} 降到 ${num(rough.a)} m/s²，挂钩的拉力不变。车拉挂车的力和挂车拉车的力总是相等。`} />}
      panel={
        <Glass className="px-4 py-4">
          <div className="text-center"><div className="font-formula text-[17px] italic text-white/65">a = (F − f总) / Σm</div>
            <div className="mt-1 text-[42px] leading-none font-bold tracking-tight tabular-nums">{shown ? num(r.a) : '—'}<span className="ml-1 text-[15px] font-medium text-white/55">m/s²</span></div></div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <ParamTile symbol="F" value={String(TRAIN.F)} unit="N · 驱动力" />
            <ParamTile symbol="Σm" value={String(r.sum)} unit="kg" />
            <ParamTile symbol="f总" value={num(r.drag, 0)} unit="N · 阻力" />
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <ParamTile symbol="T₁" value={shown ? num(r.T1, 0) : '—'} unit={`N · 拉 ${r.masses[1] + r.masses[2]} kg`} />
            <ParamTile symbol="T₂" value={shown ? num(r.T2, 0) : '—'} unit={`N · 拉 ${r.masses[2]} kg`} />
          </div>
          <p className="mt-2 text-[12.5px] text-white/55">牵引车 {TRAIN.tug} kg · A 车 {TRAIN.A} kg · B 车 {r.masses[2]} kg</p>
          {rows.length > 0 && <Table head={['', 'a / (m/s²)', 'T₁ / N', 'T₂ / N']} rows={rows.map(x => { const q = R(x.loaded, x.floor); return [nm(x), num(q.a), num(q.T1, 0), num(q.T2, 0)] })} />}
          {rows.length > 0 && <p className="mt-2 text-[12.5px] text-white/55">每根牵引杆两头的传感器：读数总是一样大</p>}
        </Glass>
      }
      actions={<>
        <LabButton primary pulse={next === 'go'} onClick={go} disabled={phase !== 'ready'}>起步</LabButton>
        <LabButton pulse={next === 'load'} onClick={() => setLoaded(l => !l)} disabled={phase !== 'ready'}>{loaded ? '卸掉 B 车的货' : '给 B 车加货'}</LabButton>
        <LabButton pulse={next === 'rec'} onClick={record} disabled={phase !== 'stop'}>记录</LabButton>
      </>}
      extras={<Control label="地坪"><Segmented label="地坪" pulse={next === 'floor'} want={next === 'floor' ? want?.floor : null} value={floor} disabled={phase !== 'ready'} onChange={setFloor} options={[{ value: 'smooth', label: '阻力不计' }, { value: 'rough', label: '阻力 0.05 倍车重' }]} /></Control>}
    />
  )
}
