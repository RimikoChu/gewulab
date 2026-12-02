// 第 1 课的器材：西头来料区的三层重型料架，20 只蓝色周转箱（朝镜头的一面是透明板，100 件销子端面朝外排成 10 × 10），
// 料架东边一张取样台，台上一只取样盘和一条数轴（10.000–10.015 mm）。
import { useMemo } from 'react'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Metal, Painted, mergeParts, type Part } from '@/lab-kit'
import { makePlastic, makeTag } from './mats'
import { Pins, type PinPose } from './pin'
import { population, type Pin as PinData } from './physics'
import { POS } from './spots'

export const RX = POS.rack.x, RZ = POS.rack.z
/** 三层的箱底高度（最上层在前） */
const LEVEL_Y = [1.72, 0.94, 0.16]
const BOX = { w: 0.4, h: 0.34, d: 0.5, pitch: 0.43 }
const FRONT = RZ + BOX.d / 2
/** 第 b 号箱（1–20）的位置：最上层 1–7，中层 8–14，下层 15–20，从西往东 */
export function boxAt(b: number) {
  const k = b - 1, L = Math.floor(k / 7), s = k % 7
  return { x: RX + (s - 3) * BOX.pitch, y: LEVEL_Y[L], z: RZ }
}
/** 第 id 件在箱里的位置：10 × 10 端面朝外 */
export function pinInBox(id: number): [number, number, number] {
  const b = boxAt(Math.ceil(id / 100)), j = (id - 1) % 100, row = Math.floor(j / 10), col = j % 10
  return [b.x + (col - 4.5) * 0.033, b.y + 0.035 + row * 0.03, FRONT - 0.05]
}
/** 取样台：料架东边，台上前面一只斜放的取样盘，后面立一块数轴板 */
export const TABLE = { x: RX + 2.3, z: RZ + 0.35, h: 0.86 }
/** 数轴板：10.000–10.015 mm，横杆长 0.84 m；珠子穿在横杆上 */
export const AXIS = { x0: TABLE.x - 0.42, x1: TABLE.x + 0.42, y: TABLE.h + 0.5, z: TABLE.z - 0.17, lo: 10.0, hi: 10.015 }
export const axisX = (d: number) => AXIS.x0 + (d - AXIS.lo) / (AXIS.hi - AXIS.lo) * (AXIS.x1 - AXIS.x0)
/** 取样盘：前低后高斜放 35°，盘里 10 × 10 横躺着 */
const TILT = 0.6, TRAY = { x: TABLE.x, y: TABLE.h + 0.16, z: TABLE.z + 0.1 }
export const inTray = (k: number): [number, number, number] => {
  const u = (k % 10 - 4.5) * 0.036, v = (Math.floor(k / 10) - 4.5) * 0.031
  return [TRAY.x + u, TRAY.y + 0.02 * Math.cos(TILT) + v * Math.sin(TILT), TRAY.z + 0.02 * Math.sin(TILT) - v * Math.cos(TILT)]
}

function rackParts() {
  const P: Part[] = [], blue = '#2d5f9a', orange = '#e0752b', W = 7 * BOX.pitch + 0.16
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = RX + sx * W / 2, z = RZ + sz * 0.33
    P.push({ p: [x, 1.15, z], s: [0.08, 2.3, 0.07], c: blue }, { p: [x, 0.01, z], s: [0.16, 0.02, 0.14], c: '#3a3f44' })
  }
  // 侧面的斜撑
  for (const sx of [-1, 1]) for (let k = 0; k < 4; k++) { const y = 0.3 + k * 0.5; P.push({ p: [RX + sx * W / 2, y, RZ], s: [0.03, 0.03, 0.66], c: blue }, { p: [RX + sx * W / 2, y + 0.25, RZ], s: [0.025, 0.025, 0.78], c: blue, r: [Math.atan2(0.5, 0.66), 0, 0] }) }
  // 每层前后两根橙色横梁，梁上一块钢丝网层板
  for (const y of LEVEL_Y) for (const sz of [-1, 1]) P.push({ p: [RX, y - 0.07, RZ + sz * 0.33], s: [W, 0.12, 0.05], c: orange })
  for (const y of LEVEL_Y) for (let k = 0; k < 8; k++) P.push({ p: [RX, y - 0.012, RZ - 0.3 + k * 0.086], s: [W - 0.1, 0.008, 0.008], c: '#8b949a' })
  return P
}
/** 周转箱：底、后壁、两侧壁、上沿一圈加强筋。前面是透明板，另画 */
function boxParts() {
  const P: Part[] = [], c = '#2f6db5', d = '#275d9c', { w, h, d: D } = BOX
  for (let b = 1; b <= 20; b++) {
    const o = boxAt(b)
    P.push({ p: [o.x, o.y + 0.01, o.z], s: [w, 0.02, D], c }, { p: [o.x, o.y + h / 2, o.z - D / 2 + 0.008], s: [w, h, 0.016], c })
    for (const sx of [-1, 1]) { P.push({ p: [o.x + sx * (w / 2 - 0.008), o.y + h / 2, o.z], s: [0.016, h, D], c }); P.push({ p: [o.x + sx * (w / 2 + 0.004), o.y + h * 0.55, o.z], s: [0.01, 0.05, D * 0.5], c: d }) }
    P.push({ p: [o.x, o.y + h - 0.01, o.z - D / 2 + 0.02], s: [w + 0.012, 0.02, 0.04], c: d })
    for (const sx of [-1, 1]) P.push({ p: [o.x + sx * (w / 2 - 0.004), o.y + h - 0.01, o.z], s: [0.03, 0.02, D + 0.01], c: d })
    // 前面透明板的一圈框
    P.push({ p: [o.x, o.y + h - 0.012, o.z + D / 2], s: [w, 0.024, 0.02], c: d }, { p: [o.x, o.y + 0.012, o.z + D / 2], s: [w, 0.024, 0.02], c: d })
    // 箱里的托板（插销子的孔板）
    P.push({ p: [o.x, o.y + 0.03, o.z + 0.05], s: [w - 0.04, 0.01, D - 0.14], c: '#d8d6cf' })
  }
  return P
}

export interface RackState {
  /** 每件的颜色编号（下标是编号 − 1）：0 钢色，1 琥珀色（被抽到） */
  color: (id: number) => number
  /** 被点中的箱子 */
  sel: number | null
  onBox?: (b: number) => void
  /** 取样盘里的 100 件，已经进盘的件数；pick 是这 100 件 */
  tray: PinData[]; trayN: number
  /** 数轴上的珠子（平均直径，mm），总体平均的灰线（没有就是 null） */
  beads: { d: number; c: string }[]; popLine: number | null
}
export const RACK_IDLE: RackState = { color: () => 0, sel: null, tray: [], trayN: 0, beads: [], popLine: null }

export function RackSet({ s = RACK_IDLE }: { s?: RackState }) {
  const geo = useMemo(() => ({ rack: mergeParts(rackParts()), boxes: mergeParts(boxParts()) }), [])
  const tags = useMemo(() => Array.from({ length: 20 }, (_, i) => makeTag(`${i + 1} · ${i < 10 ? 'A' : i < 16 ? 'B' : 'C'}`)), [])
  const grain = useMemo(() => makePlastic(), [])
  const pop = population()
  const pose = (i: number, o: PinPose) => { const p = pinInBox(i + 1); o.c = s.color(i + 1); o.x = p[0]; o.y = p[1]; o.z = p[2] + (o.c === 1 ? 0.03 : 0); o.ax = 2; o.bad = Math.abs(pop[i].dev) > 60 }
  const trayPose = (k: number, o: PinPose) => { if (k >= s.trayN) { o.s = 0; return } const p = inTray(k); o.x = p[0]; o.y = p[1]; o.z = p[2]; o.ax = 0; o.c = 1; o.spin = 0; o.bad = Math.abs(s.tray[k].dev) > 60 }
  return (
    <group>
      <mesh geometry={geo.rack} castShadow receiveShadow><Painted rough={0.45} metal={0.35} /></mesh>
      <mesh geometry={geo.boxes} castShadow receiveShadow><meshStandardMaterial vertexColors roughness={0.55} roughnessMap={grain} metalness={0} /></mesh>
      <Pins n={2000} pose={pose} />
      {Array.from({ length: 20 }, (_, i) => {
        const o = boxAt(i + 1), on = s.sel === i + 1
        return <group key={i}>
          {/* 透明前板：点它选中这一箱 */}
          <mesh position={[o.x, o.y + BOX.h / 2, o.z + BOX.d / 2 + 0.004]} renderOrder={4} onClick={e => { e.stopPropagation(); s.onBox?.(i + 1) }}><planeGeometry args={[BOX.w - 0.01, BOX.h - 0.01]} /><meshPhysicalMaterial color={on ? '#ffd27a' : '#e6f1f6'} transparent opacity={on ? 0.28 : 0.12} roughness={0.06} depthWrite={false} envMapIntensity={1.5} /></mesh>
          <mesh position={[o.x - BOX.w / 2 + 0.065, o.y + BOX.h - 0.045, o.z + BOX.d / 2 + 0.012]}><planeGeometry args={[0.1, 0.05]} /><meshStandardMaterial map={tags[i]} roughness={0.7} /></mesh>
        </group>
      })}
      {/* 第 21 格空着：放一只空的周转箱，侧着 */}
      <RoundedBox args={[0.4, 0.2, 0.5]} radius={0.01} position={[RX + 3 * BOX.pitch, LEVEL_Y[2] + 0.1, RZ]} castShadow><meshStandardMaterial color="#2f6db5" roughness={0.6} /></RoundedBox>
      <SampleTable s={s} trayPose={trayPose} />
    </group>
  )
}

/** 取样台：钢腿、浅色台面；前面一只斜放的不锈钢取样盘，后面一块立着的数轴板（横杆上穿珠子） */
function SampleTable({ s, trayPose }: { s: RackState; trayPose: (k: number, o: PinPose) => void }) {
  const T = TABLE
  const board = useMemo(() => {
    const W = 1024, H = 360, c = document.createElement('canvas'); c.width = W; c.height = H
    const g = c.getContext('2d')!, px = (d: number) => 60 + (d - 10) / 0.015 * (W - 120)
    g.fillStyle = '#f5f4ef'; g.fillRect(0, 0, W, H)
    g.fillStyle = '#2a2e31'; g.font = '600 34px Geist, "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'center'
    for (let k = 0; k <= 15; k++) { const x = px(10 + k * 0.001), big = k % 5 === 0; g.fillRect(x - 1.5, 196, 3, big ? 46 : 26); if (big) g.fillText((10 + k * 0.001).toFixed(3), x, 290) }
    g.font = '500 30px "PingFang SC","Microsoft YaHei",sans-serif'; g.fillStyle = '#5b6166'; g.fillText('平均直径（mm）', W / 2, 340)
    g.font = '600 32px "PingFang SC","Microsoft YaHei",sans-serif'; g.textAlign = 'left'; g.fillStyle = '#2a2e31'; g.fillText('样本平均直径', 40, 58)
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t
  }, [])
  const bw = (AXIS.x1 - AXIS.x0) * 1024 / 904   // 贴图上 10.000 到 10.015 占 904 像素
  return <group>
    {[-1, 1].flatMap(sx => [-1, 1].map(sz => <mesh key={`${sx}${sz}`} position={[T.x + sx * 0.46, (T.h - 0.04) / 2, T.z + sz * 0.27]} castShadow><boxGeometry args={[0.05, T.h - 0.04, 0.05]} /><meshStandardMaterial color="#59626a" roughness={0.5} metalness={0.4} /></mesh>))}
    <mesh position={[T.x, 0.2, T.z]}><boxGeometry args={[0.92, 0.03, 0.54]} /><meshStandardMaterial color="#59626a" roughness={0.5} metalness={0.4} /></mesh>
    <RoundedBox args={[1.05, 0.04, 0.64]} radius={0.008} smoothness={2} position={[T.x, T.h - 0.02, T.z]} castShadow receiveShadow><meshStandardMaterial color="#e4e2dc" roughness={0.55} /></RoundedBox>
    {/* 斜放的取样盘和它的支架 */}
    <group position={[TRAY.x, TRAY.y, TRAY.z]} rotation-x={-TILT}>
      <RoundedBox args={[0.42, 0.024, 0.36]} radius={0.006} smoothness={2} castShadow receiveShadow><meshStandardMaterial color="#c3c8cb" roughness={0.5} metalness={0.3} /></RoundedBox>
      {[-1, 1].map(sx => <mesh key={sx} position={[sx * 0.205, 0.02, 0]}><boxGeometry args={[0.012, 0.03, 0.36]} /><meshStandardMaterial color="#c3c8cb" roughness={0.5} metalness={0.3} /></mesh>)}
      <mesh position={[0, 0.02, 0.175]}><boxGeometry args={[0.42, 0.03, 0.012]} /><meshStandardMaterial color="#c3c8cb" roughness={0.5} metalness={0.3} /></mesh>
    </group>
    <mesh position={[TRAY.x, T.h + 0.07, TRAY.z - 0.11]}><boxGeometry args={[0.3, 0.14, 0.03]} /><meshStandardMaterial color="#59626a" roughness={0.5} metalness={0.4} /></mesh>
    <Pins n={100} pose={trayPose} />
    {/* 数轴板：两根立柱撑着一块白板，横杆上穿珠子 */}
    {[-1, 1].map(sx => <mesh key={sx} position={[AXIS.x0 + (sx > 0 ? AXIS.x1 - AXIS.x0 : 0) + sx * 0.08, T.h + 0.33, AXIS.z - 0.02]} castShadow><boxGeometry args={[0.03, 0.66, 0.03]} /><meshStandardMaterial color="#59626a" roughness={0.5} metalness={0.4} /></mesh>)}
    <mesh position={[T.x, AXIS.y - 0.02, AXIS.z - 0.012]} castShadow receiveShadow><boxGeometry args={[bw + 0.04, 0.36, 0.012]} /><meshStandardMaterial color="#c9ccc8" roughness={0.5} /></mesh>
    <mesh position={[T.x, AXIS.y - 0.02, AXIS.z - 0.005]}><planeGeometry args={[bw, 0.34]} /><meshStandardMaterial map={board} roughness={0.7} /></mesh>
    <mesh position={[T.x, AXIS.y + 0.0, AXIS.z + 0.02]} rotation-z={Math.PI / 2} castShadow><cylinderGeometry args={[0.004, 0.004, AXIS.x1 - AXIS.x0 + 0.06, 10]} /><Metal kind="chrome" /></mesh>
    {s.beads.map((b, i) => <mesh key={i} position={[axisX(b.d), AXIS.y, AXIS.z + 0.02]} castShadow><sphereGeometry args={[0.016, 24, 16]} /><meshStandardMaterial color={b.c} roughness={0.3} emissive={b.c} emissiveIntensity={0.3} /></mesh>)}
    {s.popLine !== null && <mesh position={[axisX(s.popLine), AXIS.y - 0.02, AXIS.z + 0.004]}><boxGeometry args={[0.006, 0.3, 0.004]} /><meshBasicMaterial color="#6b7378" /></mesh>}
  </group>
}
