// 第 7 课的器材：东头的班组看板和分拣台。台上四只透明料格排成两行两列（行：白班、夜班；列：合格、次品），
// 各带一只数码计数器；台左边两只周转箱（白班、夜班）。台后一块带轮子的白色磁性看板：列联表、χ² 的算式、一条横标尺。
import { useEffect, useMemo } from 'react'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Led, Metal, Painted, mergeParts, type Part } from '@/lab-kit'
import { FONT, NUM, makePlastic } from './mats'
import { Pins, PIN_D, type PinPose } from './pin'
import { fmt, SHOWN } from './physics'
import { POS } from './spots'

const BX = POS.board.x, BZ = POS.board.z
export const TBL = { x: BX + 0.15, z: BZ + 0.35, h: 0.86 }
/** 四只料格：0 白班合格，1 白班次品，2 夜班合格，3 夜班次品。合格格大、次品格小 */
export const CELLS = [
  { x: TBL.x - 0.25, z: TBL.z - 0.2, w: 0.47, d: 0.36, perX: 6, perZ: 14, bad: false },
  { x: TBL.x + 0.23, z: TBL.z - 0.2, w: 0.1, d: 0.1, perX: 1, perZ: 4, bad: true },
  { x: TBL.x - 0.25, z: TBL.z + 0.22, w: 0.47, d: 0.36, perX: 6, perZ: 14, bad: false },
  { x: TBL.x + 0.23, z: TBL.z + 0.22, w: 0.1, d: 0.1, perX: 1, perZ: 4, bad: true },
]
export const CELL_H = 0.34
/** 第 c 格里放 n 件，零件堆的高度 */
export const pileH = (c: number, n: number) => Math.ceil(n / (CELLS[c].perX * CELLS[c].perZ)) * PIN_D
/** 第 c 格里第 j 件的位置：一层层码，零件横着（轴向 x） */
const inCell = (c: number, j: number): [number, number, number] => {
  const C = CELLS[c], per = C.perX * C.perZ, layer = Math.floor(j / per), r = j % per, ix = r % C.perX, iz = Math.floor(r / C.perX)
  return [C.x - C.w / 2 + (ix + 0.5) * (C.w / C.perX), TBL.h + 0.012 + PIN_D / 2 + layer * PIN_D, C.z - C.d / 2 + (iz + 0.5) * (C.d / C.perZ)]
}
/** 看板：中心、宽高；横标尺 χ² 从 0 到 16 */
export const BOARD = { x: BX + 0.05, y: 1.45, z: BZ - 0.45, w: 1.7, h: 1.05 }
const TEX_H = Math.round(2048 * BOARD.h / BOARD.w)
/** 横标尺：在看板贴图上从 10% 画到 90%，离下沿 230 像素 */
const SCALE = { x0: BOARD.x - 0.4 * BOARD.w, x1: BOARD.x + 0.4 * BOARD.w, y: BOARD.y + BOARD.h / 2 - (TEX_H - 230) / TEX_H * BOARD.h, max: 16 }
export const chiX = (v: number) => SCALE.x0 + Math.min(v, SCALE.max) / SCALE.max * (SCALE.x1 - SCALE.x0)
export const BEAD_Y = SCALE.y

export interface BoardState {
  /** 四格里已经落进去的件数 */
  counts: [number, number, number, number]
  /** 四格“假如无关”的件数（算 χ² 以后才有） */
  expect: [number, number, number, number] | null
  /** 每班抽几件 */
  n: number
  /** χ² 的值（算出来以后）、珠子显出来的程度、以前的位置（淡印） */
  chi: number | null; bead: number; marks: number[]
  /** 看板上要不要把 χ² 和临界值比 */
  cmp: boolean
  sel: number | null; onSel?: (c: number) => void
}
const IDLE: BoardState = { counts: [0, 0, 0, 0], expect: null, n: 200, chi: null, bead: 0, marks: [], cmp: false, sel: null }

function frameParts() {
  const P: Part[] = [], steel = '#4d5a63'
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.push({ p: [TBL.x + sx * 0.6, (TBL.h - 0.04) / 2, TBL.z + sz * 0.36], s: [0.05, TBL.h - 0.04, 0.05], c: steel })
  P.push({ p: [TBL.x, 0.2, TBL.z], s: [1.2, 0.03, 0.72], c: steel })
  // 看板的支架：两根立柱、底脚、脚轮
  for (const sx of [-1, 1]) {
    P.push({ p: [BOARD.x + sx * (BOARD.w / 2 + 0.03), (BOARD.y + BOARD.h / 2) / 2, BOARD.z], s: [0.04, BOARD.y + BOARD.h / 2, 0.04], c: '#b9bec2' })
    P.push({ p: [BOARD.x + sx * (BOARD.w / 2 + 0.03), 0.09, BOARD.z], s: [0.06, 0.04, 0.6], c: '#b9bec2' })
    for (const dz of [-0.27, 0.27]) P.push({ p: [BOARD.x + sx * (BOARD.w / 2 + 0.03), 0.035, BOARD.z + dz], s: [0.035, 0.025, 0], c: '#222', cyl: true, r: [0, 0, Math.PI / 2] })
  }
  return P
}

/** 看板上的字：列联表、算式、标尺 */
function useBoardTex(s: BoardState) {
  const { c, t } = useMemo(() => { const c = document.createElement('canvas'); c.width = 2048; c.height = TEX_H; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return { c, t } }, [])
  const [a, b, cc, d] = s.counts
  useEffect(() => {
    const g = c.getContext('2d')!, W = c.width, H = c.height
    g.fillStyle = '#f7f7f4'; g.fillRect(0, 0, W, H)
    g.fillStyle = '#2f6a8f'; g.fillRect(0, 0, W, 130)
    g.fillStyle = '#fff'; g.font = `700 72px ${FONT}`; g.textBaseline = 'middle'; g.fillText(`白班、夜班次品抽检（每班 ${s.n} 件）`, 50, 68)
    // 列联表
    const tx = 60, ty = 175, cw = [230, 260, 250, 250], rh = 108
    const rows = [['', '合格', '次品', '合计'], ['白班', a, b, a + b], ['夜班', cc, d, cc + d], ['合计', a + cc, b + d, a + b + cc + d]]
    g.strokeStyle = '#2a2e31'; g.lineWidth = 3
    rows.forEach((r, i) => { let x = tx; r.forEach((v, j) => {
      g.font = `${i === 0 || j === 0 ? 600 : 700} ${i === 0 || j === 0 ? 56 : 68}px ${i === 0 || j === 0 ? FONT : NUM}`; g.fillStyle = j === 2 && i > 0 && i < 3 ? '#c4251c' : '#2a2e31'; g.textAlign = 'center'
      g.fillText(String(v), x + cw[j] / 2, ty + i * rh + rh / 2)
      const e = s.expect && i > 0 && i < 3 && j > 0 && j < 3 ? s.expect[(i - 1) * 2 + (j - 1)] : null
      if (e !== null) { g.font = `500 40px ${NUM}`; g.fillStyle = '#7d858b'; g.fillText(`(${fmt(e, 0)})`, x + cw[j] / 2 + 100, ty + i * rh + rh / 2 + 6) }
      x += cw[j] })
      g.beginPath(); g.moveTo(tx, ty + (i + 1) * rh); g.lineTo(tx + cw.reduce((p, q) => p + q, 0), ty + (i + 1) * rh); g.stroke()
    })
    g.beginPath(); g.moveTo(tx + cw[0], ty); g.lineTo(tx + cw[0], ty + 4 * rh); g.stroke()
    // 算式
    g.textAlign = 'left'; g.fillStyle = '#2a2e31'; g.font = `italic 600 60px "STIX Two Text","Times New Roman",serif`
    g.fillText('χ² = n(ad − bc)²', 1120, 240)
    g.fillText('  ÷ [(a+b)(c+d)(a+c)(b+d)]', 1080, 320)
    if (s.chi !== null) { g.font = `700 84px ${NUM}`; g.fillStyle = '#d0302a'; g.fillText(`= ${fmt(s.chi, 3)}`, 1150, 450) }
    if (s.expect) { g.font = `500 40px ${FONT}`; g.fillStyle = '#7d858b'; g.fillText('括号里：假如次品率和班次无关', 1100, 560) }
    // 标尺
    const sy = H - 230, x0 = W * 0.1, x1 = W * 0.9, px = (v: number) => x0 + v / SCALE.max * (x1 - x0)
    g.strokeStyle = '#2a2e31'; g.lineWidth = 4; g.beginPath(); g.moveTo(x0, sy); g.lineTo(x1, sy); g.stroke()
    g.font = `600 44px ${NUM}`; g.textAlign = 'center'; g.fillStyle = '#2a2e31'
    for (let v = 0; v <= SCALE.max; v += 2) { g.fillRect(px(v) - 2, sy - 12, 4, 24); g.fillText(String(v), px(v), sy + 52) }
    if (s.cmp || s.marks.length) for (const [al, cv] of SHOWN) {
      g.strokeStyle = '#d0302a'; g.lineWidth = 6; g.beginPath(); g.moveTo(px(cv), sy - 120); g.lineTo(px(cv), sy + 14); g.stroke()
      g.fillStyle = '#d0302a'; g.font = `700 46px ${NUM}`; g.fillText(cv.toFixed(3), px(cv), sy - 150)
      g.font = `600 40px ${NUM}`; g.fillText(`α = ${al}`, px(cv), sy + 108)
    }
    t.needsUpdate = true
  }, [a, b, cc, d, s.expect, s.chi, s.cmp, s.marks.length, s.n, c, t])
  return t
}

export function BoardSet({ s = IDLE }: { s?: BoardState }) {
  const geo = useMemo(() => mergeParts(frameParts()), [])
  const tex = useBoardTex(s)
  const grain = useMemo(() => makePlastic(), [])
  const order = useMemo(() => [0, 1, 2, 3].flatMap(c => Array.from({ length: 400 }, (_, j) => [c, j] as const)), [])
  // 每格最多画 400 件；超出的不会出现（每班最多 400 件）
  const pose = (i: number, o: PinPose) => {
    const [c, j] = order[i]
    if (j >= s.counts[c]) { o.s = 0; return }
    const p = inCell(c, j); o.x = p[0]; o.y = p[1]; o.z = p[2]; o.ax = 0; o.bad = CELLS[c].bad
  }
  // 周转箱里待分的零件：上面一层
  const tote = (k: number) => ({ x: TBL.x - 0.98, z: TBL.z + (k ? 0.24 : -0.22) })
  const totePose = (i: number, o: PinPose) => { const k = i < 90 ? 0 : 1, j = i % 90, T = tote(k); o.x = T.x - 0.19 + (j % 6) * 0.075; o.y = 0.62; o.z = T.z - 0.15 + Math.floor(j / 6) * 0.021; o.ax = 0; o.bad = j % 17 === 5 }
  return (
    <group>
      <mesh geometry={geo} castShadow receiveShadow><Painted rough={0.45} metal={0.35} /></mesh>
      <RoundedBox args={[1.3, 0.04, 0.8]} radius={0.008} smoothness={2} position={[TBL.x, TBL.h - 0.02, TBL.z]} castShadow receiveShadow><meshStandardMaterial color="#e1dfd8" roughness={0.55} /></RoundedBox>
      {/* 四只料格：透明壁、铝底框；次品格的框是红的 */}
      {CELLS.map((C, c) => <group key={c}>
        <mesh position={[C.x, TBL.h + 0.006, C.z]} receiveShadow><boxGeometry args={[C.w + 0.02, 0.012, C.d + 0.02]} />{C.bad ? <meshStandardMaterial color="#b3372b" roughness={0.5} /> : <Metal kind="aluminum" grain="brushed" rough={0.5} />}</mesh>
        {[-1, 1].map(sx => <mesh key={`x${sx}`} position={[C.x + sx * (C.w / 2 + 0.005), TBL.h + CELL_H / 2, C.z]} renderOrder={5}><boxGeometry args={[0.004, CELL_H, C.d + 0.01]} /><meshStandardMaterial color="#dfeef2" transparent opacity={0.12} roughness={0.12} depthWrite={false} envMapIntensity={0.35} /></mesh>)}
        {[-1, 1].map(sz => <mesh key={`z${sz}`} position={[C.x, TBL.h + CELL_H / 2, C.z + sz * (C.d / 2 + 0.005)]} renderOrder={5}><boxGeometry args={[C.w + 0.01, CELL_H, 0.004]} /><meshStandardMaterial color="#dfeef2" transparent opacity={0.12} roughness={0.12} depthWrite={false} envMapIntensity={0.35} /></mesh>)}
        <mesh position={[C.x, TBL.h + CELL_H, C.z]}><boxGeometry args={[C.w + 0.02, 0.008, C.d + 0.02]} />{C.bad ? <meshStandardMaterial color="#b3372b" roughness={0.5} /> : <Metal kind="aluminum" grain="brushed" rough={0.5} />}</mesh>
        {/* 计数器 */}
        <RoundedBox args={[0.13, 0.06, 0.03]} radius={0.006} position={[C.x + (C.bad ? 0.13 : -C.w / 2 + 0.09), TBL.h + 0.04, C.z + C.d / 2 + 0.035]} rotation-x={-0.3} castShadow><meshStandardMaterial color="#24292d" roughness={0.45} /></RoundedBox>
        <Led text={String(s.counts[c])} w={0.11} h={0.042} position={[C.x + (C.bad ? 0.13 : -C.w / 2 + 0.09), TBL.h + 0.045, C.z + C.d / 2 + 0.051]} rotation-x={-0.3} />
        {/* 灰色标杆：假如无关时这一格应有的件数 */}
        {s.expect && <mesh position={[C.x + C.w / 2 + 0.02, TBL.h + pileH(c, s.expect[c]) / 2, C.z - C.d / 2 + 0.02]}><boxGeometry args={[0.012, pileH(c, s.expect[c]), 0.012]} /><meshStandardMaterial color="#9aa3aa" roughness={0.4} /></mesh>}
        {s.expect && <mesh position={[C.x, TBL.h + pileH(c, s.expect[c]), C.z]}><boxGeometry args={[C.w + 0.04, 0.003, C.d + 0.04]} /><meshBasicMaterial color="#c3c9cd" transparent opacity={0.55} depthWrite={false} /></mesh>}
        {s.onSel && <mesh position={[C.x, TBL.h + CELL_H / 2, C.z + C.d / 2 + 0.008]} onClick={e => { e.stopPropagation(); s.onSel?.(c) }}><planeGeometry args={[C.w + 0.02, CELL_H]} /><meshBasicMaterial color="#ffe9a8" transparent opacity={s.sel === c ? 0.16 : 0} depthWrite={false} /></mesh>}
      </group>)}
      <Pins n={1600} pose={pose} />
      {/* 两只周转箱：白班、夜班 */}
      {[0, 1].map(k => { const T = tote(k); return <group key={k}>
        <mesh position={[T.x, 0.33, T.z]} castShadow receiveShadow><boxGeometry args={[0.5, 0.36, 0.36]} /><meshStandardMaterial color={k ? '#2f4f8f' : '#2f6db5'} roughness={0.55} roughnessMap={grain} /></mesh>
        <mesh position={[T.x, 0.15, T.z]}><boxGeometry args={[0.56, 0.3, 0.42]} /><meshStandardMaterial color="#3b4248" roughness={0.6} /></mesh>
      </group> })}
      <Pins n={180} live={false} pose={totePose} />
      {/* 看板 */}
      <mesh position={[BOARD.x, BOARD.y, BOARD.z - 0.012]} castShadow><boxGeometry args={[BOARD.w + 0.05, BOARD.h + 0.05, 0.03]} /><meshStandardMaterial color="#c9ced2" roughness={0.35} metalness={0.5} /></mesh>
      <mesh position={[BOARD.x, BOARD.y, BOARD.z + 0.004]}><planeGeometry args={[BOARD.w, BOARD.h]} /><meshStandardMaterial map={tex} roughness={0.25} /></mesh>
      {/* 标尺上的珠子：琥珀色是这一次，淡的是以前的 */}
      {s.marks.map((v, i) => <mesh key={i} position={[chiX(v), BEAD_Y, BOARD.z + 0.03]}><sphereGeometry args={[0.022, 20, 14]} /><meshStandardMaterial color="#ffb547" transparent opacity={0.35} /></mesh>)}
      {s.chi !== null && s.bead > 0 && <mesh position={[chiX(s.chi * s.bead), BEAD_Y, BOARD.z + 0.035]} castShadow><sphereGeometry args={[0.03, 24, 16]} /><meshStandardMaterial color="#ffb547" emissive="#ff8a1f" emissiveIntensity={0.4} roughness={0.3} /></mesh>}
      <mesh position={[BOARD.x, BEAD_Y, BOARD.z + 0.035]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.004, 0.004, SCALE.x1 - SCALE.x0 + 0.08, 10]} /><Metal kind="chrome" /></mesh>
    </group>
  )
}
