// 拼模型的小工具：随机数、按底面摆放的方块清单、把很多小件合成一个带顶点色的模型、弯管、分段生成。
// 城里的楼、街道上的杂物都是“一张零件清单 → 合成一个网格”，绘制次数少，进页面不卡。
import { useEffect, useState } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export type V3 = [number, number, number]
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const sstep = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
/** 可重复的随机数 */
export function rng(seed: number) { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296 }

/** 一张零件清单：每一件都按“底面中心”摆放（y 是底面高度），省得心算一半的高度，东西不容易悬空或陷地 */
export class Kit {
  private gs: THREE.BufferGeometry[] = []
  private col = new THREE.Color()
  private m = new THREE.Matrix4()
  private e = new THREE.Euler()
  /** 方块：宽 w（x）、高 h、深 d（z），底面中心在 (x, y, z)，绕 y 转 ry */
  box(w: number, h: number, d: number, x: number, y: number, z: number, c: string, ry = 0) {
    const g = new THREE.BoxGeometry(w, h, d); g.translate(0, h / 2, 0)
    if (ry) g.applyMatrix4(this.m.makeRotationY(ry))
    g.translate(x, y, z); return this.add(g, c)
  }
  /** 竖着的圆柱：半径 r（可上下不同）、高 h，底面中心在 (x, y, z) */
  cyl(r: number, h: number, x: number, y: number, z: number, c: string, seg = 16, r2 = r) {
    const g = new THREE.CylinderGeometry(r2, r, h, seg); g.translate(x, y + h / 2, z); return this.add(g, c)
  }
  /** 任意几何体：先转再挪 */
  geo(g: THREE.BufferGeometry, c: string, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0]) {
    g.applyMatrix4(this.m.makeRotationFromEuler(this.e.set(...r))); g.translate(...p); return this.add(g, c)
  }
  add(g0: THREE.BufferGeometry, c: string) {
    const g = g0.index ? g0.toNonIndexed() : g0
    g.deleteAttribute('uv')
    this.col.set(c)
    const n = g.attributes.position.count, a = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) { a[i * 3] = this.col.r; a[i * 3 + 1] = this.col.g; a[i * 3 + 2] = this.col.b }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3))
    this.gs.push(g); return this
  }
  get size() { return this.gs.length }
  build() { const g = mergeGeometries(this.gs); this.gs = []; g.computeBoundingSphere(); return g }
}

/** 一根由粗到细的弯管（树干、树枝、管子），顶点色从 c0 渐变到 c1，没有索引 */
export function tube(pts: V3[], r0: number, r1: number, c0: string, c1: string, radial = 6, segs = 8) {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'centripetal')
  const fr = curve.computeFrenetFrames(segs, false), a = new THREE.Color(c0), b = new THREE.Color(c1), c = new THREE.Color()
  const ring = radial + 1, pos: number[] = [], nor: number[] = [], cl: number[] = [], idx: number[] = []
  const p = new THREE.Vector3(), d = new THREE.Vector3()
  for (let i = 0; i <= segs; i++) {
    const u = i / segs, r = lerp(r0, r1, u); curve.getPointAt(u, p); c.copy(a).lerp(b, u)
    for (let j = 0; j < ring; j++) { const t = j / radial * Math.PI * 2; d.copy(fr.normals[i]).multiplyScalar(Math.cos(t)).addScaledVector(fr.binormals[i], Math.sin(t)); pos.push(p.x + d.x * r, p.y + d.y * r, p.z + d.z * r); nor.push(d.x, d.y, d.z); cl.push(c.r, c.g, c.b) }
  }
  for (let i = 0; i < segs; i++) for (let j = 0; j < radial; j++) { const q = i * ring + j, s = q + ring; idx.push(q, q + 1, s, s, q + 1, s + 1) }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); g.setIndex(idx)
  return g.toNonIndexed()
}

/** 把同一个小模型摆很多份，合成一个带顶点色的模型（模板没有索引） */
export class Batch {
  pos: number[] = []; nor: number[] = []; col: number[] = []
  private m = new THREE.Matrix4(); private n = new THREE.Matrix3(); private v = new THREE.Vector3(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private s = new THREE.Vector3(); private t = new THREE.Vector3()
  add(tpl: THREE.BufferGeometry, p: V3, yaw: number, pitch: number, scale: number, roll: number, color: THREE.Color) {
    this.q.setFromEuler(this.e.set(pitch, yaw, roll, 'YXZ')); this.s.set(scale, scale, scale)
    this.m.compose(this.t.set(...p), this.q, this.s); this.n.getNormalMatrix(this.m)
    const P = tpl.attributes.position, N = tpl.attributes.normal
    for (let i = 0; i < P.count; i++) {
      this.v.fromBufferAttribute(P, i).applyMatrix4(this.m); this.pos.push(this.v.x, this.v.y, this.v.z)
      this.v.fromBufferAttribute(N, i).applyMatrix3(this.n).normalize(); this.nor.push(this.v.x, this.v.y, this.v.z)
      this.col.push(color.r, color.g, color.b)
    }
  }
  addGeo(g: THREE.BufferGeometry) {
    const P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color
    for (let i = 0; i < P.count; i++) { this.pos.push(P.getX(i), P.getY(i), P.getZ(i)); this.nor.push(N.getX(i), N.getY(i), N.getZ(i)); this.col.push(C.getX(i), C.getY(i), C.getZ(i)) }
  }
  build() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3))
    g.computeBoundingSphere()
    return g
  }
}

// ---------- 分段生成：大网格一口气做完页面会卡，每次只做十来毫秒就把主线程让出来 ----------
type Job = { key: string; prio: number; gen: Generator<void, unknown>; done: (v: unknown) => void }
const queue: Job[] = []
const cache = new Map<string, unknown>()
const waiting = new Map<string, Promise<unknown>>()
let running = false
function pump() {
  running = true
  const t0 = performance.now()
  while (queue.length && performance.now() - t0 < 10) {
    queue.sort((a, b) => a.prio - b.prio)
    const j = queue[0]
    let r = j.gen.next()
    while (!r.done && performance.now() - t0 < 10) r = j.gen.next()
    if (r.done) { queue.shift(); cache.set(j.key, r.value); j.done(r.value) }
  }
  if (queue.length) setTimeout(pump, 0); else running = false
}
function request<T>(key: string, make: () => Generator<void, T>, prio: number): Promise<T> {
  if (cache.has(key)) return Promise.resolve(cache.get(key) as T)
  const w = waiting.get(key); if (w) return w as Promise<T>
  const p = new Promise<T>(res => queue.push({ key, prio, gen: make(), done: v => res(v as T) }))
  waiting.set(key, p)
  if (!running) setTimeout(pump, 0)
  return p
}
/** 在组件里用：模型做好之前是 null。生成函数里每做一小段 yield 一次 */
export function useJob<T>(key: string, make: () => Generator<void, T>, prio = 5) {
  const [v, setV] = useState<T | null>(() => (cache.get(key) as T | undefined) ?? null)
  useEffect(() => { let live = true; if (v === null) request(key, make, prio).then(x => { if (live) setV(x) }); return () => { live = false } }, [key])   // eslint-disable-line react-hooks/exhaustive-deps
  return v
}

/** 程序画的贴图：画布 → 可重复的贴图 */
export function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat: [number, number] = [1, 1]) {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  draw(c.getContext('2d')!)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); t.anisotropy = 8
  return t
}
/** 一块画布上撒细碎的深浅斑点（沥青、水泥、石材） */
export function speckle(g: CanvasRenderingContext2D, w: number, h: number, base: string, a: string, b: string, n: number, seed = 3) {
  const r = rng(seed); g.fillStyle = base; g.fillRect(0, 0, w, h)
  for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${r() < 0.5 ? a : b},${0.08 + r() * 0.22})`; const s = 1 + r() * 2.4; g.fillRect(r() * w, r() * h, s, s) }
}
