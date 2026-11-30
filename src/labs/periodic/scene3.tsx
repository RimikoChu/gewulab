// 元素周期律 · 第 3 课的器材：墙前的圆形原子核台。
// 台面正中一只白瓷浅盘，盘里是放大的原子核模型：红色的质子、灰色的中子抱成一团；左边一只中子盘，加中子时一颗灰球飞进核里。
// 右后方一台立着的同位素丰度屏，选了氯时画出两种核素的丰度柱和平均值的标线。“放回墙上”时镜头飞到墙上那一格。
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { RoundedBox } from '@react-three/drei'
import { Metal, disc, shell, type Label } from '@/lab-kit'
import { FONT } from './mats'
import { CL_ISOTOPES, fix } from './physics'
import { CellGlow, cellAt } from './wall'
import { M, Place, ST, TOP, type SpotKey, type V3 } from './world'

const u = (v: number) => v * M
/** 原子核放在台面正中一只矮圆台上的白瓷浅盘里；两边各一只小圆台放另外两种元素的原子核作对照 */
const RISER = 0.09
export const DISH: V3 = [u(ST.l3[0]), u(TOP + RISER), u(ST.l3[1])]
const NTRAY: V3 = [DISH[0] - u(0.3), u(TOP), DISH[2] + u(0.2)]
const BR = 0.034
const SIDE: V3[] = [[DISH[0] - u(0.4), u(TOP + 0.05), DISH[2] - u(0.04)], [DISH[0] + u(0.4), u(TOP + 0.05), DISH[2] - u(0.04)]]
const sph = new THREE.SphereGeometry(1, 24, 16)
/** 核里第 i 个位置：越往后离中心越远，方向按黄金角铺开 */
function nest(i: number, n: number, at: V3 = DISH, k = 1): THREE.Vector3 {
  const b = u(BR) * k, r = i === 0 ? 0 : b * 1.55 * Math.cbrt(i), y = 1 - 2 * ((i * 0.618034 + 0.31) % 1), a = i * 2.399963
  const s = Math.sqrt(1 - y * y), R = b * 1.55 * Math.cbrt(Math.max(1, n - 1))
  return new THREE.Vector3(Math.cos(a) * s * r, y * r + R + b + u(0.008) * k, Math.sin(a) * s * r).add(new THREE.Vector3(at[0], at[1], at[2]))
}
/** 第 j 颗质子、第 j 颗中子占核里的哪个位置：两种交错着排 */
function slots(Z: number, N: number, at: V3 = DISH, k = 1) {
  const n = Z + N, pIdx: number[] = [], nIdx: number[] = []
  for (let i = 0; i < n; i++) (Math.floor((i + 1) * Z / n) > Math.floor(i * Z / n) ? pIdx : nIdx).push(i)
  return { p: pIdx.map(i => nest(i, n, at, k)), n: nIdx.map(i => nest(i, n, at, k)) }
}
const trayBall = (j: number) => { const a = j * 2.4, r = u(0.018 + 0.017 * Math.sqrt(j)); return new THREE.Vector3(NTRAY[0] + Math.cos(a) * r, NTRAY[1] + u(0.045), NTRAY[2] + Math.sin(a) * r) }

function Nucleus({ Z, N }: { Z: number; N: number }) {
  const P = useRef<(THREE.Mesh | null)[]>([]), Nn = useRef<(THREE.Mesh | null)[]>([])
  const cur = useMemo(() => ({ p: Array.from({ length: 17 }, () => new THREE.Vector3(DISH[0], DISH[1] + u(0.1), DISH[2])), n: Array.from({ length: 20 }, (_, j) => trayBall(j)) }), [])
  const live = useRef({ Z, N }); live.current = { Z, N }
  useFrame((_, d) => {
    const dt = Math.min(d, 1 / 30), { Z: z, N: nn } = live.current, s = slots(z, nn), k = 1 - Math.exp(-dt / 0.18)
    for (let j = 0; j < 17; j++) { const m = P.current[j]; if (!m) continue; m.visible = j < z; if (j < z) { cur.p[j].lerp(s.p[j], k); m.position.copy(cur.p[j]) } }
    for (let j = 0; j < 20; j++) {
      const m = Nn.current[j]; if (!m) continue
      const t = j < nn ? s.n[j] : trayBall(j), c = cur.n[j], far = c.distanceTo(t)
      c.lerp(t, k); if (far > u(0.04)) c.y += Math.min(far, u(0.2)) * dt * 3
      m.position.copy(c)
    }
  })
  return <>
    {Array.from({ length: 17 }, (_, j) => <mesh key={`p${j}`} ref={e => { P.current[j] = e }} geometry={sph} scale={u(BR)} castShadow><meshPhysicalMaterial color="#d33b30" roughness={0.38} clearcoat={0.5} /></mesh>)}
    {Array.from({ length: 20 }, (_, j) => <mesh key={`n${j}`} ref={e => { Nn.current[j] = e }} geometry={sph} scale={u(BR)} castShadow><meshPhysicalMaterial color="#9da3a8" roughness={0.42} clearcoat={0.4} /></mesh>)}
  </>
}

/** 对照用的原子核：不动，按质子数、中子数排好 */
function Still({ Z, N, at, k }: { Z: number; N: number; at: V3; k: number }) {
  const s = useMemo(() => slots(Z, N, at, k), [Z, N, at, k])
  return <>
    {s.p.map((v, j) => <mesh key={`p${j}`} geometry={sph} position={v} scale={u(BR) * k} castShadow><meshPhysicalMaterial color="#d33b30" roughness={0.38} clearcoat={0.5} /></mesh>)}
    {s.n.map((v, j) => <mesh key={`n${j}`} geometry={sph} position={v} scale={u(BR) * k} castShadow><meshPhysicalMaterial color="#9da3a8" roughness={0.42} clearcoat={0.4} /></mesh>)}
  </>
}

/** 丰度屏：两根柱子（高度按丰度）、下面写质量数，上面一条平均值的标线；k 是标线落下来的进度 */
function drawAbundance(g: CanvasRenderingContext2D, k: number) {
  const W = 640, H = 420
  g.fillStyle = '#0e1418'; g.fillRect(0, 0, W, H)
  g.fillStyle = '#7fe3d4'; g.font = `600 28px ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText('氯的两种核素 · 丰度', 26, 20)
  const x0 = 80, x1 = 600, y0 = 350, top = 80, sx = (m: number) => x0 + (m - 34) / 4 * (x1 - x0)
  g.strokeStyle = 'rgba(255,255,255,0.4)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y0); g.stroke()
  g.textAlign = 'center'; g.font = `600 24px "Helvetica Neue", Arial, sans-serif`
  for (const m of [34, 35, 36, 37, 38]) { g.fillStyle = 'rgba(255,255,255,0.6)'; g.fillText(String(m), sx(m), y0 + 12) }
  for (const iso of CL_ISOTOPES) {
    const h = iso.abundance * (y0 - top) / 0.8, x = sx(iso.mass)
    g.fillStyle = '#4fa889'; g.fillRect(x - 34, y0 - h, 68, h)
    g.fillStyle = '#ffffff'; g.font = `700 28px "Helvetica Neue", Arial, sans-serif`; g.fillText(`${fix(iso.abundance * 100, 2)}%`, x, y0 - h - 36)
  }
  if (k > 0) {
    const avg = CL_ISOTOPES.reduce((s, x) => s + x.mass * x.abundance, 0), x = sx(34 + (avg - 34) * Math.min(1, k * 1.2))
    g.strokeStyle = '#ffcf5c'; g.lineWidth = 5; g.setLineDash([12, 8]); g.beginPath(); g.moveTo(x, top - 20); g.lineTo(x, y0); g.stroke(); g.setLineDash([])
    if (k >= 1) { g.fillStyle = '#ffcf5c'; g.font = `700 30px "Helvetica Neue", Arial, sans-serif`; g.fillText('平均', x, top - 54) }
  }
}

export default function Scene3({ view, Z, N, cl, avgK, wallCells, others, labels }: { view: SpotKey; Z: number; N: number; cl: boolean; avgK: number; wallCells: number[]; others: [number, number][]; labels: Label[] }) {
  return <Place at={view} labels={labels}><Gear Z={Z} N={N} cl={cl} avgK={avgK} />{others.map(([z, n], i) => <group key={z}><mesh geometry={RISER_GEO()} position={[SIDE[i][0], u(TOP), SIDE[i][2]]} castShadow receiveShadow><meshPhysicalMaterial color="#e9e8e3" roughness={0.3} clearcoat={0.5} /></mesh><Still Z={z} N={n} at={SIDE[i]} k={0.55} /></group>)}{wallCells.map(z => <CellGlow key={z} at={cellAt(z)} color="#ffe9a8" />)}</Place>
}
let riserGeo: THREE.BufferGeometry | null = null
const RISER_GEO = () => (riserGeo ??= disc(u(0.1), u(0.05), { chamfer: u(0.008) }))
function Gear({ Z, N, cl, avgK }: { Z: number; N: number; cl: boolean; avgK: number }) {
  const geo = useMemo(() => ({
    dish: shell([[0, 0], [u(0.11), 0], [u(0.13), u(0.012)], [u(0.14), u(0.024)]], u(0.005), { segs: 56 }),
    tray: shell([[0, 0], [u(0.07), 0], [u(0.085), u(0.016)], [u(0.09), u(0.022)]], u(0.004), { segs: 40 }),
    foot: disc(u(0.12), u(0.016), { chamfer: u(0.004) }),
    riser: disc(u(0.15), u(RISER), { chamfer: u(0.012), segs: 64 }),
  }), [])
  const scr = useMemo(() => { const c = document.createElement('canvas'); c.width = 640; c.height = 420; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return { t, g: c.getContext('2d')! } }, [])
  useEffect(() => { drawAbundance(scr.g, avgK); scr.t.needsUpdate = true }, [scr, avgK])
  return <>
    <mesh geometry={geo.riser} position={[DISH[0], u(TOP), DISH[2]]} castShadow receiveShadow><meshPhysicalMaterial color="#e9e8e3" roughness={0.3} clearcoat={0.5} /></mesh>
    <mesh geometry={geo.dish} position={DISH} castShadow receiveShadow><meshPhysicalMaterial color="#f3f2ee" roughness={0.18} clearcoat={0.9} /></mesh>
    <mesh geometry={geo.tray} position={NTRAY} castShadow receiveShadow><meshPhysicalMaterial color="#1c2024" roughness={0.3} clearcoat={0.7} /></mesh>
    <Nucleus Z={Z} N={N} />
    {/* 丰度屏：立在台面右后方 */}
    <group position={[DISH[0] + u(0.22), u(TOP), DISH[2] - u(0.24)]} rotation-y={-0.3}>
      <mesh geometry={geo.foot} castShadow receiveShadow><Metal kind="steel" grain="turned" /></mesh>
      <mesh position-y={u(0.1)} castShadow><cylinderGeometry args={[u(0.012), u(0.012), u(0.2), 14]} /><Metal kind="steel" grain="brushed" /></mesh>
      <group position-y={u(0.3)} rotation-x={-0.15}>
        <RoundedBox args={[u(0.34), u(0.235), u(0.022)]} radius={u(0.008)} castShadow><meshPhysicalMaterial color="#15181b" roughness={0.35} clearcoat={0.6} /></RoundedBox>
        <mesh position-z={u(0.012)}><planeGeometry args={[u(0.31), u(0.205)]} />{cl ? <meshBasicMaterial map={scr.t} toneMapped={false} /> : <meshStandardMaterial color="#0c1013" roughness={0.3} />}</mesh>
      </group>
    </group>
  </>
}
export const NUC_TOP: V3 = [DISH[0], DISH[1] + u(0.36), DISH[2]]
export const SIDE_AT = SIDE
