// 风机：锥形钢塔筒（分段处一圈法兰）、长方形机舱（离镜头最近的一台朝南剖开：主轴承、主轴、齿轮箱、联轴器、发电机、偏航齿圈、
// 控制柜）、导流罩包着的轮毂、三片放样出来的叶片（翼型截面，根部粗、越往外越薄越扭，叶尖一段涂红），机舱顶上的风速仪和风向标。
// 风从东边来，风轮朝东。沿山脊一排风机；测风塔是钢格构塔加拉线。
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Metal, Painted, mergeParts, type Part } from '@/lab-kit'
import { NEAR_T, RIDGE_Z, TURBINES, TURBINES2, groundY } from './layout'
import { bar, box, cyl, type V3 } from './kit'
import { TURBINE } from './physics'

const HUB = TURBINE.hub, R = TURBINE.D / 2
/** 机舱：长 13 m、宽 4.2 m、高 4.4 m，风轮在 +x 一头。局部原点在塔顶中心 */
export const NAC = { L: 13, W: 4.2, H: 4.4, front: 4.4, back: -8.6 }
/** 轮毂中心（相对塔顶） */
export const HUB_AT: V3 = [NAC.front + 2.2, 2.1, 0]

/** 一片叶片：沿 +y 放样，翼型截面按弦长和厚度缩放，越往外越扭。叶尖 6 m 涂红（顶点色） */
function bladeGeo() {
  const N = 28, M = 18, pos: number[] = [], col: number[] = [], idx: number[] = []
  const white = new THREE.Color('#dcdfde'), red = new THREE.Color('#c8372d')
  for (let i = 0; i <= N; i++) {
    const s = i / N, y = 1.6 + s * (R - 1.6)
    // 弦长：根部圆柱过渡到最宽处（约 20% 处 3.9 m），再收到叶尖 0.6 m
    const chord = s < 0.06 ? 2.2 + (s / 0.06) * 0.8 : s < 0.2 ? 3.0 + ((s - 0.06) / 0.14) * 0.9 : 3.9 - (s - 0.2) / 0.8 * 3.3
    const thick = s < 0.08 ? 1 : Math.max(0.12, 0.42 - s * 0.32)
    const twist = (1 - s) * 0.32
    const c = y > R - 6 ? red : white
    for (let j = 0; j < M; j++) {
      const a = j / M * Math.PI * 2
      // 简化的翼型：前缘圆、后缘尖
      let u = Math.cos(a), v = Math.sin(a) * thick * 0.5 * (1 - 0.6 * Math.max(0, -u))
      if (s < 0.08) { u = Math.cos(a) * 0.5; v = Math.sin(a) * 0.5 }
      const px = u * chord * 0.5 - chord * 0.12, pz = v * chord
      pos.push(pz * Math.cos(twist) + px * Math.sin(twist), y, px * Math.cos(twist) - pz * Math.sin(twist))
      col.push(c.r, c.g, c.b)
    }
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * M + j, b = i * M + (j + 1) % M, c = a + M, d = b + M; idx.push(a, b, c, b, d, c) }
  // 叶尖封口
  const tip = pos.length / 3; pos.push(0, R + 0.1, 0); col.push(red.r, red.g, red.b)
  for (let j = 0; j < M; j++) idx.push(N * M + j, N * M + (j + 1) % M, tip)
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals()
  return g
}
let BLADE: THREE.BufferGeometry | null = null
const blade = () => (BLADE ??= bladeGeo())

/** 塔筒：四段锥筒，分段处一圈法兰 */
let TOWER: THREE.BufferGeometry | null = null
function towerGeo() {
  if (TOWER) return TOWER
  const pts: THREE.Vector2[] = [], r0 = 2.3, r1 = 1.45
  const rAt = (y: number) => r0 + (r1 - r0) * y / HUB
  pts.push(new THREE.Vector2(0, 0), new THREE.Vector2(r0 + 0.25, 0), new THREE.Vector2(r0 + 0.25, 0.5), new THREE.Vector2(r0, 0.5))
  for (const y of [22, 46, 68]) pts.push(new THREE.Vector2(rAt(y - 0.15), y - 0.15), new THREE.Vector2(rAt(y) + 0.09, y - 0.15), new THREE.Vector2(rAt(y) + 0.09, y + 0.15), new THREE.Vector2(rAt(y + 0.15), y + 0.15))
  pts.push(new THREE.Vector2(r1, HUB - 2.4), new THREE.Vector2(0, HUB - 2.4))
  TOWER = new THREE.LatheGeometry(pts, 40)
  return TOWER
}

/** 机舱外壳：没剖开时是整只白壳；剖开时去掉朝南（+z）的那面墙和半边顶，露出里面 */
function nacelleShell(cut: boolean) {
  const P: Part[] = [], { L, W, H, back } = NAC, t = 0.08, cx = back + L / 2
  P.push(box(cx, 0, 0, L, t, W, '#e9ebea'))                                     // 底板
  P.push(box(cx, 0, -W / 2 + t / 2, L, H, t, '#dcdfde'))                       // 北墙
  P.push(box(back + t / 2, 0, 0, t, H, W, '#dcdfde'))                          // 尾部
  P.push(box(NAC.front - t / 2, 0, 0, t, H, W, '#dcdfde'))                     // 前端（主轴从这里穿出去）
  if (cut) P.push(box(cx, H - t, -W / 4, L, t, W / 2, '#dcdfde'))              // 只留北半边的顶
  else P.push(box(cx, H - t, 0, L, t, W, '#dcdfde'), box(cx, 0, W / 2 - t / 2, L, H, t, '#dcdfde'))
  // 顶上的冷却器和风速仪、风向标的支架
  P.push(box(back + 1.6, H, -W / 4, 2.2, 0.9, 1.6, '#d7dadb'), box(back + 1.2, H, 0.9, 0.08, 1.6, 0.08, '#c9ccce'))
  return mergeParts(P)
}
/** 机舱里的传动链：主轴承座、主轴、齿轮箱、联轴器、发电机、控制柜、偏航齿圈 */
function drivetrain() {
  const P: Part[] = [], y = 2.1
  P.push(box(-2.0, 0.08, 0, 11.5, 0.55, 2.6, '#5b6166'))                       // 机座
  P.push(box(3.2, 0.6, 0, 1.6, 1.1, 1.9, '#4c5257'))                          // 主轴承座
  P.push(box(-0.6, 0.6, 0, 1.0, 0.8, 2.4, '#4c5257'))                         // 齿轮箱的支座
  P.push(box(-6.8, 0.6, 0, 2.4, 0.4, 1.8, '#4c5257'))                         // 发电机的底座
  P.push(box(-7.6, 0.08, -1.4, 1.2, 2.0, 0.7, '#cfd3d6'), box(-6.2, 0.08, -1.45, 1.2, 2.0, 0.6, '#cfd3d6'))   // 控制柜
  P.push({ p: [0, 0.05, 0], s: [1.6, 0.18, 1.6], c: '#3e4347', cyl: true })    // 偏航齿圈
  P.push({ p: [-4.6, y, 0], s: [0.22, 1.3, 0.22], c: '#7b8186', cyl: true, r: [0, 0, Math.PI / 2] })   // 高速轴
  return { still: mergeParts(P), y }
}

/** 一台风机。spin 是风轮的角速度（rad/s），pitch 是叶片变桨的角度，cut 剖开机舱，glow 让传动链依次亮起（0–3） */
export function Turbine({ x, z, spin = 0.8, pitch = 0, cut = false, glow = 0, phase = 0 }: { x: number; z: number; spin?: number; pitch?: number; cut?: boolean; glow?: number; phase?: number }) {
  const y0 = groundY(x, z)
  const shell = useMemo(() => nacelleShell(cut), [cut])
  const dt = useMemo(() => drivetrain(), [])
  const rotor = useRef<THREE.Group>(null), gen = useRef<THREE.Mesh>(null), gear = useRef<THREE.Group>(null)
  const ang = useRef(phase)
  useFrame((_, d) => {
    ang.current += Math.min(d, 0.05) * spin
    if (rotor.current) rotor.current.rotation.x = ang.current
    if (gear.current) gear.current.rotation.x = ang.current * 3
    if (gen.current) gen.current.rotation.x = ang.current * 12
  })
  const lit = (k: number) => glow >= k ? 0.55 : 0
  return <group position={[x, y0, z]}>
    {/* 基础和塔筒 */}
    <mesh position-y={-0.4} receiveShadow><cylinderGeometry args={[4.2, 4.6, 1.2, 32]} /><meshStandardMaterial color="#a7a49b" roughness={0.9} /></mesh>
    <mesh geometry={towerGeo()} castShadow receiveShadow><meshStandardMaterial color="#d8dbd9" roughness={0.5} metalness={0.05} /></mesh>
    {/* 塔筒底部的门 */}
    <mesh position={[0, 1.6, 2.32]}><boxGeometry args={[1.0, 2.2, 0.08]} /><meshStandardMaterial color="#c6cacc" roughness={0.4} /></mesh>
    <group position-y={HUB - 2.4}>
      <mesh geometry={shell} castShadow receiveShadow><Painted rough={0.4} metal={0.05} /></mesh>
      {cut && <>
        <mesh geometry={dt.still} castShadow receiveShadow><Painted rough={0.45} metal={0.55} /></mesh>
        {/* 主轴：从轮毂伸进来，穿过主轴承 */}
        <mesh position={[2.0, dt.y, 0]} rotation-z={Math.PI / 2} castShadow><cylinderGeometry args={[0.45, 0.55, 4.6, 32]} /><meshStandardMaterial color="#9aa0a5" metalness={0.9} roughness={0.32} emissive="#3fd0e0" emissiveIntensity={lit(1)} /></mesh>
        {/* 齿轮箱：一只粗筒加两圈加强筋，外面是铸件 */}
        <group ref={gear} position={[-1.3, dt.y, 0]}>
          <mesh rotation-z={Math.PI / 2} castShadow><cylinderGeometry args={[1.25, 1.25, 2.6, 36]} /><meshStandardMaterial color="#6f777d" metalness={0.75} roughness={0.5} emissive="#3fd0e0" emissiveIntensity={lit(2)} /></mesh>
          {[-0.9, 0.9].map(k => <mesh key={k} position-x={k} rotation-z={Math.PI / 2}><cylinderGeometry args={[1.38, 1.38, 0.18, 36]} /><Metal kind="iron" grain="cast" /></mesh>)}
          {[0, 1, 2, 3].map(i => <mesh key={i} position={[1.32, Math.cos(i * Math.PI / 2) * 0.8, Math.sin(i * Math.PI / 2) * 0.8]}><boxGeometry args={[0.06, 0.3, 0.3]} /><meshStandardMaterial color="#d9a51c" /></mesh>)}
        </group>
        {/* 联轴器和发电机 */}
        <mesh position={[-4.6, dt.y, 0]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.35, 0.35, 0.4, 24]} /><meshStandardMaterial color="#c8372d" roughness={0.5} /></mesh>
        <mesh ref={gen} position={[-6.6, dt.y, 0]} rotation-z={Math.PI / 2} castShadow><cylinderGeometry args={[0.95, 0.95, 2.8, 36]} /><meshStandardMaterial color="#3f6f9a" metalness={0.5} roughness={0.45} emissive="#3fd0e0" emissiveIntensity={lit(3)} /></mesh>
        {[-5.3, -7.9].map(k => <mesh key={k} position={[k, dt.y, 0]} rotation-z={Math.PI / 2}><cylinderGeometry args={[1.02, 1.02, 0.16, 36]} /><Metal kind="steel" grain="cast" /></mesh>)}
      </>}
      {/* 风速仪、风向标 */}
      <mesh position={[NAC.back + 1.2, NAC.H + 1.7, 0.9]}><cylinderGeometry args={[0.05, 0.05, 0.25, 12]} /><meshStandardMaterial color="#333" /></mesh>
      {/* 轮毂和叶片 */}
      <group position={HUB_AT}>
        <group ref={rotor}>
          <mesh rotation-z={-Math.PI / 2} castShadow><cylinderGeometry args={[1.0, 1.8, 3.4, 32]} /><meshStandardMaterial color="#dcdfde" roughness={0.45} /></mesh>
          <mesh position-x={1.7} rotation-z={-Math.PI / 2}><sphereGeometry args={[1.0, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#dcdfde" roughness={0.45} /></mesh>
          {[0, 1, 2].map(i => (
            <group key={i} rotation-x={i * Math.PI * 2 / 3}>
              <group position-x={0.2} rotation-y={pitch}>
                <mesh geometry={blade()} castShadow><meshStandardMaterial vertexColors roughness={0.42} metalness={0.02} /></mesh>
              </group>
            </group>
          ))}
        </group>
      </group>
    </group>
  </group>
}

/** 测风塔：钢格构塔，三面拉线，几个高度各伸出一支风杯 */
export function MetMast({ x, z, h = 80 }: { x: number; z: number; h?: number }) {
  const y0 = groundY(x, z)
  const geo = useMemo(() => {
    const P: Part[] = [], s = 0.6, c = '#b9bfc2'
    const corner = (i: number): [number, number] => [Math.cos(i * 2.094) * s, Math.sin(i * 2.094) * s]
    for (let i = 0; i < 3; i++) { const [a, b] = corner(i); P.push(bar([a, 0, b], [a, h, b], 0.06, c)) }
    for (let y = 0; y < h; y += 2) for (let i = 0; i < 3; i++) { const [a, b] = corner(i), [c2, d] = corner(i + 1); P.push(bar([a, y, b], [c2, y + 2, d], 0.03, c)) }
    for (const y of [30, 55, h - 1]) P.push(bar([0, y, 0], [2.4, y, 0], 0.05, c), cyl(2.4, y, 0, 0.03, 0.5, '#333'))
    for (let i = 0; i < 3; i++) for (const y of [h * 0.4, h * 0.85]) { const a = i * 2.094 + 0.5; P.push(bar([0, y, 0], [Math.cos(a) * y * 0.6, 0, Math.sin(a) * y * 0.6], 0.025, '#8a9094')) }
    return mergeParts(P)
  }, [h])
  return <mesh geometry={geo} position={[x, y0, z]} castShadow><Painted rough={0.5} metal={0.6} /></mesh>
}

/** 山脊上的风电场。farm 是转速（每秒几圈）；hideNear 时最近的那一台由这一课自己画 */
export function WindFarm({ farm = 0.18, hideNear = false }: { farm?: number; hideNear?: boolean }) {
  return <group>
    {TURBINES.map((x, i) => (hideNear && x === NEAR_T) ? null : <Turbine key={x} x={x} z={RIDGE_Z} spin={farm * Math.PI * 2} phase={i * 1.3} />)}
    {TURBINES2.map(([x, z], i) => <Turbine key={'b' + i} x={x} z={z} spin={farm * Math.PI * 2} phase={i * 0.7 + 0.4} />)}
    <MetMast x={155} z={-800} h={80} />
  </group>
}
