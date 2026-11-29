// 第 2 课的器材：电厂南侧的燃料对比台。一条不锈钢实验台上并排三只燃烧器（煤粉、天然气、氢气），各坐在一台电子秤上，
// 上面各罩一只集气罩，烟气汇到台后的二氧化碳吸收罐（坐在另一台秤上）和冷凝水杯；台子右端一块电能表。三只燃烧器上方各一块小牌。
import { useMemo } from 'react'
import * as THREE from 'three'
import { Led, Metal, Painted, lathe, mergeParts, shell, type Part } from '@/lab-kit'
import { PLANT } from './layout'
import { box, cyl, type V3 } from './kit'
import { benchTex, makeSign, rep } from './mats'
import { Flame, Flow, GAS } from './flow'
import type { Fuel } from './physics'
import { Pipe } from './vessels'

const B = PLANT.bench, T = B.top
/** 三只燃烧器在台面上的位置（x 相对台子中心） */
export const BURNER: Record<Fuel, number> = { coal: -1.75, gas: -0.45, h2: 0.85 }
export const P2 = { canX: 2.0, cupX: 2.55, meterX: -2.55, backZ: -0.34, frontZ: 0.16 }
const w = (x: number, y: number, z: number): V3 => [B.x + x, T + y, B.z + z]
export const at2 = w

/** 一只燃烧器和它的燃料：煤粉是料斗加螺旋给料管，天然气是一只小气瓶，氢气是一只带红色瓶帽的高压瓶 */
function Station({ fuel, fuelText, active, burning }: { fuel: Fuel; fuelText: string; active: boolean; burning: number }) {
  const x = BURNER[fuel], z = P2.frontZ
  const g = useMemo(() => {
    const P: Part[] = []
    // 电子秤：秤台和底座
    P.push(box(x, 0, z, 0.46, 0.05, 0.36, '#d9dadb'), box(x, 0.05, z, 0.4, 0.015, 0.3, '#b9bcbe'))
    // 燃烧器：不锈钢的喷嘴座，上面一圈火焰稳定盘
    P.push(cyl(x + 0.12, 0.065, z, 0.05, 0.16, '#a7abae'), cyl(x + 0.12, 0.225, z, 0.065, 0.02, '#c6c9cb'))
    // 集气罩的支柱
    P.push(box(x + 0.12, 0.065, z - 0.17, 0.02, 0.62, 0.02, '#9aa0a4'))
    return mergeParts(P)
  }, [x, z])
  const hopper = useMemo(() => fuel === 'coal' ? shell([[0.02, 0], [0.04, 0.02], [0.11, 0.16], [0.11, 0.26]], 0.004) : fuel === 'gas' ? lathe([[0, 0], [0.065, 0], [0.068, 0.01], [0.068, 0.24], [0.05, 0.28], [0.018, 0.3], [0.018, 0.33], [0, 0.33]]) : lathe([[0, 0], [0.055, 0], [0.058, 0.01], [0.058, 0.3], [0.04, 0.34], [0.016, 0.36], [0.016, 0.39], [0, 0.39]]), [fuel])
  const hood = useMemo(() => shell([[0.12, 0], [0.12, 0.02], [0.04, 0.11], [0.035, 0.16]], 0.004), [])
  const label = useMemo(() => makeSign([fuelText], '#f3f1ea', '#22262a', 384, 96), [fuelText])
  const color = fuel === 'coal' ? '#b8bcbf' : fuel === 'gas' ? '#e8c23a' : '#2e6fb4'
  return <group>
    <mesh geometry={g} position={[B.x, T, B.z]} castShadow receiveShadow><Painted rough={0.35} metal={0.5} /></mesh>
    <group position={w(x - 0.08, 0.065, z)}>
      <mesh geometry={hopper} castShadow receiveShadow>{fuel === 'coal' ? <Metal kind="stainless" grain="brushed" /> : <meshPhysicalMaterial color={color} roughness={0.3} clearcoat={0.6} />}</mesh>
      {fuel === 'coal' && <mesh position-y={0.21} rotation-x={-Math.PI / 2}><circleGeometry args={[0.1, 28]} /><meshStandardMaterial color="#1b1b1c" roughness={0.95} /></mesh>}
      {fuel === 'h2' && <mesh position-y={0.355}><cylinderGeometry args={[0.03, 0.03, 0.04, 16]} /><meshStandardMaterial color="#c0392b" /></mesh>}
    </group>
    {/* 燃料管：从燃料接到燃烧器 */}
    <Pipe pts={fuel === 'coal' ? [w(x - 0.08, 0.09, z), w(x + 0.05, 0.12, z), w(x + 0.12, 0.17, z)] : [w(x - 0.08, fuel === 'gas' ? 0.39 : 0.45, z), w(x - 0.08, 0.5, z), w(x + 0.02, 0.5, z), w(x + 0.1, 0.2, z)]} r={0.008} color={fuel === 'coal' ? '#7d8286' : '#2c2f31'} />
    {/* 集气罩和往后走的烟气管 */}
    <mesh geometry={hood} position={w(x + 0.12, 0.62, z)} castShadow><Metal kind="stainless" grain="brushed" /></mesh>
    <Pipe pts={[w(x + 0.12, 0.78, z), w(x + 0.12, 0.86, z), w(x + 0.12, 0.86, P2.backZ - 0.1)]} r={0.022} color="#b7bbbe" />
    {/* 燃料名的小牌 */}
    <mesh position={w(x, 0.03, z + 0.185)}><planeGeometry args={[0.24, 0.06]} /><meshStandardMaterial map={label} roughness={0.6} /></mesh>
    <Flame at={w(x + 0.12, 0.235, z)} kind={fuel} on={active ? burning : 0} size={1.15} />
  </group>
}

/** 整张对比台。readings：三台燃料秤、吸收罐秤、电能表的读数（字符串）；fuel 选中的燃料；burning 0–1 正在烧；co2 0–1 吸收罐里的量；water 0–1 水杯里的水 */
export function Bench({ fuel, burning, readings, co2, water }: { fuel: Fuel; burning: number; readings: { scale: Record<Fuel, string>; can: string; kwh: string }; co2: number; water: number }) {
  const top = useMemo(() => rep(benchTex(), 3, 1), [])
  const g = useMemo(() => {
    const P: Part[] = []
    // 台子：柜体、一扇扇柜门、拉手，调平脚
    P.push(box(B.x, 0.08, B.z, 5.8, T - 0.12, 1.3, '#cfd3d4'))
    for (let x = -2.75; x < 2.8; x += 0.69) P.push(box(B.x + x + 0.345, 0.12, B.z + 0.655, 0.66, T - 0.2, 0.02, '#dfe2e3'), box(B.x + x + 0.345, T - 0.22, B.z + 0.67, 0.16, 0.02, 0.02, '#8a8f93'))
    for (const x of [-2.8, 2.8]) for (const z of [-0.6, 0.6]) P.push(cyl(B.x + x, 0, B.z + z, 0.04, 0.08, '#3b3f42'))
    // 后挡板和上面一条搁板
    P.push(box(B.x, T, B.z - 0.62, 5.8, 1.15, 0.06, '#dfe2df'), box(B.x, T + 1.15, B.z - 0.5, 5.8, 0.03, 0.3, '#c9ccc9'))
    // 吸收罐的秤、水杯下的台子、电能表的立板
    P.push(box(B.x + P2.canX, T, B.z + P2.backZ, 0.5, 0.06, 0.4, '#d9dadb'))
    P.push(box(B.x + P2.meterX, T, B.z + P2.backZ, 0.5, 0.75, 0.08, '#e9e9e4'))
    // 烟气总管的支架
    for (const x of [-1.8, 0, 1.4]) P.push(box(B.x + x, T, B.z + P2.backZ - 0.1, 0.03, 0.86, 0.03, '#9aa0a4'))
    return mergeParts(P)
  }, [])
  // 吸收罐：带玻璃窗的不锈钢罐，里面装着白色的颗粒吸收剂，吸了二氧化碳以后从下往上变色
  const can = useMemo(() => ({ body: shell([[0.0, 0], [0.13, 0], [0.13, 0.42], [0.11, 0.46], [0.03, 0.47]], 0.006), glass: new THREE.CylinderGeometry(0.128, 0.128, 0.3, 32, 1, true, Math.PI * 0.15, Math.PI * 0.7) }), [])
  const beaker = useMemo(() => shell([[0, 0], [0.06, 0], [0.062, 0.13], [0.066, 0.14]], 0.003), [])
  const signs = useMemo(() => ({ meter: makeSign(['电能表', 'kW·h'], '#e9e9e4', '#2b2c2e', 384, 160) }), [])
  // 烟气里的二氧化碳（橙）和水蒸气（白）沿管子往后走
  const flows = useMemo<V3[][]>(() => [[w(BURNER[fuel] + 0.12, 0.3, P2.frontZ), w(BURNER[fuel] + 0.12, 0.86, P2.frontZ), w(BURNER[fuel] + 0.12, 0.86, P2.backZ - 0.1), w(P2.canX, 0.86, P2.backZ - 0.1), w(P2.canX, 0.5, P2.backZ)]], [fuel])
  const fcol = (u: number, _p: number, i: number) => fuel === 'h2' ? GAS.water : i % 3 === 0 ? GAS.water : u > 0.9 ? GAS.sink : GAS.emit
  return <group>
    <mesh geometry={g} castShadow receiveShadow><Painted rough={0.4} metal={0.3} /></mesh>
    <mesh position={[B.x, T - 0.02, B.z]} castShadow receiveShadow><boxGeometry args={[5.9, 0.04, 1.36]} /><meshPhysicalMaterial map={top} color="#5d6366" roughness={0.45} clearcoat={0.3} /></mesh>
    {(['coal', 'gas', 'h2'] as Fuel[]).map(f => <Station key={f} fuel={f} fuelText={f === 'coal' ? '煤（按碳算）' : f === 'gas' ? '天然气' : '氢气'} active={f === fuel} burning={burning} />)}
    {(['coal', 'gas', 'h2'] as Fuel[]).map(f => <Led key={f} text={readings.scale[f]} w={0.3} h={0.07} position={w(BURNER[f], 0.026, P2.frontZ + 0.181)} />)}
    {/* 烟气总管 */}
    <Pipe pts={[w(-2.0, 0.86, P2.backZ - 0.1), w(P2.canX, 0.86, P2.backZ - 0.1), w(P2.canX, 0.52, P2.backZ)]} r={0.03} color="#b7bbbe" />
    {/* 吸收罐和它的秤 */}
    <group position={w(P2.canX, 0.06, P2.backZ)}>
      <mesh geometry={can.body} castShadow><Metal kind="stainless" grain="brushed" /></mesh>
      <mesh position-y={0.04 + 0.14 * co2} scale={[1, Math.max(0.01, co2), 1]}><cylinderGeometry args={[0.12, 0.12, 0.28, 28]} /><meshStandardMaterial color="#c9b37a" roughness={0.9} /></mesh>
      <mesh position-y={0.04 + 0.14 + 0.14 * co2} scale={[1, Math.max(0.01, 1 - co2), 1]}><cylinderGeometry args={[0.12, 0.12, 0.28, 28]} /><meshStandardMaterial color="#eeeeea" roughness={0.9} /></mesh>
      <mesh geometry={can.glass} position-y={0.2} renderOrder={3}><meshPhysicalMaterial color="#e8f2f4" roughness={0.05} transparent opacity={0.25} depthWrite={false} side={THREE.DoubleSide} /></mesh>
    </group>
    <Led text={readings.can} w={0.36} h={0.08} position={w(P2.canX, 0.03, P2.backZ + 0.205)} />
    {/* 冷凝水杯 */}
    <group position={w(P2.cupX, 0, P2.backZ + 0.05)}>
      <mesh geometry={beaker} renderOrder={3}><meshPhysicalMaterial color="#eef6f8" roughness={0.04} transparent opacity={0.3} depthWrite={false} side={THREE.DoubleSide} envMapIntensity={1.4} /></mesh>
      <mesh position-y={0.005 + 0.06 * water} scale={[1, Math.max(0.01, water), 1]}><cylinderGeometry args={[0.055, 0.055, 0.12, 24]} /><meshPhysicalMaterial color="#cfe6f2" roughness={0.05} transmission={0.3} transparent opacity={0.75} /></mesh>
    </group>
    <Pipe pts={[w(P2.canX + 0.13, 0.4, P2.backZ), w(P2.cupX, 0.4, P2.backZ), w(P2.cupX, 0.22, P2.backZ + 0.05)]} r={0.008} color="#c7cbcd" />
    {/* 电能表 */}
    <mesh position={w(P2.meterX, 0.62, P2.backZ + 0.045)}><planeGeometry args={[0.36, 0.15]} /><meshStandardMaterial map={signs.meter} roughness={0.6} /></mesh>
    <Led text={readings.kwh} w={0.42} h={0.13} position={w(P2.meterX, 0.4, P2.backZ + 0.045)} />
    <Flow paths={flows} density={26} speed={0.5} size={0.012} color={fcol} on={burning > 0.05 ? 1 : 0} />
  </group>
}
