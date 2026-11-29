// 园区里的楼和塔：展示厅（第 1 课的演示台在它门前）、碳监测塔和分析小屋、调度中心（屋顶和车棚上的光伏板、楼前的碳账本大屏）、
// 山脊上的风机、门口的充电站和两辆车、道路边的行道树。单位 m。
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Metal, Painted, mergeParts, type Part } from '@/lab-kit'
import { CHARGE, CTRL, DEMO, MON, TURBINES, hill } from './layout'
import { box, cyl, rng, type V3 } from './kit'
import { cladTex, makeSign, pvTex, rep, slabTex } from './mats'
import { Grove, leafyTree, type Spot } from './trees'
import { Sedan } from './car'

// ---------- 格构塔 ----------
/** 三角形截面的格构塔：三根立柱、每隔 step 一圈横杆和斜杆。side 是边长 */
export function latticeParts(x: number, z: number, h: number, side: number, step: number, c = '#b9bfc2'): Part[] {
  const P: Part[] = [], R = side / Math.sqrt(3), legs: [number, number][] = [0, 1, 2].map(i => { const a = i / 3 * Math.PI * 2 + Math.PI / 2; return [x + Math.cos(a) * R, z - Math.sin(a) * R] })
  const rod = (a: V3, b: V3, r: number) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx, dy, dz).normalize()), e = new THREE.Euler().setFromQuaternion(q); P.push({ p: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], s: [r, L, r], c, cyl: true, r: [e.x, e.y, e.z] }) }
  for (const [lx, lz] of legs) P.push({ p: [lx, h / 2, lz], s: [side * 0.035, h, side * 0.035], c, cyl: true })
  for (let y = step; y < h; y += step) for (let i = 0; i < 3; i++) {
    const a = legs[i], b = legs[(i + 1) % 3]
    rod([a[0], y, a[1]], [b[0], y, b[1]], side * 0.015); rod([a[0], y - step, a[1]], [b[0], y, b[1]], side * 0.012)
  }
  return P
}
/** 拉线：从塔身 y 高处到地面锚点，三个方向 */
function guyParts(x: number, z: number, ys: number[], R: number, c = '#8a9094'): Part[] {
  const P: Part[] = []
  for (const y of ys) for (let i = 0; i < 3; i++) {
    const a = i / 3 * Math.PI * 2 + 0.4, ax = x + Math.cos(a) * R, az = z - Math.sin(a) * R, dx = ax - x, dz = az - z, L = Math.hypot(dx, y, dz)
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx, -y, dz).normalize()), e = new THREE.Euler().setFromQuaternion(q)
    P.push({ p: [(x + ax) / 2, y / 2, (z + az) / 2], s: [0.025, L, 0.025], c, cyl: true, r: [e.x, e.y, e.z] })
    P.push(box(ax, 0, az, 1.2, 0.5, 1.2, '#a8a59d'))
  }
  return P
}

// ---------- 展示厅 ----------
/** 展示厅：一栋带玻璃幕墙的矮楼，门前铺一片广场；第 1 课的演示台在广场上 */
function Hall() {
  const x0 = DEMO.x - 28, x1 = DEMO.x + 26, z0 = DEMO.z - 40, z1 = DEMO.z - 18, h = 11
  const g = useMemo(() => {
    const P: Part[] = []
    for (let x = x0; x <= x1; x += 2.25) P.push(box(x, 0, z1 + 0.15, 0.12, h, 0.25, '#4b5258'))      // 幕墙竖梃
    for (const y of [3.6, 7.2]) P.push(box((x0 + x1) / 2, y, z1 + 0.15, x1 - x0, 0.14, 0.26, '#4b5258'))
    P.push(box((x0 + x1) / 2, h, (z0 + z1) / 2 + 1, x1 - x0 + 3, 0.7, z1 - z0 + 5, '#e4e2dc'))              // 挑出的屋檐
    for (const x of [x0 + 2, x1 - 2]) P.push(box(x, 0, z1 + 3.2, 0.5, h, 0.5, '#d7d5ce'))
    return mergeParts(P)
  }, [x0, x1, z0, z1])
  const sign = useMemo(() => makeSign(['零碳产业园展示厅'], '#e4e2dc', '#2b5f86', 1024, 128), [])
  const plaza = useMemo(() => rep(slabTex(), 52 / 3, 30 / 3), [])
  return <group>
    <mesh position={[(x0 + x1) / 2, h / 2, (z0 + z1) / 2]} castShadow receiveShadow><boxGeometry args={[x1 - x0, h, z1 - z0]} /><meshStandardMaterial color="#d9d6cf" roughness={0.85} /></mesh>
    <mesh position={[(x0 + x1) / 2, h / 2, z1 + 0.06]}><planeGeometry args={[x1 - x0, h]} /><meshPhysicalMaterial color="#2c3e48" roughness={0.06} metalness={0.4} envMapIntensity={1.4} /></mesh>
    <mesh geometry={g} castShadow receiveShadow><Painted rough={0.45} metal={0.3} /></mesh>
    <mesh position={[(x0 + x1) / 2, h + 0.36, z1 + 2.55]}><planeGeometry args={[18, 2.2]} /><meshStandardMaterial map={sign} roughness={0.6} /></mesh>
    <mesh rotation-x={-Math.PI / 2} position={[DEMO.x, 0.035, DEMO.z - 4]} receiveShadow><planeGeometry args={[52, 30]} /><meshStandardMaterial map={plaza} color="#c9c4b8" roughness={0.8} polygonOffset polygonOffsetFactor={-1} /></mesh>
  </group>
}

// ---------- 碳监测塔 ----------
/** 碳监测塔：80 m 的拉线格构塔，三个高度各一根带进气口的横臂；塔下一间白色的集装箱小屋和一块显示屏的立柱 */
function MonitorTower() {
  const g = useMemo(() => {
    const P = [...latticeParts(MON.x, MON.z, MON.h, 1.5, 1.8), ...guyParts(MON.x, MON.z, [26, 52, 78], 46)]
    for (const y of [10, 40, 78]) { P.push(box(MON.x + 2.2, y, MON.z, 3.6, 0.12, 0.12, '#d4d7d8'), cyl(MON.x + 4, y - 0.3, MON.z, 0.12, 0.3, '#e0e0da')) }
    // 小屋
    P.push(box(MON.x + 6, 0, MON.z + 4, 6, 2.6, 2.4, '#eeeeea'), box(MON.x + 6, 2.6, MON.z + 4, 6.2, 0.12, 2.6, '#cfd1cf'), box(MON.x + 4.2, 0.1, MON.z + 5.22, 0.9, 2.1, 0.05, '#9aa2a8'), box(MON.x + 7.8, 1.2, MON.z + 5.25, 0.9, 0.6, 0.35, '#d9dcdc'))
    // 采样管沿塔身下来进小屋
    P.push({ p: [MON.x + 0.5, 39.5, MON.z + 0.4], s: [0.04, 79, 0.04], c: '#2f2f2f', cyl: true })
    P.push(box(MON.x, 0, MON.z, 3, 0.4, 3, '#a8a59d'))
    return mergeParts(P)
  }, [])
  return <mesh geometry={g} castShadow receiveShadow><Painted rough={0.45} metal={0.45} /></mesh>
}

// ---------- 调度中心 ----------
/** 光伏板一排：n 块，每块 1.1 × 2.2 m，朝南倾斜 tilt。on 为 1 时板面微微泛蓝光 */
function pvRow(x0: number, z: number, y: number, n: number, tilt = 0.32) {
  const out: { p: V3; r: number }[] = []
  for (let i = 0; i < n; i++) out.push({ p: [x0 + i * 1.15, y, z], r: tilt })
  return out
}
export function PvPanels({ rows, on = 0 }: { rows: { p: V3; r: number }[]; on?: number }) {
  const mesh = useRef<THREE.InstancedMesh>(null)
  const tex = useMemo(() => pvTex(), [])
  useEffect(() => {
    const m = mesh.current; if (!m) return
    const o = new THREE.Object3D()
    rows.forEach((r, i) => { o.position.set(...r.p); o.rotation.set(-Math.PI / 2 + r.r, 0, 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix) })
    m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere()
  }, [rows])
  return <instancedMesh ref={mesh} args={[undefined, undefined, rows.length]} castShadow receiveShadow>
    <boxGeometry args={[1.1, 2.2, 0.04]} />
    <meshPhysicalMaterial map={tex} roughness={0.18} metalness={0.3} clearcoat={0.8} clearcoatRoughness={0.1} emissive="#2a5cff" emissiveIntensity={on * 0.25} envMapIntensity={1.2} />
  </instancedMesh>
}
/** 调度中心：两层的小楼，南面玻璃幕墙；屋顶一排排光伏板；楼前的车棚顶上也是光伏板 */
function ControlCenter({ share }: { share: number }) {
  const x0 = CTRL.x - 24, x1 = CTRL.x + 22, z0 = CTRL.z - 10, z1 = CTRL.z + 8, h = 9
  const g = useMemo(() => {
    const P: Part[] = []
    for (let x = x0; x <= x1; x += 1.8) P.push(box(x, 0.4, z1 + 0.12, 0.1, h - 0.8, 0.2, '#3e464c'))
    P.push(box((x0 + x1) / 2, 4.3, z1 + 0.2, x1 - x0 + 0.4, 0.5, 0.4, '#e9e7e1'), box((x0 + x1) / 2, h - 0.3, (z0 + z1) / 2, x1 - x0 + 0.8, 0.8, z1 - z0 + 0.8, '#e9e7e1'))
    P.push(box((x0 + x1) / 2, 0, z1 + 2, 8, 0.25, 4, '#bcb8ae'), box((x0 + x1) / 2, 3.2, z1 + 2.3, 8.4, 0.3, 4.6, '#e9e7e1'))   // 门廊
    // 屋顶光伏的支架
    for (let z = z0 + 2; z < z1 - 1; z += 3.2) P.push(box((x0 + x1) / 2, h + 0.5, z, x1 - x0 - 3, 0.08, 0.08, '#8d9497'))
    // 车棚：钢柱和横梁
    for (let x = x0 + 2; x <= x1 - 2; x += 7) { P.push(box(x, 0, z1 + 12, 0.25, 3.4, 0.25, '#7b8388'), box(x, 3.4, z1 + 12, 0.25, 0.3, 6, '#7b8388')) }
    return mergeParts(P)
  }, [x0, x1, z0, z1])
  const panels = useMemo(() => {
    const rows: { p: V3; r: number }[] = []
    for (let z = z0 + 2; z < z1 - 1; z += 3.2) rows.push(...pvRow(x0 + 2.2, z, h + 0.9, Math.floor((x1 - x0 - 4) / 1.15)))
    for (const zz of [z1 + 10.6, z1 + 13.4]) rows.push(...pvRow(x0 + 1.4, zz, 3.9, Math.floor((x1 - x0 - 3) / 1.15), 0.12))
    return rows
  }, [x0, x1, z0, z1])
  const sign = useMemo(() => makeSign(['园区调度中心'], '#2b5f86', '#ffffff', 768, 128), [])
  const wallMap = useMemo(() => rep(cladTex(), 6, 1.5), [])
  return <group>
    <mesh position={[(x0 + x1) / 2, h / 2, (z0 + z1) / 2]} castShadow receiveShadow><boxGeometry args={[x1 - x0, h, z1 - z0]} /><meshStandardMaterial map={wallMap} color="#ecebe6" roughness={0.8} /></mesh>
    <mesh position={[(x0 + x1) / 2, h / 2, z1 + 0.03]}><planeGeometry args={[x1 - x0 - 0.4, h - 1]} /><meshPhysicalMaterial color="#26353e" roughness={0.05} metalness={0.5} envMapIntensity={1.5} /></mesh>
    <mesh geometry={g} castShadow receiveShadow><Painted rough={0.5} metal={0.25} /></mesh>
    <mesh position={[(x0 + x1) / 2, h + 0.1, z1 + 0.45]}><planeGeometry args={[12, 2]} /><meshStandardMaterial map={sign} roughness={0.6} /></mesh>
    <PvPanels rows={panels} on={share} />
  </group>
}
/** 楼前的碳账本大屏：钢桁架立起一块户外屏。屏上的内容是一张画布贴图，由第 7 课画 */
export function BigScreen({ map }: { map?: THREE.Texture | null }) {
  const S = CTRL.screen
  const g = useMemo(() => {
    const P: Part[] = []
    for (const s of [-1, 1]) { P.push(box(S.x + s * (S.w / 2 - 1.5), 0, S.z - 0.6, 0.5, S.y0 + S.h, 0.5, '#4a5157'), box(S.x + s * (S.w / 2 - 1.5), 0, S.z - 0.6, 1.4, 0.5, 1.6, '#a8a59d')) }
    P.push(box(S.x, S.y0 - 0.3, S.z - 0.25, S.w + 0.6, S.h + 0.6, 0.45, '#22272b'))
    for (let y = S.y0; y < S.y0 + S.h; y += 1.5) P.push(box(S.x, y, S.z - 0.7, S.w - 1, 0.12, 0.12, '#4a5157'))
    return mergeParts(P)
  }, [S])
  // 整块屏绕自己的立柱中心转 yaw，正对第 7 课的镜头
  return <group position={[S.x, 0, S.z]} rotation-y={S.yaw}><group position={[-S.x, 0, -S.z]}>
    <mesh geometry={g} castShadow receiveShadow><Painted rough={0.5} metal={0.4} /></mesh>
    <mesh position={[S.x, S.y0 + S.h / 2, S.z]}><planeGeometry args={[S.w, S.h]} />{map ? <meshBasicMaterial map={map} toneMapped={false} /> : <meshStandardMaterial color="#0d1216" roughness={0.3} />}</mesh>
  </group></group>
}

/** 监测塔下的显示屏：两根立柱撑一块屏，内容由拓展课画 */
export function MonScreen({ map }: { map?: THREE.Texture | null }) {
  const S = MON.screen, w = 6.4, h = 3.6
  const g = useMemo(() => mergeParts([box(S.x - w / 2 + 0.6, 0, S.z - 0.2, 0.18, 1.6 + h, 0.18, '#4a5157'), box(S.x + w / 2 - 0.6, 0, S.z - 0.2, 0.18, 1.6 + h, 0.18, '#4a5157'), box(S.x, 1.45, S.z - 0.12, w + 0.3, h + 0.3, 0.2, '#22272b')]), [S])
  return <group>
    <mesh geometry={g} castShadow receiveShadow><Painted rough={0.5} metal={0.4} /></mesh>
    <mesh position={[S.x, 1.6 + h / 2, S.z]}><planeGeometry args={[w, h]} />{map ? <meshBasicMaterial map={map} toneMapped={false} /> : <meshStandardMaterial color="#0d1216" roughness={0.3} />}</mesh>
  </group>
}

// ---------- 风机 ----------
/** 一台三叶片的风机：锥形的塔筒、机舱、轮毂和叶片；spin 是转速（0 不转） */
function Turbine({ x, z, spin }: { x: number; z: number; spin: number }) {
  const rotor = useRef<THREE.Group>(null), y0 = hill(x, z) - 1
  useFrame((_, d) => { if (rotor.current) rotor.current.rotation.z -= Math.min(d, 1 / 30) * spin * 1.4 })
  const g = useMemo(() => {
    const tower = new THREE.CylinderGeometry(1.4, 2.4, 90, 28); tower.translate(0, 45, 0)
    // 叶片：一条从根部圆到尖部扁的曲面，沿长度扭一点
    const s = new THREE.Shape(); s.moveTo(0, -0.6); s.bezierCurveTo(1.6, -0.9, 2.4, -0.4, 2.6, 0.2); s.lineTo(0.4, 50); s.lineTo(-0.2, 50); s.bezierCurveTo(-0.6, 20, -1.0, 4, -0.6, 0.6); s.lineTo(0, -0.6)
    const blade = new THREE.ExtrudeGeometry(s, { depth: 0.35, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.12, bevelSegments: 2, curveSegments: 10 }); blade.translate(0, 1.6, -0.2)
    return { tower, blade }
  }, [])
  return <group position={[x, y0, z]}>
    <mesh geometry={g.tower} castShadow receiveShadow><meshStandardMaterial color="#eef0ef" roughness={0.45} /></mesh>
    <mesh position={[0, 91.6, -1.5]} castShadow><boxGeometry args={[3.6, 3.6, 10]} /><meshStandardMaterial color="#eef0ef" roughness={0.4} /></mesh>
    <group ref={rotor} position={[0, 91.6, 4.2]}>
      <mesh rotation-x={Math.PI / 2} castShadow><coneGeometry args={[1.9, 3.4, 28]} /><meshStandardMaterial color="#f2f3f2" roughness={0.4} /></mesh>
      {[0, 1, 2].map(i => <mesh key={i} geometry={g.blade} rotation-z={i / 3 * Math.PI * 2} castShadow><meshStandardMaterial color="#f4f5f4" roughness={0.42} /></mesh>)}
    </group>
  </group>
}

// ---------- 充电站和车 ----------
/** 充电站：一个顶棚，两台直流充电桩，一台旧加油机 */
function ChargeStation() {
  const C = CHARGE
  const g = useMemo(() => {
    const P: Part[] = []
    P.push(box(C.x, 0, C.z, 18, 0.18, 12, '#9a9890'))
    for (const [dx, dz] of [[-6, -3], [6, -3], [-6, 3], [6, 3]]) P.push(box(C.x + dx, 0.18, C.z + dz, 0.45, 5.2, 0.45, '#e3e3df'))
    P.push(box(C.x, 5.4, C.z, 17, 0.7, 10, '#f1f1ec'), box(C.x, 5.35, C.z + 5.02, 17, 0.5, 0.05, '#35c7b3'))
    // 两台充电桩：白色柜子、黑色屏、挂枪的槽
    for (const dx of [-3.2, 0.4]) P.push(box(C.x + dx, 0.18, C.z - 0.4, 0.7, 1.9, 0.45, '#f4f4f0'), box(C.x + dx, 1.25, C.z - 0.16, 0.5, 0.4, 0.03, '#111517'), box(C.x + dx + 0.38, 0.9, C.z - 0.4, 0.08, 0.3, 0.2, '#2b3033'))
    // 旧加油机
    P.push(box(C.x + 4.8, 0.18, C.z - 0.4, 1.2, 2.1, 0.6, '#d9d6cc'), box(C.x + 4.8, 1.4, C.z - 0.09, 0.8, 0.5, 0.03, '#1b2024'), box(C.x + 4.8, 2.28, C.z - 0.4, 1.3, 0.25, 0.7, '#c0392b'))
    return mergeParts(P)
  }, [C])
  const sign = useMemo(() => makeSign(['充电站'], '#35c7b3', '#06231f', 512, 128), [])
  return <group>
    <mesh geometry={g} castShadow receiveShadow><Painted rough={0.45} metal={0.15} /></mesh>
    <mesh position={[C.x, 5.75, C.z + 5.06]}><planeGeometry args={[3.2, 0.8]} /><meshStandardMaterial map={sign} roughness={0.6} /></mesh>
    {/* 充电枪的线 */}
    {[-3.2, 0.4].map(dx => <mesh key={dx} position={[C.x + dx + 0.55, 0.7, C.z + 0.1]} rotation-x={0.3}><torusGeometry args={[0.32, 0.03, 8, 24, Math.PI * 1.4]} /><meshStandardMaterial color="#1c1f21" roughness={0.6} /></mesh>)}
  </group>
}

/** 道路两边的行道树 */
function StreetTrees() {
  const spots = useMemo<Spot[]>(() => {
    const r = rng(5), out: Spot[] = []
    for (let x = -140; x < 50; x += 11) { if (Math.abs(x + 54) < 8) continue; out.push([x + r() * 2, 48 + r(), r() * 6, 0.9 + r() * 0.3]) }
    for (let x = -96; x < 30; x += 12) out.push([x + r() * 2, 30 + r(), r() * 6, 0.9 + r() * 0.3])
    for (let z = 60; z < 130; z += 12) out.push([-84 + r(), z, r() * 6, 0.9 + r() * 0.3], [26 + r(), z, r() * 6, 0.9 + r() * 0.3])
    return out
  }, [])
  const make = useMemo(() => (k: number) => leafyTree(11 + k * 7, 8 + k * 0.8, 130), [])
  return <Grove make={make} kinds={3} spots={spots} />
}

export function Park({ share = 0 }: { share?: number }) {
  return <group>
    <Hall />
    <MonitorTower />
    <ControlCenter share={share} />
    {TURBINES.map(([x, z], i) => <Turbine key={i} x={x} z={z} spin={0.3 + share * 0.9} />)}
    <ChargeStation />
    <Sedan at={[CHARGE.x - 2.2, 0.18, CHARGE.z + 1.6]} color="#e4e7ea" ev />
    <Sedan at={[CHARGE.x + 3.0, 0.18, CHARGE.z + 1.6]} color="#5f666d" />
    <StreetTrees />
  </group>
}
