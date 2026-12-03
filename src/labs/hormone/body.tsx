// 受检者：一个半透明的人，站着一个、坐着一个。看得见身体里的脑、甲状腺、心、肝、胃、胰腺、肾上腺、肾、性腺。
// 坐标：原点在髋部中间，1 个单位 = 10 cm，人面朝 +z，x 正方向是他的左手边（画面右边）。站着时脚底在 y = −9，坐着时脚底在 y = −4.75。
import { useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useJob } from './job'
import type { V3 } from './kit'
import { ghostMat, wet } from './mats'
import type { GlandId } from './physics'
import { curveOf, ellipsoid, fbm, lin, mix3, roundCone, segDist, smin, sminAll, sstep, surfaceNetsGen } from './sdf'

export const STAND_Y = 9, SIT_Y = 4.75
type P = (x: number, y: number, z: number) => number

// ---------- 身体 ----------
export const headParts = (x: number, y: number, z: number): [number, number][] => {
  const ax = Math.abs(x)
  return [
    [ellipsoid(x, y, z, [0, 7.16, -0.08], [0.79, 0.95, 0.98]), 0.2],
    [ellipsoid(x, y, z, [0, 6.6, 0.22], [0.6, 0.74, 0.66]), 0.35],
    [ellipsoid(x, y, z, [0, 6.06, 0.44], [0.36, 0.24, 0.34]), 0.35],
    [roundCone(ax, y, z, [0.56, 6.5, -0.02], [0.2, 6.02, 0.5], 0.13, 0.16), 0.3],      // 下颌骨
    [roundCone(ax, y, z, [0.1, 7.05, 0.8], [0.45, 7.02, 0.66], 0.1, 0.08), 0.16],       // 眉弓
    [roundCone(x, y, z, [0, 6.98, 0.85], [0, 6.66, 1.04], 0.075, 0.115), 0.12],          // 鼻子
    [ellipsoid(ax, y, z, [0.1, 6.62, 0.93], [0.09, 0.07, 0.09]), 0.08],
    [ellipsoid(ax, y, z, [0.1, 6.38, 0.83], [0.17, 0.055, 0.08]), 0.06],                 // 嘴唇
    [ellipsoid(ax, y, z, [0.1, 6.28, 0.81], [0.15, 0.06, 0.08]), 0.06],
    [ellipsoid(ax, y, z, [0.8, 6.78, -0.08], [0.07, 0.25, 0.16]), 0.08],                 // 耳朵
  ]
}
const eyeHole = (x: number, y: number, z: number) => ellipsoid(Math.abs(x), y, z, [0.31, 6.86, 0.9], [0.19, 0.1, 0.16])
export const neck: P = (x, y, z) => roundCone(x, y, z, [0, 4.75, -0.1], [0, 6.2, 0.02], 0.52, 0.45)
export const headSdf: P = (x, y, z) => { let d = 9; for (const [v, k] of headParts(x, y, z)) d = smin(d, v, k); const h = -eyeHole(x, y, z); const k = 0.14, q = Math.max(k - Math.abs(d - h), 0) / k; return Math.max(d, h) + q * q * k * 0.25 }
export const chest: P = (x, y, z) => {
  const ax = Math.abs(x)
  let d = roundCone(x, y, z * 1.42, [0, 0.9, 0], [0, 3.3, 0.06], 1.32, 1.72) / 1.1
  d = smin(d, roundCone(x, y, z * 1.12, [-1.35, 4.32, -0.08], [1.35, 4.32, -0.08], 0.68, 0.68), 0.9)
  d = smin(d, ellipsoid(ax, y, z, [0.75, 3.75, 0.72], [0.75, 0.52, 0.42]), 0.45)          // 胸大肌
  d = smin(d, roundCone(ax, y, z, [0.3, 5.0, -0.2], [1.6, 4.62, -0.15], 0.3, 0.42), 0.5)   // 斜方肌
  d = smin(d, ellipsoid(ax, y, z, [2.0, 4.3, -0.05], [0.56, 0.68, 0.6]), 0.4)              // 三角肌
  return d
}
const pelvis: P = (x, y, z) => sminAll([ellipsoid(x, y, z, [0, 0.1, -0.02], [1.62, 1.1, 1.06]), ellipsoid(Math.abs(x), y, z, [0.72, -0.25, -0.5], [0.8, 0.85, 0.75])], 0.5)
/** 手：s = 1 左手。o 腕，dir 手指朝向（归一化），up 手背朝向 */
function hand(x: number, y: number, z: number, o: V3, dir: V3, side: V3, curl = 0.25): number {
  const up: V3 = [dir[1] * side[2] - dir[2] * side[1], dir[2] * side[0] - dir[0] * side[2], dir[0] * side[1] - dir[1] * side[0]]
  const at = (a: number, b: number, c: number): V3 => [o[0] + dir[0] * a + side[0] * b + up[0] * c, o[1] + dir[1] * a + side[1] * b + up[1] * c, o[2] + dir[2] * a + side[2] * b + up[2] * c]
  let d = roundCone(x, y, z, at(0.05, 0, 0), at(0.42, 0.02, 0), 0.22, 0.26)
  d = smin(d, sminAll([-0.2, -0.07, 0.07, 0.2].map(b => segDist(x, y, z, at(0.3, b * 0.8, 0), at(0.72, b * 1.1, 0)) - 0.125), 0.08), 0.15)
  ;[[-0.26, 0.5], [-0.09, 0.62], [0.09, 0.6], [0.25, 0.46]].forEach(([b, l]) => { d = smin(d, segDist(x, y, z, at(0.74, b, 0), at(0.74 + l * 0.55, b * 1.08, -curl * 0.22)) - 0.092, 0.05); d = smin(d, segDist(x, y, z, at(0.74 + l * 0.55, b * 1.08, -curl * 0.22), at(0.74 + l, b * 1.05, -curl * 0.75)) - 0.08, 0.04) })
  d = smin(d, roundCone(x, y, z, at(0.16, 0.2, 0), at(0.62, 0.46, -0.16), 0.13, 0.09), 0.12)
  return d
}
const armHang = (x: number, y: number, z: number) => {
  let d = sminAll([roundCone(x, y, z, [2.1, 4.15, -0.05], [2.5, 1.6, -0.12], 0.48, 0.35), ellipsoid(x, y, z, [2.3, 2.95, 0.12], [0.42, 0.75, 0.42]), roundCone(x, y, z, [2.5, 1.6, -0.12], [2.72, -0.75, 0.3], 0.35, 0.2), ellipsoid(x, y, z, [2.56, 0.95, 0], [0.37, 0.75, 0.34])], 0.3)
  d = smin(d, hand(x, y, z, [2.73, -0.85, 0.32], [0.06, -0.98, 0.16], [0, 0.16, 0.98]), 0.2)
  return d
}
const standLeg = (ax: number, y: number, z: number) => sminAll([
  roundCone(ax, y, z, [0.86, -0.35, -0.02], [0.92, -4.2, 0.05], 0.86, 0.52), ellipsoid(ax, y, z, [0.92, -4.25, 0.14], [0.5, 0.55, 0.5]),
  roundCone(ax, y, z, [0.93, -4.4, 0.02], [0.97, -8.1, -0.12], 0.46, 0.27), ellipsoid(ax, y, z, [0.95, -5.6, -0.2], [0.5, 1.15, 0.5]),
  ellipsoid(ax, y, z, [0.97, -8.45, -0.28], [0.3, 0.42, 0.34]), roundCone(ax, y, z, [0.98, -8.62, 0.0], [1.06, -8.78, 0.95], 0.32, 0.2),
], 0.34)
const sitLeg = (ax: number, y: number, z: number) => sminAll([
  roundCone(ax, y, z, [0.86, 0.0, 0.1], [0.96, 0.05, 4.1], 0.84, 0.52), ellipsoid(ax, y, z, [0.97, 0.1, 4.25], [0.5, 0.5, 0.52]),
  roundCone(ax, y, z, [0.97, -0.1, 4.25], [1.0, -3.85, 4.15], 0.46, 0.27), ellipsoid(ax, y, z, [0.99, -1.35, 4.02], [0.49, 1.1, 0.5]),
  ellipsoid(ax, y, z, [1.0, -4.2, 4.0], [0.3, 0.42, 0.34]), roundCone(ax, y, z, [1.0, -4.38, 4.25], [1.08, -4.53, 5.2], 0.32, 0.2),
], 0.32)
/** 坐着时前臂搭在扶手上。右臂（x < 0）的前臂单独做，能抬起来喝水 */
export const ELBOW: V3 = [-2.42, 1.75, -0.1], SHOULDER: V3 = [-2.05, 4.2, -0.05]
const upperSit = (ax: number, y: number, z: number) => sminAll([roundCone(ax, y, z, [2.1, 4.15, -0.05], [2.42, 1.75, -0.1], 0.48, 0.35), ellipsoid(ax, y, z, [2.28, 3.0, 0.1], [0.42, 0.72, 0.42])], 0.3)
const foreSit = (x: number, y: number, z: number, s: number) => {
  const X = x * s
  const d = sminAll([roundCone(X, y, z, [2.42, 1.75, -0.1], [2.35, 1.6, 2.3], 0.34, 0.2), ellipsoid(X, y, z, [2.42, 1.72, 0.6], [0.34, 0.34, 0.75])], 0.25)
  return smin(d, hand(X, y, z, [2.35, 1.6, 2.4], [-0.1, -0.05, 0.99], s > 0 ? [-0.99, 0, -0.1] : [0, 1, 0.05], s > 0 ? 0.3 : 1.0), 0.2)
}
const bump: P = (x, y, z) => 0.008 * fbm(x * 2.2, y * 2.2, z * 2.2, 2)
const torso: P = (x, y, z) => smin(smin(chest(x, y, z), pelvis(x, y, z), 0.75), smin(neck(x, y, z), headSdf(x, y, z), 0.28), 0.4)
const standSdf: P = (x, y, z) => { const ax = Math.abs(x); return smin(smin(torso(x, y, z), standLeg(ax, y, z), 0.4), armHang(ax, y, z), 0.32) + bump(x, y, z) }
const sitSdf: P = (x, y, z) => { const ax = Math.abs(x); let d = smin(torso(x, y, z), sitLeg(ax, y, z), 0.4); if (x > 0) d = smin(smin(d, upperSit(ax, y, z), 0.32), foreSit(x, y, z, 1), 0.2); return d + bump(x, y, z) }
export function* standGen() { return yield* surfaceNetsGen(standSdf, [[-3.4, -9.2, -1.5], [3.4, 8.4, 1.8]], 0.085) }
export function* sitGen() {
  const main = yield* surfaceNetsGen(sitSdf, [[-3.1, -4.95, -1.5], [3.1, 8.4, 5.6]], 0.085)
  const fore = yield* surfaceNetsGen((x, y, z) => foreSit(x, y, z, -1), [[-3.0, 0.9, -0.6], [-1.6, 2.4, 3.9]], 0.06)
  const upper = yield* surfaceNetsGen((x, y, z) => upperSit(-x, y, z), [[-3.1, 1.2, -0.9], [-1.4, 4.9, 0.8]], 0.06)
  return { main, fore, upper }
}
/** 第 5 课的大头像：头、颈、肩的上半截。朝镜头的一侧（x > 0）留着透明的壳 */
export function* bustGen() { const f: P = (x, y, z) => Math.max(smin(smin(chest(x, y, z), neck(x, y, z), 0.4), headSdf(x, y, z), 0.28), 4.0 - y - 0.14 * Math.cos(x * 1.1)) ; return yield* surfaceNetsGen(f, [[-2.8, 3.7, -1.4], [2.8, 8.4, 1.5]], 0.05) }

// ---------- 身体里的器官 ----------
export type Organ = 'brain' | 'hypo' | 'pit' | 'thy' | 'heart' | 'liver' | 'stomach' | 'pan' | 'kidney' | 'adr' | 'gut' | 'bladder' | 'gon'
const GUT = curveOf([[-0.75, -0.1, 0.35], [-0.8, 0.75, 0.4], [-0.6, 1.05, 0.45], [0.1, 0.92, 0.55], [0.75, 1.1, 0.45], [0.85, 0.4, 0.4], [0.7, -0.35, 0.4], [0.25, -0.55, 0.45], [-0.3, -0.35, 0.5], [0.35, -0.1, 0.55], [-0.35, 0.15, 0.58], [0.35, 0.38, 0.58], [-0.25, 0.58, 0.55]] as V3[])
const tubeSdf = (c: THREE.CatmullRomCurve3, r: number, n = 90): P => { const p = c.getPoints(n).map(v => [v.x, v.y, v.z] as V3); return (x, y, z) => { let d = 99; for (const q of p) { const e = (x - q[0]) ** 2 + (y - q[1]) ** 2 + (z - q[2]) ** 2; if (e < d) d = e } return Math.sqrt(d) - r } }
const ORG: Record<Organ, { f: P; b: [V3, V3]; cell: number; color: string; dark?: string }> = {
  brain: { f: (x, y, z) => { const ax = Math.abs(x); const d = sminAll([ellipsoid(ax, y, z, [0.3, 7.3, -0.06], [0.36, 0.56, 0.78]), ellipsoid(ax, y, z, [0.28, 6.86, -0.52], [0.28, 0.2, 0.28])], 0.06); return d + 0.035 * Math.abs(fbm(x * 5, y * 5, z * 5, 2)) * 2 - 0.02 }, b: [[-0.75, 6.5, -1], [0.75, 8, 0.85]], cell: 0.042, color: '#e7a9a4', dark: '#b06a70' },
  hypo: { f: (x, y, z) => ellipsoid(x, y, z, [0, 6.86, 0.1], [0.15, 0.13, 0.17]), b: [[-0.3, 6.6, -0.2], [0.3, 7.1, 0.4]], cell: 0.025, color: '#c58bff' },
  pit: { f: (x, y, z) => sminAll([ellipsoid(x, y, z, [0, 6.58, 0.18], [0.11, 0.09, 0.1]), segDist(x, y, z, [0, 6.8, 0.12], [0, 6.6, 0.18]) - 0.03], 0.05), b: [[-0.25, 6.4, -0.05], [0.25, 6.9, 0.4]], cell: 0.02, color: '#5cc8ff' },
  thy: { f: (x, y, z) => sminAll([ellipsoid(Math.abs(x), y, z, [0.25, 5.42, 0.28], [0.13, 0.3, 0.14], -0.2), segDist(x, y, z, [-0.2, 5.28, 0.38], [0.2, 5.28, 0.38]) - 0.065], 0.08), b: [[-0.5, 5, 0], [0.5, 5.85, 0.6]], cell: 0.026, color: '#ffb04a' },
  heart: { f: (x, y, z) => sminAll([ellipsoid(x, y, z, [0.28, 3.2, 0.42], [0.5, 0.62, 0.42], 0.5), ellipsoid(x, y, z, [-0.12, 3.55, 0.35], [0.36, 0.36, 0.33]), roundCone(x, y, z, [0.02, 3.7, 0.3], [0.1, 4.15, 0.15], 0.16, 0.14)], 0.16), b: [[-0.7, 2.4, -0.2], [1, 4.4, 1]], cell: 0.05, color: '#b8323a' },
  liver: { f: (x, y, z) => Math.max(sminAll([ellipsoid(x, y, z, [-0.48, 2.05, 0.28], [0.76, 0.6, 0.56]), ellipsoid(x, y, z, [0.3, 2.22, 0.42], [0.62, 0.32, 0.38])], 0.3), 1.72 - y + 0.35 * x + 0.1 * z), b: [[-1.8, 1.1, -0.5], [1.3, 2.9, 1.1]], cell: 0.05, color: '#8c3a2c' },
  stomach: { f: (x, y, z) => sminAll([ellipsoid(x, y, z, [0.72, 2.1, 0.12], [0.42, 0.55, 0.4], 0.25), roundCone(x, y, z, [0.68, 1.7, 0.2], [0.02, 1.32, 0.42], 0.32, 0.16)], 0.25), b: [[-0.4, 1.0, -0.5], [1.4, 2.9, 0.8]], cell: 0.045, color: '#dd8f86' },
  pan: { f: (x, y, z) => sminAll([ellipsoid(x, y, z, [-0.34, 1.18, 0.1], [0.24, 0.26, 0.16]), roundCone(x, y, z, [-0.25, 1.26, 0.1], [0.85, 1.56, -0.1], 0.17, 0.1)], 0.12) + 0.02 * fbm(x * 9, y * 9, z * 9, 2), b: [[-0.8, 0.8, -0.4], [1.2, 1.9, 0.5]], cell: 0.032, color: '#f2cf7a' },
  kidney: { f: (x, y, z) => { const ax = Math.abs(x); return Math.max(ellipsoid(ax, y, z, [0.8, 1.15, -0.5], [0.28, 0.52, 0.24], -0.12), -(ellipsoid(ax, y, z, [0.5, 1.15, -0.5], [0.13, 0.17, 0.3]))) }, b: [[-1.3, 0.5, -0.95], [1.3, 1.85, -0.1]], cell: 0.045, color: '#a5483c' },
  adr: { f: (x, y, z) => ellipsoid(Math.abs(x), y, z, [0.7, 1.74, -0.48], [0.2, 0.12, 0.11], -0.4), b: [[-1.05, 1.5, -0.7], [1.05, 2.0, -0.25]], cell: 0.026, color: '#ffd24a' },
  gut: { f: tubeSdf(GUT, 0.16), b: [[-1.1, -0.85, 0.1], [1.15, 1.35, 0.85]], cell: 0.048, color: '#d99a88' },
  bladder: { f: (x, y, z) => ellipsoid(x, y, z, [0, -0.72, 0.42], [0.32, 0.26, 0.28]), b: [[-0.5, -1.1, 0], [0.5, -0.3, 0.85]], cell: 0.045, color: '#e8c08a' },
  gon: { f: (x, y, z) => ellipsoid(Math.abs(x), y, z, [0.62, -0.62, 0.18], [0.17, 0.12, 0.12], 0.3), b: [[-0.95, -0.9, -0.05], [0.95, -0.35, 0.45]], cell: 0.024, color: '#ff8ac0' },
}
export const ORGAN_AT: Record<GlandId, V3> = { hypo: [0.15, 6.9, 0.2], pit: [0.12, 6.56, 0.25], thy: [0.38, 5.45, 0.4], adr: [0.9, 1.78, -0.3], pan: [0.85, 1.5, 0.1], gon: [0.8, -0.6, 0.3] }
export function* organsGen() {
  const out = {} as Record<Organ, THREE.BufferGeometry>
  for (const k of Object.keys(ORG) as Organ[]) { const o = ORG[k], a = lin(o.color), b = lin(o.dark ?? o.color); out[k] = yield* surfaceNetsGen(o.f, o.b, o.cell, p => { const n = 0.5 + 0.5 * fbm(p[0] * 4, p[1] * 4, p[2] * 4, 2), q = mix3(mix3(a, b, o.dark ? sstep(0.35, 0.7, n) : 0), [0.05, 0.03, 0.03], 0.1 * n); return q }) }
  return out
}

/** look：哪些器官亮（0–1）、哪些不画；其余压暗 */
export interface BodyLook { show?: Organ[]; hi?: Partial<Record<Organ, number>>; dim?: number; tint?: string; tintK?: number; beat?: number; shiver?: boolean; raise?: number }
export function Organs({ show, hi = {}, dim = 0, beat = 1.1 }: { show?: Organ[]; hi?: Partial<Record<Organ, number>>; dim?: number; beat?: number }) {
  const g = useJob('organs', organsGen)
  const mats = useMemo(() => Object.fromEntries((Object.keys(ORG) as Organ[]).map(k => [k, wet(null, { emissive: new THREE.Color(ORG[k].color), emissiveIntensity: 0.06 })])) as Record<Organ, THREE.MeshPhysicalMaterial>, [])
  const heart = useRef<THREE.Mesh>(null), ph = useRef(0)
  useFrame((_, dt) => {
    const k = 1 - Math.exp(-Math.min(dt, 1 / 30) / 0.2)
    for (const o of Object.keys(ORG) as Organ[]) { const h = hi[o] ?? 0, m = mats[o]; m.emissiveIntensity += (0.05 + 0.95 * h - m.emissiveIntensity) * k; const c = h > 0 ? 1 : 1 - 0.62 * dim; m.color.r += (c - m.color.r) * k; m.color.g = m.color.b = m.color.r }
    ph.current += Math.min(dt, 0.05) * beat
    if (heart.current) { const q = ph.current % 1, s = 1 + 0.07 * Math.exp(-((q - 0.12) ** 2) / 0.004) + 0.04 * Math.exp(-((q - 0.34) ** 2) / 0.005); heart.current.scale.setScalar(s); heart.current.position.set(0.15 * (1 - s), 3.3 * (1 - s), 0.4 * (1 - s)) }
  })
  if (!g) return null
  return <>{(Object.keys(ORG) as Organ[]).filter(k => !show || show.includes(k)).map(k => <mesh key={k} ref={k === 'heart' ? heart : undefined} geometry={g[k]} material={mats[k]} />)}</>
}
function useGhost(look: BodyLook) {
  const m = useMemo(() => ghostMat(), [])
  const tint = useMemo(() => new THREE.Color(look.tint ?? '#ffffff'), [look.tint])
  useFrame((_, dt) => { const k = 1 - Math.exp(-Math.min(dt, 1 / 30) / 0.5); (m.uniforms.uTint.value as THREE.Color).lerp(tint, k); m.uniforms.uTintK.value += ((look.tintK ?? 0) - m.uniforms.uTintK.value) * k })
  return m
}
/** 站着的人 */
export function Standing({ position, rotation, look = {}, children }: { position: V3; rotation?: number; look?: BodyLook; children?: ReactNode }) {
  const geo = useJob('stand', standGen), m = useGhost(look), g = useRef<THREE.Group>(null)
  useFrame(({ clock }) => { if (g.current) { const t = clock.elapsedTime; g.current.position.x = look.shiver ? 0.035 * Math.sin(t * 46) : 0; g.current.position.z = look.shiver ? 0.02 * Math.sin(t * 39 + 1) : 0 } })
  return <group position={position} rotation-y={rotation ?? 0}><group ref={g}>
    <Organs show={look.show} hi={look.hi} dim={look.dim} beat={look.beat} />
    {children}
    {geo && <mesh geometry={geo} material={m} renderOrder={8} />}
  </group></group>
}
/** 坐着的人。look.raise：右前臂抬起多少（0 搭在扶手上，1 手到嘴边）；inHand 是手里拿的东西（原点在手心） */
export const HAND_AT: V3 = [-2.4, 1.62, 3.1]
export function Seated({ position, rotation, look = {}, inHand, children }: { position: V3; rotation?: number; look?: BodyLook; inHand?: ReactNode; children?: ReactNode }) {
  const geo = useJob('sit', sitGen), m = useGhost(look), f = useRef<THREE.Group>(null), sh = useRef<THREE.Group>(null), cup = useRef<THREE.Group>(null), cur = useRef(0)
  // 抬手喝水：肩往前抬、肘弯起来，手正好到嘴边
  const q = useMemo(() => { const u = (a: V3, b: V3) => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(...a).normalize(), new THREE.Vector3(...b).normalize()); return { s: u([-0.37, -2.45, -0.05], [0.3, -0.35, 2.4]), f: u([0.02, -0.04, 1], [1.45, 2.5, -1.35]), id: new THREE.Quaternion(), a: new THREE.Quaternion(), b: new THREE.Quaternion() } }, [])
  useFrame((_, dt) => {
    cur.current += ((look.raise ?? 0) - cur.current) * (1 - Math.exp(-Math.min(dt, 1 / 30) / 0.3))
    const k = cur.current; q.a.slerpQuaternions(q.id, q.s, k); q.b.slerpQuaternions(q.id, q.f, k)
    sh.current?.quaternion.copy(q.a)
    f.current?.quaternion.copy(q.a).invert().multiply(q.b)
    const e = Math.max(0, k - 0.6) / 0.4
    cup.current?.quaternion.copy(q.b).invert().multiply(tilt.setFromEuler(eul.set(-0.65 * e, 0, -0.3 * e)))      // 杯子始终竖着，快到嘴边时往嘴里倾
  })
  return <group position={position} rotation-y={rotation ?? 0}>
    <Organs show={look.show} hi={look.hi} dim={look.dim} beat={look.beat} />
    {children}
    {geo && <mesh geometry={geo.main} material={m} renderOrder={8} />}
    <group position={SHOULDER}><group ref={sh}><group position={[-SHOULDER[0], -SHOULDER[1], -SHOULDER[2]]}>
      {geo && <mesh geometry={geo.upper} material={m} renderOrder={8} />}
      <group position={ELBOW}><group ref={f}><group position={[-ELBOW[0], -ELBOW[1], -ELBOW[2]]}>
        {geo && <mesh geometry={geo.fore} material={m} renderOrder={8} />}
        <group ref={cup} position={HAND_AT}>{inHand}</group>
      </group></group></group>
    </group></group></group>
  </group>
}
const tilt = new THREE.Quaternion(), eul = new THREE.Euler()
