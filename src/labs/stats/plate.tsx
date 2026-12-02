// 第 6 课的器材：东北角的检验平台。一块 2 m × 1.2 m 的黑色花岗岩平板，四角调平脚；台面蚀刻着坐标格
// （横向：已加工件数，单位百件；纵向：直径比标称值大多少，单位 μm）。五根带磁座的黄铜标记桩立在数据点上，
// 一把钢刀口尺摆成一条直线；每根桩到尺子一段粉色线（残差），线旁平铺一块边长等于残差的粉色方板。
import { useMemo, useRef } from 'react'
import { useThree } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Metal, disc } from '@/lab-kit'
import { makeGranite, NUM, FONT } from './mats'
import { PAIRS } from './physics'
import { POS } from './spots'

export const TOP = 0.9
const PW = 2.0, PD = 1.2
/** 坐标：横向每 1（百件）0.12 m，纵向每 1 μm 0.045 m；原点在平板西南角往里一点 */
export const XK = 0.12, YK = 0.045
export const OX = POS.plate.x - PW / 2 + 0.16, OZ = POS.plate.z + PD / 2 - 0.16
export const at = (x: number, y: number, h = 0): [number, number, number] => [OX + x * XK, TOP + h, OZ - y * YK]

export interface PlateState {
  /** 立起来的标记桩个数（0–5，可以是小数） */
  posts: number
  /** 钢直尺：直线 y = bx + a，显出来的程度（0–1） */
  line: { b: number; a: number } | null
  /** 残差和方板显出来的程度 */
  res: number
  /** (x̄, ȳ) 的橙点 */
  center: boolean
  /** 预测：0–1 */
  pred: number
  /** 拖直尺两端：在 x = 1 和 x = 11 处的 y */
  onDrag?: (end: 0 | 1, y: number) => void
}
const IDLE: PlateState = { posts: 0, line: null, res: 0, center: false, pred: 0 }
export const ENDS = [1, 11] as const
/** 标记桩的盒子：平板西北角 */
const BOX_AT: [number, number, number] = [POS.plate.x - 0.78, TOP + 0.02, POS.plate.z - 0.47]

function useGrid() {
  return useMemo(() => {
    const W = 2048, H = Math.round(2048 * PD / PW), c = document.createElement('canvas'); c.width = W; c.height = H
    const g = c.getContext('2d')!, k = W / PW
    const img = makeGranite().image as HTMLCanvasElement
    for (let x = 0; x < W; x += 512) for (let y = 0; y < H; y += 512) g.drawImage(img, x, y)
    g.fillStyle = 'rgba(150,155,160,0.22)'; g.fillRect(0, 0, W, H)   // 磨过的花岗岩面，比原石亮一点
    const px = (x: number) => (0.16 + x * XK) * k, py = (y: number) => H - (0.16 + y * YK) * k
    g.strokeStyle = 'rgba(240,243,245,0.4)'; g.lineWidth = 3
    for (let x = 0; x <= 14; x++) { g.beginPath(); g.moveTo(px(x), py(-2)); g.lineTo(px(x), py(22)); g.stroke() }
    for (let y = -2; y <= 22; y += 2) { g.beginPath(); g.moveTo(px(0), py(y)); g.lineTo(px(14), py(y)); g.stroke() }
    g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineWidth = 7
    g.beginPath(); g.moveTo(px(0), py(-2)); g.lineTo(px(0), py(22)); g.moveTo(px(0), py(0)); g.lineTo(px(14), py(0)); g.stroke()
    g.fillStyle = '#ffffff'; g.font = `700 46px ${NUM}`; g.textAlign = 'center'; g.textBaseline = 'top'
    for (let x = 2; x <= 14; x += 2) g.fillText(String(x), px(x), py(0) + 10)
    g.textAlign = 'right'; g.textBaseline = 'middle'
    for (let y = 4; y <= 20; y += 4) g.fillText(`+${y}`, px(0) - 10, py(y))
    g.font = `600 40px ${FONT}`; g.textAlign = 'right'; g.textBaseline = 'top'; g.fillText('已加工（百件）', px(14), py(0) + 52)
    g.save(); g.translate(px(0) - 64, py(11)); g.rotate(-Math.PI / 2); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('直径偏大（μm）', 0, 0); g.restore()
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t
  }, [])
}

export function PlateSet({ s = IDLE }: { s?: PlateState }) {
  const grid = useGrid()
  const foot = useMemo(() => disc(0.05, 0.03), [])
  const post = useMemo(() => disc(0.018, 0.03), [])
  const { gl } = useThree(), controls = useThree(st => st.controls) as { enabled: boolean } | null
  const drag = useRef<0 | 1 | null>(null)
  const end = () => { drag.current = null; if (controls) controls.enabled = true; gl.domElement.style.cursor = '' }
  const L = s.line
  // 刀口尺：从 x = 0 到 x = 12.5，按 y = bx + a 摆
  const ruler = L && (() => {
    const p0 = at(0, L.a), p1 = at(12.5, L.b * 12.5 + L.a), dx = p1[0] - p0[0], dz = p1[2] - p0[2]
    return { mid: [(p0[0] + p1[0]) / 2, TOP + 0.02, (p0[2] + p1[2]) / 2] as [number, number, number], len: Math.hypot(dx, dz), rot: -Math.atan2(dz, dx) }
  })()
  const yAt = (x: number) => (L ? L.b * x + L.a : 0)
  return (
    <group>
      {/* 平板：铸铁支架、四角调平脚 */}
      {[-1, 1].flatMap(sx => [-1, 1].map(sz => <group key={`${sx}${sz}`} position={[POS.plate.x + sx * (PW / 2 - 0.2), 0, POS.plate.z + sz * (PD / 2 - 0.16)]}>
        <mesh position={[0, (TOP - 0.2) / 2 + 0.04, 0]} castShadow><boxGeometry args={[0.1, TOP - 0.2 - 0.04, 0.1]} /><meshStandardMaterial color="#3c4a55" roughness={0.5} metalness={0.35} /></mesh>
        <mesh geometry={foot} castShadow><Metal kind="steel" grain="turned" /></mesh>
      </group>))}
      {[-1, 1].map(sz => <mesh key={sz} position={[POS.plate.x, 0.35, POS.plate.z + sz * (PD / 2 - 0.16)]}><boxGeometry args={[PW - 0.4, 0.08, 0.06]} /><meshStandardMaterial color="#3c4a55" roughness={0.5} metalness={0.35} /></mesh>)}
      <mesh position={[POS.plate.x, TOP - 0.21, POS.plate.z]} castShadow><boxGeometry args={[PW - 0.3, 0.06, PD - 0.24]} /><meshStandardMaterial color="#3c4a55" roughness={0.5} metalness={0.35} /></mesh>
      <RoundedBox args={[PW, 0.18, PD]} radius={0.012} smoothness={2} position={[POS.plate.x, TOP - 0.09, POS.plate.z]} castShadow receiveShadow><meshStandardMaterial color="#26282a" roughness={0.4} /></RoundedBox>
      <mesh position={[POS.plate.x, TOP + 0.0005, POS.plate.z]} rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[PW - 0.01, PD - 0.01]} /><meshStandardMaterial map={grid} roughness={0.32} metalness={0.05} /></mesh>
      {/* 没有数据的区域：x 超过 10 的台面变浅 */}
      {s.pred > 0 && <mesh position={[OX + 12 * XK, TOP + 0.001, OZ - 10 * YK]} rotation-x={-Math.PI / 2}><planeGeometry args={[4 * XK, 24 * YK]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.1 * s.pred} depthWrite={false} /></mesh>}
      {/* 一盒标记桩（台角） */}
      <RoundedBox args={[0.26, 0.04, 0.12]} radius={0.01} position={BOX_AT} castShadow><meshStandardMaterial color="#b33a2e" roughness={0.5} /></RoundedBox>
      {/* 标记桩：磁座加黄铜圆头 */}
      {PAIRS.map(([x, y], i) => {
        // 五根桩是已经量过的五个点，一直立在数据点上
        const k = 1, p = at(x, y), b: [number, number, number] = [BOX_AT[0] - 0.08 + i * 0.04, TOP + 0.045, BOX_AT[2]]
        const q: [number, number, number] = [b[0] + (p[0] - b[0]) * k, b[1] + (TOP - b[1]) * k + Math.sin(k * Math.PI) * 0.2, b[2] + (p[2] - b[2]) * k]
        return <group key={i} position={q}>
          <mesh geometry={post} castShadow><meshStandardMaterial color="#1d2124" roughness={0.4} metalness={0.6} /></mesh>
          <mesh position={[0, 0.05, 0]} castShadow><cylinderGeometry args={[0.005, 0.005, 0.04, 12]} /><Metal kind="brass" grain="turned" /></mesh>
          <mesh position={[0, 0.075, 0]} castShadow><sphereGeometry args={[0.016, 24, 16]} /><Metal kind="brass" /></mesh>
        </group>
      })}
      {/* 还没用的刀口尺：平放在平板前沿 */}
      {!ruler && <mesh position={[POS.plate.x + 0.1, TOP + 0.004, POS.plate.z + PD / 2 - 0.06]} rotation-z={Math.PI / 2} castShadow><boxGeometry args={[0.008, 1.5, 0.04]} /><Metal kind="stainless" grain="brushed" rough={0.3} /></mesh>}
      {/* 刀口尺 */}
      {ruler && <group position={ruler.mid} rotation-y={ruler.rot}>
        <mesh castShadow receiveShadow><boxGeometry args={[ruler.len, 0.04, 0.008]} /><Metal kind="stainless" grain="brushed" rough={0.3} /></mesh>
        <mesh position={[0, 0.021, 0]}><boxGeometry args={[ruler.len, 0.003, 0.014]} /><Metal kind="stainless" grain="brushed" rough={0.3} /></mesh>
      </group>}
      {/* 残差：粉色线段，旁边平铺一块边长等于残差的方板 */}
      {L && s.res > 0 && PAIRS.map(([x, y], i) => {
        const e = y - yAt(x); if (Math.abs(e) < 1e-6) return null
        const p = at(x, y), q = at(x, yAt(x)), side = Math.abs(e) * YK * s.res
        return <group key={i}>
          <mesh position={[p[0], TOP + 0.004, (p[2] + q[2]) / 2]}><boxGeometry args={[0.008, 0.003, Math.abs(p[2] - q[2])]} /><meshBasicMaterial color="#ff5fa2" toneMapped={false} /></mesh>
          <mesh position={[p[0] + side / 2 + 0.006, TOP + 0.003, (p[2] + q[2]) / 2 + (Math.abs(p[2] - q[2]) - side) / 2 * Math.sign(q[2] - p[2]) * 0]} rotation-x={-Math.PI / 2}><planeGeometry args={[side, side]} /><meshStandardMaterial color="#ff6fae" transparent opacity={0.5} roughness={0.4} depthWrite={false} /></mesh>
        </group>
      })}
      {s.center && <mesh position={at(6, 9, 0.006)}><cylinderGeometry args={[0.02, 0.02, 0.01, 24]} /><meshStandardMaterial color="#ff9a2a" emissive="#ff8a1f" emissiveIntensity={0.6} /></mesh>}
      {/* 预测：直尺向右延长成虚线；+20 μm 的红色换刀线；交点往下引到横轴 */}
      {L && s.pred > 0 && <group>
        {Array.from({ length: 9 }, (_, k) => { const x0 = 12.5 + k * 0.18; if (x0 > 12.5 + 1.6 * s.pred) return null; const p = at(x0 + 0.06, yAt(x0 + 0.06), 0.004); return <mesh key={k} position={p} rotation-y={-Math.atan2(-L.b * YK, XK)}><boxGeometry args={[0.012 / 0.12 * XK * 1.0, 0.004, 0.006]} /><meshBasicMaterial color="#d8dde0" toneMapped={false} /></mesh> })}
        <mesh position={at(7, 20, 0.004)}><boxGeometry args={[14 * XK * s.pred, 0.003, 0.008]} /><meshBasicMaterial color="#ff3b2f" toneMapped={false} /></mesh>
        {s.pred > 0.99 && (() => { const xc = (20 - L.a) / L.b, p = at(xc, 10, 0.004); return <mesh position={p}><boxGeometry args={[0.005, 0.003, 20 * YK]} /><meshBasicMaterial color="#ff3b2f" transparent opacity={0.7} toneMapped={false} /></mesh> })()}
      </group>}
      {/* 直尺两端的把手：拖它摆一条自己的线 */}
      {L && s.onDrag && ENDS.map((x, k) => <mesh key={k} position={at(x, yAt(x), 0.045)}
        onPointerDown={e => { e.stopPropagation(); drag.current = k as 0 | 1; if (controls) controls.enabled = false; gl.domElement.style.cursor = 'grabbing' }}
        onPointerOver={() => { if (drag.current === null) gl.domElement.style.cursor = 'grab' }} onPointerOut={() => { if (drag.current === null) gl.domElement.style.cursor = '' }}>
        <sphereGeometry args={[0.022, 20, 14]} /><meshStandardMaterial color="#e9edef" roughness={0.3} metalness={0.4} />
      </mesh>)}
      {s.onDrag && <mesh position={[POS.plate.x, TOP + 0.045, POS.plate.z]} rotation-x={-Math.PI / 2}
        onPointerMove={e => { if (drag.current === null) return; e.stopPropagation(); s.onDrag!(drag.current, (OZ - e.point.z) / YK) }} onPointerUp={end} onPointerLeave={() => drag.current !== null && end()}>
        <planeGeometry args={[PW + 1, PD + 1]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>}
    </group>
  )
}
