// 海水里的化学 · 第 1 课 海水变成精盐。先在盐田的斜俯远景里读一个数，再落到精制车间的操作台：
// 往 1 L 粗盐水里依次加氯化钡、氢氧化钠、碳酸钠三种溶液，过滤，加盐酸到中性；再换成“碳酸钠在氯化钡之前”做一次。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Control, Glass as Panel, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { Metal, lathe, shell, useTasks, type Label } from '@/lab-kit'
import { Beaker, EvapDish, Funnel, Glass, Glove, GripV, Liquid, Reagent, Rim, Stand } from './gear'
import { Haze } from './fx'
import { TABLE } from './layout'
import { LESSONS, goLesson } from './lessons'
import { along, ease, seg, useRun, type V3 } from './parts'
import { ORDERS, SAMPLE, acidToNeutral, f2, fix, leftover, pptMass, purify, saltIn, type Ion, type Order, type Ppt, type Reagent as R } from './physics'
import { Ask, Row } from './ui'
import { Place } from './world'

const X = TABLE.x, Y = TABLE.top, Z = TABLE.z
const RN: Record<R, string> = { BaCl2: '氯化钡溶液', NaOH: '氢氧化钠溶液', Na2CO3: '碳酸钠溶液' }
const RF: Record<R, string> = { BaCl2: 'BaCl₂', NaOH: 'NaOH', Na2CO3: 'Na₂CO₃' }
const KILLS: Record<R, string> = { BaCl2: '除 SO₄²⁻', NaOH: '除 Mg²⁺', Na2CO3: '除 Ca²⁺ 和多余的 Ba²⁺' }
const ION: Record<Ion, { f: string; name: string; color: string }> = {
  SO4: { f: 'SO₄²⁻', name: '硫酸根离子', color: '#ffd35c' }, Mg: { f: 'Mg²⁺', name: '镁离子', color: '#7fe3d4' }, Ca: { f: 'Ca²⁺', name: '钙离子', color: '#9fb8ff' },
  Ba: { f: 'Ba²⁺', name: '钡离子', color: '#ff9a7a' }, OH: { f: 'OH⁻', name: '氢氧根离子', color: '#c9a0ff' }, CO3: { f: 'CO₃²⁻', name: '碳酸根离子', color: '#ffffff' },
}
const PN: Record<Ppt, string> = { BaSO4: 'BaSO₄', MgOH2: 'Mg(OH)₂', CaCO3: 'CaCO₃', BaCO3: 'BaCO₃' }
const ORDER_LABEL: Record<Order, string> = { right: '氯化钡 → 氢氧化钠 → 碳酸钠', wrong: '碳酸钠 → 氢氧化钠 → 氯化钡' }
const HCL = acidToNeutral(0.01, 0.005)

const TASKS: Task[] = [
  { id: 'field', text: '在盐田读出：1 t 海水含盐约多少', note: '1 t 海水里大约有 35 kg 盐' },
  { id: 'right', text: '按“氯化钡 → 氢氧化钠 → 碳酸钠”加试剂', note: 'SO₄²⁻、Mg²⁺、Ca²⁺ 逐个沉淀，过量的 Ba²⁺ 被碳酸钠一起除掉' },
  { id: 'acid', text: '过滤，再加 0.020 mol 盐酸', note: '盐酸除掉了过量的 OH⁻ 和 CO₃²⁻，滤液里没有杂质离子了' },
  { id: 'wrong', text: '换成碳酸钠在氯化钡之前，再做一次', note: '最后加的氯化钡过量，0.005 mol Ba²⁺ 留在滤液里，除不掉了' },
  { id: 'ask', text: '回答：能不能先加盐酸再过滤', note: '不能：沉淀遇盐酸会重新溶解' },
]

// 器材的位置（相对操作台中心）
const BUCKET: V3 = [X - 0.02, Y, Z - 0.02]
const HOME: Record<R | 'HCl', V3> = { BaCl2: [X - 0.5, Y, Z - 0.2], NaOH: [X - 0.39, Y, Z - 0.22], Na2CO3: [X - 0.28, Y, Z - 0.2], HCl: [X + 0.5, Y, Z - 0.18] }
const FUNNEL: V3 = [X + 0.3, Y, Z - 0.02]
const FILTRATE: V3 = [X + 0.3, Y, Z - 0.02]
const B = { r: 0.07, h: 0.17 }

/** 精制桶：直壁玻璃桶，桶身有刻度；上面架着电动搅拌器。level 液面高，sed 桶底各层沉淀的厚度（m），turb 浑浊程度，dots 高亮的离子 */
function Bucket({ level, sed, turb, spin, dots }: { level: number; sed: { h: number; c: string }[]; turb: number; spin: boolean; dots: { n: number; color: string } | null }) {
  const g = useMemo(() => ({ wall: shell([[0, 0], [B.r - 0.004, 0], [B.r, 0.004], [B.r, B.h - 0.003], [B.r + 0.003, B.h]], 0.0035, { segs: 56 }), motor: lathe([[0, 0], [0.026, 0], [0.028, 0.004], [0.028, 0.07], [0.022, 0.078], [0, 0.078]], { segs: 32 }) }), [])
  const paddles = useRef<THREE.Group>(null), dotRef = useRef<THREE.InstancedMesh>(null), o = useMemo(() => new THREE.Object3D(), [])
  const seeds = useMemo(() => Array.from({ length: 30 }, (_, i) => ({ a: i * 2.4, r: 0.015 + (i * 0.37 % 1) * 0.045, y: 0.03 + (i * 0.61 % 1) * 0.08, v: 0.4 + (i * 0.23 % 1) })), [])
  useFrame(({ clock }, d) => {
    if (spin && paddles.current) paddles.current.rotation.y += Math.min(d, 1 / 30) * 9
    const m = dotRef.current; if (!m || !dots) return
    seeds.forEach((s, i) => { const a = s.a + clock.elapsedTime * s.v; o.position.set(Math.cos(a) * s.r, s.y + Math.sin(clock.elapsedTime * s.v + i) * 0.006, Math.sin(a) * s.r); o.scale.setScalar(i < dots.n ? 0.0045 : 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix) })
    m.instanceMatrix.needsUpdate = true
  })
  let y = 0.004
  return <group>
    {sed.map((s, i) => { const y0 = y; y += s.h; return s.h > 0.0005 && <mesh key={i} position-y={y0 + s.h / 2} renderOrder={4}><cylinderGeometry args={[B.r - 0.0038, B.r - 0.0038, s.h, 48]} /><meshStandardMaterial color={s.c} roughness={0.95} /></mesh> })}
    {level > 0.005 && <mesh position-y={y + (level - y) / 2} renderOrder={5}><cylinderGeometry args={[B.r - 0.0038, B.r - 0.0038, Math.max(0.001, level - y), 48]} /><Liquid color="#dfe6e2" opacity={0.3 + 0.45 * turb} /></mesh>}
    {turb > 0.02 && <group position-y={y + 0.004}><Haze r={B.r - 0.006} h={Math.max(0.01, (level - y) * 0.9)} opacity={0.5 * turb} color="#ffffff" /></group>}
    {dots && <instancedMesh ref={dotRef} args={[undefined, undefined, 30]} renderOrder={12} frustumCulled={false}><sphereGeometry args={[1, 10, 8]} /><meshBasicMaterial color={dots.color} toneMapped={false} depthTest={false} /></instancedMesh>}
    <mesh geometry={g.wall} renderOrder={8}><Glass opacity={0.14} /></mesh>
    <Rim r={B.r + 0.002} y={B.h} t={0.0016} />
    {[0.25, 0.4, 0.55, 0.7].map((q, i) => <mesh key={q} position-y={B.h * q} rotation-y={0.5}><cylinderGeometry args={[B.r + 0.0006, B.r + 0.0006, 0.0016, 24, 1, true, 0, i % 2 ? 0.22 : 0.4]} /><meshBasicMaterial color="#f4f7f8" transparent opacity={0.8} side={THREE.DoubleSide} depthWrite={false} /></mesh>)}
    {/* 搅拌器：桶后面一根立杆，横臂上一台小电机，细轴伸进桶里，下端两片桨叶 */}
    <mesh position={[0, 0.17, -0.11]} castShadow><cylinderGeometry args={[0.006, 0.006, 0.34, 16]} /><Metal kind="chrome" rough={0.12} /></mesh>
    <mesh position={[0, 0.006, -0.11]} castShadow><boxGeometry args={[0.12, 0.012, 0.1]} /><meshStandardMaterial color="#26282b" roughness={0.55} metalness={0.5} /></mesh>
    <mesh position={[0, 0.3, -0.055]} castShadow><boxGeometry args={[0.012, 0.012, 0.11]} /><Metal kind="aluminum" grain="cast" /></mesh>
    <mesh geometry={g.motor} position={[0, 0.27, 0]} castShadow><meshPhysicalMaterial color="#e8e6df" roughness={0.35} clearcoat={0.5} /></mesh>
    <group ref={paddles}>
      <mesh position-y={0.17} castShadow><cylinderGeometry args={[0.0025, 0.0025, 0.2, 10]} /><Metal kind="stainless" grain="turned" /></mesh>
      {[0, Math.PI].map(a => <mesh key={a} position={[Math.cos(a) * 0.02, 0.085, Math.sin(a) * 0.02]} rotation-y={-a}><boxGeometry args={[0.035, 0.014, 0.0025]} /><Metal kind="stainless" grain="brushed" /></mesh>)}
    </group>
  </group>
}

export default function Lesson1() {
  const [order, setOrder] = useState<Order>('right')
  const [step, setStep] = useState(0)
  const [filtered, setFiltered] = useState(false)
  const [acid, setAcid] = useState(false)
  const [focus, setFocus] = useState<Ion | null>(null)
  const [peek, setPeek] = useState<R | 'HCl' | null>(null)
  const T = useTasks('gewu:seawater:1', TASKS)
  const steps = useMemo(() => purify(ORDERS[order]), [order])
  const reagent = ORDERS[order][Math.min(2, step)]
  const pour = useRun(3.4, () => { setStep(s => s + 1); if (step === 2 && order === 'right') T.check(id => id === 'right') })
  const filt = useRun(4.2, () => { setFiltered(true); if (order === 'wrong') T.check(id => id === 'wrong') })
  const acidRun = useRun(3.2, () => { setAcid(true); if (order === 'right') T.check(id => id === 'acid') })
  const busy = pour.busy || filt.busy || acidRun.busy
  const fresh = () => { pour.snap(0); filt.snap(0); acidRun.snap(0); setStep(0); setFiltered(false); setAcid(false) }
  const resetAll = () => { fresh(); setOrder('right'); setFocus(null); setPeek(null); T.reset() }
  const choose = (o: Order) => { if (busy || o === order) return; setOrder(o); fresh() }

  // 现在溶液里的离子：开始、每加一种试剂、加盐酸以后
  const ions = step === 0 ? SAMPLE : steps[step - 1].ions
  const after = acid ? { ...ions, OH: 0, CO3: 0 } : ions
  const ppt = useMemo(() => { const a: Partial<Record<Ppt, number>> = {}; for (const s of steps.slice(0, step)) for (const [k, v] of Object.entries(s.ppt) as [Ppt, number][]) a[k] = (a[k] ?? 0) + v; return a }, [steps, step])
  const left = leftover(after)
  const task = T.current, inField = !T.done.field

  const { hint, next }: { hint: string; next: 'go' | 'add' | 'filter' | 'acid' | 'order' | 'ask' | null } = (() => {
    if (!task) return { hint: '粗盐精制完了：每种试剂都稍过量，过量的再被后面的除掉。', next: null }
    if (task.id === 'field') return { hint: '看盐田：读出 1 t 海水含盐多少，再去操作台', next: 'go' }
    if (pour.busy) return { hint: `往桶里倒${RN[reagent]}，搅拌…`, next: null }
    if (filt.busy) return { hint: '把桶里的浑浊液倒进漏斗过滤…', next: null }
    if (acidRun.busy) return { hint: '往滤液里滴盐酸，边滴边用 pH 试纸测…', next: null }
    if (task.id === 'ask') return { hint: '回答：能不能先加盐酸再过滤', next: 'ask' }
    if (task.id === 'wrong' && order === 'right') return { hint: '换一个顺序：碳酸钠放在氯化钡之前', next: 'order' }
    if (task.id === 'acid' && order === 'wrong') return { hint: '先用正确的顺序做完：换回“氯化钡 → 氢氧化钠 → 碳酸钠”', next: 'order' }
    if (step < 3) return { hint: `${order === 'wrong' ? '换了顺序：' : ''}加${RN[reagent]}`, next: 'add' }
    if (!filtered) return { hint: order === 'wrong' ? '换了顺序：三种都加完了，过滤' : '三种都加完了，过滤', next: 'filter' }
    if (!acid && order === 'right') return { hint: '往滤液里加盐酸到中性', next: 'acid' }
    return { hint: '换一个顺序：碳酸钠放在氯化钡之前', next: 'order' }
  })()
  const wantOrder: Order = task?.id === 'wrong' ? 'wrong' : 'right'

  // 动画：倒试剂（拿起瓶子、移到桶上方、倾倒、放回）；过滤（桶抬起来倒进漏斗）；加盐酸（瓶子移到滤液上方）
  const pk = pour.busy ? pour.k : 0
  const pourAt = (home: V3, tgt: V3, k: number): V3 => along([0, 0.12, 0.3, 0.7, 0.88, 1], [home, [home[0], home[1] + 0.14, home[2]], [tgt[0] - 0.07, tgt[1] + 0.2, tgt[2] + 0.03], [tgt[0] - 0.07, tgt[1] + 0.2, tgt[2] + 0.03], [home[0], home[1] + 0.14, home[2]], home], k)
  const tilt = (k: number) => ease(seg(k, 0.3, 0.38)) * (1 - ease(seg(k, 0.62, 0.7))) * 1.9
  const bottleAt = (r: R | 'HCl'): { p: V3; t: number; hand: boolean } => {
    if (r !== 'HCl' && pour.busy && r === reagent) return { p: pourAt(HOME[r], BUCKET, pk), t: tilt(pk), hand: pk > 0.04 && pk < 0.96 }
    if (r === 'HCl' && acidRun.busy) return { p: pourAt(HOME.HCl, [FILTRATE[0] + 0.02, FILTRATE[1] - 0.06, FILTRATE[2]], acidRun.k), t: tilt(acidRun.k) * 0.8, hand: acidRun.k > 0.04 && acidRun.k < 0.96 }
    return { p: HOME[r], t: 0, hand: false }
  }
  // 过滤：桶从原处移到漏斗左上方，倾过去，倒完放回
  const fk = filt.busy ? filt.k : 0
  const bucketAt: V3 = filt.busy ? along([0, 0.15, 0.3, 0.75, 0.9, 1], [BUCKET, [BUCKET[0], BUCKET[1] + 0.1, BUCKET[2]], [FUNNEL[0] - 0.13, Y + 0.25, FUNNEL[2]], [FUNNEL[0] - 0.13, Y + 0.25, FUNNEL[2]], [BUCKET[0], BUCKET[1] + 0.1, BUCKET[2]], BUCKET], fk) : BUCKET
  const bucketTilt = filt.busy ? ease(seg(fk, 0.3, 0.42)) * (1 - ease(seg(fk, 0.66, 0.75))) * 1.15 : 0
  const drained = filtered ? 1 : filt.busy ? seg(fk, 0.36, 0.68) : 0
  // 沉淀：每加一种试剂桶底加一层；过滤后都到了滤纸上
  const sedScale = 0.004   // 每克沉淀在桶底堆多厚（m），只为看清，不按比例
  const grow = (p: Ppt) => { const done = ppt[p] ?? 0, cur = pour.busy ? (steps[step]?.ppt[p] ?? 0) * seg(pk, 0.45, 0.95) : 0; return pptMass(p, done + cur) * sedScale * (1 - drained) }
  const sed = (['BaSO4', 'MgOH2', 'CaCO3', 'BaCO3'] as Ppt[]).map((p, i) => ({ h: grow(p), c: ['#f6f5f0', '#e8ece8', '#f1efe8', '#ebe8e0'][i] }))
  const turb = pour.busy ? Math.sin(seg(pk, 0.38, 1) * Math.PI) * 0.9 : 0
  const level = 0.004 + (0.12 + 0.006 * step + (pour.busy ? 0.006 * seg(pk, 0.38, 0.66) : 0)) * (1 - drained)
  const filtrate = drained * 0.07 + (acid ? 0.004 : acidRun.busy ? 0.004 * seg(acidRun.k, 0.4, 0.66) : 0)
  const cake = drained * Math.min(1, Object.values(ppt).reduce((a, b) => a + (b ?? 0), 0) / 0.05)

  const totalPpt = (Object.entries(ppt) as [Ppt, number][]).filter(([, v]) => v > 0)
  const curPeek = peek ? (peek === 'HCl' ? '盐酸：过滤之后加，除去过量的 OH⁻ 和 CO₃²⁻' : `${RN[peek]}：${KILLS[peek]}`) : null
  const labels: Label[] = inField ? [
    { id: 'f1', at: [-130, 1.2, -52], ax: 0.5, className: 'scene-tag key', children: <><small>1 t 海水</small>含盐约 {fix(saltIn(1000), 0)} kg</> },
    { id: 'f2', at: [-186, 0.6, -20], ax: 0.5, name: true, className: 'scene-name', children: '蒸发池' },
    { id: 'f3', at: [-122, 0.6, -10], ax: 0.5, name: true, className: 'scene-name', children: '结晶池' },
    { id: 'f5', at: [-100, 3.8, -40], ax: 0.5, name: true, className: 'scene-name', children: '盐坨' },
    { id: 'f4', at: [-203, 6.4, -36], ax: 0.5, name: true, className: 'scene-name', children: '纳潮闸' },
  ] : [
    { id: 'b', at: [BUCKET[0] - B.r - 0.01, Y + 0.05, BUCKET[2]], ax: 1, className: 'scene-tag -translate-y-1/2', children: <><small>精制桶</small>1 L 粗盐水</> },
    ...(['BaCl2', 'NaOH', 'Na2CO3', 'HCl'] as const).map(r => ({ id: `n${r}`, at: [HOME[r][0], Y - 0.01, HOME[r][2] + 0.06] as V3, ax: 0.5, name: true, className: 'scene-name', children: r === 'HCl' ? '盐酸' : RF[r] })),
    { id: 'nf', at: [FUNNEL[0] + 0.07, Y + 0.24, FUNNEL[2]], ax: 0, name: true, className: 'scene-name', children: '漏斗和滤纸' },
    ...(curPeek ? [{ id: 'pk', at: [(peek === 'HCl' ? HOME.HCl : HOME[peek!])[0], Y + 0.2, (peek === 'HCl' ? HOME.HCl : HOME[peek!])[2]] as V3, ax: 0.5, className: 'scene-tag key -translate-y-full', children: curPeek }] : []),
  ]
  const dots = focus && after[focus] > 0 && !filtered ? { n: Math.min(30, Math.round(after[focus] * 1000)), color: ION[focus].color } : null
  const nextReagent = step < 3 ? steps[step] : null
  return (
    <LabShell title="海水里的化学" lessons={LESSONS} current="1" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['1'], VOICE)} actionsLabel="粗盐精制"
      stage={<Place at={inField ? 'l1f' : 'l1'} labels={labels}>
        {!inField && <>
          <group position={bucketAt}><group position={[0.0, B.h * 0.6, 0]} rotation-z={-bucketTilt}><group position-y={-B.h * 0.6}><Bucket level={level} sed={sed} turb={turb} spin={pour.busy || step > 0 && !filtered} dots={dots} /></group></group></group>
          {filt.busy && fk > 0.36 && fk < 0.7 && <mesh position={[FUNNEL[0] - 0.03, Y + 0.25, FUNNEL[2]]} rotation-z={0.4}><cylinderGeometry args={[0.003, 0.004, 0.06, 8]} /><Liquid color="#e6ece8" opacity={0.7} /></mesh>}
          {filt.busy && fk > 0.15 && fk < 0.85 && <group position={[bucketAt[0] - 0.02, bucketAt[1] + 0.12, bucketAt[2] + 0.09]} rotation={[0.3, 0, -0.2]}><Glove /></group>}
          {(['BaCl2', 'NaOH', 'Na2CO3', 'HCl'] as const).map(r => { const b = bottleAt(r); return <group key={r} position={b.p}>
            <group position={[0.034, 0.1, 0]} rotation-z={b.t}><group position={[-0.034, -0.1, 0]}>
              <group onClick={e => { e.stopPropagation(); setPeek(p => p === r ? null : r) }}><Reagent name={r === 'HCl' ? '盐酸' : RF[r]} band={r === 'HCl' ? '#b5372b' : r === 'NaOH' ? '#3a7d4f' : '#2f6fb3'} liquid="#e8eef0" k={0.85} /></group>
              {b.hand && <group position={[0, 0.088, 0]}><GripV /></group>}
            </group></group>
            {b.t > 1.2 && <mesh position={[0.075, -0.02, 0]}><cylinderGeometry args={[0.0018, 0.0022, 0.07, 8]} /><Liquid color="#e8eef0" opacity={0.75} /></mesh>}
          </group> })}
          {/* 过滤：铁架台的铁圈托着漏斗，下面一只烧杯接滤液 */}
          <group position={[FUNNEL[0], Y, FUNNEL[2] + 0.0]}><Stand rodH={0.42} rodZ={-0.08} rings={[{ y: 0.21, r: 0.04 }]} /></group>
          <group position={[FUNNEL[0], Y + 0.12, FUNNEL[2]]}><Funnel cake={cake} /></group>
          <group position={FILTRATE}><Beaker r={0.036} h={0.1} fill={filtrate} color="#e8eeec" opacity={0.4} /></group>
          {acidRun.busy && acidRun.k > 0.45 && acidRun.k < 0.66 && <mesh position={[FILTRATE[0], Y + 0.06, FILTRATE[2]]}><sphereGeometry args={[0.004, 8, 6]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.7} /></mesh>}
          <group position={[X + 0.62, Y, Z + 0.12]}><EvapDish salt={acid ? 0.6 : 0} /></group>
          {/* pH 试纸：一小本，旁边一条测过的试纸 */}
          <mesh position={[X + 0.46, Y + 0.004, Z + 0.18]} castShadow><boxGeometry args={[0.07, 0.008, 0.03]} /><meshStandardMaterial color="#e0b23a" roughness={0.8} /></mesh>
          {(acid || acidRun.busy) && <mesh position={[X + 0.46, Y + 0.0015, Z + 0.24]} rotation-x={-Math.PI / 2}><planeGeometry args={[0.06, 0.007]} /><meshStandardMaterial color={acid ? '#7bb55a' : '#2f5fa8'} roughness={0.8} /></mesh>}
        </>}
      </Place>}
      lesson={<LessonBlock no="1" title="海水变成精盐" concept="碳酸钠在氯化钡之后，盐酸在过滤之后" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>粗盐里除了泥沙，还有 Ca²⁺、Mg²⁺、SO₄²⁻ 等杂质离子。加稍过量的三种试剂，把它们变成沉淀：</p>
          <ul className="mt-2 flex flex-col gap-1 font-formula text-[14px] text-white/85">
            <li>Ba²⁺ + SO₄²⁻ = BaSO₄↓</li><li>Mg²⁺ + 2OH⁻ = Mg(OH)₂↓</li><li>Ca²⁺ + CO₃²⁻ = CaCO₃↓</li><li>Ba²⁺ + CO₃²⁻ = BaCO₃↓</li>
          </ul>
          <p className="mt-3">每种试剂过量的部分又成了新的杂质，要靠后面的试剂除掉：碳酸钠放在氯化钡后面，顺带除去过量的 Ba²⁺；过滤之后再加盐酸，除去过量的 OH⁻ 和 CO₃²⁻。先加盐酸再过滤，沉淀会重新溶解。</p>
          <p className="mt-3 text-[13.5px] text-white/65">水样里三种杂质的量是为了好算定的，真实的粗盐里还有泥沙、K⁺ 等；沉淀按完全算。桶底沉淀的厚度画大了。</p>
        </>} />}
      finale={T.finale && (
        <Panel className="px-5 py-4">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">两种顺序都做过了</p>
          <p className="mt-1.5 text-[19px] leading-snug font-bold">每种试剂都要稍过量，过量的又得被后面的除掉</p>
          <p className="mt-2 text-[14px] leading-relaxed text-white/70">碳酸钠放在氯化钡后面，盐酸放在过滤后面。顺序反了，最后加的氯化钡过量，Ba²⁺ 留在精盐里。</p>
        </Panel>
      )}
      panel={
        <Panel className="px-4 py-4">
          {inField ? <>
            <div className="text-center">
              <div className="text-[13px] text-white/60">1 t 海水里含盐</div>
              <div className="mt-1 text-[46px] leading-none font-bold tabular-nums">约 {fix(saltIn(1000), 0)}<span className="ml-1 text-[15px] font-medium text-white/55">kg</span></div>
            </div>
            <p className="mt-4 text-[14px] leading-relaxed text-white/75">海水引进盐田，一格格往东流，越晒越浓，到结晶池里析出粗盐。粗盐送到精制车间去除杂质。</p>
          </> : <>
            <div className="text-center">
              <div className="text-[13px] text-white/60">{nextReagent ? `这一步要加 ${RF[nextReagent.reagent]}` : !filtered ? '三种试剂都加完了' : order === 'right' ? '要加的盐酸' : '滤液里还剩'}</div>
              <div className="mt-1 text-[40px] leading-none font-bold tabular-nums">{nextReagent ? fix(nextReagent.add, 3) : !filtered ? '过滤' : order === 'right' ? fix(HCL.hcl, 3) : left.length ? `${ION[left[0]].f} ${fix(after[left[0]], 3)}` : '—'}<span className="ml-1 text-[15px] font-medium text-white/55">{nextReagent || (filtered && order === 'right') || left.length ? 'mol' : ''}</span></div>
              {nextReagent?.reagent === 'Na2CO3' && order === 'right' && <p className="mt-1 text-[12.5px] text-white/60">CO₃²⁻ 同时去找 Ca²⁺ 和 Ba²⁺</p>}
            </div>
            <h2 className="mt-4 text-[12.5px] text-white/55">溶液里的离子（点一种，桶里标出它）</h2>
            <div className="mt-1 flex flex-col">
              {(Object.keys(ION) as Ion[]).map(k => <Row key={k} name={<>{ION[k].f}<span className="ml-1.5 text-[12px] text-white/45">{ION[k].name}</span></>} value={fix(after[k], 3)} unit="mol" dim={after[k] < 1e-9} warn={k === 'Ba' && filtered && order === 'wrong'} hi={focus === k} onClick={() => setFocus(f => f === k ? null : k)} />)}
            </div>
            <h2 className="mt-3 text-[12.5px] text-white/55">生成的沉淀</h2>
            <div className="mt-1 flex flex-col">{totalPpt.length ? totalPpt.map(([k, v]) => <Row key={k} name={PN[k]} value={f2(pptMass(k, v))} unit="g" />) : <Row name="—" value="" dim />}</div>
          </>}
          {T.done.wrong && <Ask q="能不能先加盐酸再过滤？" options={['能', '不能']} answer={1} done={!!T.done.ask} pulse={next === 'ask'} onRight={() => T.check(id => id === 'ask')} why="不能。BaSO₄ 以外的沉淀（Mg(OH)₂、CaCO₃、BaCO₃）都会被盐酸溶解，杂质离子又回到溶液里。" />}
        </Panel>
      }
      actions={<>
        <LabButton primary={next === 'go' || next === 'add'} pulse={next === 'go' || next === 'add'} onClick={() => { if (inField) T.check(id => id === 'field'); else pour.run() }} disabled={!inField && (busy || step >= 3 || (task?.id === 'acid' && order === 'wrong'))}>{inField ? '去操作台' : `加${RN[reagent]}`}</LabButton>
        <LabButton primary={next === 'filter'} pulse={next === 'filter'} onClick={() => filt.run()} disabled={inField || busy || step < 3 || filtered}>过滤</LabButton>
        <LabButton primary={next === 'acid'} pulse={next === 'acid'} onClick={() => acidRun.run()} disabled={inField || busy || !filtered || acid}>加盐酸到中性</LabButton>
      </>}
      extras={
        <Control label="加试剂的顺序">
          <Segmented label="加试剂的顺序" pulse={next === 'order'} want={wantOrder} value={order} disabled={busy || inField} onChange={k => choose(k as Order)} options={(['right', 'wrong'] as Order[]).map(k => ({ value: k, label: ORDER_LABEL[k] }))} />
        </Control>
      }
    />
  )
}
