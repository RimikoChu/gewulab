// 元素周期律 · 第 2 课的器材：展厅中间的斜面插卡台和整面周期表墙。
// 台上两排 18 张手掌大的元素卡（正面符号和原子序数，背面各层电子数）；按“排上墙”，卡片一张张翻面飞到墙上，
// 层数相同的进同一行，最外层电子数相同的进同一列，背面同一种颜色。找位置时墙上亮起一条行光带、一条列光带。
import { useMemo } from 'react'
import * as THREE from 'three'
import { RoundedBox } from '@react-three/drei'
import { Metal, type Label } from '@/lab-kit'
import { FONT } from './mats'
import { cname, shells, sym } from './physics'
import { Band, CELL, CellGlow, Cover, cellAt } from './wall'
import { M, Place, ST, TOP, type V3 } from './world'
import { ease, lerp, seg } from './parts'

const u = (v: number) => v * M
/** 最外层有几个电子 → 卡背的颜色（只用来区分列，不是元素分类色） */
export const OUTER_COL = ['', '#c9784a', '#c7a14a', '#8fae55', '#4fa889', '#4b97b8', '#6f7fc4', '#9a6cbb', '#a8adb2']
const D: V3 = [u(ST.l2[0]), u(TOP + 0.08), u(ST.l2[1])], TILT = 0.5
const CW = 0.22, CH = 0.28
/** 第 i 张卡（i = 原子序数 − 1）在台上的位置 */
function deskAt(i: number): V3 {
  const r = Math.floor(i / 9), c = i % 9, lx = u((c - 4) * 0.27), lz = u((r - 0.5) * 0.33)
  return [D[0] + lx, D[1] + u(0.02) - Math.sin(TILT) * lz, D[2] + Math.cos(TILT) * lz]
}
function cardTex(Z: number, back: boolean) {
  const W = 256, H = 320, c = document.createElement('canvas'); c.width = W; c.height = H
  const g = c.getContext('2d')!, s = shells(Z), col = OUTER_COL[s[s.length - 1]]
  g.fillStyle = back ? col : '#f4f2ec'; g.fillRect(0, 0, W, H)
  g.fillStyle = back ? 'rgba(255,255,255,0.18)' : col; g.fillRect(0, 0, W, 18)
  g.textAlign = 'center'; g.textBaseline = 'middle'
  if (!back) {
    g.fillStyle = '#5a5c60'; g.font = `600 40px ${FONT}`; g.fillText(String(Z), W / 2, 70)
    g.fillStyle = '#1e1f21'; g.font = `700 116px "Helvetica Neue", Arial, sans-serif`; g.fillText(sym(Z), W / 2, 170)
    g.font = `500 40px ${FONT}`; g.fillStyle = '#3a3c40'; g.fillText(cname(Z), W / 2, 262)
  } else {
    g.fillStyle = '#ffffff'; g.font = `700 64px "Helvetica Neue", Arial, sans-serif`; g.fillText(sym(Z), W / 2, 82)
    g.font = `700 ${s.length > 2 ? 58 : 66}px "Helvetica Neue", Arial, sans-serif`; g.fillText(s.join(' · '), W / 2, 196)
    g.font = `500 32px ${FONT}`; g.fillStyle = 'rgba(255,255,255,0.85)'; g.fillText(`${s.length} 层 · 最外层 ${s[s.length - 1]}`, W / 2, 272, W - 20)
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
  return t
}

/** 一张卡在第 t 秒的位置：第 i 张从 i × 0.3 秒起飞，飞 1.3 秒 */
export const CARD_START = 0.3, CARD_FLY = 1.3
function pose(i: number, t: number) {
  const k = ease(seg(t, i * CARD_START, i * CARD_START + CARD_FLY)), a = deskAt(i), b = cellAt(i + 1, 0.045)
  const mid: V3 = [(a[0] + b[0]) / 2, Math.max(a[1], b[1]) + u(1.2), (a[2] + b[2]) / 2 + u(1.0)]
  const q = (x: number, y: number, z: number) => (1 - k) ** 2 * x + 2 * (1 - k) * k * y + k * k * z
  return { p: [q(a[0], mid[0], b[0]), q(a[1], mid[1], b[1]), q(a[2], mid[2], b[2])] as V3, rx: lerp(-Math.PI / 2 + TILT, 0, k), ry: lerp(0, Math.PI, ease(seg(k, 0.1, 0.7))), s: lerp(1, (CELL.inner - 0.02) / CW, k), k }
}

export interface Hi { cells: number[]; row?: number; col?: number; k: number; count?: [number, number] }
export default function Scene2({ t, hi, labels }: { t: number; hi: Hi | null; labels: Label[] }) {
  const tex = useMemo(() => Array.from({ length: 18 }, (_, i) => ({ f: cardTex(i + 1, false), b: cardTex(i + 1, true) })), [])
  return (
    <Place at="l2" labels={labels}>
      <group position={D}>
        <group rotation-x={TILT}>
          <RoundedBox args={[u(2.55), u(0.04), u(0.78)]} radius={u(0.012)} position-y={-u(0.02)} castShadow receiveShadow><meshPhysicalMaterial color="#2b2622" roughness={0.45} clearcoat={0.4} /></RoundedBox>
          <mesh position={[0, u(0.012), u(0.4)]}><boxGeometry args={[u(2.55), u(0.03), u(0.02)]} /><Metal kind="aluminum" grain="brushed" /></mesh>
        </group>
        {[-1, 1].map(s => <group key={s} position={[s * u(1.1), 0, 0]}>
          <mesh position={[0, -u(TOP - 0.05) / 2 - u(0.02), 0]} castShadow><boxGeometry args={[u(0.06), u(TOP - 0.05), u(0.06)]} /><Metal kind="steel" grain="brushed" /></mesh>
          <mesh position={[0, -u(TOP + 0.06), 0]} castShadow><boxGeometry args={[u(0.08), u(0.03), u(0.6)]} /><Metal kind="steel" grain="brushed" /></mesh>
        </group>)}
      </group>
      {/* 1~18 号那几格先盖着，卡片插上去才露出来 */}
      {Array.from({ length: 18 }, (_, i) => <Cover key={i} at={cellAt(i + 1)} k={pose(i, t).k < 1 ? 1 : 0} />)}
      {tex.map((x, i) => {
        const q = pose(i, t)
        return <group key={i} position={q.p} rotation={[q.rx, q.ry, 0]} scale={q.s}>
          <RoundedBox args={[u(CW), u(CH), u(0.004)]} radius={u(0.008)} castShadow><meshStandardMaterial color="#f0eee8" roughness={0.6} /></RoundedBox>
          <mesh position-z={u(0.0025)}><planeGeometry args={[u(CW - 0.012), u(CH - 0.012)]} /><meshStandardMaterial map={x.f} roughness={0.55} /></mesh>
          <mesh position-z={-u(0.0025)} rotation-y={Math.PI}><planeGeometry args={[u(CW - 0.012), u(CH - 0.012)]} /><meshStandardMaterial map={x.b} roughness={0.55} emissive="#ffffff" emissiveMap={x.b} emissiveIntensity={q.k > 0.98 ? 0.35 : 0} /></mesh>
        </group>
      })}
      {hi && <>
        {hi.row && <Band row={hi.row} from={1} to={18} k={hi.k} />}
        {hi.col && <Band col={hi.col} from={1} to={7} k={hi.k} color="#7fe3d4" />}
        {hi.cells.map(z => <CellGlow key={z} at={cellAt(z)} k={hi.k} color="#ffe9a8" />)}
      </>}
    </Place>
  )
}
export { deskAt }
