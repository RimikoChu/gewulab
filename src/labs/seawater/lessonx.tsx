// 海水里的化学 · 拓展课 海边的三件小事（随堂检测不考）：
// 火焰认盐（化验楼的水槽台：铂丝蘸粗盐、蘸钾盐，在酒精灯外焰上灼烧，看钾时隔着蓝色钴玻璃）；
// 海带里的碘（码头边晒海带的棚子前：往酸化的海带灰浸出液里滴过氧化氢溶液、再滴淀粉溶液）；
// 把海水变成淡水（码头边的蒸馏装置：加热蒸馏，往海水和馏出的水里各滴硝酸银溶液）。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useMemo, useState } from 'react'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Control, Glass as Panel, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { Metal, shell, useTasks, type Label } from '@/lab-kit'
import { Beaker, DropBottle, Dropper, Glass, GlassTube, GripV, Lamp, LAMP_TOP, Rack, RB, RoundFlask, Stand, Stopper, TestTube, TinyBubbles, TubeLiquid } from './gear'
import { Drips, Flame } from './fx'
import { BZ, DTABLE, KTABLE, ST, TOP } from './layout'
import { LESSONS, goLesson } from './lessons'
import { along, seg, useRun, type V3 } from './parts'
import { Row } from './ui'
import { tagTex } from './mats'
import { Place } from './world'

type Topic = 'flame' | 'iodine' | 'desal'
const TOPIC: Record<Topic, string> = { flame: '火焰认盐', iodine: '海带里的碘', desal: '海水变淡水' }
const TASKS: Task[] = [
  { id: 'flame', text: '灼烧粗盐和钾盐，看火焰的颜色', note: '钠盐的火焰是黄色的；钾盐隔着蓝色钴玻璃看是紫色的' },
  { id: 'iodine', text: '往海带灰浸出液里滴过氧化氢溶液和淀粉溶液', note: '溶液变成棕黄色，遇淀粉变蓝：海带里的碘被氧化成了碘单质' },
  { id: 'desal', text: '蒸馏海水，往海水和馏出的水里各滴硝酸银溶液', note: '海水有白色沉淀，馏出的水没有：水蒸发走了，盐留在烧瓶里' },
]
// 火焰认盐：水槽台上
const FX = ST.sink - 0.24, FY = TOP, FZ = BZ + 0.26
const F = { lamp: [FX + 0.06, FY, FZ] as V3, na: [FX - 0.14, FY, FZ + 0.05] as V3, k: [FX - 0.14, FY, FZ - 0.05] as V3, glass: [FX + 0.16, FY, FZ + 0.06] as V3 }
const FLAME_AT: V3 = [F.lamp[0], FY + LAMP_TOP + 0.03, F.lamp[2]]
// 海带里的碘：码头的小实验台
const KY = KTABLE.top, K = { beak: [KTABLE.x, KY, KTABLE.z] as V3, h2o2: [KTABLE.x - 0.16, KY, KTABLE.z - 0.08] as V3, starch: [KTABLE.x + 0.16, KY, KTABLE.z - 0.08] as V3 }
// 海水淡化：另一张小实验台上的蒸馏装置
const DY = DTABLE.top, Dd = { flask: [DTABLE.x - 0.28, DY, DTABLE.z] as V3, recv: [DTABLE.x + 0.1, DY, DTABLE.z + 0.0] as V3, rack: [DTABLE.x + 0.3, DY, DTABLE.z - 0.06] as V3 }
const FLASK_Y = 0.12
const HCL_TAG = tagTex('盐酸', '#b5372b')

/** 铂丝：一根细丝，头上弯一个小圈，插在玻璃棒柄里。原点在小圈 */
function PtWire() {
  const g = useMemo(() => new THREE.TorusGeometry(0.003, 0.0005, 6, 20), [])
  return <group>
    <mesh geometry={g} rotation-y={Math.PI / 2}><Metal kind="chrome" rough={0.15} /></mesh>
    <mesh position-y={0.04}><cylinderGeometry args={[0.0005, 0.0005, 0.075, 6]} /><Metal kind="chrome" /></mesh>
    <mesh position-y={0.12}><cylinderGeometry args={[0.003, 0.003, 0.1, 10]} /><Glass opacity={0.4} /></mesh>
  </group>
}
/** 直形冷凝管：内管和外套，两个水嘴。原点在进口端，沿 +x 斜向下 */
function Condenser({ len = 0.3 }: { len?: number }) {
  const g = useMemo(() => ({ jacket: shell([[0.012, 0], [0.012, len * 0.8]], 0.0012, { segs: 28 }), tube: shell([[0.004, -len * 0.1], [0.004, len * 0.95]], 0.0008, { segs: 16 }) }), [len])
  return <group rotation-z={-Math.PI / 2}>
    <mesh geometry={g.tube} renderOrder={9}><Glass opacity={0.3} /></mesh>
    <group position-y={len * 0.08}><mesh geometry={g.jacket} renderOrder={8}><Glass opacity={0.18} /></mesh>
      <mesh position-y={len * 0.4} renderOrder={5}><cylinderGeometry args={[0.0105, 0.0105, len * 0.8, 20]} /><meshStandardMaterial color="#cfe6f2" transparent opacity={0.25} depthWrite={false} /></mesh>
      {[0.06, len * 0.74].map(y => <mesh key={y} position={[0, y, 0.016]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.003, 0.003, 0.012, 10]} /><Glass opacity={0.4} /></mesh>)}
    </group>
  </group>
}

export default function LessonX() {
  const [topic, setTopic] = useState<Topic>('flame')
  const [n, setN] = useState<Record<Topic, number>>({ flame: 0, iodine: 0, desal: 0 })
  const T = useTasks('gewu:seawater:x', TASKS)
  const bump = (t: Topic) => setN(s => { const v = { ...s, [t]: s[t] + 1 }; if ((t === 'flame' && v.flame >= 2) || (t === 'iodine' && v.iodine >= 2) || (t === 'desal' && v.desal >= 2)) T.check(id => id === t); return v })
  const burn = useRun(4.6, () => bump('flame'))
  const drop = useRun(4.0, () => bump(topic === 'iodine' ? 'iodine' : 'desal'))
  const dist = useRun(7.0, () => bump('desal'))
  const busy = burn.busy || drop.busy || dist.busy
  const resetAll = () => { burn.snap(0); drop.snap(0); dist.snap(0); setTopic('flame'); setN({ flame: 0, iodine: 0, desal: 0 }); T.reset() }
  const task = T.current
  const wantTopic: Topic = (task?.id as Topic) ?? topic
  const { hint, next }: { hint: string; next: 'burn' | 'drop' | 'dist' | 'topic' | null } = (() => {
    if (!task) return { hint: '海边三件小事：钠盐的黄色火焰、海带里攒下的碘、蒸馏得到的淡水。', next: null }
    if (burn.busy) return { hint: n.flame === 0 ? '铂丝蘸粗盐，放到外焰上灼烧…' : '铂丝蘸钾盐灼烧，举起蓝色钴玻璃看…', next: null }
    if (drop.busy) return { hint: topic === 'iodine' ? (n.iodine === 0 ? '滴几滴过氧化氢溶液…' : '再滴几滴淀粉溶液…') : '往两支试管里各滴硝酸银溶液…', next: null }
    if (dist.busy) return { hint: '海水沸腾，水蒸气在冷凝管里变回水…', next: null }
    if (topic !== wantTopic) return { hint: `选“${TOPIC[wantTopic]}”`, next: 'topic' }
    if (topic === 'flame') return { hint: n.flame === 0 ? '用铂丝蘸粗盐，在酒精灯外焰上灼烧' : '洗净铂丝，蘸钾盐再灼烧', next: 'burn' }
    if (topic === 'iodine') return { hint: n.iodine === 0 ? '往酸化的海带灰浸出液里滴过氧化氢溶液' : '再滴淀粉溶液', next: 'drop' }
    return n.desal === 0 ? { hint: '加热蒸馏海水', next: 'dist' } : { hint: '往海水和馏出的水里各滴硝酸银溶液', next: 'drop' }
  })()

  // 火焰认盐
  const bk = burn.busy ? burn.k : 0, isK = n.flame >= 1 && (burn.busy || n.flame >= 2)
  const src = isK ? F.k : F.na
  const wireAt: V3 = burn.busy ? along([0, 0.12, 0.25, 0.4, 0.85, 1], [[FX - 0.04, FY + 0.006, FZ + 0.08], [src[0], FY + 0.1, src[2]], [src[0], FY + 0.012, src[2]], [FLAME_AT[0] - 0.012, FLAME_AT[1] + 0.012, FLAME_AT[2]], [FLAME_AT[0] - 0.012, FLAME_AT[1] + 0.012, FLAME_AT[2]], [FX - 0.04, FY + 0.006, FZ + 0.08]], bk) : [FX - 0.04, FY + 0.006, FZ + 0.08]
  const color = burn.busy ? seg(bk, 0.4, 0.48) * (1 - seg(bk, 0.8, 0.86)) : 0
  const cobalt = isK && burn.busy ? seg(bk, 0.42, 0.5) * (1 - seg(bk, 0.8, 0.88)) : 0
  // 海带里的碘
  const ik = drop.busy && topic === 'iodine' ? drop.k : 0
  const ioCol = n.iodine >= 2 || (n.iodine === 1 && ik > 0.5) ? (n.iodine >= 2 ? '#1c2a7a' : `#${new THREE.Color('#9a6a20').lerp(new THREE.Color('#1c2a7a'), seg(ik, 0.5, 0.9)).getHexString()}`) : n.iodine === 1 ? '#9a6a20' : `#${new THREE.Color('#d9d0a8').lerp(new THREE.Color('#9a6a20'), seg(ik, 0.5, 0.9)).getHexString()}`
  const ioDrop: V3 = drop.busy && topic === 'iodine' ? along([0, 0.2, 0.4, 0.7, 1], [[(n.iodine ? K.starch : K.h2o2)[0], KY + 0.1, (n.iodine ? K.starch : K.h2o2)[2]], [K.beak[0], KY + 0.17, K.beak[2]], [K.beak[0], KY + 0.17, K.beak[2]], [K.beak[0], KY + 0.17, K.beak[2]], [(n.iodine ? K.starch : K.h2o2)[0], KY + 0.1, (n.iodine ? K.starch : K.h2o2)[2]]], ik) : [0, -10, 0]
  // 海水淡化
  const dk = dist.busy ? dist.k : n.desal >= 1 ? 1 : 0
  const distillate = 0.035 * (n.desal >= 1 ? 1 : seg(dk, 0.3, 1))
  const agk = drop.busy && topic === 'desal' ? drop.k : n.desal >= 2 ? 1 : 0
  const ppt = seg(agk, 0.5, 0.9)
  const lampD = dist.busy ? seg(dk, 0.02, 0.08) : 0
  const CONDA: V3 = [Dd.flask[0] + 0.03, DY + FLASK_Y + RB.top + 0.05, Dd.flask[2]]

  const labels: Label[] = topic === 'flame' ? [
    { id: 'na', at: [F.na[0], FY - 0.004, F.na[2] + 0.035], ax: 0.5, name: true, className: 'scene-name', children: '粗盐' },
    { id: 'k', at: [F.k[0] - 0.04, FY + 0.01, F.k[2]], ax: 1, name: true, className: 'scene-name', children: '钾盐' },
    { id: 'co', at: [F.glass[0], FY - 0.004, F.glass[2] + 0.03], ax: 0.5, name: true, className: 'scene-name', children: '蓝色钴玻璃' },
    ...(color > 0.3 ? [{ id: 'fc', at: [FLAME_AT[0] + 0.03, FLAME_AT[1] + 0.05, FLAME_AT[2]] as V3, ax: 0, className: 'scene-tag key -translate-y-1/2', children: isK ? <><small>钾盐（隔着钴玻璃）</small>紫色</> : <><small>钠盐</small>黄色</> }] : []),
  ] : topic === 'iodine' ? [
    { id: 'b', at: [K.beak[0], KY + 0.13, K.beak[2] + 0.04], ax: 0.5, className: 'scene-tag -translate-y-full', children: <><small>海带灰浸出液</small>{n.iodine >= 2 ? '变蓝了' : n.iodine >= 1 ? '棕黄色' : '已酸化'}</> },
    { id: 'h', at: [K.h2o2[0], KY - 0.004, K.h2o2[2] + 0.03], ax: 0.5, name: true, className: 'scene-name', children: '过氧化氢溶液' },
    { id: 's', at: [K.starch[0], KY - 0.004, K.starch[2] + 0.03], ax: 0.5, name: true, className: 'scene-name', children: '淀粉溶液' },
  ] : [
    { id: 'f', at: [Dd.flask[0], DY - 0.004, Dd.flask[2] + 0.07], ax: 0.5, name: true, className: 'scene-name', children: '海水' },
    { id: 'r', at: [Dd.recv[0], DY - 0.004, Dd.recv[2] + 0.05], ax: 0.5, className: 'scene-tag', children: <><small>馏出的水</small>{n.desal >= 1 || dk > 0.4 ? '无色' : '—'}</> },
    ...(ppt > 0.3 ? [{ id: 't', at: [Dd.rack[0], DY + 0.18, Dd.rack[2]] as V3, ax: 0.5, className: 'scene-tag key -translate-y-full', children: '左：海水，白色沉淀；右：馏出的水，没有' }] : []),
  ]
  return (
    <LabShell title="海水里的化学" lessons={LESSONS} current="x" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['x'], VOICE)} actionsLabel={TOPIC[topic]}
      stage={<Place at={topic === 'flame' ? 'x1' : topic === 'iodine' ? 'x2' : 'x3'} labels={labels}>
        {topic === 'flame' && <>
          <group position={F.lamp}><Lamp lit={1} /></group>
          {/* 洗铂丝的一小杯盐酸、试管架 */}
          <group position={[FX - 0.03, FY, FZ - 0.08]}><Beaker r={0.022} h={0.06} fill={0.03} color="#eef0ee" /></group>
          <group position={[FX - 0.03, FY + 0.075, FZ - 0.11]}><mesh><planeGeometry args={[0.03, 0.012]} /><meshStandardMaterial map={HCL_TAG} roughness={0.7} /></mesh></group>
          <group position={[FX + 0.2, FY, FZ - 0.1]}><Rack n={2} gap={0.04} /></group>
          {[F.na, F.k].map((p, i) => <group key={i} position={p}>
            <mesh position-y={0.003} castShadow receiveShadow><cylinderGeometry args={[0.03, 0.026, 0.006, 32]} /><meshPhysicalMaterial color="#f2efe6" roughness={0.3} clearcoat={0.5} /></mesh>
            <mesh position-y={0.008} scale={[1, 0.35, 1]}><sphereGeometry args={[0.016, 16, 10]} /><meshStandardMaterial color={i ? '#ece9e3' : '#e2ddd3'} roughness={1} /></mesh>
          </group>)}
          <group position={wireAt} rotation-z={burn.busy && bk > 0.25 && bk < 0.85 ? 0.9 : Math.PI / 2}><PtWire />{burn.busy && <group position-y={0.13}><GripV /></group>}</group>
          <Flame at={[FLAME_AT[0] - 0.004, FLAME_AT[1] - 0.012, FLAME_AT[2] + 0.006]} w={0.045} h={0.09} kind={isK ? 'potassium' : 'sodium'} level={color} light={color > 0 ? 0.6 : 0} lightColor={isK ? '#b080ff' : '#ffcf4a'} />
          {/* 蓝色钴玻璃：看钾的时候举到火焰前面 */}
          <group position={cobalt > 0 ? [FLAME_AT[0] - 0.01 + 0.0, FLAME_AT[1] + 0.02, FLAME_AT[2] + 0.05 * cobalt] : F.glass} rotation-x={cobalt > 0 ? 0 : -Math.PI / 2}>
            <RoundedBox args={[0.07, 0.05, 0.003]} radius={0.001} renderOrder={12}><meshPhysicalMaterial color="#1c3cc8" transparent opacity={0.55} roughness={0.05} clearcoat={1} depthWrite={false} /></RoundedBox>
            {cobalt > 0 && <group position={[0.05, -0.02, 0]}><GripV turn={-0.6} /></group>}
          </group>
        </>}
        {topic === 'iodine' && <>
          <group position={K.beak}><Beaker r={0.034} h={0.09} fill={0.05} color={ioCol} opacity={n.iodine >= 1 || ik > 0.5 ? 0.85 : 0.6} /></group>
          <group position={K.h2o2}><DropBottle name="过氧化氢" brown liquid="#eef0ee" dropper={!(drop.busy && n.iodine === 0)} /></group>
          <group position={K.starch}><DropBottle name="淀粉溶液" brown={false} liquid="#f2f0ea" band="#3a7d4f" dropper={!(drop.busy && n.iodine === 1)} /></group>
          {drop.busy && topic === 'iodine' && <group position={ioDrop}><Dropper full={0.5} /><group position-y={0.09}><GripV /></group></group>}
          {/* 台上一只坩埚装着海带灰，一张滤纸 */}
          <mesh position={[KTABLE.x + 0.3, KY + 0.012, KTABLE.z + 0.06]} castShadow><cylinderGeometry args={[0.024, 0.016, 0.024, 24]} /><meshPhysicalMaterial color="#f2efe6" roughness={0.3} /></mesh>
          <mesh position={[KTABLE.x + 0.3, KY + 0.023, KTABLE.z + 0.06]} rotation-x={-Math.PI / 2}><circleGeometry args={[0.02, 20]} /><meshStandardMaterial color="#3d3a34" roughness={1} /></mesh>
          <mesh position={[KTABLE.x - 0.32, KY + 0.002, KTABLE.z + 0.08]} rotation-x={-Math.PI / 2}><circleGeometry args={[0.04, 24]} /><meshStandardMaterial color="#f4f2ea" roughness={1} /></mesh>
        </>}
        {topic === 'desal' && <>
          <group position={Dd.flask}>
            <Stand rodH={0.5} rodZ={-0.08} rings={[{ y: FLASK_Y - 0.004, r: 0.045 }]} clamps={[{ y: FLASK_Y + RB.top - 0.03, open: 0.013 }]} />
            <mesh position-y={FLASK_Y - 0.001} castShadow><boxGeometry args={[0.11, 0.003, 0.11]} /><meshStandardMaterial color="#d9d6cc" roughness={0.95} /></mesh>
            <Lamp lit={lampD} />
            <group position-y={FLASK_Y}><RoundFlask fill={0.45 - 0.05 * dk} color="#cfe1e6"><TinyBubbles at={[0, 0.01, 0]} h={0.03} on={dist.busy && dk > 0.2 ? 1 : 0} spread={0.02} n={20} /></RoundFlask></group>
            <group position-y={FLASK_Y + RB.top - 0.012}><Stopper r0={0.011} r1={0.0145} h={0.02} /></group>
          </group>
          <GlassTube pts={[[Dd.flask[0], DY + FLASK_Y + RB.top + 0.01, Dd.flask[2]], [Dd.flask[0], CONDA[1], CONDA[2]], [CONDA[0], CONDA[1], CONDA[2]]]} r={0.003} />
          <group position={CONDA} rotation-z={-0.32}><Condenser len={0.36} /></group>
          <group position={[Dd.flask[0] + 0.2, DY, Dd.flask[2] - 0.02]}><Stand rodH={0.4} rodZ={-0.08} clamps={[{ y: CONDA[1] - DY - 0.065, open: 0.013 }]} /></group>
          <Drips at={[CONDA[0] + 0.34 * Math.cos(0.32), CONDA[1] - 0.36 * Math.sin(0.32) - 0.012, Dd.recv[2]]} drop={0.05} on={dist.busy && dk > 0.3} every={0.5} r={0.002} />
          <group position={Dd.recv}><Beaker r={0.03} h={0.08} fill={distillate} color="#e8f0f2" opacity={0.35} /></group>
          <group position={Dd.rack}><Rack n={2} gap={0.04} /></group>
          {[-0.02, 0.02].map((dx, i) => <group key={i} position={[Dd.rack[0] + dx, DY + 0.01, Dd.rack[2]]}><TestTube r={0.009} len={0.13}>
            <TubeLiquid h={0.04} color={i === 0 ? '#d9e8ec' : '#eef3f4'} opacity={0.5} />
            {i === 0 && ppt > 0 && <mesh position-y={0.012} renderOrder={7}><cylinderGeometry args={[0.0075, 0.0075, 0.014 * ppt + 0.001, 16]} /><meshStandardMaterial color="#f4f3ee" roughness={1} /></mesh>}
          </TestTube></group>)}
          <group position={[Dd.rack[0] + 0.1, DY, Dd.rack[2] + 0.02]}><DropBottle name="硝酸银" liquid="#e8e6df" dropper={!(drop.busy && topic === 'desal')} /></group>
          {drop.busy && topic === 'desal' && <group position={along([0, 0.2, 0.4, 0.55, 0.7, 1], [[Dd.rack[0] + 0.1, DY + 0.1, Dd.rack[2] + 0.02], [Dd.rack[0] - 0.02, DY + 0.22, Dd.rack[2]], [Dd.rack[0] - 0.02, DY + 0.22, Dd.rack[2]], [Dd.rack[0] + 0.02, DY + 0.22, Dd.rack[2]], [Dd.rack[0] + 0.02, DY + 0.22, Dd.rack[2]], [Dd.rack[0] + 0.1, DY + 0.1, Dd.rack[2] + 0.02]], drop.k)}><Dropper full={0.4} /><group position-y={0.09}><GripV /></group></group>}
        </>}
      </Place>}
      lesson={<LessonBlock no="拓展" title="海边的三件小事" concept="焰色、海带里的碘、蒸馏出淡水" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p><b>焰色试验</b>：很多金属或它们的化合物在灼烧时火焰呈现特殊的颜色。钠是黄色；观察钾的焰色要透过蓝色钴玻璃，滤去钠的黄光，看到紫色。铂丝每次用前要用盐酸洗净、在火焰上烧到无色。</p>
          <p className="mt-3"><b>海带提碘</b>：海带把海水里很稀的碘富集在身上。灼烧成灰、浸泡、过滤，滤液酸化后加过氧化氢溶液：2I⁻ + H₂O₂ + 2H⁺ = I₂ + 2H₂O，溶液变成棕黄色，遇淀粉变蓝。</p>
          <p className="mt-3"><b>海水淡化</b>：蒸馏时水变成水蒸气走了，盐留在烧瓶里。用硝酸银溶液检验 Cl⁻，就知道馏出的水里还有没有盐。</p>
        </>} />}
      finale={T.finale && (
        <Panel className="px-5 py-4">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">三件小事都做过了</p>
          <p className="mt-1.5 text-[19px] leading-snug font-bold">海水里还有很多可以用的东西</p>
          <p className="mt-2 text-[14px] leading-relaxed text-white/70">钠盐烧出黄色的火焰；海带把碘攒在身上，氧化后遇淀粉变蓝；蒸馏让水和盐分开，得到淡水。</p>
        </Panel>
      )}
      panel={
        <Panel className="px-4 py-4">
          <h2 className="text-[13px] text-white/60">{TOPIC[topic]}</h2>
          <div className="mt-2 flex flex-col">
            {topic === 'flame' && <><Row name="粗盐（钠盐）" value={n.flame >= 1 ? '黄色' : '—'} dim={n.flame < 1} /><Row name="钾盐（隔着蓝色钴玻璃）" value={n.flame >= 2 ? '紫色' : '—'} dim={n.flame < 2} /></>}
            {topic === 'iodine' && <><Row name="滴过氧化氢溶液" value={n.iodine >= 1 ? '棕黄色' : '—'} dim={n.iodine < 1} /><Row name="再滴淀粉溶液" value={n.iodine >= 2 ? '变蓝' : '—'} dim={n.iodine < 2} /><p className="mt-2 font-formula text-[13.5px] text-white/65">2I⁻ + H₂O₂ + 2H⁺ = I₂ + 2H₂O</p></>}
            {topic === 'desal' && <><Row name="海水 + 硝酸银" value={n.desal >= 2 ? '白色沉淀' : '—'} dim={n.desal < 2} /><Row name="馏出的水 + 硝酸银" value={n.desal >= 2 ? '没有沉淀' : '—'} dim={n.desal < 2} /><p className="mt-2 font-formula text-[13.5px] text-white/65">Ag⁺ + Cl⁻ = AgCl↓</p></>}
          </div>
          <p className="mt-3 text-[13px] text-white/55">拓展课的内容随堂检测不考。</p>
        </Panel>
      }
      actions={<>
        <LabButton primary={next === 'burn'} pulse={next === 'burn'} onClick={() => burn.run()} disabled={busy || topic !== 'flame' || n.flame >= 2}>灼烧</LabButton>
        <LabButton primary={next === 'drop'} pulse={next === 'drop'} onClick={() => drop.run()} disabled={busy || topic === 'flame' || (topic === 'iodine' ? n.iodine >= 2 : n.desal !== 1)}>滴加</LabButton>
        <LabButton primary={next === 'dist'} pulse={next === 'dist'} onClick={() => dist.run()} disabled={busy || topic !== 'desal' || n.desal >= 1}>加热蒸馏</LabButton>
      </>}
      extras={
        <Control label="小实验">
          <Segmented label="小实验" pulse={next === 'topic'} want={wantTopic} value={topic} disabled={busy} onChange={k => setTopic(k as Topic)} options={(['flame', 'iodine', 'desal'] as Topic[]).map(k => ({ value: k, label: TOPIC[k] }))} />
        </Control>
      }
    />
  )
}
