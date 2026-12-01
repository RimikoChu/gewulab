// 闭合电路 · 拓展课的器材：充电柜拉出来的托盘上四只串联的电池（其中一只可以换成坏电池），线材架旁小台上的两根铜线。
// “起步时灯暗一下”用举升架上的车（bike.tsx）。
import { RoundedBox } from '@react-three/drei'
import { BAT, BenchMeter, LeadBattery, Post } from './gear'
import { Cable, Flow } from './fx'
import { CAB, COL, WIRE_T } from './layout'
import { makeText } from './mats'
import type { V3 } from './physics'

/** 充电柜前拉出来的托盘：四只电池用铜排首尾相连；bad：第四只换成坏电池；on：带着 5 A 负载；each、total：读数 */
/** 托盘的高度、离柜门多远，四只电池的位置（相对柜子中线） */
export const TRAY = { y: 0.78, z: CAB.z + 0.5, xs: [-0.47, -0.26, -0.05, 0.16] }
export function RigBad({ bad = false, on = false, total = '48.00' }: { bad?: boolean; on?: boolean; total?: string }) {
  const { y, z, xs } = TRAY
  const path: V3[] = []
  xs.forEach(x => { path.push([x + BAT.neg[0], y + BAT.h + 0.02, z], [x + BAT.pos[0], y + BAT.h + 0.02, z]) })
  return <group position={[CAB.x, 0, 0]}>
    {/* 托盘和两根滑轨 */}
    <RoundedBox args={[1.22, 0.03, 0.42]} radius={0.006} position={[0, y - 0.015, z]} castShadow receiveShadow><meshStandardMaterial color="#9aa3a8" roughness={0.45} metalness={0.6} /></RoundedBox>
    {[-0.59, 0.59].map(dx => <mesh key={dx} position={[dx, y - 0.04, z - 0.2]}><boxGeometry args={[0.03, 0.03, 0.5]} /><meshStandardMaterial color="#6a737a" metalness={0.7} roughness={0.4} /></mesh>)}
    {xs.map((x, i) => <group key={i} position={[x, y, z]}>
      <LeadBattery kind={bad && i === 3 ? 'old' : 'new'} heat={bad && i === 3 && on ? 0.7 : -1} />
      {bad && i === 3 && <mesh position={[0, BAT.h * 0.82, BAT.d / 2 + 0.002]}><planeGeometry args={[0.07, 0.024]} /><meshBasicMaterial map={makeText(['坏电池'], { w: 192, h: 64, bg: '#c62828', fg: '#ffffff', size: 42, weight: 800 })} /></mesh>}
    </group>)}
    {/* 相邻两只之间的铜排：前一只的负极接后一只的正极 */}
    {xs.slice(0, 3).map((x, i) => { const a: V3 = [x + BAT.neg[0], y + BAT.h + 0.02, z], b: V3 = [xs[i + 1] + BAT.pos[0], y + BAT.h + 0.02, z]; return <mesh key={i} position={[(a[0] + b[0]) / 2, a[1] + 0.006, z]} castShadow><boxGeometry args={[b[0] - a[0] + 0.02, 0.004, 0.018]} /><meshStandardMaterial color="#c97a4a" metalness={1} roughness={0.3} /></mesh> })}
    {/* 两头的输出线接到柜顶的负载和电压表 */}
    <Cable pts={[[xs[0] + BAT.pos[0], y + BAT.h + 0.02, z], [xs[0] - 0.02, y + BAT.h + 0.08, z + 0.1], [0.2, y + 0.02, z + 0.17], [0.43 + 0.05, y + 0.04, z + 0.13]]} r={0.0045} color="#b3261e" />
    <Cable pts={[[xs[3] + BAT.neg[0], y + BAT.h + 0.02, z], [xs[3] + 0.08, y + BAT.h + 0.06, z + 0.06], [0.43 + 0.08, y + 0.04, z + 0.13]]} r={0.0045} color="#202226" />
    <group position={[0.44, y, z - 0.04]} rotation-y={-0.25}><BenchMeter value={total} unit="V" name="电池组总电压" /></group>
    <Flow pts={path} n={20} speed={on ? 0.08 : 0} color={COL.cur} size={0.006} on={on} />
  </group>
}

/** 线材架旁小台上的两根 2 m 长铜线，各绕成一个长 U 形，两头压在接线端子上；mm2：现在通电的是哪根；hot 0–1 */
export function RigWire({ mm2 = 1, on = false, hot = 0 }: { mm2?: number; on?: boolean; hot?: number }) {
  const { x, z, top } = WIRE_T
  const run = (dz: number, r: number, live: boolean, color: string) => {
    const pts: V3[] = [[-0.36, top + 0.02, dz - 0.04], [0.3, top + 0.02, dz - 0.04], [0.36, top + 0.02, dz], [0.3, top + 0.02, dz + 0.04], [-0.36, top + 0.02, dz + 0.04]]
    return <group>
      <Cable pts={pts} r={r} color={color} hot={live ? hot : 0} />
      {/* 剥开的一段：露出铜芯 */}
      <mesh position={[0.36, top + 0.02, dz]} rotation-x={Math.PI / 2}><cylinderGeometry args={[r * 0.6, r * 0.6, 0.02, 12]} /><meshStandardMaterial color="#c97a4a" metalness={1} roughness={0.3} emissive="#ff3a10" emissiveIntensity={live ? hot * 1.5 : 0} /></mesh>
      {[-0.04, 0.04].map(d => <group key={d} position={[-0.38, top, dz + d]}><Post color="#2b2b2b" h={0.026} r={0.007} /></group>)}
      {live && <Flow pts={pts} n={14} speed={0.12} color={COL.cur} size={0.004} />}
    </group>
  }
  return <group position={[x, 0, z]}>
    {run(-0.12, 0.0026, on && mm2 === 1, mm2 === 1 ? '#b3261e' : '#7a2a22')}
    {run(0.12, 0.0048, on && mm2 === 4, mm2 === 4 ? '#b3261e' : '#7a2a22')}
    {/* 左边：一台恒流电源 */}
    <RoundedBox args={[0.16, 0.1, 0.2]} radius={0.008} position={[-0.32, top + 0.05, -0.24]} castShadow><meshPhysicalMaterial color="#d6d9d8" roughness={0.45} clearcoat={0.3} /></RoundedBox>
    <mesh position={[-0.32, top + 0.065, -0.139]}><planeGeometry args={[0.12, 0.04]} /><meshBasicMaterial map={makeText([on ? '20.00 A' : '0.00 A'], { w: 256, h: 84, bg: '#0b1411', fg: '#ffd34d', size: 56, weight: 800 })} toneMapped={false} /></mesh>
    {[-0.12, 0.12].map(dz => <mesh key={dz} position={[-0.38, top + 0.012, dz]}><boxGeometry args={[0.04, 0.024, 0.14]} /><meshStandardMaterial color="#2a2c2f" roughness={0.5} /></mesh>)}
    <mesh position={[-0.2, top + 0.002, -0.12]} rotation-x={-Math.PI / 2}><planeGeometry args={[0.14, 0.03]} /><meshBasicMaterial map={makeText(['1 mm²'], { w: 256, h: 56, bg: 'transparent', fg: '#f3f1ea', size: 44, weight: 800 })} transparent /></mesh>
    <mesh position={[-0.2, top + 0.002, 0.2]} rotation-x={-Math.PI / 2}><planeGeometry args={[0.14, 0.03]} /><meshBasicMaterial map={makeText(['4 mm²'], { w: 256, h: 56, bg: 'transparent', fg: '#f3f1ea', size: 44, weight: 800 })} transparent /></mesh>
  </group>
}
