// 放大出来的酵母细胞（第 6 课）：一个椭球形的酵母细胞朝镜头剖开，带一个小芽。从外往里：细胞壁、细胞膜，里面是细胞质基质，
// 后面靠左是细胞核和液泡，中间偏右一只大线粒体也剖开：外膜、内膜、内膜折成的嵴、基质。大小都是示意，不按比例。
// 当前阶段所在的地方会亮起来（state.lit），第三阶段放出的热让线粒体周围泛起一圈暖色（state.heat）。
import { memo, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { capsuleProfile, ellipseRing, halfEllipsoid, halfLathe, stadium, stadiumRing } from './cut'
import { rng, useLazy, type V3 } from './kit'
import { CELL } from './layout'

export interface CellState { lit: 'cyto' | 'matrix' | 'inner' | null; heat: number }
/** 细胞的三个半轴；线粒体的中心、长度、半径（都相对 CELL） */
export const YC = { a: 11, b: 7.4, c: 7.4, wall: 0.55 }
export const MITO = { at: [3.6, -0.6, 0] as V3, len: 9.4, r: 2.4, rin: 2.02 }
/** 嵴：沿长轴的位置（相对线粒体中心）和朝向（1 从上往下伸，−1 从下往上伸） */
export const CRISTAE = Array.from({ length: 9 }, (_, i) => ({ x: -3.4 + i * 0.85, s: (i % 2 ? -1 : 1) as 1 | -1 }))
export const NUC = { at: [-5.6, 1.7, 0] as V3, r: 2.7 }
export const VAC = { at: [-5.0, -3.5, 0] as V3, r: 2.0 }
/** 第一阶段在细胞质基质里发生的地方 */
export const CYTO_SPOT: V3 = [-1.6, 3.4, -0.6]

/** 相对 CELL 的位置换成世界坐标 */
export const W = (p: V3): V3 => [CELL[0] + p[0], CELL[1] + p[1], CELL[2] + p[2]]

/** 一片嵴：内膜从一侧伸进基质的一块薄板（截面上是一根“手指”），只做后半边 */
function cristaGeo(rin: number) {
  const s = new THREE.Shape(), y0 = -rin * 0.22, n = 24
  const a0 = Math.asin(y0 / rin)
  // 在垂直于长轴的平面（局部 x→世界 z，局部 y→世界 y）里：圆内 y > y0、z < 0 的那一块
  s.moveTo(0, y0)
  for (let i = 0; i <= n; i++) { const a = a0 + (Math.PI / 2 - a0) * i / n; s.lineTo(-rin * Math.cos(a), rin * Math.sin(a)) }
  s.lineTo(0, rin); s.lineTo(0, y0)
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.07, bevelSegments: 3, curveSegments: 6 })
  g.translate(0, 0, -0.08); g.rotateY(Math.PI / 2)   // 拉伸方向转到长轴（x）上；形状里的“−x”变成 z < 0
  return g
}

function specks() {
  const r = rng(3), pts: number[] = []
  while (pts.length < 140 * 3) {
    const x = (r() * 2 - 1) * YC.a * 0.86, y = (r() * 2 - 1) * YC.b * 0.86, z = -r() * YC.c * 0.8
    if ((x / (YC.a * 0.88)) ** 2 + (y / (YC.b * 0.88)) ** 2 + (z / (YC.c * 0.88)) ** 2 > 1) continue
    const m = [x - MITO.at[0], y - MITO.at[1], z]; if (Math.max(0, Math.abs(m[0]) - MITO.len / 2 + MITO.r) ** 2 + m[1] ** 2 + m[2] ** 2 < (MITO.r + 0.4) ** 2) continue
    if (Math.hypot(x - NUC.at[0], y - NUC.at[1], z) < NUC.r + 0.4 || Math.hypot(x - VAC.at[0], y - VAC.at[1], z) < VAC.r + 0.3) continue
    if (Math.hypot(x - CYTO_SPOT[0], y - CYTO_SPOT[1]) < 2.6 && z > -2.5) continue   // 第一阶段那一块空出来
    pts.push(x, y, z)
  }
  return pts
}

function Organelles({ state }: { state?: CellState }) {
  const g = useLazy('rs-cell', () => ({
    wall: halfEllipsoid(YC.a, YC.b, YC.c), mem: halfEllipsoid(YC.a - 0.62, YC.b - 0.62, YC.c - 0.62),
    wallRing: ellipseRing(YC.a, YC.b, YC.wall), memRing: ellipseRing(YC.a - 0.6, YC.b - 0.6, 0.13),
    bud: halfEllipsoid(3.3, 2.9, 2.9), budRing: ellipseRing(3.3, 2.9, 0.45),
    nuc: halfEllipsoid(NUC.r, NUC.r, NUC.r), nucIn: halfEllipsoid(NUC.r - 0.18, NUC.r - 0.18, NUC.r - 0.18), vac: halfEllipsoid(VAC.r, VAC.r, VAC.r),
    outer: (() => { const l = halfLathe(capsuleProfile(MITO.len, MITO.r)); l.rotateZ(-Math.PI / 2); return l })(),
    inner: (() => { const l = halfLathe(capsuleProfile(MITO.len - 0.76, MITO.rin)); l.rotateZ(-Math.PI / 2); return l })(),
    outerRing: stadiumRing(MITO.len, MITO.r, 0.14), innerRing: stadiumRing(MITO.len - 0.76, MITO.rin, 0.14), matrix: stadium(MITO.len - 1.04, MITO.rin - 0.14),
    crista: cristaGeo(MITO.rin - 0.05),
    specks: specks(),
  }))
  const cytoMat = useRef<THREE.MeshStandardMaterial>(null), matMat = useRef<THREE.MeshStandardMaterial>(null), innMat = useRef<THREE.MeshStandardMaterial[]>([]), heat = useRef<THREE.Mesh>(null)
  const lv = useRef({ c: 0, m: 0, i: 0, h: 0 })
  useFrame((_, d) => {
    const L = lv.current, lit = state?.lit ?? null
    const k = 1 - Math.exp(-Math.min(d, 1 / 30) / 0.35), kh = 1 - Math.exp(-Math.min(d, 1 / 30) / 0.8)
    L.c += ((lit === 'cyto' ? 1 : 0) - L.c) * k; L.m += ((lit === 'matrix' ? 1 : 0) - L.m) * k; L.i += ((lit === 'inner' ? 1 : 0) - L.i) * k; L.h += ((state?.heat ?? 0) - L.h) * kh
    if (cytoMat.current) cytoMat.current.emissiveIntensity = 0.03 + L.c * 0.25
    if (matMat.current) matMat.current.emissiveIntensity = 0.05 + L.m * 0.35
    for (const m of innMat.current) if (m) m.emissiveIntensity = 0.06 + L.i * 0.45
    if (heat.current) { (heat.current.material as THREE.MeshBasicMaterial).opacity = L.h * 0.32; heat.current.scale.setScalar(1 + L.h * 0.12 + Math.sin(performance.now() / 500) * 0.02 * L.h) }
  })
  const speckMesh = useMemo(() => {
    if (!g) return null
    const geo = new THREE.SphereGeometry(0.085, 8, 6), m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: '#a8743f', roughness: 0.6 }), g.specks.length / 3), o = new THREE.Object3D()
    for (let i = 0; i < g.specks.length / 3; i++) { o.position.set(g.specks[i * 3], g.specks[i * 3 + 1], g.specks[i * 3 + 2]); o.updateMatrix(); m.setMatrixAt(i, o.matrix) }
    return m
  }, [g])
  if (!g) return null
  const side = THREE.DoubleSide
  return <group>
    {/* 细胞壁：有厚度的外壳，剖面是一圈厚环 */}
    <mesh geometry={g.wall}><meshStandardMaterial color="#c7a56c" roughness={0.75} side={side} /></mesh>
    <mesh geometry={g.wallRing} position-z={0.01}><meshStandardMaterial color="#a8854f" roughness={0.8} side={side} /></mesh>
    {/* 细胞膜贴在细胞壁里面；它的内面就是细胞质基质的“碗底” */}
    <mesh geometry={g.mem}><meshStandardMaterial ref={cytoMat} color="#efe2bd" emissive="#ffe3a0" emissiveIntensity={0.06} roughness={0.85} side={THREE.BackSide} /></mesh>
    <mesh geometry={g.memRing} position-z={0.02}><meshStandardMaterial color="#f6e9c4" roughness={0.6} side={side} /></mesh>
    {/* 小芽 */}
    <group position={[9.4, 5.2, 0]} rotation-z={-0.6}>
      <mesh geometry={g.bud}><meshStandardMaterial color="#c7a56c" roughness={0.75} side={side} /></mesh>
      <mesh geometry={g.budRing} position-z={0.01}><meshStandardMaterial color="#a8854f" roughness={0.8} side={side} /></mesh>
    </group>
    {/* 细胞核：双层膜，剖面上是核质和颜色更深的核仁 */}
    <group position={NUC.at}>
      <mesh geometry={g.nuc}><meshPhysicalMaterial color="#8e74bd" roughness={0.45} clearcoat={0.4} side={side} /></mesh>
      <mesh geometry={g.nucIn}><meshStandardMaterial color="#b7a0d8" roughness={0.7} side={THREE.BackSide} /></mesh>
      <mesh position-z={0.01}><ringGeometry args={[NUC.r - 0.2, NUC.r, 64]} /><meshStandardMaterial color="#7a5fae" side={side} /></mesh>
      <mesh position={[0.5, 0.4, 0.015]}><circleGeometry args={[0.85, 40]} /><meshStandardMaterial color="#5d4590" roughness={0.6} /></mesh>
      <mesh position-z={0.005}><circleGeometry args={[NUC.r - 0.2, 64]} /><meshStandardMaterial color="#c8b6e3" roughness={0.8} transparent opacity={0.55} depthWrite={false} /></mesh>
    </group>
    {/* 液泡 */}
    <group position={VAC.at}>
      <mesh geometry={g.vac}><meshPhysicalMaterial color="#8ec3da" roughness={0.15} transparent opacity={0.75} clearcoat={0.8} side={side} /></mesh>
      <mesh position-z={0.01}><ringGeometry args={[VAC.r - 0.1, VAC.r, 64]} /><meshStandardMaterial color="#6aa5c2" side={side} /></mesh>
    </group>
    {speckMesh && <primitive object={speckMesh} />}
    {/* 线粒体：外膜、膜间隙、内膜、嵴、基质 */}
    <group position={MITO.at}>
      <mesh geometry={g.outer}><meshPhysicalMaterial color="#df7f4a" roughness={0.45} clearcoat={0.5} side={side} /></mesh>
      <mesh geometry={g.outerRing} position-z={0.03}><meshStandardMaterial color="#e8945e" roughness={0.5} side={side} /></mesh>
      <mesh geometry={g.inner}><meshStandardMaterial ref={m => { innMat.current[0] = m! }} color="#f2a764" emissive="#ffb35c" emissiveIntensity={0.12} roughness={0.5} side={side} /></mesh>
      <mesh geometry={g.innerRing} position-z={0.04}><meshStandardMaterial ref={m => { innMat.current[1] = m! }} color="#f8b877" emissive="#ffb35c" emissiveIntensity={0.12} roughness={0.5} side={side} /></mesh>
      {CRISTAE.map((c, i) => <mesh key={i} geometry={g.crista} position-x={c.x} scale={[1, c.s, 1]}><meshStandardMaterial ref={m => { innMat.current[2 + i] = m! }} color="#f2a764" emissive="#ffb35c" emissiveIntensity={0.12} roughness={0.5} side={side} /></mesh>)}
      <mesh geometry={g.matrix} position-z={-0.05}><meshStandardMaterial ref={matMat} color="#f7dcae" emissive="#ffd890" emissiveIntensity={0.1} roughness={0.9} transparent opacity={0.35} depthWrite={false} side={side} /></mesh>
      {/* 第三阶段放出的热：一圈暖色的光晕 */}
      <mesh ref={heat}><sphereGeometry args={[1, 32, 20]} /><meshBasicMaterial color="#ff8a3c" transparent opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} side={THREE.BackSide} /></mesh>
    </group>
  </group>
}

/** 远处几个模糊的酵母细胞，给背景一点层次 */
function Far() {
  const cells = useMemo(() => [[-34, 10, -70, 9], [30, -14, -90, 12], [52, 18, -120, 10], [-60, -20, -110, 13]] as const, [])
  return <group>{cells.map(([x, y, z, s], i) => <mesh key={i} position={[x, y, z]} scale={[s * 1.45, s, s]}><sphereGeometry args={[1, 32, 20]} /><meshStandardMaterial color="#6f8f86" roughness={0.9} transparent opacity={0.35} depthWrite={false} /></mesh>)}</group>
}

function CellInner({ state }: { state?: CellState }) {
  return <group position={CELL}>
    <Organelles state={state} />
    <Far />
    <pointLight position={[-14, 20, 28]} intensity={420} distance={120} decay={1.6} color="#fff1dc" />
    <pointLight position={[18, -6, 16]} intensity={120} distance={60} decay={1.6} color="#9fd8ff" />
    <pointLight position={[0, 2, 8]} intensity={25} distance={30} decay={1.6} color="#ffe6c0" />
  </group>
}
export const CellWorld = memo(CellInner)
