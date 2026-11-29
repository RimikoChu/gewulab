// 免疫调节 · 细胞、抗体、病原体的模型。每种细胞一眼看得出是谁：大小、形状、表面受体、颜色都不一样。
// 细胞是略有起伏的球状体，半透明，看得见里面的细胞核；表面受体、里面的颗粒各合并成一个网格。
import { useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { rng, sphereDirs, type V3 } from './kit'

export const COLOR = {
  b: '#5b9bff', th: '#45cf93', tc: '#ff7a52', plasma: '#a98bff', memB: '#2f6fe0', memT: '#e0552c', dc: '#e872c2', macro: '#e2b168', tissue: '#f2a79c', mast: '#b7a0e6',
  antibody: '#ffd65a', cytokine: '#6fe8ff', lysozyme: '#9ff0c0', virus: '#ff4d6a', germ: '#b4dc4a', other: '#58b7ff', histamine: '#ff9f1c', hiv: '#d94bd6', pollen: '#f3c53d',
}
export type Kind = 'b' | 'b2' | 'th' | 'tc' | 'plasma' | 'memB' | 'memT' | 'dc' | 'macro' | 'tissue' | 'mast' | 'heart'

// ---------- 拼模型的小工具 ----------
const cache = new Map<string, THREE.BufferGeometry | null>()
function memo<T extends THREE.BufferGeometry | null>(key: string, f: () => T): T { if (!cache.has(key)) cache.set(key, f()); return cache.get(key) as T }
const UP = new THREE.Vector3(0, 1, 0), Q = new THREE.Quaternion(), V = new THREE.Vector3()
/** 把一个朝 +y 的零件转到朝 dir，再挪到 at */
function put(g: THREE.BufferGeometry, dir: V3, at: V3) { g.applyQuaternion(Q.setFromUnitVectors(UP, V.set(...dir).normalize())); g.translate(...at); return g }
/** 整个零件涂一种颜色（顶点颜色） */
function tint(g: THREE.BufferGeometry, hex: string) {
  const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g
}
const join = (gs: THREE.BufferGeometry[]) => mergeGeometries(gs.map(g => g.index ? g.toNonIndexed() : g))
const bump = (x: number, y: number, z: number, s: number) => Math.sin(x * 3.1 + s) * Math.sin(y * 2.7 + s * 1.7) * Math.sin(z * 3.3 + s * 0.6) + 0.5 * Math.sin(x * 6.3 + y * 5.1 + s) * Math.sin(z * 5.7 - y * 4.3)
/** 球面按 rad(方向) 变形成一个有机的团块：rad 给出每个方向上的半径倍数。接缝处的法线对齐，不留一条线 */
function shaped(r: V3, rad: (x: number, y: number, z: number) => number, seg = 44) {
  const rows = Math.round(seg * 0.7), g = new THREE.SphereGeometry(1, seg, rows), p = g.attributes.position
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = rad(x, y, z); p.setXYZ(i, x * r[0] * k, y * r[1] * k, z * r[2] * k) }
  g.computeVertexNormals()
  const nm = g.attributes.normal
  for (let j = 0; j <= rows; j++) { const a = j * (seg + 1), b = a + seg; V.set(nm.getX(a) + nm.getX(b), nm.getY(a) + nm.getY(b), nm.getZ(a) + nm.getZ(b)).normalize(); nm.setXYZ(a, V.x, V.y, V.z); nm.setXYZ(b, V.x, V.y, V.z) }
  g.deleteAttribute('uv'); return g
}
/** 有起伏的团块 */
export const blob = (r: V3, amp = 0.08, seed = 1, seg = 36) => shaped(r, (x, y, z) => 1 + amp * bump(x, y, z, seed), seg)
/** 朝若干方向伸出突起的团块：dirs 突起的方向，len 伸出多长（相对半径），w 突起有多粗（越小越细） */
function starred(r: number, dirs: V3[], len: number[], w: number, amp: number, seed: number, seg: number) {
  return shaped([r, r, r], (x, y, z) => { let k = 1 + amp * bump(x, y, z, seed); dirs.forEach((d, i) => { k += len[i] * Math.exp(-(1 - (x * d[0] + y * d[1] + z * d[2])) / w) }); return k }, seg)
}

// ---------- 抗体、病原体、小颗粒 ----------
/** Y 形的抗体：一根柄，两条臂，臂端是抓抗原的地方。立着，柄的下端在原点，全高约 1 */
function yShape(r = 0.075) {
  const stem = new THREE.CapsuleGeometry(r * 1.15, 0.42, 4, 10).translate(0, 0.25, 0)
  const arm = (s: number) => { const a = 0.62 * s; return new THREE.CapsuleGeometry(r, 0.46, 4, 10).rotateZ(-a).translate(Math.sin(a) * 0.27, 0.5 + Math.cos(a) * 0.27, 0) }
  const tip = (s: number) => new THREE.SphereGeometry(r * 1.5, 10, 8).translate(Math.sin(0.62 * s) * 0.54, 0.5 + Math.cos(0.62) * 0.54, 0)
  return join([stem, arm(1), arm(-1), tip(1), tip(-1)])
}
export const GEO = {
  antibody: () => memo('antibody', () => { const g = yShape(); g.deleteAttribute('uv'); return g }),
  /** 病毒：二十面体样的衣壳，十二个顶点上各一根刺突 */
  virus: () => memo('virus', () => {
    const core = new THREE.IcosahedronGeometry(0.4, 1), dirs = new THREE.IcosahedronGeometry(1, 0).attributes.position, seen = new Set<string>(), parts: THREE.BufferGeometry[] = [core]
    for (let i = 0; i < dirs.count; i++) {
      const d: V3 = [dirs.getX(i), dirs.getY(i), dirs.getZ(i)], k = d.map(x => x.toFixed(2)).join(); if (seen.has(k)) continue; seen.add(k)
      parts.push(put(new THREE.CylinderGeometry(0.035, 0.05, 0.2, 6).translate(0, 0.48, 0), d, [0, 0, 0]), put(new THREE.SphereGeometry(0.075, 8, 6).translate(0, 0.6, 0), d, [0, 0, 0]))
    }
    const g = join(parts); g.deleteAttribute('uv'); g.computeVertexNormals(); return g
  }),
  /** 细菌：杆状，一头拖着一根弯弯的鞭毛 */
  germ: () => memo('germ', () => {
    const body = new THREE.CapsuleGeometry(0.26, 0.6, 6, 14).rotateZ(Math.PI / 2)
    const tail = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.5, 0, 0], [0.8, 0.12, 0.05], [1.05, -0.1, -0.05], [1.3, 0.1, 0.04], [1.5, -0.04, 0]].map(p => new THREE.Vector3(...p))), 20, 0.03, 6)
    const g = join([body, tail]); g.deleteAttribute('uv'); return g
  }),
  /** 花粉样的过敏原：带小刺的球 */
  pollen: () => memo('pollen', () => { const g = starred(0.3, sphereDirs(18, 0.4), Array(18).fill(0.5), 0.012, 0, 1, 40); return g }),
  /** 小圆粒（细胞因子、组胺、溶菌酶） */
  dot: () => memo('dot', () => { const g = new THREE.SphereGeometry(1, 12, 9); g.deleteAttribute('uv'); return g }),
  lysozyme: () => memo('lyso', () => blob([0.2, 0.15, 0.16], 0.25, 4, 14)),
}

// ---------- 各种细胞 ----------
interface Def { r: number; color: string; body: () => THREE.BufferGeometry; inner: () => THREE.BufferGeometry | null; extra: () => THREE.BufferGeometry | null; ring?: boolean; opacity?: number }
const nucleus = (r: number, at: V3, hex: string, sq: V3 = [1, 0.94, 0.96]) => tint(blob([r * sq[0], r * sq[1], r * sq[2]], 0.05, 7, 24).translate(...at), hex)
/** 表面受体：在 n 个方向上各立一个 */
function studs(n: number, r: number, one: () => THREE.BufferGeometry, hex: string, seed = 0.7) {
  return tint(join(sphereDirs(n, seed).map(d => put(one(), d, [d[0] * r, d[1] * r, d[2] * r]))), hex)
}
const stalkBall = () => join([new THREE.CylinderGeometry(0.045, 0.06, 0.3, 6).translate(0, 0.12, 0), new THREE.SphereGeometry(0.11, 10, 8).translate(0, 0.32, 0)])
const stalkPad = () => join([new THREE.CylinderGeometry(0.045, 0.06, 0.26, 6).translate(0, 0.1, 0), new THREE.CylinderGeometry(0.14, 0.14, 0.07, 6).translate(0, 0.26, 0)])
const grains = (n: number, R: number, r: number, hex: string, seed: number, avoid?: (p: V3) => boolean) => {
  const rnd = rng(seed), out: THREE.BufferGeometry[] = []
  for (let k = 0; out.length < n && k < n * 40; k++) {
    const a = rnd() * 6.283, b = Math.acos(rnd() * 2 - 1), q = R * Math.cbrt(rnd()), p: V3 = [q * Math.sin(b) * Math.cos(a), q * Math.cos(b), q * Math.sin(b) * Math.sin(a)]
    if (avoid?.(p)) continue
    out.push(new THREE.SphereGeometry(r * (0.8 + rnd() * 0.4), 8, 6).translate(...p))
  }
  return tint(join(out), hex)
}
const DC_DIRS = sphereDirs(11, 1.3).map((d, i) => [d[0] + Math.sin(i * 2.1) * 0.18, d[1] + Math.cos(i * 1.7) * 0.18, d[2] * 0.75] as V3).map(d => { const l = Math.hypot(...d); return [d[0] / l, d[1] / l, d[2] / l] as V3 })
const DC_LEN = DC_DIRS.map((_, i) => 0.95 + (i % 3) * 0.26)
/** 树突状细胞各条突起的末端在哪（相对细胞中心）：呈递抗原时，抗原碎片就露在这些地方 */
export const DC_TIPS: V3[] = DC_DIRS.map((d, i) => { const r = 1.3 * (1 + DC_LEN[i]) * 0.97; return [d[0] * r, d[1] * r, d[2] * r] })
const MAC_DIRS: V3[] = [[1, 0.2, 0.1], [-0.9, 0.4, 0.2], [0.2, 1, -0.2], [-0.3, -1, 0.3], [0.5, -0.6, 0.7], [-0.5, 0.5, -0.8], [0.6, 0.6, 0.6]].map(d => { const l = Math.hypot(...d); return [d[0] / l, d[1] / l, d[2] / l] as V3 })
const round = (seed: number) => () => blob([1.5, 1.5, 1.5], 0.035, seed, 40)
const KIND: Record<Kind, Def> = {
  b: { r: 1.5, color: COLOR.b, body: round(1), inner: () => nucleus(0.95, [0.1, 0, 0], '#274a9c'), extra: () => studs(16, 1.46, () => yShape(0.1).scale(0.62, 0.62, 0.62), COLOR.antibody) },
  /** 认另一种抗原的 B 细胞：受体是浅蓝色的 */
  b2: { r: 1.5, color: '#7c8cf0', body: round(1), inner: () => nucleus(0.95, [0.1, 0, 0], '#35388f'), extra: () => studs(16, 1.46, () => yShape(0.1).scale(0.62, 0.62, 0.62), COLOR.other) },
  th: { r: 1.5, color: COLOR.th, body: round(2), inner: () => nucleus(0.98, [0, 0.05, 0], '#17694a'), extra: () => studs(20, 1.47, stalkBall, '#d8ffe9', 1.9) },
  tc: { r: 1.5, color: COLOR.tc, body: round(3), inner: () => join([nucleus(0.82, [-0.25, 0.1, 0], '#8f2f17'), grains(9, 0.5, 0.15, '#4a1408', 5).translate(0.72, -0.3, 0.3)]), extra: () => studs(20, 1.47, stalkPad, '#ffe2cf', 2.6) },
  plasma: {
    r: 1.9, color: COLOR.plasma, body: () => blob([2.0, 1.5, 1.5], 0.03, 4, 40),
    // 核偏在一头；另一头是一层层的内质网（合成抗体的地方）
    inner: () => join([nucleus(0.78, [-0.95, 0, 0], '#3f2a8f'), ...[0.15, 0.55, 0.95, 1.3].map((x, i) => tint(new THREE.TorusGeometry(0.95 - i * 0.14, 0.07, 6, 28).rotateY(Math.PI / 2).translate(x, 0, 0), '#6a50c8'))]),
    extra: () => null,
  },
  memB: { r: 1.35, color: COLOR.memB, body: () => blob([1.35, 1.35, 1.35], 0.035, 5, 36), inner: () => nucleus(0.88, [0, 0, 0], '#16306e'), extra: () => studs(14, 1.31, () => yShape(0.1).scale(0.58, 0.58, 0.58), COLOR.antibody), ring: true },
  memT: { r: 1.35, color: COLOR.memT, body: () => blob([1.35, 1.35, 1.35], 0.035, 6, 36), inner: () => nucleus(0.88, [0, 0, 0], '#6e2410'), extra: () => studs(16, 1.32, stalkPad, '#ffe2cf', 2.6), ring: true },
  dc: { r: 1.5, color: COLOR.dc, body: () => starred(1.3, DC_DIRS, DC_LEN, 0.03, 0.05, 2, 96), inner: () => nucleus(0.72, [0, 0, 0], '#8a2f70', [1.15, 0.85, 0.9]), extra: () => null, opacity: 0.9 },
  macro: {
    r: 2.6, color: COLOR.macro, body: () => starred(2.0, MAC_DIRS, [0.62, 0.5, 0.42, 0.55, 0.4, 0.36, 0.44], 0.07, 0.07, 3, 80),
    inner: () => join([nucleus(0.95, [-0.5, 0.2, 0], '#8a5a20', [1.3, 0.8, 0.9]), grains(10, 1.5, 0.17, '#a66a2a', 9, p => Math.hypot(p[0] + 0.5, p[1] - 0.2, p[2]) < 1.15)]), extra: () => null, opacity: 0.72,
  },
  tissue: { r: 2.3, color: COLOR.tissue, body: () => shaped([2.45, 2.1, 2.1], (x, y, z) => 1.18 / Math.pow(x ** 4 + y ** 4 + z ** 4, 0.25) / 1.18 * (1 + 0.02 * bump(x, y, z, 2)) * 0.86 + 0.14, 40), inner: () => nucleus(0.8, [-0.7, 0.5, -0.2], '#a2485a'), extra: () => null, opacity: 0.6 },
  /** 心肌细胞（自身免疫病那一段）：长条形，表面有和链球菌相似的分子 */
  heart: { r: 2.3, color: '#e98a8a', body: () => shaped([3.1, 1.5, 1.5], (x, y, z) => 1.1 / Math.pow(x ** 4 + y ** 4 + z ** 4, 0.25) * 0.8 + 0.2, 40), inner: () => nucleus(0.62, [0, 0, 0], '#8f2f3c', [1.5, 0.8, 0.8]), extra: () => null, opacity: 0.85 },
  mast: { r: 2.0, color: COLOR.mast, body: () => blob([2.0, 1.9, 1.9], 0.05, 8, 40), inner: () => join([nucleus(0.7, [0, 0, 0], '#4a3486'), grains(34, 1.6, 0.2, '#5b2d9c', 12, p => Math.hypot(...p) < 0.9)]), extra: () => null, opacity: 0.7 },
}
export const radius = (k: Kind) => KIND[k].r

/** 一个细胞此刻的样子：p 位置，s 大小（0 就不画），glow 发亮多少（0–1），fade 淡出多少（0–1），squash 压扁多少 */
export interface Pose { p: V3; s?: number; glow?: number; fade?: number; squash?: number }
/** 一个细胞。f 每帧给出它此刻的样子；细胞自己会慢慢转、轻轻晃 */
export function Cell({ kind, f, seed = 1, still }: { kind: Kind; f: () => Pose; seed?: number; still?: boolean }) {
  const d = KIND[kind], ref = useRef<THREE.Group>(null)
  const g = useMemo(() => ({ body: memo('body:' + kind, d.body), inner: memo('inner:' + kind, d.inner), extra: memo('extra:' + kind, d.extra) }), [kind])   // eslint-disable-line react-hooks/exhaustive-deps
  const m = useMemo(() => new THREE.MeshPhysicalMaterial({ color: d.color, emissive: d.color, emissiveIntensity: 0.04, roughness: 0.4, clearcoat: 0.6, clearcoatRoughness: 0.3, sheen: 0.9, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ffffff'), transparent: true, opacity: d.opacity ?? 0.78 }), [kind])   // eslint-disable-line react-hooks/exhaustive-deps
  const parts = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, transparent: true }), [])
  const ph = useMemo(() => rng(seed * 977 + kind.length * 31)() * 6.283, [seed, kind])
  useFrame(({ clock }) => {
    const o = ref.current; if (!o) return
    const q = f(), s = q.s ?? 1, t = clock.elapsedTime, fade = 1 - (q.fade ?? 0)
    o.visible = s > 0.01 && fade > 0.01; if (!o.visible) return
    o.position.set(q.p[0] + Math.sin(t * 0.7 + ph) * 0.06, q.p[1] + Math.sin(t * 0.9 + ph * 2) * 0.08, q.p[2])
    const sq = q.squash ?? 0
    o.scale.set(s * (1 + sq * 0.25), s * (1 - sq * 0.5), s * (1 + sq * 0.25))
    if (!still) o.rotation.set(Math.sin(t * 0.21 + ph) * 0.25, ph + t * 0.16, 0)
    m.emissiveIntensity = 0.04 + (q.glow ?? 0) * 0.85; m.opacity = (d.opacity ?? 0.78) * fade; parts.opacity = fade
  })
  return <group ref={ref}>
    {g.inner && <mesh geometry={g.inner} material={parts} renderOrder={1} />}
    {g.extra && <mesh geometry={g.extra} material={parts} castShadow />}
    <mesh geometry={g.body} material={m} renderOrder={2} castShadow />
    {d.ring && <mesh rotation={[1.2, 0, 0.3]}><torusGeometry args={[d.r * 1.32, 0.045, 8, 48]} /><meshStandardMaterial color="#ffe08a" emissive="#ffd65a" emissiveIntensity={1.2} /></mesh>}
  </group>
}

/** 一群一样的小东西（抗体、病毒、细胞因子）：f 每帧摆好第 i 个（o.scale 设成 0 就不画） */
export function Swarm({ geo, n, color, f, glow = 0.3, rough = 0.45 }: { geo: THREE.BufferGeometry; n: number; color: string; f: (i: number, o: THREE.Object3D, t: number) => void; glow?: number; rough?: number }) {
  const ref = useRef<THREE.InstancedMesh>(null), o = useMemo(() => new THREE.Object3D(), [])
  useFrame(({ clock }) => {
    const m = ref.current; if (!m) return
    for (let i = 0; i < n; i++) { o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.setScalar(1); f(i, o, clock.elapsedTime); o.updateMatrix(); m.setMatrixAt(i, o.matrix) }
    m.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={ref} args={[geo, undefined, n]} frustumCulled={false} castShadow>
    <meshPhysicalMaterial color={color} emissive={color} emissiveIntensity={glow} roughness={rough} clearcoat={0.4} sheen={0.5} />
  </instancedMesh>
}
/** 让一个朝 +y 的小件指向 to（抗体的两条臂朝着它要抓的东西） */
export function aim(o: THREE.Object3D, from: V3, to: V3) { o.position.set(...from); o.quaternion.setFromUnitVectors(UP, V.set(to[0] - from[0], to[1] - from[1], to[2] - from[2]).normalize()) }
/** 轻轻飘：第 i 个小件在自己位置附近晃 */
export const drift = (i: number, t: number, a = 0.12): V3 => [Math.sin(t * 0.8 + i * 1.7) * a, Math.sin(t * 1.1 + i * 2.3) * a, Math.sin(t * 0.6 + i * 0.9) * a]

/** 每帧摆一组东西：f 拿到这个组，自己改位置、大小、显隐 */
export function Act({ f, children }: { f: (g: THREE.Group, t: number) => void; children: ReactNode }) {
  const ref = useRef<THREE.Group>(null)
  useFrame(({ clock }) => { if (ref.current) f(ref.current, clock.elapsedTime) })
  return <group ref={ref}>{children}</group>
}
