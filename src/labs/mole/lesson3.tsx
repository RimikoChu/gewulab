// 物质的量和溶液配制 · 第 3 课 一摩尔气体有多大：气体站的实验台。
// 一只带活塞和刻度（0~30 L）的透明气缸，外面一层恒温水套，旁边是温控器和一只正好 22.4 L 的透明方盒。
// 依次充入 1 mol 氢气、1 mol 氧气，再升温到 25 ℃、加压到 202 kPa，最后量出 11.2 L 氧气；活塞停在哪就读哪。
// 最后和 1 mol 的铁、铝、水、硫酸比体积，两个放大窗对比气体和固体里粒子间的距离。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Control, Glass as Panel, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { Metal, disc, lathe, shell, useTasks, type Label } from '@/lab-kit'
import { Cup, GlassMat, LOOK, Screen } from './gear'
import { Magnifier } from './fx'
import { scaleTex } from './mats'
import { LESSONS, goLesson } from './lessons'
import { Fin, Table, ease, lerp, seg, useRun } from './parts'
import { CONDENSED, CONDS, COND_KEYS, GAS, cubeEdge, fix, gasState, molVolumeOf, particles, sci, type Cond, type Condensed } from './physics'
import { ST, TOP, W, Place, type V3 } from './world'

const GX = ST.gas.x, Y = TOP, Z = ST.gas.z
const CYL: V3 = [GX - 0.12, Y, Z], CUBE: V3 = [GX + 0.3, Y, Z + 0.02], CTRL: V3 = [GX + 0.1, Y, Z - 0.2]
/** 气缸：内半径、0 刻度离底多高、1 L 对应多高（m） */
const R_IN = 0.125, Y0 = 0.08, PER_L = 0.001 / (Math.PI * R_IN * R_IN), CAP = 30
const yOf = (L: number) => Y0 + L * PER_L
const SAMPLES: { k: Condensed; x: number }[] = [{ k: 'fe', x: 0.13 }, { k: 'al', x: 0.21 }, { k: 'water', x: 0.29 }, { k: 'acid', x: 0.38 }]
const TASKS: Task[] = [
  { id: 'h2', text: '充入 1 mol 氢气（0 ℃、101 kPa），读出活塞处的体积', note: '标准状况下 1 mol 氢气约 22.4 L' },
  { id: 'o2', text: '换成 1 mol 氧气：体积没变，质量变了', note: '同温同压下，1 mol 任何气体体积相同' },
  { id: 'tp', text: '升到 25 ℃ 读一次，再回到 0 ℃ 加压到 202 kPa 读一次', note: '温度、压强变了，气体摩尔体积跟着变' },
  { id: 'half', text: '量出 11.2 L 氧气（0 ℃、101 kPa），算出它是多少摩尔', note: 'n = V / V_m = 11.2 ÷ 22.4 = 0.500 mol，16.0 g' },
  { id: 'cmp', text: '和 1 mol 的铁、铝、水、硫酸比一比体积，放大看粒子间的距离', note: '固体、液体粒子紧挨着；气体粒子隔得很远' },
]
const CHANGE: Record<Cond, string> = { h2: '选“H₂”', o2: '只换气体：选“O₂”', hot: '只升温：选“25 ℃”', press: '回到 0 ℃，只加压：选“202 kPa”', half: '量出 11.2 L 氧气：选“11.2 L”' }
const ORDER: Cond[] = ['h2', 'o2', 'hot', 'press', 'half']
const taskOf = (c: Cond) => c === 'hot' || c === 'press' ? 'tp' : c

export default function Lesson3() {
  const T = useTasks('gewu:mole:3', TASKS)
  // 场景状态不存，进页面时把本课进度一起清掉，任务勾和画面才对得上
  useEffect(() => { T.reset() }, [])   // eslint-disable-line react-hooks/exhaustive-deps
  const [cond, setCond] = useState<Cond>('h2')
  const [inCyl, setInCyl] = useState<{ c: Cond; V: number } | null>(null)   // 气缸里现在是什么
  const [rows, setRows] = useState<Cond[]>([])
  const [cmp, setCmp] = useState(false)
  const [from, setFrom] = useState(0)
  const fill = useRun(3, () => setInCyl({ c: cond, V: gasState(cond).V }))
  const show = useRun(2.2, () => T.check(id => id === 'cmp'))
  const resetAll = () => { setCond('h2'); setInCyl(null); setRows([]); setCmp(false); setFrom(0); fill.snap(0); show.snap(0); T.reset() }
  const busy = fill.busy || show.busy
  const task = T.current
  const S = gasState(cond)
  const filled = inCyl?.c === cond && !fill.busy
  const record = () => { if (!filled || rows.includes(cond)) return; const n = [...rows, cond]; setRows(n); T.check(id => (id === 'h2' && n.includes('h2')) || (id === 'o2' && n.includes('o2')) || (id === 'tp' && n.includes('hot') && n.includes('press')) || (id === 'half' && n.includes('half'))) }
  const want: Cond | null = task && task.id !== 'cmp' ? (ORDER.find(c => taskOf(c) === task.id && !rows.includes(c)) ?? null) : null

  type Next = 'fill' | 'rec' | 'cmp' | 'cond' | null
  const { hint, next }: { hint: string; next: Next } = (() => {
    if (!task) return { hint: '同温同压下，1 mol 气体一样大。', next: null }
    if (fill.busy) return { hint: '活塞在动…', next: null }
    if (show.busy) return { hint: '镜头移到台面上…', next: null }
    if (task.id === 'cmp') return { hint: '和 1 mol 的固体、液体比一比体积', next: 'cmp' }
    if (want && cond !== want) return { hint: CHANGE[want], next: 'cond' }
    if (!filled) return { hint: cond === 'half' ? '充入氧气，到 11.2 L 停下' : '充气：一步充好，看活塞停在哪', next: 'fill' }
    return { hint: cond === 'half' ? `11.2 L 氧气：记录体积，算出物质的量` : `1 mol ${GAS[CONDS[cond].gas].name}，活塞停在 ${fix(S.V)} L：记录体积`, next: 'rec' }
  })()

  // 活塞高度：换气体先排空再充，换条件直接走到新位置
  const target = S.V
  const empty = fill.busy && inCyl && inCyl.c !== cond && CONDS[inCyl.c].gas !== CONDS[cond].gas
  const V = fill.busy ? (empty ? (fill.k < 0.4 ? lerp(from, 0, ease(fill.k / 0.4)) : lerp(0, target, ease((fill.k - 0.4) / 0.6))) : lerp(from, target, ease(fill.k))) : inCyl?.V ?? 0
  const shownCond: Cond = fill.busy ? cond : inCyl?.c ?? cond
  const C = CONDS[shownCond]
  const gasMass = !inCyl && !fill.busy ? 0 : fill.busy ? (empty && fill.k < 0.4 ? gasState(inCyl!.c).m * (1 - fill.k / 0.4) : S.m * Math.min(1, V / target)) : gasState(inCyl!.c).m
  const nNow = !inCyl && !fill.busy ? 0 : fill.busy ? S.n * Math.min(1, V / target) : gasState(inCyl!.c).n
  const tempShown = fill.busy ? lerp(inCyl ? CONDS[inCyl.c].t : 0, CONDS[cond].t, ease(fill.k)) : C.t
  const weights = CONDS[fill.busy ? cond : inCyl?.c ?? cond].pShow > 101
  const go = () => { setFrom(inCyl?.V ?? 0); fill.run(empty || (inCyl && CONDS[inCyl.c].gas !== CONDS[cond].gas) ? 3.4 : 2.6) }
  const compare = () => { setCmp(true); show.run() }

  const labels: Label[] = cmp ? [
    ...SAMPLES.map((s, i) => ({ id: `s${s.k}`, at: W(GX + s.x, i % 2 ? Y - 0.004 : Y + 0.06, Z + 0.3), ax: 0.5, className: `scene-tag ${i % 2 ? '' : '-translate-y-full'}`, children: <><small>1 mol {CONDENSED[s.k].name}</small>{molVolumeOf(s.k).toFixed(1)} cm³</> })),
    ...(!show.busy ? [{ id: 'mg', at: W(GX + 0.0, Y + 0.235, Z + 0.32), ax: 0.5, className: 'scene-name -translate-y-full', children: '气体：粒子间距大' }, { id: 'ms', at: W(GX + 0.25, Y + 0.265, Z + 0.33), ax: 0.5, className: 'scene-name -translate-y-full', children: '固体：粒子紧挨着' }] : []),
  ] : [
    { id: 'v', at: W(CYL[0] + R_IN + 0.06, Y + yOf(V), CYL[2] + 0.05), className: 'scene-tag key -translate-y-1/2', children: <><small>活塞</small>{V.toFixed(1)} L</> },
    { id: 'gm', at: W(CYL[0] - 0.21, Y + 0.05, CYL[2] + 0.1), ax: 1, className: 'scene-tag -translate-y-1/2', children: <><small>气体质量</small>{gasMass.toFixed(1)} g</> },
    { id: 'tc', at: W(CTRL[0], Y + 0.17, CTRL[2]), ax: 0.5, className: 'scene-tag -translate-y-full', children: <><small>水套</small>{tempShown.toFixed(0)} ℃ · {C.pShow} kPa</> },
    { id: 'cube', at: W(CUBE[0], Y + cubeEdge(22.4) / 100 + 0.02, CUBE[2]), ax: 0.5, className: 'scene-tag -translate-y-full', children: <><small>方盒 {cubeEdge(22.4).toFixed(1)} cm</small>22.4 L</> },
    { id: 'n-cyl', at: W(CYL[0] + R_IN + 0.05, Y + 0.68, CYL[2]), ax: 0, name: true, className: 'scene-name', children: '带活塞的气缸（外有恒温水套）' },
  ]
  return (
    <LabShell title="物质的量和溶液配制" lessons={LESSONS} current="3" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['3'], VOICE)} actionsLabel="气缸"
      stage={<Place at={cmp ? 'l3low' : 'l3'} labels={labels}>
        <group position={CYL}><GasCylinder V={V} weights={weights} n={nNow} temp={tempShown} /></group>
        <group position={CTRL}><Controller temp={tempShown} /></group>
        <group position={CUBE}><Cube22 /></group>
        {SAMPLES.map(s => <group key={s.k} position={[GX + s.x, Y, Z + 0.3]}><Sample k={s.k} /></group>)}
        <Magnifier at={[GX + 0.0, Y + 0.17, Z + 0.32]} r={0.06} open={cmp ? ease(show.busy ? show.k : 1) : 0} kind="gas" from={[CYL[0] + R_IN, Y + 0.12, CYL[2] + 0.05]} />
        <Magnifier at={[GX + 0.25, Y + 0.2, Z + 0.33]} r={0.06} open={cmp ? ease(show.busy ? show.k : 1) : 0} kind="solid" from={[GX + 0.13, Y + 0.012, Z + 0.3]} />
      </Place>}
      lesson={<LessonBlock no="3" title="一摩尔气体有多大" concept="标准状况下，1 mol 气体约 22.4 L" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>气体的体积主要由粒子之间的距离决定。温度、压强相同时，任何气体粒子之间的距离可以看成相等，所以 1 mol 任何气体的体积相同。</p>
          <p className="mt-2">单位物质的量的气体所占的体积叫气体摩尔体积，符号 V<sub>m</sub>。标准状况（0 ℃、101 kPa）下 V<sub>m</sub> 约为 22.4 L/mol。</p>
          <p className="mt-2 font-formula text-[16px]">n = V / V<sub>m</sub></p>
          <p className="mt-2">同温同压下，相同体积的任何气体含有相同数目的分子（阿伏加德罗定律）。固体、液体的粒子紧挨着，1 mol 的体积由粒子本身的大小决定，各不相同。</p>
          <p className="mt-3 text-[13.5px] text-white/65">气缸里的气体按理想气体算；充气、升温、加压的过程放慢了。放大窗里的粒子间距是示意。</p>
        </>} />}
      finale={T.finale && <Fin tag="五件事都做完了" big="温度、压强一样，1 mol 气体就一样大，和是什么气体没关系">标准状况下约 22.4 L；25 ℃ 时约 24.5 L；202 kPa 时约 11.2 L。固体和液体没有这个规律：1 mol 铁 7.1 cm³，1 mol 硫酸 53.6 cm³。</Fin>}
      panel={
        <Panel className="px-4 py-4">
          <div className="text-center">
            <div className="font-formula text-[18px] italic text-white/65">n = V / V<sub>m</sub></div>
            <div className="mt-1 text-[44px] leading-none font-bold tracking-tight tabular-nums">{inCyl && !fill.busy ? fix(gasState(inCyl.c).Vm) : '—'}<span className="ml-1 text-[15px] font-medium text-white/55">L/mol</span></div>
            <div className="mt-1 text-[13px] text-white/55">{nNow ? `${sci(particles(nNow))} 个分子` : ' '}</div>
          </div>
          <h2 className="mt-4 text-[12.5px] text-white/55">关键参数</h2>
          <div className="mt-2 grid grid-cols-3 gap-2">
            <ParamTile symbol="t" value={tempShown.toFixed(0)} unit="℃" />
            <ParamTile symbol="p" value={String(C.pShow)} unit="kPa" />
            <ParamTile symbol="V" value={V.toFixed(1)} unit="L" />
            <ParamTile symbol="n" value={nNow ? fix(nNow) : '0'} unit="mol" />
            <ParamTile symbol="m" value={gasMass.toFixed(1)} unit="g" />
            <ParamTile symbol="M" value={String(gasState(shownCond).M)} unit="g/mol" />
          </div>
          <h2 className="mt-4 text-[12.5px] text-white/55">数据表</h2>
          <Table head={['条件', 'V', 'n', 'm']} hi={rows.length ? [[rows.length - 1, 1]] : []}
            rows={rows.map(c => { const g = gasState(c); return [CONDS[c].label, `${fix(g.V)} L`, `${fix(g.n)} mol`, `${fix(g.m)} g`] })} />
        </Panel>
      }
      actions={<>
        <LabButton primary={next === 'fill'} pulse={next === 'fill'} onClick={go} disabled={busy || filled || cmp}>充气</LabButton>
        <LabButton primary={next === 'rec'} pulse={next === 'rec'} onClick={record} disabled={busy || !filled || rows.includes(cond)}>记录</LabButton>
        <LabButton primary={next === 'cmp'} pulse={next === 'cmp'} onClick={compare} disabled={busy || cmp || task?.id !== 'cmp'}>和固体、液体比</LabButton>
      </>}
      extras={
        <Control label="气体和条件">
          <Segmented label="气体和条件" pulse={next === 'cond'} want={want} value={cond} disabled={busy || cmp} onChange={setCond} options={COND_KEYS.map(c => ({ value: c, label: CONDS[c].short }))} />
        </Control>
      }
    />
  )
}

/** 气缸：不锈钢底座（进气口、称重显示）、透明直筒和刻度、外面一层透明的恒温水套、带密封圈的活塞和压块；筒里的气体分子是示意 */
function GasCylinder({ V, weights, n, temp }: { V: number; weights: boolean; n: number; temp: number }) {
  const H = Y0 + CAP * PER_L + 0.06
  const geo = useMemo(() => ({
    tube: shell([[R_IN + 0.004, 0.05], [R_IN + 0.004, H]], 0.004, { segs: 64 }),
    jacket: shell([[R_IN + 0.03, 0.06], [R_IN + 0.03, H - 0.04]], 0.003, { segs: 64 }),
    base: disc(0.2, 0.05), top: disc(R_IN + 0.04, 0.02, { hole: R_IN - 0.01 }),
    piston: lathe([[0, 0], [R_IN - 0.002, 0], [R_IN - 0.002, 0.03], [0, 0.03]], { segs: 48, closed: false }),
    weight: disc(0.1, 0.03, { hole: 0.02 }),
  }), [H])
  const scale = scaleTex(`${CAP}|0.5|1|5|L`)
  const yp = yOf(V)
  return <group>
    <mesh geometry={geo.base} castShadow receiveShadow><Metal kind="stainless" grain="turned" /></mesh>
    <mesh geometry={geo.tube} renderOrder={7}><GlassMat opacity={0.14} /></mesh>
    <mesh geometry={geo.jacket} renderOrder={8}><GlassMat tint="#b8dbe6" opacity={0.12} /></mesh>
    {/* 水套里的水：淡蓝色的一层，温度高时略带暖色 */}
    <mesh position-y={(0.07 + H - 0.05) / 2} renderOrder={4}><cylinderGeometry args={[R_IN + 0.027, R_IN + 0.027, H - 0.12, 48, 1, true]} /><meshBasicMaterial color={temp > 10 ? '#cfe3dc' : '#bfe0ee'} transparent opacity={0.16} depthWrite={false} side={THREE.DoubleSide} /></mesh>
    <mesh geometry={geo.top} position-y={H}><Metal kind="stainless" grain="turned" /></mesh>
    {/* 刻度带 */}
    <mesh position-y={(yOf(0) + yOf(CAP)) / 2} rotation-y={0.25} renderOrder={9}><cylinderGeometry args={[R_IN + 0.0335, R_IN + 0.0335, (yOf(CAP) - yOf(0)) * 2048 / 1988, 32, 1, true, -0.18, 0.36]} /><meshBasicMaterial map={scale} transparent depthWrite={false} toneMapped={false} /></mesh>
    {/* 活塞、活塞杆和压块 */}
    <group position-y={yp}>
      <mesh geometry={geo.piston} castShadow><meshStandardMaterial color="#3a3f44" roughness={0.45} metalness={0.3} /></mesh>
      {[0.008, 0.022].map(y => <mesh key={y} position-y={y} rotation-x={Math.PI / 2}><torusGeometry args={[R_IN - 0.003, 0.003, 8, 48]} /><meshStandardMaterial color="#141414" roughness={0.6} /></mesh>)}
      <mesh position-y={0.03 + (H - yp) / 2}><cylinderGeometry args={[0.012, 0.012, H - yp + 0.02, 16]} /><Metal kind="chrome" /></mesh>
      {weights && [0, 1].map(i => <mesh key={i} geometry={geo.weight} position-y={0.032 + i * 0.032} castShadow><Metal kind="iron" grain="cast" /></mesh>)}
    </group>
    <GasDots h={Math.max(0.002, yp - Y0)} n={Math.round(36 * n)} />
    {/* 进气管 */}
    <mesh position={[-0.2, 0.03, 0]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.008, 0.008, 0.1, 12]} /><Metal kind="copper" /></mesh>
  </group>
}
/** 气缸里飞的分子（示意）：个数和物质的量成正比，在活塞下的空间里乱飞 */
function GasDots({ h, n }: { h: number; n: number }) {
  const N = 72, ref = useRef<THREE.InstancedMesh>(null)
  const ps = useMemo(() => Array.from({ length: N }, (_, i) => { const a = i * 2.39996, r = Math.sqrt((i * 0.618) % 1) * (R_IN - 0.012); return { p: new THREE.Vector3(Math.cos(a) * r, ((i * 0.37) % 1), Math.sin(a) * r), v: new THREE.Vector3(Math.sin(i * 7.1), Math.cos(i * 3.3), Math.sin(i * 1.7)).multiplyScalar(0.12) } }), [])
  const o = useMemo(() => new THREE.Object3D(), [])
  useFrame((_, d) => {
    const m = ref.current; if (!m) return; const dt = Math.min(d, 1 / 30)
    ps.forEach((P, i) => {
      P.p.x += P.v.x * dt; P.p.z += P.v.z * dt; P.p.y += P.v.y * dt / Math.max(0.05, h)
      if (Math.hypot(P.p.x, P.p.z) > R_IN - 0.01) { P.v.x *= -1; P.v.z *= -1 }
      if (P.p.y < 0.02 || P.p.y > 0.98) P.v.y *= -1; P.p.y = Math.min(0.98, Math.max(0.02, P.p.y))
      o.position.set(P.p.x, Y0 + P.p.y * h, P.p.z); o.scale.setScalar(i < n ? 1 : 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix)
    })
    m.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={ref} args={[undefined, undefined, N]} renderOrder={6}><sphereGeometry args={[0.0045, 10, 8]} /><meshStandardMaterial color="#ffe6a0" emissive="#806a20" roughness={0.4} /></instancedMesh>
}
/** 温控器：一个白色的小机箱，前面一块屏 */
function Controller({ temp }: { temp: number }) {
  return <group>
    <RoundedBox args={[0.22, 0.14, 0.16]} radius={0.01} position-y={0.07} castShadow receiveShadow><meshPhysicalMaterial color="#e8eae8" roughness={0.4} clearcoat={0.4} /></RoundedBox>
    <group position={[0, 0.085, 0.081]}><Screen lines={['水套温度', `${temp.toFixed(1)} ℃`]} w={0.16} h={0.08} /></group>
    {[-0.06, 0.06].map(x => <mesh key={x} position={[x, 0.025, 0.081]}><circleGeometry args={[0.01, 16]} /><meshStandardMaterial color={x < 0 ? '#2fa36b' : '#bfc4c6'} roughness={0.4} /></mesh>)}
    <mesh position={[0.15, 0.05, -0.02]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.008, 0.008, 0.1, 12]} /><meshStandardMaterial color="#2c64a8" roughness={0.6} /></mesh>
  </group>
}
/** 22.4 L 的透明方盒：亚克力板，边上一圈细的铝角条 */
function Cube22() {
  const e = cubeEdge(22.4) / 100
  const edges = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(e, e, e)), [e])
  return <group position-y={e / 2}>
    <mesh renderOrder={8}><boxGeometry args={[e, e, e]} /><GlassMat tint="#cfe6ef" opacity={0.1} /></mesh>
    <lineSegments geometry={edges}><lineBasicMaterial color="#e7ecee" /></lineSegments>
  </group>
}
/** 1 mol 的固体和液体：铁块、铝块，两只小量杯里装着水和硫酸 */
function Sample({ k }: { k: Condensed }) {
  const v = molVolumeOf(k)
  if (k === 'fe' || k === 'al') { const a = Math.cbrt(v) / 100; return <RoundedBox args={[a, a, a]} radius={a * 0.08} position-y={a / 2} castShadow>{k === 'fe' ? <Metal kind="iron" grain="cast" /> : <Metal kind="aluminum" grain="brushed" />}</RoundedBox> }
  return <Cup mL={v} look={k === 'water' ? LOOK.water : LOOK.acid} />
}
