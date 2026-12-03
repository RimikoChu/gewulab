// 室外用的自然物：石头、木头、带叶子的树枝、洞壁。形状都用噪声算出来，不用方块圆球凑。
import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { fbm, rng, sm, vn, type V3 } from './geo'
import { GLSL } from './rock'

/** 一块石头：球面削出棱角，再加小起伏 */
export function makeStone(seed: number, detail = 14, flat = 0.75) {
  const r = rng(seed * 7919 + 17), g = mergeVertices(new THREE.IcosahedronGeometry(1, detail).deleteAttribute('uv').deleteAttribute('normal')), p = g.attributes.position, v = new THREE.Vector3(), col = new Float32Array(p.count * 3)
  const cuts = Array.from({ length: 12 }, () => ({ n: new THREE.Vector3(r() - 0.5, (r() - 0.5) * 0.9, r() - 0.5).normalize(), d: 0.64 + r() * 0.24 }))
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); let q = 1
    for (const c of cuts) { const k = v.dot(c.n); if (k > 0.01) { const d = c.d / k, h = Math.max(0, Math.min(1, 0.5 + (q - d) / 0.14)); q = q * (1 - h) + d * h - 0.06 * h * (1 - h) } }
    q *= 1 + 0.07 * (fbm(v.x * 4 + seed, v.y * 4 + v.z * 3, 4) - 0.5); p.setXYZ(i, v.x * q, v.y * q * flat, v.z * q)
    const k = 0.72 + 0.5 * fbm(v.x * 5 + v.z * 3 + seed, v.y * 6, 4); col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = k
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); return g
}
/** 一段木头：沿 x 躺着，树皮有纵向的沟，两头是断面 */
export function makeLog(len: number, r: number, seed: number, rough = 1) {
  const NA = 90, NL = 80, pos: number[] = [], col: number[] = [], idx: number[] = [], W = NA + 1
  for (let j = -6; j <= NL + 6; j++) for (let i = 0; i <= NA; i++) {
    const a = i / NA * Math.PI * 2, end = j < 0 ? (j + 6) / 6 : j > NL ? (NL + 6 - j) / 6 : 1, t = Math.min(1, Math.max(0, j / NL)), x = (t - 0.5) * len, ca = Math.cos(a), sa = Math.sin(a)
    const bark = fbm(ca * 3.2 + seed, sa * 3.2 + x * 0.9 / r * 0.12, 3), gr = Math.abs(vn(ca * 7 + 20, sa * 7 + x * 0.6) - 0.5) * 2, rr = r * (1 + 0.16 * (bark - 0.5) * rough - 0.09 * (1 - gr) ** 3 * rough + 0.06 * Math.sin(x * 2.1 + seed)) * (j < 0 || j > NL ? end : 1)
    pos.push(x + (j < 0 || j > NL ? 0.03 * r * Math.sin(end * 60) + (j < 0 ? -1 : 1) * 0.25 * r * (vn(ca * 2 * end + seed, sa * 2 * end) - 0.5) : 0), rr * sa, rr * ca)
    const ring = j < 0 || j > NL ? 0.9 + 0.35 * Math.sin(end * 70 + bark * 4) : 0.45 + 0.55 * gr * bark * 1.5; col.push(ring, ring, ring)
  }
  for (let j = 0; j < NL + 12; j++) for (let i = 0; i < NA; i++) { const a = j * W + i; idx.push(a, a + W, a + 1, a + 1, a + W, a + W + 1) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g
}
/** 一片叶子：沿主脉折一点、叶尖垂一点的薄片，根在原点，朝 +y 长 */
export function makeLeaf() {
  const N = 8, pos: number[] = [], col: number[] = [], idx: number[] = []
  for (let j = 0; j <= N; j++) { const t = j / N, w = 0.3 * Math.sin(Math.PI * t ** 0.75) ** 0.9; for (let i = -2; i <= 2; i++) { const u = i / 2; pos.push(u * w, t, 0.18 * Math.abs(u) * w * 2 - 0.22 * t * t); const k = (i === 0 ? 1.2 : 0.9) * (0.85 + 0.25 * t); col.push(k, k, k) } }
  for (let j = 0; j < N; j++) for (let i = 0; i < 4; i++) { const a = j * 5 + i; idx.push(a, a + 1, a + 5, a + 1, a + 6, a + 5) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g
}
/** 一棵树（或一根枝）：从 base 朝 dir 长出去，分几级枝，末梢长满叶子 */
export function Tree({ base, dir, len, r, seed = 1, depth = 4, leaf = 0.16, green = ['#5f7a34', '#78903f', '#4d6a2c', '#8c9a48'], per = 12, spread = 0.75 }: { base: V3; dir: V3; len: number; r: number; seed?: number; depth?: number; leaf?: number; green?: string[]; per?: number; spread?: number }) {
  const { wood, leaves } = useMemo(() => {
    const q = rng(seed * 131 + 7), gs: THREE.BufferGeometry[] = [], ls: { p: THREE.Vector3; d: THREE.Vector3; s: number }[] = []
    const grow = (p: THREE.Vector3, d: THREE.Vector3, l: number, rr: number, k: number) => {
      const pts = [p.clone()], dd = d.clone(); for (let i = 0; i < 5; i++) { dd.add(new THREE.Vector3(q() - 0.5, (q() - 0.42) * 0.8, q() - 0.5).multiplyScalar(0.28)).normalize(); pts.push(pts[i].clone().addScaledVector(dd, l / 5)) }
      const c = new THREE.CatmullRomCurve3(pts), g = new THREE.TubeGeometry(c, 14, 1, k > 2 ? 12 : 7), P = g.attributes.position, rings = P.count / 15
      for (let i = 0; i < P.count; i++) { const t = Math.floor(i / rings) / 14, o = c.getPointAt(t), R = rr * (1 - 0.42 * t) * (0.9 + 0.2 * vn(i * 0.7, t * 9)); P.setXYZ(i, o.x + (P.getX(i) - o.x) * R, o.y + (P.getY(i) - o.y) * R, o.z + (P.getZ(i) - o.z) * R) }
      gs.push(g)
      if (k <= 1) for (let i = 0; i < per; i++) { const t = 0.15 + 0.85 * q(), o = c.getPointAt(t), w = new THREE.Vector3(q() - 0.5, q() - 0.35, q() - 0.5).normalize().multiplyScalar(0.8).add(dd).normalize(); ls.push({ p: o, d: w, s: leaf * (0.7 + 0.6 * q()) }) }
      if (k === 0) return
      const n = 3 + (q() < 0.5 ? 1 : 0); for (let i = 0; i < n; i++) { const t = 0.35 + 0.65 * (i + 0.6) / n, o = c.getPointAt(Math.min(1, t)), w = dd.clone().add(new THREE.Vector3(q() - 0.5, q() * 0.7 - 0.2, q() - 0.5).multiplyScalar(2 * spread)).normalize(); grow(o, w, l * (0.5 + 0.2 * q()), rr * 0.5, k - 1) }
    }
    grow(new THREE.Vector3(...base), new THREE.Vector3(...dir).normalize(), len, r, depth)
    const wood = mergeGeometries(gs); wood.computeVertexNormals(); return { wood, leaves: ls }
  }, [seed])   // eslint-disable-line react-hooks/exhaustive-deps
  const ref = useRef<THREE.InstancedMesh>(null), lg = useMemo(makeLeaf, [])
  useLayoutEffect(() => { const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Quaternion(), c = new THREE.Color(), r = rng(9), up = new THREE.Vector3(0, 1, 0); leaves.forEach((l, i) => { q.setFromUnitVectors(up, l.d).multiply(s.setFromAxisAngle(up, r() * 6.28)); ref.current!.setMatrixAt(i, m.compose(l.p, q, new THREE.Vector3(l.s, l.s, l.s))); ref.current!.setColorAt(i, c.set(green[Math.floor(r() * green.length)]).multiplyScalar(0.8 + 0.4 * r())) }); ref.current!.instanceMatrix.needsUpdate = true; ref.current!.instanceColor!.needsUpdate = true; ref.current!.computeBoundingSphere() }, [leaves])   // eslint-disable-line react-hooks/exhaustive-deps
  return <><mesh geometry={wood} castShadow receiveShadow><meshStandardMaterial color="#6b5846" roughness={0.95} /></mesh><instancedMesh ref={ref} args={[lg, undefined, leaves.length]} castShadow receiveShadow><meshStandardMaterial vertexColors side={THREE.DoubleSide} roughness={0.7} /></instancedMesh></>
}
/** 一大把小石子：x、y、z、大小 */
export function Pebbles({ at, color }: { at: [number, number, number, number][]; color: string }) {
  const g = useMemo(() => makeStone(57, 4), []), ref = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => { const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color(), r = rng(13); at.forEach(([x, y, z, s], i) => { ref.current!.setMatrixAt(i, m.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(r() * 0.6, r() * 6.28, r() * 0.6)), new THREE.Vector3(s * (0.8 + 0.6 * r()), s * 0.9, s))); ref.current!.setColorAt(i, c.set(color).multiplyScalar(0.6 + 0.7 * r())) }); ref.current!.instanceMatrix.needsUpdate = true; ref.current!.instanceColor!.needsUpdate = true; ref.current!.computeBoundingSphere() }, [at, color])
  return <instancedMesh ref={ref} args={[g, undefined, at.length]} castShadow receiveShadow><meshStandardMaterial vertexColors roughness={0.95} /></instancedMesh>
}
/** 洞壁、崖台一类的粗糙岩面：层理、裂纹、顶上的烟熏色。坐标按米 */
export function caveMaterial(soot = 1) {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.95, side: THREE.DoubleSide })
  mat.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vM;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvM = position;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vM;\n${GLSL}`).replace('#include <color_fragment>', /* glsl */`
float n = fb3(vM * 0.9), g = vn3(vM * 9.0), w = vM.y * 2.1 + 0.5 * n + 0.1 * vM.x, b = beds(w), b2 = beds(w * 4.3), pb = vn3(vM * vec3(4.0, 6.5, 4.0));
vec3 col = mix(C(134.0, 112.0, 82.0), C(184.0, 162.0, 124.0), 0.25 * b + 0.2 * b2 + 0.55 * n); col = mix(col, C(122.0, 106.0, 90.0), 0.45 * smoothstep(0.6, 0.75, pb)); col *= 0.66 + 0.4 * g;
col *= 1.0 - ${soot.toFixed(2)} * 0.55 * smoothstep(2.2, 4.0, vM.y) * smoothstep(0.2, 0.6, n + 0.2); diffuseColor.rgb = col * 0.8; float bp = 0.35 * b + 0.3 * b2 + 0.5 * smoothstep(0.55, 0.75, pb) + 0.3 * g;`)
      .replace('#include <normal_fragment_maps>', '{ vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1); normal = normalize(abs(dt) * normal - sign(dt) * (dFdx(bp) * r1 + dFdy(bp) * r2) * 0.06); }')
  }
  mat.customProgramCacheKey = () => `dating-cave-${soot}`
  return mat
}
/** 散在地上的小石子：x 是石子盖住几分，y 是这一颗的颜色，z 是石子边上的暗缝 */
const PEB = /* glsl */`
vec3 peb(vec2 p, float many) { vec2 i = floor(p); vec3 o = vec3(0.0); for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) { vec2 c = i + vec2(float(a), float(b)); float h = h31(vec3(c, 1.7)); if (h > many) continue;
  vec2 q = c + 0.5 + 0.6 * (vec2(h31(vec3(c, 4.1)), h31(vec3(c, 8.3))) - 0.5) - p; float an = h31(vec3(c, 2.9)) * 6.28; q = mat2(cos(an), sin(an), -sin(an), cos(an)) * q; q.y *= 1.5; float r = 0.2 + 0.26 * h31(vec3(c, 6.6)), d = pow(pow(abs(q.x), 2.6) + pow(abs(q.y), 2.6), 1.0 / 2.6);
  float m = smoothstep(r, r * 0.72, d); if (m > o.x) { o.x = m; o.y = h31(vec3(c, 5.5)); } o.z = max(o.z, smoothstep(r * 1.5, r, d)); } o.z *= 1.0 - o.x; return o; }
`
/** 泥土和石屑的地面 */
export function dirtMaterial() {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.98 })
  mat.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vM;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvM = position;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vM;\n${GLSL}${PEB}`).replace('#include <color_fragment>', /* glsl */`
vec2 P = vM.xz; float n = fb3(vec3(P * 1.1, 2.0)), m = fb3(vec3(P * 5.0, 7.0)), g = vn3(vec3(P * 150.0, 1.0)), g2 = vn3(vec3(P * 52.0, 4.0)); vec3 col = mix(C(168.0, 140.0, 102.0), C(206.0, 180.0, 140.0), smoothstep(0.28, 0.72, 0.5 * n + 0.5 * m)); col *= 0.8 + 0.22 * g + 0.14 * g2;
vec3 p1 = peb(P * 9.0, 0.38), p2 = peb(P * 24.0 + 3.0, 0.4), p3 = peb(P * 60.0 + 9.0, 0.6); float bp = 0.3 * g + 0.25 * g2 + 0.8 * m;
col = mix(col, mix(C(196.0, 178.0, 150.0), C(140.0, 120.0, 96.0), p3.y), p3.x * 0.5); col = mix(col, mix(C(212.0, 196.0, 170.0), C(120.0, 104.0, 88.0), p2.y), p2.x); col = mix(col, mix(C(200.0, 184.0, 160.0), C(128.0, 112.0, 96.0), p1.y) * (0.85 + 0.25 * g2), p1.x);
col *= 1.0 - 0.3 * max(p1.z, 0.6 * p2.z); bp += 2.4 * p1.x * p1.x + 0.8 * p2.x + 0.12 * p3.x; diffuseColor.rgb = col * vec3(0.62, 0.63, 0.66);`)
      .replace('#include <normal_fragment_maps>', '{ vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1); normal = normalize(abs(dt) * normal - sign(dt) * (dFdx(bp) * r1 + dFdy(bp) * r2) * 0.018); }')
  }
  mat.customProgramCacheKey = () => 'dating-dirt'
  return mat
}
export { sm }
