// 闭合电路实验室的大场景：一家电动自行车维修店后面的电池检测间。长方形的屋子，水泥自流平地面；北墙一长排防静电工作台，
// 自西向东分五格（电池架、负载台、电子负载、伏安法台、万用表台）；西头举升架上架着一辆电动自行车，东头是充电柜和线材架；
// 南墙整面朝镜头剖开。整个实验室只有这一个世界，换课时画布不重建，镜头沿工作台飞过去。
import { useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { LabStage, Metal, Painted, mergeParts, useConcrete, type Label, type Part } from '@/lab-kit'
import { Cable } from './fx'
import { LeadBattery, PackBox, Post } from './gear'
import { BENCH, CAB, ROOM, SPOT, ST, WIRE_T, type SpotKey } from './layout'
import { makeFloor, makeHazard, makeMat, makePegboard, makeText, makeWall, makeWindows, rep } from './mats'
import type { V3 } from './physics'
import { IDLE } from './idle'

/** 每一课交给世界的要求：现在在哪一处（那一处的器材由这一课自己画）、工作灯照哪 */
export interface Want { cur: SpotKey; light: V3; aim: V3 }
export function Place({ at, labels, children = null }: { at: SpotKey; labels: Label[]; children?: ReactNode }) {
  const v = SPOT[at]
  const w = useMemo<Want>(() => ({ cur: at, light: v.light, aim: v.target.toArray() as V3 }), [at, v])
  return <LabStage<Want> labels={labels} target={v.target} span={v.span} view={v.view} sky={false} backdrop="#0c0f12" studio env={0.6} sun={0.35} fog={at === 'q' ? [14, 40] : [7, 26]} bloom={0.45} world={w}>{children}</LabStage>
}

const box = (x: number, y0: number, z: number, w: number, h: number, d: number, c: string, r?: V3): Part => ({ p: [x, y0 + h / 2, z], s: [w, h, d], c, r })
const cyl = (x: number, y0: number, z: number, r: number, h: number, c: string, rot?: V3): Part => ({ p: [x, y0 + h / 2, z], s: [r, h, 0], c, cyl: true, r: rot })

/** 工作台的钢架：方管腿、横撑、台下的抽屉柜，台面上方的层板立柱和层板 */
function benchParts() {
  const P: Part[] = [], { x0, x1, zf, zb, top } = BENCH, steel = '#3d4c58', zc = (zf + zb) / 2
  for (let x = x0 + 0.05; x <= x1 - 0.04; x += (x1 - x0 - 0.1) / 5) {
    for (const z of [zf + 0.05, zb + 0.05]) P.push(box(x, 0, z, 0.05, top - 0.04, 0.05, steel), box(x, 0, z, 0.08, 0.02, 0.08, '#20262b'))
    P.push(box(x, 0.12, zc + 0.03, 0.04, 0.04, zb - zf - 0.1, steel))
    // 台面上方的立柱（分格用）
    P.push(box(x, top, zb + 0.06, 0.04, 1.42, 0.04, '#59646d'))
  }
  P.push(box((x0 + x1) / 2, 0.12, zf + 0.05, x1 - x0, 0.04, 0.04, steel), box((x0 + x1) / 2, top - 0.08, zf + 0.03, x1 - x0, 0.04, 0.03, steel))
  // 台下的抽屉柜：每格一组，灰蓝色，带拉手
  for (const x of [ST.l1, ST.l2, ST.l3, ST.l4, ST.l7]) {
    P.push(box(x + 0.42, 0.16, zc + 0.02, 0.5, 0.68, 0.62, '#6f8696'))
    for (let k = 0; k < 4; k++) P.push(box(x + 0.42, 0.2 + k * 0.165, zf - 0.008, 0.46, 0.15, 0.012, '#7f97a7'), box(x + 0.42, 0.25 + k * 0.165, zf + 0.0, 0.16, 0.014, 0.02, '#c9d0d4'))
  }
  // 层板：两层，下层一排排零件盒（开口朝外），上层放仪器的纸箱和工具箱
  for (const y of [top + 1.0, top + 1.36]) P.push(box((x0 + x1) / 2, y, zb + 0.16, x1 - x0, 0.025, 0.3, '#8b969d'))
  for (let x = x0 + 0.12; x < x1 - 0.1; x += 0.17) {
    const k = Math.round((x - x0) / 0.17)
    const c = k % 7 === 3 ? '#b8892d' : k % 3 ? '#3f6f9a' : '#55616b'
    P.push(box(x, top + 1.025, zb + 0.2, 0.15, 0.11, 0.22, c), box(x, top + 1.025, zb + 0.312, 0.15, 0.06, 0.004, c), box(x, top + 1.09, zb + 0.312, 0.06, 0.016, 0.003, '#f2f2ee'))
  }
  for (let x = x0 + 0.35; x < x1 - 0.3; x += 0.62) {
    const k = Math.round((x - x0) / 0.62) % 3
    P.push(box(x, top + 1.385, zb + 0.16, k === 1 ? 0.34 : 0.42, k === 1 ? 0.2 : 0.26, 0.26, k === 1 ? '#a53a2c' : '#b39a74'))
    if (k !== 1) P.push(box(x, top + 1.385 + 0.26, zb + 0.16, 0.43, 0.005, 0.04, '#d8c9a8'))
  }
  // 台面后沿的插座条
  P.push(box((x0 + x1) / 2, top, zb + 0.03, x1 - x0 - 0.1, 0.05, 0.05, '#e9ecec'))
  for (let x = x0 + 0.25; x < x1 - 0.1; x += 0.28) P.push(box(x, top + 0.01, zb + 0.056, 0.05, 0.03, 0.004, '#3a3f44'))
  return P
}
/** 屋里的其他东西：踢脚线、墙上的线槽、东墙的线材架、地上的电池周转箱 */
function roomParts() {
  const P: Part[] = [], R = ROOM
  P.push(box((R.x0 + R.x1) / 2, 0, R.z0 + 0.01, R.x1 - R.x0, 0.1, 0.02, '#4a5257'), box(R.x0 + 0.01, 0, (R.z0 + R.z1) / 2, 0.02, 0.1, R.z1 - R.z0, '#4a5257'), box(R.x1 - 0.01, 0, (R.z0 + R.z1) / 2, 0.02, 0.1, R.z1 - R.z0, '#4a5257'))
  P.push(box((R.x0 + R.x1) / 2, 2.62, R.z0 + 0.04, R.x1 - R.x0, 0.08, 0.06, '#d9dcdc'))
  // 东墙的线材架：两根立柱、几根挂杆
  const x = R.x1 - 0.2
  for (const z of [-1.2, 0.8]) P.push(box(x, 0, z, 0.05, 1.9, 0.05, '#59646d'))
  for (const y of [0.7, 1.15, 1.6]) P.push(cyl(x - 0.06, y, -0.2, 0.012, 2.0, '#9aa3a8', [Math.PI / 2, 0, 0]))
  // 南边地上：一摞电池周转箱
  for (const [bx, bz, n] of [[2.2, 1.6, 3], [2.75, 1.7, 2], [3.4, 1.4, 1]] as [number, number, number][]) for (let k = 0; k < n; k++) P.push(box(bx, k * 0.27, bz, 0.5, 0.26, 0.36, k % 2 ? '#2f6fb0' : '#245a91'))
  return P
}

/** 跟着这一课走的工作灯：从器材左前上方照下来 */
function Key({ at, aim }: { at: V3; aim: V3 }) {
  const light = useRef<THREE.SpotLight>(null), target = useMemo(() => new THREE.Object3D(), [])
  const cur = useRef(new THREE.Vector3(...at)), look = useRef(new THREE.Vector3(...aim))
  useFrame((_, d) => {
    const l = light.current; if (!l) return
    const k = 1 - Math.exp(-Math.min(d, 1 / 30) / 0.5)
    cur.current.lerp(new THREE.Vector3(...at), k); look.current.lerp(new THREE.Vector3(...aim), k)
    l.position.copy(cur.current); target.position.copy(look.current); target.updateMatrixWorld()
  })
  return <><primitive object={target} /><spotLight ref={light} target={target} angle={0.55} penumbra={0.9} intensity={16} distance={9} decay={1.4} color="#fff3e2" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0002} shadow-normalBias={0.008} /></>
}

/** 东头的充电柜：多格钢柜，每格一扇带小窗的门、一只指示灯；中间一格开着门，里面是串联着的电池组 */
export function Cabinet({ open = false, children }: { open?: boolean; children?: ReactNode }) {
  const W = 1.1, H = 1.9, D = 0.5, cols = 2, rows = 4
  return <group position={[CAB.x, 0, CAB.z]}>
    <RoundedBox args={[W, H, D]} radius={0.01} position={[0, H / 2, 0]} castShadow receiveShadow><meshStandardMaterial color="#c3cbd0" roughness={0.45} metalness={0.35} /></RoundedBox>
    {Array.from({ length: cols * rows }, (_, i) => {
      const c = i % cols, r = Math.floor(i / cols), x = -W / 4 + c * W / 2, y = 0.28 + r * 0.42, isOpen = open && i === 2
      return <group key={i} position={[x, y, D / 2]}>
        {/* 格子里面（深色） */}
        <mesh position={[0, 0.17, -0.005]}><planeGeometry args={[0.5, 0.38]} /><meshStandardMaterial color="#1a1d20" roughness={0.8} /></mesh>
        <group position={[-0.25, 0, 0]} rotation-y={isOpen ? -1.9 : 0}>
          <RoundedBox args={[0.5, 0.38, 0.016]} radius={0.004} position={[0.25, 0.17, 0.008]} castShadow><meshStandardMaterial color="#d3d9dd" roughness={0.42} metalness={0.4} /></RoundedBox>
          <mesh position={[0.25, 0.22, 0.017]}><planeGeometry args={[0.28, 0.14]} /><meshPhysicalMaterial color="#2a3a44" roughness={0.1} metalness={0.2} transparent opacity={0.85} /></mesh>
          <mesh position={[0.44, 0.17, 0.02]}><boxGeometry args={[0.014, 0.08, 0.014]} /><Metal kind="stainless" /></mesh>
          <mesh position={[0.1, 0.06, 0.017]}><circleGeometry args={[0.008, 16]} /><meshBasicMaterial color={i % 3 === 1 ? '#ffb020' : '#35e07a'} toneMapped={false} /></mesh>
        </group>
      </group>
    })}
    <mesh position={[0, H + 0.001, 0]} rotation-x={-Math.PI / 2}><planeGeometry args={[W - 0.02, D - 0.02]} /><meshStandardMaterial color="#aeb7bd" roughness={0.5} /></mesh>
    <mesh position={[0, H - 0.08, D / 2 + 0.002]}><planeGeometry args={[0.6, 0.09]} /><meshBasicMaterial map={makeText(['电池充电柜'], { w: 512, h: 76, bg: '#0b8277', fg: '#ffffff', size: 48, weight: 700 })} /></mesh>
    {children}
  </group>
}

/** 线材架旁的小台：台面上一只夹具，粗细两根铜线；架上挂着几卷线 */
export function WireTable({ children }: { children?: ReactNode }) {
  const { x, z, top } = WIRE_T
  return <group position={[x, 0, z]}>
    <RoundedBox args={[0.9, 0.04, 0.6]} radius={0.008} position={[0, top - 0.02, 0]} castShadow receiveShadow><meshStandardMaterial map={rep(makeMat(), 1, 1)} roughness={0.75} /></RoundedBox>
    {[-1, 1].flatMap(sx => [-1, 1].map(sz => <mesh key={`${sx}${sz}`} position={[sx * 0.4, (top - 0.04) / 2, sz * 0.26]} castShadow><boxGeometry args={[0.04, top - 0.04, 0.04]} /><meshStandardMaterial color="#3d4c58" roughness={0.5} metalness={0.4} /></mesh>))}
    {/* 架上挂着的几卷线 */}
    {[[0.7, '#c8302a', 0.016], [1.15, '#1d1f22', 0.012], [1.15, '#c8302a', 0.01], [1.6, '#1d1f22', 0.02]].map(([y, c, r], i) => <mesh key={i} position={[0.8, (y as number) - 0.1, -0.85 + i * 0.22]} rotation-y={Math.PI / 2}><torusGeometry args={[0.1, r as number, 12, 40]} /><meshStandardMaterial color={c as string} roughness={0.45} /></mesh>)}
    {children}
  </group>
}

export function World({ cur = 'l1', light = [0, 3, 0], aim = [0, 1, -2.8] }: Partial<Want>) {
  const [cd, cn, cr] = useConcrete(10, 4)
  const R = ROOM, rw = R.x1 - R.x0, rd = R.z1 - R.z0, rx = (R.x0 + R.x1) / 2, rz = (R.z0 + R.z1) / 2
  const tex = useMemo(() => ({
    floor: rep(makeFloor(), rw / 3, rd / 3), mat: rep(makeMat(), (BENCH.x1 - BENCH.x0) / 1.2, 1), wall: rep(makeWall('#dcdfdb'), rw / 3, 1), wallLow: rep(makeWall('#7f979b'), rw / 3, 0.4), side: rep(makeWall('#dcdfdb'), rd / 3, 1), sideLow: rep(makeWall('#7f979b'), rd / 3, 0.4),
    peg: rep(makePegboard(), (BENCH.x1 - BENCH.x0) / 0.5, 0.52 / 0.5), haz: rep(makeHazard(), 6, 1), win: rep(makeWindows(), 6, 1),
    sign: makeText(['电池检测间'], { w: 512, h: 112, bg: '#0b8277', fg: '#ffffff', size: 64 }),
    rule: makeText(['检测前先断电 · 电池两极不能短接'], { w: 1024, h: 96, bg: '#f3f1ea', fg: '#9b2b20', size: 52, weight: 700 }),
  }), [rw, rd])
  const geo = useMemo(() => ({ bench: mergeParts(benchParts()), room: mergeParts(roomParts()) }), [])
  const { x0, x1, zf, zb, top } = BENCH, bw = x1 - x0, bx = (x0 + x1) / 2, bz = (zf + zb) / 2
  return (
    <group>
      <hemisphereLight args={['#e3e9f0', '#2e2c28', 0.32]} />
      <Key at={light} aim={aim} />
      {/* 外面的店面地坪（暗处），和检测间的自流平地面 */}
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.01, 0]} receiveShadow><planeGeometry args={[80, 80]} /><meshStandardMaterial map={cd} normalMap={cn} roughnessMap={cr} color="#3b3d3c" /></mesh>
      <mesh rotation-x={-Math.PI / 2} position={[rx, 0.002, rz]} receiveShadow><planeGeometry args={[rw, rd]} /><meshPhysicalMaterial map={tex.floor} color="#a9aca8" roughness={0.38} clearcoat={0.45} clearcoatRoughness={0.35} /></mesh>
      {/* 剖开的南面：地面边上一道黄黑警示线 */}
      <mesh rotation-x={-Math.PI / 2} position={[rx, 0.004, R.z1 - 0.06]}><planeGeometry args={[rw, 0.1]} /><meshStandardMaterial map={tex.haz} roughness={0.6} /></mesh>
      {/* 北墙：下半截墙裙、上半截白墙、一排高窗；东西两面墙 */}
      <mesh position={[rx, R.h / 2, R.z0 - 0.06]} receiveShadow><boxGeometry args={[rw + 0.24, R.h, 0.12]} /><meshStandardMaterial map={tex.wall} roughness={0.9} /></mesh>
      <mesh position={[rx, 0.6, R.z0 + 0.002]}><planeGeometry args={[rw, 1.2]} /><meshStandardMaterial map={tex.wallLow} roughness={0.7} /></mesh>
      <mesh position={[rx + 1, 2.55, R.z0 + 0.003]}><planeGeometry args={[9, 0.6]} /><meshStandardMaterial map={tex.win} roughness={0.3} emissive="#dfe9f0" emissiveIntensity={0.35} emissiveMap={tex.win} /></mesh>
      {[R.x0, R.x1].map((x, i) => <group key={x}>
        <mesh position={[x + (i ? 0.06 : -0.06), R.h / 2, rz]} receiveShadow><boxGeometry args={[0.12, R.h, rd]} /><meshStandardMaterial map={tex.side} roughness={0.9} /></mesh>
        <mesh position={[x + (i ? -0.002 : 0.002), 0.6, rz]} rotation-y={i ? -Math.PI / 2 : Math.PI / 2}><planeGeometry args={[rd, 1.2]} /><meshStandardMaterial map={tex.sideLow} roughness={0.7} /></mesh>
      </group>)}
      {/* 墙的剖面：顶上一道深色的截面 */}
      <mesh position={[rx, R.h + 0.01, R.z0 - 0.06]}><boxGeometry args={[rw + 0.26, 0.02, 0.13]} /><meshBasicMaterial color="#2a2d30" /></mesh>
      <mesh position={[R.x0 + 1.2, 2.9, R.z0 + 0.01]}><planeGeometry args={[1.0, 0.22]} /><meshStandardMaterial map={tex.sign} roughness={0.6} /></mesh>
      <mesh position={[bx, 2.08, R.z0 + 0.012]}><planeGeometry args={[2.4, 0.22]} /><meshStandardMaterial map={tex.rule} roughness={0.6} /></mesh>
      {/* 工作台：钢架、台面（木芯外包防静电台垫）、前沿的铝压条；台面后面的洞洞板 */}
      <mesh geometry={geo.bench} castShadow receiveShadow><Painted rough={0.5} metal={0.35} /></mesh>
      <RoundedBox args={[bw, 0.04, zf - zb]} radius={0.006} position={[bx, top - 0.02, bz]} castShadow receiveShadow><meshStandardMaterial map={tex.mat} roughness={0.78} /></RoundedBox>
      <mesh position={[bx, top - 0.02, zf + 0.002]}><boxGeometry args={[bw, 0.044, 0.006]} /><Metal kind="aluminum" grain="brushed" /></mesh>
      <mesh position={[bx, top + 0.33, R.z0 + 0.012]}><planeGeometry args={[bw, 0.52]} /><meshStandardMaterial map={tex.peg} color="#9aa19f" roughness={0.8} /></mesh>
      <mesh geometry={geo.room} castShadow receiveShadow><Painted rough={0.55} metal={0.25} /></mesh>
      {/* 层板下的一条条灯管 */}
      {[ST.l1, ST.l2, ST.l3, ST.l4, ST.l7].map(x => <group key={x}>
        <mesh position={[x + 0.05, top + 0.98, zb + 0.28]}><boxGeometry args={[1.1, 0.02, 0.05]} /><meshStandardMaterial color="#e9ecec" roughness={0.4} /></mesh>
        <mesh position={[x + 0.05, top + 0.968, zb + 0.28]} rotation-x={Math.PI / 2}><planeGeometry args={[1.05, 0.03]} /><meshBasicMaterial color="#fff8ec" toneMapped={false} side={THREE.DoubleSide} /></mesh>
        <pointLight position={[x + 0.05, top + 0.85, zb + 0.45]} intensity={1.1} distance={1.9} decay={1.5} color="#fff3e2" />
      </group>)}
      {/* 屋顶吊下来的灯：屋子是剖开的，不画屋顶，只画灯 */}
      {[-5, -1.5, 2, 5.5].map(x => <group key={x} position={[x, R.h - 0.1, -0.6]}>
        <mesh position={[0, 0.3, 0]}><cylinderGeometry args={[0.004, 0.004, 0.6, 6]} /><meshStandardMaterial color="#222" /></mesh>
        <mesh><boxGeometry args={[1.2, 0.05, 0.16]} /><meshStandardMaterial color="#e9ecec" roughness={0.4} metalness={0.3} /></mesh>
        <mesh position={[0, -0.027, 0]} rotation-x={Math.PI / 2}><planeGeometry args={[1.15, 0.12]} /><meshBasicMaterial color="#fffaf0" toneMapped={false} side={THREE.DoubleSide} /></mesh>
        <pointLight position={[0, -0.3, 0]} intensity={2.2} distance={5} decay={1.4} color="#f4f7ff" />
      </group>)}
      {/* 南边地上的一辆待修的车（只露出轮廓）和周转箱上的两只旧电池 */}
      <group position={[2.75, 0.54, 1.7]} rotation-y={0.3}><LeadBattery kind="old" /></group>
      <group position={[3.4, 0.27, 1.4]} rotation-y={-0.4}><PackBox /></group>
      <SpareScooter />
      {/* 充电柜到墙上插座的电缆 */}
      <Cable pts={[[CAB.x - 0.4, 1.9, CAB.z - 0.1], [CAB.x - 0.45, 2.1, CAB.z - 0.2], [CAB.x - 0.55, 2.5, R.z0 + 0.06], [CAB.x - 0.8, 2.6, R.z0 + 0.06]]} r={0.012} color="#2a2c2f" />
      <group position={[CAB.x - 0.8, 2.55, R.z0 + 0.03]} rotation-x={Math.PI / 2}><Post color="#e9ecec" h={0.03} r={0.03} /></group>
      {/* 各课的器材：当前这一课自己画，别的按静止的样子画 */}
      {(Object.keys(IDLE) as (keyof typeof IDLE)[]).filter(k => !IDLE[k]!.hide.includes(cur)).map(k => <group key={k}>{IDLE[k]!.draw()}</group>)}
    </group>
  )
}

/** 南边地上一辆待修的电动车：只做大轮廓（车身、两只轮、车把），检测时不进画面 */
function SpareScooter() {
  return <group position={[0.4, 0, 1.6]} rotation-y={-0.25}>
    {[-0.62, 0.6].map(x => <mesh key={x} position={[x, 0.21, 0]} castShadow><torusGeometry args={[0.18, 0.035, 14, 40]} /><meshStandardMaterial color="#1a1b1d" roughness={0.85} /></mesh>)}
    <RoundedBox args={[0.6, 0.05, 0.3]} radius={0.018} position={[-0.06, 0.3, 0]} castShadow><meshPhysicalMaterial color="#2b3136" roughness={0.35} clearcoat={0.7} /></RoundedBox>
    <RoundedBox args={[0.62, 0.32, 0.3]} radius={0.06} position={[0.45, 0.52, 0]} castShadow><meshPhysicalMaterial color="#8a2b2b" roughness={0.32} clearcoat={0.8} /></RoundedBox>
    <RoundedBox args={[0.56, 0.08, 0.28]} radius={0.035} position={[0.45, 0.71, 0]} castShadow><meshStandardMaterial color="#15171a" roughness={0.7} /></RoundedBox>
    <mesh position={[-0.5, 0.62, 0]} rotation-z={-0.28} castShadow><cylinderGeometry args={[0.03, 0.03, 0.7, 16]} /><meshPhysicalMaterial color="#8a2b2b" roughness={0.32} clearcoat={0.8} /></mesh>
    <mesh position={[-0.42, 0.98, 0]} rotation-x={Math.PI / 2} castShadow><cylinderGeometry args={[0.012, 0.012, 0.62, 12]} /><Metal kind="steel" /></mesh>
  </group>
}
