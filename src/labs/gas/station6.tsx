// 高压气泵机房的器材：后面一台多级高压气泵（V 形排列、带散热片的气缸，级间盘管冷却器，皮带轮和护罩，电机）；
// 前面一张试验台，台上一只带散热片的试验气缸，朝镜头的一半剖开，看得见活塞、活塞环和活塞杆；杆端是力传感器和手柄。
// 气缸外可以套白色保温套、套带电热丝的加热套，或者放进水槽里。只画样子：活塞位置、温度、套的是什么，都由这一课传进来。
import { useMemo, useRef } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { ForceArrow, Led, Metal, disc } from '@/lab-kit'
import { BAY, COL, HALL, TOP } from './layout'
import { Bolts, Dial, Hose, glass, once, paint, plastic, rubber } from './gear'
import { LabTable } from './station3'

/** 试验气缸：缸盖内壁的位置（x），缸径、每升占多长 */
export const TEST = { x: BAY.pump.x - 0.2, y: TOP + 0.16, z: -8.0, r: 0.065, head: -0.16, len: 0.34 }
export const perL6 = 1e-3 / (Math.PI * TEST.r * TEST.r)
export type Jacket = 'insul' | 'water' | 'heat'

/** 半圈的环（朝镜头的一半剖掉）：半径 r0–r1，沿 x 厚 w */
function halfRing(r0: number, r1: number, w: number) {
  const s = new THREE.Shape(), n = 40
  for (let i = 0; i <= n; i++) { const a = Math.PI * i / n; const x = Math.cos(a) * r1, y = Math.sin(a) * r1; if (i) s.lineTo(x, y); else s.moveTo(x, y) }
  for (let i = n; i >= 0; i--) { const a = Math.PI * i / n; s.lineTo(Math.cos(a) * r0, Math.sin(a) * r0) }
  const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false, curveSegments: 4 })
  // 形状在 xy 平面、y ≥ 0 一半；转成绕 x 轴、z ≤ 0 的一半
  g.rotateY(Math.PI / 2); g.rotateX(-Math.PI / 2)
  return g
}
const G = once(() => {
  const R = TEST.r, L = TEST.len
  const barrel = halfRing(R, R + 0.012, L); barrel.translate(TEST.head, 0, 0)
  const fins: THREE.BufferGeometry[] = []
  for (let x = 0.02; x < L - 0.01; x += 0.022) { const f = halfRing(R + 0.012, R + 0.045, 0.004); f.translate(TEST.head + x, 0, 0); fins.push(f) }
  const insul = halfRing(R + 0.05, R + 0.085, L - 0.02); insul.translate(TEST.head + 0.01, 0, 0)
  const head = halfRing(0, R + 0.03, 0.03); head.translate(TEST.head - 0.03, 0, 0)
  return { barrel, fins, insul, head, piston: disc(R - 0.0008, 0.03, { chamfer: 0.003 }) }
})

/** 温度对应的颜色：250 K 偏蓝，300 K 近白，450 K 橙 */
const tCol = (T: number) => { const c = new THREE.Color('#e9f4ff'); return T < 300 ? c.lerp(new THREE.Color(COL.cold), Math.min(1, (300 - T) / 50)) : c.lerp(new THREE.Color(COL.hot), Math.min(1, (T - 300) / 150)) }

/** 后面的多级高压气泵 */
function Compressor() {
  const cyl = (r: number, h: number, fins: number) => <group>
    <mesh castShadow><cylinderGeometry args={[r, r, h, 28]} />{paint('#3b4a55', 0.45)}</mesh>
    {Array.from({ length: fins }, (_, i) => <mesh key={i} position-y={-h / 2 + (i + 0.5) * h / fins}><cylinderGeometry args={[r * 1.45, r * 1.45, 0.012, 28]} />{paint('#3b4a55', 0.45)}</mesh>)}
    <mesh position-y={h / 2 + 0.04}><cylinderGeometry args={[r * 1.2, r * 1.3, 0.08, 6]} /><Metal kind="aluminum" grain="cast" /></mesh>
  </group>
  return <group position={[BAY.pump.x + 2.4, 0, HALL.z0 + 1.3]}>
    <mesh position-y={0.1} receiveShadow><boxGeometry args={[2.8, 0.2, 1.3]} />{paint('#5b646c', 0.6)}</mesh>
    <RoundedBox args={[1.0, 0.7, 0.8]} radius={0.06} smoothness={3} position={[-0.2, 0.55, 0]} castShadow>{paint('#3b4a55', 0.45)}</RoundedBox>
    <group position={[-0.45, 1.15, 0]} rotation-z={0.6}>{cyl(0.13, 0.5, 9)}</group>
    <group position={[0.05, 1.15, 0]} rotation-z={-0.6}>{cyl(0.1, 0.45, 8)}</group>
    <group position={[-0.2, 1.2, 0]}>{cyl(0.07, 0.42, 8)}</group>
    {/* 电机、皮带护罩、飞轮 */}
    <mesh position={[0.95, 0.55, 0.05]} rotation-z={Math.PI / 2} castShadow><cylinderGeometry args={[0.26, 0.26, 0.6, 32]} />{paint('#2f6db2', 0.4)}</mesh>
    {Array.from({ length: 10 }, (_, i) => <mesh key={i} position={[0.7 + i * 0.055, 0.55, 0.05]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.275, 0.275, 0.01, 32]} />{paint('#2f6db2', 0.4)}</mesh>)}
    <RoundedBox args={[1.2, 0.7, 0.16]} radius={0.05} smoothness={3} position={[0.3, 0.75, 0.5]} castShadow>{paint('#e0a92a', 0.45)}</RoundedBox>
    {/* 级间冷却的盘管 */}
    {Array.from({ length: 6 }, (_, i) => <mesh key={i} position={[-1.05, 0.55 + i * 0.12, -0.1]} rotation-x={Math.PI / 2}><torusGeometry args={[0.18, 0.016, 8, 28]} /><Metal kind="copper" /></mesh>)}
    <Hose pts={[[-0.55, 1.45, 0], [-0.9, 1.5, -0.1], [-1.05, 1.25, -0.1]]} r={0.02} color="#8a6a48" />
    <Hose pts={[[-1.05, 0.5, -0.1], [-1.2, 0.3, 0.1], [-1.3, 0.2, 0.5]]} r={0.02} color="#8a6a48" />
    <group position={[-0.9, 1.75, 0.35]}><Dial value={14} max={30} major={5} unit="MPa" r={0.1} /></group>
  </group>
}

/**
 * 试验台和试验气缸。V：气体体积（L）；T：温度（K）；p：压强（×10⁵ Pa）；jacket：套的是什么；lock：锁销插上了；
 * heatIn：传热的方向（1 吸热、−1 放热、0 不传热）；push：外界推活塞的方向（1 推进去、−1 拉出来、0 不动）；onDrag：拖手柄（往里拖为正，单位是像素）
 */
export function PumpRoom({ V = 2.4, T = 300, p = 1, jacket = 'insul', lock = false, heatIn = 0, push = 0, frost = 0, onDrag }: { V?: number; T?: number; p?: number; jacket?: Jacket; lock?: boolean; heatIn?: number; push?: number; frost?: number; onDrag?: (dx: number, end: boolean) => void }) {
  const g = G(), R = TEST.r, px = TEST.head + V * perL6
  const gas = useMemo(() => new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.55, depthWrite: false, roughness: 0.6 }), [])
  gas.color.copy(tCol(T)); gas.emissive.copy(tCol(T)).multiplyScalar(T > 320 ? 0.35 : 0.15)
  const coil = useMemo(() => { const pts: THREE.Vector3[] = []; for (let i = 0; i <= 400; i++) { const a = i / 400 * Math.PI * 24; pts.push(new THREE.Vector3(TEST.head + 0.02 + i / 400 * (TEST.len - 0.04), Math.cos(a) * (R + 0.055), -Math.abs(Math.sin(a)) * (R + 0.055))) } return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 600, 0.0035, 6) }, [R])
  const flow = useRef(0)
  useFrame((_, d) => { flow.current = (flow.current + Math.min(d, 0.05) * 0.6) % 1 })
  const { gl } = useThree(), controls = useThree(s => s.controls) as { enabled: boolean } | null
  const drag = useRef<number | null>(null)
  const handle = onDrag ? {
    onPointerDown: (e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); (e.target as Element).setPointerCapture?.(e.pointerId); drag.current = e.nativeEvent.clientX; if (controls) controls.enabled = false; gl.domElement.style.cursor = 'grabbing' },
    onPointerMove: (e: ThreeEvent<PointerEvent>) => { if (drag.current == null) return; onDrag(drag.current - e.nativeEvent.clientX, false); drag.current = e.nativeEvent.clientX },
    onPointerUp: () => { if (drag.current == null) return; drag.current = null; onDrag(0, true); if (controls) controls.enabled = true; gl.domElement.style.cursor = '' },
    onPointerOver: () => { if (drag.current == null) gl.domElement.style.cursor = 'grab' },
    onPointerOut: () => { if (drag.current == null) gl.domElement.style.cursor = '' },
  } : {}
  const steel = <Metal kind="aluminum" grain="cast" rough={0.5} />
  return <group>
    <Compressor />
    <group position={[BAY.pump.x, 0, TEST.z]}><LabTable w={1.4} d={0.7} drawers={false} /></group>
    <group position={[TEST.x, TEST.y, TEST.z]}>
      {/* 两个支座 */}
      {[-0.08, 0.12].map(x => <mesh key={x} position={[x, -R - 0.07, 0]} castShadow><boxGeometry args={[0.04, 0.12, 0.16]} />{paint('#3b4a55', 0.5)}</mesh>)}
      {/* 缸筒和散热片（剖开的一半）、缸盖 */}
      <mesh geometry={g.barrel} castShadow receiveShadow>{steel}</mesh>
      {g.fins.map((f, i) => <mesh key={i} geometry={f} castShadow>{steel}</mesh>)}
      <mesh geometry={g.head} castShadow><Metal kind="aluminum" grain="turned" /></mesh>
      {/* 剖面：缸壁断面画成亮一点的金属 */}
      {[1, -1].map(s => <mesh key={s} position={[TEST.head + TEST.len / 2, s * (R + 0.006), 0.001]}><boxGeometry args={[TEST.len, 0.012, 0.002]} /><Metal kind="aluminum" grain="brushed" rough={0.25} /></mesh>)}
      {/* 霜：缸壁外面一层白 */}
      {frost > 0 && <mesh geometry={g.barrel} scale={[1, 1.06, 1.06]} renderOrder={3}><meshStandardMaterial color="#f4f8fb" transparent opacity={frost * 0.85} roughness={1} depthWrite={false} /></mesh>}
      {/* 缸里的气：颜色随温度变 */}
      <mesh position-x={(TEST.head + px) / 2} rotation-z={Math.PI / 2} material={gas} renderOrder={2}><cylinderGeometry args={[R - 0.001, R - 0.001, Math.max(0.002, px - TEST.head), 40]} /></mesh>
      {/* 活塞、活塞环、活塞杆、力传感器、手柄 */}
      <group position-x={px}>
        <mesh geometry={g.piston} rotation-z={-Math.PI / 2} castShadow><Metal kind="steel" grain="turned" /></mesh>
        {[0.008, 0.02].map(o => <mesh key={o} position-x={o} rotation-y={Math.PI / 2}><torusGeometry args={[R - 0.002, 0.0025, 8, 48]} /><Metal kind="iron" /></mesh>)}
        <mesh position-x={0.03 + 0.22} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.012, 0.012, 0.44, 16]} /><Metal kind="chrome" /></mesh>
        <group position-x={0.48}>
          <mesh rotation-z={Math.PI / 2} castShadow><cylinderGeometry args={[0.03, 0.03, 0.05, 24]} />{paint('#2f6db2', 0.4)}</mesh>
          <Hose pts={[[0, 0.03, 0], [0.02, 0.09, 0.02], [-0.05, 0.14, -0.03]]} r={0.003} color="#1d2124" />
          <group position-x={0.05} {...handle}>
            <mesh position-x={0.03} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.01, 0.01, 0.06, 12]} /><Metal kind="chrome" /></mesh>
            <mesh position-x={0.07}><cylinderGeometry args={[0.018, 0.018, 0.2, 20]} />{rubber('#c8372d')}</mesh>
          </group>
        </group>
      </group>
      {/* 锁销：插在活塞后面，锁住活塞 */}
      {lock && <mesh position={[px + 0.04, R + 0.06, -0.02]}><cylinderGeometry args={[0.006, 0.006, 0.12, 12]} /><Metal kind="brass" grain="turned" /></mesh>}
      {/* 套：保温套（剖开的白色厚套）、加热套（电热丝）、水槽 */}
      {jacket === 'insul' && <mesh geometry={g.insul} castShadow><meshStandardMaterial color="#eceeea" roughness={0.95} /></mesh>}
      {jacket === 'heat' && <mesh geometry={coil}><meshStandardMaterial color="#9a5a3a" metalness={0.6} roughness={0.4} emissive="#ff4a1a" emissiveIntensity={heatIn > 0 ? 1.8 : 0.1} /></mesh>}
      {jacket === 'water' && <group>
        <mesh position={[TEST.head + TEST.len / 2, -0.01, -0.02]} renderOrder={4}><boxGeometry args={[TEST.len + 0.1, 0.22, 0.24]} />{glass(0.12)}</mesh>
        <mesh position={[TEST.head + TEST.len / 2, -0.03, -0.02]} renderOrder={3}><boxGeometry args={[TEST.len + 0.09, 0.17, 0.23]} /><meshPhysicalMaterial color="#5fb4cc" transparent opacity={0.22} depthWrite={false} /></mesh>
      </group>}
      {/* 缸盖上的压强表和温度显示 */}
      <Hose pts={[[TEST.head - 0.035, 0.03, -0.02], [TEST.head - 0.08, 0.08, -0.04], [TEST.head - 0.1, 0.16, -0.04]]} r={0.004} color="#b9bfc4" />
      <group position={[TEST.head - 0.1, 0.22, -0.03]}><Dial value={p} max={5} major={1} unit="×10⁵ Pa" r={0.055} red={4.5} /></group>
      <group position={[TEST.head - 0.12, 0.02, 0.06]} rotation-y={0.3}>
        <RoundedBox args={[0.1, 0.06, 0.03]} radius={0.006} smoothness={2}>{plastic('#26313a', 0.45)}</RoundedBox>
        <Led text={`${T.toFixed(0)}K`} w={0.085} h={0.035} position={[0, 0.004, 0.0155]} />
      </group>
      {/* 传热的箭头：吸热为橙色向里，放热为蓝色向外；外界推活塞的力 */}
      {heatIn !== 0 && [-0.08, 0, 0.08].map((x, i) => {
        const k = (flow.current + i * 0.33) % 1, out = heatIn < 0
        return <ForceArrow key={i} tip={[TEST.head + TEST.len / 2 + x, out ? R + 0.13 : R + 0.03, 0.02]} dir={[0, out ? 1 : -1, 0]} len={0.08} color={out ? COL.Qout : COL.Qin} thick={0.09} opacity={0.6 + 0.4 * k} />
      })}
      {push !== 0 && <ForceArrow tip={push > 0 ? [px + 0.5, 0.06, 0.02] : [px + 0.62, 0.06, 0.02]} dir={[push > 0 ? -1 : 1, 0, 0]} len={0.1} color={COL.W} thick={0.09} />}
    </group>
  </group>
}
