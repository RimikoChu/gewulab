// 训练井里的器材：井口的吊机，吊在钢丝绳上的仪器架（架上横放一只透明气缸和一块压强表）。
// 气缸：有机玻璃筒，左端封死（端盖上有安全阀和接压强表的管子），右端是带孔的端盖，井水从这里进来顶住活塞。
// 只画样子：深度、体积、是否冒泡都由这一课传进来。
import { useMemo, useRef } from 'react'
import { RoundedBox } from '@react-three/drei'
import { useThree, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { Metal, disc, lathe } from '@/lab-kit'
import { L1 } from './physics'
import { RACK, WELL, rackY, type V3 } from './layout'
import { Bolts, Bubbles, Dial, Hose, glass, once, rubber } from './gear'

/** 吊机的位置：立柱在井口北边，吊臂伸到仪器架正上方 */
export const CRANE = { x: RACK.x, z: WELL.z - WELL.r - 0.95, top: 4.4 }
const HOOK_Y = CRANE.top - 0.42

/** 气缸的尺寸：内半径 8 cm，每升占多长；左端内壁的位置 */
export const TUBE = { r: 0.08, ro: 0.092, x0: -0.25, x1: 0.27, inner: -0.25 }
export const perL = 1e-3 / (Math.PI * TUBE.r * TUBE.r)
/** 体积 V（L）时活塞左面的位置 */
export const pistonX = (V: number) => TUBE.inner + V * perL

/** 井口的悬臂吊机：H 型钢立柱、吊臂、电动葫芦、底座和斜撑 */
export function Crane() {
  const len = CRANE.z - RACK.z
  return <group position={[CRANE.x, 0, CRANE.z]}>
    <mesh position-y={0.06} castShadow><boxGeometry args={[0.9, 0.12, 0.9]} /><meshStandardMaterial color="#4d565e" roughness={0.6} metalness={0.4} /></mesh>
    <Bolts n={8} R={0.36} size={0.04} h={0.03} />
    <mesh position-y={CRANE.top / 2} castShadow><boxGeometry args={[0.22, CRANE.top, 0.22]} /><meshPhysicalMaterial color="#e0a92a" roughness={0.45} clearcoat={0.4} /></mesh>
    <mesh position-y={CRANE.top + 0.02} castShadow><boxGeometry args={[0.3, 0.06, 0.3]} /><meshStandardMaterial color="#3b4046" roughness={0.6} metalness={0.4} /></mesh>
    {/* 吊臂：一根工字钢，伸向南边 */}
    <group position={[0, CRANE.top - 0.12, -len / 2 + 0.2]}>
      <mesh castShadow><boxGeometry args={[0.16, 0.02, len + 0.6]} /><meshPhysicalMaterial color="#e0a92a" roughness={0.45} clearcoat={0.4} /></mesh>
      <mesh position-y={-0.1}><boxGeometry args={[0.02, 0.2, len + 0.6]} /><meshPhysicalMaterial color="#e0a92a" roughness={0.45} clearcoat={0.4} /></mesh>
      <mesh position-y={-0.2}><boxGeometry args={[0.16, 0.02, len + 0.6]} /><meshPhysicalMaterial color="#e0a92a" roughness={0.45} clearcoat={0.4} /></mesh>
    </group>
    <mesh position={[0, CRANE.top - 0.7, -0.7]} rotation-x={0.8} castShadow><boxGeometry args={[0.1, 1.4, 0.1]} /><meshPhysicalMaterial color="#e0a92a" roughness={0.45} clearcoat={0.4} /></mesh>
    {/* 电动葫芦：挂在吊臂端头 */}
    <group position={[0, CRANE.top - 0.42, RACK.z - CRANE.z]}>
      <RoundedBox args={[0.36, 0.2, 0.22]} radius={0.03} smoothness={3} castShadow><meshPhysicalMaterial color="#2b5f93" roughness={0.4} clearcoat={0.4} /></RoundedBox>
      <mesh rotation-z={Math.PI / 2} position-x={0.22}><cylinderGeometry args={[0.08, 0.08, 0.08, 24]} /><meshStandardMaterial color="#3a3f45" roughness={0.5} metalness={0.5} /></mesh>
    </group>
    <mesh position={[0, 1.2, 0.13]}><boxGeometry args={[0.16, 0.24, 0.04]} /><meshStandardMaterial color="#2a2f34" roughness={0.6} /></mesh>
    <mesh position={[0, 1.24, 0.152]}><circleGeometry args={[0.03, 20]} /><meshStandardMaterial color="#c8372d" roughness={0.4} /></mesh>
  </group>
}

const RIG = once(() => {
  const tube = lathe([[TUBE.r, TUBE.x0], [TUBE.ro, TUBE.x0], [TUBE.ro, TUBE.x1], [TUBE.r, TUBE.x1]], { segs: 64, closed: true })
  tube.rotateZ(-Math.PI / 2)
  const flange = disc(0.125, 0.026, { chamfer: 0.004 }), ring = disc(0.125, 0.026, { hole: 0.06, chamfer: 0.004 })
  const piston = disc(TUBE.r - 0.001, 0.034, { chamfer: 0.004 })
  return { tube, flange, ring, piston }
})
/** 气缸上的体积刻度：0 到 8 L，每 0.5 L 一格，每 1 L 一个数 */
function scaleTex() {
  const c = document.createElement('canvas'), W = 1024, H = 96; c.width = W; c.height = H
  const g = c.getContext('2d')!
  g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'top'; g.font = '700 40px ui-sans-serif, Arial'
  for (let i = 0; i <= 16; i++) { const x = 8 + (W - 16) * i / 16; g.fillRect(x - 2, 0, 4, i % 2 ? 22 : 40); if (i % 2 === 0) g.fillText(String(i / 2), Math.min(W - 18, Math.max(18, x)), 46) }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
  return t
}
const SCALE = once(scaleTex)

/** 仪器架的边框：不锈钢管焊的框，原点在气缸轴线中点 */
const FRAME = once(() => {
  const segs: [V3, V3][] = []
  const X = [-0.34, 0.34], Z = [-0.15, 0.15], yb = -0.17, yt = 0.2
  for (const x of X) for (const z of Z) segs.push([[x, yb, z], [x, yt, z]])
  for (const z of Z) { segs.push([[X[0], yb, z], [X[1], yb, z]], [[X[0], yt, z], [X[1], yt, z]]) }
  for (const x of X) { segs.push([[x, yb, Z[0]], [x, yb, Z[1]]], [[x, yt, Z[0]], [x, yt, Z[1]]]) }
  segs.push([[-0.2, yb, Z[0]], [-0.2, yb, Z[1]]], [[0.2, yb, Z[0]], [0.2, yb, Z[1]]])
  const gs = segs.map(([a, b]) => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(0.012, 0.012, d.length(), 10)
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2)
    return g
  })
  return gs
})

/**
 * 仪器架和气缸。depth：现在的深度（m）；V：气缸里气体的体积（L）；p：压强（×10⁵ Pa，表盘读数）；vent：安全阀在冒泡；
 * hose：补气的软管接上了；onDrag：上下拖仪器架，松手时往拖的方向走一格（1 往下，−1 往上）
 */
export function WellRig({ depth, V, p, vent = false, hose = false, onDrag }: { depth: number; V: number; p: number; vent?: boolean; hose?: boolean; onDrag?: (dir: 1 | -1) => void }) {
  const { gl } = useThree(), controls = useThree(s => s.controls) as { enabled: boolean } | null
  const drag = useRef<number | null>(null)
  const end = (e: ThreeEvent<PointerEvent>) => {
    if (drag.current == null) return
    const dy = e.nativeEvent.clientY - drag.current; drag.current = null
    if (controls) controls.enabled = true; gl.domElement.style.cursor = ''
    if (Math.abs(dy) > 24) onDrag?.(dy > 0 ? 1 : -1)
  }
  const bind = onDrag ? {
    onPointerDown: (e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); (e.target as Element).setPointerCapture?.(e.pointerId); drag.current = e.nativeEvent.clientY; if (controls) controls.enabled = false; gl.domElement.style.cursor = 'grabbing' },
    onPointerUp: end, onPointerCancel: end,
    onPointerOver: () => { if (drag.current == null) gl.domElement.style.cursor = 'grab' },
    onPointerOut: () => { if (drag.current == null) gl.domElement.style.cursor = '' },
  } : {}
  const G = RIG(), y = rackY(depth), px = pistonX(Math.min(L1.Vmax, V))
  const frame = useMemo(() => FRAME(), [])
  const gasLen = px - TUBE.inner, waterLen = TUBE.x1 - 0.026 - (px + 0.034)
  const cable = HOOK_Y - (y + 0.62)
  return <group>
    {/* 主钢丝绳 */}
    <mesh position={[RACK.x, y + 0.62 + cable / 2, RACK.z]}><cylinderGeometry args={[0.006, 0.006, cable, 8]} /><Metal kind="steel" /></mesh>
    {hose && <Hose pts={[[RACK.x + 0.04, HOOK_Y - 0.05, RACK.z + 0.03], [RACK.x + 0.03, y + 1.0, RACK.z + 0.04], [RACK.x - 0.2, y + 0.45, RACK.z + 0.06], [RACK.x - 0.3, y + 0.03, RACK.z]]} r={0.009} color="#d8b42a" />}
    <group position={[RACK.x, y, RACK.z]} {...bind}>
      {/* 吊索：四根从框的上角收到一个吊环 */}
      {[[-0.34, -0.15], [-0.34, 0.15], [0.34, -0.15], [0.34, 0.15]].map(([x, z], i) => { const a = new THREE.Vector3(x, 0.2, z), b = new THREE.Vector3(0, 0.6, 0), d = b.clone().sub(a); return <mesh key={i} position={a.clone().add(b).multiplyScalar(0.5)} quaternion={new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())}><cylinderGeometry args={[0.003, 0.003, d.length(), 6]} /><Metal kind="steel" /></mesh> })}
      <mesh position-y={0.62} rotation-x={Math.PI / 2}><torusGeometry args={[0.025, 0.006, 8, 20]} /><Metal kind="steel" /></mesh>
      {frame.map((g, i) => <mesh key={i} geometry={g} castShadow><Metal kind="stainless" grain="brushed" /></mesh>)}
      {/* 两个鞍座托着气缸 */}
      {[-0.16, 0.16].map(x => <mesh key={x} position={[x, -0.125, 0]} castShadow><boxGeometry args={[0.05, 0.07, 0.3]} /><Metal kind="stainless" grain="brushed" /></mesh>)}
      {/* 气缸：有机玻璃筒、两端法兰和螺栓 */}
      <mesh geometry={G.tube} renderOrder={4}>{glass(0.2, '#eaf6f8')}</mesh>
      <group position-x={TUBE.x0} rotation-z={Math.PI / 2}><mesh geometry={G.flange} castShadow><Metal kind="aluminum" grain="turned" /></mesh><group position-y={0.026}><Bolts n={8} R={0.108} size={0.012} h={0.008} /></group></group>
      <group position-x={TUBE.x1} rotation-z={-Math.PI / 2}><mesh geometry={G.ring} castShadow><Metal kind="aluminum" grain="turned" /></mesh><group position-y={0.026}><Bolts n={8} R={0.108} size={0.012} h={0.008} /></group></group>
      {/* 右端：带孔的挡板，井水从这里进来 */}
      {[-0.04, -0.02, 0, 0.02, 0.04].map(z => <mesh key={z} position={[TUBE.x1 + 0.03, 0, z]}><boxGeometry args={[0.008, 0.12, 0.008]} /><Metal kind="stainless" /></mesh>)}
      {/* 左端：安全阀、接压强表的管子 */}
      <group position={[TUBE.x0 - 0.026, 0.07, 0]}>
        <mesh position={[-0.02, 0, 0]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.012, 0.012, 0.04, 16]} /><Metal kind="brass" grain="turned" /></mesh>
        <mesh position={[-0.042, 0.02, 0]}><cylinderGeometry args={[0.016, 0.016, 0.05, 6]} /><Metal kind="brass" grain="turned" /></mesh>
        <mesh position={[-0.042, 0.05, 0]}><cylinderGeometry args={[0.01, 0.014, 0.014, 16]} /><meshStandardMaterial color="#c8372d" roughness={0.45} /></mesh>
      </group>
      <Hose pts={[[TUBE.x0 - 0.03, -0.03, 0], [TUBE.x0 - 0.06, -0.03, 0.04], [-0.39, -0.01, 0.14], [-0.4, 0.03, 0.155]]} r={0.005} color="#b9bfc4" />
      <group position={[-0.4, 0.09, 0.16]}><Dial value={p} max={5} major={1} unit="×10⁵ Pa" r={0.075} red={4.5} stem={false} /></group>
      {/* 活塞：铝盘和两道黑色密封圈 */}
      <group position-x={px}>
        <mesh geometry={G.piston} rotation-z={-Math.PI / 2} castShadow><Metal kind="aluminum" grain="turned" /></mesh>
        {[0.009, 0.025].map(o => <mesh key={o} position-x={o} rotation-y={Math.PI / 2}><torusGeometry args={[TUBE.r - 0.003, 0.0035, 8, 48]} />{rubber()}</mesh>)}
      </group>
      {/* 缸里的气（透明略白）和右边进来的井水（偏蓝） */}
      <mesh position-x={TUBE.inner + gasLen / 2} rotation-z={Math.PI / 2} renderOrder={3}><cylinderGeometry args={[TUBE.r - 0.002, TUBE.r - 0.002, Math.max(0.001, gasLen), 40]} /><meshStandardMaterial color="#f3fbff" transparent opacity={0.22} emissive="#bfe8ff" emissiveIntensity={0.25} depthWrite={false} /></mesh>
      {waterLen > 0.002 && <mesh position-x={px + 0.034 + waterLen / 2} rotation-z={Math.PI / 2} renderOrder={3}><cylinderGeometry args={[TUBE.r - 0.002, TUBE.r - 0.002, waterLen, 40]} /><meshStandardMaterial color="#1f7f9c" transparent opacity={0.35} depthWrite={false} /></mesh>}
      {/* 体积刻度 */}
      <mesh position={[TUBE.inner + 4 * perL, -0.035, TUBE.ro + 0.002]} renderOrder={5}><planeGeometry args={[8 * perL * 1024 / 1008, 0.035]} /><meshBasicMaterial map={SCALE()} transparent depthWrite={false} toneMapped={false} /></mesh>
      <Bubbles at={[TUBE.x0 - 0.068, 0.13, 0]} on={vent} rate={22} size={0.009} rise={2.2} speed={0.7} spread={0.006} />
    </group>
  </group>
}
