// 第 5 课的器材：中部偏东的全检线。一台自动分选机：左边圆形的振动盘（螺旋料道），中间带防护罩的测量头，
// 右边 14 只并排的高料槽（9.930 起每槽 0.010 mm，两头各一只“超出”的小槽），槽前罩着一块透明板，能亮出密度曲线、3σ 的三对竖线和图纸的两道红线。
// 零件横着、端面朝外，每排 8 件一层层码上去：零件堆的轮廓就是直方图。
import { useMemo, useRef } from 'react'
import { useThree } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Led, Metal, Painted, mergeParts, shell, type Part } from '@/lab-kit'
import { NUM } from './mats'
import { Pins, PIN_D, type PinPose } from './pin'
import { BIN_START, BIN_W, BINS, HIGH, LOW, lotBins, normPdf } from './physics'
import { POS } from './spots'

const SX = POS.sorter.x, SZ = POS.sorter.z
/** 料槽：每槽宽 0.2 m（8 件），底在 0.3 m，高 2.6 m。x 方向每 0.010 mm 对应 0.2 m */
export const SB = { w: 0.2, per: 8, base: 0.3, h: 2.6, z: SZ + 0.15 }
export const PER_MM = SB.w / BIN_W
export const X0 = SX - 0.8          // 9.930 mm 在这里
export const sx = (d: number) => X0 + (d - BIN_START) * PER_MM
export const X1 = sx(BIN_START + BINS * BIN_W)
/** 密度曲线的高度：每“1 / mm”的密度高 0.0625 m（2000 件 × 0.010 mm ÷ 8 件一排 × 0.025 m 一排） */
export const DENS_K = 2000 * BIN_W / SB.per * PIN_D
const BOWL = { x: X0 - 1.15, z: SB.z - 0.05, r: 0.42, y: 0.95 }
const HEAD = { x: X0 - 0.42, y: SB.base + SB.h + 0.02 }

/** 第 i 件落在哪一槽（−1 和 14 是两头的“超出”槽）、槽里排第几 */
export function plan(xs: number[]) {
  const fill = new Map<number, number>()
  return xs.map(d => { const g = Math.max(-1, Math.min(BINS, Math.floor((d - BIN_START) / BIN_W + 1e-9))); const j = fill.get(g) ?? 0; fill.set(g, j + 1); return { g, j } })
}
const slotAt = (g: number, j: number): [number, number] => {
  if (g < 0 || g >= BINS) { const x = g < 0 ? X0 - 0.13 : X1 + 0.13; return [x - 0.05 + (j % 4) * PIN_D, SB.base + PIN_D / 2 + Math.floor(j / 4) * PIN_D] }
  return [sx(BIN_START + g * BIN_W) + ((j % SB.per) + 0.5) * PIN_D, SB.base + PIN_D / 2 + Math.floor(j / SB.per) * PIN_D]
}

export interface SorterState {
  xs: number[]
  /** 落件进度：已经落下的件数（可以是小数） */
  fill: number
  /** 密度曲线（μ、σ）、灰色的旧曲线 */
  curve: { mu: number; s: number } | null; ghost: { mu: number; s: number } | null
  /** 三个范围亮到第几个（0–3） */
  bands: number
  /** 两条可拖的竖线（mm） */
  ab: [number, number] | null; onDrag?: (k: 0 | 1, d: number) => void
  /** 上一批全检留下的零件堆（各槽件数），还没开始这一批时淡淡地画着 */
  last?: number[] | null
}
const IDLE_XS: number[] = []
const IDLE: SorterState = { xs: IDLE_XS, fill: 0, curve: null, ghost: null, bands: 0, ab: null, last: lotBins('normal').count }

function frameParts() {
  const P: Part[] = [], steel = '#4d5a63', W = X1 - X0 + 0.5
  // 底座：一道钢架，前后两根横梁，调平脚
  P.push({ p: [(X0 + X1) / 2, SB.base - 0.04, SB.z], s: [W, 0.08, 0.26], c: steel })
  for (const x of [X0 - 0.2, (X0 + X1) / 2, X1 + 0.2]) for (const sz of [-1, 1]) P.push({ p: [x, (SB.base - 0.08) / 2, SB.z + sz * 0.1], s: [0.06, SB.base - 0.08, 0.06], c: steel }, { p: [x, 0.015, SB.z + sz * 0.1], s: [0.1, 0.03, 0.1], c: '#2b2e31' })
  // 料槽顶上的分料轨道，测量头的机架
  P.push({ p: [(X0 + X1) / 2 - 0.2, SB.base + SB.h + 0.06, SB.z], s: [W + 0.4, 0.06, 0.14], c: steel })
  P.push({ p: [HEAD.x, (HEAD.y + 0.0) / 2, SB.z - 0.12], s: [0.08, HEAD.y, 0.08], c: steel })
  // 振动盘的底座
  P.push({ p: [BOWL.x, BOWL.y / 2 - 0.1, BOWL.z], s: [0.5, BOWL.y - 0.2, 0.5], c: '#2f6a8f' })
  // 振动盘到测量头的提升料道（斜的）
  return P
}

export function SorterSet({ s = IDLE }: { s?: SorterState }) {
  const geo = useMemo(() => mergeParts(frameParts()), [])
  const bowl = useMemo(() => shell([[0, 0], [BOWL.r - 0.03, 0], [BOWL.r, 0.04], [BOWL.r, 0.22]], 0.012, { segs: 64 }), [])
  const helix = useMemo(() => { const pts: THREE.Vector3[] = []; for (let t = 0; t <= 1; t += 0.01) { const a = t * Math.PI * 5; pts.push(new THREE.Vector3(Math.cos(a) * (BOWL.r - 0.035), 0.03 + t * 0.18, Math.sin(a) * (BOWL.r - 0.035))) } return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 200, 0.012, 6) }, [])
  const xs = s.xs, pl = useMemo(() => plan(xs), [xs])
  const pose = (i: number, o: PinPose) => {
    if (i >= xs.length) { o.s = 0; return }
    const u = s.fill - i
    if (u <= 0) { o.s = 0; return }
    const { g, j } = pl[i], [x, y] = slotAt(g, j), d = xs[i]
    o.ax = 2; o.z = SB.z; o.bad = d < LOW || d > HIGH; o.c = 0
    if (u < 1) { const k = u * u; o.x = x; o.y = SB.base + SB.h - 0.05 + (y - SB.base - SB.h + 0.05) * k } else { o.x = x; o.y = y }
  }
  return (
    <group>
      <mesh geometry={geo} castShadow receiveShadow><Painted rough={0.5} metal={0.35} /></mesh>
      {/* 振动盘：不锈钢的碗，里面一圈螺旋料道 */}
      <mesh geometry={bowl} position={[BOWL.x, BOWL.y, BOWL.z]} castShadow receiveShadow><Metal kind="stainless" grain="brushed" rough={0.4} /></mesh>
      <mesh geometry={helix} position={[BOWL.x, BOWL.y, BOWL.z]} castShadow><Metal kind="stainless" grain="brushed" rough={0.35} /></mesh>
      <mesh position={[BOWL.x, BOWL.y - 0.05, BOWL.z]} castShadow><cylinderGeometry args={[0.3, 0.34, 0.1, 40]} /><meshStandardMaterial color="#2a2f33" roughness={0.5} /></mesh>
      <BowlPile />
      <Rail from={[BOWL.x + BOWL.r - 0.05, BOWL.y + 0.22, BOWL.z]} to={[HEAD.x - 0.1, HEAD.y + 0.04, SB.z]} />
      {/* 测量头：钣金外壳、透明防护罩、数码管 */}
      <group position={[HEAD.x, HEAD.y, SB.z]}>
        <RoundedBox args={[0.3, 0.22, 0.26]} radius={0.015} smoothness={2} position={[0, 0.11, -0.02]} castShadow receiveShadow><meshStandardMaterial color="#d7dad6" roughness={0.42} metalness={0.15} /></RoundedBox>
        <mesh position={[0, 0.12, 0.112]}><planeGeometry args={[0.24, 0.12]} /><meshPhysicalMaterial color="#cfe6ee" transparent opacity={0.3} roughness={0.05} /></mesh>
        <mesh position={[0, 0.12, 0.0]} rotation-y={Math.PI / 2}><planeGeometry args={[0.1, 0.08]} /><meshBasicMaterial color="#ff2a1a" transparent opacity={0.35} toneMapped={false} side={THREE.DoubleSide} /></mesh>
        <RoundedBox args={[0.22, 0.08, 0.04]} radius={0.006} position={[0, 0.3, 0.06]} castShadow><meshStandardMaterial color="#24292d" roughness={0.45} /></RoundedBox>
        <Led text={s.fill > 0 && s.fill < xs.length ? xs[Math.min(xs.length - 1, Math.floor(s.fill))].toFixed(3) : '0.000'} w={0.18} h={0.055} position={[0, 0.3, 0.081]} />
      </group>
      <Bins />
      <Pins n={2000} pose={pose} />
      {/* 上一批留下的零件堆：半透明的一摞摞，点“全检”时清空 */}
      {s.last && s.fill <= 0 && s.last.map((n, g) => { const h = Math.ceil(n / SB.per) * PIN_D; return h > 0 && <mesh key={g} position={[sx(BIN_START + (g + 0.5) * BIN_W), SB.base + h / 2, SB.z]} renderOrder={4}><boxGeometry args={[SB.w - 0.012, h, 0.08]} /><meshStandardMaterial color="#6f7a82" metalness={0.5} roughness={0.4} transparent opacity={0.55} depthWrite={false} /></mesh> })}
      <Cover s={s} />
    </group>
  )
}

/** 振动盘里待检的一堆零件 */
function BowlPile() {
  const pts = useMemo(() => {
    let sd = 9; const r = () => (sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296
    return Array.from({ length: 320 }, () => { const a = r() * Math.PI * 2, d = Math.sqrt(r()) * (BOWL.r - 0.07), h = r(); return { x: BOWL.x + Math.cos(a) * d, z: BOWL.z + Math.sin(a) * d, y: BOWL.y + 0.025 + h * 0.07 * (1 - d / BOWL.r), ax: (r() < 0.5 ? 0 : 2) as 0 | 2, spin: r() * 3 } })
  }, [])
  return <Pins n={pts.length} live={false} pose={(i, o) => { const p = pts[i]; o.x = p.x; o.y = p.y; o.z = p.z; o.ax = p.ax; o.spin = p.spin }} />
}

/** 一段斜着的料道 */
function Rail({ from, to }: { from: [number, number, number]; to: [number, number, number] }) {
  const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to), mid = a.clone().add(b).multiplyScalar(0.5), len = a.distanceTo(b)
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), b.clone().sub(a).normalize())
  return <group position={mid} quaternion={q}>
    <mesh castShadow><boxGeometry args={[len, 0.006, 0.06]} /><Metal kind="aluminum" grain="brushed" rough={0.5} /></mesh>
    {[-1, 1].map(k => <mesh key={k} position={[0, 0.015, k * 0.03]}><boxGeometry args={[len, 0.03, 0.004]} /><Metal kind="aluminum" grain="brushed" rough={0.5} /></mesh>)}
  </group>
}

/** 料槽：深色背板、透明隔板、底下一条刻度（每块隔板写边界值） */
function Bins() {
  const strip = useMemo(() => {
    const W = 2400, H = 110, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!, len = X1 - X0 + 0.6, k = W / len
    g.fillStyle = '#2b3034'; g.fillRect(0, 0, W, H); g.fillStyle = '#f0efe8'; g.font = `600 40px ${NUM}`; g.textAlign = 'center'; g.textBaseline = 'middle'
    for (let i = 0; i <= BINS; i++) { const x = (0.3 + i * SB.w) * k; g.fillRect(x - 2, 0, 4, 24); g.fillText((BIN_START + i * BIN_W).toFixed(2), x, 70) }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t
  }, [])
  const back = useMemo(() => {
    const W = 2048, H = Math.round(2048 * SB.h / (X1 - X0 + 0.6)), c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!
    g.fillStyle = '#e6e8e4'; g.fillRect(0, 0, W, H); g.lineWidth = 3
    // 每 100 件一道横线：一排 8 件，100 件高 12.5 排
    const k = W / (X1 - X0 + 0.6)
    g.font = `600 44px ${NUM}`; g.textBaseline = 'middle'; g.textAlign = 'right'
    for (let n = 100; n <= 800; n += 100) { const y = n / SB.per * PIN_D; if (y > SB.h - 0.05) break; const py = H - y / SB.h * H; g.strokeStyle = 'rgba(40,46,50,0.22)'; g.beginPath(); g.moveTo(0.3 * k, py); g.lineTo(W - 0.3 * k, py); g.stroke(); g.fillStyle = '#4a5156'; g.fillText(String(n), 0.27 * k, py) }
    for (let i = 0; i <= BINS; i++) { const x = (0.3 + i * SB.w) * k; g.fillStyle = 'rgba(40,46,50,0.18)'; g.fillRect(x - 1.5, 0, 3, H) }
    g.save(); g.translate(0.1 * k, H / 2); g.rotate(-Math.PI / 2); g.textAlign = 'center'; g.font = `600 46px "PingFang SC","Microsoft YaHei",sans-serif`; g.fillStyle = '#4a5156'; g.fillText('件数', 0, 0); g.restore()
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
  }, [])
  const W = X1 - X0
  return <group>
    <mesh position={[(X0 + X1) / 2, SB.base + SB.h / 2, SB.z - 0.06]} receiveShadow><planeGeometry args={[W + 0.6, SB.h]} /><meshStandardMaterial map={back} roughness={0.75} /></mesh>
    {Array.from({ length: BINS + 1 }, (_, i) => <mesh key={i} position={[X0 + i * SB.w, SB.base + SB.h / 2, SB.z]}><boxGeometry args={[0.006, SB.h, 0.11]} /><meshStandardMaterial color="#d6ebf2" transparent opacity={0.25} roughness={0.12} depthWrite={false} envMapIntensity={0.35} /></mesh>)}
    {[X0 - 0.3, X1 + 0.3].map(x => <mesh key={x} position={[x, SB.base + 0.25, SB.z]} castShadow><boxGeometry args={[0.012, 0.5, 0.11]} /><Metal kind="aluminum" grain="brushed" rough={0.5} /></mesh>)}
    {[X0, X1].map(x => <mesh key={`e${x}`} position={[x, SB.base + SB.h / 2, SB.z]} castShadow><boxGeometry args={[0.014, SB.h, 0.12]} /><Metal kind="aluminum" grain="brushed" rough={0.5} /></mesh>)}
    <mesh position={[(X0 + X1) / 2, SB.base - 0.02, SB.z + 0.081]}><planeGeometry args={[W + 0.6, 0.05]} /><meshBasicMaterial map={strip} toneMapped={false} /></mesh>
    <mesh position={[(X0 + X1) / 2, SB.base + SB.h, SB.z]}><boxGeometry args={[W + 0.62, 0.02, 0.13]} /><Metal kind="aluminum" grain="brushed" rough={0.5} /></mesh>
  </group>
}

/** 透明罩板：密度曲线、三个范围的色带和竖线、图纸的两道红线、两条可拖的竖线 */
function Cover({ s }: { s: SorterState }) {
  const z = SB.z + 0.075, top = SB.base + SB.h
  const curve = (c: { mu: number; s: number }) => {
    const pts: THREE.Vector3[] = []
    for (let k = 0; k <= 280; k++) { const d = BIN_START - 0.015 + k / 280 * (BINS * BIN_W + 0.03); pts.push(new THREE.Vector3(sx(d), SB.base + Math.min(SB.h - 0.02, normPdf(d, c.mu, c.s) * DENS_K), z + 0.004)) }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 400, 0.007, 6)
  }
  const cur = useMemo(() => (s.curve ? curve(s.curve) : null), [s.curve?.mu, s.curve?.s])   // eslint-disable-line react-hooks/exhaustive-deps
  const old = useMemo(() => (s.ghost ? curve(s.ghost) : null), [s.ghost?.mu, s.ghost?.s])   // eslint-disable-line react-hooks/exhaustive-deps
  const band = (m: number) => s.curve && <mesh key={m} position={[sx(s.curve.mu), SB.base + SB.h / 2, z - 0.002 - m * 0.001]} renderOrder={6}><planeGeometry args={[2 * m * s.curve.s * PER_MM, SB.h]} /><meshBasicMaterial color={['#ffd27a', '#ffb547', '#ff9a2a'][m - 1]} transparent opacity={0.07} depthWrite={false} /></mesh>
  const vline = (d: number, color: string, w = 0.008, key?: string) => <mesh key={key ?? `${d}${color}`} position={[sx(d), SB.base + SB.h / 2, z + 0.003]} renderOrder={7}><boxGeometry args={[w, SB.h, 0.002]} /><meshBasicMaterial color={color} toneMapped={false} /></mesh>
  const { gl } = useThree(), controls = useThree(st => st.controls) as { enabled: boolean } | null
  const drag = useRef<0 | 1 | null>(null)
  const end = () => { drag.current = null; if (controls) controls.enabled = true; gl.domElement.style.cursor = '' }
  return <group>
    <mesh position={[(X0 + X1) / 2, SB.base + SB.h / 2, z]} renderOrder={5}><planeGeometry args={[X1 - X0 + 0.6, SB.h]} /><meshPhysicalMaterial color="#e2f0f5" transparent opacity={0.08} roughness={0.2} depthWrite={false} envMapIntensity={1.0} /></mesh>
    {[LOW, HIGH].map(d => vline(d, '#ff3b2f', 0.012, `t${d}`))}
    {s.curve && s.bands > 0 && [1, 2, 3].filter(m => m <= s.bands).map(band)}
    {s.curve && s.bands > 0 && [1, 2, 3].filter(m => m <= s.bands).flatMap(m => [vline(s.curve!.mu - m * s.curve!.s, '#ffd27a', 0.006, `a${m}`), vline(s.curve!.mu + m * s.curve!.s, '#ffd27a', 0.006, `b${m}`)])}
    {old && <mesh geometry={old} renderOrder={8}><meshBasicMaterial color="#9aa3aa" transparent opacity={0.8} /></mesh>}
    {cur && <mesh geometry={cur} renderOrder={9}><meshBasicMaterial color="#3fe0f0" toneMapped={false} /></mesh>}
    {s.ab && s.ab.map((d, k) => <group key={k}>
      {vline(d, '#ffffff', 0.008, `ab${k}`)}
      <mesh position={[sx(d), top + 0.05, z + 0.01]} onPointerDown={e => { if (!s.onDrag) return; e.stopPropagation(); drag.current = k as 0 | 1; if (controls) controls.enabled = false; gl.domElement.style.cursor = 'grabbing' }}
        onPointerOver={() => { if (drag.current === null) gl.domElement.style.cursor = 'grab' }} onPointerOut={() => { if (drag.current === null) gl.domElement.style.cursor = '' }}>
        <sphereGeometry args={[0.04, 20, 14]} /><meshBasicMaterial color="#ffffff" toneMapped={false} />
      </mesh>
    </group>)}
    {s.onDrag && <mesh position={[(X0 + X1) / 2, SB.base + SB.h / 2, z + 0.02]} onPointerMove={e => { if (drag.current === null) return; e.stopPropagation(); s.onDrag!(drag.current, BIN_START + (Math.min(X1, Math.max(X0, e.point.x)) - X0) / PER_MM) }} onPointerUp={end} onPointerLeave={() => drag.current !== null && end()}>
      <planeGeometry args={[X1 - X0 + 2, SB.h + 1]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} />
    </mesh>}
    <mesh position={[(X0 + X1) / 2, top, z]}><boxGeometry args={[X1 - X0 + 0.62, 0.02, 0.01]} /><Metal kind="aluminum" grain="brushed" rough={0.5} /></mesh>
  </group>
}
