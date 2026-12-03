// 医学影像 · 第 4 课的三维场景：体模腹部朝镜头剖开（放大），探头贴在上面；推车式超声仪的屏幕画回声。超声画成一圈圈的波阵面。
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { lathe, useSlide, type Label, type RY } from '@/lab-kit'
import { Monitor, txt, useScreen } from './gear'
import { clamp, rng, type Story, type V3 } from './kit'
import { beamMat, canvasTex, shellPaint } from './mats'
import { ECHOES, FADE, US_DEPTH, US_LINES, bellyMat, echoUs, scanLine, type BellyMat, type Probe } from './physics'
import { Room, X } from './world'

const S = 0.355, OX = -2.75, TOPY = 14.55, FZ = 1.2           // 一厘米画多长；断面的位置
const P = (x: number, d: number, z = 0): V3 => [OX + x * S, TOPY - d * S, FZ + z]
export const WAVE_V = 7                                        // 画面里波每秒走几厘米（放慢了很多倍）

// ---------- 腹部断面 ----------
const COL: Record<BellyMat, string> = { out: '#000000', skin: '#e3b08c', fat: '#e8cf86', muscle: '#b0524a', liver: '#8a3a31', cyst: '#c9c750', bone: '#efe6cd', vessel: '#4e6fb0', kidney: '#9a4a3c', lumen: '#d9a593' }
function faceTex() {
  const W = 880, H = 558, r = rng(4)
  return canvasTex(W, H, g => {
    const im = g.createImageData(W, H), c = Object.fromEntries(Object.entries(COL).map(([k, v]) => [k, [parseInt(v.slice(1, 3), 16), parseInt(v.slice(3, 5), 16), parseInt(v.slice(5, 7), 16)]])) as Record<BellyMat, number[]>
    const M: BellyMat[] = new Array(W * H)
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) M[j * W + i] = bellyMat((i + 0.5) / W * 29.4 - 14.7, (j + 0.5) / H * 19 - 0.1)
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const m = M[j * W + i], k = (j * W + i) * 4, q = (a: number, b: number) => M[Math.min(H - 1, Math.max(0, j + b)) * W + Math.min(W - 1, Math.max(0, i + a))]
      const e1 = q(2, 0) !== m || q(-2, 0) !== m || q(0, 2) !== m || q(0, -2) !== m, e2 = q(7, 3) !== m || q(-7, -3) !== m || q(3, -7) !== m || q(-3, 7) !== m
      let t = 0.93 + 0.1 * r()
      if (m === 'fat') t *= 0.94 + 0.1 * Math.sin(i * 0.16 + 3 * Math.sin(j * 0.11)) * Math.sin(j * 0.19)
      if (m === 'muscle') t *= 0.92 + 0.12 * Math.sin((i + j * 0.4) * 0.35)
      if (m === 'liver') t *= 0.95 + 0.07 * Math.sin(i * 0.09) * Math.sin(j * 0.11 + i * 0.03)
      if (m === 'bone') t *= e2 ? 1.05 : 0.8 + 0.22 * r()
      if (m === 'cyst') t *= 0.9 + 0.25 * (j / H)
      if (e1) t *= m === 'cyst' ? 1.25 : 0.68; else if (e2) t *= 0.88
      im.data[k] = Math.min(255, c[m][0] * t); im.data[k + 1] = Math.min(255, c[m][1] * t); im.data[k + 2] = Math.min(255, c[m][2] * t); im.data[k + 3] = 255
    }
    g.putImageData(im, 0, 0)
  })
}
function Section() {
  const m = useMemo(() => {
    const s = new THREE.Shape(), n = 120
    for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, c = Math.cos(a), q = Math.sin(a), x = Math.sign(c) * Math.abs(c) ** (2 / 2.3) * 14.6, d = 9.4 - Math.sign(q) * Math.abs(q) ** (2 / 2.3) * 9.4; if (i) s.lineTo(x * S, -d * S); else s.moveTo(x * S, -d * S) }
    const g = new THREE.ExtrudeGeometry(s, { depth: 6, bevelEnabled: false }).translate(0, 0, -6), p = g.attributes.position, uv = g.attributes.uv, back = p.clone()
    void back
    for (let i = 0; i < p.count; i++) { const z = -p.getZ(i) / 6; uv.setXY(i, (p.getX(i) / S + 14.7) / 29.4, 1 - (-p.getY(i) / S + 0.1) / 19); const k = 1 - 0.1 * z * z; p.setX(i, p.getX(i) * k) }
    g.computeVertexNormals()
    return { g, t: faceTex() }
  }, [])
  return <group position={[OX, TOPY, FZ]}>
    <mesh geometry={m.g} castShadow receiveShadow><meshStandardMaterial attach="material-0" map={m.t} roughness={0.5} /><meshPhysicalMaterial attach="material-1" color="#e6bd9c" roughness={0.45} clearcoat={0.3} /></mesh>
    {/* 囊里的液体：透明的一团，微微鼓出剖面 */}
    <mesh position={[0, -6.5 * S, 0]} scale={[2.2 * S, 1.45 * S, 0.22]} renderOrder={4}><sphereGeometry args={[1, 48, 24]} /><meshPhysicalMaterial color="#eef08a" transparent opacity={0.42} roughness={0.04} clearcoat={1} depthWrite={false} envMapIntensity={1.5} /></mesh>
  </group>
}

// ---------- 探头 ----------
export function ProbeBody({ kind, s = S, tail = true }: { kind: Probe; s?: number; tail?: boolean }) {
  const m = useMemo(() => {
    const f = new THREE.Shape(), lens = new THREE.Shape(), w = 3.2
    const up = (q: THREE.Shape, y0: number) => { q.lineTo(w, y0 + 1.5); q.bezierCurveTo(w, y0 + 3.6, 1.5, y0 + 3.6, 1.45, y0 + 5.6); q.lineTo(1.35, y0 + 9.75); q.quadraticCurveTo(1.3, y0 + 10.9, 0.5, y0 + 11); q.lineTo(-0.5, y0 + 11); q.quadraticCurveTo(-1.3, y0 + 10.9, -1.35, y0 + 9.75); q.lineTo(-1.45, y0 + 5.6); q.bezierCurveTo(-1.5, y0 + 3.6, -w, y0 + 3.6, -w, y0 + 1.5) }
    if (kind === 'convex') {
      const y = (x: number) => 4.5 - Math.sqrt(4.5 ** 2 - x * x)
      f.moveTo(w, 0.55 + y(w)); up(f, 0.6); f.lineTo(-w, 0.55 + y(w)); for (let i = 0; i <= 20; i++) { const x = -w + i / 20 * w * 2; f.lineTo(x, 0.5 + y(x)) }
      for (let i = 0; i <= 24; i++) { const x = -w + i / 24 * w * 2; if (i) lens.lineTo(x, y(x)); else lens.moveTo(x, y(x)) } for (let i = 24; i >= 0; i--) { const x = -w + i / 24 * w * 2; lens.lineTo(x, 0.6 + y(x)) }
    } else { f.moveTo(w, 0.5); up(f, 0); f.lineTo(-w, 0.5); f.closePath(); lens.moveTo(-w, 0); lens.lineTo(w, 0); lens.lineTo(w, 0.6); lens.lineTo(-w, 0.6); lens.closePath() }
    const ex = (q: THREE.Shape, d: number, b: number) => new THREE.ExtrudeGeometry(q, { depth: d, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 6, curveSegments: 20 }).translate(0, 0, -d / 2)
    return { body: ex(f, 1.0, 0.42), lens: ex(lens, 1.2, 0.12), cable: new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 11, 0], [0, 13.5, -0.2], [2.4, 16.4, -2], [7.4, 15.5, -5], [13, 8, -7], [19, 3, -7]].map(p => new THREE.Vector3(...p as V3))), 70, 0.42, 12) }
  }, [kind])
  return <group scale={s}>
    <mesh geometry={m.body} castShadow><meshPhysicalMaterial color="#edeeea" roughness={0.32} clearcoat={0.6} /></mesh>
    <mesh geometry={m.lens}><meshPhysicalMaterial color="#56707c" roughness={0.3} clearcoat={0.4} /></mesh>
    <mesh position={[0, 10.9, 0]}><cylinderGeometry args={[0.55, 0.75, 1.6, 20]} /><meshStandardMaterial color="#2b343a" roughness={0.7} /></mesh>
    <mesh position={[0, 5.0, 0.93]}><boxGeometry args={[1.2, 0.35, 0.06]} /><meshStandardMaterial color="#2f8fa0" /></mesh>
    {tail && <mesh geometry={m.cable} castShadow><meshStandardMaterial color="#39434a" roughness={0.7} /></mesh>}
  </group>
}

// ---------- 波 ----------
const arcGeo = (kind: Probe, r: number, up = false) => {
  const pos: number[] = [], idx: number[] = [], n = 22, half = 0.2, th = up ? 0.11 : 0.14
  for (let i = 0; i <= n; i++) { const a = (i / n - 0.5) * 2 * half * (kind === 'convex' ? 1 : 0.75); for (const e of [-th, th]) { const R = 4.5 + r + e; if (kind === 'convex') pos.push(R * Math.sin(a) * S, -(R * Math.cos(a) - 4.5) * S, 0); else pos.push(a * 4.6 * S, -(r + e) * S, 0) } if (i < n) { const b = i * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2) } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g
}
/** 一组波阵面：下行的一串，每过一个界面分出一小串往回走 */
function Waves({ story, kind, gel }: { story: Story; kind: Probe; gel: boolean }) {
  const g = useRef<THREE.Group>(null), N = 3, gap = kind === 'convex' ? 0.5 : 0.28
  const geos = useMemo(() => Array.from({ length: 76 }, (_, i) => arcGeo(kind, i * 0.2)), [kind]), ups = useMemo(() => Array.from({ length: 76 }, (_, i) => arcGeo(kind, i * 0.2, true)), [kind])
  const mats = useMemo(() => Array.from({ length: N * (1 + ECHOES.length) }, (_, i) => { const m = beamMat(i < N ? '#7df1fb' : '#ffd35c', 0); m.depthTest = false; return m }), [])
  useFrame(() => {
    const o = g.current; if (!o) return
    const t = story.ref.current, d = t * WAVE_V
    o.children.forEach((c, i) => {
      const me = c as THREE.Mesh, j = Math.floor(i / N), q = i % N, m = mats[i]
      let r: number, a: number
      if (j === 0) { r = d - q * gap; a = r > 0 && r < (gel ? (kind === 'convex' ? 12 : 14) : 0.0) ? 0.95 * Math.exp(-((r / FADE[kind]) ** 2)) : 0 }
      else { const D = gel ? ECHOES[j - 1].depth : 0; r = 2 * D - d + q * gap; const s = [0.42, 0.34, 0.34, 1][j - 1]; a = gel && d - q * gap > D && r > 0 ? s * Math.exp(-((D / FADE[kind]) ** 2)) * 0.95 : 0 }
      if (!gel && j === 1) { r = 0.1 + q * 0.12; a = t > 0 && d < 5 ? 0.9 * (1 - d / 5) : 0 }
      m.opacity = a; me.visible = a > 0.01; if (me.visible) me.geometry = (j ? ups : geos)[Math.round(clamp(r / 0.2, 0, 75))]
    })
  })
  return <group ref={g} position={P(0, 0, 0.26)}>{mats.map((m, i) => <mesh key={i} geometry={geos[0]} material={m} renderOrder={16} />)}</group>
}

// ---------- 超声仪的屏幕 ----------
const IMG = 560
const cache: Partial<Record<Probe, { c: HTMLCanvasElement; line: Uint8Array }>> = {}
/** 一幅断面图：先算 100 条线，再按每条线的方向铺开 */
export function bImage(p: Probe) {
  const hit = cache[p]; if (hit) return hit
  const N = 300, L = Array.from({ length: US_LINES }, (_, i) => scanLine(p, i / (US_LINES - 1), N))
  const c = document.createElement('canvas'); c.width = c.height = IMG; const g = c.getContext('2d')!, im = g.createImageData(IMG, IMG), line = new Uint8Array(IMG * IMG).fill(255), cm = 17 / IMG
  for (let j = 0; j < IMG; j++) for (let i = 0; i < IMG; i++) {
    const x = (i - IMG / 2) * cm, d = j * cm - 0.4 + (p === 'convex' ? 0 : 0); let u: number, r: number
    if (p === 'convex') { const a = Math.atan2(x, d + 4.5); u = a / 1.12 + 0.5; r = Math.hypot(x, d + 4.5) - 4.5 } else { u = x / 6.4 + 0.5; r = d }
    if (u < 0 || u > 1 || r < 0 || r >= US_DEPTH) continue
    const f = u * (US_LINES - 1), a = Math.floor(f), b = Math.min(US_LINES - 1, a + 1), k = Math.floor(r / US_DEPTH * N), v = Math.round(clamp((L[a][k] * (1 - f + a) + L[b][k] * (f - a)) ** 1.15) * 255), q = (j * IMG + i) * 4
    im.data[q] = v * 0.93; im.data[q + 1] = v * 0.98; im.data[q + 2] = v; im.data[q + 3] = 255; line[j * IMG + i] = a
  }
  g.putImageData(im, 0, 0); return (cache[p] = { c, line })
}
export function drawB(g: CanvasRenderingContext2D, p: Probe, x: number, y: number, s: number, upto = 100) {
  const { c } = bImage(p)
  g.save()
  if (upto < 100) { g.beginPath(); if (p === 'convex') { const a0 = Math.PI / 2 + 0.56, a1 = a0 - 1.12 * upto / 100, cy = y + (0.4 - 4.5) / 17 * s; g.moveTo(x + s / 2, cy); g.arc(x + s / 2, cy, s * 1.3, a0, a1, true); g.closePath() } else g.rect(x + s / 2 - 3.2 / 17 * s, y, 6.4 / 17 * s * upto / 100, s); g.clip() }
  g.drawImage(c, x, y, s, s); g.restore()
}
export interface Look4 { story: Story; kind: Probe; gel: boolean; echoes: number; mode: 'line' | 'image'; lines: number; hi: number | null; pulsing: boolean; onGel: () => void }
function Screen({ kind, gel, echoes, mode, lines, hi }: Look4) {
  const t = useScreen(720, 720, (g, w) => {
    txt(g, '腹部（体模）', 24, 34, 28, '#a9c3c9'); txt(g, kind === 'convex' ? '3.5 MHz' : '7 MHz', w - 24, 34, 32, '#7fe3d4', 'right', 700)
    const y0 = 92, H = 590, yd = (d: number) => y0 + d / 15 * H
    if (mode === 'image') { drawB(g, kind, 60, 66, 620, lines); g.fillStyle = '#7fa0a8'; for (let d = 0; d <= 15; d += 5) { const y = 66 + (d + 0.4) / 17 * 620; g.fillRect(36, y - 1.5, 16, 3); txt(g, String(d), 30, y, 22, '#8fb0b8', 'right') } return }
    // 一条线：左边是时间，右边是深度
    g.strokeStyle = '#48707c'; g.lineWidth = 3; g.beginPath(); g.moveTo(300, y0); g.lineTo(300, y0 + H); g.moveTo(420, y0); g.lineTo(420, y0 + H); g.stroke()
    txt(g, '回声时间 μs', 280, 70, 23, '#ffe9a8', 'right'); txt(g, '深度 cm', 440, 70, 23, '#7fe3d4')
    for (let d = 0; d <= 15; d += 3) { g.fillStyle = '#48707c'; g.fillRect(420, yd(d) - 1.5, 12, 3); txt(g, String(d), 440, yd(d), 20, '#6f939c') }
    const top = g.createLinearGradient(0, y0, 0, y0 + 26); top.addColorStop(0, '#f3fbff'); top.addColorStop(1, 'rgba(243,251,255,0)'); g.fillStyle = top; g.fillRect(322, y0, 76, gel ? 14 : 30)
    if (!gel) { txt(g, '只有顶上一条白带', 360, 350, 32, '#8fb0b8', 'center'); txt(g, '声音进不去', 360, 400, 26, '#6f939c', 'center') }
    ECHOES.slice(0, echoes).forEach((e, i) => {
      if (kind === 'linear' && e.depth > 10) return
      const y = yd(e.depth), b = [0.55, 0.45, 0.45, 1][i], on = hi === i
      g.fillStyle = `rgba(243,251,255,${b})`; g.beginPath(); g.ellipse(360, y, 34, 7 + 7 * b, 0, 0, 7); g.fill()
      g.strokeStyle = on ? '#ffe27a' : 'rgba(127,227,212,0.35)'; g.lineWidth = on ? 4 : 2; g.setLineDash([6, 6]); g.beginPath(); g.moveTo(296, y); g.lineTo(424, y); g.stroke(); g.setLineDash([])
      txt(g, echoUs(e.depth).toFixed(1), 276, y, 38, '#ffe9a8', 'right', 700); txt(g, e.depth.toFixed(1), 488, y, 38, '#7fe3d4', 'left', 700)
    })
    if (gel && !echoes) txt(g, '等第一个回声…', 360, 420, 26, '#6f939c', 'center')
  }, [kind, gel, echoes, mode, lines, hi])
  return <Monitor w={4.15} h={4.15} map={t} position={[4.55, 13.0, 0.9]} rotation={-0.12} />
}
/** 推车式超声仪：控制面板、轨迹球、旋钮、挂着的另一只探头和耦合剂瓶 */
function Cart({ gel, kind, onGel }: { gel: boolean; kind: Probe; onGel: () => void }) {
  const m = useMemo(() => {
    const keys = canvasTex(768, 384, g => { g.fillStyle = '#2a343a'; g.fillRect(0, 0, 768, 384); for (let j = 0; j < 4; j++) for (let i = 0; i < 12; i++) { g.fillStyle = (i + j * 5) % 11 === 0 ? '#35c7b3' : (i * 3 + j) % 13 === 0 ? '#e8b04a' : '#55646c'; g.beginPath(); g.roundRect(24 + i * 61, 22 + j * 48, 48, 34, 7); g.fill() } })
    const bottle: RY[] = [[0, 0], [0.16, 0], [0.18, 0.35], [0.3, 0.6], [0.62, 0.85], [0.66, 1.0], [0.66, 2.5], [0.6, 2.65], [0, 2.65]]
    return { keys, bottle: lathe(bottle), paint: shellPaint('#e6e8e4'), gelM: new THREE.MeshPhysicalMaterial({ color: '#4fa9e0', transparent: true, opacity: 0.75, roughness: 0.1, clearcoat: 1 }) }
  }, [])
  return <group position={[4.65, 0, 0]}>
    <RoundedBox args={[5.2, 8.2, 4]} radius={0.4} smoothness={4} position={[0, 4.6, -1.2]} material={m.paint} castShadow receiveShadow />
    <RoundedBox args={[6, 0.9, 4.8]} radius={0.3} smoothness={4} position={[0, 9.1, 0]} rotation-x={0.16} material={m.paint} castShadow />
    <mesh position={[0, 9.6, 0.2]} rotation-x={-Math.PI / 2 + 0.16}><planeGeometry args={[5.2, 3]} /><meshStandardMaterial map={m.keys} roughness={0.5} /></mesh>
    <mesh position={[0, 9.45, 1.45]}><sphereGeometry args={[0.34, 32, 20]} /><meshPhysicalMaterial color="#e84f5a" roughness={0.15} clearcoat={1} /></mesh>
    {[-2, -1.4, 1.4, 2].map(x => <mesh key={x} position={[x, 9.5, 1.5]} rotation-x={0.16}><cylinderGeometry args={[0.2, 0.22, 0.3, 24]} /><meshStandardMaterial color="#cdd5d5" roughness={0.35} metalness={0.4} /></mesh>)}
    <mesh position={[0, 10.8, -1.1]} castShadow><cylinderGeometry args={[0.35, 0.45, 3, 24]} /><meshStandardMaterial color="#8d999e" roughness={0.4} metalness={0.4} /></mesh>
    {/* 挂在左边的耦合剂瓶（倒插）和另一只探头 */}
    <group position={[-3.25, 8.55, 1.5]} onClick={e => { e.stopPropagation(); onGel() }} onPointerOver={() => { if (!gel) document.body.style.cursor = 'pointer' }} onPointerOut={() => { document.body.style.cursor = '' }}>
      <mesh position-y={1.0}><torusGeometry args={[0.74, 0.1, 12, 40]} /><meshStandardMaterial color="#8d999e" /></mesh>
      <mesh geometry={m.bottle} material={m.gelM} castShadow /><mesh position-y={1.7}><cylinderGeometry args={[0.68, 0.68, 0.9, 40, 1, true]} /><meshStandardMaterial color="#f4f7f7" roughness={0.6} /></mesh><mesh position-y={-0.1}><cylinderGeometry args={[0.1, 0.16, 0.35, 16]} /><meshStandardMaterial color="#f4f7f7" /></mesh>
    </group>
    <group position={[3.25, 8.3, 1.3]} rotation-x={0}><mesh position-y={1.5}><torusGeometry args={[0.6, 0.1, 12, 40]} /><meshStandardMaterial color="#8d999e" /></mesh><ProbeBody kind={kind === 'convex' ? 'linear' : 'convex'} s={0.2} /></group>
  </group>
}

export default function Scene4(p: Look4) {
  const { story, kind, gel, echoes, mode, hi, pulsing } = p
  const g = useSlide(gel ? 1 : 0, 1.3), x0 = X.four
  const blob = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#58b6ec', transparent: true, opacity: 0.6, roughness: 0.06, clearcoat: 1, depthWrite: false, envMapIntensity: 1.6 }), [])
  useEffect(() => () => { document.body.style.cursor = '' }, [])
  const L = (id: string, pos: V3, text: string, o: Partial<Label> = {}): Label => ({ id, at: [x0 + pos[0], pos[1], pos[2]], ax: 0.5, className: 'scene-name -translate-y-1/2', style: { opacity: 1 }, children: text, ...o })
  const shown = mode === 'line' ? ECHOES.slice(0, echoes).filter(e => kind === 'convex' || e.depth < 10) : []
  const labels: Label[] = [
    L('fat', P(-8.4, 1.75), '皮下脂肪', { className: 'scene-name max-lg:!hidden -translate-y-1/2' }), L('liver', P(-5.2, 4.4), '肝', { className: 'scene-name max-lg:!hidden -translate-y-1/2' }), L('cyst', P(-4.3, 6.5), '囊（液体）'), L('bone', P(-4.4, 14.2), '脊柱'),
    ...shown.map((e, i): Label => ({ id: `e${i}`, at: [x0 + P(3.6, 0)[0], P(0, e.depth)[1], FZ], ax: 0, className: `scene-tag -translate-y-1/2 ${hi === i ? 'key' : ''}`, children: <>{e.depth.toFixed(1)} cm</> })),
    ...(!gel ? [{ id: 'gap', at: [x0 + P(4.6, 0)[0], TOPY + 0.35, FZ], ax: 0, className: 'scene-tag -translate-y-1/2', children: <><small>{pulsing || echoes < 0 ? '几乎全被挡回来' : '探头和皮肤之间'}</small>空气缝</> } as Label] : []),
  ]
  return <Room at="four" labels={labels}>
    <group position={[x0, 0, 0]}>
      <Section />
      {/* 床和垫子 */}
      <RoundedBox args={[12.6, 0.5, 8]} radius={0.2} position={[OX, TOPY - 18.8 * S - 0.2, -1.4]} castShadow receiveShadow><meshStandardMaterial color="#2f6f86" roughness={0.75} /></RoundedBox>
      <RoundedBox args={[12.9, 0.5, 8.3]} radius={0.12} position={[OX, TOPY - 18.8 * S - 0.68, -1.4]} castShadow receiveShadow><meshPhysicalMaterial color="#d3dad8" roughness={0.4} clearcoat={0.4} /></RoundedBox>
      <RoundedBox args={[5, 6, 4.4]} radius={0.3} position={[OX, 3.6, -1.6]} castShadow receiveShadow><meshStandardMaterial color="#a9b4b7" roughness={0.45} /></RoundedBox>
      <group position={P(0, 0, -0.75)} position-y={TOPY + 0.14 - 0.1 * g}><ProbeBody kind={kind} /></group>
      {g > 0.01 && <mesh position={[P(0, 0)[0], TOPY - 0.02, FZ - 0.75]} scale={[1.75 * g, 0.2, 0.95 * g]} material={blob} renderOrder={6}><sphereGeometry args={[1, 40, 20]} /></mesh>}
      <Waves story={story} kind={kind} gel={gel} />
      {hi !== null && <mesh position={P(0, ECHOES[hi].depth, 0.27)} renderOrder={17}><boxGeometry args={[4.6 * S, 0.07, 0.01]} /><meshBasicMaterial color="#ffe27a" depthTest={false} transparent toneMapped={false} /></mesh>}
      <Cart gel={gel} kind={kind} onGel={p.onGel} />
      <Screen {...p} />
    </group>
  </Room>
}
