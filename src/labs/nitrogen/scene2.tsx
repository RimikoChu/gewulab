// 氮的旅程 · 第 2 课的画面：田边棚子里的一张实验台——一支 30 mL 的大试管、滴了石蕊的玻璃水槽、装着氧气的注射器；
// 棚外两只雨水采样瓶。实验台 1 个单位约 2.8 厘米。
import { useMemo } from 'react'
import * as THREE from 'three'
import { Led, Metal, Painted, lathe, mergeParts, shell, useLiftDrag, type Label, type Part } from '@/lab-kit'
import { clamp01, lerp, makeWood, rng, seg, tube, type V3 } from './kit'
import { C, Dots, Lens, React2, pair, spread } from './lens'
import { Rain, once } from './land'
import { benchTex, makeSign, rep, tagTex } from './mats'
import { box, cyl } from './steel'
import { At, OX, Spot } from './stage'
import { PH, TUBE, afterO2, no2Water } from './physics'

const woodTex = once(() => makeWood('#a07c50', '70,48,26', '200,168,120', 5, 7))
/** 棚外的田和树：离得远，虚了，也压暗了，好让台上的玻璃看得清 */
const blurTex = once(() => {
  const W = 1024, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!, r = rng(15), q = g.createLinearGradient(0, 0, 0, H)
  for (const [k, v] of [[0, '#3f6b8e'], [0.3, '#6d93a8'], [0.42, '#86a2a4'], [0.5, '#4a6250'], [0.6, '#56684a'], [0.8, '#434f3a'], [1, '#2c3628']] as const) q.addColorStop(k, v)
  g.fillStyle = q; g.fillRect(0, 0, W, H)
  const blob = (x: number, y: number, R: number, col: string, a: number) => { for (const ox of [0, W, -W]) { const p = g.createRadialGradient(x + ox, y, 0, x + ox, y, R); p.addColorStop(0, `rgba(${col},${a})`); p.addColorStop(0.55, `rgba(${col},${a * 0.75})`); p.addColorStop(1, `rgba(${col},0)`); g.fillStyle = p; g.fillRect(x + ox - R, y - R, R * 2, R * 2) } }
  for (let i = 0; i < 90; i++) blob(r() * W, H * (0.4 + r() * 0.09), 20 + r() * 30, r() < 0.5 ? '34,56,36' : '58,84,48', 0.5)
  for (let i = 0; i < 60; i++) blob(r() * W, H * (0.36 + r() * 0.1), 7 + r() * 9, '158,182,120', 0.16)
  for (let i = 0; i < 40; i++) blob(r() * W, H * (0.56 + r() * 0.4), 40 + r() * 60, r() < 0.5 ? '112,132,62' : '42,62,34', 0.2)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
})
/** 棚子里的台面和外面的田 */
export function BenchGround() {
  const top = useMemo(() => rep(benchTex(), 9, 3), []), w = useMemo(() => rep(woodTex(), 6, 0.35), [])
  return <>
    <mesh position={[0, -0.22, -0.4]} castShadow receiveShadow><boxGeometry args={[40, 0.44, 8.6]} /><meshStandardMaterial map={top} roughness={0.42} envMapIntensity={0.8} /></mesh>
    <mesh position={[0, -1.2, 3.7]} receiveShadow><boxGeometry args={[40, 1.5, 0.2]} /><meshStandardMaterial map={w} roughness={0.75} /></mesh>
    <mesh position={[0, -6, 2.6]}><boxGeometry args={[40, 8.2, 0.2]} /><meshStandardMaterial color="#4f4232" roughness={0.9} /></mesh>
    <mesh position={[0, 3.5, 6]}><cylinderGeometry args={[40, 40, 46, 48, 1, true, Math.PI * 0.42, Math.PI * 1.16]} /><meshBasicMaterial map={blurTex()} side={THREE.BackSide} fog={false} /></mesh>
  </>
}

// ---------- 器材 ----------
/** 薄玻璃：只画朝外的一面，里面的颜色才看得清 */
const Thin = ({ opacity = 0.1 }: { opacity?: number }) => <meshPhysicalMaterial color="#4f7076" transparent opacity={opacity} roughness={0.06} clearcoat={1} clearcoatRoughness={0.05} envMapIntensity={0.9} depthWrite={false} />
const R = 0.5, LEN = 3.9, WALL = 0.05, WATER = 1.15, UP = 2.2, DOWN = 0.42, TX = 0.1   // 试管内半径、装 30 mL 的长度、管壁、水槽的水面、管口的两个高度
const DOME = 0.44
const yOf = (v: number) => v / TUBE * LEN                          // 从管口往上，v mL 水到哪里
const SY = 0.85, SR = 0.56, SL = 2.55, SX = 3.65, O2MAX = 25         // 注射器：针嘴朝下，筒底高度、半径、满刻度的长度
const tubeGeo = once(() => shell([[R + WALL, 0], [R + WALL + 0.06, 0.02], [R + WALL + 0.06, 0.09], [R + WALL, 0.14], [R + WALL, LEN - DOME], ...Array.from({ length: 10 }, (_, i) => { const a = (i + 1) / 10 * Math.PI / 2; return [(R + WALL) * Math.cos(a), LEN - DOME + (DOME + 0.12) * Math.sin(a)] as [number, number] })], WALL, { segs: 48 }))
/** 试管里某一段的形状（从 y0 到 y1，顶上跟着圆底收进去） */
const inside = (y0: number, y1: number) => {
  const rr = (y: number) => (y < LEN - DOME ? R : R * Math.sqrt(Math.max(0, 1 - ((y - LEN + DOME) / (DOME + 0.08)) ** 2))), p: [number, number][] = [[0, y0], [rr(y0), y0]]
  for (let i = 1; i <= 14; i++) { const y = lerp(y0, y1, i / 14); p.push([rr(y), y]) }
  p.push([0, y1]); return p.map(q => new THREE.Vector2(q[0] * 0.985, q[1]))
}
function Fill({ y0, y1, children, order }: { y0: number; y1: number; children: React.ReactNode; order: number }) {
  const g = useMemo(() => (y1 - y0 < 0.01 ? null : new THREE.LatheGeometry(inside(y0, y1), 36)), [y0, y1])
  return g && <mesh geometry={g} renderOrder={order}>{children}</mesh>
}
/** 试管壁上的刻度：每 5 mL 一道，10 mL 有数字 */
const scaleTex = once(() => {
  const W = 256, H = 1024, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!
  g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.font = '700 64px "PingFang SC", sans-serif'; g.textBaseline = 'middle'
  for (let v = 0; v <= 30; v += 1) { const y = H - 24 - v / 30 * (H - 48), big = v % 10 === 0, mid = v % 5 === 0; g.lineWidth = big ? 8 : 5; g.beginPath(); g.moveTo(0, y); g.lineTo(big ? 90 : mid ? 64 : 36, y); g.stroke(); if (big && v && v < 30) g.fillText(`${v}`, 108, y) }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t
})
/** 一道两头淡出的反光 */
const gleam = once(() => { const c = document.createElement('canvas'); c.width = 64; c.height = 256; const g = c.getContext('2d')!, d = g.createImageData(64, 256); for (let y = 0; y < 256; y++) for (let x = 0; x < 64; x++) { const i = (y * 64 + x) * 4, u = Math.sin(x / 63 * Math.PI), v = Math.min(1, y / 40, (255 - y) / 40); d.data[i] = d.data[i + 1] = d.data[i + 2] = 255; d.data[i + 3] = 255 * u * u * v } g.putImageData(d, 0, 0); return new THREE.CanvasTexture(c) })
function Trough() {
  const W = 5.0, D = 2.9, H = 1.55, t = 0.1, g = useMemo(() => mergeParts([box(0, 0, 0, W, t, D, '#ffffff'), box(0, t, D / 2 - t / 2, W, H, t, '#ffffff'), box(0, t, -D / 2 + t / 2, W, H, t, '#ffffff'), box(-W / 2 + t / 2, t, 0, t, H, D - 2 * t, '#ffffff'), box(W / 2 - t / 2, t, 0, t, H, D - 2 * t, '#ffffff')]), [])
  const rim = useMemo(() => mergeParts([box(0, H + t, D / 2 - t / 2, W, 0.05, t, '#e8f4f4'), box(0, H + t, -D / 2 + t / 2, W, 0.05, t, '#e8f4f4'), box(-W / 2 + t / 2, H + t, 0, t, 0.05, D, '#e8f4f4'), box(W / 2 - t / 2, H + t, 0, t, 0.05, D, '#e8f4f4'), ...[-1, 1].map(s => box(s * (W / 2 - 0.02), t, D / 2 - 0.02, 0.04, H, 0.04, '#e8f4f4'))]), [])
  return <group>
    <mesh geometry={g} renderOrder={8}><Thin opacity={0.1} /></mesh><mesh geometry={rim} renderOrder={9}><meshPhysicalMaterial color="#86a6ab" transparent opacity={0.3} roughness={0.1} clearcoat={1} depthWrite={false} /></mesh>
    <mesh position={[0, (WATER + t) / 2, 0]} renderOrder={3}><boxGeometry args={[W - 2 * t - 0.01, WATER - t, D - 2 * t - 0.01]} /><meshPhysicalMaterial color="#5b3d9a" transparent opacity={0.62} roughness={0.08} depthWrite={false} /></mesh>
    <mesh position={[0, WATER, 0]} rotation-x={-Math.PI / 2} renderOrder={4}><planeGeometry args={[W - 2 * t, D - 2 * t]} /><meshPhysicalMaterial color="#7a5cb8" transparent opacity={0.55} roughness={0.05} clearcoat={1} depthWrite={false} /></mesh>
  </group>
}
function Stand({ x, z, h, arms }: { x: number; z: number; h: number; arms: { y: number; to: [number, number]; r: number }[] }) {
  const g = useMemo(() => mergeParts([box(x, 0, z, 1.9, 0.16, 1.3, '#3d4b52'), box(x, 0.16, z, 0.5, 0.14, 0.5, '#3d4b52')]), [x, z])
  const cl = useMemo(() => { const P: Part[] = [cyl(x, h + 0.2, z, 0.1, 0.06, '#3d4b52')]; for (const a of arms) { P.push(box(x, a.y - 0.16, z, 0.34, 0.32, 0.34, '#5a666c'), cyl(x + 0.24, a.y - 0.06, z + 0.08, 0.07, 0.12, '#c8ccce')) } return mergeParts(P) }, [arms, x, z])
  const jaws = useMemo(() => arms.map(a => { const dx = a.to[0] - x, dz = a.to[1] - z, L = Math.hypot(dx, dz), an = Math.atan2(dz, dx); return { a, L, an } }), [arms, x, z])
  return <group>
    <mesh geometry={g} castShadow receiveShadow><Painted rough={0.5} metal={0.4} /></mesh><mesh position={[x, h / 2 + 0.2, z]} castShadow><cylinderGeometry args={[0.085, 0.085, h, 18]} /><Metal kind="steel" grain="brushed" /></mesh><mesh geometry={cl} castShadow><Painted rough={0.4} metal={0.6} /></mesh>
    {jaws.map(({ a, L, an }, i) => <group key={i} position={[x, a.y, z]} rotation-y={-an}>
      <mesh position-x={(L - a.r) / 2} rotation-z={Math.PI / 2} castShadow><cylinderGeometry args={[0.05, 0.05, L - a.r, 12]} /><Metal kind="steel" grain="brushed" /></mesh>
      <mesh position-x={L} rotation-x={Math.PI / 2} castShadow><torusGeometry args={[a.r + 0.05, 0.06, 10, 40, Math.PI * 1.55]} /><meshStandardMaterial color="#7d3b2c" roughness={0.7} /></mesh>
    </group>)}
  </group>
}
const ARM_S = [{ y: 2.6, to: [SX, 0] as [number, number], r: SR + 0.05 }]
/** 注射器：竖着夹在架子上，针嘴朝下。v 是里面的氧气（mL） */
function Syringe({ v, onO2, onEnd }: { v: number; onO2: (used: number) => void; onEnd: () => void }) {
  const about = useMemo(() => new THREE.Vector3(OX.bench + SX, 4, 0), []), drag = useLiftDrag((O2MAX - v) / O2MAX * SL, SL, d => onO2(Math.round(d / SL * O2MAX * 2) / 2), about, onEnd)
  const g = useMemo(() => ({ body: lathe([[0.07, -0.42], [0.1, -0.42], [0.1, -0.1], [SR * 0.7, -0.04], [SR + 0.03, 0.06], [SR + 0.03, SL + 0.34], [SR + 0.22, SL + 0.36], [SR + 0.22, SL + 0.44], [SR, SL + 0.44], [SR, 0.08], [0.07, -0.02]], { segs: 40 }), plug: lathe([[0, 0], [SR * 0.85, 0.02], [SR * 0.97, 0.1], [SR * 0.97, 0.16], [SR * 0.88, 0.2], [SR * 0.97, 0.24], [SR * 0.97, 0.36], [0, 0.4]], { segs: 32 }) }), [])
  const rod = useMemo(() => mergeParts([box(0, 0.4, 0, 0.36, SL + 0.4, 0.07, '#eef1f0'), box(0, 0.4, 0, 0.07, SL + 0.4, 0.36, '#eef1f0'), { p: [0, SL + 0.85, 0], s: [0.36, 0.1, 0.36], c: '#eef1f0', cyl: true }]), []), y = v / O2MAX * SL + 0.08
  const marks = useMemo(() => { const c = document.createElement('canvas'); c.width = 256; c.height = 1024; const q = c.getContext('2d')!; q.fillStyle = q.strokeStyle = '#1d2b33'; q.font = '700 66px sans-serif'; q.textBaseline = 'middle'; for (let i = 0; i <= 25; i++) { const yy = 1000 - i / 25 * 976, b = i % 5 === 0; q.lineWidth = b ? 9 : 5; q.beginPath(); q.moveTo(0, yy); q.lineTo(b ? 90 : 50, yy); q.stroke(); if (b && i && i < 25) q.fillText(`${i}`, 108, yy) } const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t }, [])
  return <group position={[SX, SY, 0]}>
    <group position-y={y} {...drag}><mesh geometry={g.plug} castShadow><meshStandardMaterial color="#22282b" roughness={0.6} /></mesh><mesh geometry={rod} castShadow><Painted rough={0.45} metal={0} /></mesh><mesh position-y={SL * 0.6} visible={false}><cylinderGeometry args={[0.75, 0.75, SL + 1.4, 10]} /></mesh></group>
    <mesh geometry={g.body} renderOrder={8}><Thin opacity={0.16} /></mesh>
    <mesh position={[0, 0.08 + SL / 2, 0]} rotation-y={-0.25} renderOrder={9}><cylinderGeometry args={[SR + 0.035, SR + 0.035, SL * 1.05, 24, 1, true, -0.2, 1.1]} /><meshBasicMaterial map={marks} transparent depthWrite={false} /></mesh>
  </group>
}

export const NOO = (() => pair(spread([{ kind: 'NO', at: [-0.46, 0.28, 0] }, { kind: 'NO', at: [0.46, 0.28, 0] }, { kind: 'O2', at: [0, -0.3, 0] }]), spread([{ kind: 'NO2', at: [-0.38, 0, 0] }, { kind: 'NO2', at: [0.38, 0, 0] }])))()
export const ACID = (() => pair(spread([{ kind: 'NO2', at: [-0.5, 0.36, 0] }, { kind: 'NO2', at: [0.08, 0.5, 0] }, { kind: 'NO2', at: [0.52, 0.02, 0] }, { kind: 'H2O', at: [-0.3, -0.36, 0] }]), spread([{ kind: 'HNO3', at: [-0.42, 0.16, 0] }, { kind: 'HNO3', at: [0.36, 0.3, 0] }, { kind: 'NO', at: [0.05, -0.5, 0] }])))()
const LAST = (() => pair(spread([{ kind: 'NO', at: [-0.8, 0.75, 0] }, { kind: 'NO', at: [0, 0.95, 0] }, { kind: 'NO', at: [0.75, 0.7, 0] }, { kind: 'NO', at: [-0.95, 0.1, 0] }, { kind: 'O2', at: [0.95, 0.05, 0] }, { kind: 'O2', at: [-0.45, -0.45, 0] }, { kind: 'O2', at: [0.5, -0.5, 0] }, { kind: 'H2O', at: [-0.1, 0.2, 0] }, { kind: 'H2O', at: [0.02, -0.95, 0] }]), spread([{ kind: 'HNO3', at: [-0.62, 0.55, 0] }, { kind: 'HNO3', at: [0.55, 0.6, 0] }, { kind: 'HNO3', at: [-0.6, -0.5, 0] }, { kind: 'HNO3', at: [0.55, -0.5, 0] }])))()

export interface S2 { v1: number; sink: number; v2: number; step: 'gas' | 'sink' | 'last'; rx: number; rain: boolean; meter: number; onO2: (injected: number) => void; onEnd: () => void }
const LENS2: V3 = [-2.0, 5.05, 0.6]
export default function Scene2({ v1, sink, v2, step, rx, rain, meter, onO2, onEnd }: S2) {
  const down = seg(sink, 0, 0.24), off = seg(sink, 0.26, 0.36), rise = clamp01((sink - 0.4) / 0.6), w0 = no2Water(TUBE).water * rise
  const left = afterO2(no2Water(TUBE).no, v2), gas = sink >= 1 ? left.no + left.o2 : TUBE - w0, water = TUBE - gas
  const my = lerp(UP, DOWN, down), brown = step === 'gas' ? clamp01(v1 / 15) : step === 'sink' ? 1 - rise : 0, flash = step === 'last' ? rx * 0.5 * (left.no > 0 ? 1 : 0) : 0
  const top = yOf(water), used = v1 + v2
  const armT = useMemo(() => [{ y: 0, to: [TX, 0] as [number, number], r: R + WALL }], [])
  const hose = useMemo(() => {
    const tip: V3 = [SX, SY - 0.4, 0], a: V3[] = [tip, [SX - 0.03, 0.2, 0.1], [SX - 0.4, 0.18, 0.5], [2.95, 0.9, 0.6], [2.55, 1.85, 0.6], [1.5, 1.95, 0.5], [0.5, 1.62, 0.2], [TX, 1.66, 0], [TX, UP - 0.1, 0]]
    const b: V3[] = [tip, [SX - 0.03, 0.2, 0.1], [SX - 0.4, 0.18, 0.5], [2.9, 1.0, 0.5], [2.52, 1.85, 0.4], [2.2, 1.4, 0.3], [2.0, 0.42, 0.25], [1.2, 0.2, 0.15], [0.35, 0.18, 0], [TX + 0.02, 0.24, 0], [TX, 0.56, 0]]
    return { a: tube(a, 0.075, 0.075, '#c9b27c', '#c9b27c', 12, 90), b: tube(b, 0.07, 0.07, '#c9b27c', '#d9e6e6', 12, 120) }
  }, [])
  const plug = useMemo(() => lathe([[0, -0.22], [R * 1.12, -0.22], [R * 0.93, 0.3], [0, 0.3]], { segs: 32 }), [])
  const scaleG = useMemo(() => { const g = new THREE.CylinderGeometry(R + WALL + 0.006, R + WALL + 0.006, LEN * (30 / 30) * 1.047, 24, 1, true, -0.15, 1.15); return g }, [])
  const dash = useMemo(() => Array.from({ length: 18 }, (_, i) => i / 18 * 6.283), []), w20 = yOf(20)
  const labels: Label[] = rain ? [
    { id: 'f', at: [-1.35, 3.75, 0], ax: 0.5, className: 'scene-tag key -translate-y-1/2 transition-opacity', style: { opacity: meter > 0.9 ? 1 : 0 }, children: <><small>田野</small>pH {PH.field}</> },
    { id: 'w', at: [1.15, 3.75, 0], ax: 0.5, className: 'scene-tag key -translate-y-1/2 transition-opacity', style: { opacity: meter > 0.9 ? 1 : 0 }, children: <><small>工厂下风向</small>pH {PH.works}</> },
  ] : [
    { id: 't', at: [TX - 0.65, my + LEN * 0.4, 0], ax: 1, className: 'scene-name', name: true, children: `大试管 ${TUBE} mL` },
    { id: 's', at: [SX, SY + 0.6, 0.6], ax: 0.5, className: 'scene-name', name: true, children: '氧气' },
    { id: 'l', at: [-2.2, 0.45, 1.45], ax: 0, className: 'scene-name', name: true, children: '滴了石蕊的水' },
    { id: 'g', at: [TX + 0.75, my + (top + LEN) / 2, 0], ax: 0, className: 'scene-tag -translate-y-1/2 transition-opacity', style: { opacity: step === 'gas' || gas < 0.05 ? 0 : 1 }, children: step === 'sink' && sink < 1 ? <>NO₂ → NO</> : left.o2 > 0 ? <>多余的 O₂ {left.o2.toFixed(1)} mL</> : <>NO {gas.toFixed(1)} mL</> },
    { id: 'g0', at: [TX + 0.75, my + LEN * 0.55, 0], ax: 0, className: 'scene-tag -translate-y-1/2 transition-opacity', style: { opacity: step === 'gas' ? 1 : 0 }, children: v1 >= 15 ? <>NO₂，红棕色</> : v1 > 0 ? <>NO 正在变成 NO₂</> : <>NO，没有颜色</> },
  ]
  const R3 = step === 'gas' ? NOO : step === 'sink' ? ACID : LAST, open = rx > 0 || (step === 'gas' ? v1 > 0 : step === 'sink' ? sink > 0.3 : v2 > 0) ? 1 : 0
  return (
    <Spot at={rain ? 'rain' : 'bench'} labels={labels}>
      <At place="bench">
        {!rain && <>
          <Trough />
          <group position={[TX, my, 0]}>
            <Fill y0={0.02} y1={Math.max(0.03, top)} order={5}><meshPhysicalMaterial color="#d8394e" transparent opacity={water > 0.2 ? 0.62 : 0} roughness={0.1} depthWrite={false} side={THREE.DoubleSide} /></Fill>
            {gas > 0.05 && <Fill y0={top} y1={LEN + 0.04} order={5}><meshBasicMaterial color={brown + flash > 0.02 ? '#8e3a14' : '#cfdde0'} transparent opacity={Math.max(0.06, 0.72 * Math.min(1, brown + flash))} depthWrite={false} side={THREE.DoubleSide} /></Fill>}
            {water > 0.2 && <mesh position-y={top} rotation-x={-Math.PI / 2} renderOrder={6}><ringGeometry args={[0, R * 0.97, 32]} /><meshBasicMaterial color="#ffb9bd" transparent opacity={0.5} depthWrite={false} /></mesh>}
            <mesh geometry={tubeGeo()} renderOrder={8}><Thin opacity={0.14} /></mesh>
            {/* 玻璃两侧的反光：无色的气体也看得出试管的边 */}
            {([[-0.5, 0.2, 0.75], [0.62, 0.1, 0.5], [-1.4, 0.1, 0.45], [1.42, 0.08, 0.4]] as const).map(([a, w, o]) => <mesh key={a} position-y={LEN * 0.47} renderOrder={9}><cylinderGeometry args={[R + WALL + 0.004, R + WALL + 0.004, LEN * 0.84, 10, 1, true, a - w / 2, w]} /><meshBasicMaterial map={gleam()} color="#f4fbff" transparent opacity={o} depthWrite={false} /></mesh>)}
            <mesh geometry={scaleG} position-y={LEN / 2} renderOrder={9}><meshBasicMaterial map={scaleTex()} transparent opacity={0.9} depthWrite={false} side={THREE.FrontSide} /></mesh>
            {step !== 'gas' && sink > 0.4 && dash.map(a => <mesh key={a} position={[Math.cos(a) * (R + WALL + 0.03), w20, Math.sin(a) * (R + WALL + 0.03)]} rotation-y={-a} renderOrder={10}><boxGeometry args={[0.02, 0.035, 0.085]} /><meshBasicMaterial color="#ffd75e" toneMapped={false} /></mesh>)}
            <group position={[lerp(0, 2.5, off), lerp(0, 0.1, off), lerp(0, 1.3, off)]} visible={off < 0.98}><mesh geometry={plug} castShadow><meshStandardMaterial color="#a4542f" roughness={0.75} /></mesh></group>
          </group>
          <group position-y={my + LEN * 0.72}><Stand0 arms={armT} /></group>
          <Stand x={PX} z={-0.9} h={6.6} arms={[]} />
          <Stand x={SX + 0.2} z={-1.9} h={4.2} arms={ARM_S} />
          <Syringe v={O2MAX - used} onO2={onO2} onEnd={onEnd} />
          <mesh geometry={off < 0.5 ? hose.a : hose.b} visible={sink < 0.02 || sink > 0.36} castShadow><meshStandardMaterial vertexColors roughness={0.55} /></mesh>
          {step === 'last' && rx > 0 && <Dots n={16} size={0.055} speed={i => 0.5 + (i % 5) * 0.06} color={() => '#eef7ff'} path={(i, u, o) => { o.set(TX + Math.sin(i * 2.4 + u * 9) * 0.18, 0.6 + u * (DOWN + top - 0.6), Math.cos(i * 1.7) * 0.12); return (0.6 + (i % 3) * 0.3) * rx }} />}
          <Extras />
          <Lens at={LENS2} r={1.3} from={[TX - 0.2, my + (step === 'sink' ? Math.max(0.5, top) : 2.4), 0]} k={open}><React2 t={step === 'gas' ? clamp01(v1 / 15) : step === 'sink' ? rise : clamp01(v2 / 7.5)} {...R3} s={step === 'last' ? 0.66 : 1.12} /></Lens>
        </>}
      </At>
      <At place="rain">{rain && <Bottles k={meter} />}</At>
    </Spot>
  )
}
const PX = -3.15, PZ = -0.9                                        // 夹试管的铁架台立在水槽左后方，不挡试管
function Stand0({ arms }: { arms: { y: number; to: [number, number]; r: number }[] }) {
  const a = arms[0], dx = TX - PX, L = Math.hypot(dx, PZ), yaw = Math.atan2(PZ, dx)
  return <group position={[PX, 0, PZ]} rotation-y={yaw}><mesh position={[(L - a.r) / 2, 0, 0]} rotation-z={Math.PI / 2} castShadow><cylinderGeometry args={[0.055, 0.055, L - a.r, 12]} /><Metal kind="steel" grain="brushed" /></mesh><mesh castShadow><boxGeometry args={[0.36, 0.34, 0.36]} /><Metal kind="steel" grain="cast" /></mesh><mesh position={[L, 0, 0]} rotation-x={Math.PI / 2} rotation-z={0.4} castShadow><torusGeometry args={[a.r + 0.05, 0.055, 10, 44, Math.PI * 1.75]} /><meshStandardMaterial color="#7d3b2c" roughness={0.7} /></mesh></group>
}
/** 台上的别的东西：石蕊试剂瓶、洗瓶、备用的胶塞 */
function Extras() {
  const g = useMemo(() => ({ bottle: lathe([[0, 0], [0.42, 0], [0.46, 0.05], [0.46, 1.0], [0.38, 1.18], [0.18, 1.28], [0.18, 1.5], [0, 1.5]], { segs: 36 }), cap: lathe([[0, 0], [0.24, 0], [0.24, 0.3], [0.12, 0.36], [0.1, 0.7], [0, 0.74]], { segs: 28 }), plug: lathe([[0, 0], [0.45, 0], [0.37, 0.52], [0, 0.52]], { segs: 30 }) }), []), tag = tagTex('石蕊溶液', '#7a5fa8')
  return <group>
    <group position={[-3.35, 0, 1.5]}><mesh geometry={g.bottle} castShadow><meshPhysicalMaterial color="#5a3317" roughness={0.12} clearcoat={1} transparent opacity={0.92} /></mesh><mesh geometry={g.cap} position-y={1.42} castShadow><meshStandardMaterial color="#1f2427" roughness={0.6} /></mesh><mesh position={[0, 0.58, 0]}><cylinderGeometry args={[0.467, 0.467, 0.5, 24, 1, true, -0.7, 1.5]} /><meshStandardMaterial map={tag} roughness={0.8} /></mesh></group>
    <group position={[-4.35, 0, 0.1]} scale={1.15}><mesh geometry={g.bottle} castShadow><meshPhysicalMaterial color="#f2f5f3" roughness={0.45} transparent opacity={0.85} /></mesh><mesh geometry={g.cap} position-y={1.42}><meshStandardMaterial color="#3a6fb0" roughness={0.5} /></mesh></group>
    <mesh geometry={g.plug} position={[1.9, 0, 2.1]} rotation-z={0} castShadow><meshStandardMaterial color="#a4542f" roughness={0.75} /></mesh>
  </group>
}
/** 两只雨水采样瓶：上面是接雨水的漏斗，瓶口各插一支笔式 pH 计 */
function Bottles({ k }: { k: number }) {
  const wood = useMemo(() => rep(woodTex(), 2, 0.6), [])
  const g = useMemo(() => ({ body: shell([[0.56, 0], [0.62, 0.05], [0.62, 1.35], [0.5, 1.6], [0.36, 1.7], [0.36, 1.92]], 0.03, { segs: 44 }), fun: shell([[0.1, 0], [0.12, 0.42], [0.74, 1.02], [0.78, 1.04], [0.78, 1.3]], 0.03, { segs: 44 }), water: lathe([[0, 0.04], [0.57, 0.04], [0.58, 0.09], [0.58, 1.02], [0, 1.02]], { segs: 40 }) }), [])
  const pen = useMemo(() => mergeParts([box(0, 1.05, 0, 0.4, 1.35, 0.24, '#2f6fb3'), box(0, 2.4, 0, 0.36, 0.18, 0.22, '#e7ecee'), cyl(0, 0.2, 0, 0.09, 0.9, '#dfe5e6'), box(0, 1.2, 0.13, 0.24, 0.12, 0.02, '#e0a020')]), [])
  return <group>
    <mesh position={[0, -0.12, 0]} castShadow receiveShadow><boxGeometry args={[6, 0.24, 2.6]} /><meshStandardMaterial map={wood} roughness={0.75} /></mesh>
    {[-2.6, 2.6].map(x => <mesh key={x} position={[x, -1.1, 0]} castShadow><boxGeometry args={[0.28, 1.8, 2.2]} /><meshStandardMaterial map={wood} roughness={0.85} /></mesh>)}
    {([[-1.35, '田野', PH.field, '#5f8f3c'], [1.15, '工厂下风向', PH.works, '#b5532f']] as const).map(([x, name, ph, band]) => <group key={x} position={[x, 0, 0]}>
      <mesh geometry={g.water} renderOrder={3}><meshPhysicalMaterial color={name === '田野' ? '#a9cdd6' : '#b9c2a6'} transparent opacity={0.8} roughness={0.05} depthWrite={false} /></mesh>
      <mesh geometry={g.body} renderOrder={6}><Thin opacity={0.2} /></mesh>
      <mesh position={[0, 0.7, 0]} renderOrder={7}><cylinderGeometry args={[0.632, 0.632, 0.62, 30, 1, true, -0.75, 1.3]} /><meshStandardMaterial map={tagTex(name, band)} roughness={0.8} /></mesh>
      <group position={[lerp(0, 0.62, k), lerp(1.75, 3.1, seg(k, 0, 0.3)) - (k > 0.3 ? 3.1 * 0 : 0), lerp(0, -0.9, k)]} rotation-z={-0.5 * k} visible={k < 0.35}><mesh geometry={g.fun} castShadow><meshPhysicalMaterial color="#f1f4f2" roughness={0.4} transparent opacity={0.9} side={THREE.DoubleSide} /></mesh></group>
      {k > 0.35 && <group position={[0.02, lerp(2.6, 0.72, seg(k, 0.35, 0.75)), 0]} rotation-z={-0.06}><mesh geometry={pen} castShadow><Painted rough={0.4} metal={0.1} /></mesh><Led text={k > 0.9 ? ph.toFixed(1) : '7.0'} w={0.32} h={0.22} position={[0, 1.95, 0.125]} /></group>}
    </group>)}
    <Rain box={[-9, 9, -14, 5]} top={10} n={700} len={0.7} speed={14} y0={-2} />
  </group>
}
void makeSign; void C
