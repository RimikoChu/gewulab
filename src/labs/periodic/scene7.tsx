// 元素周期律 · 第 7 课的器材：展厅中央立着的透明曲线屏，整面周期表墙在它后面。
// 屏是一块装在拉丝钢底座上的厚玻璃，曲线像画在玻璃上：1~18 号的原子半径，或最高正价和最低负价，每一段用这一行的颜色。
// 预测时镜头推到墙上第 13~15 列：32 号锗那一格盖着挡板，上下左右四个邻居亮起来，揭开挡板对答案。
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { RoundedBox } from '@react-three/drei'
import { Metal, type Label } from '@/lab-kit'
import { FONT } from './mats'
import { GE, periodOf, radiusSeries, sym, valenceSeries } from './physics'
import { CellGlow, Cover, cellAt } from './wall'
import { M, Place, ST, type SpotKey, type V3 } from './world'

const u = (v: number) => v * M
export const SCREEN = { x: ST.l7[0], z: ST.l7[1], w: 2.5, h: 1.45, y0: 0.72 }
export type Curve = 'r' | 'v'
const PCOL = ['', '#c9d1d6', '#5fd0b4', '#ffc65c']

function drawCurve(g: CanvasRenderingContext2D, curve: Curve, k: number) {
  const W = 2048, H = 1190
  g.clearRect(0, 0, W, H)
  g.fillStyle = '#0c1215'; g.fillRect(0, 0, W, H)
  const x0 = 190, x1 = W - 80, y0 = H - 150, y1 = 170
  const sx = (z: number) => x0 + (z - 1) / 17 * (x1 - x0)
  const [lo, hi] = curve === 'r' ? [0, 0.2] : [-5, 8]
  const sy = (v: number) => y0 - (v - lo) / (hi - lo) * (y0 - y1)
  g.fillStyle = '#e9eef0'; g.font = `600 64px ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'top'
  g.fillText(curve === 'r' ? '原子半径（nm）随原子序数的变化' : '最高正价和最低负价随原子序数的变化', x0, 40)
  // 坐标轴和网格
  g.strokeStyle = 'rgba(255,255,255,0.18)'; g.lineWidth = 2; g.font = `500 48px "Helvetica Neue", Arial, sans-serif`; g.fillStyle = 'rgba(255,255,255,0.8)'
  const ticks = curve === 'r' ? [0, 0.05, 0.1, 0.15, 0.2] : [-4, -2, 0, 2, 4, 6, 8]
  g.textAlign = 'right'; g.textBaseline = 'middle'
  for (const t of ticks) { g.beginPath(); g.moveTo(x0, sy(t)); g.lineTo(x1, sy(t)); g.stroke(); g.fillText(curve === 'r' ? t.toFixed(2) : (t > 0 ? `+${t}` : String(t)), x0 - 18, sy(t)) }
  g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x0, y1 - 20); g.lineTo(x0, y0); g.lineTo(x1, y0); g.stroke()
  if (curve === 'v') { g.strokeStyle = 'rgba(255,255,255,0.6)'; g.beginPath(); g.moveTo(x0, sy(0)); g.lineTo(x1, sy(0)); g.stroke() }
  g.textAlign = 'center'; g.textBaseline = 'top'
  for (let z = 1; z <= 18; z++) { g.fillStyle = 'rgba(255,255,255,0.75)'; g.fillText(sym(z), sx(z), y0 + 14); g.fillStyle = 'rgba(255,255,255,0.45)'; g.font = `500 34px "Helvetica Neue", Arial, sans-serif`; g.fillText(String(z), sx(z), y0 + 70); g.font = `500 48px "Helvetica Neue", Arial, sans-serif` }
  // 曲线：按原子序数从小到大一点点画出来，每个周期一段、一种颜色
  const upto = 1 + k * 17
  const series: [number, number][][] = curve === 'r' ? [radiusSeries()] : [valenceSeries().max, valenceSeries().min]
  for (const pts of series) {
    for (const p of [1, 2, 3]) {
      const seg = pts.filter(([z]) => periodOf(z) === p && z <= upto)
      if (!seg.length) continue
      g.strokeStyle = PCOL[p]; g.lineWidth = 10; g.lineJoin = 'round'; g.beginPath(); seg.forEach(([z, v], i) => i ? g.lineTo(sx(z), sy(v)) : g.moveTo(sx(z), sy(v))); g.stroke()
      g.fillStyle = PCOL[p]; for (const [z, v] of seg) { g.beginPath(); g.arc(sx(z), sy(v), 17, 0, Math.PI * 2); g.fill() }
    }
  }
  // 图例
  g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = `500 40px ${FONT}`
  ;[['第一周期', 1], ['第二周期', 2], ['第三周期', 3]].forEach(([t, p], i) => { const x = x1 - 760 + i * 255; g.fillStyle = PCOL[p as number]; g.fillRect(x, 136, 44, 12); g.fillStyle = 'rgba(255,255,255,0.8)'; g.fillText(t as string, x + 56, 142) })
}

export interface P7 { curve: Curve; drawK: number; predK: number; showK: number }
export default function Scene7({ view, p, labels }: { view: SpotKey; p: P7; labels: Label[] }) {
  return <Place at={view} labels={labels}><Gear p={p} /></Place>
}
function Gear({ p }: { p: P7 }) {
  const scr = useMemo(() => { const c = document.createElement('canvas'); c.width = 2048; c.height = 1190; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return { t, g: c.getContext('2d')! } }, [])
  useEffect(() => { drawCurve(scr.g, p.curve, p.drawK); scr.t.needsUpdate = true }, [scr, p.curve, p.drawK])
  const q = useMemo(() => { const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d')!; g.fillStyle = '#23292e'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#ffcf5c'; g.lineWidth = 8; g.strokeRect(10, 10, 236, 236); g.fillStyle = '#ffcf5c'; g.font = `700 150px "Helvetica Neue", Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 128, 136); g.font = `600 34px ${FONT}`; g.fillText('32', 40, 36); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t }, [])
  const S = SCREEN, cx = u(S.x), cz = u(S.z)
  return <>
    {/* 底座：拉丝钢的长条座，两根立柱夹住玻璃 */}
    <RoundedBox args={[u(S.w * 0.7), u(0.08), u(0.42)]} radius={u(0.02)} position={[cx, u(0.04), cz]} castShadow receiveShadow><Metal kind="steel" grain="brushed" /></RoundedBox>
    {[-1, 1].map(s => <group key={s}>
      <mesh position={[cx + s * u(S.w / 2 + 0.03), u((S.y0 + S.h) / 2 + 0.04), cz]} castShadow><boxGeometry args={[u(0.05), u(S.y0 + S.h), u(0.06)]} /><Metal kind="steel" grain="brushed" /></mesh>
      <RoundedBox args={[u(0.24), u(0.03), u(0.42)]} radius={u(0.01)} position={[cx + s * u(S.w / 2 + 0.03), u(0.015), cz]} castShadow><Metal kind="steel" grain="brushed" /></RoundedBox>
    </group>)}
    <RoundedBox args={[u(S.w + 0.06), u(S.h + 0.06), u(0.03)]} radius={u(0.01)} position={[cx, u(S.y0 + S.h / 2), cz - u(0.025)]} castShadow><meshPhysicalMaterial color="#15191c" roughness={0.4} metalness={0.4} /></RoundedBox>
    <mesh position={[cx, u(S.y0 + S.h / 2), cz]} renderOrder={8}><boxGeometry args={[u(S.w), u(S.h), u(0.015)]} /><meshPhysicalMaterial color="#cfe0e2" transparent opacity={0.12} roughness={0.03} clearcoat={1} envMapIntensity={2} depthWrite={false} /></mesh>
    <mesh position={[cx, u(S.y0 + S.h / 2), cz + u(0.009)]} renderOrder={9}><planeGeometry args={[u(S.w - 0.04), u(S.h - 0.04)]} /><meshBasicMaterial map={scr.t} toneMapped={false} /></mesh>
    {/* 墙上：锗那一格的挡板，四个邻居 */}
    <Cover at={cellAt(GE.Z)} k={1 - p.showK} text={q} />
    {GE.neighbors.map((n, i) => <CellGlow key={n.Z} at={cellAt(n.Z)} k={Math.min(1, Math.max(0, p.predK * 5 - i))} color="#7fe3d4" />)}
    {p.showK > 0.5 && <CellGlow at={cellAt(GE.Z)} color="#ffcf5c" k={p.showK} />}
  </>
}
export const screenPoint = (z: number, v: number, curve: Curve): V3 => {
  const S = SCREEN, [lo, hi] = curve === 'r' ? [0, 0.2] : [-5, 8]
  const fx = (190 + (z - 1) / 17 * (2048 - 270)) / 2048, fy = (1190 - 150 - (v - lo) / (hi - lo) * (1190 - 320)) / 1190
  return [u(S.x - S.w / 2 + fx * S.w), u(S.y0 + S.h - fy * S.h), u(S.z + 0.02)]
}
