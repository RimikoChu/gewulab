// 海岸：岸边的抛石护坡、一道防波堤、伸进海里的栈桥，栈桥头的海水监测浮标（水上太阳能板、天线、警示灯，水下挂着传感器，锚链到海底），
// 海底的牡蛎、贻贝礁。海水在 z = SEA.cutZ 朝镜头剖开，浮标和贝类礁就在剖面后面一点。
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Metal, Painted, mergeParts, type Part } from '@/lab-kit'
import { SEA, seabedY } from './layout'
import { box, rng, type V3 } from './kit'
import { pvTex, slabTex, rep } from './mats'

/** 浮标的位置（水面中心） */
export const BUOY: V3 = [272, SEA.y, SEA.cutZ - 1.4]
/** 贝类礁：x 范围、离剖面多远 */
export const REEF = { x0: 258, x1: 292, z: SEA.cutZ - 0.3 }
/** 栈桥：沿 z = PIER.z 从岸边伸到 PIER.x1 */
export const PIER = { z: SEA.cutZ - 9, x1: 268, y: 1.6, w: 5 }

/** 一块块石头：一个确定的随机多面体，实例化摆很多份 */
function Rocks({ spots, color = '#8f8b80' }: { spots: { p: V3; s: number; r: number }[]; color?: string }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const geo = useMemo(() => { const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position, r = rng(4); for (let i = 0; i < p.count; i++) { const k = 0.75 + r() * 0.45; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.75, p.getZ(i) * k) } g.computeVertexNormals(); return g }, [])
  useEffect(() => {
    const m = ref.current; if (!m) return
    const o = new THREE.Object3D(), c = new THREE.Color(), r = rng(9)
    spots.forEach((s, i) => { o.position.set(...s.p); o.rotation.set(r() * 3, s.r, r() * 3); o.scale.setScalar(s.s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); c.set(color).offsetHSL(0, 0, (r() - 0.5) * 0.12); m.setColorAt(i, c) })
    m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; m.computeBoundingSphere()
  }, [spots, color])
  return <instancedMesh ref={ref} args={[geo, undefined, spots.length]} castShadow receiveShadow><meshStandardMaterial roughness={0.95} /></instancedMesh>
}

/** 海水监测浮标 */
function Buoy() {
  const g = useMemo(() => {
    const hull = new THREE.LatheGeometry([[0, -0.5], [1.4, -0.45], [1.6, -0.1], [1.6, 0.35], [1.45, 0.5], [0, 0.5]].map(([x, y]) => new THREE.Vector2(x, y)), 48)
    const P: Part[] = []
    // 塔架：四根立柱，上面一圈太阳能板支架
    for (let k = 0; k < 4; k++) { const a = k / 4 * Math.PI * 2 + Math.PI / 4; P.push({ p: [Math.cos(a) * 0.5, 1.6, Math.sin(a) * 0.5], s: [0.05, 2.2, 0.05], c: '#e8c51a', cyl: true, r: [Math.sin(a) * 0.12, 0, -Math.cos(a) * 0.12] }) }
    P.push({ p: [0, 2.75, 0], s: [0.45, 0.12, 0.45], c: '#e8c51a', cyl: true }, { p: [0, 3.5, 0], s: [0.03, 1.4, 0.03], c: '#cfd3d6', cyl: true }, box(0.4, 2.8, 0, 0.04, 1.0, 0.04, '#cfd3d6'))
    P.push(box(0, 0.5, 0, 0.6, 0.5, 0.6, '#d9d6cc'))   // 仪器舱
    // 水下：一根挂传感器的杆，两只 pH、温度传感器
    P.push({ p: [0, -2.2, 0], s: [0.06, 3.4, 0.06], c: '#c9ccce', cyl: true })
    for (const y of [-1.6, -3.2]) P.push({ p: [0.18, y, 0], s: [0.1, 0.55, 0.1], c: '#2b3036', cyl: true }, { p: [0.18, y - 0.33, 0], s: [0.06, 0.12, 0.06], c: '#c9ccce', cyl: true })
    return { hull, parts: mergeParts(P) }
  }, [])
  const chain = useMemo(() => {
    const pts: THREE.Vector3[] = [], y0 = BUOY[1] - 0.4, y1 = seabedY(BUOY[0] + 4)
    for (let i = 0; i <= 30; i++) { const t = i / 30; pts.push(new THREE.Vector3(BUOY[0] + t * 4, y0 + (y1 - y0) * t - Math.sin(t * Math.PI) * 1.5 * -1, BUOY[2])) }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.05, 6, false)
  }, [])
  const pv = useMemo(() => pvTex(), [])
  const grp = useRef<THREE.Group>(null), lamp = useRef<THREE.MeshBasicMaterial>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (grp.current) { grp.current.position.y = BUOY[1] + Math.sin(t * 1.1) * 0.08; grp.current.rotation.z = Math.sin(t * 0.8) * 0.03 }
    if (lamp.current) lamp.current.color.setScalar(Math.sin(t * 3) > 0.6 ? 1 : 0.25)
  })
  return <>
    <group ref={grp} position={BUOY}>
      <mesh geometry={g.hull} castShadow receiveShadow><meshPhysicalMaterial color="#f2c81c" roughness={0.45} clearcoat={0.4} /></mesh>
      <mesh geometry={g.parts} castShadow renderOrder={3}><meshStandardMaterial vertexColors roughness={0.45} metalness={0.3} transparent opacity={1} /></mesh>
      {[0, 1, 2].map(k => <mesh key={k} position={[Math.cos(k / 3 * Math.PI * 2) * 0.42, 2.95, Math.sin(k / 3 * Math.PI * 2) * 0.42]} rotation={[0, -k / 3 * Math.PI * 2, 0]} castShadow><boxGeometry args={[0.04, 0.6, 0.5]} /><meshStandardMaterial map={pv} roughness={0.25} /></mesh>)}
      <mesh position={[0, 4.25, 0]}><sphereGeometry args={[0.1, 16, 12]} /><meshBasicMaterial ref={lamp} color="#ffd24a" toneMapped={false} /></mesh>
    </group>
    <mesh geometry={chain} renderOrder={3}><meshStandardMaterial color="#4a4a48" metalness={0.8} roughness={0.5} transparent opacity={1} /></mesh>
  </>
}

/** 栈桥：桥面、栏杆、一排排桩 */
function Pier() {
  const g = useMemo(() => {
    const P: Part[] = [], x0 = SEA.shore - 2
    P.push(box((x0 + PIER.x1) / 2, PIER.y - 0.5, PIER.z, PIER.x1 - x0, 0.5, PIER.w, '#bdb9ae'))
    for (let x = x0 + 3; x <= PIER.x1; x += 6) for (const s of [-1, 1]) { const yb = seabedY(x); P.push({ p: [x, (PIER.y - 0.5 + yb) / 2, PIER.z + s * (PIER.w / 2 - 0.5)], s: [0.32, PIER.y - 0.5 - yb, 0.32], c: '#a7a399', cyl: true }) }
    for (let x = x0; x <= PIER.x1; x += 2) for (const s of [-1, 1]) P.push(box(x, PIER.y, PIER.z + s * PIER.w / 2, 0.08, 1.05, 0.08, '#d8d8d2'))
    for (const s of [-1, 1]) for (const y of [0.5, 1.0]) P.push(box((x0 + PIER.x1) / 2, PIER.y + y, PIER.z + s * PIER.w / 2, PIER.x1 - x0, 0.06, 0.06, '#d8d8d2'))
    P.push(box(PIER.x1 - 3, PIER.y, PIER.z - 1.2, 1.2, 1.0, 0.8, '#e6e4dd'))   // 栈桥头的小仪器箱
    return mergeParts(P)
  }, [])
  return <mesh geometry={g} castShadow receiveShadow><Painted rough={0.8} metal={0.05} /></mesh>
}
/** 岸边的抛石护坡和一道防波堤 */
function Shore() {
  const spots = useMemo(() => {
    const r = rng(12), out: { p: V3; s: number; r: number }[] = []
    for (let z = -380; z < SEA.cutZ - 1; z += 1.6) for (let k = 0; k < 3; k++) { const x = SEA.shore - 1 + k * 1.6 + r() * 0.8; out.push({ p: [x, 0.2 - k * 1.1 - r() * 0.3, z + r()], s: 0.8 + r() * 0.6, r: r() * 6 }) }
    // 防波堤：从岸边斜着伸向东北
    for (let t = 0; t < 1; t += 0.006) { const x = SEA.shore + 10 + t * 150, z = -70 - t * 60 + Math.sin(t * 3) * 10; for (let k = -2; k <= 2; k++) out.push({ p: [x + r(), 0.6 - Math.abs(k) * 0.9 + r() * 0.4, z + k * 1.8 + r()], s: 1.2 + r() * 0.8, r: r() * 6 }) }
    return out
  }, [])
  const top = useMemo(() => rep(slabTex(), 2, 30), [])
  return <group>
    <Rocks spots={spots} />
    {/* 防波堤顶上的混凝土路面 */}
    <mesh position={[SEA.shore + 85, 1.5, -105]} rotation-y={Math.atan2(60, 150)} receiveShadow castShadow><boxGeometry args={[160, 0.6, 3.6]} /><meshStandardMaterial map={top} color="#c2bfb6" roughness={0.9} /></mesh>
  </group>
}
/** 牡蛎和贻贝：一簇簇扁圆的壳，壳上有藤壶。cold 冷水时略暗 */
function Reef() {
  const ref = useRef<THREE.InstancedMesh>(null)
  const geo = useMemo(() => { const g = new THREE.SphereGeometry(1, 14, 8), p = g.attributes.position, r = rng(31); for (let i = 0; i < p.count; i++) { const k = 0.9 + r() * 0.2; p.setXYZ(i, p.getX(i) * 1.5 * k, p.getY(i) * 0.38, p.getZ(i) * k) } g.computeVertexNormals(); return g }, [])
  const n = 520
  useEffect(() => {
    const m = ref.current; if (!m) return
    const o = new THREE.Object3D(), c = new THREE.Color(), r = rng(17)
    for (let i = 0; i < n; i++) {
      const x = REEF.x0 + r() * (REEF.x1 - REEF.x0), z = REEF.z - r() * 3, y = seabedY(x) + 0.08 + r() * 0.5 * Math.exp(-(((x - (REEF.x0 + REEF.x1) / 2) / 10) ** 2))
      o.position.set(x, y, z); o.rotation.set((r() - 0.5) * 1.6, r() * 6.28, (r() - 0.5) * 1.6); o.scale.setScalar(0.12 + r() * 0.12); o.updateMatrix(); m.setMatrixAt(i, o.matrix)
      c.set(r() < 0.5 ? '#2b3138' : r() < 0.6 ? '#9c9078' : '#6f675a').offsetHSL(0, 0, (r() - 0.5) * 0.1); m.setColorAt(i, c)
    }
    m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; m.computeBoundingSphere()
  }, [])
  return <instancedMesh ref={ref} args={[geo, undefined, n]} castShadow receiveShadow renderOrder={3}><meshStandardMaterial roughness={0.7} metalness={0.05} transparent opacity={1} /></instancedMesh>
}

export function Coast() {
  return <group>
    <Shore />
    <Pier />
    <Buoy />
    <Reef />
  </group>
}
