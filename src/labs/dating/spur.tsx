// 第 2 课的南岸：一道伸向河边的山梁，盖着坡积物和草，只露出甲、乙、丙三处岩层。这里的岩层比北岸低 66 m。
import { useMemo } from 'react'
import * as THREE from 'three'
import { Scatter, makeBush } from './canyon'
import { S, fbm, rng, sm, vn, type V3 } from './geo'
import { useJob } from './job'
import { rockMaterial } from './rock'
import type { OutKey } from './physics'

export const SOUTH_LOW = 66
/** 三处露头：中间的 x（画面单位）、半宽、高度范围（m） */
export const OUT: Record<OutKey, { x: number; w: number; y0: number; y1: number }> = { a: { x: -50.2, w: 1.7, y0: 112, y1: 158 }, b: { x: -52.6, w: 1.7, y0: 268, y1: 322 }, c: { x: -55.0, w: 1.9, y0: 352, y1: 402 } }
const ridge = (x: number) => 505 * Math.min(1, Math.max(0, (-46.2 - x) / 8.2)) ** 0.8 * (0.93 + 0.14 * fbm(x * 0.5, 3, 3))
/** 一处露头：里面是 1，外面是 0，边上不整齐 */
const open = (x: number, y: number) => { let m = 0; for (const o of Object.values(OUT)) { const n = 0.5 * (vn(x * 2.2, y / 9) - 0.5), dx = Math.abs(x - o.x) / o.w + n, dy = Math.abs(y - (o.y0 + o.y1) / 2) / ((o.y1 - o.y0) / 2) + n * 0.7; m = Math.max(m, sm(1.12, 0.86, Math.max(dx, dy))) } return m }
const NV = 170
function column(x: number, out: Float32Array, cov: Float32Array) {
  const h = ridge(x); let z = 20.5 + 1.6 * (fbm(x * 0.25, 7, 3) - 0.5) - 1.6 * vn(x * 0.45, 2)
  for (let j = 0; j <= NV; j++) { const y = j / NV * h, m = open(x, y); if (j) z -= (0.86 * (1 - m) + 0.08 * m) * h / NV * S; const bed = m * 0.22 * (vn(3, y / 4.2) - 0.4); out[j] = z + m * 0.3 + bed + 0.9 * (1 - m) * (fbm(x * 0.5, y / 55, 4) - 0.5) + 0.1 * m * vn(x * 4, y / 8); cov[j] = 1 - m }
}
const cols = new Map<number, Float32Array>()
/** 山梁表面上一点的 z */
export function spurZ(x: number, y: number) { const k = Math.round(x * 20) / 20; let c = cols.get(k); if (!c) { c = new Float32Array(NV + 1); column(k, c, new Float32Array(NV + 1)); cols.set(k, c) } return c[Math.round(Math.min(1, y / Math.max(1, ridge(k))) * NV)] }
export const onSpur = (k: OutKey, out = 0.25): V3 => { const o = OUT[k], y = (o.y0 + o.y1) / 2; return [o.x, y * S, spurZ(o.x, y) + out] }

function* make(): Generator<void, THREE.BufferGeometry> {
  const x0 = -78, x1 = -46.3, nx = 400, W = nx + 1, R = NV + 2, pos = new Float32Array(W * R * 3), cov = new Float32Array(W * R), full = new Float32Array(W * R), zc = new Float32Array(NV + 1), cc = new Float32Array(NV + 1), idx: number[] = []
  for (let i = 0; i < W; i++) {
    const x = x0 + (x1 - x0) * i / nx, h = ridge(x); column(x, zc, cc)
    for (let j = 0; j < R; j++) { const q = j * W + i, back = j > NV, y = back ? -0.5 : j / NV * h * S - (j ? 0 : 0.6); pos[q * 3] = x; pos[q * 3 + 1] = full[q] = y; pos[q * 3 + 2] = back ? zc[NV] - h * S * 0.35 : zc[j]; cov[q] = back ? 1 : cc[j] }
    if (i % 3 === 0) yield
  }
  for (let j = 0; j < R - 1; j++) for (let i = 0; i < nx; i++) { const a = j * W + i; idx.push(a, a + 1, a + W, a + 1, a + W + 1, a + W) }
  yield
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aCov', new THREE.BufferAttribute(cov, 1)); g.setAttribute('aFull', new THREE.BufferAttribute(full, 1)); g.setIndex(idx); g.computeVertexNormals(); return g
}
export function Spur() {
  const geo = useJob('spur', make, 1), { mat } = useMemo(() => rockMaterial(SOUTH_LOW), []), bush = useMemo(() => makeBush(23), [])
  const at = useMemo(() => {
    const r = rng(61), out: [number, number, number, number][] = []
    for (let i = 0; i < 1500; i++) { const x = -70 + r() * 23, h = ridge(x), y = r() * h; if (open(x, y) > 0.02 || open(x, y - 14) > 0.02 || fbm(x * 0.6, y / 40, 3) < 0.46) continue; out.push([x, y * S - 0.02, spurZ(x, y), 0.07 + r() * r() * 0.26]) }
    return out
  }, [])
  return <>{geo && <mesh geometry={geo} material={mat} castShadow receiveShadow />}<Scatter geo={bush} at={at} /></>
}
