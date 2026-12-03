// 甲状腺（贴在气管前面的蝴蝶形腺体）、剖开的半个脑、下丘脑和垂体的大模型。第 5 课、第 7 课、拓展课共用。
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useJob } from './job'
import type { V3 } from './kit'
import { wet } from './mats'
import { ellipsoid, fbm, lin, mix3, noise, roundCone, segDist, smin, sminAll, sstep, surfaceNetsGen } from './sdf'

// ---------- 甲状腺 ----------
/** 宽约 2.4、高约 2.2；气管沿 y。原点在峡部后面的气管中心 */
const lobes = (x: number, y: number, z: number) => {
  const ax = Math.abs(x)
  const d = sminAll([roundCone(ax, y, z, [0.72, -0.5, 0.1], [0.62, 0.72, -0.06], 0.4, 0.24), ellipsoid(ax, y, z, [0.75, -0.25, 0.14], [0.42, 0.62, 0.38]), roundCone(ax, y, z, [0, -0.45, 0.5], [0.6, -0.42, 0.32], 0.17, 0.25)], 0.2)
  return d - 0.035 * noise(x * 5, y * 5, z * 5) - 0.02 * noise(x * 11, y * 11, z * 11)
}
const trachea = (x: number, y: number, z: number) => { const r = Math.hypot(x, z), ring = 0.035 * Math.cos(y * 17) * sstep(-0.35, -0.05, z); return Math.max(Math.abs(r - 0.4) - 0.07 - ring, Math.abs(y + 0.1) - 1.55) }
const larynx = (x: number, y: number, z: number) => sminAll([ellipsoid(x, y, z, [0, 1.55, 0.1], [0.5, 0.5, 0.45]), segDist(x, y, z, [0, 1.35, 0.42], [0, 1.85, 0.5]) - 0.1], 0.2)
export function* thyroidGen() {
  const a = lin('#d9563f'), b = lin('#f0a070'), c = lin('#a3342c')
  const gland = yield* surfaceNetsGen(lobes, [[-1.4, -1.2, -0.6], [1.4, 1.2, 0.95]], 0.042, p => { const n = 0.5 + 0.5 * noise(p[0] * 5, p[1] * 5, p[2] * 5); return mix3(mix3(a, b, n), c, sstep(0.6, 0.95, 0.5 + 0.5 * fbm(p[0] * 3 + 4, p[1] * 3, p[2] * 3, 2)) * 0.6) })
  const e = lin('#f1dfc9'), f = lin('#dba595')
  const tube = yield* surfaceNetsGen((x, y, z) => smin(trachea(x, y, z), larynx(x, y, z), 0.15), [[-0.75, -1.8, -0.75], [0.75, 2.2, 0.8]], 0.045, p => mix3(f, e, sstep(-0.2, 0.5, Math.cos(p[1] * 17)) * sstep(-0.3, 0, p[2])))
  return { gland, tube }
}
/** size：甲状腺的大小（正常为 1）；glow：亮多少 */
export function Thyroid({ size = 1, glow = 0, windpipe = true }: { size?: number; glow?: number; windpipe?: boolean }) {
  const g = useJob('thyroid', thyroidGen), ref = useRef<THREE.Mesh>(null), cur = useRef({ s: size, g: glow })
  const m = useMemo(() => ({ g: wet(null, { emissive: new THREE.Color('#ffb04a'), emissiveIntensity: 0 }), t: wet(null) }), [])
  useFrame((_, dt) => { const k = 1 - Math.exp(-Math.min(dt, 0.05) / 0.8), c = cur.current; c.s += (size - c.s) * k; c.g += (glow - c.g) * k; m.g.emissiveIntensity = 0.1 + 0.6 * c.g; const s = 1 + (c.s - 1) * 1.15; ref.current?.scale.set(s, 1 + (s - 1) * 0.8, 1 + (s - 1) * 1.1) })
  return <group>{g && <><mesh ref={ref} geometry={g.gland} material={m.g} castShadow receiveShadow />{windpipe && <mesh geometry={g.tube} material={m.t} castShadow />}</>}</group>
}

// ---------- 脑的正中剖面 ----------
/** 脑的右半（x < 0），断面在 x = 0、朝 +x。单位和身体一样（头高 2.4），前后是 z，上下是 y */
const CB: V3 = [0, 7.28, -0.04]
const cortex = (x: number, y: number, z: number) => ellipsoid(x, y, z, [0, CB[1], CB[2]], [0.62, 0.68, 0.87])
const cere = (x: number, y: number, z: number) => ellipsoid(x, y, z, [-0.1, 6.78, -0.55], [0.42, 0.27, 0.3])
const stem = (x: number, y: number, z: number) => sminAll([roundCone(x, y, z, [0, 6.95, -0.1], [0, 6.62, -0.08], 0.13, 0.17), roundCone(x, y, z, [0, 6.6, -0.1], [0, 6.0, -0.2], 0.15, 0.1)], 0.08)
const groove = (x: number, y: number, z: number) => Math.abs(noise(x * 3.2 + 2, y * 5.2, z * 5.2) + 0.35 * noise(x * 8, y * 9, z * 9))
const hemi = (x: number, y: number, z: number) => {
  let d = cortex(x, y, z); d = Math.max(d, 6.72 - y - 0.25 * sstep(-0.2, 0.3, z) * 0)            // 底面是平的
  const inner = ellipsoid(x, y, z, [0, 7.12, -0.05], [0.4, 0.33, 0.5])                           // 中间的白质、间脑没有沟
  d += 0.06 * Math.exp(-(groove(x, y, z) ** 2) / 0.006) * sstep(-0.02, 0.12, inner)
  return d
}
export function* brainGen() {
  const pink = lin('#eeb3ab'), deep = lin('#b5646c'), white = lin('#f6ead8'), tha = lin('#dba0c0'), st = lin('#f0d3a8'), cb = lin('#e39a8c')
  const f = (x: number, y: number, z: number) => { const d = Math.min(smin(hemi(x, y, z), stem(x, y, z), 0.05), cere(x, y, z) + 0.018 * Math.cos(Math.hypot(y - 6.8, z + 0.42) * 70)); return Math.max(d, x) }
  return yield* surfaceNetsGen(f, [[-0.75, 5.85, -1.05], [0.06, 8.05, 0.95]], 0.026, (p, n) => {
    const [x, y, z] = p
    if (stem(x, y, z) < 0.02 && y < 6.98) return st
    if (cere(x, y, z) < 0.025) { const q = Math.hypot(y - 6.8, z + 0.42), a = Math.atan2(y - 6.8, z + 0.42); return n[0] > 0.8 ? mix3(cb, white, sstep(0.5, 0.8, 0.5 + 0.5 * Math.cos(a * 9)) * sstep(0.3, 0.1, q)) : cb }
    const cc = Math.abs(Math.hypot((y - 7.06) / 0.34, (z + 0.04) / 0.5) - 1)                       // 胼胝体：一道白色的弓
    if (n[0] > 0.6 && y > 7.0 && cc < 0.15) return white
    if (n[0] > 0.6 && Math.hypot((y - 7.08) / 0.2, (z + 0.08) / 0.3) < 1) return tha
    return mix3(deep, pink, sstep(0.02, 0.16, groove(x, y, z)))
  })
}
export const HYPO: V3 = [0.05, 6.86, 0.16], PIT: V3 = [0.06, 6.36, 0.33]
/** 剖开的脑，加上画大了的下丘脑、垂体和连着它们的柄。trh、tsh：亮多少；pit：垂体在不在 */
export function HalfBrain({ hypo = 0, pitGlow = 0, pit = true }: { hypo?: number; pitGlow?: number; pit?: boolean }) {
  const g = useJob('brain', brainGen), ref = useRef<THREE.Group>(null), k = useRef(1)
  const m = useMemo(() => ({ b: wet(null), h: wet('#b07cf0', { emissive: new THREE.Color('#a45cff'), emissiveIntensity: 0.3 }), p: wet('#3fb2ee', { emissive: new THREE.Color('#2aa4ff'), emissiveIntensity: 0.25 }), p2: wet('#8fd4f5', { emissive: new THREE.Color('#2aa4ff'), emissiveIntensity: 0.2 }) }), [])
  const geo = useMemo(() => { const h = new THREE.SphereGeometry(1, 40, 28), p = h.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), q = 1 + 0.09 * noise(x * 2.3 + 1, y * 2.3, z * 2.3); p.setXYZ(i, x * q, y * q, z * q) } h.computeVertexNormals(); return { h, stalk: new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0.05, 6.75, 0.2), new THREE.Vector3(0.06, 6.6, 0.27), new THREE.Vector3(0.06, 6.45, 0.31)]), 16, 0.05, 12) } }, [])
  useFrame((_, dt) => { const a = 1 - Math.exp(-Math.min(dt, 0.05) / 0.4); k.current += ((pit ? 1 : 0.001) - k.current) * a; ref.current?.scale.setScalar(k.current); if (ref.current) ref.current.position.y = -0.5 * (1 - k.current); m.h.emissiveIntensity += (0.15 + 0.9 * hypo - m.h.emissiveIntensity) * a; m.p.emissiveIntensity += (0.12 + 0.9 * pitGlow - m.p.emissiveIntensity) * a })
  return <group>
    {g && <mesh geometry={g} material={m.b} castShadow receiveShadow />}
    <mesh geometry={geo.h} material={m.h} position={HYPO} scale={[0.15, 0.17, 0.25]} castShadow />
    <mesh geometry={geo.stalk} material={m.h} />
    <group position={PIT}><group ref={ref}>
      <mesh geometry={geo.h} material={m.p} position={[0, 0, 0.07]} scale={[0.16, 0.15, 0.16]} castShadow />
      <mesh geometry={geo.h} material={m.p2} position={[0, 0.01, -0.12]} scale={[0.13, 0.13, 0.11]} castShadow />
    </group></group>
  </group>
}
