// 第 4 课的器材：车间中部的包装抽检台。一条窄皮带把装着 10 件的小料盒送到抽检台上，10 件依次过通止规，
// 台前一排 10 盏小灯亮绿或亮红；台后一排 11 只料盒仓（0–10 号），料盒按“盒里的次品数”落进对应的仓，两只并排一层层往上码。
// 每只仓旁边一根青色标杆是理论上的盒数 200 × P(X = k)。
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Metal, Painted, mergeParts, type Part } from '@/lab-kit'
import { makeTag, NUM } from './mats'
import { Pins, Pin, PIN_D, type PinPose } from './pin'
import { POS } from './spots'

const CX = POS.check.x, CZ = POS.check.z
/** 料盒仓：11 只，每只内宽 0.31 m，底在 STAND 高；料盒 0.15 × 0.024 × 0.1，一层两只 */
export const COL = { w: 0.33, n: 11, base: 0.98, h: 1.32, z: CZ - 0.25 }
export const colX = (k: number) => CX + (k - 5) * COL.w
export const BOX = { w: 0.15, h: 0.024, d: 0.1 }
/** 第 k 号仓里第 j 只料盒的位置 */
export const stackAt = (k: number, j: number): [number, number, number] => [colX(k) + (j % 2 ? 0.078 : -0.078), COL.base + BOX.h / 2 + Math.floor(j / 2) * BOX.h, COL.z]
/** 标杆的高度：每盒对应半层（两只一层） */
export const rodH = (boxes: number) => boxes * BOX.h / 2
/** 抽检台：台面中心、高度 */
export const DESK = { x: CX - 0.25, z: CZ + 0.45, h: 0.84 }
const BELT = { x0: CX - 2.3, x1: DESK.x - 0.35, y: 0.8, z: DESK.z - 0.05 }
/** 台上正在检的那一盒、10 盏灯 */
export const ON_DESK: [number, number, number] = [DESK.x - 0.12, DESK.h + BOX.h / 2, DESK.z - 0.05]
export const LAMP = (i: number): [number, number, number] => [DESK.x - 0.27 + i * 0.06, DESK.h + 0.09, DESK.z + 0.24]

function frameParts() {
  const P: Part[] = [], steel = '#4d5a63'
  // 料盒仓的钢架：底座、每只仓两侧的立柱、顶梁
  P.push({ p: [CX, COL.base - 0.04, COL.z], s: [COL.w * COL.n + 0.06, 0.08, 0.2], c: steel })
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.push({ p: [CX + sx * (COL.w * COL.n / 2 - 0.05), (COL.base - 0.08) / 2, COL.z + sz * 0.08], s: [0.06, COL.base - 0.08, 0.06], c: steel })
  P.push({ p: [CX, 0.2, COL.z], s: [COL.w * COL.n - 0.1, 0.05, 0.05], c: steel })
  for (let k = 0; k <= COL.n; k++) P.push({ p: [CX + (k - COL.n / 2) * COL.w, COL.base + COL.h / 2, COL.z - 0.06], s: [0.016, COL.h, 0.016], c: '#8e979c' })
  P.push({ p: [CX, COL.base + COL.h + 0.02, COL.z - 0.06], s: [COL.w * COL.n + 0.04, 0.04, 0.04], c: steel })
  // 抽检台：钢腿、台面在下面另画
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.push({ p: [DESK.x + sx * 0.4, (DESK.h - 0.04) / 2, DESK.z + sz * 0.24], s: [0.05, DESK.h - 0.04, 0.05], c: steel })
  P.push({ p: [DESK.x, 0.22, DESK.z], s: [0.8, 0.03, 0.5], c: steel })
  // 皮带机：两侧槽钢、支腿
  for (const sz of [-1, 1]) P.push({ p: [(BELT.x0 + BELT.x1) / 2, BELT.y - 0.04, BELT.z + sz * 0.12], s: [BELT.x1 - BELT.x0, 0.08, 0.03], c: '#2f6a8f' })
  for (let x = BELT.x0 + 0.2; x < BELT.x1; x += 0.8) for (const sz of [-1, 1]) P.push({ p: [x, (BELT.y - 0.08) / 2, BELT.z + sz * 0.12], s: [0.04, BELT.y - 0.08, 0.04], c: '#2f6a8f' })
  return P
}

export interface CheckState {
  /** 各仓里的料盒数 */
  stacks: number[]
  /** 台上那一盒：每件是不是次品；检到第几件（0–10）；料盒在哪里（null 不画） */
  desk: { bad: boolean[]; checked: number; at: [number, number, number] | null; n: number } | null
  /** 青色标杆（200 × 概率），灰色的旧标杆 */
  rods: number[] | null; ghost: number[] | null
  /** 小批量：浅盘里还剩几件（20 件里 2 件次品） */
  tray: number | null
  sel: number | null; onSel?: (k: number) => void
}
const IDLE: CheckState = { stacks: Array(11).fill(0), desk: { bad: [false, false, false, false, false, true, false, false, false, false], checked: 0, at: ON_DESK, n: 10 }, rods: null, ghost: null, tray: null, sel: null }

export function CheckSet({ s = IDLE }: { s?: CheckState }) {
  const geo = useMemo(() => mergeParts(frameParts()), [])
  const plates = useMemo(() => Array.from({ length: 11 }, (_, k) => makeTag(String(k), '#2b3034', '#f0efe8')), [])
  const boxGeo = useMemo(() => new THREE.BoxGeometry(BOX.w - 0.004, BOX.h - 0.003, BOX.d), [])
  const ref = useRef<THREE.InstancedMesh>(null)
  const tmp = useMemo(() => new THREE.Object3D(), [])
  const belt = useBeltTex()
  // 仓的背板：深灰，每 20 盒一道横线，左边写盒数
  const back = useMemo(() => {
    const W = 2048, H = Math.round(2048 * COL.h / (COL.w * COL.n)), c = document.createElement('canvas'); c.width = W; c.height = H
    const g = c.getContext('2d')!, py = H / COL.h
    g.fillStyle = '#323a40'; g.fillRect(0, 0, W, H)
    g.strokeStyle = 'rgba(220,228,232,0.16)'; g.lineWidth = 3; g.fillStyle = '#c9d1d5'; g.font = `600 40px ${NUM}`; g.textBaseline = 'middle'
    for (let n = 20; n <= 80; n += 20) { const y = H - rodH(n) * py; g.beginPath(); g.moveTo(70, y); g.lineTo(W, y); g.stroke(); g.fillText(String(n), 8, y) }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t
  }, [])
  useFrame(() => {
    const im = ref.current; if (!im) return
    let i = 0
    s.stacks.forEach((n, k) => { for (let j = 0; j < n && i < 200; j++, i++) { tmp.position.set(...stackAt(k, j)); tmp.updateMatrix(); im.setMatrixAt(i, tmp.matrix) } })
    im.count = i; im.instanceMatrix.needsUpdate = true
  })
  const glass = <meshPhysicalMaterial color="#e6f1f6" transparent opacity={0.05} roughness={0.3} depthWrite={false} envMapIntensity={0.6} />
  return (
    <group>
      <mesh geometry={geo} castShadow receiveShadow><Painted rough={0.5} metal={0.35} /></mesh>
      {/* 料盒仓：前面一整块透明板，每只仓下面一块号码牌 */}
      <mesh position={[CX, COL.base + COL.h / 2, COL.z + 0.065]} renderOrder={5}><planeGeometry args={[COL.w * COL.n, COL.h]} />{glass}</mesh>
      <mesh position={[CX, COL.base + COL.h / 2, COL.z - 0.072]} receiveShadow><planeGeometry args={[COL.w * COL.n, COL.h]} /><meshStandardMaterial map={back} roughness={0.7} /></mesh>
      {plates.map((t, k) => <mesh key={k} position={[colX(k), COL.base - 0.04, COL.z + 0.102]} onClick={e => { e.stopPropagation(); s.onSel?.(k) }}><planeGeometry args={[0.14, 0.07]} /><meshBasicMaterial map={t} toneMapped={false} /></mesh>)}
      {/* 点仓：前面一块看不见的板接住点击 */}
      {s.onSel && Array.from({ length: 11 }, (_, k) => <mesh key={k} position={[colX(k), COL.base + COL.h / 2, COL.z + 0.07]} onClick={e => { e.stopPropagation(); s.onSel?.(k) }}><planeGeometry args={[COL.w - 0.02, COL.h]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>)}
      {s.sel !== null && <mesh position={[colX(s.sel), COL.base + COL.h / 2, COL.z + 0.068]} renderOrder={6}><planeGeometry args={[COL.w - 0.02, COL.h]} /><meshBasicMaterial color="#ffe9a8" transparent opacity={0.14} depthWrite={false} /></mesh>}
      <instancedMesh ref={ref} args={[boxGeo, undefined, 200]} castShadow receiveShadow frustumCulled={false}><meshStandardMaterial color="#b4bcc0" roughness={0.5} /></instancedMesh>
      {/* 标杆：理论盒数 */}
      {s.ghost?.map((n, k) => n > 0.05 && <mesh key={`g${k}`} position={[colX(k) + COL.w / 2 - 0.035, COL.base + rodH(n) / 2, COL.z + 0.03]}><boxGeometry args={[0.018, rodH(n), 0.018]} /><meshStandardMaterial color="#9aa3aa" transparent opacity={0.55} /></mesh>)}
      {s.rods?.map((n, k) => n > 0.05 && <group key={`r${k}`}>
        <mesh position={[colX(k) + COL.w / 2 - 0.018, COL.base + rodH(n) / 2, COL.z + 0.03]}><boxGeometry args={[0.02, rodH(n), 0.02]} /><meshStandardMaterial color="#3fd6e6" emissive="#1fb8cc" emissiveIntensity={0.45} roughness={0.3} /></mesh>
        <mesh position={[colX(k), COL.base + rodH(n), COL.z + 0.03]}><boxGeometry args={[COL.w - 0.03, 0.006, 0.006]} /><meshBasicMaterial color="#7ff0ff" toneMapped={false} /></mesh>
      </group>)}
      {/* 均值的位置：仓底下一条橙色短线标在 1 号仓 */}
      {s.rods && <mesh position={[colX(1), COL.base - 0.11, COL.z + 0.1]}><boxGeometry args={[0.006, 0.08, 0.006]} /><meshBasicMaterial color="#ff9a2a" toneMapped={false} /></mesh>}
      {/* 皮带 */}
      <mesh position={[(BELT.x0 + BELT.x1) / 2, BELT.y - 0.005, BELT.z]} receiveShadow><boxGeometry args={[BELT.x1 - BELT.x0, 0.01, 0.22]} /><meshStandardMaterial map={belt} roughness={0.75} /></mesh>
      {[BELT.x0, BELT.x1].map(x => <mesh key={x} position={[x, BELT.y - 0.04, BELT.z]} rotation-x={Math.PI / 2} castShadow><cylinderGeometry args={[0.04, 0.04, 0.24, 20]} /><Metal kind="steel" grain="turned" /></mesh>)}
      {/* 皮带上排着等着抽检的料盒 */}
      {[0, 1, 2, 3, 4].map(k => <RoundedBox key={k} args={[0.15, BOX.h + 0.01, BOX.d]} radius={0.003} position={[BELT.x0 + 0.35 + k * 0.32, BELT.y + (BOX.h + 0.01) / 2, BELT.z]} castShadow><meshStandardMaterial color="#8d9498" roughness={0.55} /></RoundedBox>)}
      <Desk s={s} />
    </group>
  )
}

function useBeltTex() {
  return useMemo(() => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 8; const g = c.getContext('2d')!
    g.fillStyle = '#2d5b47'; g.fillRect(0, 0, 64, 8); g.fillStyle = 'rgba(0,0,0,0.25)'; for (let x = 0; x < 64; x += 8) g.fillRect(x, 0, 2, 8)
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(12, 1); t.colorSpace = THREE.SRGBColorSpace; return t
  }, [])
}

/** 抽检台：台面、通止规、台灯、10 盏指示灯、台上那一盒（或小批量的浅盘） */
function Desk({ s }: { s: CheckState }) {
  const d = s.desk
  const pose = (i: number, o: PinPose) => {
    if (!d || !d.at || i >= d.n) { o.s = 0; return }
    const row = Math.floor(i / 5), col = i % 5
    o.x = d.at[0] - 0.054 + col * 0.027; o.y = d.at[1] - BOX.h / 2 + PIN_D / 2 + 0.004 + row * PIN_D; o.z = d.at[2]; o.ax = 2
    o.bad = d.bad[i] && i < d.checked; o.c = 0
  }
  const trayPose = (i: number, o: PinPose) => {
    if (s.tray === null || i >= s.tray) { o.s = 0; return }
    o.x = DESK.x - 0.2 + (i % 10) * 0.03; o.y = DESK.h + 0.022; o.z = DESK.z - 0.08 + Math.floor(i / 10) * 0.085; o.ax = 2; o.bad = i === 3 || i === 14; o.c = 0
  }
  // 卡规的 C 形轮廓：左边大开口是“通”，右边小开口是“止”
  const snap = useMemo(() => {
    const sh = new THREE.Shape(); sh.moveTo(-0.09, 0); sh.lineTo(0.09, 0); sh.lineTo(0.09, 0.15); sh.lineTo(-0.09, 0.15); sh.closePath()
    const hole = (x: number, w: number) => { const p = new THREE.Path(); p.moveTo(x - w / 2, -0.001); p.lineTo(x + w / 2, -0.001); p.lineTo(x + w / 2, 0.07); p.lineTo(x - w / 2, 0.07); p.closePath(); return p }
    sh.holes.push(hole(-0.045, 0.028), hole(0.045, 0.022))
    return new THREE.ExtrudeGeometry(sh, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.0015, bevelSize: 0.0015, bevelSegments: 1 }).translate(0, 0, -0.006)
  }, [])
  const sheet = useMemo(() => {
    const c = document.createElement('canvas'); c.width = 300; c.height = 400; const g = c.getContext('2d')!
    g.fillStyle = '#f7f6f1'; g.fillRect(0, 0, 300, 400); g.fillStyle = '#2a2e31'; g.font = `700 26px "PingFang SC","Microsoft YaHei",sans-serif`; g.fillText('抽检记录', 20, 40)
    g.strokeStyle = 'rgba(40,46,50,0.4)'; g.lineWidth = 2; for (let y = 64; y < 390; y += 30) { g.beginPath(); g.moveTo(16, y); g.lineTo(284, y); g.stroke() }
    g.beginPath(); g.moveTo(90, 64); g.lineTo(90, 380); g.stroke()
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
  }, [])
  const nums = useMemo(() => {
    const c = document.createElement('canvas'); c.width = 1280; c.height = 48; const g = c.getContext('2d')!
    g.fillStyle = '#d9dde0'; g.font = `600 34px ${NUM}`; g.textAlign = 'center'; g.textBaseline = 'middle'
    for (let i = 0; i < 10; i++) g.fillText(String(i + 1), 1280 / 2 + (-0.27 + i * 0.06) / 0.64 * 1280, 26)
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
  }, [])
  const label = useMemo(() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 96; const g = c.getContext('2d')!
    g.fillStyle = '#1d2124'; g.font = `700 60px "PingFang SC","Microsoft YaHei",${NUM}`; g.textAlign = 'center'; g.textBaseline = 'middle'
    g.fillText('通', 64, 50); g.fillText('止', 192, 50)
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
  }, [])
  return <group>
    <RoundedBox args={[0.92, 0.04, 0.6]} radius={0.008} smoothness={2} position={[DESK.x, DESK.h - 0.02, DESK.z]} castShadow receiveShadow><meshStandardMaterial color="#e1dfd8" roughness={0.55} /></RoundedBox>
    {/* 通止规（卡规）：C 形钢板挤出来，两个开口一大一小；“止”端涂一道红漆。立在一只小底座上 */}
    <group position={[DESK.x + 0.26, DESK.h, DESK.z - 0.06]}>
      <RoundedBox args={[0.2, 0.02, 0.09]} radius={0.005} smoothness={2} position={[0, 0.01, 0]} castShadow receiveShadow><Metal kind="iron" grain="cast" /></RoundedBox>
      <mesh geometry={snap} position={[0, 0.02, 0.006]} scale={0.6} castShadow><Metal kind="steel" grain="brushed" rough={0.45} /></mesh>
      <mesh position={[0.027, 0.07, 0.0125]}><planeGeometry args={[0.03, 0.008]} /><meshStandardMaterial color="#c4251c" roughness={0.5} /></mesh>
      <mesh position={[0, 0.09, 0.0126]}><planeGeometry args={[0.084, 0.024]} /><meshBasicMaterial map={label} transparent toneMapped={false} /></mesh>
      {/* 卡规手柄：黑色胶木 */}
      <RoundedBox args={[0.04, 0.022, 0.02]} radius={0.006} position={[0, 0.12, 0]} castShadow><meshStandardMaterial color="#1d2124" roughness={0.6} /></RoundedBox>
    </group>
    {/* 记录板：夹子、一张抽检记录表 */}
    <group position={[DESK.x - 0.33, DESK.h + 0.004, DESK.z + 0.02]} rotation-y={0.15}>
      <RoundedBox args={[0.17, 0.006, 0.23]} radius={0.003} castShadow receiveShadow><meshStandardMaterial color="#8a5a32" roughness={0.7} /></RoundedBox>
      <mesh position={[0, 0.004, 0.01]} rotation-x={-Math.PI / 2}><planeGeometry args={[0.15, 0.2]} /><meshStandardMaterial map={sheet} roughness={0.85} /></mesh>
      <RoundedBox args={[0.08, 0.012, 0.025]} radius={0.004} position={[0, 0.008, -0.1]}><Metal kind="chrome" /></RoundedBox>
    </group>
    {/* 一摞空料盒 */}
    {[0, 1, 2].map(k => <RoundedBox key={k} args={[0.15, BOX.h - 0.002, BOX.d]} radius={0.003} position={[DESK.x - 0.33, DESK.h + BOX.h / 2 + k * BOX.h, DESK.z - 0.2]} castShadow><meshStandardMaterial color="#8d9498" roughness={0.55} /></RoundedBox>)}
    {/* 台灯：底座、两节灯臂、灯罩 */}
    <group position={[DESK.x + 0.38, DESK.h, DESK.z - 0.22]} scale={0.7}>
      <mesh position={[0, 0.01, 0]} castShadow><cylinderGeometry args={[0.06, 0.07, 0.02, 24]} /><meshStandardMaterial color="#2a2f33" roughness={0.4} /></mesh>
      <mesh position={[0, 0.17, 0]} rotation-z={0.25} castShadow><cylinderGeometry args={[0.008, 0.008, 0.32, 10]} /><Metal kind="chrome" /></mesh>
      <mesh position={[-0.1, 0.33, 0.04]} rotation-z={1.2} castShadow><cylinderGeometry args={[0.007, 0.007, 0.24, 10]} /><Metal kind="chrome" /></mesh>
      <mesh position={[-0.21, 0.3, 0.09]} rotation-z={0.6} castShadow><coneGeometry args={[0.055, 0.08, 24, 1, true]} /><meshStandardMaterial color="#2a2f33" side={THREE.DoubleSide} roughness={0.4} /></mesh>
      <pointLight position={[-0.22, 0.25, 0.1]} intensity={0.6} distance={1.2} color="#fff1d6" />
    </group>
    {/* 10 盏指示灯：一块斜面板，台前沿；灯下印着件号，四角四颗螺钉 */}
    <RoundedBox args={[0.68, 0.1, 0.05]} radius={0.008} smoothness={2} position={[DESK.x, DESK.h + 0.07, DESK.z + 0.24]} rotation-x={-0.4} castShadow><meshStandardMaterial color="#24292d" roughness={0.45} /></RoundedBox>
    <mesh position={[DESK.x, DESK.h + 0.07 - 0.03 * Math.cos(0.4) + 0.0, DESK.z + 0.24 + 0.026 + 0.03 * Math.sin(0.4) * 0.3]} rotation-x={-0.4}><planeGeometry args={[0.64, 0.024]} /><meshBasicMaterial map={nums} transparent toneMapped={false} /></mesh>
    {[-1, 1].flatMap(sx => [-1, 1].map(sy => <mesh key={`${sx}${sy}`} position={[DESK.x + sx * 0.32, DESK.h + 0.07 + sy * 0.04 * Math.cos(0.4), DESK.z + 0.24 + 0.026 - sy * 0.04 * Math.sin(0.4)]} rotation-x={Math.PI / 2 - 0.4}><cylinderGeometry args={[0.005, 0.005, 0.004, 10]} /><Metal kind="chrome" /></mesh>))}
    {Array.from({ length: 10 }, (_, i) => {
      const on = !!d && i < d.checked, bad = on && d!.bad[i], c = bad ? '#ff3b2f' : on ? '#35e07a' : '#3a4045'
      const [x, y, z] = LAMP(i)
      return <mesh key={i} position={[x, y + 0.004, z + 0.028]} rotation-x={Math.PI / 2 - 0.4}><cylinderGeometry args={[0.018, 0.018, 0.012, 20]} /><meshStandardMaterial color={c} emissive={c} emissiveIntensity={on ? 1.4 : 0} roughness={0.3} /></mesh>
    })}
    {/* 台上那一盒：灰色小料盒，盒里两层各 5 件 */}
    {d && d.at && <group>
      {/* 开口的小料盒：底和四壁 */}
      <group position={d.at}>
        <mesh position={[0, -BOX.h / 2 + 0.002, 0]} castShadow receiveShadow><boxGeometry args={[0.15, 0.004, BOX.d]} /><meshStandardMaterial color="#8d9498" roughness={0.55} /></mesh>
        {[-1, 1].map(sz => <mesh key={`z${sz}`} position={[0, 0, sz * (BOX.d / 2 - 0.002)]} castShadow><boxGeometry args={[0.15, BOX.h, 0.004]} /><meshStandardMaterial color="#8d9498" roughness={0.55} /></mesh>)}
        {[-1, 1].map(sx => <mesh key={`x${sx}`} position={[sx * 0.073, 0, 0]} castShadow><boxGeometry args={[0.004, BOX.h, BOX.d]} /><meshStandardMaterial color="#8d9498" roughness={0.55} /></mesh>)}
      </group>
      <Pins n={20} pose={pose} />
    </group>}
    {/* 小批量：一只浅盘，20 件里 2 件带红圈 */}
    {s.tray !== null && <group>
      <RoundedBox args={[0.34, 0.012, 0.22]} radius={0.004} position={[DESK.x - 0.06, DESK.h + 0.006, DESK.z - 0.04]} castShadow receiveShadow><Metal kind="stainless" grain="brushed" rough={0.45} /></RoundedBox>
      <Pins n={20} pose={trayPose} />
    </group>}
    <Pin position={[DESK.x + 0.233, DESK.h + 0.055, DESK.z - 0.045]} scale={0.9} />
  </group>
}
