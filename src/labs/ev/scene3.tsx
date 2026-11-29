// 电动汽车 · 第 3 课的器材：电池包装配台。支架上一只铝合金托盘，里面四列电芯（每列 50 只），用铜排连起来：
// 串联时短铜排一只接一只连成蛇形，全并联时每列两条长铜排贯通。旁边一台负载柜，用橙色高压电缆接到托盘上。
import { useLayoutEffect, useMemo, useRef } from 'react'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Metal, Painted, mergeParts, type Part } from '@/lab-kit'
import { CELL_BOX } from './cell'
import { Cable, Screen } from './fx'
import { COL, ST, ZS } from './layout'
import { makeText } from './mats'
import { fx } from './physics'

export const R3 = { top: 0.7, pitch: 0.0375, col: 0.32, x0: -0.92, load: 1.86 }
export type Wiring = 's2p' | 'allp'
/** 第 k 只电芯（0–199）放在哪：前 100 只是第一组（两列，蛇形），后 100 只是第二组 */
function cellAt(k: number): [number, number] {
  const col = Math.floor(k / 50), i = k % 50
  return [R3.x0 + (col % 2 ? 49 - i : i) * R3.pitch, (col - 1.5) * R3.col]
}
function standParts() {
  const P: Part[] = [], c = '#3d4850'
  for (const x of [-0.85, 0.85]) for (const z of [-0.6, 0.6]) P.push({ p: [x, 0.3, z], s: [0.07, 0.6, 0.07], c }, { p: [x, 0.015, z], s: [0.16, 0.03, 0.16], c: '#2b3238' })
  for (const z of [-0.6, 0.6]) P.push({ p: [0, 0.63, z], s: [2.3, 0.08, 0.08], c }, { p: [0, 0.2, z], s: [1.7, 0.05, 0.05], c })
  for (const x of [-0.85, 0, 0.85]) P.push({ p: [x, 0.62, 0], s: [0.07, 0.06, 1.2], c })
  for (const x of [-1.0, -0.5, 0, 0.5, 1.0]) for (const z of [-0.6, 0.6]) P.push({ p: [x, 0.682, z], s: [0.1, 0.024, 0.1], c: '#d9a514' })
  return P
}

/** n：已经放进去几只电芯；wiring：接法；load：接没接负载；amps：负载电流；hot：电缆烧红的程度 0–1 */
export function Rig3({ n = 200, wiring = 's2p', load = false, amps = 0, hot = 0 }: { n?: number; wiring?: Wiring; load?: boolean; amps?: number; hot?: number }) {
  const stand = useMemo(() => mergeParts(standParts()), [])
  const slots = useRef<THREE.InstancedMesh>(null), cells = useRef<THREE.InstancedMesh>(null), caps = useRef<THREE.InstancedMesh>(null), pos = useRef<THREE.InstancedMesh>(null), neg = useRef<THREE.InstancedMesh>(null), bars = useRef<THREE.InstancedMesh>(null)
  const { w, h, t, post } = CELL_BOX, y0 = R3.top + 0.022
  useLayoutEffect(() => {
    const o = new THREE.Object3D(), put = (im: THREE.InstancedMesh | null, i: number, x: number, y: number, z: number, s: [number, number, number] = [1, 1, 1]) => { if (!im) return; o.position.set(x, y, z); o.scale.set(...s); o.updateMatrix(); im.setMatrixAt(i, o.matrix) }
    const hide = (im: THREE.InstancedMesh | null, i: number) => put(im, i, 0, -5, 0, [0, 0, 0])
    let b = 0
    for (let k = 0; k < 200; k++) {
      const [x, z] = cellAt(k)
      put(slots.current, k, x, y0 + 0.004, z)                               // 托盘底上的绝缘卡槽：电芯还没放时也看得出每个位置
      if (k >= Math.ceil(n)) { for (const im of [cells.current, caps.current, pos.current, neg.current]) hide(im, k); continue }
      const lift = Math.max(0, (k - (n - 8)) / 8) * 0.3                     // 最后放进去的几只还在往下落
      const flip = wiring === 's2p' && k % 2 ? -1 : 1                       // 串联时相邻两只正负极交错
      put(cells.current, k, x, y0 + h / 2 + lift, z); put(caps.current, k, x, y0 + h + lift, z)
      put(pos.current, k, x, y0 + h + 0.004 + lift, z + post * flip); put(neg.current, k, x, y0 + h + 0.004 + lift, z - post * flip)
      // 串联的短铜排：把这一只的负极和下一只的正极连起来
      if (wiring === 's2p' && k % 100 !== 99 && k + 1 < n - 8) {
        const [x1, z1] = cellAt(k + 1)
        if (z1 === z) put(bars.current, b++, (x + x1) / 2, y0 + h + 0.011, z - post * flip, [R3.pitch + 0.024, 1, 1])
        else put(bars.current, b++, x, y0 + h + 0.011, (z + z1) / 2 - post * flip, [0.024, 1, (R3.col) / 0.034])
      }
    }
    if (wiring === 'allp') for (let c = 0; c < 4; c++) for (const s of [-1, 1]) put(bars.current, b++, R3.x0 + 24.5 * R3.pitch, y0 + h + 0.011, (c - 1.5) * R3.col + s * post, [50 * R3.pitch, 1, 1])
    // 两端的汇流排：把两组（或各列）并在一起，引到托盘右端的高压接口
    if (wiring === 'allp') for (const s of [-1, 1]) put(bars.current, b++, R3.x0 - (s > 0 ? 0.045 : 0.08), y0 + h + 0.016, s * post, [0.024, 1.4, 3 * R3.col / 0.034 + 1])
    else if (n >= 200) for (const s of [-1, 1]) put(bars.current, b++, R3.x0 - (s > 0 ? 0.045 : 0.08), y0 + h + 0.016, s * R3.col / 2 - post, [0.024, 1.4, 2 * R3.col / 0.034 + 1])
    for (let i = b; i < 240; i++) hide(bars.current, i)
    for (const im of [slots.current, cells.current, caps.current, pos.current, neg.current, bars.current]) if (im) im.instanceMatrix.needsUpdate = true
  }, [n, wiring])   // eslint-disable-line react-hooks/exhaustive-deps
  const plate = makeText(['直流负载柜'], { w: 512, h: 96, bg: '#dfe3e5', fg: '#2a3740', size: 52 })
  const hx = 1.0, hy = y0 + 0.1
  return <group position={[ST.l3, 0, ZS]}>
    <mesh geometry={stand} castShadow receiveShadow><Painted rough={0.55} metal={0.4} /></mesh>
    {/* 托盘：底板、四周的挤出型材边框、列与列之间的横梁 */}
    <group position={[0, R3.top, 0]}>
      <RoundedBox args={[2.06, 0.022, 1.46]} radius={0.006} position={[0, 0.011, 0]} castShadow receiveShadow><Metal kind="aluminum" grain="brushed" rough={0.45} /></RoundedBox>
      {[-1, 1].map(s => <RoundedBox key={s} args={[2.06, 0.13, 0.04]} radius={0.008} position={[0, 0.065, s * 0.71]} castShadow><Metal kind="aluminum" grain="brushed" /></RoundedBox>)}
      {[-1, 1].map(s => <RoundedBox key={s} args={[0.04, 0.13, 1.38]} radius={0.008} position={[s * 1.01, 0.065, 0]} castShadow><Metal kind="aluminum" grain="brushed" /></RoundedBox>)}
      {[-1, 0, 1].map(c => <mesh key={c} position={[0, 0.06, c * R3.col]}><boxGeometry args={[1.96, 0.08, 0.012]} /><Metal kind="aluminum" grain="brushed" rough={0.5} /></mesh>)}
      {[-1, 1].flatMap(sx => [-0.5, 0, 0.5].map(z => <mesh key={`${sx}${z}`} position={[sx * 1.045, 0.03, z]}><boxGeometry args={[0.05, 0.03, 0.09]} /><Metal kind="aluminum" grain="cast" /></mesh>))}
      {/* 高压接口 */}
      <RoundedBox args={[0.09, 0.09, 0.2]} radius={0.012} position={[hx, 0.12, 0]}><meshStandardMaterial color={COL.hv} roughness={0.5} /></RoundedBox>
    </group>
    <instancedMesh ref={slots} args={[undefined, undefined, 200]} frustumCulled={false} receiveShadow><boxGeometry args={[t - 0.01, 0.01, w + 0.008]} /><meshStandardMaterial color="#454c53" roughness={0.6} /></instancedMesh>
    <instancedMesh ref={cells} args={[undefined, undefined, 200]} frustumCulled={false} castShadow><boxGeometry args={[t - 0.003, h, w]} /><meshPhysicalMaterial color="#2b62b0" roughness={0.35} clearcoat={0.6} /></instancedMesh>
    <instancedMesh ref={caps} args={[undefined, undefined, 200]} frustumCulled={false}><boxGeometry args={[t - 0.005, 0.004, w - 0.004]} /><Metal kind="aluminum" grain="brushed" /></instancedMesh>
    <instancedMesh ref={pos} args={[undefined, undefined, 200]} frustumCulled={false}><cylinderGeometry args={[0.012, 0.012, 0.008, 12]} /><meshStandardMaterial color="#d8402f" roughness={0.5} /></instancedMesh>
    <instancedMesh ref={neg} args={[undefined, undefined, 200]} frustumCulled={false}><cylinderGeometry args={[0.012, 0.012, 0.008, 12]} /><meshStandardMaterial color="#1b1e22" roughness={0.5} /></instancedMesh>
    <instancedMesh ref={bars} args={[undefined, undefined, 240]} frustumCulled={false}><boxGeometry args={[1, 0.005, 0.034]} /><Metal kind="copper" grain="brushed" /></instancedMesh>
    {/* 负载柜和两根高压电缆 */}
    <group position={[R3.load, 0, -0.1]}>
      <RoundedBox args={[0.62, 1.15, 0.5]} radius={0.02} position={[0, 0.6, 0]} castShadow receiveShadow><meshPhysicalMaterial color="#aeb5b9" roughness={0.45} clearcoat={0.3} /></RoundedBox>
      <mesh position={[0, 0.02, 0]}><boxGeometry args={[0.56, 0.04, 0.44]} /><meshStandardMaterial color="#2b3238" roughness={0.8} /></mesh>
      <mesh position={[0, 1.176, 0]} rotation-x={-Math.PI / 2}><planeGeometry args={[0.5, 0.36]} /><meshStandardMaterial color="#2b3238" roughness={0.6} /></mesh>
      <Screen lines={load ? [['74 kW'], [`${fx(amps)} A`, '#ffd34d']] : [['负载断开', '#8a949b']]} w={0.4} h={0.22} size={load ? 62 : 48} position={[0, 0.9, 0.252]} />
      <mesh position={[0, 0.7, 0.252]}><planeGeometry args={[0.4, 0.075]} /><meshStandardMaterial map={plate} roughness={0.5} /></mesh>
      {[0.5, 0.4, 0.3, 0.2].map(y => <mesh key={y} position={[0, y, 0.252]}><planeGeometry args={[0.42, 0.03]} /><meshStandardMaterial color="#2b3238" roughness={0.6} /></mesh>)}
    </group>
    {load && [-0.06, 0.06].map(dz => <Cable key={dz} pts={[[hx + 0.05, hy, dz], [hx + 0.24, hy + 0.02, dz], [hx + 0.42, 0.45, dz - 0.03], [R3.load - 0.36, 0.3, dz - 0.06], [R3.load - 0.3, 0.42, dz - 0.08]]} r={0.016} color={COL.hv} hot={hot * 2.2} />)}
  </group>
}
