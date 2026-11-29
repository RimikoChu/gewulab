// 电动汽车 · 第 2 课的器材：电芯测试台。钢架工作台上，一只方形电芯夹在铝合金夹具里，两根粗电缆接到充放电测试仪；
// 测试仪的屏幕显示电压、电流和剩下的电量。旁边的周转盒里还躺着几只待测的电芯。
import { useMemo } from 'react'
import { RoundedBox } from '@react-three/drei'
import { Metal, mergeParts, Painted, type Part } from '@/lab-kit'
import { CELL_BOX, Prismatic } from './cell'
import { Cable, Screen } from './fx'
import { ST, ZS } from './layout'
import { makeRibs, makeText } from './mats'
import { fx } from './physics'

export const R2 = { top: 0.86, cell: -0.2, box: 0.36 }
function benchParts() {
  const P: Part[] = [], leg = '#39424a'
  for (const x of [-0.95, 0.95]) for (const z of [-0.36, 0.36]) P.push({ p: [x, 0.4, z], s: [0.05, 0.8, 0.05], c: leg })
  P.push({ p: [0, 0.78, 0], s: [2.0, 0.04, 0.82], c: leg }, { p: [0, 0.22, 0], s: [1.9, 0.03, 0.7], c: '#4a545c' }, { p: [0, 0.74, -0.36], s: [1.9, 0.05, 0.04], c: leg }, { p: [0, 0.74, 0.36], s: [1.9, 0.05, 0.04], c: leg })
  // 台下搁板上的两只物料箱
  P.push({ p: [-0.5, 0.37, 0], s: [0.5, 0.26, 0.4], c: '#2c3f52' }, { p: [0.35, 0.34, 0.02], s: [0.42, 0.2, 0.36], c: '#3a4047' })
  return P
}

/** I：放电电流（A）；U：屏幕上的电压；left：剩下的电量（A·h）；heat：电芯发红的程度 0–1 */
export function Rig2({ I = 0, U = 3.7, left = 100, heat = 0 }: { I?: number; U?: number; left?: number; heat?: number }) {
  const bench = useMemo(() => mergeParts(benchParts()), [])
  const vents = useMemo(() => { const t = makeRibs(14, '#c5cacd').clone(); t.needsUpdate = true; return t }, [])
  const plate = makeText(['电芯充放电测试仪'], { w: 512, h: 72, bg: '#dfe3e5', fg: '#2a3740', size: 40 })
  const { w, h, t, post } = CELL_BOX, y0 = R2.top + 0.018, x = R2.cell
  return <group position={[ST.l2, 0, ZS]}>
    <mesh geometry={bench} castShadow receiveShadow><Painted rough={0.55} metal={0.4} /></mesh>
    <RoundedBox args={[2.04, 0.02, 0.86]} radius={0.008} position={[0, R2.top - 0.01, 0]} receiveShadow castShadow><meshStandardMaterial color="#1e2326" roughness={0.75} /></RoundedBox>
    {/* 夹具：底板、前后两块压板、四根拉杆 */}
    <group position={[x, R2.top, 0]}>
      <RoundedBox args={[w + 0.14, 0.018, 0.2]} radius={0.004} position={[0, 0.009, 0]} castShadow receiveShadow><Metal kind="aluminum" grain="brushed" /></RoundedBox>
      {[-1, 1].map(s => <RoundedBox key={s} args={[w + 0.08, h * 0.5, 0.014]} radius={0.003} position={[0, 0.018 + h * 0.25, s * (t / 2 + 0.008)]} castShadow><Metal kind="aluminum" grain="brushed" rough={0.3} /></RoundedBox>)}
      {[-1, 1].flatMap(sx => [0.018, 0.05].map(y => <group key={`${sx}${y}`} position={[sx * (w / 2 + 0.024), y, 0]}>
        <mesh rotation-x={Math.PI / 2}><cylinderGeometry args={[0.004, 0.004, t + 0.07, 10]} /><Metal kind="steel" grain="turned" /></mesh>
        {[-1, 1].map(s => <mesh key={s} position={[0, 0, s * (t / 2 + 0.019)]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.008, 0.008, 0.007, 6]} /><Metal kind="zinc" /></mesh>)}
      </group>))}
      <group position={[0, 0.018, 0]}><Prismatic heat={heat} /></group>
      {/* 两个接线端子压在极柱上 */}
      {[[-post, '#c23a30'], [post, '#1d2024']].map(([px, c]) => <group key={px} position={[px as number, 0.018 + h + 0.012, 0]}>
        <mesh><boxGeometry args={[0.03, 0.006, 0.03]} /><Metal kind="copper" grain="brushed" /></mesh>
        <mesh position={[0, 0.02, 0]}><cylinderGeometry args={[0.012, 0.012, 0.035, 14]} /><meshStandardMaterial color={c as string} roughness={0.5} /></mesh>
      </group>)}
    </group>
    {/* 两根电缆从极柱弯下来，贴着台面走到测试仪的接线柱 */}
    <Cable pts={[[x - post, y0 + h + 0.03, 0], [x - post, y0 + h + 0.09, 0.04], [x - post - 0.02, R2.top + 0.05, 0.15], [x - 0.12, R2.top + 0.012, 0.25], [R2.box - 0.22, R2.top + 0.012, 0.27], [R2.box - 0.14, R2.top + 0.045, 0.235], [R2.box - 0.11, R2.top + 0.06, 0.2], [R2.box - 0.11, R2.top + 0.09, 0.165]]} r={0.011} color="#c23a30" hot={heat * 0.25} />
    <Cable pts={[[x + post, y0 + h + 0.03, 0], [x + post, y0 + h + 0.09, 0.04], [x + post + 0.01, R2.top + 0.05, 0.14], [x + post + 0.06, R2.top + 0.012, 0.21], [R2.box - 0.1, R2.top + 0.012, 0.23], [R2.box - 0.04, R2.top + 0.05, 0.2], [R2.box - 0.04, R2.top + 0.09, 0.165]]} r={0.011} color="#1d2024" />
    {/* 测试仪：机箱、屏幕、两个接线柱、旋钮、铭牌 */}
    <group position={[R2.box + 0.1, R2.top, 0]}>
      <RoundedBox args={[0.5, 0.26, 0.32]} radius={0.014} position={[0, 0.14, 0]} castShadow receiveShadow><meshPhysicalMaterial color="#aeb5b9" roughness={0.45} clearcoat={0.3} /></RoundedBox>
      <mesh position={[0, 0.14, 0.161]}><planeGeometry args={[0.47, 0.23]} /><meshStandardMaterial color="#2b3238" roughness={0.5} /></mesh>
      <Screen lines={[[`${fx(U, 3)} V`], [`${fx(I)} A`, '#ffd34d'], [`剩 ${fx(left)} A·h`, '#9fd8ff']]} w={0.25} h={0.17} size={40} position={[0.085, 0.15, 0.1625]} />
      {[[-0.21, '#c23a30'], [-0.14, '#1d2024']].map(([sx, c]) => <mesh key={sx} position={[sx as number, 0.09, 0.166]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.02, 0.02, 0.016, 20]} /><meshStandardMaterial color={c as string} roughness={0.45} /></mesh>)}
      <mesh position={[-0.175, 0.19, 0.17]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.022, 0.024, 0.022, 28]} /><Metal kind="aluminum" grain="turned" /></mesh>
      <mesh position={[0.085, 0.045, 0.1625]}><planeGeometry args={[0.25, 0.034]} /><meshStandardMaterial map={plate} roughness={0.5} /></mesh>
      <mesh position={[0.2505, 0.14, 0]} rotation-y={Math.PI / 2}><planeGeometry args={[0.24, 0.16]} /><meshStandardMaterial map={vents} roughness={0.6} /></mesh>
      {[-0.2, 0.2].flatMap(sx => [-0.12, 0.12].map(sz => <mesh key={`${sx}${sz}`} position={[sx, 0.005, sz]}><cylinderGeometry args={[0.014, 0.016, 0.012, 14]} /><meshStandardMaterial color="#1c1e21" roughness={0.8} /></mesh>))}
    </group>
    {/* 待测的电芯：周转盒里躺着三只 */}
    <group position={[0.02, R2.top, -0.3]} rotation-y={0.1}>
      <RoundedBox args={[0.4, 0.05, 0.4]} radius={0.01} position={[0, 0.025, 0]} castShadow><meshStandardMaterial color="#3d444a" roughness={0.8} /></RoundedBox>
      {[-0.12, 0, 0.12].map(z => <group key={z} position={[0, 0.05 + 0.018, z]} rotation-x={Math.PI / 2}><group position={[0, -0.05, 0]}><Prismatic /></group></group>)}
    </group>
  </group>
}
