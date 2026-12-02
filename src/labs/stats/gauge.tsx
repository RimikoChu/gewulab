// 第 2 课的器材：测量工位。一张钳工台，左边一台台式激光测径仪（U 形测量头、红色光幕、V 形导槽、绿色数码管），
// 出口接一条不锈钢振动料道，料道下方一排透明的竖直料槽（实体直方图），槽后一块刻度板。
// 零件横着（轴向朝镜头）一件叠一件：槽宽是几件，每排就放几件，所以零件堆的高度正好和“频率 ÷ 组距”成正比。
import { useMemo, useRef, type ReactNode } from 'react'
import { useThree, type ThreeEvent } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Led, Metal, mergeParts, Painted, type Part } from '@/lab-kit'
import { FONT, NUM } from './mats'
import { Pins, PIN_D, type PinPose } from './pin'
import { HIST_START, WIDTHS, type Hist, type WidthKey } from './physics'
import { POS } from './spots'

const GX = POS.gauge.x, GZ = POS.gauge.z
export const BENCH_Y = 0.9
/** 料槽：x 从 BX0 起，每 0.001 mm 对应 2.5 mm（0.140 mm 宽的范围占 0.35 m）；组距 0.010 mm 的槽正好一件宽 */
export const BX0 = GX + 0.06, PER_MM = 2.5, BIN_Y = BENCH_Y + 0.035, BIN_Z = GZ + 0.12, BIN_H = 0.5
export const binX = (d: number) => BX0 + (d - HIST_START) * PER_MM
export const BX1 = binX(HIST_START + 0.14)
/** 组距 0.040 mm 时分 4 组，排到 10.100：底座和刻度板按这个最宽的来 */
export const BXM = binX(HIST_START + 0.16)
/** 矩形的高度：每单位“频率 ÷ 组距”（每 mm）高 2.5 cm——和零件堆的高度一致 */
export const RECT_K = 0.025
/** 测量台：钳工台上一只钣金台座，取样盘和测径仪放在它上面，测径仪的出口和料道一样高 */
const PED = { x: GX - 0.4, w: 0.58, d: 0.3, top: BENCH_Y + 0.46 }
const GAUGE = { x: GX - 0.24, y: PED.top }
const CHUTE = { x0: GX - 0.1, y0: PED.top + 0.08, x1: BXM + 0.02, y1: BIN_Y + BIN_H + 0.035 }
/** 待测的 100 件：放在测径仪左边一只斜放的取样盘里（第 1 课分层抽到的那一盘） */
const TRAY = { x: GX - 0.52, y: PED.top + 0.09, z: BIN_Z + 0.02 }, TILT = 0.62
const inTray = (k: number): [number, number, number] => {
  const u = (k % 10 - 4.5) * 0.023, v = (Math.floor(k / 10) - 4.5) * 0.023
  return [TRAY.x + u, TRAY.y + 0.016 * Math.cos(TILT) + v * Math.sin(TILT), TRAY.z + 0.016 * Math.sin(TILT) - v * Math.cos(TILT)]
}
const chuteY = (x: number) => CHUTE.y0 + (x - CHUTE.x0) / (CHUTE.x1 - CHUTE.x0) * (CHUTE.y1 - CHUTE.y0)

/** 每件零件落进哪一槽、在槽里排第几 */
export function stackPlan(ds: number[], k: WidthKey) {
  const w = WIDTHS[k].w, n = WIDTHS[k].n, fill = Array(n).fill(0) as number[]
  return ds.map(d => { const g = Math.min(n - 1, Math.max(0, Math.floor((d - HIST_START) / w + 1e-7))); return { g, j: fill[g]++ } })
}
/** 第 g 槽里第 j 件的位置 */
function slot(k: WidthKey, g: number, j: number): [number, number] {
  const per = Math.round(WIDTHS[k].w * PER_MM / PIN_D), x0 = binX(HIST_START + g * WIDTHS[k].w)
  return [x0 + ((j % per) + 0.5) * PIN_D, BIN_Y + PIN_D / 2 + Math.floor(j / per) * PIN_D]
}

export interface GaugeState {
  /** 100 件的直径（mm）和是不是次品 */
  ds: number[]; bad: boolean[]
  width: WidthKey
  /** 落件的时间（秒）、每件之间隔多久、每件走多久 */
  tau: number; gap: number; dur: number
  /** 矩形升起的进度（0–1），被点中的那一组 */
  rect: number; pick: number | null; onPick?: (g: number) => void
  hist: Hist | null
  /** 紫色竖线（中位数）的位置（mm），第 75 百分位数的线；拖动 */
  med: number | null; p75: number | null; onDrag?: (d: number) => void
}

function benchParts() {
  const P: Part[] = [], frame = '#3c4a55'
  // 钳工台：方钢腿、横撑、下层板、抽屉柜
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.push({ p: [GX + sx * 0.9, (BENCH_Y - 0.05) / 2, GZ + sz * 0.31], s: [0.06, BENCH_Y - 0.05, 0.06], c: frame })
  for (const sz of [-1, 1]) P.push({ p: [GX, 0.18, GZ + sz * 0.31], s: [1.8, 0.05, 0.05], c: frame })
  P.push({ p: [GX, 0.16, GZ], s: [1.74, 0.02, 0.6], c: '#5b6870' })
  P.push({ p: [GX - 0.6, 0.55, GZ + 0.02], s: [0.5, 0.6, 0.6], c: '#2f6a8f' })
  for (let k = 0; k < 3; k++) P.push({ p: [GX - 0.6, 0.38 + k * 0.19, GZ + 0.325], s: [0.46, 0.16, 0.01], c: '#357aa4' }, { p: [GX - 0.6, 0.43 + k * 0.19, GZ + 0.335], s: [0.16, 0.015, 0.015], c: '#c9ced2' })
  return P
}

export function GaugeSet({ s }: { s?: GaugeState }) {
  const geo = useMemo(() => mergeParts(benchParts()), [])
  const k = s?.width ?? 'w20', W = WIDTHS[k]
  const plan = useMemo(() => (s ? stackPlan(s.ds, k) : []), [s?.ds, k])   // eslint-disable-line react-hooks/exhaustive-deps
  const cur = s ? Math.min(s.ds.length - 1, Math.max(0, Math.floor((s.tau - 0.25 * s.dur) / s.gap))) : -1
  const reading = s && s.tau > 0.25 * s.dur && s.tau < s.ds.length * s.gap + s.dur ? s.ds[cur].toFixed(3) : '0.000'
  const pose = (i: number, o: PinPose) => {
    if (!s || !s.ds.length) { const p = inTray(i); o.x = p[0]; o.y = p[1]; o.z = p[2]; o.ax = 0; o.c = 1; return }
    const u = (s.tau - i * s.gap) / s.dur, { g, j } = plan[i], [sx, sy] = slot(k, g, j)
    o.ax = 2; o.bad = s.bad[i]; o.c = 0; o.z = BIN_Z
    if (u <= 0) { const p = inTray(i); o.x = p[0]; o.y = p[1]; o.z = p[2]; o.ax = 0; return }
    const tx = binX(HIST_START + (g + 0.5) * W.w)
    if (u < 0.25) { const v = u / 0.25; o.x = GAUGE.x - 0.16 + v * (CHUTE.x0 - GAUGE.x + 0.16); o.y = GAUGE.y + 0.088 + v * (CHUTE.y0 - GAUGE.y - 0.088 + PIN_D / 2); o.ax = 0 }
    else if (u < 0.75) { const v = (u - 0.25) / 0.5; o.x = CHUTE.x0 + v * (tx - CHUTE.x0); o.y = chuteY(o.x) + PIN_D / 2; o.ax = 0 }
    else if (u < 1) { const v = (u - 0.75) / 0.25, e = v * v; o.x = tx + (sx - tx) * v; o.y = chuteY(tx) + (sy - chuteY(tx)) * e }
    else { o.x = sx; o.y = sy }
  }
  return (
    <group>
      <mesh geometry={geo} castShadow receiveShadow><Painted rough={0.5} metal={0.3} /></mesh>
      {/* 台面：厚实木板，前沿一道钢包边 */}
      <RoundedBox args={[1.9, 0.05, 0.72]} radius={0.01} smoothness={2} position={[GX, BENCH_Y - 0.025, GZ]} castShadow receiveShadow><meshStandardMaterial color="#b98d5a" roughness={0.7} /></RoundedBox>
      <mesh position={[GX, BENCH_Y - 0.03, GZ + 0.362]}><boxGeometry args={[1.9, 0.06, 0.006]} /><Metal kind="steel" grain="brushed" /></mesh>
      {/* 取样盘和它的支架 */}
      <group position={[TRAY.x, TRAY.y, TRAY.z]} rotation-x={-TILT}>
        <RoundedBox args={[0.26, 0.02, 0.26]} radius={0.005} smoothness={2} castShadow receiveShadow><meshStandardMaterial color="#c3c8cb" roughness={0.5} metalness={0.3} /></RoundedBox>
        {[-1, 1].map(sx => <mesh key={sx} position={[sx * 0.126, 0.016, 0]}><boxGeometry args={[0.01, 0.026, 0.26]} /><meshStandardMaterial color="#c3c8cb" roughness={0.5} metalness={0.3} /></mesh>)}
        <mesh position={[0, 0.016, 0.126]}><boxGeometry args={[0.26, 0.026, 0.01]} /><meshStandardMaterial color="#c3c8cb" roughness={0.5} metalness={0.3} /></mesh>
      </group>
      <mesh position={[TRAY.x, PED.top + 0.04, TRAY.z - 0.09]}><boxGeometry args={[0.22, 0.08, 0.02]} /><meshStandardMaterial color="#59626a" roughness={0.5} metalness={0.4} /></mesh>
      {/* 测量台：铝型材搭的架子，四条腿、两道横撑，顶上一块不锈钢板 */}
      {[-1, 1].flatMap(sx => [-1, 1].map(sz => <mesh key={`${sx}${sz}`} position={[PED.x + sx * (PED.w / 2 - 0.02), (PED.top + BENCH_Y) / 2, BIN_Z - 0.03 + sz * (PED.d / 2 - 0.02)]} castShadow><boxGeometry args={[0.03, PED.top - BENCH_Y, 0.03]} /><Metal kind="aluminum" grain="brushed" rough={0.5} /></mesh>))}
      {[BENCH_Y + 0.12, PED.top - 0.03].flatMap(y => [-1, 1].map(sz => <mesh key={`${y}${sz}`} position={[PED.x, y, BIN_Z - 0.03 + sz * (PED.d / 2 - 0.02)]}><boxGeometry args={[PED.w - 0.04, 0.03, 0.03]} /><Metal kind="aluminum" grain="brushed" rough={0.5} /></mesh>))}
      <RoundedBox args={[PED.w + 0.02, 0.014, PED.d + 0.02]} radius={0.004} smoothness={2} position={[PED.x, PED.top + 0.007 - 0.014, BIN_Z - 0.03]} castShadow receiveShadow><Metal kind="stainless" grain="brushed" rough={0.45} /></RoundedBox>
      <Micrometer reading={reading} on={!!s && s.tau > 0 && s.tau < s.ds.length * s.gap + s.dur} />
      <Chute />
      <Bins k={k} />
      <Board k={k} />
      <Pins n={100} pose={pose} />
      {s && s.hist && <Rects s={s} />}
      {s && s.med !== null && <Marker d={s.med} color="#b26bff" drag={s.onDrag} />}
      {s && s.p75 !== null && <Marker d={s.p75} color="#d9a8ff" thin />}
    </group>
  )
}

/** 激光测径仪：铸铁底板上一对发射器、接收器（浅灰外壳、深色窗口），中间一道红色光幕；零件沿 V 形导槽滑过。前面一只控制器，绿色数码管 */
function Micrometer({ reading, on }: { reading: string; on: boolean }) {
  const x = GAUGE.x, y = GAUGE.y
  const shell = <meshStandardMaterial color="#c7cbcd" roughness={0.38} metalness={0.25} />
  return <group position={[x, y, BIN_Z]}>
    <RoundedBox args={[0.26, 0.03, 0.22]} radius={0.006} smoothness={2} position={[0, 0.015, -0.02]} castShadow receiveShadow><Metal kind="iron" grain="cast" /></RoundedBox>
    {/* 发射器（后）和接收器（前），各带一道蓝色腰线 */}
    {[-1, 1].map(sz => <group key={sz} position={[0, 0.105, sz * 0.075 - 0.02]}>
      <RoundedBox args={[0.12, 0.15, 0.05]} radius={0.008} smoothness={3} castShadow receiveShadow>{shell}</RoundedBox>
      <mesh position={[0, 0.045, sz * 0.0255]}><boxGeometry args={[0.121, 0.012, 0.001]} /><meshStandardMaterial color="#2f6a8f" roughness={0.4} /></mesh>
      <mesh position={[0, -0.005, -sz * 0.0255]} rotation-y={sz > 0 ? Math.PI : 0}><planeGeometry args={[0.08, 0.07]} /><meshStandardMaterial color="#111518" roughness={0.08} metalness={0.5} /></mesh>
    </group>)}
    {/* 红色光幕 */}
    <mesh position={[0, 0.1, -0.02]} rotation-y={Math.PI / 2}><planeGeometry args={[0.1, 0.07]} /><meshBasicMaterial color="#ff2a1a" transparent opacity={on ? 0.45 : 0.18} toneMapped={false} side={THREE.DoubleSide} depthWrite={false} /></mesh>
    {/* V 形导槽：穿过光幕 */}
    {[-1, 1].map(sz => <mesh key={sz} position={[0, 0.074, sz * 0.011]} rotation-x={sz * 0.78}><boxGeometry args={[0.36, 0.003, 0.03]} /><Metal kind="stainless" grain="brushed" rough={0.4} /></mesh>)}
    {/* 控制器 */}
    <group position={[0.02, 0, 0.19]}>
      <RoundedBox args={[0.2, 0.07, 0.1]} radius={0.008} smoothness={2} position={[0, 0.035, 0]} castShadow receiveShadow><meshStandardMaterial color="#2a2f33" roughness={0.45} /></RoundedBox>
      <Led text={reading} w={0.15} h={0.04} position={[-0.012, 0.045, 0.0505]} />
      {[0, 1].map(k => <mesh key={k} position={[0.078, 0.028 + k * 0.022, 0.051]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.006, 0.006, 0.004, 16]} /><meshStandardMaterial color={k ? '#35c7b3' : '#d8dcdf'} roughness={0.4} /></mesh>)}
    </group>
  </group>
}

/** 振动料道：一条斜着向右的不锈钢槽，下面一只振动器；料槽上方一排翻板槽口 */
function Chute() {
  const len = Math.hypot(CHUTE.x1 - CHUTE.x0, CHUTE.y1 - CHUTE.y0), a = Math.atan2(CHUTE.y1 - CHUTE.y0, CHUTE.x1 - CHUTE.x0)
  const cx = (CHUTE.x0 + CHUTE.x1) / 2, cy = (CHUTE.y0 + CHUTE.y1) / 2
  return <group>
    <group position={[cx, cy, BIN_Z]} rotation-z={a}>
      <mesh position={[0, -0.003, 0]} castShadow receiveShadow><boxGeometry args={[len, 0.004, 0.1]} /><Metal kind="aluminum" grain="brushed" rough={0.5} /></mesh>
      {[-1, 1].map(sz => <mesh key={sz} position={[0, 0.012, sz * 0.05]} castShadow><boxGeometry args={[len, 0.03, 0.004]} /><Metal kind="aluminum" grain="brushed" rough={0.5} /></mesh>)}
    </group>
    {/* 振动器和两根支腿 */}
    <RoundedBox args={[0.1, 0.07, 0.09]} radius={0.01} position={[CHUTE.x0 + 0.06, chuteY(CHUTE.x0 + 0.06) - 0.055, BIN_Z]} castShadow><meshStandardMaterial color="#2f6a8f" roughness={0.45} /></RoundedBox>
    {[CHUTE.x1 - 0.02].map(x => <mesh key={x} position={[x, (chuteY(x) + BENCH_Y) / 2, BIN_Z - 0.065]} castShadow><boxGeometry args={[0.02, chuteY(x) - BENCH_Y, 0.02]} /><Metal kind="aluminum" grain="brushed" rough={0.5} /></mesh>)}
  </group>
}

/** 一排透明料槽：外框、按组距排的隔板（槽口挡板） */
function Bins({ k }: { k: WidthKey }) {
  const W = WIDTHS[k], depth = 0.1, wall = 0.004, BX1 = binX(HIST_START + W.n * W.w)   // 这一种组距下料槽排到哪里
  const glass = <meshStandardMaterial color="#eaf4f7" transparent opacity={0.035} roughness={0.1} depthWrite={false} envMapIntensity={0.2} />
  return <group>
    {/* 底座：铝型材 */}
    <mesh position={[(BX0 + BXM) / 2, BIN_Y - 0.017, BIN_Z]} castShadow receiveShadow><boxGeometry args={[BXM - BX0 + 0.04, 0.034, depth + 0.03]} /><Metal kind="aluminum" grain="brushed" /></mesh>
    {/* 前后两块亚克力板 */}
    {[-1, 1].map(sz => <mesh key={sz} position={[(BX0 + BX1) / 2, BIN_Y + BIN_H / 2, BIN_Z + sz * depth / 2]} renderOrder={6}><boxGeometry args={[BX1 - BX0, BIN_H, wall]} />{glass}</mesh>)}
    {/* 隔板：每个分组的边界一块，两头的厚一点 */}
    {Array.from({ length: W.n + 1 }, (_, i) => { const x = binX(HIST_START + i * W.w), end = i === 0 || i === W.n; return <mesh key={`${k}${i}`} position={[x, BIN_Y + BIN_H / 2, BIN_Z]} castShadow={end}><boxGeometry args={[end ? 0.008 : 0.003, BIN_H, depth]} />{end ? <Metal kind="aluminum" grain="brushed" /> : <meshStandardMaterial color="#9fbac4" transparent opacity={0.35} roughness={0.12} depthWrite={false} envMapIntensity={0.2} />}</mesh> })}
    {/* 上沿的铝框 */}
    <mesh position={[(BX0 + BX1) / 2, BIN_Y + BIN_H, BIN_Z]}><boxGeometry args={[BX1 - BX0 + 0.012, 0.01, depth + 0.012]} /><Metal kind="aluminum" grain="brushed" /></mesh>
  </group>
}

/** 刻度板：料槽后面，左边纵轴（件数和频率 ÷ 组距），下沿每个分组的边界值 */
function Board({ k }: { k: WidthKey }) {
  const W = WIDTHS[k], w = BXM - BX0 + 0.16, h = BIN_H + 0.04
  const tex = useMemo(() => {
    const PX = 1400, PY = Math.round(PX * h / w), c = document.createElement('canvas'); c.width = PX; c.height = PY
    const g = c.getContext('2d')!, sx = PX / w, x0 = 0.11 * sx, y0 = PY - 0.02 * sx   // 料槽左下角在贴图上的位置
    g.fillStyle = '#eceeea'; g.fillRect(0, 0, PX, PY)
    g.strokeStyle = 'rgba(40,46,50,0.2)'; g.lineWidth = 2
    for (let d = 0; d <= 20; d += 5) { const y = y0 - d * RECT_K * sx; g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + (BXM - BX0) * sx, y); g.stroke() }
    g.fillStyle = '#2a2e31'; g.font = `600 34px ${NUM}`; g.textAlign = 'right'; g.textBaseline = 'middle'
    for (let d = 0; d <= 20; d += 5) g.fillText(String(d), x0 - 14, y0 - d * RECT_K * sx)
    g.save(); g.translate(30, y0 - 10 * RECT_K * sx); g.rotate(-Math.PI / 2); g.textAlign = 'center'; g.font = `600 34px ${FONT}`; g.fillStyle = '#4a5156'; g.fillText('频率 ÷ 组距', 0, 0); g.restore()
    g.fillStyle = '#2a2e31'; g.fillRect(x0 - 2, y0 - 20 * RECT_K * sx, 3, 20 * RECT_K * sx)
    void W
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t
  }, [k, w, h])   // eslint-disable-line react-hooks/exhaustive-deps
  const strip = useMemo(() => {
    const PX = 1600, PY = 150, c = document.createElement('canvas'); c.width = PX; c.height = PY
    const g = c.getContext('2d')!, sx = PX / (BXM - BX0 + 0.04)
    g.fillStyle = '#2b3034'; g.fillRect(0, 0, PX, PY)
    g.fillStyle = '#f0efe8'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `600 ${k === 'w10' ? 46 : 54}px ${NUM}`
    for (let i = 0; i <= W.n; i++) { const x = (0.02 + i * W.w * PER_MM) * sx; g.fillRect(x - 2, 0, 4, 26); if (k !== 'w10' || i % 2 === 0) g.fillText((HIST_START + i * W.w).toFixed(2).slice(k === 'w10' ? 0 : 0), x, 92) }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t
  }, [k])   // eslint-disable-line react-hooks/exhaustive-deps
  return <group>
    <mesh position={[(BX0 + BXM) / 2 - 0.06, BIN_Y + h / 2 - 0.02, BIN_Z - 0.075]} receiveShadow><planeGeometry args={[w, h]} /><meshStandardMaterial map={tex} roughness={0.8} /></mesh>
    <mesh position={[(BX0 + BXM) / 2 - 0.06, BIN_Y + h / 2 - 0.02, BIN_Z - 0.078]}><boxGeometry args={[w + 0.02, h + 0.02, 0.004]} /><meshStandardMaterial color="#8e979c" roughness={0.5} metalness={0.5} /></mesh>
    {/* 底座前面的刻度条：每块隔板下面写边界值 */}
    <mesh position={[(BX0 + BXM) / 2, BIN_Y - 0.017, BIN_Z + 0.0655]} scale={[1, 1, 1]}><planeGeometry args={[BXM - BX0 + 0.04, 0.034]} /><meshBasicMaterial map={strip} toneMapped={false} /></mesh>
  </group>
}

/** 每只料槽前升起的琥珀色矩形：高度是“频率 ÷ 组距”；中位数线左边的部分涂深 */
function Rects({ s }: { s: GaugeState }) {
  const h = s.hist!, W = WIDTHS[s.width]
  const mat = (dark: boolean, on: boolean): ReactNode => <meshStandardMaterial color={dark ? '#d9781a' : '#ffb547'} transparent opacity={on ? 0.78 : dark ? 0.62 : 0.42} roughness={0.5} emissive={dark ? '#b85a00' : '#ff9a2a'} emissiveIntensity={0.18} depthWrite={false} />
  return <group>
    {h.dens.map((d, g) => {
      const x0 = binX(HIST_START + g * W.w), x1 = binX(HIST_START + (g + 1) * W.w), H = d * RECT_K * s.rect
      if (H < 1e-4) return null
      const cut = s.med === null || s.width !== 'w20' ? x0 : Math.min(x1, Math.max(x0, binX(s.med)))
      const on = s.pick === g
      return <group key={`${s.width}${g}`} onClick={(e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); s.onPick?.(g) }}>
        {cut > x0 + 1e-4 && <mesh position={[(x0 + cut) / 2, BIN_Y + H / 2, BIN_Z + 0.056]} renderOrder={7}><boxGeometry args={[cut - x0 - 0.002, H, 0.006]} />{mat(true, on)}</mesh>}
        {x1 > cut + 1e-4 && <mesh position={[(cut + x1) / 2, BIN_Y + H / 2, BIN_Z + 0.056]} renderOrder={7}><boxGeometry args={[x1 - cut - 0.002, H, 0.006]} />{mat(false, on)}</mesh>}
        <mesh position={[(x0 + x1) / 2, BIN_Y + H, BIN_Z + 0.06]}><boxGeometry args={[x1 - x0 - 0.002, 0.003, 0.003]} /><meshBasicMaterial color="#ffd089" toneMapped={false} /></mesh>
      </group>
    })}
  </group>
}

/** 竖线：中位数（紫色）、第 75 百分位数（浅紫）。中位数线能左右拖 */
function Marker({ d, color, thin, drag }: { d: number; color: string; thin?: boolean; drag?: (d: number) => void }) {
  const x = binX(d), top = BIN_Y + BIN_H + 0.03
  const { gl } = useThree(), controls = useThree(st => st.controls) as { enabled: boolean } | null
  const on = useRef(false)
  const up = () => { on.current = false; if (controls) controls.enabled = true; gl.domElement.style.cursor = '' }
  return <group>
    <mesh position={[x, (BIN_Y + top) / 2, BIN_Z + 0.064]} renderOrder={8}><boxGeometry args={[thin ? 0.002 : 0.0035, top - BIN_Y, 0.003]} /><meshBasicMaterial color={color} toneMapped={false} /></mesh>
    {drag && <>
      <mesh position={[x, top + 0.012, BIN_Z + 0.064]} onPointerDown={e => { e.stopPropagation(); on.current = true; if (controls) controls.enabled = false; gl.domElement.style.cursor = 'grabbing' }} onPointerOver={() => { if (!on.current) gl.domElement.style.cursor = 'grab' }} onPointerOut={() => { if (!on.current) gl.domElement.style.cursor = '' }}>
        <sphereGeometry args={[0.011, 20, 14]} /><meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
      {/* 拖动时接住鼠标的一块看不见的板 */}
      <mesh position={[(BX0 + BX1) / 2, BIN_Y + 0.2, BIN_Z + 0.064]}
        onPointerMove={e => { if (!on.current) return; e.stopPropagation(); drag(HIST_START + (Math.min(BX1, Math.max(BX0, e.point.x)) - BX0) / PER_MM) }}
        onPointerUp={up} onPointerLeave={() => on.current && up()}>
        <planeGeometry args={[BX1 - BX0 + 0.6, 0.8]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </>}
  </group>
}
