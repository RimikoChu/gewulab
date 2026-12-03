// 原子核的模型：质子（红）和中子（灰）挤成一团，个数按真实的画；大小是放大了的示意。
// 核子都用实例绘制，铀核两百多个也只算一次。拆开、裂开、飞出都靠改每个核子的位置。
import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { rng } from './geo'

export const P_COLOR = '#e8573c', N_COLOR = '#8e9dad'
/** 挤在一起时，相邻核子的间距（模型单位，核子直径约 1） */
const GAP = 0.94
const cache = new Map<string, { pts: THREE.Vector3[]; R: number }>()
/** 把 a 个核子挤成一团：先按密堆积摆好、打乱一点，再互相推开几轮。R 是整团的半径 */
export function pack(a: number, seed = 3) {
  const key = `${a}:${seed}`, hit = cache.get(key); if (hit) return hit
  const r = rng(seed * 97 + a), k = Math.ceil(Math.cbrt(a)) + 2, s = GAP * Math.SQRT2 / 2, all: THREE.Vector3[] = [], off = new THREE.Vector3(r(), r(), r()).multiplyScalar(s)
  for (let x = -k; x <= k; x++) for (let y = -k; y <= k; y++) for (let z = -k; z <= k; z++) if ((x + y + z) % 2 === 0) all.push(new THREE.Vector3(x * s, y * s, z * s).add(off))
  all.sort((p, q) => p.lengthSq() - q.lengthSq())
  const pts = all.slice(0, a); for (const p of pts) p.add(new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(a > 30 ? 1.1 : a > 3 ? 0.5 : 0.1))
  const d = new THREE.Vector3()
  for (let it = 0; it < 34; it++) {
    for (const p of pts) p.multiplyScalar(0.985)
    for (let i = 0; i < a; i++) for (let j = i + 1; j < a; j++) { d.subVectors(pts[j], pts[i]); const l2 = d.lengthSq(); if (l2 < GAP * GAP) { const l = Math.sqrt(l2) || 1e-3; d.multiplyScalar((GAP - l) / l * 0.5); pts[i].sub(d); pts[j].add(d) } }
  }
  const c = pts.reduce((q, p) => q.add(p), new THREE.Vector3()).multiplyScalar(1 / a); pts.forEach(p => p.sub(c))
  const out = { pts, R: Math.max(...pts.map(p => p.length())) + 0.5 }
  cache.set(key, out); return out
}
/** 哪几个是质子：随机但固定，z 个质子 */
export function protons(a: number, z: number, seed = 7) {
  const r = rng(seed * 31 + a), idx = Array.from({ length: a }, (_, i) => i)
  for (let i = a - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]] }
  const on = new Array<boolean>(a).fill(false); idx.slice(0, z).forEach(i => { on[i] = true }); return on
}
const ball = new THREE.SphereGeometry(0.5, 20, 14)
const CP = new THREE.Color(P_COLOR), CN = new THREE.Color(N_COLOR), tmp = new THREE.Matrix4()

/** 一群核子。place 每帧给出第 i 个的位置（写进 out），返回大小（不返回就是 1）；不给 place 就挤成一团不动 */
export function Nucleons({ isP, place, glow = 0.12, shadow = false }: { isP: boolean[]; place?: (i: number, out: THREE.Vector3, t: number) => number | void; glow?: number; shadow?: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null), n = isP.length, v = useMemo(() => new THREE.Vector3(), [])
  useLayoutEffect(() => {
    const m = ref.current!
    isP.forEach((p, i) => m.setColorAt(i, p ? CP : CN)); if (m.instanceColor) m.instanceColor.needsUpdate = true
    if (!place) { const { pts } = pack(n); pts.forEach((p, i) => m.setMatrixAt(i, tmp.makeTranslation(p.x, p.y, p.z))); m.instanceMatrix.needsUpdate = true }
  }, [isP, n, place])
  useFrame(s => {
    const m = ref.current; if (!m || !place) return
    for (let i = 0; i < n; i++) { const k = place(i, v, s.clock.elapsedTime); tmp.makeScale(k ?? 1, k ?? 1, k ?? 1).setPosition(v); m.setMatrixAt(i, tmp) }
    m.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={ref} args={[ball, undefined, n]} frustumCulled={false} castShadow={shadow}><meshPhysicalMaterial roughness={0.34} clearcoat={0.7} clearcoatRoughness={0.25} emissive="#ffffff" emissiveIntensity={glow * 0.35} envMapIntensity={1.1} /></instancedMesh>
}
/** 一个挤成一团的原子核；d 是一个核子画多大（直径，画面单位） */
export function Nucleus({ z, a, d, seed, glow }: { z: number; a: number; d: number; seed?: number; glow?: number }) {
  const isP = useMemo(() => protons(a, z, seed), [a, z, seed])
  return <group scale={d}><Nucleons isP={isP} glow={glow} /></group>
}
/** 一个电子：小小的蓝色亮点 */
export const Electron = ({ d }: { d: number }) => <mesh scale={d}><sphereGeometry args={[0.28, 16, 12]} /><meshStandardMaterial color="#6fb6ff" emissive="#3f8dff" emissiveIntensity={1.6} /></mesh>
/** 一个中子或质子 */
export const Nucleon = ({ p, d }: { p?: boolean; d: number }) => <mesh scale={d} geometry={ball}><meshPhysicalMaterial color={p ? P_COLOR : N_COLOR} roughness={0.34} clearcoat={0.7} emissive={p ? '#ff6a48' : '#b8cbe0'} emissiveIntensity={0.25} /></mesh>
