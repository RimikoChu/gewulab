// 试车台上的液氢液氧发动机：顶上是常平座和喷注器，中间圆筒形的燃烧室，收成喉部再张开成钟形喷管；
// 旁边一台涡轮泵，两根推进剂输送管接到喷注器，管上各一只阀门；喷管外壁一条条细的冷却管。
// 可以朝镜头剖开（第 2 课）：前半边藏起来，切口画剖面，看得见燃烧室和喷管的壁厚、里面的喷注器面板。
// 尺寸按米写，乘 M 变成画面单位；原点在喷管出口的中心，喷管朝下（−y）。
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { METALS, Metal, bolts, disc, lathe, type RY } from '@/lab-kit'
import { tubesTex, canvas, tex } from './mats'
import { revolve } from './shapes'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { M, LIVE } from './live'

/** 发动机几个关键尺寸（m） */
export const ENG = { exit: 0.7, throat: 0.17, chamber: 0.27, yThroat: 1.55, yChamber: 1.8, yHead: 2.3, top: 2.95 }
const u = (v: number) => v * M

/** 外壁的截面（从喷管出口往上走到喷注器法兰） */
function outerProfile(): RY[] {
  const p: RY[] = []
  const E = ENG
  for (let i = 0; i <= 24; i++) {                   // 钟形喷管：出口附近缓，喉部附近陡
    const s = i / 24, r = E.throat + (E.exit - E.throat) * Math.pow(1 - s, 1.75)
    p.push([r, s * E.yThroat])
  }
  for (let i = 1; i <= 8; i++) {                    // 喉部到燃烧室的收缩段：一段圆弧
    const s = i / 8, a = s * Math.PI / 2
    p.push([E.throat + (E.chamber - E.throat) * (1 - Math.cos(a)), E.yThroat + (E.yChamber - E.yThroat) * Math.sin(a)])
  }
  p.push([E.chamber, E.yHead])
  return p
}
/** 剖面贴图：金属的灰底加 45° 斜线 */
const hatch = (() => {
  let t: THREE.CanvasTexture | null = null
  return () => {
    if (t) return t
    const { c, g } = canvas(128)
    g.fillStyle = '#9da3a6'; g.fillRect(0, 0, 128, 128)
    g.strokeStyle = 'rgba(40,44,48,0.5)'; g.lineWidth = 3
    for (let k = -128; k < 256; k += 16) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + 128, 128); g.stroke() }
    t = tex(c); t.repeat.set(0.25, 0.25)
    return t
  }
})()

/** 一根沿几个点弯过去的管子 */
export function Pipe({ pts, r, children }: { pts: [number, number, number][]; r: number; children: React.ReactNode }) {
  const g = useMemo(() => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'catmullrom', 0.2), 64, r, 14), [JSON.stringify(pts), r])   // eslint-disable-line react-hooks/exhaustive-deps
  return <mesh geometry={g} castShadow receiveShadow>{children}</mesh>
}

/** 阀门：一段阀体、上面一只圆形执行机构 */
function Valve({ at, rot = 0 }: { at: [number, number, number]; rot?: number }) {
  return <group position={at} rotation-y={rot}>
    <mesh><cylinderGeometry args={[u(0.075), u(0.075), u(0.16), 24]} /><Metal kind="stainless" grain="cast" /></mesh>
    <mesh position-y={u(0.12)}><cylinderGeometry args={[u(0.03), u(0.03), u(0.1), 12]} /><Metal kind="steel" /></mesh>
    <mesh position-y={u(0.2)}><cylinderGeometry args={[u(0.08), u(0.08), u(0.07), 24]} /><meshPhysicalMaterial color="#2f4f7a" roughness={0.35} clearcoat={0.6} /></mesh>
    {[-1, 1].map(s => <mesh key={s} position={[0, 0, s * u(0.085)]} rotation-x={Math.PI / 2}><cylinderGeometry args={[u(0.085), u(0.085), u(0.02), 24]} /><Metal kind="stainless" /></mesh>)}
  </group>
}

/**
 * 发动机。cut：朝镜头剖开（0 不剖、1 剖开，中间按 0.5 切换）；燃烧的亮度从 LIVE.fire 读。
 * 剖开时还画出喷注器面板上的一圈圈小孔、燃烧室里一团淡淡的火光。
 */
export function Engine({ cut }: { cut: boolean }) {
  const geo = useMemo(() => {
    const outer = outerProfile().map(([r, y]) => [u(r), u(y)] as RY)
    const full = revolve(outer, u(0.02), false), half = revolve(outer, u(0.02), true)
    // 喷注器：法兰、拱顶、常平座
    const flange = disc(u(0.36), u(0.06), { hole: u(0.2), chamfer: u(0.008) })
    const dome = lathe([[0, u(2.36)], [u(0.33), u(2.36)], [u(0.33), u(2.4)], [u(0.3), u(2.47)], [u(0.22), u(2.55)], [u(0.12), u(2.6)], [u(0.12), u(2.66)], [0, u(2.66)]], { segs: 48 })
    const gimbal = lathe([[0, u(2.66)], [u(0.16), u(2.66)], [u(0.16), u(2.72)], [u(0.1), u(2.75)], [u(0.1), u(2.88)], [u(0.18), u(2.88)], [u(0.18), u(2.95)], [0, u(2.95)]], { segs: 32 })
    const bolt = bolts(24, u(0.325), u(0.025))
    // 喷管出口的加强环、喉部外面的一圈集液环
    // 一圈圈的环（出口加强环、集液环、燃烧室的箍）：剖开时只留后半圈
    const ring = (r: number, tube: number, y: number, half: boolean) => { const g = new THREE.TorusGeometry(u(r), u(tube), 12, 64, half ? Math.PI : Math.PI * 2); g.rotateX(half ? -Math.PI / 2 : Math.PI / 2); g.translate(0, u(y), 0); return g }
    const rings = (half: boolean) => ({ steel: mergeGeometries([ring(0.712, 0.022, 0.012, half)]), pipe: mergeGeometries([ring(0.24, 0.045, 1.2, half), ring(0.56, 0.035, 0.42, half), ring(0.3, 0.018, 1.62, half), ring(0.3, 0.018, 2.28, half)]) })
    // 喷管和燃烧室的内壁：一层被燃气熏过的深色，剖开时看得出里面是空的、壁有厚度
    const innerPts = outer.map(([r, y]) => new THREE.Vector2(Math.max(0.01, r - u(0.021)), y))
    const lining = new THREE.LatheGeometry(innerPts, 64, Math.PI / 2, Math.PI); lining.computeVertexNormals()
    // 喷注器面板：一圈圈的小孔（亮点）
    const holes: THREE.BufferGeometry[] = []
    for (const [R, n] of [[0.05, 6], [0.1, 12], [0.15, 18], [0.2, 24]] as [number, number][]) for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + R * 9; const c = new THREE.CircleGeometry(u(0.008), 10); c.rotateX(Math.PI / 2); c.translate(u(R) * Math.cos(a), 0, u(R) * Math.sin(a)); holes.push(c) }
    return { full, half, flange, dome, gimbal, bolt, ringsFull: rings(false), ringsHalf: rings(true), lining, holes: mergeGeometries(holes) }
  }, [])
  // 喷管外壁的冷却管：凹凸贴图沿一圈重复
  const tubes = useMemo(() => { const t = tubesTex().clone(); t.repeat.set(36, 1); t.needsUpdate = true; return t }, [])
  const S = METALS.steel, C = METALS.copper
  const nozzleMat = <meshStandardMaterial color={new THREE.Color().setRGB(S.color[0] * 0.92, S.color[1] * 0.86, S.color[2] * 0.8)} metalness={1} roughness={0.42} bumpMap={tubes} bumpScale={1.2} side={THREE.DoubleSide} envMapIntensity={0.9} />
  const chamberMat = <meshStandardMaterial color={new THREE.Color().setRGB(C.color[0] * 0.85, C.color[1] * 0.8, C.color[2] * 0.78)} metalness={1} roughness={0.34} side={THREE.DoubleSide} />
  const glow = useRef<THREE.MeshBasicMaterial>(null), core = useRef<THREE.MeshBasicMaterial>(null)
  useFrame((st) => {
    const f = LIVE.chamberGlow, w = 0.75 + 0.25 * Math.sin(st.clock.elapsedTime * 23) * Math.sin(st.clock.elapsedTime * 7.3)
    if (glow.current) glow.current.opacity = f * 0.55 * w
    if (core.current) core.current.opacity = f * 0.8 * w
  })
  const g = cut ? geo.half : geo.full
  return <group>
    {/* 喷管和燃烧室：一整个转体，下半截冷却管的钢色，上半截燃烧室的铜色用一层外套 */}
    <mesh geometry={g.body} castShadow receiveShadow>{nozzleMat}</mesh>
    {g.cap && <mesh geometry={g.cap}><meshStandardMaterial map={hatch()} roughness={0.5} metalness={0.3} side={THREE.DoubleSide} /></mesh>}
    <mesh position-y={u(1.95)} castShadow>
      {cut ? <cylinderGeometry args={[u(0.295), u(0.295), u(0.7), 48, 1, true, Math.PI / 2, Math.PI]} /> : <cylinderGeometry args={[u(0.295), u(0.295), u(0.7), 48, 1, true]} />}{chamberMat}
    </mesh>
    <mesh geometry={(cut ? geo.ringsHalf : geo.ringsFull).steel} castShadow><Metal kind="steel" grain="turned" /></mesh>
    <mesh geometry={(cut ? geo.ringsHalf : geo.ringsFull).pipe} castShadow><Metal kind="stainless" grain="brushed" /></mesh>
    {cut && <mesh geometry={geo.lining}><meshStandardMaterial color="#5a463a" metalness={0.6} roughness={0.55} side={THREE.DoubleSide} /></mesh>}
    {/* 喷注器、法兰和螺栓、常平座 */}
    <mesh geometry={geo.flange} position-y={u(2.3)} castShadow><Metal kind="stainless" grain="turned" /></mesh>
    <mesh geometry={geo.bolt} position-y={u(2.36)}><Metal kind="steel" /></mesh>
    <mesh geometry={geo.dome} castShadow><Metal kind="stainless" grain="cast" /></mesh>
    <mesh geometry={geo.gimbal} castShadow><Metal kind="steel" grain="turned" /></mesh>
    {cut && <mesh geometry={geo.holes} position-y={u(2.295)} rotation-x={Math.PI}><meshBasicMaterial color="#ffd9a0" toneMapped={false} /></mesh>}
    {cut && <mesh position-y={u(2.298)} rotation-x={Math.PI / 2}><circleGeometry args={[u(0.25), 48, 0, Math.PI]} /><Metal kind="copper" grain="turned" /></mesh>}
    {/* 燃烧室里的火光：剖开时看得见 */}
    <mesh position-y={u(2.0)}><cylinderGeometry args={[u(0.24), u(0.16), u(0.55), 32, 1, true]} /><meshBasicMaterial ref={glow} color="#ff9b4a" transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} side={THREE.DoubleSide} /></mesh>
    <mesh position-y={u(1.95)}><sphereGeometry args={[u(0.15), 24, 16]} /><meshBasicMaterial ref={core} color="#ffe3b0" transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></mesh>
    {/* 涡轮泵：泵壳、蜗壳、涡轮排气管；两根输送管接到喷注器拱顶，各一只阀门 */}
    <group position={[u(0.62), u(2.05), u(-0.12)]}>
      <mesh castShadow><cylinderGeometry args={[u(0.13), u(0.13), u(0.42), 32]} /><Metal kind="aluminum" grain="cast" /></mesh>
      <mesh position-y={u(0.16)} rotation-x={Math.PI / 2} castShadow><torusGeometry args={[u(0.15), u(0.055), 14, 32]} /><Metal kind="aluminum" grain="cast" /></mesh>
      <mesh position-y={-u(0.26)} castShadow><cylinderGeometry args={[u(0.09), u(0.12), u(0.1), 24]} /><Metal kind="stainless" /></mesh>
    </group>
    <Pipe pts={[[u(0.62), u(2.34), u(-0.12)], [u(0.6), u(2.62), u(-0.1)], [u(0.35), u(2.66), u(-0.05)], [u(0.14), u(2.55), 0]]} r={u(0.045)}><Metal kind="stainless" grain="brushed" /></Pipe>
    <Pipe pts={[[u(0.62), u(1.79), u(-0.12)], [u(0.5), u(1.5), u(-0.2)], [u(0.3), u(1.3), u(-0.15)], [u(0.25), u(1.2), u(-0.08)]]} r={u(0.035)}><Metal kind="stainless" grain="brushed" /></Pipe>
    <Pipe pts={[[-u(0.18), u(2.52), u(-0.05)], [-u(0.45), u(2.7), u(-0.1)], [-u(0.55), u(3.0), u(-0.15)], [-u(0.55), u(3.6), u(-0.15)]]} r={u(0.05)}><Metal kind="stainless" grain="brushed" /></Pipe>
    <Pipe pts={[[u(0.62), u(2.26), u(-0.12)], [u(0.66), u(2.9), u(-0.2)], [u(0.66), u(3.6), u(-0.2)]]} r={u(0.055)}><Metal kind="stainless" grain="brushed" /></Pipe>
    <Valve at={[-u(0.55), u(3.15), u(-0.15)]} />
    <Valve at={[u(0.66), u(3.15), u(-0.2)]} rot={0.4} />
  </group>
}

/**
 * 喷出的火焰：氢氧火焰几乎透明，画成一束淡蓝白的光锥，中间几道亮一点的“马赫环”。强度从 LIVE.fire 读。
 * 原点在喷管出口，朝 −y 喷。
 */
export function Plume() {
  const outer = useRef<THREE.MeshBasicMaterial>(null), inner = useRef<THREE.MeshBasicMaterial>(null), core = useRef<THREE.MeshBasicMaterial>(null), rings = useRef<THREE.Group>(null), light = useRef<THREE.PointLight>(null)
  const geo = useMemo(() => {
    const a = new THREE.CylinderGeometry(u(0.66), u(1.1), u(5.5), 40, 1, true); a.translate(0, -u(2.75), 0)
    const b = new THREE.CylinderGeometry(u(0.5), u(0.35), u(3.2), 32, 1, true); b.translate(0, -u(1.6), 0)
    return { a, b }
  }, [])
  useFrame((st) => {
    const f = LIVE.fire, t = st.clock.elapsedTime, w = 0.85 + 0.15 * Math.sin(t * 31) * Math.sin(t * 11)
    if (outer.current) outer.current.opacity = f * 0.32 * w
    if (inner.current) inner.current.opacity = f * 0.75 * w
    if (core.current) core.current.opacity = f * 0.95 * w
    rings.current?.children.forEach((c, i) => { const m = (c as THREE.Mesh).material as THREE.MeshBasicMaterial; m.opacity = f * (0.85 - i * 0.18) * w })
    if (light.current) light.current.intensity = f * 1600 * w
  })
  return <group>
    <mesh geometry={geo.a} renderOrder={12}><meshBasicMaterial ref={outer} color="#9fc4ff" transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} toneMapped={false} /></mesh>
    <mesh geometry={geo.b} renderOrder={12}><meshBasicMaterial ref={inner} color="#e8f0ff" transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} toneMapped={false} /></mesh>
    {/* 喷口里一片很亮的淡蓝：燃烧室透出来的光 */}
    <mesh position-y={u(0.04)} rotation-x={Math.PI / 2} renderOrder={13}><circleGeometry args={[u(0.66), 48]} /><meshBasicMaterial ref={core} color="#dfeaff" transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} toneMapped={false} /></mesh>
    <group ref={rings}>{[0.9, 1.9, 2.8].map((y, i) => <mesh key={y} position-y={-u(y)} scale={[1, 0.6, 1]} renderOrder={13}><sphereGeometry args={[u(0.32 - i * 0.05), 20, 12]} /><meshBasicMaterial color="#ffffff" transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></mesh>)}</group>
    <pointLight ref={light} position={[0, -u(2), 0]} intensity={0} distance={u(40)} decay={1.4} color="#cfe0ff" />
  </group>
}
