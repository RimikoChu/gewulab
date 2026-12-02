// 各课共用的器材零件：工作手套、指针式压力表、潜水气瓶、软管、玻璃和油漆材质、上升的气泡。
// 只画样子，不做计算；尺寸按米，原点写在各自的说明里。
import { useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Metal, bolts, disc, lathe, shell, type RY } from '@/lab-kit'
import { dialTex } from './mats'
import type { V3 } from './layout'

/** 只算一次的东西（几何体）：第一次用到时才生成 */
export function once<T>(make: () => T) { let v: T | undefined; return () => (v ??= make()) }

// ---------- 材质 ----------
/** 有厚度的透明玻璃或有机玻璃 */
export const glass = (opacity = 0.16, color = '#e4f1f4') => <meshPhysicalMaterial color={color} transparent opacity={opacity} roughness={0.04} metalness={0} clearcoat={1} clearcoatRoughness={0.05} envMapIntensity={1.6} depthWrite={false} side={THREE.DoubleSide} />
/** 带清漆的油漆面 */
export const paint = (color: string, rough = 0.38) => <meshPhysicalMaterial color={color} roughness={rough} clearcoat={0.5} clearcoatRoughness={0.3} />
export const rubber = (color = '#17191b') => <meshStandardMaterial color={color} roughness={0.88} />
export const plastic = (color: string, rough = 0.5) => <meshStandardMaterial color={color} roughness={rough} />

// ---------- 工作手套 ----------
const FINGER = once(() => { const g = new THREE.CapsuleGeometry(0.95, 3.6, 4, 12); return g })
/** 带袖子的工作手套（灰色针织手套、掌心浸胶、深蓝工作服袖口）。原点在手腕，手指朝 −z，手背朝 +y。pinch 0 张开、1 握住 */
export function Glove({ pinch = 0.4, arm = 0.35 }: { pinch?: number; arm?: number }) {
  const knit = <meshStandardMaterial color="#8d9296" roughness={0.95} />
  const dip = <meshStandardMaterial color="#2c3034" roughness={0.6} />
  const cloth = <meshStandardMaterial color="#2d4a68" roughness={0.9} />
  const grip = 0.15 + pinch * 0.8, sl = Math.max(10, arm * 100)
  return <group rotation-z={Math.PI}><group rotation-x={Math.PI / 2}><group scale={0.01}>
    <RoundedBox args={[8.2, 8.6, 3.4]} radius={1.5} smoothness={4} position={[0, 4.4, 0]} castShadow>{knit}</RoundedBox>
    <RoundedBox args={[7.9, 8.2, 0.8]} radius={0.4} smoothness={3} position={[0, 4.2, -1.45]}>{dip}</RoundedBox>
    {[-2.85, -0.95, 0.95, 2.85].map((x, i) => <group key={x} position={[x, 0.2, 0]} rotation-x={-grip * 1.1}>
      <mesh geometry={FINGER()} position={[0, -2.2 + Math.abs(i - 1.5) * 0.4, 0]} scale={[0.95, 0.95 - Math.abs(i - 1.5) * 0.08, 0.95]} castShadow>{knit}</mesh>
      <mesh geometry={FINGER()} position={[0, -2.5 + Math.abs(i - 1.5) * 0.4, -0.35]} scale={[0.98, 0.8 - Math.abs(i - 1.5) * 0.08, 0.75]}>{dip}</mesh>
    </group>)}
    <group position={[4.4, 3.4, -0.6]} rotation={[-grip * 0.6, 0, 0.75]}><mesh geometry={FINGER()} position-y={-2.4} scale={[1.08, 0.82, 1.08]} castShadow>{knit}</mesh></group>
    <mesh position={[0, 10.2, 0]} castShadow><cylinderGeometry args={[3.7, 4.3, 3.2, 28]} />{knit}</mesh>
    {[9.2, 10.2, 11.2].map(y => <mesh key={y} position={[0, y, 0]} rotation-x={Math.PI / 2}><torusGeometry args={[4.05 - (y - 9.2) * 0.12, 0.22, 6, 28]} />{knit}</mesh>)}
    <mesh position={[0, 12 + sl / 2, 0]} castShadow><cylinderGeometry args={[5.4, 4.9, sl, 28]} />{cloth}</mesh>
    <mesh position={[0, 12.5, 0]} castShadow><cylinderGeometry args={[5.0, 5.0, 1.4, 28]} /><meshStandardMaterial color="#243d57" roughness={0.9} /></mesh>
  </group></group></group>
}
/** 把手摆成：手指朝 fingers、手背朝 back */
export function gloveQuat(fingers: V3, back: V3) {
  const z = new THREE.Vector3(...fingers).normalize().negate(), y = new THREE.Vector3(...back)
  y.addScaledVector(z, -y.dot(z)).normalize()
  const x = new THREE.Vector3().crossVectors(y, z)
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z))
}

// ---------- 指针式压力表 ----------
const DIAL = once(() => ({
  bezel: lathe([[0.86, -0.02], [1.0, 0.0], [1.06, 0.06], [1.06, 0.16], [1.0, 0.22], [0.9, 0.22], [0.88, 0.16]], { segs: 64 }),
  can: shell([[0, -0.42], [0.96, -0.42], [1.0, -0.36], [1.0, 0]], 0.03, { segs: 64 }),
  hub: disc(0.07, 0.04, { chamfer: 0.012 }),
}))
/**
 * 指针式压力表：镀铬表圈、白色表盘、黑色指针、表盘玻璃，背后是表壳和接头。半径 r，原点在表盘中心，表盘朝 +z。
 * value 到 max 对应指针从 −135° 转到 +135°；表盘上的字由 max、major、unit 决定
 */
export function Dial({ value, max, major, unit, r = 0.08, red, minor = 5, label, stem = true }: { value: number; max: number; major: number; unit: string; r?: number; red?: number; minor?: number; label?: string; stem?: boolean }) {
  const G = DIAL(), face = dialTex(max, major, unit, minor, red, label)
  const needle = useRef<THREE.Group>(null), cur = useRef(value)
  useFrame((_, d) => {
    cur.current += (value - cur.current) * (1 - Math.exp(-Math.min(d, 0.05) / 0.12))
    if (needle.current) needle.current.rotation.z = -(-135 + 270 * Math.min(1.04, Math.max(-0.02, cur.current / max))) * Math.PI / 180
  })
  return <group scale={r}>
    <group rotation-x={Math.PI / 2}><mesh geometry={G.bezel} castShadow><Metal kind="chrome" /></mesh><mesh geometry={G.can} castShadow><Metal kind="steel" grain="brushed" /></mesh></group>
    <mesh position-z={0.02}><circleGeometry args={[0.9, 64]} /><meshStandardMaterial map={face} roughness={0.5} /></mesh>
    <group ref={needle} position-z={0.06}>
      <mesh position-y={0.32}><boxGeometry args={[0.035, 0.8, 0.02]} /><meshStandardMaterial color="#141618" roughness={0.4} /></mesh>
      <mesh position-y={-0.1}><boxGeometry args={[0.06, 0.2, 0.02]} /><meshStandardMaterial color="#141618" roughness={0.4} /></mesh>
    </group>
    <mesh geometry={G.hub} rotation-x={Math.PI / 2} position-z={0.09}><meshStandardMaterial color="#141618" roughness={0.35} /></mesh>
    <mesh position-z={0.17}><circleGeometry args={[0.9, 48]} />{glass(0.1)}</mesh>
    {stem && <mesh position={[0, -1.25, -0.2]}><cylinderGeometry args={[0.14, 0.16, 0.6, 6]} /><Metal kind="brass" grain="turned" /></mesh>}
  </group>
}

// ---------- 潜水气瓶 ----------
const TANK = once(() => {
  // 钢瓶：圆底、直筒、肩、瓶颈。半径 1、高 7.32 的单位截面，用时按 r 缩放
  const p: RY[] = [[0, 0.06], [0.45, 0.1], [0.82, 0.24], [0.98, 0.46], [1, 0.66], [1, 6.5], [0.97, 6.72], [0.82, 6.96], [0.5, 7.14], [0.26, 7.2], [0.24, 7.32], [0, 7.32]]
  const boot: RY[] = [[0, 0], [0.92, 0], [1.06, 0.06], [1.08, 0.62], [1.03, 0.66], [0.9, 0.66], [0.9, 0.12], [0, 0.12]]
  return { body: lathe(p, { segs: 56, crease: 40 }), boot: lathe(boot, { segs: 48 }), ring: disc(1.005, 0.22, { chamfer: 0.02 }), wheel: disc(0.62, 0.18, { hole: 0.0, chamfer: 0.06 }) }
})
/** 12 L 钢瓶：瓶身直径 18 cm、高约 66 cm；底下橡胶底座，肩上一圈色环，顶上瓶阀和黑色手轮。原点在底面中心。tail 是瓶阀出口上接着的东西 */
export function ScubaTank({ color = '#e6e7e2', band = '#d9a62c', r = 0.09, boot = true, children }: { color?: string; band?: string; r?: number; boot?: boolean; children?: ReactNode }) {
  const G = TANK(), top = 7.32 * r
  return <group>
    <group scale={r}>
      <mesh geometry={G.body} castShadow receiveShadow>{paint(color, 0.3)}</mesh>
      <mesh geometry={G.ring} position-y={5.6}>{paint(band, 0.35)}</mesh>
      {boot && <mesh geometry={G.boot} castShadow>{rubber('#1d2124')}</mesh>}
    </group>
    {/* 瓶阀：黄铜阀体镀铬，侧面出口，顶上手轮 */}
    <group position-y={top}>
      <mesh position-y={0.03} castShadow><cylinderGeometry args={[0.022, 0.024, 0.06, 20]} /><Metal kind="chrome" /></mesh>
      <mesh position={[0.035, 0.035, 0]} rotation-z={Math.PI / 2} castShadow><cylinderGeometry args={[0.012, 0.012, 0.05, 16]} /><Metal kind="chrome" /></mesh>
      <mesh position-y={0.075}><cylinderGeometry args={[0.008, 0.008, 0.03, 10]} /><Metal kind="steel" /></mesh>
      <mesh geometry={G.wheel} position-y={0.09} scale={r * 0.55}>{rubber('#202326')}</mesh>
      <group position={[0.062, 0.035, 0]}>{children}</group>
    </group>
  </group>
}

// ---------- 软管 ----------
/** 一根软管：沿几个点画一条光滑的管子 */
export function Hose({ pts, r = 0.012, color = '#202428' }: { pts: V3[]; r?: number; color?: string }) {
  const g = useMemo(() => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), 64, r, 12), [JSON.stringify(pts), r])   // eslint-disable-line react-hooks/exhaustive-deps
  return <mesh geometry={g} castShadow><meshStandardMaterial color={color} roughness={0.55} /></mesh>
}

// ---------- 螺栓圈 ----------
export function Bolts({ n, R, size, h }: { n: number; R: number; size: number; h?: number }) {
  const g = useMemo(() => bolts(n, R, size, h), [n, R, size, h])
  return <mesh geometry={g} castShadow><Metal kind="stainless" grain="turned" /></mesh>
}

// ---------- 气泡 ----------
/**
 * 一串往上冒的气泡：从 at 出发，往上升 rise 米后消失。on 为假时不再冒新的，已经冒出的继续升完。
 * rate：每秒冒几个；size：气泡半径；spread：出口附近散开多大
 */
export function Bubbles({ at, on, rate = 14, size = 0.008, rise = 1.2, spread = 0.01, speed = 0.5, max = 80, color = '#eef8ff' }: { at: V3; on: boolean; rate?: number; size?: number; rise?: number; spread?: number; speed?: number; max?: number; color?: string }) {
  const mesh = useRef<THREE.InstancedMesh>(null)
  const st = useMemo(() => ({ live: Array.from({ length: max }, () => ({ t: -1, x: 0, z: 0, s: 1, w: 0 })), acc: 0, k: 0 }), [max])
  const m = useMemo(() => new THREE.Matrix4(), []), q = useMemo(() => new THREE.Quaternion(), []), v = useMemo(() => new THREE.Vector3(), []), sc = useMemo(() => new THREE.Vector3(), [])
  const onRef = useRef(on); onRef.current = on
  useFrame((_, d) => {
    const dt = Math.min(d, 0.05), M = mesh.current; if (!M) return
    if (onRef.current) { st.acc += dt * rate; while (st.acc >= 1) { st.acc -= 1; const b = st.live[st.k++ % max]; b.t = 0; b.x = (Math.random() - 0.5) * spread * 2; b.z = (Math.random() - 0.5) * spread * 2; b.s = 0.6 + Math.random() * 0.8; b.w = Math.random() * 6 } }
    st.live.forEach((b, i) => {
      if (b.t < 0) { m.makeScale(0, 0, 0); M.setMatrixAt(i, m); return }
      b.t += dt; const y = b.t * speed * (0.8 + b.s * 0.3)
      if (y > rise) { b.t = -1; m.makeScale(0, 0, 0); M.setMatrixAt(i, m); return }
      const grow = 1 + y / rise * 0.8, s = size * b.s * grow
      v.set(at[0] + b.x + Math.sin(b.t * 7 + b.w) * size * 0.8, at[1] + y, at[2] + b.z); sc.set(s, s * 0.85, s)
      m.compose(v, q, sc); M.setMatrixAt(i, m)
    })
    M.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={mesh} args={[undefined, undefined, max]} frustumCulled={false}>
    <sphereGeometry args={[1, 12, 8]} />
    <meshPhysicalMaterial color={color} transparent opacity={0.55} roughness={0.05} clearcoat={1} envMapIntensity={2} depthWrite={false} />
  </instancedMesh>
}

/** 一盏吸顶或壁挂的灯：深色灯罩、发亮的灯面 */
export function Lamp({ w = 1.2, d = 0.3, glow = '#fff3dc' }: { w?: number; d?: number; glow?: string }) {
  return <group>
    <RoundedBox args={[w, 0.08, d]} radius={0.02} smoothness={2}><meshStandardMaterial color="#2a3036" roughness={0.6} /></RoundedBox>
    <mesh position-y={-0.042} rotation-x={Math.PI / 2}><planeGeometry args={[w - 0.06, d - 0.06]} /><meshBasicMaterial color={glow} toneMapped={false} /></mesh>
  </group>
}
