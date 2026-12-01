// 牵引车和挂车（第 4 课）：站驾式电动牵引车拉两节平板挂车；每根牵引杆两头各一只圆柱形拉力传感器。
// 原点在牵引车正下方的地面上，车头朝 +x，挂车依次排在 -x 方向。尺寸按实物：牵引车长 1.8 m，挂车平板 2.0 × 1.0 m。
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Metal, disc } from '@/lab-kit'
import { Carton } from './gear'
import { once } from './mats'

const paint = (c: string, rough = 0.32) => <meshPhysicalMaterial color={c} roughness={rough} clearcoat={0.6} clearcoatRoughness={0.22} />
const dark = <meshStandardMaterial color="#1c1f22" roughness={0.6} />
const tyre = <meshStandardMaterial color="#141516" roughness={0.85} />
const HUB = once(() => disc(0.08, 0.04, { chamfer: 0.008 }))

/** 车头、牵引杆、挂车各段沿 x 的位置（相对牵引车中心） */
export const TUG = { half: 0.9, bar: 0.7, len: 2.0 }
/** 第 i 节挂车的中心、第 i 只挂钩（牵引杆中点）的位置；i 从 1 数 */
export const trailerX = (i: number) => -TUG.half - i * TUG.bar - (i - 0.5) * TUG.len
export const hitchX = (i: number) => -TUG.half - (i - 0.5) * TUG.bar - (i - 1) * TUG.len

function Wheel({ r, w }: { r: number; w: number }) {
  return <group rotation-x={Math.PI / 2}>
    <mesh castShadow><cylinderGeometry args={[r, r, w, 28]} />{tyre}</mesh>
    {[-1, 1].map(s => <mesh key={s} geometry={HUB()} position-y={s * (w / 2 - 0.01) - (s > 0 ? 0 : 0.04) + 0.0} scale={[r / 0.18, 1, r / 0.18]}><Metal kind="zinc" /></mesh>)}
  </group>
}

/** 一只轮罩：半圆的弧形挡泥板，盖在轮子上方。原点在轮心 */
function Fender({ r, w }: { r: number; w: number }) {
  return <group>
    <mesh rotation-x={Math.PI / 2} castShadow><cylinderGeometry args={[r, r, w, 28, 1, true, Math.PI / 2, Math.PI]} /><meshPhysicalMaterial color="#e2b52b" roughness={0.32} clearcoat={0.6} clearcoatRoughness={0.22} side={THREE.DoubleSide} /></mesh>
    {[-1, 1].map(k => <mesh key={k} position-z={k * w / 2}><torusGeometry args={[r, 0.012, 6, 28, Math.PI]} /><meshStandardMaterial color="#1c1f22" roughness={0.6} /></mesh>)}
  </group>
}

/** 坐驾式电动牵引车：黄色车头（车灯、格栅、扶手），驾驶座和靠背、方向盘，两侧扶手，四只轮子带轮罩，车尾的尾灯和牵引座，顶上一只警示灯 */
export function Tug() {
  const yellow = paint('#e2b52b')
  return <group>
    {/* 底盘和电池箱 */}
    <RoundedBox args={[1.7, 0.26, 0.86]} radius={0.04} smoothness={2} position={[0, 0.33, 0]} castShadow receiveShadow>{dark}</RoundedBox>
    <RoundedBox args={[0.8, 0.34, 0.84]} radius={0.05} smoothness={3} position={[-0.38, 0.62, 0]} castShadow receiveShadow>{yellow}</RoundedBox>
    {/* 车头：圆角的机罩，前面一块格栅和两只车灯 */}
    <RoundedBox args={[0.62, 0.62, 0.86]} radius={0.12} smoothness={4} position={[0.52, 0.72, 0]} castShadow receiveShadow>{yellow}</RoundedBox>
    <RoundedBox args={[0.3, 0.1, 0.84]} radius={0.04} smoothness={3} position={[0.68, 1.05, 0]} castShadow>{yellow}</RoundedBox>
    <mesh position={[0.832, 0.62, 0]}><boxGeometry args={[0.012, 0.2, 0.42]} /><meshStandardMaterial color="#1c1f22" roughness={0.5} /></mesh>
    {Array.from({ length: 5 }, (_, i) => <mesh key={i} position={[0.84, 0.54 + i * 0.04, 0]}><boxGeometry args={[0.006, 0.012, 0.4]} /><Metal kind="chrome" /></mesh>)}
    {[-1, 1].map(s => <group key={s} position={[0.83, 0.86, s * 0.3]}>
      <mesh rotation-z={Math.PI / 2}><cylinderGeometry args={[0.065, 0.07, 0.04, 24]} /><Metal kind="chrome" /></mesh>
      <mesh position-x={0.021} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.052, 0.052, 0.004, 24]} /><meshBasicMaterial color="#fff6dc" toneMapped={false} /></mesh>
    </group>)}
    <RoundedBox args={[0.08, 0.16, 0.92]} radius={0.03} smoothness={2} position={[0.86, 0.33, 0]} castShadow>{dark}</RoundedBox>
    {/* 方向盘和转向柱、仪表台 */}
    <mesh position={[0.2, 1.0, 0]} rotation-z={0.55}><boxGeometry args={[0.16, 0.1, 0.5]} />{dark}</mesh>
    <mesh position={[0.1, 1.08, 0]} rotation-z={0.5} castShadow><cylinderGeometry args={[0.025, 0.03, 0.34, 12]} />{dark}</mesh>
    <group position={[0.02, 1.23, 0]} rotation-z={0.5 - Math.PI / 2}><mesh rotation-x={Math.PI / 2}><torusGeometry args={[0.15, 0.018, 10, 32]} />{dark}</mesh></group>
    {/* 驾驶座：坐垫和靠背；两侧的扶手 */}
    <RoundedBox args={[0.46, 0.1, 0.5]} radius={0.04} smoothness={3} position={[-0.42, 0.84, 0]} castShadow><meshStandardMaterial color="#26292c" roughness={0.75} /></RoundedBox>
    <RoundedBox args={[0.1, 0.5, 0.5]} radius={0.04} smoothness={3} position={[-0.68, 1.1, 0]} rotation-z={0.12} castShadow><meshStandardMaterial color="#26292c" roughness={0.75} /></RoundedBox>
    {[-1, 1].map(s => <group key={s}>
      <mesh position={[-0.42, 1.0, s * 0.37]} rotation-z={Math.PI / 2} castShadow><cylinderGeometry args={[0.02, 0.02, 0.5, 12]} />{dark}</mesh>
      {[-0.64, -0.2].map(x => <mesh key={x} position={[x, 0.88, s * 0.37]} castShadow><cylinderGeometry args={[0.018, 0.018, 0.24, 10]} />{dark}</mesh>)}
      {/* 尾灯 */}
      <mesh position={[-0.851, 0.66, s * 0.3]} rotation-z={Math.PI / 2}><boxGeometry args={[0.07, 0.004, 0.12]} /><meshBasicMaterial color="#d8282a" toneMapped={false} /></mesh>
    </group>)}
    {/* 警示灯 */}
    <mesh position={[-0.68, 1.42, 0.2]}><cylinderGeometry args={[0.012, 0.012, 0.2, 8]} />{dark}</mesh>
    <mesh position={[-0.68, 1.54, 0.2]}><cylinderGeometry args={[0.035, 0.045, 0.07, 16]} /><meshBasicMaterial color="#ff9b2f" toneMapped={false} /></mesh>
    {/* 轮子和轮罩 */}
    {[0.52, -0.5].flatMap(x => [-1, 1].map(s => <group key={`${x}${s}`} position={[x, 0.2, s * 0.44]}>
      <Wheel r={0.2} w={0.13} />
      <group position={[0, 0, s * 0.01]}><Fender r={0.245} w={0.17} /></group>
    </group>))}
    {/* 车尾的牵引座 */}
    <mesh position={[-0.9, 0.33, 0]} castShadow><boxGeometry args={[0.12, 0.1, 0.2]} /><Metal kind="iron" grain="cast" /></mesh>
  </group>
}

/** 平板挂车：钢平台、四只实心胶轮、前面的转向架。原点在平台中心正下方的地面上 */
export function Trailer({ cargo = 'cage', extra = false }: { cargo?: 'cage' | 'cartons'; extra?: boolean }) {
  const L = TUG.len
  return <group>
    <mesh position={[0, 0.38, 0]} castShadow receiveShadow><boxGeometry args={[L, 0.05, 1.0]} /><Metal kind="zinc" grain="cast" rough={0.55} /></mesh>
    {[-1, 1].map(s => <mesh key={s} position={[0, 0.33, s * 0.47]} castShadow><boxGeometry args={[L, 0.1, 0.06]} />{paint('#2f6fb8', 0.45)}</mesh>)}
    {[-1, 1].map(s => <mesh key={s} position={[s * (L / 2 - 0.03), 0.33, 0]} castShadow><boxGeometry args={[0.06, 0.1, 1.0]} />{paint('#2f6fb8', 0.45)}</mesh>)}
    {[[0.7], [-0.7]].flatMap(([x]) => [-1, 1].map(s => <group key={`${x}${s}`} position={[x, 0.15, s * 0.42]}><Wheel r={0.15} w={0.1} /></group>))}
    {/* 前后的牵引座 */}
    {[-1, 1].map(s => <mesh key={s} position={[s * (L / 2 + 0.04), 0.33, 0]} castShadow><boxGeometry args={[0.1, 0.08, 0.18]} /><Metal kind="iron" grain="cast" /></mesh>)}
    {cargo === 'cage' ? <group position={[0, 0.405, 0]}>
      {/* 笼车：网格侧板 */}
      {[-1, 1].flatMap(a => [-1, 1].map(b => <mesh key={`${a}${b}`} position={[a * 0.55, 0.8, b * 0.4]} castShadow><boxGeometry args={[0.03, 1.6, 0.03]} /><Metal kind="zinc" /></mesh>))}
      {Array.from({ length: 6 }, (_, i) => [-1, 1].map(b => <mesh key={`${i}${b}`} position={[0, 0.1 + i * 0.3, b * 0.4]}><boxGeometry args={[1.1, 0.012, 0.012]} /><Metal kind="zinc" /></mesh>))}
      {Array.from({ length: 12 }, (_, i) => [-1, 1].map(b => <mesh key={`${i}${b}`} position={[-0.55 + i * 0.1, 0.8, b * 0.4]}><boxGeometry args={[0.008, 1.6, 0.008]} /><Metal kind="zinc" /></mesh>))}
      <mesh position={[0, 0.03, 0]}><boxGeometry args={[1.14, 0.04, 0.84]} /><Metal kind="zinc" /></mesh>
      {[[-0.28, 0, -0.18, 0.45, 0.4, 0.38, 0], [0.24, 0, 0.12, 0.5, 0.34, 0.5, 1], [-0.25, 0.4, -0.1, 0.4, 0.3, 0.5, 2], [0.22, 0.34, 0.05, 0.42, 0.3, 0.42, 3], [0, 0.7, 0, 0.6, 0.36, 0.5, 1]].map(([x, y, z, w, h, d, s], i) =>
        <group key={i} position={[x, y + 0.05, z]}><Carton size={[w, h, d]} seed={s} /></group>)}
    </group> : <group position={[0, 0.405, 0]}>
      {[[-0.5, -0.22], [-0.5, 0.22], [0.0, -0.22], [0.0, 0.22]].map(([x, z], i) => <group key={i} position={[x, 0, z]}><Carton size={[0.46, 0.4, 0.42]} seed={i} /></group>)}
      {[[-0.25, 0], [-0.5, 0.2]].map(([x, z], i) => <group key={i} position={[x, 0.4, z]}><Carton size={[0.46, 0.36, 0.42]} seed={i + 2} /></group>)}
      {/* 加上的 200 kg：一托缠了膜的饮料 */}
      {extra && <group position={[0.55, 0, 0]}>
        <mesh position-y={0.07} castShadow><boxGeometry args={[0.8, 0.14, 0.9]} /><meshStandardMaterial color="#b08a5a" roughness={0.9} /></mesh>
        <RoundedBox args={[0.76, 0.6, 0.86]} radius={0.04} smoothness={2} position-y={0.44} castShadow><meshPhysicalMaterial color="#c9d3d8" roughness={0.25} transmission={0} clearcoat={0.8} /></RoundedBox>
        {Array.from({ length: 4 }, (_, i) => <mesh key={i} position={[0, 0.2 + i * 0.13, 0.432]}><planeGeometry args={[0.72, 0.1]} /><meshStandardMaterial color={i % 2 ? '#2f6fb8' : '#d8dde0'} roughness={0.5} /></mesh>)}
      </group>}
    </group>}
  </group>
}

/** 牵引杆：两头各一只圆柱形拉力传感器（银色，带一根引线）。原点在杆的中点，杆沿 x */
export function TowBar() {
  return <group position-y={0.33}>
    <mesh rotation-z={Math.PI / 2} castShadow><cylinderGeometry args={[0.022, 0.022, TUG.bar - 0.2, 12]} />{paint('#2b2f33', 0.5)}</mesh>
    {[-1, 1].map(s => <group key={s} position-x={s * (TUG.bar / 2 - 0.08)}>
      <mesh rotation-z={Math.PI / 2} castShadow><cylinderGeometry args={[0.04, 0.04, 0.1, 20]} /><Metal kind="stainless" grain="turned" /></mesh>
      {[-1, 1].map(k => <mesh key={k} position-x={k * 0.052} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.043, 0.043, 0.008, 20]} /><Metal kind="steel" /></mesh>)}
      <mesh position={[0, 0.03, 0.035]} rotation-x={0.6}><cylinderGeometry args={[0.005, 0.005, 0.06, 6]} />{dark}</mesh>
      <mesh position-x={s * 0.07} rotation-x={Math.PI / 2}><torusGeometry args={[0.03, 0.01, 8, 16]} /><Metal kind="steel" /></mesh>
    </group>)}
  </group>
}

/** 一整列：牵引车 + 两节挂车 + 两根牵引杆。loaded：B 车加了货 */
export function Train({ loaded = false }: { loaded?: boolean }) {
  return <group>
    <Tug />
    {[1, 2].map(i => <group key={i} position-x={hitchX(i)}><TowBar /></group>)}
    <group position-x={trailerX(1)}><Trailer cargo="cage" /></group>
    <group position-x={trailerX(2)}><Trailer cargo="cartons" extra={loaded} /></group>
  </group>
}
