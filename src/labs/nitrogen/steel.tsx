// 拼化工设备用的零件：剖开的车削件、沿折线走的管子、封头的截面、环形平台和护笼直梯、带法兰的接管。
import { useMemo, type ReactNode } from 'react'
import * as THREE from 'three'
import { Metal, Painted, bolts, disc, lathe, mergeParts, shell, type Part, type RY } from '@/lab-kit'
import type { V3 } from './kit'
import { gratingTex, hatchTex, jacketTex, paintTex, rep, warnSign } from './mats'

/** 一块立方体，按“底面在 y0”放 */
const once = <T,>(f: () => T) => { let v: T | undefined; return () => (v ??= f()) }
export const box = (x: number, y0: number, z: number, w: number, h: number, d: number, c: string, r?: V3): Part => ({ p: [x, y0 + h / 2, z], s: [w, h, d], c, r })
/** 一根竖的圆柱，底面在 y0 */
export const cyl = (x: number, y0: number, z: number, rad: number, h: number, c: string): Part => ({ p: [x, y0 + h / 2, z], s: [rad, h, rad], c, cyl: true })

/**
 * 剖开的车削件：截面线绕 y 轴只转 phi0 到 phi0 + len 这一段，两个剖面用截面多边形封上（剖面单独一组，好换材质）。
 * 截面是一个闭合的多边形，按“外面在右手边”走（外壁从下往上、内壁从上往下）。拐角大于 crease 度保持硬边。
 * 角度 0 朝 +x，π/2 朝 −z：取 0 到 π 是背对镜头的后半边，π 到 2π 是朝镜头的前半边。
 * 返回的几何体有两组：0 是曲面，1 是剖面。
 */
export function latheArc(profile: RY[], phi0: number, len: number, { segs = 40, crease = 32 } = {}) {
  const n = profile.length, cos = Math.cos(crease * Math.PI / 180)
  const sn = profile.map((a, i) => { const b = profile[(i + 1) % n], dr = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dr, dy) || 1; return [dy / l, -dr / l] })
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = []
  const cols = segs + 1
  let along = 0
  for (let i = 0; i < n; i++) {
    const a = profile[i], b = profile[(i + 1) % n], na = sn[(i - 1 + n) % n], nb = sn[i], nc = sn[(i + 1) % n]
    if (a[0] < 1e-9 && b[0] < 1e-9) continue   // 贴着转轴的那一段不出曲面
    const end = (p: number[], q: number[]) => { if (p[0] * q[0] + p[1] * q[1] <= cos) return q; const x = p[0] + q[0], y = p[1] + q[1], l = Math.hypot(x, y) || 1; return [x / l, y / l] }
    const n0 = end(na, nb), n1 = end(nc, nb), sl = Math.hypot(b[0] - a[0], b[1] - a[1]), base = pos.length / 3
    for (const [p, nn, v] of [[a, n0, along], [b, n1, along + sl]] as const) for (let j = 0; j < cols; j++) {
      const t = phi0 + len * j / segs, c = Math.cos(t), s = Math.sin(t)
      pos.push(p[0] * c, p[1], -p[0] * s); nor.push(nn[0] * c, nn[1], -nn[0] * s); uv.push(len * p[0] * j / segs, v)
    }
    for (let j = 0; j < segs; j++) { const a0 = base + j, a1 = a0 + 1, b0 = base + cols + j, b1 = b0 + 1; idx.push(a0, a1, b1, a0, b1, b0) }
    along += sl
  }
  const nSide = idx.length
  const contour = profile.map(([r, y]) => new THREE.Vector2(r, y)), tris = THREE.ShapeUtils.triangulateShape(contour, [])
  if (len < Math.PI * 2 - 1e-6) for (const [t, flip] of [[phi0, false], [phi0 + len, true]] as const) {
    const c = Math.cos(t), s = Math.sin(t), base = pos.length / 3, nx = flip ? -s : s, nz = flip ? -c : c
    for (const [r, y] of profile) { pos.push(r * c, y, -r * s); nor.push(nx, 0, nz); uv.push(r, y) }
    const ccw = THREE.ShapeUtils.isClockWise(contour) === flip
    for (const [a, b, d] of tris) if (ccw) idx.push(base + a, base + b, base + d); else idx.push(base + a, base + d, base + b)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx); g.addGroup(0, nSide, 0); g.addGroup(nSide, idx.length - nSide, 1)
  return g
}
/** 后半边（背对镜头）和前半边（朝镜头） */
export const backHalf = (p: RY[], segs = 40) => latheArc(p, 0, Math.PI, { segs })
export const frontHalf = (p: RY[], segs = 40) => latheArc(p, Math.PI, Math.PI, { segs })

/** 沿折线走的管子：拐角处按 bend 的半径圆过去（像真的弯头） */
export function pipeGeo(pts: V3[], r: number, bend = r * 2.6, radial = 14) {
  const P = pts.map(p => new THREE.Vector3(...p)), path = new THREE.CurvePath<THREE.Vector3>()
  let cur = P[0].clone()
  for (let i = 1; i < P.length; i++) {
    const a = P[i], next = P[i + 1]
    if (!next) { path.add(new THREE.LineCurve3(cur, a)); break }
    const d0 = a.clone().sub(P[i - 1]).normalize(), d1 = next.clone().sub(a).normalize()
    const k = Math.min(bend, a.distanceTo(P[i - 1]) / 2, a.distanceTo(next) / 2)
    const p0 = a.clone().addScaledVector(d0, -k), p1 = a.clone().addScaledVector(d1, k)
    path.add(new THREE.LineCurve3(cur, p0)); path.add(new THREE.QuadraticBezierCurve3(p0, a, p1)); cur = p1
  }
  const L = path.getLength()
  return new THREE.TubeGeometry(path, Math.max(8, Math.ceil(L / Math.max(r, 0.05) * 0.5) + P.length * 6), r, radial, false)
}

/** 椭圆封头的截面点：半径 r，从 y 处往外凸 h（dir 1 向上、−1 向下），从筒体边走到轴线 */
export const headPts = (r: number, y: number, h: number, dir: number, n = 10): RY[] => Array.from({ length: n + 1 }, (_, i) => { const a = i / n * Math.PI / 2; return [r * Math.cos(a), y + dir * h * Math.sin(a)] })

const YEL = '#d9a51c'
/** 沿圆弧的一段平台：走道的支撑、立柱、两道栏杆、踢脚板。半径 r，高 y，角度 a0 到 a1，走道宽 w */
export function platformParts(r: number, y: number, a0: number, a1: number, w = 1.0): Part[] {
  const P: Part[] = [], n = Math.max(3, Math.round((a1 - a0) * (r + w) / 1.2))
  for (let i = 0; i <= n; i++) {
    const a = a0 + (a1 - a0) * i / n, ro = r + w, x = Math.cos(a), z = -Math.sin(a)
    P.push({ p: [x * ro, y + 0.55, z * ro], s: [0.05, 1.1, 0.05], c: YEL })
    P.push({ p: [x * (r + w * 0.5), y - 0.3, z * (r + w * 0.5)], s: [w * 1.05, 0.07, 0.07], c: '#6d7377', r: [0, a, 0.5] })   // 斜撑
    if (i < n) {
      const b = a0 + (a1 - a0) * (i + 0.5) / n, len = 2 * ro * Math.sin((a1 - a0) / n / 2) + 0.04, bx = Math.cos(b), bz = -Math.sin(b)
      for (const yy of [0.55, 1.08]) P.push({ p: [bx * ro, y + yy, bz * ro], s: [0.045, 0.045, len], c: YEL, r: [0, b, 0] })
      P.push({ p: [bx * ro, y + 0.06, bz * ro], s: [0.03, 0.12, len], c: YEL, r: [0, b, 0] })
    }
  }
  return P
}
/** 一段直梯加护笼：在角度 a 处，从 y0 爬到 y1 */
export function ladderParts(r: number, a: number, y0: number, y1: number): Part[] {
  const P: Part[] = [], x = Math.cos(a), z = -Math.sin(a), tx = -Math.sin(a), tz = -Math.cos(a), ro = r + 0.25
  for (const k of [-0.22, 0.22]) P.push({ p: [x * ro + tx * k, (y0 + y1) / 2, z * ro + tz * k], s: [0.05, y1 - y0, 0.05], c: YEL })
  for (let y = y0 + 0.3; y < y1; y += 0.3) P.push({ p: [x * ro, y, z * ro], s: [0.44, 0.03, 0.03], c: YEL, r: [0, a + Math.PI / 2, 0] })
  for (let y = y0 + 2.4; y < y1; y += 0.9) for (let k = 0; k < 5; k++) { const b = a + (k - 2) * 0.5; P.push({ p: [x * ro + Math.cos(b) * 0.38, y, z * ro - Math.sin(b) * 0.38], s: [0.03, 0.03, 0.34], c: YEL, r: [0, b + Math.PI / 2, 0] }) }
  for (let k = 0; k < 5; k++) { const b = a + (k - 2) * 0.5; P.push({ p: [x * ro + Math.cos(b) * 0.4, (y0 + 2.4 + y1) / 2, z * ro - Math.sin(b) * 0.4], s: [0.03, y1 - y0 - 2.4, 0.03], c: YEL }) }
  return P
}
/** 环形平台的走道板（格栅）：两组材质，0 是板面，1 是端面 */
export const deckGeo = (r: number, y: number, a0: number, a1: number, w = 1.0) => latheArc([[r, y - 0.08], [r + w, y - 0.08], [r + w, y], [r, y]], a0, a1 - a0, { segs: 36 })

// ---------- 材质 ----------
export type MatP = { color?: string; map?: THREE.Texture; metalness?: number; roughness?: number; envMapIntensity?: number; emissive?: THREE.Color | string }
/** 漆过的钢板：带焊缝和流痕的贴图，按米铺 */
export const usePaint = (color: string, seed = 3): MatP => useMemo(() => ({ map: rep(paintTex(color, seed), 0.45, 0.4), roughness: 0.55, metalness: 0.25 }), [color, seed])
export const useJacket = (): MatP => useMemo(() => ({ map: rep(jacketTex(), 0.5, 0.8), color: '#b9bec2', metalness: 0.6, roughness: 0.46, envMapIntensity: 0.7 }), [])
export const useHatch = (): MatP => useMemo(() => ({ map: rep(hatchTex(), 3, 3), roughness: 0.7, metalness: 0.2 }), [])
export const Paint = ({ color, rough = 0.5 }: { color: string; rough?: number }) => <meshPhysicalMaterial color={color} roughness={rough} metalness={0.2} clearcoat={0.35} clearcoatRoughness={0.4} />

// ---------- 通用零件 ----------
/** 给外壁的截面线（从下往上）向里收 t，合成一个闭合的截面多边形 */
export function wallPoly(outer: RY[], t: number): RY[] {
  const n = outer.length, sn: RY[] = []
  for (let i = 0; i < n - 1; i++) { const dr = outer[i + 1][0] - outer[i][0], dy = outer[i + 1][1] - outer[i][1], l = Math.hypot(dr, dy) || 1; sn.push([dy / l, -dr / l]) }
  const inner: RY[] = outer.map(([r, y], i) => {
    const a = sn[Math.max(0, i - 1)], b = sn[Math.min(n - 2, i)], k = t / Math.max(0.25, 1 + a[0] * b[0] + a[1] * b[1])
    return [r < 1e-9 ? 0 : Math.max(0, r - (a[0] + b[0]) * k), y - (a[1] + b[1]) * k]
  })
  return [...outer, ...inner.reverse()]
}
/** 一层有厚度的壳，分前后两半：cut 时只留后半边，露出剖面。skin 是壳面的材质，section 是剖面的材质 */
export function Vessel({ outer, t, cut = false, skin, section, segs = 44 }: { outer: RY[]; t: number; cut?: boolean; skin: MatP; section: MatP; segs?: number }) {
  const g = useMemo(() => { const p = wallPoly(outer, t); return [backHalf(p, segs), frontHalf(p, segs)] }, [outer, t, segs])
  const mats = <><meshStandardMaterial attach="material-0" {...skin} /><meshStandardMaterial attach="material-1" side={THREE.DoubleSide} {...section} /></>
  return <>
    <mesh geometry={g[0]} castShadow receiveShadow>{mats}</mesh>
    {!cut && <mesh geometry={g[1]} castShadow receiveShadow>{mats}</mesh>}
  </>
}
/** 设备里面一层实心的东西（催化剂层、填料层、隔板）：只画后半边，剖面朝镜头。top 是顶面和侧面的材质，face 是剖面的材质 */
export function Layer({ r0 = 0, r1, ya, yb, top, face }: { r0?: number; r1: number; ya: number; yb: number; top: MatP; face: MatP }) {
  const g = useMemo(() => backHalf([[r0, ya], [r1, ya], [r1, yb], [r0, yb]], 36), [r0, r1, ya, yb])
  return <mesh geometry={g} receiveShadow castShadow><meshStandardMaterial attach="material-0" {...top} /><meshStandardMaterial attach="material-1" side={THREE.DoubleSide} {...face} /></mesh>
}
/** 一段带法兰的接管：从设备壁上的 at 点沿 dir 伸出 len，半径 r */
export function Stub({ at, dir, r, len = 0.7, color = '#8f9498' }: { at: V3; dir: V3; r: number; len?: number; color?: string }) {
  const q = useMemo(() => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...dir).normalize()), [dir])
  const g = useMemo(() => ({ fl: disc(r + 0.16, 0.12, { hole: r * 0.7 }), nb: bolts(Math.max(8, Math.round(r * 28)), r + 0.09, 0.07, 0.05) }), [r])
  return <group position={at} quaternion={q}>
    <mesh position-y={len / 2} castShadow><cylinderGeometry args={[r, r, len, 24]} /><Paint color={color} /></mesh>
    <mesh geometry={g.fl} position-y={len - 0.12} castShadow><Paint color={color} /></mesh>
    <mesh geometry={g.nb} position-y={len} castShadow><Metal kind="steel" grain="cast" /></mesh>
  </group>
}
/** 人孔：一段短接管加一块用螺栓压紧的盲板，朝 dir */
export function Manhole({ at, dir, r = 0.42 }: { at: V3; dir: V3; r?: number }) {
  const q = useMemo(() => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...dir).normalize()), [dir])
  const g = useMemo(() => ({ cover: disc(r + 0.14, 0.07), nb: bolts(16, r + 0.07, 0.06, 0.05) }), [r])
  return <group position={at} quaternion={q}>
    <mesh position-y={0.12} castShadow><cylinderGeometry args={[r, r, 0.3, 28]} /><Paint color="#7d8388" /></mesh>
    <mesh geometry={g.cover} position-y={0.27} castShadow><Paint color="#8b9095" /></mesh>
    <mesh geometry={g.nb} position-y={0.34} castShadow><Metal kind="steel" grain="cast" /></mesh>
    <mesh position={[r * 0.5, 0.39, 0]} castShadow><boxGeometry args={[0.05, 0.1, 0.3]} /><Metal kind="steel" grain="cast" /></mesh>
  </group>
}
/** 一组环形平台（只在后半圈和两侧，前面留给剖面）加护笼直梯。levels 是各层平台的高度，r 是该处设备的半径 */
function Plats({ levels, ladder = 0.62, w = 1.0, a0 = -0.3, a1 = Math.PI + 0.3 }: { levels: { y: number; r: number }[]; ladder?: number; w?: number; a0?: number; a1?: number }) {
  const g = useMemo(() => {
    const P: Part[] = []
    levels.forEach((l, i) => { P.push(...platformParts(l.r, l.y, a0, a1, w)); P.push(...ladderParts(l.r, Math.PI * (ladder + (i % 2) * 0.06), i ? levels[i - 1].y : 0.3, l.y)) })
    return { parts: mergeParts(P), decks: levels.map(l => deckGeo(l.r, l.y, a0, a1, w)) }
  }, [levels, ladder, w, a0, a1])
  const grate = useMemo(() => rep(gratingTex(), 4, 1), [])
  return <>
    <mesh geometry={g.parts} castShadow><Painted rough={0.55} metal={0.2} /></mesh>
    {g.decks.map((d, i) => <mesh key={i} geometry={d} castShadow receiveShadow><meshStandardMaterial attach="material-0" map={grate} color="#c9c9c0" roughness={0.7} metalness={0.4} /><meshStandardMaterial attach="material-1" color="#6a6a62" /></mesh>)}
  </>
}
/** 环焊缝和加强圈：在各个高度套一道窄环（整圈；剖开时只留后半圈） */
function Rings({ ys, r, cut, h = 0.1, out = 0.07, color = '#9aa0a4' }: { ys: number[]; r: number; cut: boolean; h?: number; out?: number; color?: string }) {
  const g = useMemo(() => ys.map(y => { const p: RY[] = [[r, y], [r + out, y], [r + out, y + h], [r, y + h]]; return [backHalf(p), frontHalf(p)] }), [ys, r, h, out])
  const m = <><meshStandardMaterial attach="material-0" color={color} metalness={0.5} roughness={0.5} /><meshStandardMaterial attach="material-1" color={color} /></>
  return <>{g.map((p, i) => <group key={i}><mesh geometry={p[0]} castShadow>{m}</mesh>{!cut && <mesh geometry={p[1]} castShadow>{m}</mesh>}</group>)}</>
}
/** 裙座：一圈薄钢板，下面一道基础环，开一个检修孔 */
function Skirt({ r, y0, color = '#6e7478' }: { r: number; y0: number; color?: string }) {
  const g = useMemo(() => ({ sk: shell([[r * 0.97, 0.3], [r * 0.97, y0]], 0.04), base: disc(r + 0.5, 0.32, { chamfer: 0.05 }), ring: disc(r + 0.16, 0.08, { hole: r * 0.9 }), nb: bolts(Math.round(r * 10), r + 0.08, 0.09, 0.07) }), [r, y0])
  return <>
    <mesh geometry={g.base} receiveShadow castShadow><meshStandardMaterial color="#a8a59d" roughness={0.92} /></mesh>
    <mesh geometry={g.sk} castShadow receiveShadow><Paint color={color} /></mesh>
    <mesh geometry={g.ring} position-y={0.32} castShadow><Paint color={color} /></mesh>
    <mesh geometry={g.nb} position-y={0.4} castShadow><Metal kind="steel" grain="cast" /></mesh>
  </>
}
/** 塔的外形：下封头、筒体、上封头（椭圆封头）的截面线，从底部轴线走到顶部轴线 */
const towerOuter = (r: number, y0: number, y1: number, k = 0.3): RY[] => [...headPts(r, y0, r * k, -1).reverse(), ...headPts(r, y1, r * k, 1)]

/** 一座立式的塔：裙座、筒体和封头、焊缝、平台和梯子。children 是塔里的内件，只在剖开时画 */
export function Tower({ at, r, y0, y1, t = 0.08, skin, cut = false, plats, ladder = 0.62, rings, children, extra }: { at: V3; r: number; y0: number; y1: number; t?: number; skin: MatP; cut?: boolean; plats: number[]; ladder?: number; rings?: number[]; children?: ReactNode; extra?: ReactNode }) {
  const hatch = useHatch()
  const outer = useMemo(() => towerOuter(r, y0, y1), [r, y0, y1])
  const levels = useMemo(() => plats.map(y => ({ y, r })), [plats, r])
  const ys = useMemo(() => rings ?? Array.from({ length: Math.floor((y1 - y0) / 2.4) }, (_, i) => y0 + 1.2 + i * 2.4), [rings, y0, y1])
  return <group position={[at[0], 0, at[2]]}>
    <Skirt r={r} y0={y0 + 0.1} />
    <Vessel outer={outer} t={t} cut={cut} skin={skin} section={hatch} />
    <Rings ys={ys} r={r} cut={cut} h={0.06} out={0.025} color="#a4a9ac" />
    <Plats levels={levels} ladder={ladder} />
    {extra}
    {cut && children}
  </group>
}
/** 塔脚的循环槽和泵：一只卧式的小槽、一台离心泵和电机，一根细管沿塔往上 */
export function PumpTank({ at, color }: { at: V3; color: string }) {
  const g = useMemo(() => ({ tank: lathe([[0, -1.3], ...headPts(0.7, -1.0, 0.3, -1).reverse().slice(1), ...headPts(0.7, 1.0, 0.3, 1)]), pump: lathe([[0, -0.16], [0.34, -0.16], [0.38, -0.1], [0.38, 0.1], [0.34, 0.16], [0, 0.16]]), motor: lathe([[0, 0], [0.24, 0], [0.26, 0.03], [0.26, 0.62], [0.2, 0.7], [0, 0.7]]) }), [])
  return <group position={at}>
    <mesh position={[0, 0.2, 0]} receiveShadow castShadow><boxGeometry args={[4.2, 0.4, 1.9]} /><meshStandardMaterial color="#aaa69d" roughness={0.9} /></mesh>
    {[-0.6, 0.6].map(x => <mesh key={x} position={[-0.9 + x, 0.65, 0]} castShadow><boxGeometry args={[0.2, 0.5, 1.3]} /><Paint color="#7c8388" /></mesh>)}
    <mesh geometry={g.tank} position={[-0.9, 1.45, 0]} rotation-z={Math.PI / 2} castShadow receiveShadow><Paint color="#d6d3c6" rough={0.45} /></mesh>
    <mesh position={[-0.9, 2.25, 0]} castShadow><cylinderGeometry args={[0.16, 0.16, 0.4, 16]} /><Paint color={color} /></mesh>
    <mesh geometry={g.pump} position={[1.0, 0.78, 0]} rotation-x={Math.PI / 2} castShadow><Paint color={color} rough={0.4} /></mesh>
    <mesh geometry={g.motor} position={[1.0, 0.78, -0.2]} rotation-x={-Math.PI / 2} castShadow><Paint color="#3e5f7c" rough={0.45} /></mesh>
    <mesh position={[1.0, 1.3, 0]} castShadow><cylinderGeometry args={[0.09, 0.09, 0.7, 14]} /><Paint color={color} /></mesh>
    <mesh position={[0.2, 0.78, 0.0]} rotation-z={Math.PI / 2} castShadow><cylinderGeometry args={[0.1, 0.1, 1.1, 14]} /><Paint color={color} /></mesh>
  </group>
}

/** 烟囱：一根收分的混凝土筒，顶上三道红白相间的航标色，一圈平台 */
export function Stack({ at, H = 46 }: { at: V3; H?: number }) {
  const g = useMemo(() => {
    const h = H, r0 = 2.0, r1 = 1.15, rr = (y: number) => r0 + (r1 - r0) * y / h
    const band = (ya: number, yb: number) => lathe([[rr(ya) + 0.01, ya], [rr(yb) + 0.01, yb]], { segs: 40 })
    return {
      body: lathe([[0, 0], [r0 + 0.5, 0], [r0 + 0.5, 0.8], [r0, 1.0], [r1, h], [r1 - 0.25, h], [r1 - 0.25, h - 0.6], [0, h - 0.6]], { segs: 40 }),
      red: [band(h - 3, h), band(h - 9, h - 6), band(h - 15, h - 12)], white: [band(h - 6, h - 3), band(h - 12, h - 9)],
      plat: mergeParts([...platformParts(rr(h - 15.2), h - 15.2, 0, Math.PI * 2, 0.9), ...ladderParts(rr(h / 2) + 0.1, Math.PI * 1.25, 0.6, h - 15.2)]),
    }
  }, [H])
  return <group position={at}>
    <mesh geometry={g.body} castShadow receiveShadow><meshStandardMaterial color="#8f8a80" roughness={0.95} /></mesh>
    {g.red.map((b, i) => <mesh key={i} geometry={b}><meshStandardMaterial color="#b5372b" roughness={0.8} /></mesh>)}
    {g.white.map((b, i) => <mesh key={i} geometry={b}><meshStandardMaterial color="#e6e3da" roughness={0.8} /></mesh>)}
    <mesh geometry={g.plat} castShadow><Painted rough={0.55} metal={0.2} /></mesh>
  </group>
}

/** 平头卡车的驾驶室：侧面轮廓拉伸出来，四边倒圆；挡风玻璃往后倾，有侧窗、门缝、进气格栅、踏步、后视镜和轮拱 */
const cabGeo = once(() => {
  const out = (pts: [number, number][], w: number, bev: number, holes?: THREE.Path[]) => { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(...p))); if (holes) s.holes = holes; const g = new THREE.ExtrudeGeometry(s, { depth: w - bev * 2, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: 5, curveSegments: 20 }); g.translate(0, 0, -(w / 2 - bev)); return g }
  const arch: [number, number][] = Array.from({ length: 15 }, (_, i) => { const a = Math.PI * i / 14; return [0.2 - 0.68 * Math.cos(a), 0.78 + 0.6 * Math.sin(a)] })
  const body = out([[-1.1, 0.78], ...arch, [1.16, 0.78], [1.24, 1.0], [1.24, 1.9], [1.16, 2.12], [0.9, 3.2], [0.7, 3.42], [-0.9, 3.5], [-1.1, 3.34]], 2.4, 0.11)
  const side = new THREE.ShapeGeometry(new THREE.Shape([[-0.52, 2.06], [0.98, 2.06], [0.76, 3.06], [-0.52, 3.12]].map(p => new THREE.Vector2(...(p as [number, number])))))
  const P: Part[] = [box(1.26, 1.06, 0, 0.04, 0.72, 1.7, '#1b1e21'), ...[0, 1, 2, 3].map(i => box(1.285, 1.14 + i * 0.16, 0, 0.02, 0.05, 1.6, '#8f979b')), box(1.18, 0.42, 0, 0.3, 0.42, 2.42, '#2a2d30'), box(0.96, 3.3, 0, 0.5, 0.05, 2.0, '#20262a')]
  for (const s of [-1, 1]) { P.push(box(0.98, 0.4, s * 1.1, 0.5, 0.08, 0.3, '#5c6468'), box(-0.62, 0.92, s * 1.203, 0.02, 2.3, 0.01, '#1a2d3b'), box(1.0, 1.4, s * 1.203, 0.02, 0.66, 0.01, '#1a2d3b'), box(-0.34, 1.78, s * 1.215, 0.24, 0.05, 0.03, '#22282b'), box(1.18, 2.2, s * 1.42, 0.12, 0.66, 0.22, '#1b1e21'), box(1.14, 2.86, s * 1.3, 0.05, 0.05, 0.3, '#1b1e21')) }
  return { body, side, trim: mergeParts(P) }
})
function Cab() {
  const g = cabGeo(), glass = <meshPhysicalMaterial color="#1b2a35" roughness={0.08} metalness={0.5} clearcoat={1} side={THREE.DoubleSide} />
  return <group position={[6.7, 0, 0]}>
    <mesh geometry={g.body} castShadow receiveShadow><meshPhysicalMaterial color="#d9dcd8" roughness={0.35} clearcoat={0.7} metalness={0.1} /></mesh><mesh geometry={g.trim} castShadow><Painted rough={0.5} metal={0.3} /></mesh>
    <mesh position={[0, 1.62, 0]}><boxGeometry args={[2.0, 0.16, 2.405]} /><meshStandardMaterial color="#1f6f66" roughness={0.5} /></mesh>
    {[-1, 1].map(s => <mesh key={s} geometry={g.side} position-z={s * 1.206}>{glass}</mesh>)}
    <mesh position={[1.045, 2.66, 0]} rotation-z={0.236}><boxGeometry args={[0.02, 0.98, 2.04]} />{glass}</mesh>
    {[-1, 1].map(s => <mesh key={s} position={[1.34, 0.68, s * 0.88]}><boxGeometry args={[0.03, 0.17, 0.4]} /><meshBasicMaterial color="#e9dfc2" toneMapped={false} /></mesh>)}
  </group>
}

/** 一辆运液氨的槽车：驾驶室、车架、不锈钢罐体（椭圆封头、加强圈、顶上人孔和走道）、三根轴。车头朝 +x，原点在后轴下面的地面 */
export function Tanker({ at, yaw = 0 }: { at: V3; yaw?: number }) {
  const g = useMemo(() => {
    const tank = lathe([[0, -4.1], ...headPts(1.05, -3.7, 0.4, -1).reverse().slice(1), ...headPts(1.05, 3.7, 0.4, 1)], { segs: 44 })
    const ring = disc(1.09, 0.08, { hole: 1.0 })
    const tire = lathe([[0.26, -0.15], [0.46, -0.15], [0.52, -0.09], [0.52, 0.09], [0.46, 0.15], [0.26, 0.15]], { segs: 28, closed: true })
    const hub = lathe([[0, -0.1], [0.26, -0.1], [0.26, 0.1], [0.12, 0.14], [0, 0.14]], { segs: 20 })
    const P: Part[] = []
    P.push(box(1.6, 0.72, 0, 11.4, 0.22, 0.9, '#2a2c2f'))                                    // 大梁
    for (const x of [-1.6, 0.6, 3.2]) P.push(box(x, 0.94, 0, 0.3, 0.35, 1.9, '#3a3d41'))    // 罐的鞍座
    P.push(box(-3.4, 0.5, 0, 0.14, 0.5, 2.3, '#c2c5c8'), ...[-1.2, 1.2].flatMap(z => [0.5, 0.78].map(y => box(1.1, y, z, 3.6, 0.12, 0.05, '#8d9498'))))   // 后防护、侧防护
    P.push(box(0.8, 3.36, 0, 5.6, 0.05, 0.5, '#8d9296'))                                     // 罐顶走道
    for (const s of [-1, 1]) P.push(box(0.8, 3.4, s * 0.27, 5.6, 0.34, 0.03, '#d9a51c'))
    P.push(box(-3.25, 1.3, 0.5, 0.05, 2.0, 0.05, '#c2c5c8'), box(-3.25, 1.3, 0.9, 0.05, 2.0, 0.05, '#c2c5c8'))   // 后爬梯
    for (let y = 1.5; y < 3.3; y += 0.3) P.push(box(-3.25, y, 0.7, 0.04, 0.04, 0.4, '#c2c5c8'))
    P.push(box(5.1, 0.95, 0, 0.5, 1.3, 2.2, '#2a2c2f'))                                      // 驾驶室后的备胎架和油箱
    return { tank, ring, tire, hub, frame: mergeParts(P), nb: bolts(12, 0.3, 0.05, 0.04) }
  }, [])
  const tex = useMemo(() => ({ plate: warnSign('液氨') }), [])
  const wheel = (x: number, z: number, k: number) => <group key={`${x}${z}`} position={[x, 0.52, z]} rotation-x={k * Math.PI / 2}>
    <mesh geometry={g.tire} castShadow><meshStandardMaterial color="#17181a" roughness={0.9} /></mesh>
    <mesh geometry={g.hub}><Metal kind="aluminum" grain="turned" /></mesh>
  </group>
  return <group position={at} rotation-y={yaw}>
    <mesh geometry={g.frame} castShadow receiveShadow><Painted rough={0.5} metal={0.4} /></mesh>
    {/* 罐体 */}
    <group position={[0.8, 2.3, 0]} rotation-z={Math.PI / 2}>
      <mesh geometry={g.tank} castShadow receiveShadow><Metal kind="stainless" grain="brushed" rough={0.3} /></mesh>
      {[-2.6, -0.9, 0.9, 2.6].map(y => <mesh key={y} geometry={g.ring} position-y={y} castShadow><Metal kind="stainless" grain="brushed" rough={0.35} /></mesh>)}
    </group>
    <mesh position={[0.2, 3.45, 0]} castShadow><cylinderGeometry args={[0.34, 0.34, 0.22, 24]} /><Metal kind="stainless" grain="turned" /></mesh>
    <mesh geometry={g.nb} position={[0.2, 3.56, 0]}><Metal kind="steel" grain="cast" /></mesh>
    <mesh position={[0.8, 2.3, 1.06]}><planeGeometry args={[1.5, 0.6]} /><meshStandardMaterial map={tex.plate} roughness={0.6} /></mesh>
    {/* 驾驶室：圆角的车头、前挡风、保险杠 */}
    <Cab />
    {[-2.4, -1.2].flatMap(x => [wheel(x, 1.0, 1), wheel(x, -1.0, -1)])}
    {[3.6, 6.9].flatMap(x => [wheel(x, 1.0, 1), wheel(x, -1.0, -1)])}
  </group>
}
