// 元素周期律 · 第 4 课的器材：墙第 1 列前的碱金属台。
// 台上一只圆形玻璃水槽，半槽滴了酚酞的水，上面盖一块方玻璃片；后排三只广口瓶（锂封在石蜡里，钠、钾泡在煤油里），
// 一只酚酞滴瓶、一把小刀、一张滤纸、一块切金属用的玻璃片。戴手套的手用镊子夹一小块金属，挪开玻璃片投进水里，再盖上。
// 墙上第 1 列的格子里各有一只小原子模型，大小按原子半径。
import { useMemo } from 'react'
import * as THREE from 'three'
import { RoundedBox } from '@react-three/drei'
import { Metal, shell, useRipple, type Label } from '@/lab-kit'
import { DropBottle, Glove, LOOK, LiquidMat, Glass } from './gear'
import { bottleLabel } from './mats'
import { Bubbles, Puffs } from './fx'
import { AtomMini } from './atom'
import { ALKALI, radius, shells, type AlkaliKey } from './physics'
import { cellAt } from './wall'
import { M, Place, ST, TOP, type SpotKey, type V3 } from './world'
import { ease, lerp, mixHex, seg } from './parts'

const u = (v: number) => v * M
const X = u(ST.l4[0]), Z0 = u(ST.l4[1]), Y = u(TOP)
export const TROUGH: V3 = [X + u(0.02), Y, Z0 + u(0.15)]
const TR = 0.12, TH = 0.085, WATER = 0.05
const JAR: Record<AlkaliKey, V3> = { li: [X - u(0.13), Y, Z0 - u(0.03)], na: [X - u(0.04), Y, Z0 - u(0.05)], k: [X + u(0.05), Y, Z0 - u(0.04)] }
/** 一次投料的时间表（秒）：夹起、移过去、挪开玻璃片、投下、盖上，然后反应 */
export const DROP = { lift: 1.4, move: 2.4, open: 2.9, drop: 3.3, close: 4.0, end: 9.5 }
const ORDER: AlkaliKey[] = ['li', 'na', 'k']

function Jar({ at, kind }: { at: V3; kind: AlkaliKey }) {
  const g = useMemo(() => shell([[0, 0], [u(0.034), 0], [u(0.038), u(0.004)], [u(0.038), u(0.075)], [u(0.03), u(0.088)], [u(0.028), u(0.1)]], u(0.0025), { segs: 40 }), [])
  const tex = useMemo(() => bottleLabel(kind === 'li' ? '锂' : kind === 'na' ? '钠' : '钾', '#c8372d'), [kind])
  const wax = kind === 'li'
  return <group position={at}>
    <mesh geometry={g} renderOrder={6}><Glass opacity={0.22} /></mesh>
    {/* 煤油（淡黄、透明）或石蜡（乳白、不透明），里面几块灰白表皮的金属 */}
    <mesh position-y={u(0.032)} renderOrder={5}><cylinderGeometry args={[u(0.034), u(0.034), u(0.058), 28]} />{wax ? <meshStandardMaterial color="#efe9d8" roughness={0.6} transparent opacity={0.92} /> : <LiquidMat color="#efe2a6" opacity={0.35} />}</mesh>
    {[[-0.012, 0.012, 0.004], [0.01, 0.01, -0.008], [0.0, 0.016, 0.012]].map(([x, y, z], i) => <RoundedBox key={i} args={[u(0.014), u(0.01), u(0.012)]} radius={u(0.002)} position={[u(x), u(y), u(z)]} rotation-y={i}><meshStandardMaterial color={kind === 'k' ? '#a7a69c' : '#b9b7ae'} roughness={0.7} metalness={0.3} /></RoundedBox>)}
    {/* 磨口玻璃塞 */}
    <mesh position-y={u(0.106)}><cylinderGeometry args={[u(0.03), u(0.026), u(0.014), 28]} /><Glass opacity={0.45} /></mesh>
    <mesh position-y={u(0.118)} scale={[1, 0.4, 1]}><sphereGeometry args={[u(0.024), 24, 12]} /><Glass opacity={0.45} /></mesh>
    <mesh position={[0, u(0.05), 0]} rotation-y={0.3}><cylinderGeometry args={[u(0.0385), u(0.0385), u(0.028), 28, 1, true, -0.8, 1.6]} /><meshStandardMaterial map={tex} roughness={0.7} side={THREE.DoubleSide} /></mesh>
  </group>
}

/** 镊子：两片不锈钢片，尾部焊在一起，夹口在 −y 端。原点在夹口 */
function Tweezers() {
  return <group>{[-1, 1].map(s => <mesh key={s} position={[s * u(0.003), u(0.06), 0]} rotation-z={s * 0.04}><boxGeometry args={[u(0.004), u(0.12), u(0.008)]} /><Metal kind="stainless" grain="brushed" /></mesh>)}</group>
}

export interface Run { kind: AlkaliKey; t: number }
export default function Scene4({ view, run, pink, labels }: { view: SpotKey; run: Run | null; pink: number; labels: Label[] }) {
  return <Place at={view} labels={labels}><Gear run={run} pink={pink} /><Column /></Place>
}

/** 墙上第 1 列：锂到铯五格里的小原子模型 */
function Column() {
  return <>{[3, 11, 19, 37, 55].map((z, i) => { const c = cellAt(z, 0.1); return <AtomMini key={z} at={c} r={radius(z) * 0.85} shells={shells(z)} pull={1.1 - i * 0.18} spin={0.5} /> })}</>
}

function Gear({ run, pink }: { run: Run | null; pink: number }) {
  const geo = useMemo(() => ({
    trough: shell([[0, 0], [u(TR - 0.012), 0], [u(TR), u(0.01)], [u(TR), u(TH - 0.004)], [u(TR + 0.003), u(TH)]], u(0.006), { segs: 72 }),
  }), [])
  const t = run?.t ?? 0, kind = run?.kind ?? 'na', lvl = ALKALI[kind].level
  // 手和镊子：从瓶口到水槽上方，再落下
  const jar = JAR[kind], above: V3 = [TROUGH[0] + u(0.03), Y + u(0.135), TROUGH[2] + u(0.02)]
  const k1 = ease(seg(t, 0, DROP.lift)), k2 = ease(seg(t, DROP.lift, DROP.move)), k3 = seg(t, DROP.move, DROP.drop), back = ease(seg(t, DROP.close, DROP.close + 1.2))
  const tip: V3 = !run ? [X + u(0.19), Y + u(0.07), Z0 + u(0.19)] : t < DROP.lift ? [jar[0], lerp(Y + u(0.15), Y + u(0.05), Math.sin(k1 * Math.PI)) + u(0.03), jar[2]]
    : [lerp(jar[0], above[0], k2), lerp(Y + u(0.15), above[1], k2) - Math.sin(k3 * Math.PI) * u(0.04), lerp(jar[2], above[2], k2)]
  const away: V3 = [lerp(tip[0], X + u(0.19), back), lerp(tip[1], Y + u(0.07), back), lerp(tip[2], Z0 + u(0.19), back)]
  const hand = run && t > DROP.close ? away : tip
  const holding = run && t < DROP.drop
  // 玻璃片：投料时往外推开一条缝，投完推回来
  const slide = run ? ease(seg(t, DROP.move - 0.3, DROP.open)) - ease(seg(t, DROP.drop + 0.1, DROP.close)) : 0
  // 金属在水面上：落下、然后按剧烈程度游动、变小
  const r0 = 0.011, live = run && t >= DROP.drop
  const tr = Math.max(0, t - DROP.drop - 0.25), life = [0, 6.5, 5.2, 3.8][lvl]
  const left = 1 - Math.min(1, tr / life), speed = [0, 0.25, 1.1, 1.8][lvl]
  const fallY = Y + u(0.006 + WATER) + u(0.07) * Math.max(0, 1 - (t - DROP.drop) / 0.25) ** 2
  const ang = tr * speed * 2.1, amp = [0, 0.02, 0.07, 0.085][lvl] * Math.min(1, tr * 2)
  const piece: V3 = [TROUGH[0] + u(amp * Math.sin(ang * 1.3) + 0.01), live ? fallY : 0, TROUGH[2] + u(amp * Math.sin(ang * 0.9 + 1.2) * 0.8)]
  const ball = lvl >= 2 && tr > 0.3
  const water = mixHex('#cfe4ea', '#e0185f', pink)
  const ripple = useRipple(3, 0.02)
  return <>
    {/* 水槽：有壁厚的圆玻璃槽，半槽水 */}
    <group position={TROUGH}>
      <mesh geometry={geo.trough} renderOrder={6}><Glass opacity={0.18} /></mesh>
      <mesh position-y={u(0.006 + WATER / 2)} renderOrder={5}><cylinderGeometry args={[u(TR - 0.0065), u(TR - 0.0065), u(WATER), 72]} /><meshStandardMaterial color={water} transparent opacity={0.28 + pink * 0.5} roughness={0.2} depthWrite={false} emissive={water} emissiveIntensity={pink * 0.25} /></mesh>
      <mesh position-y={u(0.006 + WATER + 0.0005)} rotation-x={-Math.PI / 2} renderOrder={5}><circleGeometry args={[u(TR - 0.0065), 72]} /><meshPhysicalMaterial color={water} normalMap={ripple} normalScale={[0.25, 0.25]} transparent opacity={0.45 + pink * 0.35} roughness={0.04} clearcoat={1} envMapIntensity={1.8} depthWrite={false} /></mesh>
      {/* 凹液面：贴着内壁一圈亮边 */}
      <mesh position-y={u(0.006 + WATER - 0.002)} renderOrder={6}><cylinderGeometry args={[u(TR - 0.006), u(TR - 0.006), u(0.005), 72, 1, true]} /><meshBasicMaterial color="#f2fbff" transparent opacity={0.35} depthWrite={false} side={THREE.DoubleSide} /></mesh>
    </group>
    {/* 玻璃片：盖在槽口，投料时推开 */}
    <mesh position={[TROUGH[0] + u(0.03 + slide * 0.11), Y + u(TH + 0.003), TROUGH[2]]} renderOrder={8}><boxGeometry args={[u(0.3), u(0.004), u(0.3)]} /><meshPhysicalMaterial color="#d8e6e8" transparent opacity={0.22} roughness={0.03} clearcoat={1} envMapIntensity={2.4} depthWrite={false} /></mesh>
    {ORDER.map(k => <Jar key={k} at={JAR[k]} kind={k} />)}
    <group position={[X + u(0.2), Y, Z0 - u(0.04)]}><DropBottle label="酚酞" look={LOOK.clear} /></group>
    {/* 玻璃片上的小刀 */}
    <mesh position={[X - u(0.3), Y + u(0.003), Z0 + u(0.12)]} receiveShadow><boxGeometry args={[u(0.12), u(0.004), u(0.1)]} /><meshPhysicalMaterial color="#d8e6e8" transparent opacity={0.3} roughness={0.03} clearcoat={1} /></mesh>
    <group position={[X - u(0.3), Y + u(0.007), Z0 + u(0.12)]} rotation-y={0.5}>
      <mesh position-x={u(0.03)}><boxGeometry args={[u(0.06), u(0.003), u(0.014)]} /><Metal kind="stainless" grain="brushed" /></mesh>
      <RoundedBox args={[u(0.06), u(0.008), u(0.014)]} radius={u(0.003)} position-x={-u(0.03)}><meshStandardMaterial color="#2b2f33" roughness={0.5} /></RoundedBox>
    </group>
    {/* 戴手套的手和镊子 */}
    {/* 不用的时候，镊子平放在台面上；用的时候戴手套的手拿起来 */}
    {!run && <group position={[X + u(0.15), Y + u(0.003), Z0 + u(0.02)]} rotation={[Math.PI / 2, 0, 1.3]}><Tweezers /></group>}
    {run && <group position={hand}>
      <Tweezers />
      <group position-y={u(0.1)}><Glove /></group>
      {holding && <mesh position-y={-u(0.004)}><boxGeometry args={[u(0.016), u(0.01), u(0.014)]} /><meshStandardMaterial color="#c9c7be" roughness={0.6} metalness={0.4} /></mesh>}
    </group>}
    {live && left > 0.02 && <>
      {ball ? <mesh position={piece}><sphereGeometry args={[u(r0 * (0.4 + 0.6 * left)), 20, 14]} /><Metal kind="chrome" /></mesh>
        : <mesh position={piece}><boxGeometry args={[u(0.017 * (0.5 + 0.5 * left)), u(0.008), u(0.015 * (0.5 + 0.5 * left))]} /><meshStandardMaterial color="#cfcdc5" roughness={0.45} metalness={0.5} /></mesh>}
      <Bubbles at={[piece[0], Y + u(0.03), piece[2]]} top={u(0.026)} on rate={[0, 14, 40, 60][lvl]} r={u(0.0018)} spread={u(0.012)} speed={u(0.05)} seed={lvl} />
      {/* 钾：小球上带紫色的火焰 */}
      {lvl === 3 && tr > 0.15 && <>
        <mesh position={[piece[0], piece[1] + u(0.012), piece[2]]} scale={[1, 1.8 + Math.sin(t * 40) * 0.3, 1]}><sphereGeometry args={[u(0.008), 16, 12]} /><meshBasicMaterial color="#c9a2ff" transparent opacity={0.7} toneMapped={false} depthWrite={false} /></mesh>
        <pointLight position={[piece[0], piece[1] + u(0.02), piece[2]]} intensity={6} distance={u(0.4)} color="#c8a6ff" />
        <Puffs at={[piece[0], piece[1] + u(0.015), piece[2]]} on opt={{ rate: 18, life: 0.6, size: [u(0.006), u(0.02)], speed: u(0.06), color: '#d9c4ff', opacity: 0.55, spread: 0.4 }} />
      </>}
    </>}
  </>
}
export const ORDER4 = ORDER
