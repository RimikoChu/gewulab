// 立式设备的通用部件：有壁厚、能朝镜头剖开的壳，接管、人孔、环形平台和直梯、焊缝圈、裙座，以及把它们装在一起的塔。
// 写法参照接触法制硫酸实验室的设备，复制到这里改用（不跨目录引用）。
import { useMemo, type ReactNode } from 'react'
import * as THREE from 'three'
import { Metal, Painted, bolts, disc, mergeParts, shell, type Part } from '@/lab-kit'
import { gratingTex, hatchTex, jacketTex, paintTex, rep } from './mats'
import { backHalf, deckGeo, frontHalf, headPts, ladderParts, pipeGeo, platformParts, type RY, type V3 } from './kit'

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
export function Plats({ levels, ladder = 0.62, w = 1.0, a0 = -0.3, a1 = Math.PI + 0.3 }: { levels: { y: number; r: number }[]; ladder?: number; w?: number; a0?: number; a1?: number }) {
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
export function Rings({ ys, r, cut, h = 0.1, out = 0.07, color = '#9aa0a4' }: { ys: number[]; r: number; cut: boolean; h?: number; out?: number; color?: string }) {
  const g = useMemo(() => ys.map(y => { const p: RY[] = [[r, y], [r + out, y], [r + out, y + h], [r, y + h]]; return [backHalf(p), frontHalf(p)] }), [ys, r, h, out])
  const m = <><meshStandardMaterial attach="material-0" color={color} metalness={0.5} roughness={0.5} /><meshStandardMaterial attach="material-1" color={color} /></>
  return <>{g.map((p, i) => <group key={i}><mesh geometry={p[0]} castShadow>{m}</mesh>{!cut && <mesh geometry={p[1]} castShadow>{m}</mesh>}</group>)}</>
}
/** 裙座：一圈薄钢板，下面一道基础环，开一个检修孔 */
export function Skirt({ r, y0, color = '#6e7478' }: { r: number; y0: number; color?: string }) {
  const g = useMemo(() => ({ sk: shell([[r * 0.97, 0.3], [r * 0.97, y0]], 0.04), base: disc(r + 0.5, 0.32, { chamfer: 0.05 }), ring: disc(r + 0.16, 0.08, { hole: r * 0.9 }), nb: bolts(Math.round(r * 10), r + 0.08, 0.09, 0.07) }), [r, y0])
  return <>
    <mesh geometry={g.base} receiveShadow castShadow><meshStandardMaterial color="#a8a59d" roughness={0.92} /></mesh>
    <mesh geometry={g.sk} castShadow receiveShadow><Paint color={color} /></mesh>
    <mesh geometry={g.ring} position-y={0.32} castShadow><Paint color={color} /></mesh>
    <mesh geometry={g.nb} position-y={0.4} castShadow><Metal kind="steel" grain="cast" /></mesh>
  </>
}
/** 塔的外形：下封头、筒体、上封头（椭圆封头）的截面线，从底部轴线走到顶部轴线 */
export const towerOuter = (r: number, y0: number, y1: number, k = 0.3): RY[] => [...headPts(r, y0, r * k, -1).reverse(), ...headPts(r, y1, r * k, 1)]

// ---------- 塔 ----------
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

/** 一根沿折线走的管子，拐角按弯头圆过去 */
export function Pipe({ pts, r, color = '#9aa0a4', jacket = false }: { pts: V3[]; r: number; color?: string; jacket?: boolean }) {
  const g = useMemo(() => pipeGeo(pts, r), [pts, r])
  const j = useJacket()
  return <mesh geometry={g} castShadow receiveShadow>{jacket ? <meshStandardMaterial {...j} /> : <Paint color={color} />}</mesh>
}
