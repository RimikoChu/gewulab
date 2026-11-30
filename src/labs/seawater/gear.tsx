// 化验台上的器材：烧杯、试管和试管架、试剂瓶、滴瓶和滴管、铁架台和夹子、酒精灯、玻璃导管和胶管、集气瓶和玻璃片、
// 圆底烧瓶和分液漏斗、洗气瓶、玻璃水槽、量筒、坩埚和泥三角、三脚架、电子天平、气球、木条、漏斗、蒸发皿、手套。
// 尺寸按米，原点都在器材的底面正中（另有说明的除外）。玻璃用有壁厚的薄壳，里面的液体、固体各画一层。
import { useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Led, Metal, disc, lathe, shell, type RY } from '@/lab-kit'
import { Flame } from './fx'
import { tagTex } from './mats'
import { pipeGeo, type V3 } from './parts'

/** 便宜的玻璃：薄、透明、反光（里面还要画东西，所以不用折射） */
export const Glass = ({ opacity = 0.14, color = '#cfe0e2' }: { opacity?: number; color?: string }) => <meshPhysicalMaterial color={color} transparent opacity={opacity} roughness={0.03} clearcoat={1} clearcoatRoughness={0.03} envMapIntensity={1.6} depthWrite={false} side={THREE.DoubleSide} />
/** 杯口、管口的一圈亮边：玻璃的轮廓靠它显出来 */
export const Rim = ({ r, y, t = 0.0011 }: { r: number; y: number; t?: number }) => <mesh position-y={y} rotation-x={Math.PI / 2} renderOrder={10}><torusGeometry args={[r, t, 8, 40]} /><meshPhysicalMaterial color="#eef6f6" transparent opacity={0.7} roughness={0.05} clearcoat={1} envMapIntensity={1.6} /></mesh>
/** 液体：有颜色的用不透明一点的材质，颜色才饱和 */
export const Liquid = ({ color, opacity = 0.75, glow = 0 }: { color: string; opacity?: number; glow?: number }) => <meshStandardMaterial color={color} emissive={color} emissiveIntensity={glow} transparent opacity={opacity} roughness={0.2} envMapIntensity={0.6} depthWrite={false} />
const Rubber = ({ color = '#3a302b' }: { color?: string }) => <meshStandardMaterial color={color} roughness={0.8} />

// ---------- 烧杯 ----------
/** 烧杯：r 半径，h 高，带一圈翻边和白色刻度；fill 是液面高（m），color 液体的颜色 */
export function Beaker({ r = 0.034, h = 0.09, fill = 0, color = '#dfeaec', opacity = 0.45, marks = true, children }: { r?: number; h?: number; fill?: number; color?: string; opacity?: number; marks?: boolean; children?: ReactNode }) {
  const g = useMemo(() => shell([[0, 0], [r - 0.003, 0], [r, 0.003], [r, h - 0.004], [r + 0.0025, h]], 0.0022, { segs: 48 }), [r, h])
  return <group>
    {fill > 0.002 && <mesh position-y={0.0022 + fill / 2} renderOrder={5}><cylinderGeometry args={[r - 0.0026, r - 0.0026, fill, 40]} /><Liquid color={color} opacity={opacity} /></mesh>}
    {children}
    <mesh geometry={g} renderOrder={8}><Glass /></mesh>
    <Rim r={r + 0.0018} y={h} /><Rim r={r - 0.001} y={0.0015} t={0.0009} />
    {marks && [0.35, 0.5, 0.65, 0.8].map((q, i) => <mesh key={q} position-y={h * q} rotation-y={0.4}><cylinderGeometry args={[r + 0.0004, r + 0.0004, 0.0014, 24, 1, true, 0, i % 2 ? 0.25 : 0.42]} /><meshBasicMaterial color="#f4f7f8" transparent opacity={0.75} side={THREE.DoubleSide} depthWrite={false} /></mesh>)}
  </group>
}

// ---------- 试管 ----------
/** 试管：r 半径，len 长，圆底，口上一圈翻边。原点在管底，管口朝上 */
export function TestTube({ r = 0.009, len = 0.15, children }: { r?: number; len?: number; children?: ReactNode }) {
  const g = useMemo(() => shell([[0, 0], [r * 0.6, r * 0.2], [r * 0.92, r * 0.62], [r, r], [r, len - 0.003], [r + 0.0016, len]], 0.0012, { segs: 32 }), [r, len])
  return <group>{children}<mesh geometry={g} renderOrder={9}><Glass opacity={0.17} /></mesh><Rim r={r + 0.0009} y={len} t={0.0008} /></group>
}
/** 试管里的一段液体：从管底到高 h */
export function TubeLiquid({ r = 0.009, h, color, opacity = 0.8, glow = 0 }: { r?: number; h: number; color: string; opacity?: number; glow?: number }) {
  const g = useMemo(() => lathe([[0, 0.0012], [r * 0.58, r * 0.22], [r * 0.9 - 0.001, r * 0.64], [r - 0.0012, r], [r - 0.0012, Math.max(r, h)], [0, Math.max(r, h)]], { segs: 28 }), [r, h])
  return <mesh geometry={g} renderOrder={6}><Liquid color={color} opacity={opacity} glow={glow} /></mesh>
}
/** 试管架：两层木板，上层有孔，四根立柱。n 个孔沿 x 排开，孔距 gap */
export function Rack({ n = 4, gap = 0.03 }: { n?: number; gap?: number }) {
  const L = n * gap + 0.02, wood = <meshStandardMaterial color="#b98a55" roughness={0.75} />
  const top = useMemo(() => {
    const s = new THREE.Shape(); s.moveTo(-L / 2, -0.025); s.lineTo(L / 2, -0.025); s.lineTo(L / 2, 0.025); s.lineTo(-L / 2, 0.025); s.closePath()
    for (let i = 0; i < n; i++) { const h = new THREE.Path(); h.absarc((i - (n - 1) / 2) * gap, 0, 0.0108, 0, Math.PI * 2, true); s.holes.push(h) }
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: true, bevelSize: 0.001, bevelThickness: 0.001, bevelSegments: 2 }); g.rotateX(-Math.PI / 2)
    return g
  }, [L, n, gap])
  return <group>
    <RoundedBox args={[L, 0.01, 0.06]} radius={0.002} position-y={0.005} castShadow receiveShadow>{wood}</RoundedBox>
    {[-1, 1].map(s => <RoundedBox key={s} args={[0.01, 0.09, 0.05]} radius={0.002} position={[s * (L / 2 - 0.005), 0.05, 0]} castShadow>{wood}</RoundedBox>)}
    <mesh geometry={top} position-y={0.082} castShadow receiveShadow>{wood}</mesh>
  </group>
}

// ---------- 试剂瓶、滴瓶、滴管 ----------
/** 细口试剂瓶（磨砂玻璃塞）：brown 棕色瓶；liquid 里面液体的颜色；solid 装的是固体 */
export function Reagent({ name, brown = false, liquid = '#e8eef0', band = '#2f6fb3', k = 1, solid = false, wide = false, level = 1 }: { name: string; brown?: boolean; liquid?: string; band?: string; k?: number; solid?: boolean; wide?: boolean; level?: number }) {
  const g = useMemo(() => ({
    body: shell(wide ? [[0, 0], [0.03, 0], [0.034, 0.004], [0.034, 0.078], [0.027, 0.09], [0.024, 0.092], [0.024, 0.104], [0.026, 0.106]] : [[0, 0], [0.03, 0], [0.034, 0.004], [0.034, 0.078], [0.014, 0.098], [0.014, 0.112], [0.017, 0.114]], 0.0022, { segs: 40 }),
    cap: wide ? lathe([[0, 0.1], [0.022, 0.1], [0.022, 0.108], [0.028, 0.11], [0.028, 0.118], [0.024, 0.121], [0, 0.121]], { segs: 32 }) : lathe([[0, 0.108], [0.012, 0.108], [0.012, 0.118], [0.016, 0.12], [0.016, 0.13], [0.012, 0.134], [0, 0.134]], { segs: 24 }),
  }), [wide])
  const tex = useMemo(() => tagTex(name, band), [name, band])
  const h = 0.066 * level
  return <group scale={k}>
    {h > 0.002 && <mesh position-y={0.003 + h / 2} renderOrder={5}><cylinderGeometry args={[0.0312, 0.0312, h, 32]} /><meshStandardMaterial color={liquid} transparent={!solid} opacity={solid ? 1 : brown ? 0.5 : 0.7} roughness={solid ? 0.9 : 0.25} envMapIntensity={0.5} depthWrite={solid} /></mesh>}
    <mesh geometry={g.body} castShadow renderOrder={7}>{brown ? <meshPhysicalMaterial color="#6a3a12" transparent opacity={0.78} roughness={0.08} clearcoat={1} depthWrite={false} /> : <Glass opacity={0.16} />}</mesh>
    <mesh geometry={g.cap} castShadow><meshPhysicalMaterial color={brown ? '#5a3212' : '#dfe8e8'} transparent opacity={0.88} roughness={0.3} /></mesh>
    <mesh position={[0, 0.044, 0.0348]}><planeGeometry args={[0.046, 0.026]} /><meshStandardMaterial map={tex} roughness={0.7} /></mesh>
  </group>
}
/** 滴瓶：瓶身、瓶颈、标签，瓶口插着一支滴管（drop 为假时滴管拿走了） */
export function DropBottle({ name, brown = true, liquid = '#e8e2cc', band = '#2f6fb3', dropper = true }: { name: string; brown?: boolean; liquid?: string; band?: string; dropper?: boolean }) {
  const g = useMemo(() => shell([[0, 0], [0.02, 0], [0.023, 0.003], [0.023, 0.05], [0.012, 0.064], [0.012, 0.074], [0.014, 0.076]], 0.002, { segs: 40 }), [])
  const tex = useMemo(() => tagTex(name, band), [name, band])
  return <group>
    <mesh position-y={0.02} renderOrder={5}><cylinderGeometry args={[0.0205, 0.0205, 0.036, 32]} /><meshStandardMaterial color={liquid} transparent opacity={0.6} roughness={0.15} depthWrite={false} /></mesh>
    <mesh geometry={g} castShadow renderOrder={7}>{brown ? <meshPhysicalMaterial color="#6a3a12" transparent opacity={0.8} roughness={0.08} clearcoat={1} depthWrite={false} /> : <Glass opacity={0.18} />}</mesh>
    <mesh position={[0, 0.028, 0.0236]}><planeGeometry args={[0.032, 0.018]} /><meshStandardMaterial map={tex} roughness={0.7} /></mesh>
    {dropper && <group position-y={0.012}><Dropper full={0.5} /></group>}
  </group>
}
/** 滴管：细玻璃管加一只红色的胶头。原点在管尖，管子朝上 */
export function Dropper({ full = 0.6, color = '#e6e2d0' }: { full?: number; color?: string }) {
  const g = useMemo(() => ({
    tube: shell([[0.0012, 0], [0.0032, 0.024], [0.0032, 0.07]], 0.0008, { segs: 20 }),
    bulb: lathe([[0, 0.067], [0.005, 0.067], [0.0055, 0.075], [0.0085, 0.083], [0.009, 0.098], [0.006, 0.108], [0, 0.11]], { segs: 24 }),
  }), [])
  return <group>
    <mesh geometry={g.tube} renderOrder={9}><Glass opacity={0.3} /></mesh>
    {full > 0.02 && <mesh position-y={0.01 + 0.024 * full}><cylinderGeometry args={[0.0022, 0.0012, 0.048 * full, 10]} /><Liquid color={color} opacity={0.75} /></mesh>}
    <mesh geometry={g.bulb} castShadow><meshStandardMaterial color="#b3382c" roughness={0.6} /></mesh>
  </group>
}

// ---------- 铁架台 ----------
/** 铁架台：铸铁底座、镀铬立杆（在 z = rodZ），高 rodH。clamps 里每一项是一只十字夹加夹子：高度 y，夹口在 (x, y, 0)，夹子朝 +x 伸出 */
export function Stand({ rodH = 0.55, rodZ = -0.07, clamps = [], rings = [] }: { rodH?: number; rodZ?: number; clamps?: { y: number; x?: number; open?: number }[]; rings?: { y: number; r: number }[] }) {
  const knob = useMemo(() => lathe([[0, 0], [0.007, 0], [0.008, 0.002], [0.008, 0.012], [0.006, 0.014], [0, 0.014]], { segs: 16 }), [])
  return <group>
    <RoundedBox args={[0.15, 0.014, 0.22]} radius={0.005} smoothness={3} position={[0, 0.007, 0]} castShadow receiveShadow><meshStandardMaterial color="#26282b" roughness={0.55} metalness={0.5} /></RoundedBox>
    <mesh position={[0, 0.016, rodZ]}><cylinderGeometry args={[0.011, 0.013, 0.006, 20]} /><Metal kind="steel" grain="turned" /></mesh>
    <mesh position={[0, rodH / 2, rodZ]} castShadow><cylinderGeometry args={[0.0055, 0.0055, rodH, 16]} /><Metal kind="chrome" rough={0.12} /></mesh>
    {clamps.map(({ y, x = 0, open = 0.011 }, i) => <group key={i}>
      <RoundedBox args={[0.024, 0.024, 0.024]} radius={0.003} position={[0, y, rodZ]} castShadow><Metal kind="aluminum" grain="cast" /></RoundedBox>
      <mesh geometry={knob} position={[-0.012, y, rodZ]} rotation-z={Math.PI / 2}><Metal kind="steel" grain="turned" /></mesh>
      <mesh position={[x / 2, y, rodZ / 2]} rotation-y={Math.atan2(x, -rodZ)} castShadow><boxGeometry args={[0.007, 0.007, Math.hypot(x, rodZ)]} /><Metal kind="steel" grain="turned" /></mesh>
      {[-1, 1].map(s => <group key={s}>
        <RoundedBox args={[0.006, 0.02, 0.028]} radius={0.002} position={[x + s * (open + 0.003), y, 0]} castShadow><Metal kind="aluminum" grain="cast" /></RoundedBox>
        <mesh position={[x + s * open, y, 0]}><boxGeometry args={[0.002, 0.018, 0.024]} /><meshStandardMaterial color="#b58a5a" roughness={1} /></mesh>
      </group>)}
    </group>)}
    {rings.map(({ y, r }, i) => <group key={i}>
      <mesh position={[0, y, 0]} rotation-x={Math.PI / 2} castShadow><torusGeometry args={[r, 0.003, 10, 40]} /><Metal kind="steel" /></mesh>
      <mesh position={[0, y, (rodZ - r) / 2 - 0.0]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.003, 0.003, Math.abs(rodZ + r), 10]} /><Metal kind="steel" /></mesh>
      <RoundedBox args={[0.02, 0.02, 0.02]} radius={0.003} position={[0, y, rodZ]} castShadow><Metal kind="aluminum" grain="cast" /></RoundedBox>
    </group>)}
  </group>
}

// ---------- 酒精灯 ----------
/** 酒精灯：玻璃灯壶、瓷灯芯管、灯芯；lit 0–1 是火焰的大小。火焰顶点在 0.076 */
export const LAMP_TOP = 0.076
export function Lamp({ lit = 0 }: { lit?: number }) {
  const g = useMemo(() => ({ pot: shell([[0, 0], [0.026, 0], [0.036, 0.012], [0.036, 0.028], [0.014, 0.046], [0.012, 0.054]], 0.002, { segs: 40 }), neck: lathe([[0.005, 0.05], [0.016, 0.05], [0.016, 0.054], [0.008, 0.058], [0.008, 0.068], [0.005, 0.068]], { segs: 20, closed: true }) }), [])
  return <group>
    <mesh position-y={0.014} renderOrder={5}><cylinderGeometry args={[0.033, 0.025, 0.024, 32]} /><Liquid color="#cfe6f2" opacity={0.45} /></mesh>
    <mesh geometry={g.pot} renderOrder={8}><Glass opacity={0.2} /></mesh>
    <mesh geometry={g.neck} castShadow><meshStandardMaterial color="#efeee8" roughness={0.45} /></mesh>
    <mesh position-y={0.072}><cylinderGeometry args={[0.004, 0.004, 0.01, 10]} /><meshStandardMaterial color="#d9d4c4" roughness={1} /></mesh>
    <Flame at={[0, LAMP_TOP, 0]} w={0.026} h={0.07} kind="alcohol" level={lit} light={lit > 0 ? 0.12 : 0} lightColor="#ffb060" />
  </group>
}

// ---------- 玻璃导管、胶管 ----------
/** 一根弯的玻璃导管：沿折线走 */
export function GlassTube({ pts, r = 0.003 }: { pts: V3[]; r?: number }) {
  const g = useMemo(() => pipeGeo(pts, r, 0.012, 10), [JSON.stringify(pts), r])   // eslint-disable-line react-hooks/exhaustive-deps
  return <mesh geometry={g} renderOrder={9}><Glass opacity={0.34} /></mesh>
}
/** 一段胶管：沿几个点平滑地弯过去 */
export function Hose({ pts, r = 0.004, color = '#8a3b2c' }: { pts: V3[]; r?: number; color?: string }) {
  const g = useMemo(() => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), 48, r, 10), [JSON.stringify(pts), r])   // eslint-disable-line react-hooks/exhaustive-deps
  return <mesh geometry={g} castShadow><meshStandardMaterial color={color} roughness={0.55} /></mesh>
}
/** 管子里有颜色的气体：沿管走的一段，k 0–1 推进到哪；颜色、半径 */
export function TubeGas({ pts, k, r = 0.0022, color = '#c8d64a', opacity = 0.7 }: { pts: V3[]; k: number; r?: number; color?: string; opacity?: number }) {
  const curve = useMemo(() => { const c = new THREE.CurvePath<THREE.Vector3>(); for (let i = 1; i < pts.length; i++) c.add(new THREE.LineCurve3(new THREE.Vector3(...pts[i - 1]), new THREE.Vector3(...pts[i]))); return c }, [JSON.stringify(pts)])   // eslint-disable-line react-hooks/exhaustive-deps
  const g = useMemo(() => {
    if (k < 0.01) return null
    const pp = curve.getSpacedPoints(64).slice(0, Math.max(2, Math.round(64 * Math.min(1, k)) + 1))
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pp, false, 'catmullrom', 0), 40, r, 8)
  }, [curve, Math.round(k * 64), r])   // eslint-disable-line react-hooks/exhaustive-deps
  if (!g) return null
  return <mesh geometry={g} renderOrder={8}><meshBasicMaterial color={color} transparent opacity={opacity} depthWrite={false} toneMapped={false} /></mesh>
}

// ---------- 集气瓶、玻璃片 ----------
/** 集气瓶（250 mL）：圆柱形，肩部收成宽口，瓶口磨砂。原点在瓶底正中，瓶口在 JAR.h */
export const JAR = { r: 0.034, h: 0.15, mouth: 0.026 }
export function GasJar({ children }: { children?: ReactNode }) {
  const g = useMemo(() => shell([[0, 0], [JAR.r - 0.004, 0], [JAR.r, 0.004], [JAR.r, JAR.h - 0.024], [JAR.mouth + 0.002, JAR.h - 0.01], [JAR.mouth, JAR.h - 0.006], [JAR.mouth, JAR.h]], 0.0024, { segs: 48 }), [])
  return <group>
    {children}
    <mesh geometry={g} renderOrder={8}><Glass opacity={0.17} /></mesh>
    <Rim r={JAR.mouth + 0.0005} y={JAR.h} t={0.0012} />
    <mesh position-y={JAR.h - 0.003}><cylinderGeometry args={[JAR.mouth + 0.0003, JAR.mouth + 0.0003, 0.006, 40, 1, true]} /><meshStandardMaterial color="#e6ecec" roughness={0.9} transparent opacity={0.5} side={THREE.DoubleSide} depthWrite={false} /></mesh>
  </group>
}
/** 毛玻璃片：边长 s、厚 3 mm。原点在底面正中 */
export function GlassPlate({ s = 0.07 }: { s?: number }) {
  return <RoundedBox args={[s, 0.003, s]} radius={0.001} smoothness={2} position-y={0.0015} renderOrder={9}><meshPhysicalMaterial color="#e9f1f1" transparent opacity={0.5} roughness={0.35} clearcoat={0.6} envMapIntensity={1.4} depthWrite={false} /></RoundedBox>
}
/** 一段积在容器里的有颜色的气体：半径 r、高 h，上沿软一点。原点在底面 */
export function GasFill({ r, h, color = '#c8d64a', opacity = 0.45 }: { r: number; h: number; color?: string; opacity?: number }) {
  if (h < 0.001) return null
  return <group>
    <mesh position-y={h / 2} renderOrder={4}><cylinderGeometry args={[r, r, h, 32]} /><meshBasicMaterial color={color} transparent opacity={opacity} depthWrite={false} toneMapped={false} /></mesh>
    <mesh position-y={h + 0.004} renderOrder={4}><cylinderGeometry args={[r, r, 0.008, 32]} /><meshBasicMaterial color={color} transparent opacity={opacity * 0.45} depthWrite={false} toneMapped={false} /></mesh>
  </group>
}

// ---------- 圆底烧瓶、分液漏斗、洗气瓶 ----------
/** 圆底烧瓶（250 mL）：球形瓶身、长颈。原点在瓶底，颈口在 RB.top */
export const RB = { r: 0.04, neck: 0.012, top: 0.15 }
export function RoundFlask({ fill = 0.3, color = '#d8d2c2', gas = 0, children }: { fill?: number; color?: string; gas?: number; children?: ReactNode }) {
  const g = useMemo(() => {
    const p: RY[] = []
    for (let i = 0; i <= 16; i++) { const a = -Math.PI / 2 + i / 16 * (Math.PI - 0.32); p.push([Math.cos(a) * RB.r, RB.r + Math.sin(a) * RB.r]) }
    p.push([RB.neck, RB.top - 0.003], [RB.neck + 0.002, RB.top])
    return shell(p, 0.0018, { segs: 48, crease: 50 })
  }, [])
  const liq = useMemo(() => { const y1 = RB.r * 2 * fill, p: RY[] = [[0, 0.002]]; for (let i = 0; i <= 10; i++) { const y = 0.002 + (y1 - 0.002) * i / 10, d = y - RB.r; p.push([Math.sqrt(Math.max(0, (RB.r - 0.002) ** 2 - d * d)), y]) } p.push([0, y1]); return lathe(p, { segs: 40, crease: 70 }) }, [fill])
  return <group>
    {fill > 0.02 && <mesh geometry={liq} renderOrder={5}><Liquid color={color} opacity={0.7} /></mesh>}
    {gas > 0.01 && <mesh position-y={RB.r + 0.01} renderOrder={4}><sphereGeometry args={[RB.r - 0.004, 24, 16]} /><meshBasicMaterial color="#c8d64a" transparent opacity={0.4 * gas} depthWrite={false} toneMapped={false} /></mesh>}
    {children}
    <mesh geometry={g} renderOrder={8}><Glass opacity={0.17} /></mesh>
    <Rim r={RB.neck + 0.0016} y={RB.top} />
  </group>
}
/** 双孔橡胶塞：上粗下细。原点在塞子底面正中 */
export function Stopper({ r0 = 0.011, r1 = 0.0145, h = 0.022 }: { r0?: number; r1?: number; h?: number }) {
  const g = useMemo(() => lathe([[0, 0], [r0 - 0.001, 0], [r0, 0.001], [r1, h - 0.0015], [r1 - 0.0015, h], [0, h]], { segs: 32 }), [r0, r1, h])
  return <mesh geometry={g} castShadow><Rubber /></mesh>
}
/** 分液漏斗：梨形的漏斗身、上口的塞子、下面的活塞和细颈。原点在颈的下端，漏斗身在 0.09–0.17；level 是盛的浓盐酸多少 */
export function SepFunnel({ level = 0.6 }: { level?: number }) {
  const g = useMemo(() => ({
    body: shell([[0.003, 0], [0.003, 0.06], [0.006, 0.075], [0.014, 0.09], [0.026, 0.12], [0.027, 0.14], [0.018, 0.16], [0.008, 0.168], [0.008, 0.18]], 0.0013, { segs: 40, crease: 50 }),
    liq: lathe([[0, 0.088], [0.012, 0.09], [0.024, 0.12], [0.025, 0.12 + 0.02 * level], [0, 0.12 + 0.02 * level]], { segs: 32 }),
  }), [level])
  return <group>
    <mesh geometry={g.liq} renderOrder={5}><Liquid color="#e8e6c8" opacity={0.6} /></mesh>
    <mesh geometry={g.body} renderOrder={8}><Glass opacity={0.2} /></mesh>
    {/* 活塞：一根横的玻璃柄 */}
    <mesh position={[0, 0.07, 0]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.005, 0.005, 0.03, 16]} /><Glass opacity={0.45} /></mesh>
    <mesh position={[0.018, 0.07, 0]}><boxGeometry args={[0.006, 0.014, 0.003]} /><Glass opacity={0.5} /></mesh>
    <mesh position-y={0.186}><cylinderGeometry args={[0.009, 0.007, 0.014, 20]} /><Glass opacity={0.45} /></mesh>
  </group>
}
/** 洗气瓶（广口瓶）：里面一种液体，塞上插一长一短两根导管（长进短出）。原点在瓶底；进气管在 −x，出气管在 +x */
export const WASH = { r: 0.032, h: 0.12, mouth: 0.022 }
export function WashJar({ liquid = '#e6eef0', fill = 0.075, bubbles = 0, label, band }: { liquid?: string; fill?: number; bubbles?: number; label: string; band?: string }) {
  const g = useMemo(() => shell([[0, 0], [WASH.r - 0.004, 0], [WASH.r, 0.004], [WASH.r, WASH.h - 0.02], [WASH.mouth + 0.002, WASH.h - 0.008], [WASH.mouth, WASH.h - 0.004], [WASH.mouth, WASH.h]], 0.0022, { segs: 44 }), [])
  const tex = useMemo(() => tagTex(label, band), [label, band])
  return <group>
    <mesh position-y={0.002 + fill / 2} renderOrder={5}><cylinderGeometry args={[WASH.r - 0.0026, WASH.r - 0.0026, fill, 40]} /><Liquid color={liquid} opacity={0.55} /></mesh>
    <TinyBubbles at={[-0.01, 0.012, 0]} h={fill - 0.012} on={bubbles} />
    <mesh geometry={g} renderOrder={8}><Glass opacity={0.16} /></mesh>
    <group position-y={WASH.h - 0.004}><Stopper r0={WASH.mouth - 0.002} r1={WASH.mouth + 0.002} h={0.02} /></group>
    <GlassTube pts={[[-0.01, WASH.h + 0.05, 0], [-0.01, 0.012, 0]]} r={0.0028} />
    <GlassTube pts={[[0.01, WASH.h + 0.05, 0], [0.01, WASH.h - 0.03, 0]]} r={0.0028} />
    <mesh position={[0, 0.05, WASH.r + 0.0006]}><planeGeometry args={[0.04, 0.022]} /><meshStandardMaterial map={tex} roughness={0.7} /></mesh>
  </group>
}
/** 液体里往上冒的一串小气泡：在 at 附近，高 h；on 0–1 */
export function TinyBubbles({ at = [0, 0, 0], h, on, n = 14, spread = 0.006, size = 0.0011 }: { at?: V3; h: number; on: number; n?: number; spread?: number; size?: number }) {
  const seeds = useMemo(() => { let s = 63; const f = () => (s = (s * 16807) % 2147483647) / 2147483647; return Array.from({ length: n }, () => ({ x: (f() - 0.5) * 2 * spread, z: (f() - 0.5) * 2 * spread, u: f(), v: 0.6 + f() * 0.6, s: size * (0.8 + f()) })) }, [n, spread, size])
  const mesh = useRef<THREE.InstancedMesh>(null), o = useMemo(() => new THREE.Object3D(), [])
  useFrame((_, d) => {
    const m = mesh.current; if (!m) return
    m.visible = on > 0.02; if (!m.visible) return
    seeds.forEach((p, i) => { p.u = (p.u + Math.min(d, 1 / 30) * p.v * 0.8) % 1; o.position.set(at[0] + p.x, at[1] + p.u * h, at[2] + p.z); o.scale.setScalar(p.s * on * (0.6 + p.u)); o.updateMatrix(); m.setMatrixAt(i, o.matrix) })
    m.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={mesh} args={[undefined, undefined, n]} renderOrder={10} frustumCulled={false}><sphereGeometry args={[1, 8, 6]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.8} depthWrite={false} toneMapped={false} /></instancedMesh>
}

// ---------- 玻璃水槽、量筒 ----------
/** 玻璃水槽：长 w、宽 d、高 h 的长方形玻璃缸，壁厚 4 mm，四条竖棱亮一点；water 是水深 */
export function Trough({ w = 0.3, d = 0.2, h = 0.12, water = 0.08, color = '#cfe4ea', children }: { w?: number; d?: number; h?: number; water?: number; color?: string; children?: ReactNode }) {
  const t = 0.004
  return <group>
    <mesh position-y={water / 2 + t} renderOrder={5}><boxGeometry args={[w - 2 * t, water, d - 2 * t]} /><meshPhysicalMaterial color={color} transparent opacity={0.32} roughness={0.05} clearcoat={0.6} depthWrite={false} /></mesh>
    <mesh position-y={water + t + 0.0004} rotation-x={-Math.PI / 2} renderOrder={6}><planeGeometry args={[w - 2 * t, d - 2 * t]} /><meshPhysicalMaterial color={color} transparent opacity={0.4} roughness={0.02} clearcoat={1} envMapIntensity={1.4} depthWrite={false} /></mesh>
    {children}
    {([[0, t / 2, 0, w, t, d], [0, h / 2, d / 2 - t / 2, w, h, t], [0, h / 2, -d / 2 + t / 2, w, h, t], [w / 2 - t / 2, h / 2, 0, t, h, d - 2 * t], [-w / 2 + t / 2, h / 2, 0, t, h, d - 2 * t]] as const).map(([x, y, z, a, b, c], i) => <mesh key={i} position={[x, y, z]} renderOrder={8}><boxGeometry args={[a, b, c]} /><Glass opacity={0.16} /></mesh>)}
    {[-1, 1].flatMap(sx => [-1, 1].map(sz => <mesh key={`${sx}${sz}`} position={[sx * (w / 2 - 0.002), h / 2, sz * (d / 2 - 0.002)]} renderOrder={9}><boxGeometry args={[0.0042, h, 0.0042]} /><meshPhysicalMaterial color="#e8f3f3" transparent opacity={0.45} roughness={0.03} clearcoat={1} depthWrite={false} /></mesh>))}
  </group>
}
/** 刻度贴图：每 10 mL 一道短线、每 50 mL 一道长线并写数（量筒倒扣时数字是倒着读的，这里按倒扣的读法从下往上写 0→200） */
const scaleCache = new Map<string, THREE.CanvasTexture>()
function scaleTex(max: number, inverted: boolean) {
  const key = `${max}${inverted}`, hit = scaleCache.get(key); if (hit) return hit
  const W = 128, H = 1024, c = document.createElement('canvas'); c.width = W; c.height = H
  const g = c.getContext('2d')!
  g.clearRect(0, 0, W, H); g.fillStyle = '#ffffff'; g.font = '700 34px sans-serif'; g.textBaseline = 'middle'
  for (let v = 0; v <= max; v += 10) {
    const y = inverted ? 40 + (H - 80) * v / max : H - 40 - (H - 80) * v / max, big = v % 50 === 0
    g.fillRect(0, y - 2, big ? 54 : 30, 4)
    if (big && v > 0) g.fillText(String(v), 60, y)
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
  scaleCache.set(key, t)
  return t
}
/** 200 mL 量筒：细长的玻璃筒、六角形底座、刻度。原点在筒底。
 * inverted 时是倒扣在水槽里收集气体的样子：原点在筒口，封闭的一头朝上，刻度从上往下读；gas 是筒里的气体（mL，从顶上往下占），其余是水 */
export const CYL = { r: 0.017, h: 0.25, max: 200 }
export function Cylinder({ inverted = false, gas = 0, water = '#cfe4ea' }: { inverted?: boolean; gas?: number; water?: string }) {
  const g = useMemo(() => inverted
    ? shell([[CYL.r + 0.0016, 0], [CYL.r, 0.002], [CYL.r, CYL.h - 0.003], [CYL.r - 0.003, CYL.h], [0, CYL.h]], 0.0014, { segs: 36 })
    : shell([[0, 0], [CYL.r - 0.002, 0], [CYL.r, 0.002], [CYL.r, CYL.h - 0.002], [CYL.r + 0.0016, CYL.h]], 0.0014, { segs: 36 }), [inverted])
  const tex = useMemo(() => scaleTex(CYL.max, inverted), [inverted])
  const span = CYL.h - 0.03, top = gas / CYL.max * span, wh = CYL.h - 0.015 - top
  return <group>
    {inverted && wh > 0.001 && <mesh position-y={wh / 2} renderOrder={5}><cylinderGeometry args={[CYL.r - 0.0016, CYL.r - 0.0016, wh, 28]} /><meshPhysicalMaterial color={water} transparent opacity={0.34} roughness={0.05} depthWrite={false} /></mesh>}
    <mesh geometry={g} renderOrder={8}><Glass opacity={0.17} /></mesh>
    <mesh position-y={0.015 + span / 2} rotation-y={0.5} renderOrder={9}><cylinderGeometry args={[CYL.r + 0.0003, CYL.r + 0.0003, span + 0.02, 28, 1, true, -0.5, 1.0]} /><meshBasicMaterial map={tex} transparent depthWrite={false} side={THREE.DoubleSide} /></mesh>
    {!inverted && <mesh position-y={-0.004}><cylinderGeometry args={[0.032, 0.034, 0.008, 6]} /><Glass opacity={0.35} /></mesh>}
  </group>
}

// ---------- 坩埚、泥三角、三脚架 ----------
/** 三脚架：一只铁圈、三条腿。原点在地面，圈在 h */
export function Tripod({ h = 0.14, r = 0.045 }: { h?: number; r?: number }) {
  return <group>
    <mesh position-y={h} rotation-x={Math.PI / 2} castShadow><torusGeometry args={[r, 0.004, 10, 40]} /><Metal kind="iron" grain="cast" /></mesh>
    {[0, 1, 2].map(i => { const a = i / 3 * Math.PI * 2 + 0.5, x = Math.cos(a) * (r + 0.008), z = Math.sin(a) * (r + 0.008); return <mesh key={i} position={[x * 1.08, h / 2, z * 1.08]} rotation={[Math.sin(a) * 0.08, 0, -Math.cos(a) * 0.08]} castShadow><cylinderGeometry args={[0.003, 0.003, h, 8]} /><Metal kind="iron" grain="cast" /></mesh> })}
  </group>
}
/** 泥三角：三根铁丝套着白色瓷管，放在三脚架的圈上。原点在中心 */
export function ClayTriangle({ r = 0.03 }: { r?: number }) {
  return <group>
    {[0, 1, 2].map(i => { const a = i / 3 * Math.PI * 2 + Math.PI / 6, b = a + Math.PI * 2 / 3, mx = (Math.cos(a) + Math.cos(b)) / 2 * r, mz = (Math.sin(a) + Math.sin(b)) / 2 * r, len = r * Math.sqrt(3); return <group key={i} position={[mx, 0, mz]} rotation-y={-(a + b) / 2 + Math.PI / 2}>
      <mesh rotation-z={Math.PI / 2} castShadow><cylinderGeometry args={[0.0032, 0.0032, len * 0.75, 12]} /><meshStandardMaterial color="#ebe6da" roughness={0.6} /></mesh>
      <mesh rotation-z={Math.PI / 2}><cylinderGeometry args={[0.0012, 0.0012, len * 1.25, 6]} /><Metal kind="iron" /></mesh>
    </group> })}
  </group>
}
/** 瓷坩埚：白瓷、口大底小。原点在坩埚底 */
export function Crucible({ children }: { children?: ReactNode }) {
  const g = useMemo(() => shell([[0, 0], [0.012, 0], [0.014, 0.002], [0.02, 0.03], [0.021, 0.032]], 0.002, { segs: 36 }), [])
  return <group><mesh geometry={g} castShadow receiveShadow><meshPhysicalMaterial color="#f2efe6" roughness={0.3} clearcoat={0.5} side={THREE.DoubleSide} /></mesh>{children}</group>
}

// ---------- 电子天平 ----------
/** 电子天平：白色机身、不锈钢秤盘、绿色读数屏。原点在底面，秤盘顶在 0.07 */
export function Balance({ text }: { text: string }) {
  const pan = useMemo(() => disc(0.06, 0.004, { chamfer: 0.001 }), [])
  return <group>
    <RoundedBox args={[0.2, 0.06, 0.26]} radius={0.01} smoothness={3} position-y={0.03} castShadow receiveShadow><meshPhysicalMaterial color="#e9e8e2" roughness={0.4} clearcoat={0.4} /></RoundedBox>
    <RoundedBox args={[0.2, 0.03, 0.06]} radius={0.008} smoothness={3} position={[0, 0.045, 0.11]} rotation-x={-0.35} castShadow><meshPhysicalMaterial color="#d9d8d2" roughness={0.4} /></RoundedBox>
    <Led text={text} w={0.08} h={0.024} position={[0, 0.052, 0.137]} rotation-x={-0.35} />
    <mesh position={[0, 0.062, -0.01]}><cylinderGeometry args={[0.008, 0.008, 0.006, 12]} /><Metal kind="stainless" /></mesh>
    <mesh geometry={pan} position={[0, 0.065, -0.01]} castShadow receiveShadow><Metal kind="stainless" grain="brushed" /></mesh>
  </group>
}

// ---------- 其他小件 ----------
/** 普通漏斗（插在铁架台的铁圈里），里面折好一张滤纸。原点在漏斗颈的下端；cake 0–1 滤纸上的沉淀多少 */
export function Funnel({ cake = 0, cakeColor = '#f3f1ea' }: { cake?: number; cakeColor?: string }) {
  const g = useMemo(() => ({ body: shell([[0.0035, 0], [0.0035, 0.05], [0.006, 0.056], [0.04, 0.1], [0.041, 0.102]], 0.0014, { segs: 40 }), paper: lathe([[0.002, 0.06], [0.036, 0.1], [0.0355, 0.1], [0.0015, 0.061]], { segs: 32, closed: true }) }), [])
  return <group>
    <mesh geometry={g.paper}><meshStandardMaterial color="#f4f2ea" roughness={0.95} side={THREE.DoubleSide} /></mesh>
    {cake > 0.02 && <mesh position-y={0.062 + 0.008 * cake}><coneGeometry args={[0.012 * (0.6 + cake), 0.016 * cake, 24, 1, true]} /><meshStandardMaterial color={cakeColor} roughness={1} side={THREE.DoubleSide} /></mesh>}
    {cake > 0.02 && <mesh position-y={0.064 + 0.012 * cake} rotation-x={-Math.PI / 2}><circleGeometry args={[0.012 * (0.6 + cake) + 0.004, 24]} /><meshStandardMaterial color={cakeColor} roughness={1} /></mesh>}
    <mesh geometry={g.body} renderOrder={8}><Glass opacity={0.2} /></mesh>
  </group>
}
/** 蒸发皿：白瓷的浅碗，带一个小嘴 */
export function EvapDish({ salt = 0 }: { salt?: number }) {
  const g = useMemo(() => shell(Array.from({ length: 9 }, (_, i) => { const a = i / 8; return [0.045 * Math.sin(a * Math.PI / 2), 0.024 * (1 - Math.cos(a * Math.PI / 2))] as RY }), 0.003, { segs: 40 }), [])
  return <group>
    <mesh geometry={g} castShadow receiveShadow><meshPhysicalMaterial color="#f2efe6" roughness={0.3} clearcoat={0.5} side={THREE.DoubleSide} /></mesh>
    {salt > 0.02 && <mesh position-y={0.006} scale={[1, 0.3, 1]}><sphereGeometry args={[0.024 * salt, 20, 12]} /><meshStandardMaterial color="#f6f5f0" roughness={1} /></mesh>}
  </group>
}
/** 一只气球（套在试管口）：v 0–1 鼓起多少。原点在气球口 */
export function Balloon({ v, color = '#d9473a' }: { v: number; color?: string }) {
  const s = 0.006 + 0.032 * Math.cbrt(Math.max(0, v))
  return <group>
    <mesh position-y={0.006}><cylinderGeometry args={[0.0095, 0.011, 0.014, 20]} /><meshPhysicalMaterial color={color} roughness={0.35} clearcoat={0.6} /></mesh>
    <mesh position-y={0.012 + s * 0.95} scale={[1, 1.15, 1]} castShadow><sphereGeometry args={[s, 28, 20]} /><meshPhysicalMaterial color={color} roughness={0.3} clearcoat={0.8} transparent opacity={0.92} /></mesh>
  </group>
}
/** 细木条：原点在头上那一端，朝 +y 伸出 0.16 m。ember 头上的火星（带火星的木条）、char 烧黑的程度 */
export function Splint({ ember = 0, char = 0 }: { ember?: number; char?: number }) {
  return <group>
    <mesh position-y={0.08} castShadow><boxGeometry args={[0.004, 0.16, 0.0025]} /><meshStandardMaterial color="#d8b47a" roughness={0.8} /></mesh>
    <mesh position-y={0.005}><boxGeometry args={[0.0042, 0.012, 0.0027]} /><meshStandardMaterial color={new THREE.Color('#d8b47a').lerp(new THREE.Color('#2b1d12'), Math.max(char, ember > 0 ? 0.8 : 0))} emissive="#ff5a10" emissiveIntensity={ember * 2.4} roughness={0.9} /></mesh>
  </group>
}
/** 镊子：两片不锈钢，原点在夹尖，柄朝 +y */
export function Tweezers() {
  return <group>{[-1, 1].map(s => <mesh key={s} position={[s * 0.003, 0.06, 0]} rotation-z={-s * 0.05} castShadow><boxGeometry args={[0.003, 0.12, 0.006]} /><Metal kind="stainless" grain="brushed" /></mesh>)}</group>
}
/** 小刀：不锈钢刀片、黑色刀柄。原点在刀尖，刀身朝 +x */
export function Knife() {
  const blade = useMemo(() => { const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(0.07, 0.004); s.lineTo(0.07, 0.016); s.lineTo(0.01, 0.014); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: 0.0012, bevelEnabled: false }); g.translate(0, 0, -0.0006); return g }, [])
  return <group>
    <mesh geometry={blade} castShadow><Metal kind="stainless" grain="brushed" /></mesh>
    <RoundedBox args={[0.08, 0.016, 0.01]} radius={0.004} position={[0.11, 0.01, 0]} castShadow><meshStandardMaterial color="#1d1e20" roughness={0.6} /></RoundedBox>
  </group>
}

// ---------- 手 ----------
const FINGER = (() => { const c = new THREE.CatmullRomCurve3([[0, 0, 0], [0, -1.3, 1.1], [0, -2.5, 0.6], [0, -2.8, -0.9], [0, -2.1, -1.9]].map(p => new THREE.Vector3(p[0], p[1], p[2]))); return new THREE.TubeGeometry(c, 20, 0.9, 10) })()
/**
 * 一只握着东西的手：蓝色丁腈手套、袖口罗纹、一截白大褂的袖子往手腕方向伸出去，末端淡出。
 * 握着的东西从拳心穿过，拳心在原点；手腕朝 +y，手背朝 −z。s 是大小（默认是成人的手）
 */
export function Glove({ s = 0.0058 }: { s?: number }) {
  return <GloveBody s={s} />
}
/** 握住一根竖着的东西（瓶颈、试管、木条）：拳心在原点，东西沿 y 穿过拳心，手腕朝 +x 偏后。turn 绕竖轴转多少 */
export function GripV({ s = 0.0056, turn = 0 }: { s?: number; turn?: number }) {
  return <group rotation-y={Math.PI - 0.5 + turn}><group rotation-z={Math.PI / 2}><GloveBody s={s} /></group></group>
}
function GloveBody({ s }: { s: number }) {
  const glove = <meshStandardMaterial color="#4f7fc8" roughness={0.55} />
  const L = 6
  return <group scale={s}><group position={[0, -0.2, -0.9]}>
    <RoundedBox args={[8.4, 7.4, 6.2]} radius={2.4} smoothness={3} position={[0, 4.6, -0.8]} castShadow>{glove}</RoundedBox>
    {[-2.9, -0.95, 0.95, 2.9].map((x, i) => <mesh key={x} geometry={FINGER} position={[x, 1.6, 1.4]} scale={[1, 0.95 - Math.abs(i - 1.5) * 0.06, 1]} castShadow>{glove}</mesh>)}
    <mesh position={[4.2, 1.8, 1.6]} rotation={[0.5, 0, 0.9]} castShadow><capsuleGeometry args={[1.05, 3.2, 6, 12]} />{glove}</mesh>
    <mesh position={[0, 9.4, -0.8]} castShadow><cylinderGeometry args={[4.5, 4.2, 4, 24]} />{glove}</mesh>
    <mesh position={[0, 11.4 + L / 2, -0.8]} castShadow><cylinderGeometry args={[5.2, 4.6, L, 24, 1, true]} /><meshStandardMaterial color="#e6e6e1" roughness={0.85} side={THREE.DoubleSide} /></mesh>
    <mesh position={[0, 11.4 + L + 4, -0.8]}><cylinderGeometry args={[5.4, 5.2, 8, 24, 1, true]} /><meshStandardMaterial color="#e6e6e1" roughness={0.85} transparent opacity={0.35} depthWrite={false} side={THREE.DoubleSide} /></mesh>
  </group></group>
}
