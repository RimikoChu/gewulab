// 搭沙盘模型用的工具：把很多小块按材质分堆、合并成几个网格（带顶点颜色），外墙的窗户、彩钢板的竖纹用程序画的贴图。
// 尺寸单位和场景一致；每一块都按“底面高度”放，不容易悬空。
import { useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { lathe, type RY } from '@/lab-kit'
import { useJob } from './job'

export type MatKey = 'paint' | 'metal' | 'glass' | 'office' | 'resi' | 'clad' | 'shop' | 'glow' | 'leaf'
export type V3 = [number, number, number]

// ---------- 贴图 ----------
const canvasTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D, rnd: () => number) => void, seed = 5) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647
  draw(c.getContext('2d')!, rnd)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8
  return t
}
/** 住宅外墙：4 开间 × 4 层，窗、阳台、楼板线 */
const resiTex = () => canvasTex(512, 512, (g, r) => {
  g.fillStyle = '#f1ede6'; g.fillRect(0, 0, 512, 512)
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
    const x = i * 128, y = j * 128
    g.fillStyle = 'rgba(120,110,100,0.25)'; g.fillRect(x, y + 120, 128, 8)
    if (i % 2 === 0) {
      g.fillStyle = '#39434c'; g.fillRect(x + 14, y + 24, 100, 66); g.fillStyle = `rgba(150,180,200,${0.15 + r() * 0.35})`; g.fillRect(x + 16, y + 26, 46, 62); g.fillRect(x + 66, y + 26, 46, 62)
      g.fillStyle = '#d7d2c8'; g.fillRect(x + 8, y + 84, 112, 32); g.fillStyle = 'rgba(70,70,70,0.35)'; for (let k = 0; k < 12; k++) g.fillRect(x + 12 + k * 9, y + 88, 2, 26)
    } else { g.fillStyle = '#4a545c'; g.fillRect(x + 36, y + 30, 56, 60); g.fillStyle = `rgba(160,190,205,${0.15 + r() * 0.3})`; g.fillRect(x + 39, y + 33, 24, 54); g.fillRect(x + 66, y + 33, 23, 54); g.fillStyle = '#d9d4ca'; g.fillRect(x + 32, y + 90, 64, 6) }
  }
})
/** 写字楼的玻璃幕墙：8 × 8 块玻璃，深浅不一 */
const officeTex = () => canvasTex(512, 512, (g, r) => {
  g.fillStyle = '#d9dee2'; g.fillRect(0, 0, 512, 512)
  for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) {
    const v = 0.62 + r() * 0.38, x = i * 64, y = j * 64
    g.fillStyle = `rgb(${Math.round(134 * v)},${Math.round(168 * v)},${Math.round(190 * v)})`; g.fillRect(x + 3, y + 4, 58, 44)
    g.fillStyle = `rgb(${Math.round(104 * v)},${Math.round(128 * v)},${Math.round(146 * v)})`; g.fillRect(x + 3, y + 50, 58, 12)
    g.fillStyle = 'rgba(220,235,245,0.14)'; g.beginPath(); g.moveTo(x + 3, y + 48); g.lineTo(x + 30, y + 4); g.lineTo(x + 44, y + 4); g.lineTo(x + 16, y + 48); g.fill()
  }
})
/** 厂房的压型钢板：竖向波纹，每隔一截一道拼缝和几粒螺钉，墙脚有一点脏 */
const cladTex = () => canvasTex(512, 512, (g, r) => {
  for (let x = 0; x < 512; x += 16) { const gr = g.createLinearGradient(x, 0, x + 16, 0); gr.addColorStop(0, '#dcdedf'); gr.addColorStop(0.35, '#ffffff'); gr.addColorStop(0.6, '#e9ebec'); gr.addColorStop(1, '#b9bdc0'); g.fillStyle = gr; g.fillRect(x, 0, 16, 512) }
  g.fillStyle = 'rgba(90,95,100,0.4)'; g.fillRect(0, 254, 512, 3)
  for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(110,100,88,${0.03 + r() * 0.05})`; g.fillRect(r() * 512, 300 + r() * 120, 2 + r() * 10, 212) }
})
/** 沿街的铺面：上面两层窗，底层橱窗 */
const shopTex = () => canvasTex(512, 512, (g, r) => {
  g.fillStyle = '#e8e2d6'; g.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 4; i++) {
    const x = i * 128
    for (const y of [20, 150]) { g.fillStyle = '#48525a'; g.fillRect(x + 22, y, 84, 88); g.fillStyle = `rgba(170,195,210,${0.2 + r() * 0.3})`; g.fillRect(x + 26, y + 4, 36, 80); g.fillRect(x + 66, y + 4, 36, 80) }
    g.fillStyle = ['#b34b3c', '#2f7f74', '#c98b2d', '#38618f'][i]; g.fillRect(x + 4, 276, 120, 40)
    g.fillStyle = '#ffeec4'; g.fillRect(x + 8, 324, 112, 170); g.fillStyle = 'rgba(80,60,40,0.5)'; for (let k = 0; k < 6; k++) g.fillRect(x + 14 + k * 17, 380 + r() * 50, 11, 100)
    g.fillStyle = '#3b3f42'; g.fillRect(x + 62, 324, 5, 188)
  }
})

// ---------- 公用材质（全场只有一套） ----------
const mats = new Map<MatKey, THREE.Material>()
export function mat(k: MatKey): THREE.Material {
  const hit = mats.get(k); if (hit) return hit
  const S = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ vertexColors: true, ...p })
  const m: THREE.Material =
    k === 'paint' ? S({ roughness: 0.72, metalness: 0.02 }) :
    k === 'metal' ? S({ roughness: 0.36, metalness: 0.85, envMapIntensity: 1.1 }) :
    k === 'glass' ? new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.42, depthWrite: false }) :
    k === 'office' ? S({ map: officeTex(), roughness: 0.22, metalness: 0.08, envMapIntensity: 1.5 }) :
    k === 'resi' ? S({ map: resiTex(), roughness: 0.75 }) :
    k === 'clad' ? S({ map: cladTex(), roughness: 0.5, metalness: 0.15 }) :
    k === 'shop' ? S({ map: shopTex(), roughness: 0.65 }) :
    k === 'leaf' ? leafMat() :
    new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })
  mats.set(k, m); return m
}

/** 树冠、料堆：表面有细碎的颗粒，像沙盘上的植绒海绵，不是光滑的球 */
function leafMat() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, envMapIntensity: 0.35 })
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      vW = (instanceMatrix * vec4(position, 1.)).xyz;
      #else
      vW = position;
      #endif`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vW;
      float h3(vec3 p){ p = fract(p * vec3(.1031,.1030,.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
      float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(mix(h3(i), h3(i+vec3(1,0,0)), f.x), mix(h3(i+vec3(0,1,0)), h3(i+vec3(1,1,0)), f.x), f.y), mix(mix(h3(i+vec3(0,0,1)), h3(i+vec3(1,0,1)), f.x), mix(h3(i+vec3(0,1,1)), h3(i+vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float lf = n3(vW * 34.) * .6 + n3(vW * 71.) * .4; diffuseColor.rgb *= .55 + .95 * lf;`)
      .replace('#include <normal_fragment_maps>', `
      { float b = lf * .035; vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1); vec3 gr = sign(det) * (dFdx(b) * r1 + dFdy(b) * r2); normal = normalize(abs(det) * normal - gr); }`)
  }
  return m
}

// ---------- 拼装 ----------
const col = new THREE.Color(), m4 = new THREE.Matrix4(), eu = new THREE.Euler()
/** 给一个几何体刷上颜色 */
const tint = (g: THREE.BufferGeometry, c: string) => {
  col.set(c); const n = g.attributes.position.count, a = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g
}
export type Parts = Partial<Record<MatKey, THREE.BufferGeometry>>
export class Kit {
  private b: Partial<Record<MatKey, THREE.BufferGeometry[]>> = {}
  private st: THREE.Matrix4[] = [new THREE.Matrix4()]
  /** 在 (x, y, z)、转 ry 的局部坐标里搭一组东西 */
  at(x: number, y: number, z: number, ry: number, fn: (k: Kit) => void, s = 1) {
    const m = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z); if (s !== 1) m.scale(new THREE.Vector3(s, s, s))
    this.st.push(this.st[this.st.length - 1].clone().multiply(m)); fn(this); this.st.pop(); return this
  }
  add(k: MatKey, g: THREE.BufferGeometry, c = '#ffffff') {
    const q = g.index ? g.toNonIndexed() : g
    if (!q.attributes.normal) q.computeVertexNormals()
    if (!q.attributes.uv) q.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(q.attributes.position.count * 2), 2))
    if (!q.attributes.color) tint(q, c)
    q.applyMatrix4(this.st[this.st.length - 1]);
    (this.b[k] ??= []).push(q); return this
  }
  /** 方块：底面中心在 (x, y, z)。ry 绕竖轴转，rz 在自己的平面里斜着 */
  box(w: number, h: number, d: number, x: number, y: number, z: number, c: string, k: MatKey = 'paint', ry = 0, rz = 0) {
    const g = new THREE.BoxGeometry(w, h, d); g.applyMatrix4(m4.makeRotationFromEuler(eu.set(0, ry, rz, 'YXZ'))); g.translate(x, y + h / 2, z); return this.add(k, g, c)
  }
  /** 圆柱：底面中心在 (x, y, z)，下半径 r，上半径 r2 */
  cyl(r: number, h: number, x: number, y: number, z: number, c: string, k: MatKey = 'paint', r2 = r, seg = 20) { const g = new THREE.CylinderGeometry(r2, r, h, seg); g.translate(x, y + h / 2, z); return this.add(k, g, c) }
  /** 车削件 */
  turn(p: RY[], x: number, y: number, z: number, c: string, k: MatKey = 'paint', segs = 24) { const g = lathe(p, { segs }); g.translate(x, y, z); return this.add(k, g, c) }
  /** 两点之间的一根杆 */
  rod(a: V3, b: V3, r: number, c: string, k: MatKey = 'paint', seg = 6) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r, r, d.length(), seg)
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); return this.add(k, g, c)
  }
  /** 两点之间的一条方廊（皮带廊、连廊） */
  beam(a: V3, b: V3, w: number, h: number, c: string, k: MatKey = 'paint') {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B), g = new THREE.BoxGeometry(w, h, L), o = new THREE.Object3D(); o.position.copy(A).add(B).multiplyScalar(0.5); o.lookAt(B); o.updateMatrix(); g.applyMatrix4(o.matrix); return this.add(k, g, c)
  }
  /** 弯管：经过这些点 */
  pipe(pts: V3[], r: number, c: string, k: MatKey = 'metal') { return this.add(k, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'catmullrom', 0.12), pts.length * 8, r, 8), c) }
  /** 四面有外墙贴图的一栋：floors 层、每层高由 h 决定；bay 是一个开间的宽。顶上是女儿墙和屋面 */
  bld(k: 'office' | 'resi' | 'shop', w: number, h: number, d: number, x: number, y: number, z: number, o: { wall?: string; roof?: string; floors: number; bay?: number; ry?: number; per?: number }) {
    const per = o.per ?? (k === 'office' ? 8 : k === 'shop' ? 3 : 4), bay = o.bay ?? 0.12, uy = o.floors / per, pos: number[] = [], uv: number[] = [], nor: number[] = []
    const side = (x0: number, z0: number, x1: number, z1: number, nx: number, nz: number, len: number) => {
      const u = Math.max(1, Math.round(len / bay)) / (k === 'shop' ? 4 : per)
      pos.push(x0, 0, z0, x1, 0, z1, x1, h, z1, x0, 0, z0, x1, h, z1, x0, h, z0); uv.push(0, 0, u, 0, u, uy, 0, 0, u, uy, 0, uy); for (let i = 0; i < 6; i++) nor.push(nx, 0, nz)
    }
    const a = w / 2, b = d / 2
    side(-a, b, a, b, 0, 1, w); side(a, -b, -a, -b, 0, -1, w); side(a, b, a, -b, 1, 0, d); side(-a, -b, -a, b, -1, 0, d)
    return this.at(x, y, z, o.ry ?? 0, q => {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
      q.add(k, g, o.wall ?? '#ffffff')
      const rc = o.roof ?? '#a9a7a2', t = Math.min(0.035, w * 0.06)
      q.box(w, 0.012, d, 0, h, 0, rc)
      q.box(w + 0.012, 0.045, t, 0, h, b - t / 2 + 0.006, '#d5d2cb').box(w + 0.012, 0.045, t, 0, h, -b + t / 2 - 0.006, '#d5d2cb').box(t, 0.045, d, a - t / 2 + 0.006, h, 0, '#d5d2cb').box(t, 0.045, d, -a + t / 2 - 0.006, h, 0, '#d5d2cb')
    })
  }
  /** 双坡屋顶的厂房：屋脊沿 x；墙和屋面都是压型钢板，檐下一条采光带 */
  shed(w: number, h: number, d: number, x: number, y: number, z: number, o: { wall?: string; roof?: string; rise?: number; ry?: number; light?: boolean; vent?: boolean; door?: number } = {}) {
    const rise = o.rise ?? d * 0.16, a = w / 2, b = d / 2, e = 0.04, s = 1.1
    return this.at(x, y, z, o.ry ?? 0, q => {
      const quad = (p: V3[], n: V3, u0: number, v0: number) => { const g = new THREE.BufferGeometry(), P = p.length === 4 ? [p[0], p[1], p[2], p[0], p[2], p[3]] : p; g.setAttribute('position', new THREE.Float32BufferAttribute(P.flat(), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.flatMap(() => n), 3)); const U = p.length === 4 ? [0, 0, u0, 0, u0, v0, 0, 0, u0, v0, 0, v0] : [0, 0, u0, 0, u0 / 2, v0]; g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); return g }
      const wc = o.wall ?? '#e6e8ea', rc = o.roof ?? '#8fa3b1'
      q.add('clad', quad([[-a, 0, b], [a, 0, b], [a, h, b], [-a, h, b]], [0, 0, 1], w * s, h * s), wc).add('clad', quad([[a, 0, -b], [-a, 0, -b], [-a, h, -b], [a, h, -b]], [0, 0, -1], w * s, h * s), wc)
      q.add('clad', quad([[a, 0, b], [a, 0, -b], [a, h, -b], [a, h, b]], [1, 0, 0], d * s, h * s), wc).add('clad', quad([[-a, 0, -b], [-a, 0, b], [-a, h, b], [-a, h, -b]], [-1, 0, 0], d * s, h * s), wc)
      q.add('clad', quad([[a, h, b], [a, h, -b], [a, h + rise, 0]], [1, 0, 0], d * s, rise * s), wc).add('clad', quad([[-a, h, -b], [-a, h, b], [-a, h + rise, 0]], [-1, 0, 0], d * s, rise * s), wc)
      const L = Math.hypot(b, rise), ny = b / L, nz = rise / L, k = (b + e) / b
      q.add('clad', quad([[-a - e, h + rise - rise * k, b + e], [a + e, h + rise - rise * k, b + e], [a + e, h + rise, 0], [-a - e, h + rise, 0]], [0, ny, nz], w * s, L * s), rc)
      q.add('clad', quad([[a + e, h + rise - rise * k, -b - e], [-a - e, h + rise - rise * k, -b - e], [-a - e, h + rise, 0], [a + e, h + rise, 0]], [0, ny, -nz], w * s, L * s), rc)
      q.box(w + 2 * e, 0.02, 0.05, 0, h + rise - 0.008, 0, '#cfd6db')
      q.box(w + 0.01, 0.05, d + 0.01, 0, 0, 0, '#8b8983')
      if (o.light !== false) { const n = Math.max(2, Math.round(w / 0.26)); for (let i = 0; i < n; i++) for (const sz of [1, -1]) q.box(w / n * 0.78, h * 0.16, 0.012, -a + (i + 0.5) * w / n, h * 0.7, sz * b, '#5f7786', 'office') }
      if (o.vent) { q.box(w * 0.86, 0.07, 0.17, 0, h + rise - 0.01, 0, '#b9c2c8', 'clad').box(w * 0.88, 0.018, 0.24, 0, h + rise + 0.06, 0, rc) }
      const nd = o.door ?? 2; for (let i = 0; i < nd; i++) { const dx = -a + (i + 0.5) * w / nd; q.box(0.2, Math.min(h * 0.5, 0.26), 0.016, dx, 0, b, '#51606b').box(0.24, 0.014, 0.1, dx, Math.min(h * 0.5, 0.26) + 0.01, b + 0.04, '#d8dcdf') }
    })
  }
  /** 烟囱：下粗上细，顶上两道红白色环，一圈检修平台 */
  stack(h: number, r: number, x: number, y: number, z: number, c = '#cfcac2') {
    this.turn([[r, 0], [r * 0.62, h], [r * 0.48, h], [r * 0.48, h - 0.05]], x, y, z, c)
    for (const t of [0.8, 0.9]) { const rr = r * (1 - 0.38 * t) + 0.004; this.cyl(rr + 0.003, h * 0.05, x, y + h * t, z, '#b8443a', 'paint', rr) }
    this.turn([[r * 0.72, 0], [r * 1.02, 0], [r * 1.02, 0.015], [r * 0.72, 0.015]], x, y + h * 0.74, z, '#6d7377'); return this
  }
  /** 立式储罐：拱顶，两道加强圈，一道盘梯 */
  tank(r: number, h: number, x: number, y: number, z: number, c = '#e4e5e2', k: MatKey = 'paint') {
    this.turn([[r, 0], [r, h], [r * 0.7, h + r * 0.2], [r * 0.3, h + r * 0.27], [0, h + r * 0.29]], x, y, z, c, k, 28)
    for (const t of [0.4, 0.97]) this.turn([[r, 0], [r + 0.012, 0], [r + 0.012, 0.014], [r, 0.014]], x, y + h * t, z, '#b5b7b4')
    const n = 14; for (let i = 0; i < n; i++) { const a = i / n * 2.4 + 0.3; this.box(0.05, 0.008, 0.03, x + Math.cos(a) * (r + 0.02), y + h * (i + 0.5) / n, z + Math.sin(a) * (r + 0.02), '#8a8f92', 'paint', -a) }
    return this
  }
  /** 一棵树：几团叶子叠在一起 */
  tree(x: number, y: number, z: number, s: number, c = '#4f7238') {
    this.cyl(0.018 * s, 0.1 * s, x, y, z, '#6b5138', 'paint', 0.012 * s, 6)
    for (let i = 0; i < 4; i++) { const g = blob(i + 3).clone(), a = i * 2.2 + x * 9; g.scale(0.085 * s, 0.08 * s, 0.085 * s); g.translate(x + (i ? Math.cos(a) * 0.05 * s : 0), y + (0.16 + (i === 0 ? 0.06 : 0.015 * i)) * s, z + (i ? Math.sin(a) * 0.05 * s : 0)); this.add('leaf', shadeY(g, c, y + 0.08 * s, y + 0.3 * s)) }
    return this
  }
  done(): Parts { const o: Parts = {}; for (const [k, v] of Object.entries(this.b)) { o[k as MatKey] = mergeGeometries(v!); v!.forEach(g => g.dispose()) } return o }
}
/** 一团有凹凸的叶子（单位大小），共用 */
const blobs = new Map<number, THREE.BufferGeometry>()
export function blob(seed = 1) {
  const hit = blobs.get(seed); if (hit) return hit
  const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position, v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = Math.sin(v.x * 4.1 + seed) * Math.sin(v.y * 4.7 + seed * 2.3) * Math.sin(v.z * 4.3 + seed * 1.7), m = Math.sin(v.x * 9 + seed * 3) * Math.sin(v.z * 8.3 + v.y * 7); v.multiplyScalar(1 + 0.24 * n + 0.12 * m); p.setXYZ(i, v.x, v.y, v.z); g.attributes.normal.setXYZ(i, v.x, v.y, v.z) }
  g.attributes.normal.needsUpdate = true; g.normalizeNormals(); blobs.set(seed, g); return g
}
/** 下暗上亮地刷颜色 */
export function shadeY(g: THREE.BufferGeometry, c: string, y0: number, y1: number) {
  col.set(c); const p = g.attributes.position, a = new Float32Array(p.count * 3)
  for (let i = 0; i < p.count; i++) { const k = 0.55 + 0.6 * Math.min(1, Math.max(0, (p.getY(i) - y0) / (y1 - y0))); a[i * 3] = col.r * k; a[i * 3 + 1] = col.g * k; a[i * 3 + 2] = col.b * k }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g
}

/** 把合并好的一件模型画出来 */
export function Model({ parts, shadow = true, children, ...rest }: { parts: Parts | null; shadow?: boolean; children?: ReactNode } & Omit<React.JSX.IntrinsicElements['group'], 'children'>) {
  if (!parts) return null
  return <group {...rest}>{(Object.keys(parts) as MatKey[]).map(k => <mesh key={k} geometry={parts[k]} material={mat(k)} castShadow={shadow && k !== 'glass' && k !== 'glow'} receiveShadow={k !== 'glow'} />)}{children}</group>
}
/** 排队搭一件模型：fn 往 Kit 里放东西，可以用 yield 分段 */
export const useKit = (key: string, fn: (k: Kit) => Generator<void, void> | void, prio = 5) => useJob<Parts>(`kit:${key}`, function* () { const k = new Kit(), r = fn(k); if (r) yield* r; yield; return k.done() }, prio)

/** 许多个一样的小东西：位置、缩放、转向、颜色 */
export interface Inst { p: V3; s: number | V3; ry?: number; c?: string | THREE.Color }
export function Many({ geo, list, material, shadow = true, children }: { geo: THREE.BufferGeometry; list: Inst[]; material?: THREE.Material; shadow?: boolean; children?: ReactNode }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const m = ref.current; if (!m) return
    const o = new THREE.Object3D(), c = new THREE.Color()
    list.forEach((t, i) => { o.position.set(...t.p); o.rotation.set(0, t.ry ?? 0, 0); if (typeof t.s === 'number') o.scale.setScalar(t.s); else o.scale.set(...t.s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (t.c !== undefined) m.setColorAt(i, typeof t.c === 'string' ? c.set(t.c) : t.c) })
    m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; m.computeBoundingSphere()
  }, [list])
  if (!list.length) return null
  return <instancedMesh key={list.length} ref={ref} args={[geo, material, list.length]} castShadow={shadow} receiveShadow>{children}</instancedMesh>
}

/** 从地里“长”出来：show 变真时由小变大，变假时缩回去 */
export function Grow({ show, speed = 5, children, ...rest }: { show: boolean; speed?: number; children: ReactNode } & React.JSX.IntrinsicElements['group']) {
  const ref = useRef<THREE.Group>(null), k = useRef(show ? 1 : 0)
  useFrame((_, dt) => {
    const g = ref.current; if (!g) return
    const to = show ? 1 : 0; k.current += (to - k.current) * (1 - Math.exp(-Math.min(dt, 1 / 30) * speed)); if (Math.abs(to - k.current) < 0.002) k.current = to
    g.visible = k.current > 0.004; g.scale.set(0.7 + 0.3 * k.current, Math.max(0.001, k.current), 0.7 + 0.3 * k.current)
  })
  useEffect(() => { if (ref.current) { ref.current.visible = k.current > 0.004; ref.current.scale.set(1, Math.max(0.001, k.current), 1) } }, [])
  return <group {...rest}><group ref={ref}>{children}</group></group>
}
/** 固定的随机数列 */
export const rng = (seed: number) => { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647 }
export const useSeeded = <T,>(fn: () => T, deps: unknown[] = []) => useMemo(fn, deps)   // eslint-disable-line react-hooks/exhaustive-deps
