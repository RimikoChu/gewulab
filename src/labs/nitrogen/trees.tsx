// 树：人工林里的杉木（直立的树干、一轮轮平伸略下垂的侧枝、枝上一簇簇针叶），园区道路边的阔叶树（几根主枝、枝头一团团叶片）。
// 每种树只生成几棵样板，用实例化摆满一片林子；样板在空闲时分批生成，进页面不卡。
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { clamp01, rng, type V3 } from './kit'
import { fbm } from './sdf'

const col = (c: string | THREE.Color) => (typeof c === 'string' ? new THREE.Color(c) : c)
function tint(g: THREE.BufferGeometry, color: string) {
  const c = col(color), p = g.attributes.position, a = new Float32Array(p.count * 3)
  for (let i = 0; i < p.count; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3))
  return g
}
function fuse(list: THREE.BufferGeometry[]) {
  return mergeGeometries(list.map(g => {
    const n = g.index ? g.toNonIndexed() : g
    for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'color'].includes(k)) n.deleteAttribute(k)
    if (!n.attributes.color) tint(n, '#ffffff')
    return n
  }))
}
/** 由粗到细的弯管（树干、树枝、树根），顶点色从 c0 渐变到 c1 */
export function tube(pts: V3[], r0: number, r1: number, c0: string, c1: string, radial = 7, segs = 10) {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'centripetal')
  const fr = curve.computeFrenetFrames(segs, false), a = col(c0), b = col(c1), c = new THREE.Color()
  const ring = radial + 1, pos: number[] = [], nor: number[] = [], cl: number[] = [], idx: number[] = []
  const p = new THREE.Vector3(), d = new THREE.Vector3()
  for (let i = 0; i <= segs; i++) {
    const u = i / segs, r = r0 + (r1 - r0) * u; curve.getPointAt(u, p); c.copy(a).lerp(b, u)
    for (let j = 0; j < ring; j++) { const t = j / radial * Math.PI * 2; d.copy(fr.normals[i]).multiplyScalar(Math.cos(t)).addScaledVector(fr.binormals[i], Math.sin(t)); pos.push(p.x + d.x * r, p.y + d.y * r, p.z + d.z * r); nor.push(d.x, d.y, d.z); cl.push(c.r, c.g, c.b) }
  }
  for (let i = 0; i < segs; i++) for (let j = 0; j < radial; j++) { const q = i * ring + j, s = q + ring; idx.push(q, q + 1, s, s, q + 1, s + 1) }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); g.setIndex(idx)
  return g
}
/** 把同一片叶摆很多份，合成一个带顶点色的模型 */
class Batch {
  pos: number[] = []; nor: number[] = []; col: number[] = []
  private m = new THREE.Matrix4(); private n = new THREE.Matrix3(); private v = new THREE.Vector3(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private s = new THREE.Vector3(); private t = new THREE.Vector3()
  add(tpl: THREE.BufferGeometry, p: V3, yaw: number, pitch: number, scale: number, roll: number, color: THREE.Color) {
    this.q.setFromEuler(this.e.set(pitch, yaw, roll, 'YXZ')); this.s.set(scale, scale, scale)
    this.m.compose(this.t.set(...p), this.q, this.s); this.n.getNormalMatrix(this.m)
    const P = tpl.attributes.position, N = tpl.attributes.normal
    for (let i = 0; i < P.count; i++) {
      this.v.fromBufferAttribute(P, i).applyMatrix4(this.m); this.pos.push(this.v.x, this.v.y, this.v.z)
      // 法线朝外偏一点：一团叶子受光像一个蓬松的整体，不是一片片乱闪
      this.v.fromBufferAttribute(N, i).applyMatrix3(this.n).normalize(); this.nor.push(this.v.x, this.v.y, this.v.z)
      this.col.push(color.r, color.g, color.b)
    }
  }
  /** 把每片叶的法线和“从树心指向这片叶”的方向混一下 */
  soften(center: (p: THREE.Vector3) => THREE.Vector3, k: number) {
    const p = new THREE.Vector3(), n = new THREE.Vector3(), o = new THREE.Vector3()
    for (let i = 0; i < this.pos.length; i += 3) {
      p.set(this.pos[i], this.pos[i + 1], this.pos[i + 2]); o.copy(p).sub(center(p)).normalize(); n.set(this.nor[i], this.nor[i + 1], this.nor[i + 2])
      if (n.dot(o) < 0) n.negate()
      n.lerp(o, k).normalize(); this.nor[i] = n.x; this.nor[i + 1] = n.y; this.nor[i + 2] = n.z
    }
  }
  build() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3))
    return g
  }
}

export interface TreeGeo { wood: THREE.BufferGeometry; leaves: THREE.BufferGeometry; h: number }

/** 一棵杉木，原点在树根，h 是树高。crown：树冠从多高开始（占树高的比例）；cards：针叶簇的数量 */
export function firTree(seed: number, h: number, crown = 0.38, cards = 500): TreeGeo {
  const r = rng(seed), wood: THREE.BufferGeometry[] = [], B = new Batch()
  const L = new THREE.CircleGeometry(1, 5).toNonIndexed(); L.scale(2.3, 0.42, 1)
  const c0 = new THREE.Color('#132a1b'), c1 = new THREE.Color('#355a3a'), c2 = new THREE.Color('#5d7c45'), c = new THREE.Color()
  const lean = (r() - 0.5) * h * 0.012
  wood.push(tube([[0, -0.4, 0], [lean, h * 0.5, lean * 0.5], [lean * 0.4, h, 0]], h * 0.021 + 0.04, h * 0.003, '#4a3628', '#6a5240', 8, 12))
  const cb = h * crown, dy = h * 0.05, branches: { a: V3; b: V3; u: number; L: number }[] = []
  for (let y = cb; y < h * 0.96; y += dy * (0.85 + r() * 0.3)) {
    const u = (y - cb) / (h - cb), Lb = h * 0.2 * Math.pow(1 - u, 1.05) + h * 0.02, nb = 5 + Math.floor(r() * 3), a0 = r() * 6.28
    for (let k = 0; k < nb; k++) {
      const a = a0 + k / nb * 6.28 + (r() - 0.5) * 0.5, l = Lb * (0.8 + r() * 0.35)
      const s: V3 = [lean * y / h, y, 0], e: V3 = [s[0] + Math.cos(a) * l, y - l * 0.12 + (r() - 0.5) * 0.15, Math.sin(a) * l]
      const m: V3 = [s[0] + Math.cos(a) * l * 0.55, y - l * 0.16, Math.sin(a) * l * 0.55]
      wood.push(tube([s, m, e], h * 0.0045 * (1 - u * 0.6) + 0.012, 0.006, '#4a3628', '#5d4a38', 4, 5))
      branches.push({ a: s, b: e, u, L: l })
    }
  }
  const total = branches.reduce((s, b) => s + b.L, 0), p = new THREE.Vector3()
  for (const b of branches) {
    const n = Math.max(2, Math.round(cards * b.L / total))
    for (let k = 0; k < n; k++) {
      const t = 0.15 + 0.85 * Math.pow(r(), 0.8), spread = b.L * 0.2 * (0.4 + t)
      p.set(b.a[0] + (b.b[0] - b.a[0]) * t + (r() - 0.5) * spread, b.a[1] + (b.b[1] - b.a[1]) * t + (r() - 0.6) * spread * 0.7, b.a[2] + (b.b[2] - b.a[2]) * t + (r() - 0.5) * spread)
      c.copy(c0).lerp(c1, Math.min(1, t * 0.9 + (r() - 0.3) * 0.5)); if (r() < 0.12) c.lerp(c2, 0.6)
      B.add(L, [p.x, p.y, p.z], Math.atan2(-(b.b[2] - b.a[2]), b.b[0] - b.a[0]) + (r() - 0.5) * 1.2, (r() - 0.5) * 1.4, h * (0.016 + r() * 0.012), (r() - 0.5) * 2.4, c)
    }
  }
  // 树梢：一小簇往上的针叶
  for (let k = 0; k < cards * 0.04; k++) { c.copy(c1).lerp(c2, r()); B.add(L, [lean * 0.4 + (r() - 0.5) * h * 0.03, h * (0.93 + r() * 0.07), (r() - 0.5) * h * 0.03], r() * 6.28, -1.2 + r() * 0.4, h * 0.02, r() * 3, c) }
  B.soften(q => new THREE.Vector3(0, Math.min(Math.max(q.y, cb), h), 0), 0.35)
  return { wood: fuse(wood), leaves: B.build(), h }
}

export type Spot = [number, number, number, number]   // 一棵树：x、z、朝向、缩放
/** 叶片的正面都朝外：背面的法线会翻过来，看着一片片发黑 */
function outward(p: number[]) {
  for (let i = 0; i < p.length; i += 9) {
    const ax = p[i + 3] - p[i], ay = p[i + 4] - p[i + 1], az = p[i + 5] - p[i + 2], bx = p[i + 6] - p[i], by = p[i + 7] - p[i + 1], bz = p[i + 8] - p[i + 2]
    if ((ay * bz - az * by) * p[i] + (az * bx - ax * bz) * (p[i + 1] - 1.3) + (ax * by - ay * bx) * p[i + 2] < 0) for (let k = 0; k < 3; k++) { const t = p[i + 3 + k]; p[i + 3 + k] = p[i + 6 + k]; p[i + 6 + k] = t }
  }
}
const CLUMP: Record<string, THREE.BufferGeometry[]> = {}
/** 远看的一棵树（高约 2.6）：几团树冠挤在一起，冠面起伏，外面长满叶簇，上亮下暗。lite：很远的林子，不长叶簇 */
export const clump = (lite = false) => (CLUMP[String(lite)] ??= [1, 2, 3].map(k => {
  const r = rng(k * 41), parts: THREE.BufferGeometry[] = [], dark = new THREE.Color('#2c4620'), lit = new THREE.Color('#7c9c46'), c = new THREE.Color(), B = new Batch(), leaf = new THREE.CircleGeometry(0.07, 2).toNonIndexed(); leaf.deleteAttribute('uv'); leaf.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.1, 0, 0, 0, -0.05, 0, 0.1, 0, 0, -0.1, 0, 0, 0.1, 0, 0, 0, 0.05, 0]), 3))
  const shade = (y: number, n: number) => c.copy(dark).lerp(lit, clamp01((y - 0.75) / 1.5 + n * 0.8))
  const nb = lite ? 6 : 11
  for (let b = 0; b < nb; b++) {
    const g = mergeVertices(new THREE.IcosahedronGeometry(lite ? (b ? 0.46 + r() * 0.2 : 0.72) : b ? 0.26 + r() * 0.2 : 0.62, lite ? 3 : 2).deleteAttribute('uv').deleteAttribute('normal')), p = g.attributes.position, a = b * 2.4 + r(), far = lite ? 0.58 : 0.5 + r() * 0.38, ox = b ? Math.cos(a) * far : 0, oz = b ? Math.sin(a) * far : 0, oy = (lite ? 1.42 : 1.5) + (b ? (r() - 0.5) * (lite ? 0.75 : 1.5 - far) : 0.4), col = new Float32Array(p.count * 3)
    for (let i = 0; i < p.count; i++) {
      const n = fbm(p.getX(i) * 4 + b * 7, p.getY(i) * 4 + k, p.getZ(i) * 4, 3), q = 1 + 0.42 * n, x = p.getX(i) * q + ox, y = p.getY(i) * q * 0.9 + oy, z = p.getZ(i) * q + oz
      p.setXYZ(i, x, y, z); shade(y, n); col.set([c.r * 0.85, c.g * 0.85, c.b * 0.85], i * 3)
      for (let j = 0; !lite && j < 3; j++) { shade(y + 0.1, n + (r() - 0.5) * 0.5); const s = 0.94 + r() * 0.26; B.add(leaf, [ox + (x - ox) * s, oy + (y - oy) * s, oz + (z - oz) * s], r() * 6.28, r() * 3, 0.6 + r() * 0.7, r() * 3, c) }
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); parts.push(g)
  }
  if (!lite) { outward(B.pos); B.soften(() => new THREE.Vector3(0, 1.3, 0), 0.85); parts.push(B.build()) }
  parts.push(tube([[0, -0.4, 0], [0.03, 0.5, 0], [0, 1.2, 0]], 0.1, 0.07, '#5d4a34', '#6d583e', 7, 4)); return fuse(parts)
}))
