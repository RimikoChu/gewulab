// 车间里的大件：称量间的层流称量罩、气体站的钢瓶、化验室的长实验台、配液间的两只配液罐和管路、灌装包装线。
// 都按米建模，原点在地面；不锈钢件合成一个模型用 Metal 材质，漆面件合成一个带顶点颜色的模型。
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Metal, Painted, bolts, disc, lathe, mergeParts, shell, type Part, type RY } from '@/lab-kit'
import { benchTex, cartonTex, ivLabel, label, makeSign, rng, scaleTex } from './mats'
import { GlassMat, IVBottle, LOOK, LiquidMat, ReagentBottle, Screen } from './gear'
import { HALL, ST, TOP, type V3 } from './layout'

/** 一批方块、圆柱合成一个没有颜色的模型（用同一种材质画） */
type Piece = { p: V3; s: V3; cyl?: boolean; r?: V3 }
function merge(ps: Piece[]) {
  const e = new THREE.Euler(), m = new THREE.Matrix4()
  return mergeGeometries(ps.map(b => { const g = b.cyl ? new THREE.CylinderGeometry(b.s[0], b.s[0], b.s[1], 20) : new THREE.BoxGeometry(...b.s); if (b.r) g.applyMatrix4(m.makeRotationFromEuler(e.set(...b.r))); g.translate(...b.p); return g.index ? g.toNonIndexed() : g }))
}
/** 管子：沿一串点走，拐角处圆滑 */
function pipe(pts: V3[], r: number) {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'catmullrom', 0.02), pts.length * 16, r, 12)
}
/** 不锈钢工作台：台面、四条方腿、下层搁板。中心 (x, z)，宽 w 深 d，台面高 h */
function tablePieces(x: number, z: number, w: number, d: number, h = TOP): Piece[] {
  const P: Piece[] = [{ p: [x, h - 0.03, z], s: [w, 0.04, d] }, { p: [x, 0.18, z], s: [w - 0.1, 0.02, d - 0.1] }]
  for (const a of [-1, 1]) for (const b of [-1, 1]) P.push({ p: [x + a * (w / 2 - 0.04), (h - 0.04) / 2, z + b * (d / 2 - 0.04)], s: [0.04, h - 0.04, 0.04] })
  for (const b of [-1, 1]) P.push({ p: [x, 0.5, z + b * (d / 2 - 0.04)], s: [w - 0.1, 0.03, 0.03] })
  return P
}

/** 工作台台面上铺的一层浅灰色理化板（不锈钢台面在近景里反光太花） */
function Top({ x, z, w, d, h = TOP }: { x: number; z: number; w: number; d: number; h?: number }) {
  return <mesh position={[x, h - 0.005, z]} castShadow receiveShadow><boxGeometry args={[w - 0.01, 0.01, d - 0.01]} /><meshPhysicalMaterial color="#aeb2ae" roughness={0.5} clearcoat={0.3} clearcoatRoughness={0.4} /></mesh>
}

// ---------- 称量间 ----------
export function WeighRoom() {
  const { x, z } = ST.weigh
  const steel = useMemo(() => {
    const P: Piece[] = tablePieces(x, z + 0.05, 1.3, 0.75)
    // 层流称量罩：四根立柱、顶上的高效过滤器箱
    for (const a of [-1, 1]) for (const b of [-1, 1]) P.push({ p: [x + a * 0.78, 1.15, z + 0.05 + b * 0.45], s: [0.05, 2.3, 0.05] })
    P.push({ p: [x, 2.42, z + 0.05], s: [1.66, 0.34, 1.0] })
    // 原料桶：两只不锈钢桶
    return merge(P)
  }, [x, z])
  const drum = useMemo(() => shell([[0, 0], [0.24, 0], [0.25, 0.01], [0.25, 0.62], [0.26, 0.63]], 0.006, { segs: 40 }), [])
  const lid = useMemo(() => disc(0.265, 0.025), [])
  const curtains = useMemo(() => { const P: Piece[] = []; for (const s of [-1, 1]) for (let i = 0; i < 8; i++) P.push({ p: [x + s * 0.8, 1.38, z + 0.05 - 0.44 + i * 0.125], s: [0.004, 1.8, 0.12] }); for (let i = 0; i < 12; i++) P.push({ p: [x - 0.77 + i * 0.14, 1.38, z + 0.05 - 0.47], s: [0.13, 1.8, 0.004] }); return merge(P) }, [x, z])
  const tex = useMemo(() => ({ grill: grilleTex(), raw: makeSign(['氯化钠', '原料'], '#f3f2ec', '#1d3550', 256, 160), glu: makeSign(['葡萄糖', '原料'], '#f3f2ec', '#1d3550', 256, 160) }), [])
  return <group>
    <mesh geometry={steel} castShadow receiveShadow><Metal kind="stainless" grain="brushed" rough={0.62} repeat={[14, 14]} env={0.7} /></mesh>
    <Top x={x} z={z + 0.05} w={1.3} d={0.75} />
    {/* 过滤器出风面：多孔板；下面一盏照明灯 */}
    <mesh position={[x, 2.248, z + 0.05]} rotation-x={Math.PI / 2}><planeGeometry args={[1.5, 0.9]} /><meshStandardMaterial map={tex.grill} roughness={0.5} metalness={0.4} /></mesh>
    <mesh position={[x, 2.245, z + 0.4]} rotation-x={Math.PI / 2}><planeGeometry args={[1.3, 0.08]} /><meshBasicMaterial color="#fffaf0" toneMapped={false} /></mesh>
    <mesh position={[x + 0.5, 2.42, z + 0.552]}><planeGeometry args={[0.36, 0.12]} /><meshBasicMaterial color="#13201c" /></mesh>
    {/* 两侧和后面的透明软帘 */}
    <mesh geometry={curtains} renderOrder={8}><meshPhysicalMaterial color="#d6e4e6" transparent opacity={0.14} roughness={0.15} depthWrite={false} side={THREE.DoubleSide} envMapIntensity={1.5} /></mesh>
    {[[x + 1.15, -2.7, tex.raw], [x + 1.72, -2.75, tex.glu]].map(([dx, dz, t], i) => <group key={i} position={[dx as number, 0, dz as number]}>
      <mesh geometry={drum} castShadow receiveShadow><Metal kind="stainless" grain="brushed" rough={0.3} /></mesh>
      <mesh geometry={lid} position-y={0.62} castShadow><Metal kind="stainless" grain="turned" /></mesh>
      <mesh position-y={0.64}><torusGeometry args={[0.262, 0.012, 8, 40]} /><Metal kind="steel" /></mesh>
      <mesh position={[0, 0.38, 0.252]}><planeGeometry args={[0.24, 0.15]} /><meshStandardMaterial map={t as THREE.Texture} roughness={0.7} /></mesh>
    </group>)}
  </group>
}
let grill: THREE.CanvasTexture | null = null
function grilleTex() {
  if (grill) return grill
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d')!
  g.fillStyle = '#d3d6d7'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#5a5f62'
  for (let i = 0; i < 32; i++) for (let j = 0; j < 32; j++) { g.beginPath(); g.arc(4 + i * 8, 4 + j * 8, 2.2, 0, 7); g.fill() }
  grill = new THREE.CanvasTexture(c); grill.colorSpace = THREE.SRGBColorSpace; grill.wrapS = grill.wrapT = THREE.RepeatWrapping; grill.repeat.set(6, 4)
  return grill
}

// ---------- 气体站 ----------
/** 一只钢瓶：细高的无缝钢瓶（灰色漆）、瓶肩、瓶阀、减压阀和两只压力表、挂牌 */
function Cylinder({ name }: { name: string }) {
  const body = useMemo(() => lathe([[0, 0], [0.1, 0], [0.11, 0.02], [0.11, 1.18], [0.095, 1.28], [0.06, 1.33], [0.03, 1.35], [0.03, 1.39], [0, 1.39]], { segs: 40 }), [])
  const tag = useMemo(() => makeSign([name], '#ffffff', '#1d2a3a', 256, 128), [name])
  return <group>
    <mesh geometry={body} castShadow receiveShadow><meshPhysicalMaterial color="#8d9497" roughness={0.42} clearcoat={0.5} clearcoatRoughness={0.3} /></mesh>
    <mesh position-y={1.42}><cylinderGeometry args={[0.022, 0.026, 0.07, 16]} /><Metal kind="brass" grain="turned" /></mesh>
    <mesh position={[0, 1.44, 0.05]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.012, 0.012, 0.07, 12]} /><Metal kind="brass" /></mesh>
    {/* 减压阀：一个黄铜阀体、两只压力表 */}
    <RoundedBox args={[0.07, 0.06, 0.06]} radius={0.01} position={[0, 1.44, 0.11]}><Metal kind="brass" grain="cast" /></RoundedBox>
    {[-0.055, 0.055].map(dx => <group key={dx} position={[dx, 1.48, 0.11]}>
      <mesh rotation-x={Math.PI / 2}><cylinderGeometry args={[0.032, 0.032, 0.022, 24]} /><Metal kind="chrome" /></mesh>
      <mesh position-z={0.0115}><circleGeometry args={[0.028, 24]} /><meshStandardMaterial color="#f4f4ef" roughness={0.4} /></mesh>
    </group>)}
    <mesh position={[0, 1.05, 0.112]} rotation-x={-0.08}><planeGeometry args={[0.16, 0.08]} /><meshStandardMaterial map={tag} roughness={0.6} /></mesh>
  </group>
}
export function GasStation() {
  const { x, z } = ST.gas
  const steel = useMemo(() => merge([...tablePieces(x + 0.1, z + 0.05, 1.7, 0.78),
    // 钢瓶架：一道横梁和三道链条挡杆
    { p: [7.35, 1.0, HALL.back + 0.2], s: [1.3, 0.05, 0.05] }, { p: [7.35, 0.4, HALL.back + 0.2], s: [1.3, 0.05, 0.05] },
    { p: [6.68, 0.75, HALL.back + 0.14], s: [0.05, 1.5, 0.05] }, { p: [8.02, 0.75, HALL.back + 0.14], s: [0.05, 1.5, 0.05] }]), [x, z])
  const pipes = useMemo(() => mergeGeometries([0, 1, 2].map(i => pipe([[6.95 + i * 0.4, 1.5, HALL.back + 0.33], [6.95 + i * 0.4, 1.9, HALL.back + 0.12], [8.6, 1.9 + i * 0.06, HALL.back + 0.08], [x - 0.5, 1.9 + i * 0.06, HALL.back + 0.08], [x - 0.5, TOP + 0.3, HALL.back + 0.08]], 0.007))), [x])
  return <group>
    <mesh geometry={steel} castShadow receiveShadow><Metal kind="stainless" grain="brushed" rough={0.62} repeat={[14, 14]} env={0.7} /></mesh>
    <Top x={x + 0.1} z={z + 0.05} w={1.7} d={0.78} />
    {['氢气', '氧气', '氮气'].map((n, i) => <group key={n} position={[6.95 + i * 0.4, 0, HALL.back + 0.33]}><Cylinder name={n} /></group>)}
    <mesh geometry={pipes} castShadow><Metal kind="copper" /></mesh>
    <mesh position={[7.35, 1.0, HALL.back + 0.45]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.006, 0.006, 1.2, 8]} /><Metal kind="steel" /></mesh>
  </group>
}

// ---------- 车间化验室 ----------
export function LabBench() {
  const x0 = 13.6, x1 = 25.6, z0 = HALL.back, z1 = -2.42
  const geo = useMemo(() => {
    const P: Part[] = []
    // 地柜：一扇扇白色柜门，每扇一只拉手；下面一道深灰的踢脚
    for (let x = x0; x < x1 - 0.01; x += 0.6) { P.push({ p: [x + 0.3, 0.46, z1 - 0.03], s: [0.58, 0.7, 0.03], c: '#e9ebe9' }, { p: [x + 0.3, 0.74, z1 - 0.005], s: [0.16, 0.014, 0.014], c: '#c3c7c9' }) }
    P.push({ p: [(x0 + x1) / 2, 0.05, (z0 + z1) / 2 + 0.02], s: [x1 - x0, 0.1, z1 - z0 - 0.06], c: '#4a4e52' })
    P.push({ p: [(x0 + x1) / 2, 0.45, (z0 + z1) / 2 - 0.02], s: [x1 - x0, 0.72, z1 - z0 - 0.1], c: '#dfe2e0' })
    // 台面后沿的设备带（插座）和试剂架：两根立柱、两层搁板
    P.push({ p: [(x0 + x1) / 2, TOP + 0.08, z0 + 0.08], s: [x1 - x0, 0.16, 0.1], c: '#d4d8d7' })
    for (let x = x0 + 0.4; x < x1; x += 1.2) P.push({ p: [x, TOP + 0.08, z0 + 0.135], s: [0.08, 0.05, 0.008], c: '#c9cccb' })
    for (const x of [x0 + 0.1, 17.6, 21.6, x1 - 0.1]) P.push({ p: [x, TOP + 0.55, z0 + 0.12], s: [0.04, 0.95, 0.04], c: '#b9bec0' })
    for (const y of [TOP + 0.5, TOP + 0.95]) P.push({ p: [(x0 + x1) / 2, y, z0 + 0.15], s: [x1 - x0, 0.02, 0.24], c: '#c7cccd' })
    // 水槽和鹅颈龙头（在配制台和检测台之间）
    P.push({ p: [21.6, TOP + 0.005, -2.8], s: [0.6, 0.012, 0.42], c: '#8f989c' })
    return mergeParts(P)
  }, [])
  const top = useMemo(() => { const t = benchTex(); t.repeat.set(1, 1); return t }, [])
  const tap = useMemo(() => pipe([[21.6, TOP + 0.08, z0 + 0.15], [21.6, TOP + 0.42, z0 + 0.15], [21.6, TOP + 0.5, -2.95], [21.6, TOP + 0.36, -2.82]], 0.011), [z0])
  // 搁板上的试剂瓶：棕色和无色的，高矮不一
  const shelf = useMemo(() => {
    const r = rng(31), out: { x: number; y: number; z: number; brown: boolean; s: number }[] = []
    for (const y of [TOP + 0.51, TOP + 0.96]) for (let x = x0 + 0.3; x < x1 - 0.2; x += 0.13 + r() * 0.08) { if (r() < 0.28) { x += 0.25; continue } out.push({ x, y, z: z0 + 0.15 + (r() - 0.5) * 0.06, brown: r() < 0.45, s: 0.55 + r() * 0.5 }) }
    return out
  }, [x0, x1, z0])
  return <group>
    <mesh geometry={geo} castShadow receiveShadow><Painted rough={0.5} metal={0.05} /></mesh>
    <mesh position={[(x0 + x1) / 2, TOP - 0.016, (z0 + z1) / 2]} castShadow receiveShadow><boxGeometry args={[x1 - x0, 0.032, z1 - z0 + 0.04]} /><meshPhysicalMaterial map={top} color="#3d4a4c" roughness={0.45} clearcoat={0.35} clearcoatRoughness={0.4} /></mesh>
    <mesh geometry={tap} castShadow><Metal kind="chrome" /></mesh>
    <ShelfBottles items={shelf} />
  </group>
}
/** 搁板上的一排瓶子：画成实例，省绘制次数 */
function ShelfBottles({ items }: { items: { x: number; y: number; z: number; brown: boolean; s: number }[] }) {
  const geo = useMemo(() => lathe([[0, 0], [0.036, 0], [0.04, 0.004], [0.04, 0.12], [0.018, 0.145], [0.0125, 0.15], [0.0125, 0.168], [0.016, 0.168], [0.016, 0.19], [0, 0.19]], { segs: 20 }), [])
  const mk = (brown: boolean) => {
    const list = items.filter(i => i.brown === brown), m = new THREE.InstancedMesh(geo, undefined, list.length), o = new THREE.Object3D()
    list.forEach((it, k) => { o.position.set(it.x, it.y, it.z); o.scale.setScalar(it.s); o.updateMatrix(); m.setMatrixAt(k, o.matrix) })
    m.castShadow = true; return m
  }
  const ms = useMemo(() => [mk(true), mk(false)], [items])   // eslint-disable-line react-hooks/exhaustive-deps
  return <>
    <primitive object={ms[0]}><meshPhysicalMaterial attach="material" color="#5b3313" roughness={0.12} clearcoat={1} transparent opacity={0.9} /></primitive>
    <primitive object={ms[1]}><meshPhysicalMaterial attach="material" color="#d5e2e4" roughness={0.08} clearcoat={1} transparent opacity={0.55} /></primitive>
  </>
}

// ---------- 配液间 ----------
/** 两只罐的尺寸（m）：直筒段半径、直筒段高、支腿高；液位计满刻度（L） */
export const CONC = { r: 0.32, h: 0.72, leg: 0.55, cap: 200 }
export const DIL = { r: 0.56, h: 1.32, leg: 0.5, cap: 1200 }
/** 液位 V 升时液面离罐底（直筒段下沿）多高：直筒段按容积线性画（示意） */
export const tankLevel = (t: typeof CONC, V: number) => t.h * Math.min(1.05, V / t.cap)
/** 椭圆封头的立式罐：shell 是剖开的角度（0 不剖），level 液面高（m） */
function Tank({ t, level, cut = 0, spin, look = LOOK.salt, scale }: { t: typeof CONC; level: number; cut?: number; spin: number; look?: { color: string; opacity: number }; scale: string }) {
  const prof = useMemo<RY[]>(() => {
    const p: RY[] = [[0, -t.r * 0.42]]
    for (let i = 1; i <= 8; i++) { const a = i / 8 * Math.PI / 2; p.push([Math.sin(a) * t.r, -Math.cos(a) * t.r * 0.42]) }
    p.push([t.r, t.h]); for (let i = 1; i <= 8; i++) { const a = i / 8 * Math.PI / 2; p.push([Math.cos(a) * t.r, t.h + Math.sin(a) * t.r * 0.42]) }
    return p
  }, [t])
  const body = useMemo(() => {
    if (!cut) return lathe(prof, { segs: 64, crease: 40 })
    // 剖开：朝镜头的一块去掉，只留后面的 2π - cut；壁厚 8 mm
    const g = shell(prof, 0.008, { segs: 64 }), pos = g.attributes.position, keep: number[] = [], idx = g.index!
    for (let i = 0; i < idx.count; i += 3) { let front = 0; for (let k = 0; k < 3; k++) { const v = idx.getX(i + k), a = Math.atan2(pos.getX(v), pos.getZ(v)); if (Math.abs(a) < cut / 2) front++ } if (front < 3) keep.push(idx.getX(i), idx.getX(i + 1), idx.getX(i + 2)) }
    g.setIndex(keep); return g
  }, [prof, cut])
  const jacket = useMemo(() => shell([[t.r + 0.03, 0.05], [t.r + 0.03, t.h * 0.82]], 0.006, { segs: 64 }), [t])
  const legs = useMemo(() => merge([0, 1, 2, 3].map(i => { const a = i * Math.PI / 2 + Math.PI / 4; return { p: [Math.sin(a) * (t.r + 0.02), -t.leg / 2 - 0.05, Math.cos(a) * (t.r + 0.02)] as V3, s: [0.03, t.leg, 0] as V3, cyl: true } })), [t])
  const fl = useMemo(() => ({ man: disc(0.14, 0.04), bolt: bolts(12, 0.12, 0.016) }), [])
  const blade = useRef<THREE.Group>(null)
  useFrame((_, d) => { if (blade.current) blade.current.rotation.y += spin * Math.min(d, 1 / 30) * 4 })
  const sc = scaleTex(scale)
  const lev = Math.max(0, level)
  return <group position-y={t.leg + 0.05}>
    <mesh geometry={body} castShadow receiveShadow><Metal kind="stainless" grain="brushed" rough={cut ? 0.5 : 0.34} env={cut ? 1.4 : 0.9} /></mesh>
    {!cut && <mesh geometry={jacket} castShadow><Metal kind="stainless" grain="brushed" rough={0.4} /></mesh>}
    <mesh geometry={legs} castShadow><Metal kind="stainless" /></mesh>
    {[0, 1, 2, 3].map(i => { const a = i * Math.PI / 2 + Math.PI / 4; return <mesh key={i} position={[Math.sin(a) * (t.r + 0.02), -t.leg - 0.04, Math.cos(a) * (t.r + 0.02)]}><cylinderGeometry args={[0.05, 0.05, 0.015, 16]} /><Metal kind="stainless" /></mesh> })}
    {/* 罐里的液体：下封头加直筒段 */}
    {lev > 0.003 && <group renderOrder={5}>
      <mesh position-y={-t.r * 0.21}><cylinderGeometry args={[t.r * 0.96, t.r * 0.7, t.r * 0.42, 40]} /><LiquidMat look={look} /></mesh>
      <mesh position-y={lev / 2}><cylinderGeometry args={[t.r * 0.985, t.r * 0.985, lev, 48]} /><LiquidMat look={look} /></mesh>
      <mesh position-y={lev + 0.002} rotation-x={-Math.PI / 2}><circleGeometry args={[t.r * 0.985, 48]} /><meshPhysicalMaterial color={look.color} transparent opacity={0.6} roughness={0.05} clearcoat={1} depthWrite={false} /></mesh>
    </group>}
    {/* 搅拌：顶上的电机和减速机，轴伸到罐底，下端一副桨叶 */}
    <group position-y={t.h + t.r * 0.42}>
      <mesh position-y={0.05}><cylinderGeometry args={[0.09, 0.1, 0.1, 24]} /><Metal kind="stainless" grain="turned" /></mesh>
      <mesh position-y={0.2}><cylinderGeometry args={[0.085, 0.085, 0.2, 24]} /><meshPhysicalMaterial color="#2f6aa5" roughness={0.35} clearcoat={0.6} /></mesh>
      <mesh position-y={0.32}><cylinderGeometry args={[0.06, 0.085, 0.04, 24]} /><meshPhysicalMaterial color="#2f6aa5" roughness={0.35} clearcoat={0.6} /></mesh>
      {/* 人孔 */}
      <group position={[t.r * 0.45, -0.02, t.r * 0.2]} rotation-z={-0.35}><mesh geometry={fl.man}><Metal kind="stainless" grain="turned" /></mesh><mesh geometry={fl.bolt} position-y={0.04}><Metal kind="steel" /></mesh></group>
    </group>
    <group ref={blade}>
      <mesh position-y={(t.h + t.r * 0.42) / 2}><cylinderGeometry args={[0.012, 0.012, t.h + t.r * 0.42, 12]} /><Metal kind="stainless" /></mesh>
      {[0, 1, 2].map(i => <mesh key={i} position={[Math.sin(i * 2.09) * t.r * 0.25, 0.04, Math.cos(i * 2.09) * t.r * 0.25]} rotation={[0.5, i * 2.09, 0]}><boxGeometry args={[0.012, 0.05, t.r * 0.45]} /><Metal kind="stainless" /></mesh>)}
    </group>
    {/* 侧面的玻璃管液位计：上下两个阀座，中间一根玻璃管，旁边一条刻度 */}
    <group position={[-t.r * 0.72, 0, t.r * 0.72]}>
      {[0.03, t.h - 0.03].map(y => <mesh key={y} position-y={y} rotation={[0, Math.PI / 4, Math.PI / 2]}><cylinderGeometry args={[0.018, 0.018, 0.12, 12]} /><Metal kind="stainless" /></mesh>)}
      <mesh position={[-0.04, t.h / 2, 0.04]}><cylinderGeometry args={[0.012, 0.012, t.h - 0.06, 12]} /><GlassMat opacity={0.3} /></mesh>
      {lev > 0.01 && <mesh position={[-0.04, Math.min(lev, t.h - 0.06) / 2 + 0.03, 0.04]} renderOrder={5}><cylinderGeometry args={[0.009, 0.009, Math.min(lev, t.h - 0.06), 10]} /><meshBasicMaterial color="#6fb6d8" /></mesh>}
      <mesh position={[-0.075, t.h / 2, 0.075]} rotation-y={-Math.PI / 4}><planeGeometry args={[0.05, t.h * 2048 / 1988]} /><meshBasicMaterial map={sc} transparent toneMapped={false} /></mesh>
    </group>
  </group>
}
/** 配液间：浓配罐、稀配罐、泵、过滤器、管路和注射用水的阀门。tank 是两只罐的液位（L）和搅拌、剖开、阀门开没开 */
export interface TankState { conc: number; dil: number; spin: number; cut: boolean; flow: number; water: number }
export const TANK_DEFAULT: TankState = { conc: 100, dil: 0, spin: 0, cut: true, flow: 0, water: 0 }
export function TankRoom({ s = TANK_DEFAULT }: { s?: TankState }) {
  const c = ST.conc, d = ST.dil
  const cTop = CONC.leg + 0.05 + CONC.h + CONC.r * 0.42, dTop = DIL.leg + 0.05 + DIL.h + DIL.r * 0.42
  const pipes = useMemo(() => ({
    // 浓配罐底 → 泵 → 过滤器 → 稀配罐顶
    feed: pipe([[c.x, CONC.leg - 0.15, c.z], [c.x, 0.18, c.z], [c.x + 0.6, 0.18, c.z + 0.35], [c.x + 0.95, 0.18, c.z + 0.35]], 0.022),
    up: pipe([[c.x + 1.25, 0.25, c.z + 0.35], [c.x + 1.5, 0.25, c.z + 0.1], [c.x + 1.5, 1.2, c.z + 0.1], [c.x + 1.5, dTop + 0.25, d.z - 0.2], [d.x - 0.2, dTop + 0.25, d.z - 0.2], [d.x - 0.2, dTop - 0.02, d.z - 0.2]], 0.022),
    // 注射用水：沿后墙走，下到稀配罐顶，管上一只阀门
    wfi: pipe([[26.4, 2.9, HALL.back + 0.15], [d.x + 0.25, 2.9, HALL.back + 0.15], [d.x + 0.25, 2.9, d.z - 0.15], [d.x + 0.25, dTop - 0.02, d.z - 0.15]], 0.02),
    deck: merge([{ p: [d.x, 0.006, d.z], s: [2.2, 0.012, 2.0] }]),
  }), [c, d, dTop])
  const flowMat = useRef<THREE.MeshBasicMaterial>(null)
  const signs = useMemo(() => ({ a: label('浓配罐', '#0b8277', '200 L'), b: label('稀配罐', '#0b8277', '1200 L'), w: makeSign(['注射用水'], '#2f6fb3', '#ffffff', 256, 80) }), [])
  return <group>
    <group position={[c.x, 0, c.z]}><Tank t={CONC} level={tankLevel(CONC, s.conc)} spin={s.spin * 0.3} scale="200|10|50|50|L" /></group>
    <group position={[d.x, 0, d.z]}><Tank t={DIL} level={tankLevel(DIL, s.dil)} cut={s.cut ? 1.9 : 0} spin={s.spin} scale="1200|20|100|200|L" /></group>
    <mesh position={[c.x, CONC.leg + 0.4, c.z + CONC.r + 0.04]}><planeGeometry args={[0.24, 0.15]} /><meshStandardMaterial map={signs.a} roughness={0.6} /></mesh>
    <mesh position={[d.x + 0.62, DIL.leg + 0.25, d.z + 0.35]} rotation-y={0.55}><planeGeometry args={[0.3, 0.19]} /><meshStandardMaterial map={signs.b} roughness={0.6} /></mesh>
    {Object.entries(pipes).filter(([k]) => k !== 'deck').map(([k, g]) => <mesh key={k} geometry={g as THREE.BufferGeometry} castShadow><Metal kind="stainless" grain="brushed" /></mesh>)}
    {/* 输送泵：电机加泵壳，坐在底座上 */}
    <group position={[c.x + 1.1, 0, c.z + 0.35]}>
      <RoundedBox args={[0.5, 0.06, 0.24]} radius={0.01} position-y={0.03}><Metal kind="stainless" /></RoundedBox>
      <mesh position={[-0.1, 0.2, 0]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.09, 0.09, 0.26, 24]} /><meshPhysicalMaterial color="#2f6aa5" roughness={0.35} clearcoat={0.6} /></mesh>
      <mesh position={[0.12, 0.2, 0]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.1, 0.1, 0.1, 24]} /><Metal kind="stainless" grain="turned" /></mesh>
    </group>
    {/* 过滤器：立着的不锈钢筒，上盖一圈卡箍 */}
    <group position={[c.x + 1.5, 0.55, c.z + 0.1]}>
      <mesh><cylinderGeometry args={[0.07, 0.07, 0.45, 24]} /><Metal kind="stainless" grain="brushed" /></mesh>
      <mesh position-y={0.24}><cylinderGeometry args={[0.085, 0.085, 0.04, 24]} /><Metal kind="stainless" grain="turned" /></mesh>
    </group>
    {/* 打料时管里流动的示意：一段发亮的细线 */}
    {s.flow > 0 && <mesh geometry={pipes.up}><meshBasicMaterial ref={flowMat} color="#7fd0ee" transparent opacity={0.35 * s.flow} depthWrite={false} /></mesh>}
    {/* 注射用水阀：手轮；开着时手轮是绿色的，罐顶有水柱 */}
    <group position={[d.x + 0.25, 2.55, d.z - 0.15]}>
      <mesh><sphereGeometry args={[0.045, 16, 12]} /><Metal kind="stainless" grain="cast" /></mesh>
      <mesh position-z={0.09} rotation-x={Math.PI / 2}><torusGeometry args={[0.06, 0.008, 8, 24]} /><meshStandardMaterial color={s.water > 0 ? '#2fa36b' : '#c2342c'} roughness={0.5} /></mesh>
      <mesh position={[0.0, 0.14, 0.02]}><planeGeometry args={[0.2, 0.06]} /><meshStandardMaterial map={signs.w} roughness={0.6} /></mesh>
    </group>
    {s.water > 0 && <mesh position={[d.x + 0.25, (dTop + DIL.leg + 0.05 + tankLevel(DIL, s.dil)) / 2, d.z - 0.15]} renderOrder={5}><cylinderGeometry args={[0.012, 0.016, dTop - DIL.leg - tankLevel(DIL, s.dil), 10]} /><LiquidMat look={{ color: '#cfe8f2', opacity: 0.6 * s.water }} /></mesh>}
    <mesh geometry={pipes.deck} receiveShadow><meshStandardMaterial color="#8e9699" roughness={0.6} metalness={0.4} /></mesh>
    {/* 控制柜 */}
    <group position={[35.2, 0, HALL.back + 0.3]}>
      <RoundedBox args={[0.8, 1.8, 0.4]} radius={0.02} position-y={0.9} castShadow><meshPhysicalMaterial color="#e4e6e4" roughness={0.45} clearcoat={0.3} /></RoundedBox>
      <group position={[0, 1.35, 0.205]}><Screen lines={['稀配罐', `${Math.round(s.dil)} L`]} w={0.34} h={0.2} /></group>
      {[-0.2, 0, 0.2].map(dx => <mesh key={dx} position={[dx, 1.0, 0.205]}><circleGeometry args={[0.03, 16]} /><meshStandardMaterial color={dx ? '#2fa36b' : '#c2342c'} roughness={0.4} /></mesh>)}
    </group>
  </group>
}

// ---------- 灌装包装线 ----------
/** 装箱机的状态：这一箱装进了几瓶、一共装满几箱 */
export interface PackState { filled: number; cases: number }
export const PACK_DEFAULT: PackState = { filled: 0, cases: 0 }
const BELT_Y = 0.9, BELT_Z = ST.packer.z, BELT_X0 = 37.0, BELT_X1 = 41.95
export function PackLine({ s = PACK_DEFAULT }: { s?: PackState }) {
  const px = ST.packer.x
  const steel = useMemo(() => {
    const P: Piece[] = [{ p: [(BELT_X0 + BELT_X1) / 2, BELT_Y - 0.06, BELT_Z], s: [BELT_X1 - BELT_X0, 0.1, 0.24] }]
    for (let x = BELT_X0 + 0.3; x < BELT_X1; x += 1.2) for (const b of [-1, 1]) P.push({ p: [x, (BELT_Y - 0.1) / 2, BELT_Z + b * 0.1], s: [0.04, BELT_Y - 0.1, 0.04] })
    for (const b of [-1, 1]) P.push({ p: [(BELT_X0 + BELT_X1) / 2, BELT_Y + 0.05, BELT_Z + b * 0.065], s: [BELT_X1 - BELT_X0, 0.03, 0.006] })
    // 装箱机：一副方管框架
    for (const a of [-1, 1]) for (const b of [-1, 1]) P.push({ p: [px + a * 0.7, 0.95, BELT_Z + b * 0.55], s: [0.06, 1.9, 0.06] })
    for (const y of [0.05, 1.88]) for (const b of [-1, 1]) P.push({ p: [px, y, BELT_Z + b * 0.55], s: [1.46, 0.06, 0.06] })
    for (const y of [0.05, 1.88]) for (const a of [-1, 1]) P.push({ p: [px + a * 0.7, y, BELT_Z], s: [0.06, 0.06, 1.16] })
    // 装箱台和出箱辊道
    P.push({ p: [px, 0.58, BELT_Z], s: [0.9, 0.04, 0.7] })
    P.push(...tablePieces(ST.table.x, ST.table.z + 0.05, 1.3, 0.75))
    for (let x = px + 0.85; x < px + 2.2; x += 0.12) P.push({ p: [x, 0.58, BELT_Z], s: [0.04, 0.0, 0.6], cyl: true, r: [Math.PI / 2, 0, 0] })
    return merge(P.map(q => q.cyl ? { ...q, s: [0.02, 0.6, 0] as V3 } : q))
  }, [px])
  const belt = useMemo(() => { const c = document.createElement('canvas'); c.width = 256; c.height = 32; const g = c.getContext('2d')!; g.fillStyle = '#2b3033'; g.fillRect(0, 0, 256, 32); g.fillStyle = '#3b4246'; for (let i = 0; i < 16; i++) g.fillRect(i * 16, 0, 3, 32); const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.repeat.set((BELT_X1 - BELT_X0) / 0.2, 1); t.colorSpace = THREE.SRGBColorSpace; return t }, [])
  useFrame((_, d) => { belt.offset.x -= Math.min(d, 1 / 30) * 0.15 / 0.2 })
  // 传送带上的输液瓶：一排排往装箱机走

  const carton = cartonTex()
  return <group>
    <mesh geometry={steel} castShadow receiveShadow><Metal kind="stainless" grain="brushed" rough={0.62} repeat={[14, 14]} env={0.7} /></mesh>
    <Top x={ST.table.x} z={ST.table.z + 0.05} w={1.3} d={0.75} />
    <mesh position={[(BELT_X0 + BELT_X1) / 2, BELT_Y - 0.009, BELT_Z]} rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[BELT_X1 - BELT_X0, 0.12]} /><meshStandardMaterial map={belt} roughness={0.8} /></mesh>
    <BottleRow />
    {/* 装箱机的护罩：上半截是透明的聚碳酸酯门 */}
    {[-1, 1].map(b => <mesh key={b} position={[px, 1.25, BELT_Z + b * 0.55]} renderOrder={8}><planeGeometry args={[1.36, 1.2]} /><meshPhysicalMaterial color="#cfe0e4" transparent opacity={0.12} roughness={0.08} depthWrite={false} side={THREE.DoubleSide} envMapIntensity={1.8} /></mesh>)}
    {/* 机座：不锈钢包板的柜体，正面两扇检修门；侧面的触摸屏和三色灯 */}
    <RoundedBox args={[1.36, 0.5, 1.06]} radius={0.015} position={[px, 0.29, BELT_Z]} castShadow receiveShadow><Metal kind="stainless" grain="brushed" rough={0.5} repeat={[6, 3]} /></RoundedBox>
    {[-0.33, 0.33].map(dx => <group key={dx}><mesh position={[px + dx, 0.29, BELT_Z + 0.532]}><planeGeometry args={[0.6, 0.42]} /><meshStandardMaterial color="#b9bec0" metalness={0.7} roughness={0.42} /></mesh><mesh position={[px + dx + (dx > 0 ? -0.24 : 0.24), 0.32, BELT_Z + 0.54]}><boxGeometry args={[0.02, 0.1, 0.02]} /><meshStandardMaterial color="#2a2c2e" roughness={0.5} /></mesh></group>)}
    <group position={[px + 0.95, 1.3, BELT_Z + 0.45]} rotation-y={-0.5}>
      <mesh position-y={-0.4}><cylinderGeometry args={[0.02, 0.02, 0.8, 12]} /><Metal kind="stainless" /></mesh>
      <RoundedBox args={[0.3, 0.22, 0.05]} radius={0.01}><meshPhysicalMaterial color="#d9dcda" roughness={0.4} clearcoat={0.4} /></RoundedBox>
      <group position-z={0.026}><Screen lines={['装箱机', '运行']} w={0.25} h={0.16} color="#9fd8ff" /></group>
    </group>
    <group position={[px + 0.68, 1.95, BELT_Z - 0.5]}>
      {['#d23b2f', '#e3b21c', '#2fa36b'].map((c, i) => <mesh key={c} position-y={0.1 + i * 0.07}><cylinderGeometry args={[0.03, 0.03, 0.065, 16]} /><meshStandardMaterial color={c} emissive={c} emissiveIntensity={i === 2 ? 1.2 : 0.05} roughness={0.4} /></mesh>)}
      <mesh position-y={0.04}><cylinderGeometry args={[0.012, 0.012, 0.08, 10]} /><Metal kind="chrome" /></mesh>
    </group>
    <RoundedBox args={[1.5, 0.12, 1.2]} radius={0.02} position={[px, 1.95, BELT_Z]} castShadow><meshPhysicalMaterial color="#e3e5e3" roughness={0.45} clearcoat={0.3} /></RoundedBox>
    {/* 抓瓶头：一块板下面挂 20 个吸盘，正在装的时候压下去 */}
    <group position={[px, 1.55 - Math.sin(Math.min(1, s.filled / 20) * Math.PI) * 0.35, BELT_Z]}>
      <RoundedBox args={[0.45, 0.04, 0.36]} radius={0.01}><Metal kind="aluminum" grain="brushed" /></RoundedBox>
      <mesh position-y={0.2}><cylinderGeometry args={[0.02, 0.02, 0.4, 12]} /><Metal kind="chrome" /></mesh>
      {Array.from({ length: 20 }, (_, i) => <mesh key={i} position={[-0.17 + (i % 5) * 0.085, -0.035, -0.13 + Math.floor(i / 5) * 0.085]}><cylinderGeometry args={[0.015, 0.02, 0.03, 10]} /><meshStandardMaterial color="#2a2c2e" roughness={0.6} /></mesh>)}
    </group>
    {/* 计数屏：挂在装箱机正面 */}
    <group position={[px - 0.45, 1.55, BELT_Z + 0.59]}><Screen lines={['本箱 / 箱数', `${s.filled} 瓶 · ${s.cases} 箱`]} w={0.36} h={0.2} /></group>
    {/* 正在装的纸箱：一只敞口的箱子，里面按 4 × 5 排着已经放进去的瓶子 */}
    <group position={[px, 0.6, BELT_Z]}>
      <Carton open />
      {Array.from({ length: s.filled }, (_, i) => <group key={i} position={[-0.17 + (i % 5) * 0.085, 0.01, -0.13 + Math.floor(i / 5) * 0.085]}><IVBottle lowPoly /></group>)}
    </group>
    {/* 封好的箱子：在出箱辊道上排着，后面码成一托盘 */}
    {Array.from({ length: Math.min(4, s.cases) }, (_, i) => <group key={i} position={[px + 0.95 + i * 0.42, 0.6, BELT_Z]}><Carton /></group>)}
    <group position={[38.3, 0, -2.5]}>
      <mesh position-y={0.07} castShadow receiveShadow><boxGeometry args={[1.2, 0.14, 1.0]} /><meshStandardMaterial color="#b88a55" roughness={0.85} /></mesh>
      {Array.from({ length: 18 }, (_, i) => <mesh key={i} position={[-0.42 + (i % 3) * 0.42, 0.14 + 0.13 + Math.floor(i / 6) * 0.26, -0.3 + Math.floor(i / 3) % 2 * 0.6]} castShadow><boxGeometry args={[0.4, 0.25, 0.58]} /><meshStandardMaterial map={carton} roughness={0.85} /></mesh>)}
    </group>
    <group position={[ST.table.x - 0.5, TOP, ST.table.z - 0.2]}><ReagentBottle text="待检" sub="留样" band="#8a6a2a" level={0.06} look={LOOK.water} /></group>
  </group>
}
/** 传送带上的一长排输液瓶：玻璃瓶身、瓶签、瓶盖三组实例，一直往装箱机走 */
function BottleRow() {
  const N = 58, GAP = 0.085
  const geo = useMemo(() => ({
    body: lathe([[0, 0], [0.034, 0], [0.037, 0.004], [0.037, 0.13], [0.03, 0.15], [0.016, 0.165], [0.015, 0.18], [0.0165, 0.184], [0, 0.184]], { segs: 20 }),
    label: new THREE.CylinderGeometry(0.0375, 0.0375, 0.07, 20, 1, true, -0.9, 1.8).translate(0, 0.07, 0),
    cap: new THREE.CylinderGeometry(0.018, 0.018, 0.02, 14).translate(0, 0.194, 0),
  }), [])
  const refs = [useRef<THREE.InstancedMesh>(null), useRef<THREE.InstancedMesh>(null), useRef<THREE.InstancedMesh>(null)]
  const off = useRef(0), o = useMemo(() => new THREE.Object3D(), [])
  useFrame((_, d) => {
    off.current = (off.current + Math.min(d, 1 / 30) * 0.15) % GAP
    for (let i = 0; i < N; i++) { o.position.set(BELT_X0 + 0.06 + i * GAP + off.current, BELT_Y, BELT_Z); o.updateMatrix(); for (const r of refs) r.current?.setMatrixAt(i, o.matrix) }
    for (const r of refs) if (r.current) r.current.instanceMatrix.needsUpdate = true
  })
  return <>
    <instancedMesh ref={refs[0]} args={[geo.body, undefined, N]} castShadow renderOrder={6}><meshPhysicalMaterial color="#cfe2e6" transparent opacity={0.5} roughness={0.05} clearcoat={1} envMapIntensity={2.2} /></instancedMesh>
    <instancedMesh ref={refs[1]} args={[geo.label, undefined, N]}><meshStandardMaterial map={ivLabel()} roughness={0.7} /></instancedMesh>
    <instancedMesh ref={refs[2]} args={[geo.cap, undefined, N]}><meshStandardMaterial color="#c9ccd0" metalness={0.8} roughness={0.35} /></instancedMesh>
  </>
}
/** 纸箱：0.45 × 0.36 × 0.25 m；open 敞口（四片翻盖向外张开） */
function Carton({ open = false }: { open?: boolean }) {
  const t = cartonTex()
  if (!open) return <mesh position-y={0.125} castShadow receiveShadow><boxGeometry args={[0.44, 0.25, 0.36]} /><meshStandardMaterial map={t} roughness={0.85} /></mesh>
  const mat = <meshStandardMaterial color="#c69c6d" roughness={0.85} side={THREE.DoubleSide} />
  return <group>
    <mesh position-y={0.002} receiveShadow><boxGeometry args={[0.44, 0.004, 0.36]} />{mat}</mesh>
    <mesh position={[0, 0.125, 0.18]}><planeGeometry args={[0.44, 0.25]} /><meshStandardMaterial map={t} roughness={0.85} side={THREE.DoubleSide} /></mesh>
    <mesh position={[0, 0.125, -0.18]}><planeGeometry args={[0.44, 0.25]} />{mat}</mesh>
    {[-1, 1].map(a => <mesh key={a} position={[a * 0.22, 0.125, 0]} rotation-y={Math.PI / 2}><planeGeometry args={[0.36, 0.25]} />{mat}</mesh>)}
    {[-1, 1].map(b => <mesh key={b} position={[0, 0.25 + 0.06, b * (0.18 + 0.06)]} rotation-x={b * 0.9}><planeGeometry args={[0.44, 0.17]} />{mat}</mesh>)}
  </group>
}
