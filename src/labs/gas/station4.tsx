// 充气站的器材：北墙上一块不锈钢充气面板（三块大表、一排阀门手柄、几根带快接头的高压软管、一块“气量计算”屏），
// 面板前立着一只刚接上的 12 L 钢瓶，瓶身贴着测温贴；旁边一只代表“2400 L 室内空气”的大方块，充气时缩进气瓶里。
// 只画样子：充气进度、温度、压强、屏上的字都由这一课传进来。
import { useMemo } from 'react'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Led, Metal } from '@/lab-kit'
import { BAY, HALL } from './layout'
import { Dial, Hose, ScubaTank, paint, plastic, rubber } from './gear'
import { signTex, stripTex } from './mats'

/** 面板、气瓶、空气方块的位置 */
export const FILL = { x: BAY.fill.x - 0.5, panelY: 1.45, wallZ: HALL.z0 + 0.03, tank: [BAY.fill.x + 0.1, 0, HALL.z0 + 0.95] as [number, number, number], cube: [BAY.fill.x - 0.7, 0, HALL.z0 + 1.35] as [number, number, number], edge: Math.cbrt(2.4) }

/** 一只阀门：圆形阀体和一根红色手柄；open 时手柄顺着管子 */
function Valve({ open }: { open: boolean }) {
  return <group>
    <mesh rotation-x={Math.PI / 2}><cylinderGeometry args={[0.03, 0.03, 0.05, 20]} /><Metal kind="brass" grain="turned" /></mesh>
    <group position-z={0.035} rotation-z={open ? 0 : Math.PI / 2}>
      <mesh position-y={0.05}><boxGeometry args={[0.022, 0.12, 0.014]} />{paint('#c8372d', 0.4)}</mesh>
    </group>
  </group>
}

/** 2400 L 的空气：半透明的方块和它的棱；k 从 0 到 1 时缩到气瓶里 */
function AirCube({ k }: { k: number }) {
  const e = FILL.edge, s = 1 - k * (1 - Math.cbrt(0.012 / 2.4))
  const edges = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), [])
  const from = new THREE.Vector3(FILL.cube[0], e / 2, FILL.cube[2]), to = new THREE.Vector3(FILL.tank[0], 0.4, FILL.tank[2])
  const at = from.lerp(to, Math.pow(k, 0.7))
  if (k >= 0.999) return null
  return <group position={at} scale={e * s}>
    <mesh renderOrder={3}><boxGeometry args={[1, 1, 1]} /><meshStandardMaterial color="#6fb6ec" transparent opacity={0.26 + k * 0.25} emissive="#4a9fe0" emissiveIntensity={0.35} depthWrite={false} /></mesh>
    {[1, 1.004, 0.996].map(s => <lineSegments key={s} geometry={edges} scale={s}><lineBasicMaterial color="#e6f4ff" toneMapped={false} /></lineSegments>)}
  </group>
}

/**
 * 充气站。k：充气进度（0–1，没开始是 0）；T：瓶温（K）；p：瓶内压强（MPa）；screen：气量计算屏上的字；pumping：泵在转
 */
export function FillPanel({ k = 0, T = 300, p = 0, screen = '', pumping = false }: { k?: number; T?: number; p?: number; screen?: string; pumping?: boolean }) {
  const strip = stripTex(), t = T - 273, cell = Math.max(0, Math.min(4, Math.round((t - 25) / 10)))
  const cellCol = ['#3c9a5a', '#7cbf3a', '#d7b52a', '#e3772a', '#d23a2f'][cell]
  const vPos: [number, number][] = [[-0.62, 1.05], [-0.38, 1.05], [-0.14, 1.05], [0.1, 1.05]]
  return <group>
    {/* 墙上的面板 */}
    <group position={[FILL.x, FILL.panelY, FILL.wallZ]}>
      <RoundedBox args={[2.2, 1.3, 0.05]} radius={0.015} smoothness={2} position-z={0.025} castShadow receiveShadow><Metal kind="stainless" grain="brushed" rough={0.4} /></RoundedBox>
      <mesh position={[0, 0.52, 0.052]}><planeGeometry args={[1.0, 0.13]} /><meshStandardMaterial map={signTex(['高压充气面板'], '#1f3e5a', '#eef3f6', 512, 64)} roughness={0.5} /></mesh>
      {/* 三块大表：进气压力、充气压力、储气压力 */}
      {[[-0.6, 0.12, 1, 0.1], [-0.15, 0.12, 30, p], [0.3, 0.12, 30, 25]].map(([x, y, max, v], i) => <group key={i} position={[x, y, 0.07]}>
        <Dial value={v} max={max} major={max > 2 ? 5 : 0.2} unit="MPa" r={0.15} red={max > 2 ? 23 : undefined} stem={false} label={['进气', '充气', '储气'][i]} />
      </group>)}
      {/* 阀门和总管 */}
      <mesh position={[-0.27, -0.4, 0.07]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.014, 0.014, 0.9, 12]} /><Metal kind="stainless" /></mesh>
      {vPos.map(([x], i) => <group key={i} position={[x - 0.27 + 0.13, -0.4, 0.09]}><Valve open={i === 1 ? pumping || k > 0 : i === 0} /></group>)}
      {/* 气量计算屏 */}
      <group position={[0.78, 0.12, 0.06]}>
        <RoundedBox args={[0.46, 0.36, 0.04]} radius={0.01} smoothness={2}>{plastic('#1b2328', 0.5)}</RoundedBox>
        <mesh position={[0, 0.12, 0.021]}><planeGeometry args={[0.38, 0.06]} /><meshStandardMaterial map={signTex(['气量计算'], '#1b2328', '#9fb3c2', 384, 64)} roughness={0.6} /></mesh>
        <Led text={screen || '- -'} w={0.38} h={0.15} position={[0, -0.03, 0.021]} />
      </group>
      {/* 挂着的几根备用软管 */}
      {[0.58, 0.72, 0.86].map((x, i) => <group key={i}>
        <mesh position={[x, -0.36, 0.08]}><cylinderGeometry args={[0.03, 0.03, 0.03, 16]} />{paint('#2b3a45', 0.5)}</mesh>
        <Hose pts={[[x, -0.36, 0.09], [x + 0.05, -0.7, 0.18], [x - 0.02, -1.05, 0.16], [x - 0.04, -1.2, 0.12]]} r={0.011} color={['#d8b42a', '#1f2428', '#d8b42a'][i]} />
      </group>)}
    </group>
    {/* 气瓶：立在支架里，瓶阀接着充气软管，瓶身贴测温贴 */}
    <group position={FILL.tank}>
      <mesh position-y={0.15}><torusGeometry args={[0.105, 0.012, 10, 32]} /><Metal kind="steel" grain="brushed" /></mesh>
      {[0, 1, 2].map(i => <mesh key={i} position={[Math.cos(i * 2.09) * 0.11, 0.08, Math.sin(i * 2.09) * 0.11]}><cylinderGeometry args={[0.01, 0.01, 0.16, 8]} /><Metal kind="steel" /></mesh>)}
      <group rotation-y={-Math.PI / 2}><ScubaTank color="#f2c230" band="#e6e7e2" /></group>
      <group position={[0, 0.36, 0.0915]}>
        <mesh><planeGeometry args={[0.13, 0.034]} /><meshStandardMaterial map={strip} roughness={0.6} /></mesh>
        <mesh position={[-0.052 + cell * 0.0252, 0.004, 0.001]}><planeGeometry args={[0.022, 0.018]} /><meshBasicMaterial color={cellCol} toneMapped={false} /></mesh>
      </group>
    </group>
    <Hose pts={[[FILL.x - 0.27 + 0.36 - 0.13 + 0.13, FILL.panelY - 0.4, FILL.wallZ + 0.12], [FILL.x + 0.2, FILL.panelY - 0.7, FILL.wallZ + 0.4], [FILL.tank[0] - 0.05, 0.98, FILL.tank[2] - 0.15], [FILL.tank[0], 0.735, FILL.tank[2] - 0.062]]} r={0.012} color="#1f2428" />
    <AirCube k={k} />
    {/* 地上的排水沟盖板和一只备用气瓶 */}
    <mesh position={[FILL.x, 0.006, FILL.wallZ + 0.35]} receiveShadow><boxGeometry args={[2.6, 0.012, 0.22]} /><Metal kind="iron" grain="cast" /></mesh>
  </group>
}
