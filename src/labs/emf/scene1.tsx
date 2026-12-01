// 闭合电路 · 第 1 课的器材：工作台第 1 格的电池架。中间一只旧铅酸电池，左边一节 1 号、一节 7 号干电池立在电池座里，
// 右后方一台台式数字电压表，右前方一只带灯的负载盒；电池上方的洞洞板上挂一块显示板，画电荷在电池里被“抬高”、在外电路里“滑下来”。
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import type * as THREE from 'three'
import { BenchMeter, BAT, DRY, DryCell, LOADBOX, LeadBattery, LoadBox, METER, WallScreen } from './gear'
import { Cable, droop } from './fx'
import { BENCH, BZ, COL, ROOM, ST } from './layout'
import { FONT, canvas, tex } from './mats'
import { OLD, fx, type SourceKey, type V3 } from './physics'

/** 各件器材在这一格里的位置（相对格中心、台面高度） */
export const P1 = { bat: [-0.06, 0, 0.03] as V3, d: [-0.36, 0.012, 0.06] as V3, aaa: [-0.29, 0.012, 0.06] as V3, meter: [0.4, 0, -0.06] as V3, load: [0.15, 0, 0.14] as V3, board: [-0.02, 0.27, ROOM.z0 + 0.06 - BZ] as V3 }
const MROT = -0.42

/** 量某个电源时，电压表的红、黑表笔夹在哪 */
function clips(src: SourceKey): [V3, V3] {
  if (src === 'lead') return [[P1.bat[0] + BAT.pos[0], BAT.pos[1] - 0.004, P1.bat[2]], [P1.bat[0] + BAT.neg[0], BAT.neg[1] - 0.004, P1.bat[2]]]
  const p = src === 'd' ? P1.d : P1.aaa, s = DRY[src]
  return [[p[0], p[1] + s.h + 0.004, p[2]], [p[0] + s.r + 0.004, p[1] + 0.004, p[2] + 0.004]]
}
/** 电压表接线柱在格里的位置（表转了一个角度） */
function jack(k: 'red' | 'black'): V3 {
  const j = METER[k], c = Math.cos(MROT), s = Math.sin(MROT)
  return [P1.meter[0] + j[0] * c + j[2] * s, j[1] + 0.008, P1.meter[2] - j[0] * s + j[2] * c]
}

/** 显示板上画的“电势升降”：电荷在电池里被一级级抬高，在外电路里滑下来 */
function drawLift(g: CanvasRenderingContext2D, W: number, H: number, t: number, E: number, inner: number, flow: boolean, label: string) {
  g.fillStyle = '#0b1218'; g.fillRect(0, 0, W, H)
  const x0 = 150, x1 = W - 30, yb = H - 46, k = 170 / 12, yE = yb - E * k, yU = yb - (E - inner) * k
  const xa = x0 + 20, xb = x0 + 140, xc = xb + 30, xd = x1 - 120, xe = x1 - 30
  g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x0, yb); g.lineTo(x1, yb); g.stroke()
  g.fillStyle = 'rgba(255,255,255,0.55)'; g.font = `600 20px ${FONT}`; g.textAlign = 'center'
  g.fillText('电池内部', (xa + xc) / 2, H - 16); g.fillText('外电路（负载）', (xd + xe) / 2, H - 16)
  // 电池内部：台阶式抬高（非静电力做功）
  g.strokeStyle = COL.up; g.lineWidth = 6; g.lineJoin = 'round'; g.beginPath(); g.moveTo(xa, yb)
  const steps = 6; for (let i = 0; i < steps; i++) { const x = xa + (xb - xa) * i / steps, y = yb - E * k * (i + 1) / steps; g.lineTo(x, y); g.lineTo(x + (xb - xa) / steps, y) }
  g.stroke()
  // 内阻上的一小段下坡
  g.strokeStyle = inner > 0.01 ? COL.down : COL.up; g.beginPath(); g.moveTo(xb, yE); g.lineTo(xc, yU); g.stroke()
  // 导线（平）和负载上的下坡
  g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 4; g.beginPath(); g.moveTo(xc, yU); g.lineTo(xd, yU); g.stroke()
  g.strokeStyle = flow ? COL.down : 'rgba(255,255,255,0.18)'; g.lineWidth = 6; g.setLineDash(flow ? [] : [10, 8]); g.beginPath(); g.moveTo(xd, yU); g.lineTo(xe, yb); g.stroke(); g.setLineDash([])
  // 标注
  g.fillStyle = COL.up; g.font = `700 26px ${FONT}`; g.textAlign = 'right'; g.fillText(`抬高 ${label}`, xa - 6, (yb + yE) / 2)
  g.strokeStyle = COL.up; g.lineWidth = 2; g.beginPath(); g.moveTo(xa - 2, yb); g.lineTo(xa - 2, yE); g.stroke()
  if (inner > 0.01) { g.fillStyle = COL.down; g.textAlign = 'left'; g.fillText(`内部降 ${fx(inner, 1)} V`, xc + 10, yE + 4) }
  if (flow) { g.fillStyle = COL.down; g.textAlign = 'right'; g.fillText(`负载上降 ${fx(E - inner, 1)} V`, xd - 10, (yU + yb) / 2 + 30) }
  // 一排小球（正电荷）沿这条路走
  if (flow) {
    const path = (u: number): [number, number] => {
      const L1 = xb - xa, L2 = xc - xb, L3 = xd - xc, L4 = xe - xd, T = L1 + L2 + L3 + L4, s = u * T
      if (s < L1) { const i = Math.min(steps - 1, Math.floor(s / L1 * steps)); return [xa + s, yb - E * k * (i + 1) / steps] }
      if (s < L1 + L2) { const f = (s - L1) / L2; return [xb + f * L2, yE + (yU - yE) * f] }
      if (s < L1 + L2 + L3) return [xc + (s - L1 - L2), yU]
      const f = (s - L1 - L2 - L3) / L4; return [xd + f * L4, yU + (yb - yU) * f]
    }
    for (let i = 0; i < 9; i++) { const [x, y] = path(((t * 0.12 + i / 9) % 1)); g.fillStyle = '#ffe9a8'; g.beginPath(); g.arc(x, y - 10, 7, 0, 7); g.fill(); g.fillStyle = '#7a4a00'; g.font = `800 12px ${FONT}`; g.textAlign = 'center'; g.fillText('+', x, y - 6) }
  } else {
    for (let i = 0; i < 4; i++) { g.fillStyle = 'rgba(255,233,168,0.8)'; g.beginPath(); g.arc(xb - 6 - i * 18, yE - 12, 7, 0, 7); g.fill() }
  }
}

/** src：现在量的电源；probe：电压表接上了没有；load：负载接通没有；reading：电压表上的数 */
/** lift：显示板上画的电动势和内电压（由计算核心算好交进来） */
export function Rig1({ src = 'lead', probe = false, load = false, reading = '0.00', amps = '0.00', lift = { E: OLD.E, inner: 0 } }: { src?: SourceKey; probe?: boolean; load?: boolean; reading?: string; amps?: string; lift?: { E: number; inner: number } }) {
  const board = useMemo(() => { const { c } = canvas(640, 340); return tex(c, true, false) }, [])
  const live = useRef({ src, load, lift }); live.current = { src, load, lift }
  const t0 = useRef(0), last = useRef(-1)
  useFrame((_, dt) => {
    t0.current += Math.min(dt, 1 / 30)
    const L = live.current, flow = L.src === 'lead' && L.load, k = Math.floor(t0.current * 24)
    if (k === last.current) return; last.current = k
    drawLift((board.image as HTMLCanvasElement).getContext('2d')!, 640, 340, t0.current, L.lift.E, L.lift.inner, flow, `${fx(L.lift.E, 1)} V`)
    board.needsUpdate = true
  })
  const [red, black] = clips(src)
  const restR: V3 = [P1.meter[0] - 0.08, 0.004, P1.meter[2] + 0.2], restB: V3 = [P1.meter[0] - 0.03, 0.004, P1.meter[2] + 0.22]
  const bat = [P1.bat[0], 0, P1.bat[2]] as V3
  return <group position={[ST.l1, BENCH.top, BZ]}>
    <group position={P1.bat}><LeadBattery kind="old" /></group>
    {/* 干电池座：一块小木座，上面两个托 */}
    <RoundedBox args={[0.16, 0.012, 0.08]} radius={0.003} position={[(P1.d[0] + P1.aaa[0]) / 2 - 0.01, 0.006, P1.d[2]]} castShadow receiveShadow><meshStandardMaterial color="#9a7a52" roughness={0.7} /></RoundedBox>
    <group position={P1.d}><DryCell size="d" /></group>
    <group position={P1.aaa}><DryCell size="aaa" /></group>
    <group position={P1.meter} rotation-y={MROT}><BenchMeter value={probe ? reading : '0.00'} unit="V" name="数字电压表" /></group>
    <group position={P1.load} rotation-y={-0.15}><LoadBox on={load} amps={amps} /></group>
    <group position={P1.board}><WallScreen w={0.46} h={0.244} tex={board as unknown as THREE.Texture} /></group>
    {/* 电压表的两根表笔线 */}
    <Cable pts={droop(jack('red'), probe ? red : restR, 0.03)} r={0.0028} color="#c8302a" />
    <Cable pts={droop(jack('black'), probe ? black : restB, 0.03)} r={0.0028} color="#1d1f22" />
    {probe && [red, black].map((p, i) => <mesh key={i} position={p}><boxGeometry args={[0.01, 0.008, 0.016]} /><meshStandardMaterial color={i ? '#1d1f22' : '#c8302a'} roughness={0.4} /></mesh>)}
    {/* 负载盒到铅酸电池的两根粗线（一直接着，负载盒的开关管通断） */}
    <Cable pts={droop([P1.load[0] + LOADBOX.red[0], LOADBOX.red[1] + 0.012, P1.load[2] + LOADBOX.red[2]], [bat[0] + BAT.pos[0], BAT.pos[1], bat[2] - 0.006], 0.06, 0.02)} r={0.0042} color="#b3261e" />
    <Cable pts={droop([P1.load[0] + LOADBOX.black[0], LOADBOX.black[1] + 0.012, P1.load[2] + LOADBOX.black[2]], [bat[0] + BAT.neg[0], BAT.neg[1], bat[2] + 0.006], 0.05, 0.02)} r={0.0042} color="#202226" />
  </group>
}
