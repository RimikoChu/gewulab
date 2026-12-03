// 地里和水里的植物：小麦（能长高、抽穗、变黄、倒伏）、大豆（三出复叶、豆荚）、根系和根瘤、芦苇和香蒲、沉水的苦草。
// 每一种都先做一株的模型（薄而有弧度的叶片、带顶点色），再实例化成片。高 1 个单位左右的模型，用的时候再放大。
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { fuse, leafGeo, place, rng, tube, type V3 } from './kit'
import { once } from './land'

/** 一片披着的窄长叶（麦、苇）：从原点往上长再弯下去 */
function strap(len: number, wid: number, lean: number, droop: number, c0: string, c1: string, nu = 7) {
  const g = leafGeo({ len, wid, basePow: 0.3, tipPow: 0.8, curl: droop, fold: 0.45, base: c0, tip: c1, back: c0, nu, nv: 1 })
  g.rotateX(-Math.PI / 2 + lean); return g
}

// ---------- 小麦 ----------
/** 绿时和熟时两套颜色、麦穗长出来多少、倒伏多少，都在着色器里按参数变：同一个模型从返青一直用到收割 */
const pack = (green: THREE.BufferGeometry[], ripe: THREE.BufferGeometry[], ear: (V3 | null)[]) => {
  const a = fuse(green), b = fuse(ripe)
  a.setAttribute('colorB', b.attributes.color)
  const piv = new Float32Array(a.attributes.position.count * 4); let k = 0
  green.forEach((g, i) => { const n = g.index ? g.index.count : g.attributes.position.count, e = ear[i]; for (let j = 0; j < n; j++) { piv.set(e ? [e[0], e[1], e[2], 1] : [0, 0, 0, 0], k * 4); k++ } })
  a.setAttribute('piv', new THREE.BufferAttribute(piv, 4)); a.deleteAttribute('uv')
  return a
}
/** 一丛小麦，高 1（到穗顶）。tillers 分蘖数，fine 近看用的细一些 */
export function wheatGeo(seed: number, tillers = 5, fine = false, lite = false) {
  const r = rng(seed), G: THREE.BufferGeometry[] = [], R: THREE.BufferGeometry[] = [], E: (V3 | null)[] = []
  const add = (mk: (c0: string, c1: string) => THREE.BufferGeometry, g: [string, string], y: [string, string], e: V3 | null = null) => { G.push(mk(...g)); R.push(mk(...y)); E.push(e) }
  for (let t = 0; t < tillers; t++) {
    const a = t / tillers * 6.28 + r(), d = 0.018 + r() * 0.03, H = 0.74 + r() * 0.1, lx = Math.cos(a) * (0.05 + r() * 0.05), lz = Math.sin(a) * (0.05 + r() * 0.05), x = Math.cos(a) * d, z = Math.sin(a) * d
    const top: V3 = [x + lx, H, z + lz]
    add((c0, c1) => tube([[x, 0, z], [x + lx * 0.4, H * 0.5, z + lz * 0.4], top], 0.0062, 0.0042, c0, c1, fine ? 6 : 3, fine ? 8 : 3), ['#5f8a3c', '#86ab50'], ['#c9a24e', '#dcb862'])
    for (let k = 0; k < (fine ? 4 : 3); k++) {
      const u = 0.1 + k * 0.23 + r() * 0.05, yaw = a + k * 2.6 + r() * 0.8, L = 0.26 + r() * 0.12, w = 0.017 + r() * 0.006, lean = 0.35 + r() * 0.4, dr = 0.5 + r() * 0.5
      add((c0, c1) => place(strap(L, w, lean, dr, c0, c1, fine ? 9 : 4), [x + lx * u, H * u, z + lz * u], yaw), ['#4d7c2c', '#86ac48'], ['#b58f42', '#d8b566'])
    }
    // 麦穗：两排小穗错开，每个小穗上一根芒
    const n = fine ? 18 : lite ? 5 : 8, EL = 0.15, yaw = r() * 3
    for (let k = 0; k < n; k++) {
      const u = k / (n - 1), s = k % 2 ? 1 : -1, w = 0.0115 * (0.75 + 0.5 * Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.12)))
      add((c0, c1) => { const g = new THREE.SphereGeometry(1, fine ? 8 : lite ? 4 : 5, fine ? 6 : lite ? 3 : 4); g.scale(w * (lite ? 1.25 : 1), w * (lite ? 2.9 : 1.9), w * (lite ? 1.1 : 0.85)); const q = tubeColor(g, c0, c1); return place(q, [top[0] + Math.cos(yaw) * s * w * 0.7, H + u * EL, top[2] + Math.sin(yaw) * s * w * 0.7], 0, 0, 1, -s * 0.3) }, ['#7fa64c', '#a9c468'], ['#c9963c', '#e8c374'], top)
      if (fine || k % 2) add((c0, c1) => tube([[0, 0, 0], [s * 0.012, 0.05, 0], [s * 0.022, 0.1 - u * 0.02, 0]], 0.0011, 0.0005, c0, c1, 3, 3).applyMatrix4(new THREE.Matrix4().makeRotationY(-yaw)).translate(top[0] + Math.cos(yaw) * s * w, H + u * EL + 0.012, top[2] + Math.sin(yaw) * s * w), ['#93b25c', '#c3d488'], ['#d8b05c', '#f0d998'], top)
    }
  }
  return pack(G, R, E)
}
function tubeColor(g: THREE.BufferGeometry, c0: string, c1: string) { const a = new THREE.Color(c0), b = new THREE.Color(c1), c = new THREE.Color(), p = g.attributes.position, o = new Float32Array(p.count * 3); g.computeBoundingBox(); const y0 = g.boundingBox!.min.y, h = g.boundingBox!.max.y - y0; for (let i = 0; i < p.count; i++) { c.copy(a).lerp(b, (p.getY(i) - y0) / h); o.set([c.r, c.g, c.b], i * 3) } g.setAttribute('color', new THREE.BufferAttribute(o, 3)); return g }
export const WHEAT = once(() => [1, 2, 3, 4].map(s => wheatGeo(s * 17, 5)))
/** 试验田、河谷里成片用的：更省 */
export const WHEAT_LITE = once(() => [1, 2, 3].map(s => wheatGeo(s * 13, 4, false, true)))
export const WHEAT_FINE = once(() => [1, 2].map(s => wheatGeo(s * 23, 6, true)))

/** 庄稼现在的样子：h 高矮（1 是正常成熟时），ripe 0 绿 1 黄，ear 穗长出来多少，bend 倒伏多少（弧度），tone 叶色（乘上去），cut 割掉多少（从前往后） */
export interface Look { h: number; ripe?: number; ear?: number; bend?: number; tone?: string; cut?: number; wind?: number }
export function useCropMat() {
  const u = useMemo(() => ({ uRipe: { value: 0 }, uEar: { value: 0 }, uBend: { value: 0 }, uH: { value: 1 }, uT: { value: 0 }, uWind: { value: 1 }, uCut: { value: 0 }, uZ: { value: new THREE.Vector2(0, -6) } }), [])
  const mat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, side: THREE.DoubleSide, envMapIntensity: 0.6 })
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u)
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec3 colorB; attribute vec4 piv; uniform float uRipe, uEar, uBend, uH, uT, uWind, uCut; uniform vec2 uZ;`)
        .replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb = mix(color, colorB, uRipe);\n#ifdef USE_INSTANCING_COLOR\nvColor.rgb *= instanceColor.rgb;\n#endif')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
if (piv.w > 0.5) transformed = mix(piv.xyz, transformed, uEar);
vec4 w0 = vec4(0.0);
#ifdef USE_INSTANCING
w0 = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
#endif
float rr = fract(sin(dot(w0.xz, vec2(12.99, 78.23))) * 43758.5);
transformed.y *= uH;
float sw = (sin(uT * 1.5 + w0.x * 0.5 + w0.z * 0.4) * 0.6 + sin(uT * 2.6 + w0.x * 1.9) * 0.3) * 0.035 * uWind * transformed.y;
float bb = uBend * (0.75 + 0.4 * rr) * smoothstep(0.05, 0.7, transformed.y + 0.15);
float yy = transformed.y;
transformed.x += sw + sin(bb) * yy; transformed.y = cos(bb) * yy; transformed.z += sw * 0.5 + (rr - 0.5) * sin(bb) * yy * 0.8;
float row = (uZ.x - w0.z) / (uZ.x - uZ.y);
if (uCut > 0.0 && row < uCut) transformed.y = min(transformed.y, 0.13 + 0.03 * rr);`)
    }
    return m
  }, [u])
  useFrame(({ clock }) => { u.uT.value = clock.elapsedTime })
  return { mat, u }
}
/** 一片庄稼：spots 是 [x, z, 大小, 朝向]。大小乘 look.h */
export function Crop({ geos, spots, look, shadow = true, y = 0, z = [0, -6] }: { geos: THREE.BufferGeometry[]; spots: [number, number, number, number][]; look: Look; shadow?: boolean; y?: number; z?: [number, number] }) {
  const { mat, u } = useCropMat()
  u.uRipe.value = look.ripe ?? 0; u.uEar.value = look.ear ?? 1; u.uBend.value = look.bend ?? 0; u.uH.value = look.h; u.uWind.value = look.wind ?? 1; u.uCut.value = look.cut ?? 0; u.uZ.value.set(z[0], z[1]); mat.color.set(look.tone ?? '#ffffff')
  const groups = useMemo(() => geos.map((_, k) => spots.filter((_s, i) => i % geos.length === k)), [geos, spots])
  return <>{groups.map((g, k) => <CropIM key={k} geo={geos[k]} spots={g} mat={mat} y={y} shadow={shadow} />)}</>
}
function CropIM({ geo, spots, mat, y, shadow }: { geo: THREE.BufferGeometry; spots: [number, number, number, number][]; mat: THREE.Material; y: number; shadow: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  useEffect(() => {
    const m = ref.current; if (!m) return
    const o = new THREE.Object3D(), c = new THREE.Color(), r = rng(spots.length + 11)
    spots.forEach(([x, z, s, yaw], i) => { o.position.set(x, y, z); o.rotation.set(0, yaw, 0); o.scale.setScalar(s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); const v = 0.86 + r() * 0.24; c.setRGB(v * (0.97 + r() * 0.08), v, v * 0.96); m.setColorAt(i, c) })
    m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true
  }, [spots, geo, y])
  return <instancedMesh ref={ref} args={[geo, mat, spots.length]} castShadow={shadow} receiveShadow frustumCulled={false} />
}
/** 成行地种：x0..x1、z0..z1，行距 gap，株距 step，大小 s */
export function rows(x0: number, x1: number, z0: number, z1: number, gap: number, step: number, s: number, seed = 5, yaw = 0.7) {
  const r = rng(seed), out: [number, number, number, number][] = []
  for (let z = z0; z >= z1; z -= gap) for (let x = x0; x <= x1; x += step) out.push([x + (r() - 0.5) * step * 0.6, z + (r() - 0.5) * gap * 0.35, s * (0.9 + r() * 0.2), (r() - 0.5) * 2 * yaw])
  return out
}

// ---------- 大豆 ----------
/** 一株大豆，高 1：主茎上一节节互生的三出复叶，叶腋里几簇豆荚 */
export function soyGeo(seed: number, nodes = 10, fine = false) {
  const r = rng(seed), L: THREE.BufferGeometry[] = [], H = 0.86
  const px = (u: number) => 0.02 * Math.sin(u * 5 + seed), stem: V3[] = [0, 0.3, 0.6, 1].map(u => [px(u), u * H, 0] as V3)
  L.push(tube(stem, 0.014, 0.006, '#7a8a4c', '#7fa04c', fine ? 10 : 5, fine ? 18 : 8))
  for (let k = 0; k < nodes; k++) {
    const u = 0.1 + k / nodes * 0.88, a = k * 2.5 + r() * 0.7, pl = (0.2 + r() * 0.06) * (1 - 0.45 * u), up = 0.5 + 0.35 * u + r() * 0.2, b: V3 = [px(u), u * H, 0]
    const e: V3 = [b[0] + Math.cos(a) * Math.cos(up) * pl, b[1] + Math.sin(up) * pl, b[2] + Math.sin(a) * Math.cos(up) * pl]
    L.push(tube([b, [(b[0] + e[0]) / 2, (b[1] + e[1]) / 2 + 0.012, (b[2] + e[2]) / 2], e], 0.0048, 0.003, '#83a04c', '#8fb056', fine ? 6 : 3, 5))
    const s = (0.19 - 0.06 * u) * (0.9 + r() * 0.25), yaw = Math.PI / 2 - a
    for (const [da, dp, k2] of [[0, 0.1, 1.08], [1.35, 0.15, 0.92], [-1.35, 0.15, 0.92]] as const) {
      const g = leafGeo({ len: s * k2, wid: s * 0.74 * k2, basePow: 0.62, tipPow: 0.85, curl: 0.2 + r() * 0.25, fold: 0.22 + r() * 0.2, wave: 0.02, base: '#3f6c28', tip: r() < 0.3 ? '#7ba046' : '#5e8d38', back: '#86a866', nu: fine ? 10 : 4, nv: fine ? 3 : 1 })
      L.push(place(g, e, yaw + da, dp + (r() - 0.5) * 0.4, 1, (r() - 0.5) * 0.3))
    }
    if (k > 0 && k < nodes - 2) for (let p = 0; p < (fine ? 3 : 1); p++) { const pa = a + 1 + p * 0.9, q: V3 = [b[0] + Math.cos(pa) * 0.012, b[1], Math.sin(pa) * 0.012], l = 0.075; L.push(tube([q, [q[0] + Math.cos(pa) * 0.03, q[1] - l * 0.3, q[2] + Math.sin(pa) * 0.03], [q[0] + Math.cos(pa) * 0.042, q[1] - l, q[2] + Math.sin(pa) * 0.042]], 0.0085, 0.004, '#8aa850', '#a3b662', fine ? 8 : 4, fine ? 10 : 4)) }
  }
  return fuse(L)
}
export const SOY = once(() => [3, 5, 8].map(s => soyGeo(s, 8)))

// ---------- 根 ----------
/** 一条根：从 a 往 dir 走，弯弯曲曲，越走越细；贴在剖面上（z 在 0 附近） */
function rootPath(r: () => number, a: V3, ang: number, len: number, n = 7, wob = 0.5): V3[] { const p: V3[] = [a]; let x = a[0], y = a[1], t = ang; for (let i = 0; i < n; i++) { t += (r() - 0.5) * wob; x += Math.cos(t) * len / n; y += Math.sin(t) * len / n; p.push([x, y, a[2] + (r() - 0.5) * 0.06]) } return p }
/** 直根系（大豆）：一条主根、许多侧根，根上的根瘤长在哪里。D 是根深 */
export function tapRoot(seed: number, D: number) {
  const r = rng(seed), g: THREE.BufferGeometry[] = [], nod: { p: V3; s: number }[] = [], main = rootPath(r, [0, 0.05, 0.1], -Math.PI / 2, D, 9, 0.22)
  g.push(tube(main, D * 0.026, D * 0.005, '#c9a674', '#d9c49a', 10, 40))
  const C = new THREE.CatmullRomCurve3(main.map(p => new THREE.Vector3(...p)))
  for (let i = 0; i < 24; i++) {
    const u = 0.03 + i / 24 * 0.85, b = C.getPointAt(u), s = i % 2 ? 1 : -1, len = D * (0.62 - 0.4 * u) * (0.7 + r() * 0.5), path = rootPath(r, [b.x, b.y, b.z], s > 0 ? -0.3 - r() * 0.45 : Math.PI + 0.3 + r() * 0.45, len, 8, 0.6)
    g.push(tube(path, D * 0.009 * (1.1 - u * 0.5), D * 0.0018, '#cdb083', '#e0cda6', 6, 24))
    const q = new THREE.CatmullRomCurve3(path.map(p => new THREE.Vector3(...p)))
    for (let k = 0; k < 4; k++) { const v = q.getPointAt(0.25 + r() * 0.65); g.push(tube(rootPath(r, [v.x, v.y, v.z], -Math.PI / 2 + (r() - 0.5) * 2.4, len * 0.28, 4, 0.8), D * 0.003, D * 0.001, '#d6bf93', '#e6d6b4', 4, 8)) }
    if (u < 0.62) for (let k = 0; k < 5; k++) { if (r() < 0.5) continue; const v = q.getPointAt(0.04 + Math.pow(r(), 1.3) * 0.6); nod.push({ p: [v.x + (r() - 0.5) * 0.04, v.y - D * 0.012, v.z + D * 0.014], s: D * (0.015 + r() * r() * 0.022) }) }
  }
  return { geo: fuse(g), nod }
}
/** 须根系（小麦）：十几条差不多粗细的根从一处散开 */
export function fibrousRoot(seed: number, D: number, n = 13, spread = 1.9) {
  const r = rng(seed), g: THREE.BufferGeometry[] = []
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (i / (n - 1) - 0.5) * spread + (r() - 0.5) * 0.15, len = D * (0.6 + r() * 0.45), path = rootPath(r, [(i / (n - 1) - 0.5) * D * 0.05, 0.02, 0.07 + r() * 0.05], a, len, 8, 0.4)
    g.push(tube(path, D * 0.0062, D * 0.0018, '#d8c49a', '#eadcc0', 6, 22))
    const q = new THREE.CatmullRomCurve3(path.map(p => new THREE.Vector3(...p)))
    for (let k = 0; k < 7; k++) { const v = q.getPointAt(0.15 + r() * 0.8); g.push(tube(rootPath(r, [v.x, v.y, v.z], -Math.PI / 2 + (r() - 0.5) * 2.6, len * 0.16, 4, 0.8), D * 0.0024, D * 0.0008, '#dccba6', '#efe4cb', 4, 6)) }
  }
  return fuse(g)
}

// ---------- 湿地和水里的植物 ----------
/** 芦苇：高 1，细长的秆，两列披针形的叶，顶上一蓬花序 */
export function reedGeo(seed: number, plume = true) {
  const r = rng(seed), g: THREE.BufferGeometry[] = [], lx = (r() - 0.5) * 0.06
  g.push(tube([[0, 0, 0], [lx * 0.4, 0.5, 0], [lx, 0.9, 0]], 0.0052, 0.0026, '#8f9a55', '#a3ad62', 5, 6))
  for (let k = 0; k < 9; k++) { const u = 0.14 + k * 0.083, s = k % 2 ? 1 : -1; g.push(place(strap(0.2 + r() * 0.1, 0.014, 0.55 + r() * 0.3, 0.35 + r() * 0.4, '#58813a', '#96b057', 5), [lx * u, u * 0.9, 0], s * Math.PI / 2 + (r() - 0.5) * 0.9)) }
  if (plume) for (let k = 0; k < 16; k++) { const a = r() * 6.28, L = 0.06 + r() * 0.06; g.push(tube([[lx, 0.88 + r() * 0.04, 0], [lx + Math.cos(a) * L * 0.4, 0.93 + r() * 0.04, Math.sin(a) * L * 0.4], [lx + Math.cos(a) * L * 0.7 + 0.015, 0.96 + r() * 0.04, Math.sin(a) * L * 0.7]], 0.0035, 0.001, '#9c8062', '#c9b190', 3, 3)) }
  return fuse(g)
}
/** 香蒲：一丛直立的带状叶，中间一根顶着棕色的蒲棒 */
export function cattailGeo(seed: number) {
  const r = rng(seed), g: THREE.BufferGeometry[] = []
  for (let k = 0; k < 8; k++) g.push(place(strap(0.75 + r() * 0.2, 0.017, 0.06 + r() * 0.12, 0.05 + r() * 0.12, '#4d7a34', '#8fae58', 7), [(r() - 0.5) * 0.03, 0, (r() - 0.5) * 0.03], r() * 6.28))
  g.push(tube([[0, 0, 0], [0.01, 0.5, 0], [0.015, 0.94, 0]], 0.0055, 0.003, '#7c9a4c', '#9aa85c', 6, 6))
  const b = new THREE.CapsuleGeometry(0.015, 0.11, 6, 12); b.translate(0.013, 0.8, 0); g.push(tubeColor(b, '#5a3820', '#7a4e2c'))
  return fuse(g)
}
/** 苦草：一丛柔软的长带子，在水里飘 */
export function eelGeo(seed: number) {
  const r = rng(seed), g: THREE.BufferGeometry[] = []
  for (let k = 0; k < 11; k++) { const s = strap(0.6 + r() * 0.4, 0.02, 0.04 + r() * 0.2, (r() - 0.3) * 0.35, '#3c6a34', '#86b060', 10); g.push(place(s, [(r() - 0.5) * 0.08, 0, (r() - 0.5) * 0.08], r() * 6.28)) }
  return fuse(g)
}
export const REEDS = once(() => [reedGeo(3), reedGeo(9), reedGeo(14, false), reedGeo(21)]), CATTAILS = once(() => [cattailGeo(2), cattailGeo(7)]), EELS = once(() => [eelGeo(1), eelGeo(5), eelGeo(9)])
/** 田埂、湖边的草丛 */
export function tuftGeo(seed: number, n = 16) { const r = rng(seed), g: THREE.BufferGeometry[] = []; for (let i = 0; i < n; i++) g.push(place(strap(0.55 + r() * 0.45, 0.03, 0.15 + r() * 0.5, 0.3 + r() * 0.5, '#476628', r() < 0.3 ? '#b3a862' : '#86a24c', 4), [(r() - 0.5) * 0.22, 0, (r() - 0.5) * 0.22], r() * 6.28)); return fuse(g) }
export const TUFTS = once(() => [tuftGeo(1), tuftGeo(2), tuftGeo(3)])
