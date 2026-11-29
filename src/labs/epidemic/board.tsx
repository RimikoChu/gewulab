// 场景里的屏：户外大屏（铝边框、背后的横梁和设备箱、镀锌立柱和混凝土墩）、室内的落地显示屏。
// 屏面由各课自己画：坐标系、逐点描出的曲线、柱子都画进一张画布贴图，dep 变了就重画一次。
import { useEffect, useMemo, useRef } from 'react'
import type { ThreeEvent } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Metal } from '@/lab-kit'

export const FONT = '"PingFang SC","Microsoft YaHei",system-ui,sans-serif'
export const NUM = 'Geist, "Helvetica Neue", Arial, sans-serif'
/** 屏上统一的线色：易感灰白、感染红、康复绿、接种蓝、参考线浅黄 */
export const C = { S: '#d8dee4', I: '#ff5a4a', R: '#46d987', V: '#5aa2ff', E: '#ffb347', guide: '#ffe9a8', ink: '#eef4f6', dim: 'rgba(170,210,232,0.28)', idle: '#8d99a3', cap: '#ffd24a' }
const PPM = 100

export type Draw = (g: CanvasRenderingContext2D, W: number, H: number) => void
export type Mount = 'posts' | 'stand' | 'wall'
/** 一块屏：原点在屏下方的地面上，屏面朝 +z。lift 是屏底离地多高 */
/** onDrag：在屏面上按住拖动时，给出按到的位置（u 从左到右 0–1，v 从下到上 0–1） */
export function Screen({ w, h, lift, draw, dep, mount = 'posts', ppm = PPM, onDrag }: { w: number; h: number; lift: number; draw: Draw; dep: unknown; mount?: Mount; ppm?: number; onDrag?: (u: number, v: number) => void }) {
  const d = mount === 'posts' ? 0.22 : 0.09
  const { tex, g, W, H } = useMemo(() => {
    const c = document.createElement('canvas'); c.width = Math.round(w * ppm); c.height = Math.round(h * ppm)
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
    return { tex: t, g: c.getContext('2d')!, W: c.width, H: c.height }
  }, [w, h, ppm])
  useEffect(() => {
    g.fillStyle = '#22344a'; g.fillRect(0, 0, W, H)
    g.fillStyle = 'rgba(150,180,200,0.04)'; for (let y = 6; y < H - 6; y += 7) for (let x = 6; x < W - 6; x += 7) g.fillRect(x, y, 4, 4)   // 屏的像素点
    draw(g, W, H); tex.needsUpdate = true
  }, [dep, draw, g, W, H, tex])
  useEffect(() => () => tex.dispose(), [tex])
  const postH = lift + h + 0.2, dragging = useRef(false)
  return (
    <group>
      <group position={[0, lift + h / 2, 0]}>
        <RoundedBox args={[w + 0.16, h + 0.16, d]} radius={Math.min(0.04, d / 3)} position={[0, 0, -d / 2 - 0.006]} castShadow receiveShadow><meshStandardMaterial color="#17191c" roughness={0.42} metalness={0.6} /></RoundedBox>
        {[[0, h / 2 + 0.05, w + 0.18, 0.03], [0, -h / 2 - 0.05, w + 0.18, 0.03], [-w / 2 - 0.05, 0, 0.03, h + 0.18], [w / 2 + 0.05, 0, 0.03, h + 0.18]].map(([x, y, a, b], i) => <mesh key={i} position={[x, y, 0.004]}><boxGeometry args={[a, b, 0.024]} /><Metal kind="aluminum" grain="brushed" /></mesh>)}
        <mesh position={[0, 0, 0.002]} {...(onDrag ? {
          onPointerDown: (e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); (e.target as Element).setPointerCapture(e.pointerId); dragging.current = true; if (e.uv) onDrag(e.uv.x, e.uv.y) },
          onPointerMove: (e: ThreeEvent<PointerEvent>) => { if (dragging.current && e.uv) { e.stopPropagation(); onDrag(e.uv.x, e.uv.y) } },
          onPointerUp: (e: ThreeEvent<PointerEvent>) => { dragging.current = false; (e.target as Element).releasePointerCapture?.(e.pointerId) },
          onPointerOver: () => { document.body.style.cursor = 'ew-resize' }, onPointerOut: () => { document.body.style.cursor = '' },
        } : {})}><planeGeometry args={[w, h]} /><meshBasicMaterial map={tex} toneMapped={false} color="#e8edf0" /></mesh>
        {mount === 'posts' && <>
          {[-h * 0.3, h * 0.3].map(y => <mesh key={y} position={[0, y, -d - 0.08]} castShadow><boxGeometry args={[w * 0.92, 0.12, 0.12]} /><Metal kind="steel" grain="brushed" rough={0.5} /></mesh>)}
          <RoundedBox args={[0.7, 0.9, 0.3]} radius={0.03} position={[w * 0.3, -h * 0.1, -d - 0.3]} castShadow><meshStandardMaterial color="#c9ccc8" roughness={0.55} metalness={0.3} /></RoundedBox>
        </>}
      </group>
      {mount === 'posts' && [-w * 0.32, w * 0.32].map(x => <group key={x} position={[x, 0, -d - 0.2]}>
        <mesh position={[0, postH / 2, 0]} castShadow><cylinderGeometry args={[0.09, 0.09, postH, 20]} /><Metal kind="zinc" grain="brushed" rough={0.55} /></mesh>
        <mesh position={[0, 0.15, 0]} castShadow receiveShadow><cylinderGeometry args={[0.32, 0.36, 0.3, 20]} /><meshStandardMaterial color="#a5a39b" roughness={0.95} /></mesh>
      </group>)}
      {mount === 'stand' && <>
        <mesh position={[0, lift / 2, -0.12]} castShadow><boxGeometry args={[0.1, lift, 0.06]} /><Metal kind="aluminum" grain="brushed" /></mesh>
        <mesh position={[0, 0.03, -0.12]} castShadow><boxGeometry args={[0.9, 0.05, 0.6]} /><meshStandardMaterial color="#2a2d30" roughness={0.5} metalness={0.5} /></mesh>
        {[-0.38, 0.38].map(x => [-0.25, 0.25].map(z => <mesh key={`${x}${z}`} position={[x, 0.03, -0.12 + z]}><sphereGeometry args={[0.035, 10, 8]} /><meshStandardMaterial color="#111" /></mesh>))}
      </>}
    </group>
  )
}

// ---------- 画图 ----------
/** 一格坐标系。log 为真时纵轴取对数：yr 是 [lg 下限, lg 上限] */
export interface Plot { x: number; y: number; w: number; h: number; xr: [number, number]; yr: [number, number]; xStep: number; yStep: number; xName: string; yName: string; fs?: number; log?: boolean; yFmt?: (v: number) => string }
export interface Map2 { X: (v: number) => number; Y: (v: number) => number; L: number; R: number; T: number; B: number }
const each = (a: number, b: number, s: number, f: (v: number) => void) => { for (let v = Math.ceil(a / s - 1e-9) * s; v <= b + 1e-9; v += s) f(Math.round(v * 1e6) / 1e6) }
/** 人数的刻度：1 万以上写成“几万” */
export const people = (v: number) => (v >= 10000 ? `${+(v / 10000).toFixed(1)} 万` : String(Math.round(v)))
export function axes(g: CanvasRenderingContext2D, P: Plot): Map2 {
  const fs = P.fs ?? 26, L = P.x + fs * 3.6, R = P.x + P.w - fs * 1.6, T = P.y + fs * 1.9, B = P.y + P.h - fs * 1.6
  const X = (v: number) => L + ((v - P.xr[0]) / (P.xr[1] - P.xr[0])) * (R - L)
  const Yl = (v: number) => B - ((v - P.yr[0]) / (P.yr[1] - P.yr[0])) * (B - T)
  const Y = P.log ? (v: number) => Yl(Math.log10(Math.max(1e-6, v))) : Yl
  g.strokeStyle = C.dim; g.lineWidth = 1.5
  each(P.xr[0], P.xr[1], P.xStep, v => { g.beginPath(); g.moveTo(X(v), B); g.lineTo(X(v), T); g.stroke() })
  each(P.yr[0], P.yr[1], P.yStep, v => { g.beginPath(); g.moveTo(L, Yl(v)); g.lineTo(R, Yl(v)); g.stroke() })
  g.strokeStyle = g.fillStyle = C.ink; g.lineWidth = 4; g.lineCap = 'round'
  g.beginPath(); g.moveTo(L, T - fs * 0.7); g.lineTo(L, B); g.lineTo(R + fs * 0.7, B); g.stroke()
  const ah = fs * 0.45
  g.beginPath(); g.moveTo(R + fs * 0.7 + ah, B); g.lineTo(R + fs * 0.7 - ah * 0.3, B - ah * 0.55); g.lineTo(R + fs * 0.7 - ah * 0.3, B + ah * 0.55); g.closePath(); g.fill()
  g.beginPath(); g.moveTo(L, T - fs * 0.7 - ah); g.lineTo(L - ah * 0.55, T - fs * 0.7 + ah * 0.3); g.lineTo(L + ah * 0.55, T - fs * 0.7 + ah * 0.3); g.closePath(); g.fill()
  g.font = `600 ${fs}px ${NUM}`; g.fillStyle = '#e8eef2'
  g.textAlign = 'center'; g.textBaseline = 'top'; each(P.xr[0], P.xr[1], P.xStep, v => g.fillText(String(v), X(v), B + fs * 0.3))
  g.textAlign = 'right'; g.textBaseline = 'middle'
  each(P.yr[0], P.yr[1], P.yStep, v => { if (v === P.yr[0] && !P.log) return; g.font = `600 ${fs}px ${NUM},${FONT}`; g.fillText(P.yFmt ? P.yFmt(P.log ? 10 ** v : v) : people(P.log ? 10 ** v : v), L - fs * 0.35, Yl(v)) })
  g.font = `700 ${fs}px ${FONT}`; g.fillStyle = C.ink
  g.textAlign = 'right'; g.textBaseline = 'bottom'; g.fillText(P.xName, R + fs * 1.2, B - fs * 0.35)
  g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(P.yName, L + fs * 0.6, T - fs * 0.75)
  return { X, Y, L, R, T, B }
}
/** 一条折线；dots 为真时每个点画一个圆点 */
export function line(g: CanvasRenderingContext2D, M: Map2, pts: [number, number][], color: string, { dots = false, width = 6, alpha = 1, dash = false }: { dots?: boolean; width?: number; alpha?: number; dash?: boolean } = {}) {
  if (!pts.length) return
  g.save(); g.globalAlpha = alpha; g.strokeStyle = g.fillStyle = color; g.lineWidth = width * 1.5; g.lineJoin = g.lineCap = 'round'
  if (dash) g.setLineDash([14, 10])
  g.shadowColor = color; g.shadowBlur = alpha > 0.8 ? 10 : 0
  g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(M.X(x), M.Y(y)) : g.moveTo(M.X(x), M.Y(y)))); g.stroke()
  g.shadowBlur = 0; g.setLineDash([])
  if (dots) for (const [x, y] of pts) { g.beginPath(); g.arc(M.X(x), M.Y(y), Math.max(6, width * 1.3), 0, 6.3); g.fill() }
  g.restore()
}
/** 最新的那个点：大一圈，带白芯 */
export function head(g: CanvasRenderingContext2D, M: Map2, x: number, y: number, color: string, r = 11) {
  g.save(); g.fillStyle = color; g.shadowColor = color; g.shadowBlur = 16; g.beginPath(); g.arc(M.X(x), M.Y(y), r, 0, 6.3); g.fill(); g.shadowBlur = 0
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(M.X(x), M.Y(y), r * 0.45, 0, 6.3); g.fill(); g.restore()
}
/** 虚线（两端都是数据坐标） */
export function dash(g: CanvasRenderingContext2D, M: Map2, a: [number, number], b: [number, number], color = C.guide, width = 3) {
  g.save(); g.strokeStyle = color; g.lineWidth = width; g.setLineDash([14, 10]); g.beginPath(); g.moveTo(M.X(a[0]), M.Y(a[1])); g.lineTo(M.X(b[0]), M.Y(b[1])); g.stroke(); g.restore()
}
/** 图上的一句话（带深色底）；at 是数据坐标 */
export function note(g: CanvasRenderingContext2D, M: Map2, at: [number, number], s: string, { color = C.guide, align = 'left' as CanvasTextAlign, dy = -14, fs = 26 } = {}) {
  g.save(); g.font = `700 ${fs}px ${FONT}`; g.textAlign = align; g.textBaseline = 'bottom'
  const x = M.X(at[0]) + (align === 'left' ? 12 : align === 'right' ? -12 : 0), y = M.Y(at[1]) + dy, w = g.measureText(s).width
  g.fillStyle = 'rgba(14,22,32,0.86)'; g.fillRect(align === 'left' ? x - 6 : align === 'right' ? x - w - 6 : x - w / 2 - 6, y - fs - 4, w + 12, fs + 8)
  g.fillStyle = color; g.fillText(s, x, y); g.restore()
}
/** 一行字（像素坐标） */
export function text(g: CanvasRenderingContext2D, s: string, x: number, y: number, { fs = 28, color = C.ink, align = 'left' as CanvasTextAlign, weight = 600 } = {}) {
  g.save(); g.font = `${weight} ${fs}px ${NUM},${FONT}`; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y); g.restore()
}
/** 圆角矩形条 */
export function bar(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string, alpha = 1) {
  if (w <= 0 || h <= 0) return
  g.save(); g.globalAlpha = alpha; g.fillStyle = color; g.beginPath(); g.roundRect(x, y, w, h, Math.min(5, w / 2, h / 2)); g.fill(); g.restore()
}
/** 图例：一排色块加名字 */
export function legend(g: CanvasRenderingContext2D, items: [string, string][], x: number, y: number, fs = 24) {
  let cx = x
  for (const [col, name] of items) { bar(g, cx, y - fs * 0.18, fs * 1.1, fs * 0.36, col); text(g, name, cx + fs * 1.4, y, { fs, weight: 700 }); g.font = `700 ${fs}px ${FONT}`; cx += fs * 2.2 + g.measureText(name).width }
}
