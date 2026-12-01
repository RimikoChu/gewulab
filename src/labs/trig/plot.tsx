// 户外 LED 屏和屏上的坐标系。屏是深色不透明的：钢框、背后的桁架和立柱、混凝土基础。
// 网格、刻度、数字画进一张贴图；曲线、线段、点、虚线是贴在屏面前面的薄片，参数一变就连续地动。
// 全实验室统一的颜色在 C 里：正弦青色、余弦粉色、角和弧橙色、基准线白色、基准曲线灰色、当前曲线琥珀色。
import { memo, useLayoutEffect, useMemo, type ReactNode } from 'react'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Metal } from '@/lab-kit'
import { canvas, tex, FONT, NUM } from './mats'

export const C = { sin: '#45d6ee', cos: '#ff7eb6', angle: '#ff9a3c', ref: '#ffffff', base: '#8c969e', cur: '#ffc94a', dot: '#ffffff', sym: '#b48cff', hi: '#ffe9a8', ok: '#6fe08a' }

type V3 = [number, number, number]
export interface Tick { v: number; t: string; t2?: string }
export interface AxesIn { w: number; h: number; x: [number, number]; y: [number, number]; xt: Tick[]; yt: Tick[]; yr?: Tick[]; xName: string; yName: string; font?: number; left?: number; xGrid?: number; yGrid?: number; zeroY?: number; title?: string; fix?: { oy: number; sy: number } }
export interface Axes extends AxesIn { sx: number; sy: number; ox: number; oy: number; font: number }
/** 坐标系：面板 w × h（m），四边留出写数字的地方；left 是左边另外留出的宽度 */
export function axes(i: AxesIn): Axes {
  const font = i.font ?? 1.2, mL = (i.left ?? 0) + font * 3.6, mR = font * (i.yr ? 4.2 : 2.6), mB = font * (i.xt.some(t => t.t2) ? 3.4 : 2.2), mT = font * 1.8
  const sx = (i.w - mL - mR) / (i.x[1] - i.x[0]), sy = (i.h - mB - mT) / (i.y[1] - i.y[0])
  if (i.fix) return { ...i, font, sx, sy: i.fix.sy, ox: mL - i.x[0] * sx, oy: i.fix.oy }   // 纵向按给定的比例和位置放：让屏上的高度和实物对齐
  return { ...i, font, sx, sy, ox: mL - i.x[0] * sx, oy: mB - i.y[0] * sy }
}
/** 数据点 (x, y) 在面板上的位置（面板左下角为原点） */
export const pt = (A: Axes, x: number, y: number, z = 0.06): V3 => [A.ox + x * A.sx, A.oy + y * A.sy, z]

function drawAxes(A: Axes) {
  const ppm = Math.min(1536 / A.h, 4096 / A.w), W = Math.round(A.w * ppm), H = Math.round(A.h * ppm)
  const { c, g } = canvas(W, H)
  const px = (x: number) => (A.ox + x * A.sx) * ppm, py = (y: number) => H - (A.oy + y * A.sy) * ppm
  g.fillStyle = '#05090c'; g.fillRect(0, 0, W, H)
  const pitch = Math.max(3, Math.round(ppm * 0.12))
  g.fillStyle = 'rgba(120,150,170,0.06)'
  for (let y = 0; y < H; y += pitch) for (let x = 0; x < W; x += pitch) g.fillRect(x, y, pitch * 0.55, pitch * 0.55)
  const [x0, x1] = A.x, [y0, y1] = A.y, fs = A.font * ppm
  const vline = (x: number) => { g.beginPath(); g.moveTo(px(x), py(y0)); g.lineTo(px(x), py(y1)); g.stroke() }
  const hline = (y: number) => { g.beginPath(); g.moveTo(px(x0), py(y)); g.lineTo(px(x1), py(y)); g.stroke() }
  const each = (a: number, b: number, s: number, f: (v: number) => void) => { for (let v = Math.ceil(a / s - 1e-9) * s; v <= b + 1e-9; v += s) f(v) }
  g.lineWidth = Math.max(1, fs * 0.04); g.strokeStyle = 'rgba(150,200,225,0.10)'
  if (A.xGrid) each(x0, x1, A.xGrid, vline)
  if (A.yGrid) each(y0, y1, A.yGrid, hline)
  g.strokeStyle = 'rgba(160,210,232,0.24)'; g.lineWidth = Math.max(1.5, fs * 0.06)
  A.xt.forEach(t => vline(t.v)); A.yt.forEach(t => hline(t.v))
  const ay = A.zeroY ?? Math.max(y0, Math.min(y1, 0)), ax = x0, lw = Math.max(3, fs * 0.1), ah = fs * 0.55
  const ex = px(x1) + fs * 1.0, ey = py(y1) - fs * 0.9
  g.strokeStyle = g.fillStyle = '#eef4f6'; g.lineWidth = lw; g.lineCap = 'round'
  g.beginPath(); g.moveTo(px(x0), py(ay)); g.lineTo(ex, py(ay)); g.stroke()
  g.beginPath(); g.moveTo(px(ax), py(y0)); g.lineTo(px(ax), ey); g.stroke()
  g.beginPath(); g.moveTo(ex + ah, py(ay)); g.lineTo(ex - ah * 0.3, py(ay) - ah * 0.55); g.lineTo(ex - ah * 0.3, py(ay) + ah * 0.55); g.closePath(); g.fill()
  g.beginPath(); g.moveTo(px(ax), ey - ah); g.lineTo(px(ax) - ah * 0.55, ey + ah * 0.3); g.lineTo(px(ax) + ah * 0.55, ey + ah * 0.3); g.closePath(); g.fill()
  g.font = `600 ${Math.round(fs)}px ${NUM}`; g.fillStyle = '#e6eef1'
  g.textAlign = 'center'; g.textBaseline = 'top'
  for (const t of A.xt) {
    if (t.v !== x0) g.fillRect(px(t.v) - lw / 2, py(ay) - fs * 0.25, lw, fs * 0.5)
    const yy = Math.max(py(ay), py(y0)) + fs * 0.35
    if (t.t) g.fillText(t.t, px(t.v), yy)
    if (t.t2) { g.save(); g.font = `500 ${Math.round(fs * 0.78)}px ${NUM}`; g.fillStyle = 'rgba(230,238,241,0.6)'; g.fillText(t.t2, px(t.v), yy + fs * 1.2); g.restore() }
  }
  g.textAlign = 'right'; g.textBaseline = 'middle'
  for (const t of A.yt) { g.fillRect(px(ax) - fs * 0.25, py(t.v) - lw / 2, fs * 0.5, lw); g.fillText(t.t, px(ax) - fs * 0.45, py(t.v)) }
  if (A.yr) { g.save(); g.textAlign = 'left'; g.font = `500 ${Math.round(fs * 0.85)}px ${NUM}`; g.fillStyle = 'rgba(230,238,241,0.6)'; for (const t of A.yr) g.fillText(t.t, px(x1) + fs * 0.5, py(t.v)); g.restore() }
  g.font = `600 ${Math.round(fs * 0.95)}px ${FONT}`; g.fillStyle = '#eef4f6'
  g.textAlign = 'right'; g.textBaseline = 'bottom'; g.fillText(A.xName, ex + ah, py(ay) - fs * 0.4)
  g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(A.yName, px(ax) + fs * 0.7, ey + fs * 0.2)
  if (A.title) { g.font = `700 ${Math.round(fs * 1.05)}px ${FONT}`; g.fillStyle = '#ffe9a8'; g.textAlign = 'right'; g.textBaseline = 'top'; g.fillText(A.title, W - fs * 0.6, fs * 0.35) }
  return tex(c)
}

/** 坐标系面板：左下角在 (0, 0)，朝 +z。children 用面板坐标 */
export const Panel = memo(function Panel({ A, children, opacity = 1 }: { A: Axes; children?: ReactNode; opacity?: number }) {
  const map = useMemo(() => drawAxes(A), [A])
  return (
    <group>
      <mesh position={[A.w / 2, A.h / 2, 0.02]}><planeGeometry args={[A.w, A.h]} /><meshBasicMaterial map={map} toneMapped={false} color="#d4dadd" transparent={opacity < 1} opacity={opacity} /></mesh>
      {children}
    </group>
  )
})

/** 立在地上的 LED 屏：原点在屏下方地面的中点，屏面朝 +z；屏面左下角在 (−w/2, lift, 0)。legs 是立柱的根数 */
export const Screen = memo(function Screen({ w, h, lift, legs = 2 }: { w: number; h: number; lift: number; legs?: number }) {
  const f = Math.max(0.3, w * 0.006), d = Math.max(0.6, w * 0.012), legH = lift + h * 0.8, lr = Math.max(0.28, w * 0.006, lift * 0.02)
  const xs = Array.from({ length: legs }, (_, i) => (legs === 1 ? 0 : -w * 0.42 + i * (w * 0.84) / (legs - 1)))
  return (
    <group>
      <group position={[0, lift, 0]}>
        <RoundedBox args={[w + f * 2, h + f * 2, d]} radius={f * 0.3} position={[0, h / 2, -d / 2 - 0.01]} castShadow receiveShadow><meshStandardMaterial color="#1b1f23" roughness={0.5} metalness={0.55} /></RoundedBox>
        <mesh position={[0, h / 2, -0.005]}><planeGeometry args={[w, h]} /><meshStandardMaterial color="#070a0c" roughness={0.35} /></mesh>
        {/* 顶上的铝遮雨檐、背后的横梁 */}
        <mesh position={[0, h + f + 0.1, d * 0.2]} rotation-x={0.18} castShadow><boxGeometry args={[w + f * 2 + 0.4, Math.max(0.08, f * 0.25), d * 1.6]} /><Metal kind="aluminum" grain="brushed" /></mesh>
        {[0.2, 0.5, 0.8].map(k => <mesh key={k} position={[0, h * k, -d - lr]} castShadow><boxGeometry args={[w * 0.94, lr * 1.3, lr * 1.3]} /><Metal kind="steel" grain="brushed" rough={0.5} /></mesh>)}
        {/* 屏框上的分缝：LED 屏是一块块箱体拼起来的 */}
        {Array.from({ length: Math.max(0, Math.round(w / (h / 3)) - 1) }, (_, i) => <mesh key={i} position={[-w / 2 + (i + 1) * w / Math.round(w / (h / 3)), h / 2, -0.004]}><planeGeometry args={[Math.max(0.03, w * 0.0008), h]} /><meshBasicMaterial color="#000000" /></mesh>)}
      </group>
      {xs.map(x => <group key={x} position={[x, 0, -d - lr * 2.2]}>
        <mesh position={[0, legH / 2, 0]} castShadow><cylinderGeometry args={[lr, lr * 1.1, legH, 24]} /><meshStandardMaterial color="#c3c7ca" metalness={0.6} roughness={0.42} /></mesh>
        {legs > 2
          ? <mesh position={[0, 1.2, 0]} castShadow><boxGeometry args={[lr * 6, 1.2, 4.2]} /><meshStandardMaterial color="#d8b43a" metalness={0.3} roughness={0.5} /></mesh>
          : <mesh position={[0, 0.5, 0]} castShadow receiveShadow><boxGeometry args={[lr * 5.5, 1, lr * 5.5]} /><meshStandardMaterial color="#a9a69e" roughness={0.92} /></mesh>}
        <mesh position={[0, 1.02, 0]}><cylinderGeometry args={[lr * 1.7, lr * 1.7, 0.06, 24]} /><Metal kind="steel" grain="cast" /></mesh>
      </group>)}
      {/* 屏抬得高时，立柱之间每隔一段加一道横撑 */}
      {legs > 2 && xs.slice(1).map((x, i) => Array.from({ length: Math.floor(legH / 16) }, (_, k) => <mesh key={`${i}-${k}`} position={[(x + xs[i]) / 2, 8 + k * 16, -d - lr * 2.2]} castShadow><boxGeometry args={[x - xs[i], lr * 0.9, lr * 0.9]} /><meshStandardMaterial color="#c3c7ca" metalness={0.6} roughness={0.42} /></mesh>))}
    </group>
  )
})

/** 一条曲线 y = f(x)，x 从 a 画到 b：画成面板上的一条宽带。超出纵轴范围的部分压在边上 */
export function Curve({ A, f, a, b, color, width = 0.5, opacity = 1, z = 0.08, n = 360 }: { A: Axes; f: (x: number) => number; a: number; b: number; color: string; width?: number; opacity?: number; z?: number; n?: number }) {
  const geo = useMemo(() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((n + 1) * 2 * 3), 3)); const idx: number[] = []; for (let i = 0; i < n; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(idx); return g }, [n])
  useLayoutEffect(() => {
    const p = geo.attributes.position as THREE.BufferAttribute
    const lo = Math.max(a, A.x[0]), hi = Math.min(b, A.x[1]), pts: [number, number][] = []
    for (let i = 0; i <= n; i++) { const x = lo + (hi - lo) * i / n, y = Math.max(A.y[0], Math.min(A.y[1], f(x))); pts.push([A.ox + x * A.sx, A.oy + y * A.sy]) }
    for (let i = 0; i <= n; i++) {
      const p0 = pts[Math.max(0, i - 1)], p1 = pts[Math.min(n, i + 1)], dx = p1[0] - p0[0], dy = p1[1] - p0[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * width / 2, ny = dx / l * width / 2
      p.setXYZ(i * 2, pts[i][0] + nx, pts[i][1] + ny, z); p.setXYZ(i * 2 + 1, pts[i][0] - nx, pts[i][1] - ny, z)
    }
    p.needsUpdate = true; geo.computeBoundingSphere()
  })
  if (b - a < 1e-6) return null
  return <mesh geometry={geo} renderOrder={3} frustumCulled={false}><meshBasicMaterial color={color} toneMapped={false} transparent opacity={opacity} depthWrite={false} side={THREE.DoubleSide} /></mesh>
}

/** 一段实线（两个数据点） */
export function Seg({ A, p, q, color, width = 0.35, opacity = 1, z = 0.09 }: { A: Axes; p: [number, number]; q: [number, number]; color: string; width?: number; opacity?: number; z?: number }) {
  const P = new THREE.Vector3(...pt(A, ...p, z)), Q = new THREE.Vector3(...pt(A, ...q, z)), l = P.distanceTo(Q)
  if (l < 1e-4) return null
  return <mesh renderOrder={4} position={P.clone().add(Q).multiplyScalar(0.5)} rotation-z={Math.atan2(Q.y - P.y, Q.x - P.x)}><planeGeometry args={[l, width]} /><meshBasicMaterial color={color} toneMapped={false} transparent opacity={opacity} depthWrite={false} /></mesh>
}
/** 虚线 */
export function Dash({ A, p, q, color = C.hi, width = 0.25, gap = 1.4, opacity = 0.9 }: { A: Axes; p: [number, number]; q: [number, number]; color?: string; width?: number; gap?: number; opacity?: number }) {
  const P = new THREE.Vector3(...pt(A, ...p, 0.085)), Q = new THREE.Vector3(...pt(A, ...q, 0.085)), l = P.distanceTo(Q)
  if (l < 1e-3) return null
  const n = Math.max(1, Math.round(l / gap)), rot = Math.atan2(Q.y - P.y, Q.x - P.x), out: ReactNode[] = []
  for (let i = 0; i < n; i++) { const a = P.clone().lerp(Q, i / n), c = P.clone().lerp(Q, (i + 0.55) / n); out.push(<mesh key={i} position={a.clone().add(c).multiplyScalar(0.5)} rotation-z={rot} renderOrder={4}><planeGeometry args={[a.distanceTo(c), width]} /><meshBasicMaterial color={color} toneMapped={false} transparent opacity={opacity} depthWrite={false} /></mesh>) }
  return <group>{out}</group>
}
/** 点：实心圆加一圈深色边 */
export function Dot({ A, x, y, color = C.dot, r = 0.7 }: { A: Axes; x: number; y: number; color?: string; r?: number }) {
  return (
    <group position={pt(A, x, y, 0.11)}>
      <mesh renderOrder={5}><circleGeometry args={[r * 1.4, 32]} /><meshBasicMaterial color="#071014" toneMapped={false} transparent depthWrite={false} /></mesh>
      <mesh position={[0, 0, 0.01]} renderOrder={6}><circleGeometry args={[r, 32]} /><meshBasicMaterial color={color} toneMapped={false} transparent depthWrite={false} /></mesh>
    </group>
  )
}
/** 一段区间的竖带 */
export function Band({ A, x0, x1, color, opacity = 0.18, y0 = A.y[0], y1 = A.y[1] }: { A: Axes; x0: number; x1: number; color: string; opacity?: number; y0?: number; y1?: number }) {
  const a = pt(A, x0, y0), b = pt(A, x1, y1)
  return <mesh position={[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0.04]} renderOrder={2}><planeGeometry args={[Math.max(1e-3, b[0] - a[0]), Math.max(1e-3, b[1] - a[1])]} /><meshBasicMaterial color={color} toneMapped={false} transparent opacity={opacity} depthWrite={false} /></mesh>
}
/** 双箭头：两个数据点之间，两头各一个三角 */
export function Span({ A, p, q, color, width = 0.3 }: { A: Axes; p: [number, number]; q: [number, number]; color: string; width?: number }) {
  const P = new THREE.Vector3(...pt(A, ...p, 0.1)), Q = new THREE.Vector3(...pt(A, ...q, 0.1)), rot = Math.atan2(Q.y - P.y, Q.x - P.x), hl = width * 3.4
  const tri = (at: THREE.Vector3, r: number) => <mesh position={at} rotation-z={r - Math.PI / 2} renderOrder={5}><coneGeometry args={[width * 1.8, hl, 3]} /><meshBasicMaterial color={color} toneMapped={false} transparent depthWrite={false} /></mesh>
  const d = Q.clone().sub(P).normalize().multiplyScalar(hl / 2)
  return <group>
    <Seg A={A} p={p} q={q} color={color} width={width} z={0.1} />
    {tri(Q.clone().sub(d), rot)}{tri(P.clone().add(d), rot + Math.PI)}
  </group>
}
