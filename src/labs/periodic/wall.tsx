// 周期表墙：北墙上 7 行 18 列的方格陈列柜，镧系、锕系两行单列在下方。
// 每格是一只 0.5 m 见方、0.42 m 深的柜子：深灰的柜壁、铝合金的门框、玻璃门，顶上一条格灯；柜子后壁是铭牌（原子序数、符号、名称），
// 前 20 号和主族元素的格子里还立着一只装样品的玻璃安瓿。主族、副族、0 族的格框用深浅不同的灰。
// 各课要点亮某一格、某一行、某一列，用这里的 CellGlow、Band；位置都从 cellAt 取。
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { lathe, mergeParts, type Part } from '@/lab-kit'
import { FONT } from './mats'
import { cellOf, cname, kindOf, sym, type Kind } from './physics'
import { M, type V3 } from './world'

const u = (v: number) => v * M
/** 格距、格子的内宽、柜深（m）；第 1 行的中心高度；镧系、锕系两行和主表之间多空出的距离 */
export const CELL = { pitch: 0.56, inner: 0.5, depth: 0.42, top: 6.5, gapF: 0.22 }
/** 第 row 行、第 col 列那一格的中心（m），在柜门所在的墙面上（z = 0） */
export function cellM(row: number, col: number): [number, number] {
  const x = (col - 9.5) * CELL.pitch
  const y = row <= 7 ? CELL.top - (row - 1) * CELL.pitch : CELL.top - 6 * CELL.pitch - CELL.gapF - (row - 7) * CELL.pitch
  return [x, y]
}
/** 某种元素那一格的中心（画面单位）；dz 往墙外（+）或柜里（−）挪多少米 */
export function cellAt(Z: number, dz = 0): V3 { const { row, col } = cellOf(Z); const [x, y] = cellM(row, col); return [u(x), u(y), u(dz)] }
export function cellAtRC(row: number, col: number, dz = 0): V3 { const [x, y] = cellM(row, col); return [u(x), u(y), u(dz)] }
/** 墙上要画的格子：1~118 号，加上第六、七周期第 3 列里写着“镧系”“锕系”的两格 */
const CELLS: { row: number; col: number; Z: number }[] = [
  ...Array.from({ length: 118 }, (_, i) => ({ ...cellOf(i + 1), Z: i + 1 })),
  { row: 6, col: 3, Z: -57 }, { row: 7, col: 3, Z: -89 },
]
const kindTone: Record<Kind, string> = { main: '#4c545b', trans: '#3c4248', noble: '#30353a', f: '#383e44' }
const toneOf = (Z: number) => Z < 0 ? kindTone.f : kindTone[kindOf(Z)]

/** 墙的范围（m）：左右、上下（铭牌贴图按这个范围铺） */
const X0 = -9 * CELL.pitch, X1 = 9 * CELL.pitch
const Y1 = CELL.top + CELL.pitch / 2, Y0 = cellM(9, 1)[1] - CELL.pitch / 2

/** 后壁的铭牌：一整张贴图，每格一块。上面是格灯照下来的亮，左上原子序数、中间偏左大写的符号、下面中文名 */
function plateTexture() {
  const W = 4096, H = 2048, c = document.createElement('canvas'); c.width = W; c.height = H
  const g = c.getContext('2d')!
  g.fillStyle = '#16191c'; g.fillRect(0, 0, W, H)
  const sx = W / (X1 - X0), sy = H / (Y1 - Y0)
  for (const cell of CELLS) {
    const [x, y] = cellM(cell.row, cell.col), w = CELL.inner * sx, h = CELL.inner * sy
    const px = (x - X0) * sx - w / 2, py = (Y1 - y) * sy - h / 2
    const q = g.createLinearGradient(0, py, 0, py + h)
    const main = cell.Z > 0 && kindOf(cell.Z) === 'main'
    q.addColorStop(0, main ? '#b9b2a2' : '#8f8a80'); q.addColorStop(0.35, main ? '#6a6c68' : '#55585a'); q.addColorStop(1, '#2a2e31')
    g.fillStyle = q; g.fillRect(px, py, w, h)
    g.textBaseline = 'alphabetic'; g.textAlign = 'left'
    if (cell.Z < 0) {
      g.fillStyle = '#c9d0d5'; g.font = `600 ${h * 0.17}px ${FONT}`; g.fillText(cell.Z === -57 ? '57–71' : '89–103', px + w * 0.1, py + h * 0.38)
      g.font = `700 ${h * 0.24}px ${FONT}`; g.fillStyle = '#eef2f4'; g.fillText(cell.Z === -57 ? '镧系' : '锕系', px + w * 0.1, py + h * 0.72)
      continue
    }
    g.fillStyle = '#b8c1c7'; g.font = `600 ${h * 0.15}px ${FONT}`; g.fillText(String(cell.Z), px + w * 0.08, py + h * 0.2)
    g.fillStyle = '#f3f5f6'; g.font = `700 ${h * 0.36}px "Geist Variable", "Helvetica Neue", Arial, sans-serif`; g.fillText(sym(cell.Z), px + w * 0.08, py + h * 0.6)
    const n = cname(cell.Z); if (n) { g.fillStyle = '#d6dde1'; g.font = `500 ${h * 0.16}px ${FONT}`; g.fillText(n, px + w * 0.08, py + h * 0.86) }
  }
  // 第一行中间空着的地方：标题
  const [tx, ty] = cellM(1.6, 7.5)
  g.textAlign = 'center'; g.fillStyle = '#e9edf0'; g.font = `700 ${CELL.inner * sy * 0.5}px ${FONT}`; g.fillText('元素周期表', (tx - X0) * sx, (Y1 - ty) * sy)
  g.fillStyle = '#8f999f'; g.font = `500 ${CELL.inner * sy * 0.17}px ${FONT}`; g.fillText('每一格：原子序数 · 元素符号 · 名称', (tx - X0) * sx, (Y1 - ty) * sy + CELL.inner * sy * 0.42)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
  return t
}

/** 样品安瓿里装的东西的颜色：金属灰白、非金属按单质的颜色，气体淡淡的一层 */
const SAMPLE: Record<number, [string, number]> = {   // [颜色, 不透明度]
  1: ['#dfe8ec', 0.12], 2: ['#e8dff0', 0.12], 6: ['#1d1f21', 1], 7: ['#e3ecf0', 0.12], 8: ['#d5e6f4', 0.14], 9: ['#e6efb8', 0.22], 10: ['#f0d8d2', 0.14],
  14: ['#5f666e', 1], 15: ['#a8463a', 1], 16: ['#e6c93a', 1], 17: ['#c8d86a', 0.4], 18: ['#e6e0f0', 0.12], 35: ['#7a1f12', 0.9], 36: ['#e6e8ec', 0.12], 53: ['#2f2238', 1], 54: ['#e0e6f0', 0.12], 5: ['#3b3530', 1], 33: ['#56595c', 1], 34: ['#4a4c4f', 1], 52: ['#7e8287', 1],
}
const withSample = (Z: number) => Z <= 20 || kindOf(Z) === 'main' || kindOf(Z) === 'noble'

export function PeriodicWall() {
  const geo = useMemo(() => {
    const P: Part[] = [], F: Part[] = [], D = CELL.depth, I = CELL.inner, t = 0.025
    for (const c of CELLS) {
      const [x, y] = cellM(c.row, c.col), tone = toneOf(c.Z)
      // 柜壁：上下左右四块，深 D
      P.push({ p: [x, y + I / 2 + t / 2, -D / 2], s: [I + 2 * t, t, D], c: tone }, { p: [x, y - I / 2 - t / 2, -D / 2], s: [I + 2 * t, t, D], c: tone })
      P.push({ p: [x - I / 2 - t / 2, y, -D / 2], s: [t, I, D], c: tone }, { p: [x + I / 2 + t / 2, y, -D / 2], s: [t, I, D], c: tone })
      // 门框：一圈 2 cm 宽的铝合金框
      F.push({ p: [x, y + I / 2 - 0.01, 0.01], s: [I, 0.02, 0.02], c: '#9ea5aa' }, { p: [x, y - I / 2 + 0.01, 0.01], s: [I, 0.02, 0.02], c: '#9ea5aa' })
      F.push({ p: [x - I / 2 + 0.01, y, 0.01], s: [0.02, I - 0.04, 0.02], c: '#9ea5aa' }, { p: [x + I / 2 - 0.01, y, 0.01], s: [0.02, I - 0.04, 0.02], c: '#9ea5aa' })
      // 右下角的小把手
      F.push({ p: [x + I / 2 - 0.04, y - I / 2 + 0.08, 0.025], s: [0.012, 0.06, 0.012], c: '#c9ced2' })
    }
    // 整面墙的外框和背板
    const sc = (q: Part) => ({ ...q, p: q.p.map(u) as V3, s: q.s.map(u) as V3 })
    const back: Part[] = [{ p: [0, (Y0 + Y1) / 2, -D - 0.1], s: [X1 - X0 + 0.5, Y1 - Y0 + 0.5, 0.2], c: '#14171a' }]
    for (const y of [Y1 + 0.12, Y0 - 0.12]) back.push({ p: [0, y, -0.2], s: [X1 - X0 + 0.5, 0.24, 0.46], c: '#24282c' })
    for (const x of [X0 - 0.12, X1 + 0.12]) back.push({ p: [x, (Y0 + Y1) / 2, -0.2], s: [0.24, Y1 - Y0 + 0.48, 0.46], c: '#24282c' })
    // 格灯：每格顶上一条暖白的灯
    const lamps = CELLS.map(c => { const [x, y] = cellM(c.row, c.col); const g = new THREE.BoxGeometry(u(I - 0.04), u(0.014), u(0.02)); g.translate(u(x), u(y + I / 2 - 0.01), u(-0.025)); return g })
    // 玻璃门
    const doors = CELLS.map(c => { const [x, y] = cellM(c.row, c.col); const g = new THREE.PlaneGeometry(u(I - 0.03), u(I - 0.03)); g.translate(u(x), u(y), u(0.004)); return g })
    // 样品安瓿：一只细长的玻璃瓶立在小黑座上，放在格子右下
    const vial = lathe([[0, 0], [0.034, 0], [0.036, 0.004], [0.036, 0.14], [0.026, 0.16], [0.01, 0.172], [0.008, 0.2], [0, 0.205]].map(([a, b]) => [u(a), u(b)]) as [number, number][], { segs: 24 })
    const vials = CELLS.filter(c => c.Z > 0 && withSample(c.Z)).map(c => { const [x, y] = cellM(c.row, c.col); return { Z: c.Z, at: [u(x + 0.13), u(y - I / 2 + 0.03), u(-D * 0.45)] as V3 } })
    return {
      walls: mergeParts(P.map(sc)), frames: mergeParts(F.map(sc)), back: mergeParts(back.map(sc)), lamps: mergeLamps(lamps), doors: mergeLamps(doors), vial, vials,
    }
  }, [])
  const plates = useMemo(plateTexture, [])
  const vialRef = useRef<THREE.InstancedMesh>(null), stuffRef = useRef<THREE.InstancedMesh>(null), baseRef = useRef<THREE.InstancedMesh>(null)
  const once = useRef(false)
  useFrame(() => {
    if (once.current || !vialRef.current || !stuffRef.current || !baseRef.current) return
    once.current = true
    const o = new THREE.Object3D(), col = new THREE.Color()
    geo.vials.forEach((v, i) => {
      o.position.set(...v.at); o.position.y += u(0.016); o.scale.set(1, 1, 1); o.updateMatrix(); vialRef.current!.setMatrixAt(i, o.matrix)
      o.position.set(v.at[0], v.at[1] + u(0.008), v.at[2]); o.updateMatrix(); baseRef.current!.setMatrixAt(i, o.matrix)
      const [c, a] = SAMPLE[v.Z] ?? [v.Z === 80 ? '#c9ccd0' : '#a9adb2', 1]
      const solid = a > 0.5
      o.position.set(v.at[0], v.at[1] + u(0.016) + u(solid ? 0.03 : 0.07), v.at[2]); o.scale.set(1, solid ? 0.45 : 1.25, 1); o.updateMatrix(); stuffRef.current!.setMatrixAt(i, o.matrix)
      col.set(c); if (!solid) col.lerp(new THREE.Color('#8a949a'), 0.3); stuffRef.current!.setColorAt(i, col)
    })
    for (const m of [vialRef.current, stuffRef.current, baseRef.current]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true }
  })
  const n = geo.vials.length
  return <group>
    <mesh geometry={geo.back} receiveShadow><meshStandardMaterial vertexColors roughness={0.8} /></mesh>
    <mesh position={[0, u((Y0 + Y1) / 2), -u(CELL.depth - 0.002)]} receiveShadow><planeGeometry args={[u(X1 - X0), u(Y1 - Y0)]} /><meshStandardMaterial map={plates} roughness={0.7} emissive="#ffffff" emissiveMap={plates} emissiveIntensity={0.95} /></mesh>
    <mesh geometry={geo.walls} receiveShadow castShadow><meshPhysicalMaterial vertexColors roughness={0.5} metalness={0.25} clearcoat={0.3} /></mesh>
    <mesh geometry={geo.frames}><meshPhysicalMaterial vertexColors roughness={0.32} metalness={0.85} /></mesh>
    <mesh geometry={geo.lamps}><meshBasicMaterial color="#fff1d8" toneMapped={false} /></mesh>
    <instancedMesh ref={baseRef} args={[undefined, undefined, n]} receiveShadow><cylinderGeometry args={[u(0.045), u(0.05), u(0.016), 20]} /><meshPhysicalMaterial color="#121416" roughness={0.35} clearcoat={0.6} /></instancedMesh>
    <instancedMesh ref={stuffRef} args={[undefined, undefined, n]}><cylinderGeometry args={[u(0.031), u(0.031), u(0.1), 16]} /><meshStandardMaterial roughness={0.4} metalness={0.2} transparent opacity={0.95} emissive="#3a3a3a" /></instancedMesh>
    <instancedMesh ref={vialRef} args={[geo.vial, undefined, n]} renderOrder={6}><meshPhysicalMaterial color="#dfeaec" transparent opacity={0.16} roughness={0.03} clearcoat={1} envMapIntensity={1.8} depthWrite={false} side={THREE.DoubleSide} /></instancedMesh>
    <mesh geometry={geo.doors} renderOrder={9}><meshPhysicalMaterial color="#cfdfe2" transparent opacity={0.07} roughness={0.03} clearcoat={1} envMapIntensity={1.6} depthWrite={false} /></mesh>
  </group>
}
function mergeLamps(gs: THREE.BufferGeometry[]) {
  const all = gs.map(g => g.index ? g.toNonIndexed() : g)
  const n = all.reduce((s, g) => s + g.attributes.position.count, 0), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2)
  let k = 0
  for (const g of all) { pos.set(g.attributes.position.array as Float32Array, k * 3); nor.set(g.attributes.normal.array as Float32Array, k * 3); uv.set(g.attributes.uv.array as Float32Array, k * 2); k += g.attributes.position.count }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  return out
}

// ---------- 各课用的高亮 ----------
/** 一格亮起来：门框外一圈发光的边，可选一层淡淡的光罩；k 0–1 是亮度 */
export function CellGlow({ at, color = '#35c7b3', k = 1, fill = 0.18, size = 1 }: { at: V3; color?: string; k?: number; fill?: number; size?: number }) {
  if (k < 0.01) return null
  const s = u(CELL.inner + 0.02) * size, b = u(0.022)
  return <group position={[at[0], at[1], at[2] + u(0.03)]}>
    {[[0, s / 2, s + b, b], [0, -s / 2, s + b, b], [-s / 2, 0, b, s], [s / 2, 0, b, s]].map(([x, y, w, h], i) => <mesh key={i} position={[x, y, 0]} renderOrder={12}><planeGeometry args={[w, h]} /><meshBasicMaterial color={color} transparent opacity={k} toneMapped={false} depthWrite={false} /></mesh>)}
    {fill > 0 && <mesh renderOrder={11}><planeGeometry args={[s, s]} /><meshBasicMaterial color={color} transparent opacity={fill * k} toneMapped={false} depthWrite={false} /></mesh>}
  </group>
}
/** 一条光带：横着盖住第 row 行（从 c0 列到 c1 列），或竖着盖住第 col 列（从 r0 行到 r1 行） */
export function Band({ row, col, from, to, color = '#ffcf5c', k = 1 }: { row?: number; col?: number; from: number; to: number; color?: string; k?: number }) {
  if (k < 0.01) return null
  const a = row ? cellM(row, from) : cellM(from, col!), b = row ? cellM(row, to) : cellM(to, col!)
  const w = row ? b[0] - a[0] + CELL.pitch : CELL.pitch * 0.9, h = row ? CELL.pitch * 0.9 : a[1] - b[1] + CELL.pitch
  return <mesh position={[u((a[0] + b[0]) / 2), u((a[1] + b[1]) / 2), u(0.035)]} renderOrder={10}>
    <planeGeometry args={[u(w), u(h)]} /><meshBasicMaterial color={color} transparent opacity={0.16 * k} toneMapped={false} depthWrite={false} />
  </mesh>
}
/** 一格被盖住：一块深色的挡板，k 0–1 是盖上的程度（像卷帘一样往上收） */
export function Cover({ at, k, color = '#1b1f23', text }: { at: V3; k: number; color?: string; text?: THREE.Texture }) {
  if (k < 0.01) return null
  const s = u(CELL.inner)
  return <group position={[at[0], at[1] + s * (1 - k) / 2, at[2] + u(0.02)]} scale={[1, k, 1]}>
    <mesh castShadow renderOrder={10}><boxGeometry args={[s, s, u(0.012)]} /><meshPhysicalMaterial color={text ? '#ffffff' : color} roughness={0.45} clearcoat={0.4} map={text ?? null} /></mesh>
  </group>
}
