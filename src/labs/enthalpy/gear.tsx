// 化验台上的器材：烧杯和泡沫保温套、玻璃温度计、简易量热计（可剖开）、环形玻璃搅拌器、量筒、细口瓶、玻璃棒、小木片、
// 镁条、石蕊试纸、手套；第 6 课的小钢瓶、样品瓶、石墨粉盘和燃烧量热仪；拓展的自热包和冰袋。
// 尺寸按米写，乘 M 变成画面单位；每件器材的原点写在它的说明里（多半是底面正中）。
import { useMemo, type ReactNode } from 'react'
import * as THREE from 'three'
import { RoundedBox } from '@react-three/drei'
import { Led, Metal, disc, lathe, shell, type RY } from '@/lab-kit'
import { M } from './live'
import { u } from './layout'
import { bottleLabel, cylinderScale, thermoScale, woodTex } from './mats'
import { revolve } from './shapes'

export const m = (p: RY[]): RY[] => p.map(([r, y]) => [r * M, y * M])
const memo = <K, T>(f: (k: K) => T) => { const c = new Map<K, T>(); return (k: K) => { if (!c.has(k)) c.set(k, f(k)); return c.get(k)! } }

/** 玻璃：容器里还要画东西，用便宜的做法（半透明、不写深度、双面），反光调亮 */
export const GlassMat = ({ tint = '#a6c3c8', opacity = 0.15 }: { tint?: string; opacity?: number }) =>
  <meshPhysicalMaterial color={tint} transparent opacity={Math.min(0.4, opacity * 1.25)} roughness={0.02} metalness={0} clearcoat={1} clearcoatRoughness={0.02} envMapIntensity={3} specularIntensity={1} depthWrite={false} side={THREE.DoubleSide} />
export interface Look { color: string; opacity: number }
export const LOOK = {
  clear: { color: '#cfe4ea', opacity: 0.26 },
  milky: { color: '#eef0ee', opacity: 0.85 },
  paste: { color: '#efeee8', opacity: 0.96 },
} as const
export function LiquidMat({ color, opacity }: Look) {
  return <meshStandardMaterial color={color} transparent opacity={opacity} roughness={0.4} envMapIntensity={0.4} depthWrite={false} />
}
/** 一段液体：圆柱形的液体加一层亮的液面。原点在液体底面正中 */
export function LiquidBody({ r, h, look = LOOK.clear }: { r: number; h: number; look?: Look }) {
  if (h < 0.002) return null
  return <>
    <mesh position={[0, h / 2, 0]} renderOrder={5}><cylinderGeometry args={[r, r * 0.99, h, 40]} /><LiquidMat {...look} /></mesh>
    <mesh position={[0, h + 0.001, 0]} rotation-x={-Math.PI / 2} renderOrder={5}><circleGeometry args={[r, 40]} /><meshPhysicalMaterial color={look.color} transparent opacity={Math.min(0.9, look.opacity + 0.14)} roughness={0.05} clearcoat={0.7} depthWrite={false} /></mesh>
    <mesh position={[0, h - 0.008, 0]} renderOrder={5}><cylinderGeometry args={[r * 1.002, r * 1.002, 0.016, 40, 1, true]} /><meshBasicMaterial color="#eef8fb" transparent opacity={0.3} depthWrite={false} side={THREE.DoubleSide} /></mesh>
  </>
}

// ---------- 烧杯 ----------
export const BEAKER = { 100: { r: 0.026, h: 0.07 }, 250: { r: 0.035, h: 0.095 } } as const
export type Vol = keyof typeof BEAKER
const beakerGeo = memo((vol: Vol) => {
  const { r, h } = BEAKER[vol]
  return shell(m([[0, 0], [r - 0.004, 0], [r, 0.004], [r, h - 0.004], [r + 0.0018, h - 0.0008], [r + 0.0024, h]]), 0.0018 * M, { segs: 56 })
})
/** 一只烧杯，原点在杯底正中。level 液面高度（m，从杯底内面算）；children 放在杯底内面上 */
export function Beaker({ vol, level = 0, look = LOOK.clear, frost = 0, children }: { vol: Vol; level?: number; look?: Look; frost?: number; children?: ReactNode }) {
  const { r, h } = BEAKER[vol], R = r * M, H = h * M, wall = 0.0018 * M
  return <group>
    <mesh geometry={beakerGeo(vol)} renderOrder={6}><GlassMat /></mesh>
    {[0.3, 0.45, 0.6, 0.75].map((q, i) => <mesh key={q} position={[0, H * q, 0]} rotation-y={-0.5}><cylinderGeometry args={[R + 0.003, R + 0.003, 0.012, 24, 1, true, 0, i % 2 ? 0.3 : 0.5]} /><meshBasicMaterial color="#f4f7f8" transparent opacity={0.8} side={THREE.DoubleSide} depthWrite={false} /></mesh>)}
    {/* 外壁结的霜：一层白色的毛面，从下往上长 */}
    {frost > 0.01 && <mesh position-y={H * 0.36 * Math.min(1, frost * 1.2)} renderOrder={7}><cylinderGeometry args={[R + 0.012, R + 0.014, H * 0.72 * Math.min(1, frost * 1.2), 40, 1, true]} /><meshStandardMaterial color="#f4f8fa" roughness={1} transparent opacity={0.72 * frost} depthWrite={false} side={THREE.DoubleSide} /></mesh>}
    <group position-y={wall}>
      {level > 0.001 && <LiquidBody r={R - wall - 0.002} h={level * M} look={look} />}
      {children}
    </group>
  </group>
}
/** 泡沫保温套：套在 100 mL 烧杯外面，白色的泡沫，有厚度；朝镜头剖开半边，看得见里面的溶液。原点在底面正中 */
export function FoamSleeve() {
  const g = useMemo(() => revolve(m([[0, 0], [0.036, 0], [0.036, 0.05]]), 0.0085 * M, true, 48), [])
  return <group>
    <mesh geometry={g.body} castShadow receiveShadow><meshStandardMaterial color="#f1efe8" roughness={0.95} side={THREE.DoubleSide} /></mesh>
    {g.cap && <mesh geometry={g.cap}><meshStandardMaterial color="#e4dfd2" roughness={1} side={THREE.DoubleSide} /></mesh>}
  </group>
}

// ---------- 温度计 ----------
export const THERMO = { len: 0.3, bulb: 0.012, lo: 0, hi: 50 }
/**
 * 玻璃温度计：细玻璃管，下面一只液泡，红色液柱，管子背后一条刻度。原点在液泡底，朝 +y。
 * t 当前温度（℃）；lo、hi 刻度的范围；液柱从刻度的 lo 处算起，高度和温度成正比。
 */
export function Thermometer({ t, lo = THERMO.lo, hi = THERMO.hi, len = THERMO.len }: { t: number; lo?: number; hi?: number; len?: number }) {
  const y0 = 0.03, y1 = len - 0.02, k = Math.max(0, Math.min(1, (t - lo) / (hi - lo)))
  const scale = thermoScale(lo, hi, 1, 5)
  return <group>
    <mesh position-y={u(0.009)} renderOrder={7}><capsuleGeometry args={[u(0.0032), u(0.012), 6, 14]} /><meshStandardMaterial color="#c8232c" roughness={0.3} /></mesh>
    <mesh position-y={u(len / 2)} renderOrder={7}><cylinderGeometry args={[u(0.0036), u(0.0036), u(len), 18]} /><GlassMat opacity={0.32} /></mesh>
    <mesh position-y={u(len + 0.002)}><sphereGeometry args={[u(0.0036), 14, 8, 0, Math.PI * 2, 0, Math.PI / 2]} /><GlassMat opacity={0.32} /></mesh>
    <mesh position-y={u(0.018 + (y0 - 0.018 + k * (y1 - y0)) / 2)}><cylinderGeometry args={[u(0.0011), u(0.0011), u(y0 - 0.018 + k * (y1 - y0)), 8]} /><meshStandardMaterial color="#d22a33" roughness={0.3} emissive="#6a0c10" /></mesh>
    <mesh position={[0, u((y0 + y1) / 2), -u(0.0012)]}><planeGeometry args={[u(0.0062), u(y1 - y0 + 0.012)]} /><meshBasicMaterial map={scale} transparent toneMapped={false} /></mesh>
  </group>
}
/** 温度计上 t ℃ 那一格离液泡底多高（m）：画读数标签用 */
export const thermoY = (t: number, lo = THERMO.lo, hi = THERMO.hi, len = THERMO.len) => 0.03 + Math.max(0, Math.min(1, (t - lo) / (hi - lo))) * (len - 0.05)

// ---------- 简易量热计 ----------
export const CAL = { ri: 0.032, hi: 0.085, ro: 0.062, ho: 0.105, lid: 0.008, therm: [-0.014, 0.006] as [number, number], stir: [0.016, 0.0] as [number, number] }
/**
 * 简易量热计，原点在外筒底面正中。玻璃内筒，外面一只塑料外筒，中间填着白色的隔热泡沫；上面一块杯盖，盖上两个孔插温度计和环形玻璃搅拌器。
 * cut：朝镜头剖开（看得见内筒、隔热层和液体）；level 内筒里的液面（m）；lid 杯盖盖没盖；stir 搅拌器的上下位置（0–1）
 */
export function Calorimeter({ cut, level, lid, stir, look = LOOK.clear, children }: { cut: boolean; level: number; lid: boolean; stir: number; look?: Look; children?: ReactNode }) {
  const C = CAL
  const g = useMemo(() => {
    const outer = revolve(m([[0, 0], [C.ro - 0.004, 0], [C.ro, 0.004], [C.ro, C.ho]]), 0.003 * M, cut, 64)
    const inner = revolve(m([[0, 0], [C.ri - 0.003, 0], [C.ri, 0.003], [C.ri, C.hi], [C.ri + 0.002, C.hi + 0.002]]), 0.0018 * M, cut, 64)
    // 隔热层：内筒和外筒之间的一圈实心泡沫，底下垫一层
    const foamLoop: RY[] = m([[0, 0.003], [C.ro - 0.003, 0.003], [C.ro - 0.003, C.ho - 0.002], [C.ri + 0.0005, C.ho - 0.002], [C.ri + 0.0005, 0.012], [0, 0.012]])
    const pts = foamLoop.map(([r, y]) => new THREE.Vector2(r, y))
    const foam = cut ? new THREE.LatheGeometry(pts, 64, Math.PI / 2, Math.PI) : new THREE.LatheGeometry(pts, 96)
    foam.computeVertexNormals()
    const s = new THREE.Shape(pts), capR = new THREE.ShapeGeometry(s), capL = new THREE.ShapeGeometry(s); capL.scale(-1, 1, 1)
    return { outer, inner, foam, foamCap: cut ? [capR, capL] : [] }
  }, [cut, C])
  const lidGeo = useMemo(() => {
    const sh = new THREE.Shape(); sh.absarc(0, 0, u(C.ro + 0.004), 0, Math.PI * 2, false)
    for (const [x, z, r] of [[C.therm[0], C.therm[1], 0.0045], [C.stir[0], C.stir[1], 0.0035]]) { const h = new THREE.Path(); h.absarc(u(x), -u(z), u(r), 0, Math.PI * 2, true); sh.holes.push(h) }
    const e = 0.0015 * M, geo = new THREE.ExtrudeGeometry(sh, { depth: u(C.lid) - 2 * e, bevelEnabled: true, bevelSize: e, bevelThickness: e, bevelSegments: 2, curveSegments: 40 })
    geo.rotateX(-Math.PI / 2); geo.translate(0, e, 0)
    return geo
  }, [C])
  return <group>
    <mesh geometry={g.outer.body} castShadow receiveShadow><meshPhysicalMaterial color="#e9e7e1" roughness={0.45} clearcoat={0.3} side={THREE.DoubleSide} /></mesh>
    {g.outer.cap && <mesh geometry={g.outer.cap}><meshStandardMaterial color="#b9b6ae" roughness={0.7} side={THREE.DoubleSide} /></mesh>}
    <mesh geometry={g.foam} receiveShadow><meshStandardMaterial color="#fbfaf5" roughness={1} side={THREE.DoubleSide} /></mesh>
    {g.foamCap.map((c, i) => <mesh key={i} geometry={c}><meshStandardMaterial color="#f2efe4" roughness={1} side={THREE.DoubleSide} /></mesh>)}
    <group position-y={u(0.012)}>
      <mesh geometry={g.inner.body} renderOrder={6}><GlassMat opacity={0.2} /></mesh>
      {g.inner.cap && <mesh geometry={g.inner.cap} renderOrder={6}><meshStandardMaterial color="#cfe3e6" roughness={0.1} transparent opacity={0.7} side={THREE.DoubleSide} /></mesh>}
      {level > 0.001 && <group position-y={u(0.0018)}>{cut
        ? <mesh position-y={u(level) / 2} renderOrder={5}><cylinderGeometry args={[u(C.ri - 0.0022), u(C.ri - 0.0022), u(level), 40, 1, false, Math.PI / 2, Math.PI]} /><LiquidMat color="#9fcbe0" opacity={0.62} /></mesh>
        : <LiquidBody r={u(C.ri - 0.0022)} h={u(level)} look={look} />}</group>}
      {children}
    </group>
    {/* 环形玻璃搅拌器：一根玻璃棒，下端弯成一个水平的圆环，套在温度计外面上下搅动 */}
    <group position={[u(C.stir[0]), u(0.016 + stir * 0.03), u(C.stir[1])]}>
      <mesh position-y={u(0.09)} renderOrder={7}><cylinderGeometry args={[u(0.0022), u(0.0022), u(0.18), 12]} /><GlassMat opacity={0.4} /></mesh>
      <mesh position={[-u(0.016), 0, 0]} rotation-x={Math.PI / 2} renderOrder={7}><torusGeometry args={[u(0.016), u(0.0022), 8, 32]} /><GlassMat opacity={0.4} /></mesh>
      <mesh position={[-u(0.008), 0, 0]} rotation-z={Math.PI / 2} renderOrder={7}><cylinderGeometry args={[u(0.0022), u(0.0022), u(0.016), 8]} /><GlassMat opacity={0.4} /></mesh>
    </group>
    {lid && <mesh geometry={lidGeo} position-y={u(C.ho)} castShadow><meshPhysicalMaterial color="#2c3a44" roughness={0.4} clearcoat={0.4} /></mesh>}
  </group>
}

// ---------- 量筒、细口瓶、玻璃棒 ----------
/** 50 mL 量筒：原点在底座底面正中。fill 盛了多少毫升；tag 贴的小标签 */
export function GradCylinder({ fill, tag, band }: { fill: number; tag: string; band: string }) {
  const g = useMemo(() => ({
    tube: shell(m([[0.0115, 0.012], [0.0115, 0.2], [0.0128, 0.203], [0.0135, 0.206]]), 0.0012 * M, { segs: 32 }),
    foot: lathe(m([[0, 0], [0.028, 0], [0.028, 0.004], [0.014, 0.008], [0.0125, 0.013], [0, 0.013]]), { segs: 40 }),
  }), [])
  const H = 0.17, h = Math.max(0, fill) / 50 * H
  return <group>
    <mesh geometry={g.foot} castShadow><GlassMat opacity={0.3} /></mesh>
    <mesh geometry={g.tube} renderOrder={6}><GlassMat opacity={0.2} /></mesh>
    {h > 0.001 && <group position-y={u(0.013)}><LiquidBody r={u(0.0098)} h={u(h)} /></group>}
    <mesh position={[0, u(0.013 + H / 2), u(0.0117)]}><planeGeometry args={[u(0.009), u(H + 0.006)]} /><meshBasicMaterial map={cylinderScale()} transparent toneMapped={false} /></mesh>
    <mesh position={[0, u(0.19), u(0.0118)]} rotation-y={0}><planeGeometry args={[u(0.016), u(0.01)]} /><meshStandardMaterial map={bottleLabel(tag, band)} roughness={0.7} /></mesh>
  </group>
}
/** 细口瓶（500 mL）：瓶身装着溶液，磨口塞，贴标签。原点在瓶底正中 */
export function ReagentBottle({ label, band, sub, brown = false, level = 0.07, look = LOOK.clear }: { label: string; band?: string; sub?: string; brown?: boolean; level?: number; look?: Look }) {
  const g = useMemo(() => shell(m([[0, 0], [0.028, 0], [0.032, 0.004], [0.032, 0.08], [0.012, 0.1], [0.0095, 0.104], [0.0095, 0.12]]), 0.002 * M, { segs: 40 }), [])
  return <group>
    <mesh geometry={g} renderOrder={6}><GlassMat tint={brown ? '#5a3010' : undefined} opacity={brown ? 0.6 : 0.2} /></mesh>
    <mesh position-y={(0.003 + level / 2) * M} renderOrder={5}><cylinderGeometry args={[0.0295 * M, 0.0295 * M, level * M, 32]} /><LiquidMat {...look} /></mesh>
    <mesh position={[0, 0.046 * M, 0]} rotation-y={0.25}><cylinderGeometry args={[0.0325 * M, 0.0325 * M, 0.034 * M, 32, 1, true, -0.9, 1.8]} /><meshStandardMaterial map={bottleLabel(label, band, sub)} roughness={0.7} side={THREE.DoubleSide} /></mesh>
    <mesh position-y={0.124 * M}><cylinderGeometry args={[0.0085 * M, 0.0075 * M, 0.012 * M, 24]} /><GlassMat opacity={0.45} /></mesh>
    <mesh position-y={0.134 * M} scale={[1, 0.45, 1]}><sphereGeometry args={[0.013 * M, 24, 12]} /><GlassMat opacity={0.45} /></mesh>
  </group>
}
/** 广口瓶：装固体试剂的，瓶口宽，塑料盖。原点在瓶底 */
export function WideJar({ label, band, fill = '#f4f3ee' }: { label: string; band?: string; fill?: string }) {
  const g = useMemo(() => shell(m([[0, 0], [0.026, 0], [0.029, 0.004], [0.029, 0.07], [0.022, 0.08], [0.022, 0.09]]), 0.002 * M, { segs: 40 }), [])
  return <group>
    <mesh geometry={g} renderOrder={6}><GlassMat opacity={0.22} /></mesh>
    <mesh position-y={u(0.03)}><cylinderGeometry args={[u(0.026), u(0.026), u(0.05), 32]} /><meshStandardMaterial color={fill} roughness={0.95} /></mesh>
    <mesh position-y={u(0.093)}><cylinderGeometry args={[u(0.024), u(0.024), u(0.014), 32]} /><meshStandardMaterial color="#2b2f34" roughness={0.5} /></mesh>
    <mesh position={[0, u(0.04), 0]} rotation-y={0.2}><cylinderGeometry args={[u(0.0295), u(0.0295), u(0.028), 32, 1, true, -0.9, 1.8]} /><meshStandardMaterial map={bottleLabel(label, band)} roughness={0.7} side={THREE.DoubleSide} /></mesh>
  </group>
}
/** 玻璃棒：原点在下端，沿 y 朝上 */
export function GlassRod({ len = 0.2 }: { len?: number }) {
  return <mesh position-y={u(len / 2)} renderOrder={7}><capsuleGeometry args={[u(0.0025), u(len - 0.005), 4, 10]} /><GlassMat opacity={0.42} /></mesh>
}
/** 一块小木片：薄木板，原点在底面正中。wet：上面滴的几滴水 */
export function WoodChip({ wet = true }: { wet?: boolean }) {
  const map = useMemo(() => { const t = woodTex().clone(); t.repeat.set(0.4, 0.4); t.needsUpdate = true; return t }, [])
  return <group>
    <RoundedBox args={[u(0.1), u(0.006), u(0.07)]} radius={u(0.0015)} smoothness={2} position-y={u(0.003)} castShadow receiveShadow><meshStandardMaterial map={map} roughness={0.7} /></RoundedBox>
    {wet && [[-0.012, 0.01], [0.015, -0.006], [0.004, 0.016]].map(([x, z], i) => <mesh key={i} position={[u(x), u(0.0062), u(z)]} scale={[1, 0.25, 1]}><sphereGeometry args={[u(0.006), 16, 8]} /><meshPhysicalMaterial color="#d8eef4" transparent opacity={0.55} roughness={0.02} clearcoat={1} /></mesh>)}
  </group>
}
/** 一段镁条：银白色的细窄金属带，打磨过；弯成一点弧。原点在中点 */
export function MgRibbon({ len = 0.04 }: { len?: number }) {
  const g = useMemo(() => { const gg = new THREE.BoxGeometry(u(len), u(0.0004), u(0.003), 24, 1, 1); const p = gg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setY(i, p.getY(i) + Math.sin(x / u(len) * Math.PI) * u(0.003)) } gg.computeVertexNormals(); return gg }, [len])
  return <mesh geometry={g} castShadow><Metal kind="aluminum" grain="brushed" rough={0.25} /></mesh>
}
/** 一条石蕊试纸：湿润的红色，k 从 0 到 1 慢慢变蓝。原点在纸条中点 */
export function LitmusStrip({ k }: { k: number }) {
  const col = new THREE.Color('#d9586a').lerp(new THREE.Color('#3f66c9'), Math.max(0, Math.min(1, k)))
  return <mesh castShadow><boxGeometry args={[u(0.06), u(0.0006), u(0.008)]} /><meshStandardMaterial color={col} roughness={0.9} /></mesh>
}
/** 一张砂纸：原点在底面正中 */
export function SandPaper() {
  return <mesh position-y={u(0.0004)} rotation-y={0.3} receiveShadow><boxGeometry args={[u(0.05), u(0.0008), u(0.04)]} /><meshStandardMaterial color="#9b7a52" roughness={1} /></mesh>
}

// ---------- 手套 ----------
const FINGER = (() => { const c = new THREE.CatmullRomCurve3([[0, 0, 0], [0, -1.3, 1.1], [0, -2.5, 0.6], [0, -2.8, -0.9], [0, -2.1, -1.9]].map(p => new THREE.Vector3(p[0], p[1], p[2]))); return new THREE.TubeGeometry(c, 20, 0.9, 10) })()
/**
 * 一只握着东西的手：蓝色丁腈手套、袖口，一截白色实验服的袖子往手腕方向伸出去。
 * 握着的东西从拳心穿过，拳心在原点；手腕朝 +y，手背朝 −z。s 是大小
 */
export function Glove({ s = 0.0068 * M }: { s?: number }) {
  const glove = <meshStandardMaterial color="#4f7fc8" roughness={0.55} />
  return <group scale={s}><group position={[0, -0.2, -0.9]}>
    <RoundedBox args={[8.4, 7.4, 6.2]} radius={2.4} smoothness={3} position={[0, 4.6, -0.8]} castShadow>{glove}</RoundedBox>
    {[-2.9, -0.95, 0.95, 2.9].map((x, i) => <mesh key={x} geometry={FINGER} position={[x, 1.6, 1.4]} scale={[1, 0.95 - Math.abs(i - 1.5) * 0.06, 1]} castShadow>{glove}</mesh>)}
    <mesh position={[4.2, 1.8, 1.6]} rotation={[0.5, 0, 0.9]} castShadow><capsuleGeometry args={[1.05, 3.2, 6, 12]} />{glove}</mesh>
    <mesh position={[0, 9.4, -0.8]} castShadow><cylinderGeometry args={[4.5, 4.2, 4, 24]} />{glove}</mesh>
    <mesh position={[0, 16.4, -0.8]} castShadow><cylinderGeometry args={[5.2, 4.6, 10, 24, 1, true]} /><meshStandardMaterial color="#e6e6e1" roughness={0.85} side={THREE.DoubleSide} /></mesh>
    <mesh position={[0, 25.4, -0.8]}><cylinderGeometry args={[5.4, 5.2, 8, 24, 1, true]} /><meshStandardMaterial color="#e6e6e1" roughness={0.85} transparent opacity={0.35} depthWrite={false} side={THREE.DoubleSide} /></mesh>
  </group></group>
}

// ---------- 第 6 课：样品和燃烧量热仪 ----------
/** 小钢瓶：气体样品，原点在瓶底。color 瓶身漆色；字写在标签上 */
export function SmallCylinder({ color, label }: { color: string; label: string }) {
  const g = useMemo(() => lathe(m([[0, 0], [0.04, 0], [0.045, 0.006], [0.045, 0.26], [0.036, 0.29], [0.014, 0.305], [0.014, 0.32], [0, 0.32]]), { segs: 48 }), [])
  return <group>
    <mesh geometry={g} castShadow receiveShadow><meshPhysicalMaterial color={color} roughness={0.35} clearcoat={0.6} clearcoatRoughness={0.25} /></mesh>
    <mesh position-y={u(0.34)}><cylinderGeometry args={[u(0.012), u(0.014), u(0.04), 20]} /><Metal kind="brass" grain="turned" /></mesh>
    <mesh position={[u(0.018), u(0.345), 0]} rotation-z={Math.PI / 2}><cylinderGeometry args={[u(0.005), u(0.005), u(0.02), 12]} /><Metal kind="brass" /></mesh>
    <mesh position-y={u(0.37)}><cylinderGeometry args={[u(0.018), u(0.018), u(0.008), 20]} /><meshStandardMaterial color="#2b2f34" roughness={0.5} /></mesh>
    <mesh position={[0, u(0.16), 0]} rotation-y={0.1}><cylinderGeometry args={[u(0.0455), u(0.0455), u(0.05), 32, 1, true, -0.7, 1.4]} /><meshStandardMaterial map={bottleLabel(label, '#2a2e33')} roughness={0.7} side={THREE.DoubleSide} /></mesh>
  </group>
}
/** 一只瓷蒸发皿里盛着黑色的石墨粉。原点在底面正中 */
export function GraphiteDish() {
  const g = useMemo(() => shell(m([[0, 0], [0.02, 0], [0.04, 0.012], [0.05, 0.022]]), 0.0025 * M, { segs: 48 }), [])
  return <group>
    <mesh geometry={g} castShadow receiveShadow><meshPhysicalMaterial color="#f4f2ec" roughness={0.25} clearcoat={0.7} /></mesh>
    <mesh position-y={u(0.012)} scale={[1, 0.22, 1]}><sphereGeometry args={[u(0.036), 32, 16]} /><meshStandardMaterial color="#1e1f21" roughness={0.9} /></mesh>
  </group>
}
/**
 * 燃烧量热仪（示意）：一台灰白色的台式仪器，上面一只不锈钢的氧弹筒，正面一块读数屏、一排按键。原点在底面正中。
 * on：正在燃烧（筒口一圈亮）；text：屏上的读数
 */
export function BombCalorimeter({ text, on }: { text: string; on: boolean }) {
  const top = useMemo(() => disc(u(0.07), u(0.014), { hole: u(0.045) }), [])
  return <group>
    <RoundedBox args={[u(0.3), u(0.16), u(0.24)]} radius={u(0.012)} smoothness={3} position-y={u(0.08)} castShadow receiveShadow><meshPhysicalMaterial color="#e7e8e4" roughness={0.4} clearcoat={0.4} /></RoundedBox>
    <mesh position={[0, u(0.155), u(0.121)]} rotation-x={-0.4}><planeGeometry args={[u(0.27), u(0.03)]} /><meshStandardMaterial color="#c7cac6" roughness={0.6} /></mesh>
    <Led text={text} w={u(0.13)} h={u(0.05)} position={[-u(0.06), u(0.09), u(0.1205)]} />
    {[0, 1, 2].map(i => <mesh key={i} position={[u(0.06 + i * 0.03), u(0.07), u(0.122)]} rotation-x={Math.PI / 2}><cylinderGeometry args={[u(0.009), u(0.009), u(0.004), 20]} /><meshStandardMaterial color={i === 0 ? '#2f8f6b' : '#5b6166'} roughness={0.4} /></mesh>)}
    <mesh geometry={top} position={[u(0.06), u(0.16), -u(0.03)]}><Metal kind="stainless" grain="turned" /></mesh>
    <mesh position={[u(0.06), u(0.2), -u(0.03)]} castShadow><cylinderGeometry args={[u(0.04), u(0.04), u(0.08), 40]} /><Metal kind="stainless" grain="brushed" /></mesh>
    <mesh position={[u(0.06), u(0.245), -u(0.03)]}><cylinderGeometry args={[u(0.03), u(0.036), u(0.012), 32]} /><Metal kind="steel" grain="turned" /></mesh>
    {[-1, 1].map(s => <mesh key={s} position={[u(0.06 + s * 0.012), u(0.262), -u(0.03)]}><cylinderGeometry args={[u(0.003), u(0.003), u(0.022), 10]} /><Metal kind="brass" /></mesh>)}
    {on && <mesh position={[u(0.06), u(0.168), -u(0.03)]} rotation-x={-Math.PI / 2}><ringGeometry args={[u(0.042), u(0.05), 40]} /><meshBasicMaterial color="#ffb86b" toneMapped={false} /></mesh>}
  </group>
}

// ---------- 拓展 2：自热包和冰袋 ----------
/** 自热饭盒的发热包：一只扁平的无纺布袋子，放在塑料外盒的底槽里。原点在外盒底面正中；wet 加了水（冒着热气的边缘湿了） */
export function HeatPack({ wet }: { wet: boolean }) {
  return <group>
    <RoundedBox args={[u(0.16), u(0.05), u(0.11)]} radius={u(0.008)} smoothness={3} position-y={u(0.025)} castShadow receiveShadow><meshPhysicalMaterial color="#d24b2e" roughness={0.45} clearcoat={0.4} transparent opacity={0.96} /></RoundedBox>
    <RoundedBox args={[u(0.13), u(0.012), u(0.085)]} radius={u(0.004)} smoothness={2} position-y={u(0.054)} receiveShadow><meshStandardMaterial color={wet ? '#9c968a' : '#e9e6dc'} roughness={1} /></RoundedBox>
    {wet && <mesh position-y={u(0.061)} rotation-x={-Math.PI / 2}><planeGeometry args={[u(0.12), u(0.075)]} /><meshPhysicalMaterial color="#cfe4ea" transparent opacity={0.35} roughness={0.05} clearcoat={1} depthWrite={false} /></mesh>}
  </group>
}
/** 冰袋：一只鼓起来的透明塑料袋，里面是白色的固体颗粒和一只小水囊。原点在底面正中；burst 水囊捏破了 */
export function IcePack({ burst }: { burst: boolean }) {
  return <group>
    <mesh position-y={u(0.018)} scale={[1, 0.28, 0.72]} castShadow receiveShadow><sphereGeometry args={[u(0.075), 40, 20]} /><meshPhysicalMaterial color={burst ? '#e9f1f4' : '#f3f3ee'} roughness={0.25} clearcoat={0.9} transparent opacity={0.85} /></mesh>
    {!burst && <mesh position={[u(0.02), u(0.024), 0]} scale={[1, 0.4, 0.8]}><sphereGeometry args={[u(0.026), 24, 12]} /><meshPhysicalMaterial color="#cfe6f0" transparent opacity={0.6} roughness={0.05} clearcoat={1} /></mesh>}
    <mesh position={[-u(0.068), u(0.018), 0]}><boxGeometry args={[u(0.01), u(0.006), u(0.1)]} /><meshStandardMaterial color="#d8dcd8" roughness={0.6} /></mesh>
  </group>
}
