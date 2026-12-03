// 拓展课的器材：院子里的树桩和一截古木（连同放大的年轮条），质谱间的计数屏，长廊 20 m 处的月岩展柜。都按米写。
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Metal, useSlide } from '@/lab-kit'
import { ERA_COL, gy } from './gallery'
import { fbm, rng, vn, type V3 } from './geo'
import { YARD } from './layout'
import { FONT, canvas, tex } from './mats'
import { MEASURED, MOON, NARROW, RINGS, atomsC14 } from './physics'
import { Screen } from './rooms'
import { MAGE, MCOL } from './scene6'
import { Sign } from './scene7'
import { Spectrometer } from './scene5'
import { makeStone } from './stones'

// ---------- 年轮 ----------
/** 每一年的年轮有多宽（相对值），从最近的一年往回数；第 NARROW 圈是特别窄的一年 */
const WID = (() => { const r = rng(88); return Array.from({ length: 220 }, (_, i) => (i === NARROW - 1 ? 0.2 : Math.min(1.5, 0.62 + 0.62 * vn(i * 0.35, 2) + 0.35 * (r() - 0.5)))) })()
const CUM = WID.reduce<number[]>((a, w) => [...a, a[a.length - 1] + w], [0])
/** 从 from 年往里走了 d（相对宽度），落在哪一圈、圈里的几分之几 */
const ringAt = (d: number, from = 0) => { const v = d + CUM[from]; let lo = from, hi = WID.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (CUM[m] <= v) lo = m; else hi = m - 1 } return [lo, Math.min(1, (v - CUM[lo]) / WID[lo])] as const }
/** 圈里的颜色：靠外的一边是秋天长的，又深又窄；往里是春夏长的，又浅又宽 */
const tone = (f: number, n: number) => { const k = Math.exp(-f * 5.5) * 0.85 + 0.12 * Math.max(0, f - 0.7); return [216 - 122 * k + n * 16, 174 - 118 * k + n * 14, 118 - 92 * k + n * 10] }
function faceTex(from: number, count: number, N = 1024) {
  const [c, g] = canvas(N, N), im = g.createImageData(N, N), full = CUM[from + count] - CUM[from]
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = (x + 0.5) / N * 2 - 1, v = (y + 0.5) / N * 2 - 1, r = Math.hypot(u, v), q = (y * N + x) * 4; if (r > 1.01) continue; const w = 0.008 * Math.sin(Math.atan2(v, u) * 5 + r * 4), [, f] = ringAt(Math.max(0, 1 - r + w * r) * full, from), [R, G, B] = tone(f, ((x * 7919 + y * 104729) % 97) / 97 - 0.5), h = (0.5 + 0.3 * Math.min(1, r * 1.2)) * (0.72 + 0.5 * vn((1 - r) * full * 0.33 + from, 3)) * (0.94 + 0.12 * vn(Math.atan2(v, u) * 60 + 200, r * 2)); im.data[q] = R * h; im.data[q + 1] = G * h * 0.97; im.data[q + 2] = B * h * 0.95; im.data[q + 3] = 255 }
  g.putImageData(im, 0, 0); g.strokeStyle = 'rgba(60,34,16,0.75)'; g.lineWidth = 2.5; for (const a of [0.7, 2.9, 4.6]) { g.beginPath(); g.moveTo(N / 2, N / 2); for (let i = 1; i <= 8; i++) g.lineTo(N / 2 + Math.cos(a + 0.05 * Math.sin(i * 2)) * N / 2 * i / 8 * (a === 2.9 ? 0.9 : 0.45), N / 2 + Math.sin(a + 0.05 * Math.sin(i * 2)) * N / 2 * i / 8 * (a === 2.9 ? 0.9 : 0.45)); g.stroke() }
  return tex(c)
}
/** 一段树干：断面朝 +z，外面是带沟的树皮 */
function Round({ r, len, from, count, seed, bark = '#6b5140' }: { r: number; len: number; from: number; count: number; seed: number; bark?: string }) {
  const { side, cap, map } = useMemo(() => {
    const NA = 220, NL = 26, e = (a: number) => 1 + 0.05 * (fbm(Math.cos(a) * 1.3 + seed, Math.sin(a) * 1.3, 3) - 0.5) * 2, pos: number[] = [], col: number[] = [], idx: number[] = [], cp: number[] = [0, 0, 0], uv: number[] = [0.5, 0.5], ci: number[] = []
    for (let j = 0; j <= NL; j++) for (let i = 0; i <= NA; i++) { const a = i / NA * Math.PI * 2, gr = Math.abs(vn(a * 13 + seed, j * 0.35) - 0.5) * 2 * (0.5 + vn(a * 40, j * 0.9)), R = r * e(a) * (1.025 + 0.055 * gr); pos.push(Math.cos(a) * R, Math.sin(a) * R, -len * j / NL); const k = 0.4 + 0.75 * gr; col.push(k, k, k) }
    for (let j = 0; j < NL; j++) for (let i = 0; i < NA; i++) { const a = j * (NA + 1) + i; idx.push(a, a + NA + 1, a + 1, a + 1, a + NA + 1, a + NA + 2) }
    for (let i = 0; i <= NA; i++) { const a = i / NA * Math.PI * 2; cp.push(Math.cos(a) * r * e(a) * 1.04, Math.sin(a) * r * e(a) * 1.04, 0.004); uv.push(0.5 + 0.5 * Math.cos(a), 0.5 + 0.5 * Math.sin(a)); if (i) ci.push(0, i, i + 1) }
    const s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); s.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); s.setIndex(idx); s.computeVertexNormals(); const c = new THREE.BufferGeometry(); c.setAttribute('position', new THREE.Float32BufferAttribute(cp, 3)); c.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); c.setIndex(ci); c.computeVertexNormals(); return { side: s, cap: c, map: faceTex(from, count) }
  }, [r, len, from, count, seed])
  return <><mesh geometry={side} castShadow receiveShadow><meshStandardMaterial vertexColors color={bark} roughness={0.95} side={THREE.DoubleSide} /></mesh><mesh geometry={cap} castShadow receiveShadow><meshStandardMaterial map={map} roughness={0.75} color="#e0cdb6" /></mesh></>
}
const PER = 0.052, N1 = 58, WOOD0 = 27, SH = 0.24
export const STRIP = { x: -1.42, y: 1.86, y2: 1.56, z: 0.32, mark: -1.42 + (CUM[NARROW - 1] + WID[NARROW - 1] / 2) * PER * 0.9 }
const K = PER * 0.9
/** 一条放大的年轮：从 from 年起 n 圈，左边是外面 */
function stripTex(from: number, n: number) { const full = CUM[from + n] - CUM[from], W = 2048, [c, g] = canvas(W, 170); for (let x = 0; x < W; x++) { const [, f] = ringAt(x / W * full, from), [R, G, B] = tone(f, 0); g.fillStyle = `rgb(${R},${G},${B})`; g.fillRect(x, 0, 1.5, 170) } return { t: tex(c), w: full * K } }
/** count 是从外往里数到第几圈；match 是古木那条滑到位没有 */
export function Rings({ count, match, showOld }: { count: number; match: boolean; showOld: boolean }) {
  const a = useMemo(() => stripTex(0, N1), []), b = useMemo(() => stripTex(WOOD0, 33), []), s = useSlide(match ? 1 : 0, 0.7), y0 = gy(YARD.yard[0], YARD.yard[2]), m = useRef<THREE.Group>(null), cx = count ? STRIP.x + (CUM[count - 1] + WID[count - 1] / 2) * K : STRIP.x
  useFrame((_, dt) => { if (m.current) m.current.position.x += (cx - m.current.position.x) * (1 - Math.exp(-dt / 0.06)) })
  const bx = STRIP.x + CUM[WOOD0] * K + (1 - s) * 0.62
  const wood = <meshStandardMaterial color="#7d5c3a" roughness={0.85} />, strip = (t: THREE.Texture, w: number, x: number, y: number) => <group position={[x + w / 2, y, STRIP.z]}><RoundedBox args={[w + 0.03, SH + 0.03, 0.03]} radius={0.008} position-z={-0.018} castShadow><meshStandardMaterial color="#2e2a26" roughness={0.6} /></RoundedBox><mesh><planeGeometry args={[w, SH]} /><meshBasicMaterial map={t} color="#e4e4e4" toneMapped={false} /></mesh></group>
  return <group position-y={y0}>
    <group position={[-0.56, 0.68, 0]} rotation={[-0.18, 0.16, 0]}><Round r={0.6} len={0.42} from={0} count={RINGS} seed={3} /></group><group position={[0.92, 0.46, 0.1]} rotation={[-0.2, -0.2, 0.5]}><Round r={0.38} len={0.6} from={WOOD0} count={96} seed={9} bark="#5a5048" /></group>
    {([[-0.56, 0.5, 0.62], [0.92, 0.3, 0.42]] as const).map(([x, w, d], i) => <group key={i} position={[x, 0, -0.14]}>{[-1, 1].map(q => <group key={q} position={[q * w * 0.7, 0.07, 0]} rotation-z={q * 0.5}><RoundedBox args={[0.12, 0.3, d]} radius={0.01} castShadow receiveShadow>{wood}</RoundedBox></group>)}<RoundedBox args={[w * 2.3, 0.1, d * 0.9]} radius={0.01} position-y={0} castShadow receiveShadow>{wood}</RoundedBox></group>)}
    {strip(a.t, a.w, STRIP.x, STRIP.y)}{showOld && strip(b.t, b.w, bx, STRIP.y2)}
    <group ref={m} position={[STRIP.x, STRIP.y, STRIP.z + 0.01]} visible={count > 0}><mesh><boxGeometry args={[0.012, SH + 0.1, 0.01]} /><meshBasicMaterial color="#ff5a2a" toneMapped={false} /></mesh></group>
    {s > 0.97 && <mesh position={[STRIP.mark, (STRIP.y + STRIP.y2) / 2, STRIP.z + 0.012]}><boxGeometry args={[0.014, STRIP.y - STRIP.y2 + SH + 0.08, 0.01]} /><meshBasicMaterial color="#ff5a2a" toneMapped={false} /></mesh>}
  </group>
}

// ---------- 数原子 ----------
export interface DataX2 { waited: number; counted: number; on: boolean }
export function Counting({ d }: { d: DataX2 }) {
  const n = Math.round(atomsC14(1) * d.counted / 1e6) * 100
  return <group><Spectrometer on={d.on} /><group position={[0.6, 2.24, 0.5]}><Screen w={1.5} h={0.6} px={880} deps={[d.waited, d.counted]} draw={(g, W, H) => {
    g.fillStyle = '#0f181e'; g.fillRect(0, 0, W, H); g.textBaseline = 'middle'; g.textAlign = 'center'; const t = (s: string, x: number, y: number, z: number, c: string, w = 600) => { g.fillStyle = c; g.font = `${w} ${z}px ${FONT}`; g.fillText(s, x, y) }
    g.strokeStyle = 'rgba(150,175,190,0.3)'; g.lineWidth = 3; g.beginPath(); g.moveTo(W / 2, 50); g.lineTo(W / 2, H - 40); g.stroke(); t('1 mg 现代的碳 · 等它衰变', W / 4, 62, 42, '#ffd98a'); t('1 mg 现代的碳 · 数原子', W * 0.75, 62, 42, '#8fe3d3')
    const L = W * 0.06, R = W * 0.44, Y = 290; g.strokeStyle = '#7f939f'; g.beginPath(); g.moveTo(L, Y); g.lineTo(R, Y); g.stroke(); g.strokeStyle = '#ffb84a'; g.lineWidth = 5; g.beginPath(); g.moveTo(L, Y); const x1 = L + (R - L) * d.waited, xb = L + (R - L) * 0.62; if (x1 > xb) { g.lineTo(xb - 4, Y); g.lineTo(xb, 140); g.lineTo(xb + 4, Y) } g.lineTo(x1, Y); g.stroke()
    t(`${Math.round(d.waited * 60)} 分钟`, W / 4, 340, 40, '#c3d1d9'); t(d.waited >= 1 ? '一小时不到 1 个' : d.waited ? `${x1 > xb ? 1 : 0} 个` : '还没开始', W / 4, 440, 58, '#ffffff', 700)
    t(d.counted ? `${n} 万` : '—', W * 0.75, 250, 128, '#ffffff', 800); t(d.counted >= 1 ? '约 6000 万个碳-14' : '碳-14 原子', W * 0.75, 400, 48, '#8fe3d3')
  }} /></group></group>
}

// ---------- 月岩 ----------
export function MoonCase({ put, cmp }: { put: boolean; cmp: boolean }) {
  const rock = useMemo(() => { const g = makeStone(77, 22, 0.8), p = g.attributes.position, c = g.attributes.color, r = rng(5), pits = Array.from({ length: 60 }, () => [new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), 0.03 + r() * 0.07] as const), v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = v.clone().normalize(); let k = 1, s = 1; for (const [d, w] of pits) { const q = n.distanceTo(d) / w; if (q < 1.2) { k -= 0.05 * Math.max(0, 1 - q * q); s *= q < 1 ? 0.55 + 0.4 * q : 1 } } p.setXYZ(i, v.x * k, v.y * k, v.z * k); c.setXYZ(i, c.getX(i) * s, c.getY(i) * s, c.getZ(i) * s) } g.computeVertexNormals(); return g }, []), spin = useRef<THREE.Mesh>(null)
  useFrame((_, dt) => { if (spin.current) spin.current.rotation.y += dt * 0.15 })
  const at: V3 = [-1.95, 0, -MOON]
  return <group>
    <group position={at}><RoundedBox args={[0.72, 0.78, 0.72]} radius={0.02} position-y={0.39} castShadow receiveShadow><meshPhysicalMaterial color="#2b3a44" roughness={0.45} clearcoat={0.4} /></RoundedBox><mesh position-y={0.79}><boxGeometry args={[0.76, 0.03, 0.76]} /><Metal kind="brass" rough={0.3} /></mesh><mesh position-y={0.83}><cylinderGeometry args={[0.2, 0.22, 0.05, 48]} /><meshStandardMaterial color="#12181c" roughness={0.8} /></mesh><mesh ref={spin} geometry={rock} position-y={1.02} scale={0.2} castShadow><meshStandardMaterial vertexColors color="#4a4d50" roughness={0.9} /></mesh>
      <mesh position-y={1.12} renderOrder={4}><boxGeometry args={[0.66, 0.62, 0.66]} /><meshPhysicalMaterial color="#dff0f4" transparent opacity={0.13} roughness={0.03} depthWrite={false} envMapIntensity={1.6} /></mesh></group>
    <Sign name="月球的玄武岩" say="约 20 亿年" col="#8d9296" up={put} at={[1.35, 0, -MOON]} w={1.0} h={0.9} /><Sign name="峡谷的基底" say={MAGE('base')} col={MCOL.base} up={cmp} at={[1.32, 0, -MEASURED.base]} w={0.8} h={0.55} />
    {put && <mesh position={[0, 0.075, -MOON]}><boxGeometry args={[2, 0.014, 0.09]} /><meshBasicMaterial color="#ffe27a" toneMapped={false} /></mesh>}{cmp && <mesh position={[0, 0.075, -MEASURED.base]}><boxGeometry args={[2, 0.014, 0.09]} /><meshBasicMaterial color={ERA_COL.cen} toneMapped={false} /></mesh>}
  </group>
}
