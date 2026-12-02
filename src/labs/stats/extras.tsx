// 拓展课的器材：车间入口的展示区。一张追溯台（三只浅盘：机床 A 500 件、B 300 件、C 200 件，次品带红圈），
// 一座一人高的高尔顿板（木框、玻璃前板、10 排交错的铜钉、11 格竖槽、顶上一只漏斗、1 cm 的钢珠）。
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Metal, Painted, mergeParts, type Part } from '@/lab-kit'
import { makePlastic, makeTag } from './mats'
import { Pins, type PinPose } from './pin'
import { galtonCurve, galtonPaths } from './physics'
import { POS } from './spots'

// ---------- 追溯台 ----------
const TR = { x: POS.trace.x, z: POS.trace.z, h: 0.84 }
/** 三只浅盘：A 25 × 20，B 20 × 15，C 20 × 10，销子立着 */
export const TRAYS = [
  { n: 500, cols: 25, x: TR.x - 0.66, bad: 5 },
  { n: 300, cols: 20, x: TR.x + 0.12, bad: 6 },
  { n: 200, cols: 20, x: TR.x + 0.78, bad: 10 },
]
const PITCH = 0.03
/** 第 t 盘第 j 件的位置 */
const inTray = (t: number, j: number): [number, number, number] => {
  const T = TRAYS[t], rows = T.n / T.cols
  return [T.x + ((j % T.cols) - (T.cols - 1) / 2) * PITCH, TR.h + 0.012 + 0.0375, TR.z - 0.02 + (Math.floor(j / T.cols) - (rows - 1) / 2) * PITCH]
}
/** 次品是哪几件：均匀地散在盘里 */
export const isBad = (t: number, j: number) => { const T = TRAYS[t], step = T.n / T.bad; return Math.floor(j / step) * step + Math.floor(step / 2) === j }
/** 挑出来的 21 件次品：在台前排成一排 */
const ROW = (k: number): [number, number, number] => [TR.x - 0.5 + k * 0.05, TR.h + 0.012 + 0.0375, TR.z + 0.42]

export interface TraceState {
  /** 摆出来的程度（0–1）、挑出来的程度（0–1）、分色（0–1） */
  show: number; pick: number; color: number
}
const T_IDLE: TraceState = { show: 1, pick: 0, color: 0 }

export function TraceSet({ s = T_IDLE }: { s?: TraceState }) {
  const tags = useMemo(() => ['A', 'B', 'C'].map(t => makeTag(`机床 ${t}`, '#2b3034', '#f0efe8', 384, 128)), [])
  const list = useMemo(() => TRAYS.flatMap((T, t) => Array.from({ length: T.n }, (_, j) => ({ t, j, bad: isBad(t, j) }))), [])
  const badIdx = useMemo(() => { const m = new Map<number, number>(); let k = 0; list.forEach((p, i) => { if (p.bad) m.set(i, k++) }); return m }, [list])
  const pose = (i: number, o: PinPose) => {
    const p = list[i], k = i / list.length
    if (s.show < 1 && k > s.show * 1.2) { o.s = 0; return }
    const a = inTray(p.t, p.j); o.ax = 1; o.bad = p.bad
    const b = badIdx.get(i)
    if (b !== undefined && s.pick > 0) {
      const to = ROW(b), u = Math.min(1, Math.max(0, s.pick * 1.6 - b * 0.03))
      o.x = a[0] + (to[0] - a[0]) * u; o.y = a[1] + (to[1] - a[1]) * u + Math.sin(u * Math.PI) * 0.12; o.z = a[2] + (to[2] - a[2]) * u
      o.c = s.color > 0.5 ? [3, 4, 1][p.t] : 0
    } else { o.x = a[0]; o.y = a[1]; o.z = a[2] }
  }
  const legs: Part[] = []
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) legs.push({ p: [TR.x + sx * 1.05, (TR.h - 0.04) / 2, TR.z + sz * 0.4], s: [0.05, TR.h - 0.04, 0.05], c: '#4d5a63' })
  const geo = useMemo(() => mergeParts(legs), [])   // eslint-disable-line react-hooks/exhaustive-deps
  return <group>
    <mesh geometry={geo} castShadow><Painted rough={0.5} metal={0.35} /></mesh>
    <RoundedBox args={[2.25, 0.04, 0.95]} radius={0.008} smoothness={2} position={[TR.x, TR.h - 0.02, TR.z]} castShadow receiveShadow><meshStandardMaterial color="#e1dfd8" roughness={0.55} /></RoundedBox>
    {TRAYS.map((T, t) => { const w = T.cols * PITCH + 0.04, d = (T.n / T.cols) * PITCH + 0.04; return <group key={t}>
      <RoundedBox args={[w, 0.012, d]} radius={0.004} position={[T.x, TR.h + 0.006, TR.z - 0.02]} castShadow receiveShadow><Metal kind="stainless" grain="brushed" rough={0.45} /></RoundedBox>
      {/* 盖着的周转箱：摆出来的时候往上提走 */}
      {s.show < 1 && <Tote w={w + 0.04} d={d + 0.04} h={0.12} at={[T.x, TR.h + s.show * 0.6, TR.z - 0.02]} fade={1 - s.show} />}
      <mesh position={[T.x, TR.h + 0.002, TR.z - 0.02 + d / 2 + 0.06]} rotation-x={-Math.PI / 2}><planeGeometry args={[0.18, 0.06]} /><meshBasicMaterial map={tags[t]} toneMapped={false} /></mesh>
    </group> })}
    <mesh position={[TR.x, TR.h + 0.002, TR.z + 0.42]} rotation-x={-Math.PI / 2}><planeGeometry args={[1.12, 0.08]} /><meshStandardMaterial color="#c9a23a" transparent opacity={s.pick > 0 ? 0.35 : 0} /></mesh>
    <Pins n={1000} pose={pose} />
  </group>
}

/** 倒扣着的塑料周转箱：箱体四周竖向加强筋，两头提手孔，口沿一圈加厚的边 */
function Tote({ w, d, h, at, fade }: { w: number; d: number; h: number; at: [number, number, number]; fade: number }) {
  const grain = useMemo(() => makePlastic(), [])
  const mat = <meshStandardMaterial color="#2f6db5" roughness={0.55} roughnessMap={grain} transparent={fade < 1} opacity={fade} />
  const rib = <meshStandardMaterial color="#295f9e" roughness={0.6} transparent={fade < 1} opacity={fade} />
  const ribsX = Math.max(2, Math.round(w / 0.09)), ribsZ = Math.max(2, Math.round(d / 0.09))
  return <group position={at}>
    <RoundedBox args={[w, h, d]} radius={0.012} smoothness={2} position={[0, h / 2 + 0.012, 0]} castShadow>{mat}</RoundedBox>
    {/* 口沿：箱口朝下，压在台面上的一圈加厚边 */}
    <RoundedBox args={[w + 0.016, 0.018, d + 0.016]} radius={0.006} smoothness={2} position={[0, 0.009, 0]} castShadow>{rib}</RoundedBox>
    {Array.from({ length: ribsX + 1 }, (_, i) => [-1, 1].map(sz => <mesh key={`x${i}${sz}`} position={[-w / 2 + 0.03 + i * (w - 0.06) / ribsX, h / 2 + 0.012, sz * (d / 2 + 0.004)]}><boxGeometry args={[0.012, h - 0.02, 0.008]} />{rib}</mesh>))}
    {Array.from({ length: ribsZ + 1 }, (_, i) => [-1, 1].map(sx => <mesh key={`z${i}${sx}`} position={[sx * (w / 2 + 0.004), h / 2 + 0.012, -d / 2 + 0.03 + i * (d - 0.06) / ribsZ]}><boxGeometry args={[0.008, h - 0.02, 0.012]} />{rib}</mesh>))}
    {/* 两头的提手孔 */}
    {[-1, 1].map(sx => <mesh key={sx} position={[sx * (w / 2 + 0.009), h * 0.62 + 0.012, 0]} rotation-y={sx * Math.PI / 2}><planeGeometry args={[0.1, 0.03]} /><meshBasicMaterial color="#0d1a2a" transparent={fade < 1} opacity={fade} /></mesh>)}
    {/* 箱底（朝上）一道凹槽和一块白标签 */}
    <mesh position={[0, h + 0.0125, 0]} rotation-x={-Math.PI / 2}><planeGeometry args={[w - 0.06, d - 0.06]} /><meshStandardMaterial color="#2a5a92" roughness={0.6} transparent={fade < 1} opacity={fade} /></mesh>
    <mesh position={[0, h + 0.013, d / 2 - 0.08]} rotation-x={-Math.PI / 2}><planeGeometry args={[0.12, 0.05]} /><meshStandardMaterial color="#f2f0e8" roughness={0.7} transparent={fade < 1} opacity={fade} /></mesh>
  </group>
}

// ---------- 高尔顿板 ----------
const GB = { x: POS.galton.x, z: POS.galton.z, dx: 0.1, dy: 0.064, bin0: 0.25, binH: 0.74, peg0: 1.64, ball: 0.016 }
/** 第 r 排、往右 k 格的钉子（钢珠碰到的那一颗）位置 */
const pegAt = (r: number, k: number): [number, number] => [GB.x + (k - r / 2) * GB.dx, GB.peg0 - r * GB.dy]
const binX = (k: number) => GB.x + (k - 5) * GB.dx
/** 槽里一层放 6 颗 */
const PER = 6
export const GB_BALL_Y = (n: number) => GB.bin0 + Math.ceil(n / PER) * GB.ball
const PATHS = galtonPaths(10, 1000)

export interface GaltonState {
  /** 已经落到底的颗数（可以是小数：小数部分是下一颗走到哪了） */
  dropped: number
  /** 同时在钉板里跑的颗数（放 1 颗时是 1，连放时多一些） */
  flying: number
  curve: boolean
}
const G_IDLE: GaltonState = { dropped: 0, flying: 0, curve: false }

export function GaltonSet({ s = G_IDLE }: { s?: GaltonState }) {
  const pegs = useMemo(() => { const out: [number, number][] = []; for (let r = 0; r < 10; r++) for (let k = 0; k <= r; k++) out.push(pegAt(r, k)); return out }, [])
  const pegRef = useRef<THREE.InstancedMesh>(null), ballRef = useRef<THREE.InstancedMesh>(null)
  const tmp = useMemo(() => new THREE.Object3D(), [])
  const fill = useRef<number[]>([])
  useFrame(() => {
    const pm = pegRef.current
    if (pm && pm.userData.done !== true) { pegs.forEach(([x, y], i) => { tmp.position.set(x, y, GB.z); tmp.rotation.set(Math.PI / 2, 0, 0); tmp.updateMatrix(); pm.setMatrixAt(i, tmp.matrix) }); pm.instanceMatrix.needsUpdate = true; pm.userData.done = true }
    const bm = ballRef.current; if (!bm) return
    const whole = Math.floor(s.dropped), counts = Array(11).fill(0) as number[]
    let i = 0
    for (let b = 0; b < whole && b < 1000; b++, i++) {
      const k = PATHS[b][10], j = counts[k]++
      tmp.position.set(binX(k) - (PER - 1) / 2 * GB.ball + (j % PER) * GB.ball, GB.bin0 + GB.ball / 2 + Math.floor(j / PER) * GB.ball, GB.z); tmp.rotation.set(0, 0, 0); tmp.updateMatrix(); bm.setMatrixAt(i, tmp.matrix)
    }
    // 正在钉板里往下走的几颗
    for (let f = 0; f < s.flying && whole + f < 1000; f++) {
      const b = whole + f, u = (s.dropped - whole) + (s.flying - 1 - f) / Math.max(1, s.flying)
      const t = Math.min(0.999, u) * 11, r = Math.floor(t), v = t - r, P = PATHS[b]
      let x: number, y: number
      if (r < 10) { const [x0, y0] = pegAt(r, P[r]), [x1, y1] = r < 9 ? pegAt(r + 1, P[r + 1]) : [binX(P[10]), GB.bin0 + GB.binH]; x = x0 + (x1 - x0) * v; y = y0 + 0.012 + (y1 - y0) * v * v + Math.sin(v * Math.PI) * 0.02 }
      else { x = binX(P[10]); y = GB.bin0 + GB.binH * (1 - v) }
      tmp.position.set(x, y, GB.z); tmp.updateMatrix(); bm.setMatrixAt(i++, tmp.matrix)
    }
    bm.count = i; bm.instanceMatrix.needsUpdate = true
    fill.current = counts
  })
  const curve = useMemo(() => {
    const pts: THREE.Vector3[] = []
    for (let k = 0; k <= 200; k++) { const x = -0.5 + k / 200 * 11; pts.push(new THREE.Vector3(binX(x), GB.bin0 + galtonCurve(x, 1000) / PER * GB.ball, GB.z + 0.03)) }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 300, 0.004, 6)
  }, [])
  const frame = useMemo(() => {
    const P: Part[] = [], wood = '#9b6a3c', W = 1.25, top = 1.85
    for (const sx of [-1, 1]) P.push({ p: [GB.x + sx * W / 2, top / 2, GB.z], s: [0.06, top, 0.1], c: wood })
    P.push({ p: [GB.x, top, GB.z], s: [W + 0.06, 0.06, 0.1], c: wood }, { p: [GB.x, 0.2, GB.z], s: [W + 0.06, 0.08, 0.1], c: wood })
    for (const sx of [-1, 1]) P.push({ p: [GB.x + sx * W / 2, 0.02, GB.z], s: [0.1, 0.04, 0.5], c: '#6e4a28' })
    // 槽的隔板
    for (let k = 0; k <= 11; k++) P.push({ p: [binX(k - 0.5), GB.bin0 + GB.binH / 2, GB.z], s: [0.006, GB.binH, 0.04], c: '#c8a27a' })
    return P
  }, [])
  const frameGeo = useMemo(() => mergeParts(frame), [frame])
  const back = useMemo(() => { const c = document.createElement('canvas'); c.width = 64; c.height = 256; const g = c.getContext('2d')!; const q = g.createLinearGradient(0, 0, 0, 256); q.addColorStop(0, '#2a3d4a'); q.addColorStop(1, '#1d2a33'); g.fillStyle = q; g.fillRect(0, 0, 64, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t }, [])
  return <group>
    <mesh geometry={frameGeo} castShadow receiveShadow><Painted rough={0.6} metal={0.05} /></mesh>
    <mesh position={[GB.x, 1.02, GB.z - 0.025]} receiveShadow><planeGeometry args={[1.19, 1.62]} /><meshStandardMaterial map={back} roughness={0.8} /></mesh>
    <instancedMesh ref={pegRef} args={[undefined, undefined, pegs.length]} castShadow><cylinderGeometry args={[0.006, 0.006, 0.05, 12]} /><Metal kind="brass" /></instancedMesh>
    {/* 漏斗 */}
    <mesh position={[GB.x, GB.peg0 + 0.12, GB.z]} rotation-x={Math.PI}><coneGeometry args={[0.1, 0.13, 32, 1, true]} /><Metal kind="stainless" grain="brushed" rough={0.4} /></mesh>
    <instancedMesh ref={ballRef} args={[undefined, undefined, 1000]} castShadow frustumCulled={false}><sphereGeometry args={[GB.ball / 2, 10, 8]} /><Metal kind="chrome" /></instancedMesh>
    <FunnelPile />
    {s.curve && <mesh geometry={curve} renderOrder={8}><meshBasicMaterial color="#3fe0f0" toneMapped={false} /></mesh>}
    {/* 玻璃前板 */}
    <mesh position={[GB.x, 1.02, GB.z + 0.026]} renderOrder={6}><planeGeometry args={[1.19, 1.62]} /><meshPhysicalMaterial color="#e6f1f6" transparent opacity={0.1} roughness={0.04} depthWrite={false} envMapIntensity={1.5} /></mesh>
  </group>
}
/** 漏斗里待放的一堆钢珠 */
function FunnelPile() {
  const ref = useRef<THREE.InstancedMesh>(null)
  const pts = useMemo(() => { let sd = 3; const r = () => (sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296; return Array.from({ length: 90 }, () => { const h = r(), y = GB.peg0 + 0.07 + h * 0.11, rad = 0.012 + h * 0.07, a = r() * Math.PI * 2, d = Math.sqrt(r()) * rad; return [GB.x + Math.cos(a) * d, y, GB.z + Math.sin(a) * d * 0.4] as const }) }, [])
  useFrame(() => { const m = ref.current; if (!m || m.userData.done) return; const o = new THREE.Object3D(); pts.forEach((p, i) => { o.position.set(...p); o.updateMatrix(); m.setMatrixAt(i, o.matrix) }); m.instanceMatrix.needsUpdate = true; m.userData.done = true })
  return <instancedMesh ref={ref} args={[undefined, undefined, pts.length]} castShadow><sphereGeometry args={[GB.ball / 2, 10, 8]} /><Metal kind="chrome" /></instancedMesh>
}
export const GALTON = GB
export { binX as galtonBinX }
