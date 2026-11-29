// 树：人工林里的杉木（直立的树干、一轮轮平伸略下垂的侧枝、枝上一簇簇针叶），园区道路边的阔叶树（几根主枝、枝头一团团叶片）。
// 每种树只生成几棵样板，用实例化摆满一片林子；样板在空闲时分批生成，进页面不卡。
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { rng, type V3 } from './kit'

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

/** 一棵阔叶树（道路边的绿化），原点在树根 */
export function leafyTree(seed: number, h: number, cards = 150): TreeGeo {
  const r = rng(seed), wood: THREE.BufferGeometry[] = [], B = new Batch()
  const L = new THREE.CircleGeometry(h * 0.032 / 2, 6).toNonIndexed(); L.scale(1.5, 0.75, 1)
  const c0 = new THREE.Color('#25401f'), c1 = new THREE.Color('#7a9c4c'), c = new THREE.Color()
  const top: V3 = [(r() - 0.5) * h * 0.05, h * 0.45, (r() - 0.5) * h * 0.05]
  wood.push(tube([[0, -0.3, 0], [h * 0.012, h * 0.22, 0], top], h * 0.035, h * 0.022, '#4a3a2c', '#5d4a38', 8, 10))
  const nb = 6 + Math.floor(r() * 3), ends: V3[] = []
  for (let b = 0; b < nb; b++) {
    const a = (b / nb) * 6.28 + r() * 0.6, up = 0.45 + r() * 0.7, len = h * (0.24 + r() * 0.12)
    const end: V3 = [top[0] + Math.cos(a) * Math.cos(up) * len, top[1] + Math.sin(up) * len, top[2] + Math.sin(a) * Math.cos(up) * len]
    wood.push(tube([top, [(top[0] + end[0]) / 2, (top[1] + end[1]) / 2 + h * 0.03, (top[2] + end[2]) / 2], end], h * 0.016, h * 0.006, '#4a3a2c', '#5d4a38', 5, 7))
    ends.push(end)
    const R = h * (0.16 + r() * 0.06)
    for (let k = 0; k < cards; k++) {
      const th = r() * 6.28, ph = Math.acos(2 * r() - 1), rr = R * Math.pow(r(), 0.35)
      const p: V3 = [end[0] + Math.sin(ph) * Math.cos(th) * rr, end[1] + Math.cos(ph) * rr * 0.75, end[2] + Math.sin(ph) * Math.sin(th) * rr]
      c.copy(c0).lerp(c1, Math.max(0, Math.min(1, (p[1] - h * 0.5) / (h * 0.6) + (r() - 0.5) * 0.5)))
      B.add(L, p, r() * 6.28, r() * 3, 1 + r() * 0.8, r() * 3, c)
    }
  }
  B.soften(() => new THREE.Vector3(0, h * 0.68, 0), 0.4)
  return { wood: fuse(wood), leaves: B.build(), h }
}

/** 一处种树的地方：x、z、朝向、缩放 */
export type Spot = [number, number, number, number]

/** 用几棵样板树摆出一片林：样板在挂上以后分批生成（每帧一棵），生成完再画。grow：整片林的高度再放大多少（过一年时用） */
export function Grove({ make, kinds, spots, grow = 1, shadow = true, tint: tone }: { make: (k: number) => TreeGeo; kinds: number; spots: Spot[]; grow?: number; shadow?: boolean; tint?: string }) {
  const [tpl, setTpl] = useState<TreeGeo[]>([])
  useEffect(() => {
    let alive = true, i = 0; const out: TreeGeo[] = []
    const step = () => { if (!alive) return; out.push(make(i)); i++; if (i < kinds) setTimeout(step, 30); else setTpl(out) }
    const t = setTimeout(step, 120)
    return () => { alive = false; clearTimeout(t) }
  }, [make, kinds])
  // 每棵样板分到哪些位置
  const groups = useMemo(() => Array.from({ length: kinds }, (_, k) => spots.filter((_, i) => i % kinds === k)), [spots, kinds])
  if (tpl.length < kinds) return null
  return <>{tpl.map((t, k) => <Instances key={k} geo={t} spots={groups[k]} grow={grow} shadow={shadow} tone={tone} />)}</>
}
function Instances({ geo, spots, grow, shadow, tone }: { geo: TreeGeo; spots: Spot[]; grow: number; shadow: boolean; tone?: string }) {
  const wood = useRef<THREE.InstancedMesh>(null), leaves = useRef<THREE.InstancedMesh>(null)
  useEffect(() => {
    const o = new THREE.Object3D(), cc = new THREE.Color(), r = rng(spots.length * 7 + 3)
    spots.forEach(([x, z, yaw, s], i) => {
      o.position.set(x, 0, z); o.rotation.set(0, yaw, 0); o.scale.set(s * (1 + (grow - 1) * 0.6), s * grow, s * (1 + (grow - 1) * 0.6)); o.updateMatrix()
      wood.current?.setMatrixAt(i, o.matrix); leaves.current?.setMatrixAt(i, o.matrix)
      cc.set(tone ?? '#ffffff').offsetHSL((r() - 0.5) * 0.03, (r() - 0.5) * 0.1, (r() - 0.5) * 0.08); leaves.current?.setColorAt(i, cc)
    })
    for (const m of [wood.current, leaves.current]) if (m) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; m.computeBoundingSphere() }
  }, [spots, grow, tone])
  return <>
    <instancedMesh ref={wood} args={[geo.wood, undefined, spots.length]} castShadow={shadow} receiveShadow><meshStandardMaterial vertexColors roughness={0.95} /></instancedMesh>
    <instancedMesh ref={leaves} args={[geo.leaves, undefined, spots.length]} castShadow={shadow} receiveShadow><meshStandardMaterial vertexColors roughness={0.82} side={THREE.DoubleSide} envMapIntensity={0.55} /></instancedMesh>
  </>
}
