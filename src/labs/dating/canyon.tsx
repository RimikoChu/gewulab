// 峡谷：北岸的岩壁（一面天然的剖面）、崖顶的台地、谷底的河和河滩、崖顶的实验室平房和“之”字形栈道。1 个单位 = 40 m。
// 第 1 课的“重演”也在这里：岩壁先压平成一面剖面，再按时间一层层沉积、侵入、错断、削平，最后由河流切开。
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { Painted, mergeParts, useRipple, type Part } from '@/lab-kit'
import { S, WATER, bankY, fbm, faultX, makeWall, onWall, rng, sm, vn, wallZ, rimY, type Wall } from './geo'
import { useJob } from './job'
import { GLSL, rockMaterial } from './rock'
import { TOP } from './physics'

/** 重演的几段：名字、放几秒 */
export const ACTS = [
  { t: 1.2, say: '很久以前：花岗岩露出地面，被削平' }, { t: 2.2, say: '浅海里一层层沉积：第 1 层' }, { t: 1.2, say: '火山喷发，落下一薄层火山灰' }, { t: 2.0, say: '海水变深：第 2 层石灰岩' },
  { t: 2.0, say: '海退了，长出森林：第 3 层' }, { t: 1.8, say: '岩浆沿裂缝挤上来，凝成岩脉' }, { t: 1.6, say: '地壳错动：右边下降，断层错开了岩脉' }, { t: 1.6, say: '地面被削平' },
  { t: 2.6, say: '沙漠和河流：第 4、5 层盖在上面' }, { t: 2.6, say: '河流切下去，露出今天的岩壁' },
] as const
export const REPLAY_SEC = ACTS.reduce((s, a) => s + a.t, 0)
export const actAt = (t: number) => { let k = 0, s = 0; while (k < ACTS.length - 1 && t >= s + ACTS[k].t) { s += ACTS[k].t; k++ } return { k, u: Math.min(1, (t - s) / ACTS[k].t) } }
/** 重演到第 t 秒时，岩层的各个数 */
function past(t: number) {
  const { k, u } = actAt(t), e = sm(0, 1, u), at = (i: number, a: number, b: number) => (k < i ? a : k > i ? b : a + (b - a) * e)
  const top = k < 2 ? at(1, 100, 220) : k < 3 ? at(2, 220, 227) : k < 4 ? at(3, 227, 330) : at(4, 330, 462)
  return { k, u, top, dyke: k < 5 ? -1 : at(5, 0, 475), drop: at(6, 0, 40), cut: at(7, 475, 420), neo: k < 8 ? 0 : at(8, 421, TOP), carve: at(9, 0, 1), sea: k === 1 ? sm(0, 0.15, u) : k === 2 ? 1 : k === 3 ? 1 - sm(0.8, 1, u) : 0, glow: k === 5 ? Math.sin(u * Math.PI) : 0 }
}
/** 一课对峡谷的要求：t 是重演到第几秒（不重演是 −1），mark 是加亮哪两样岩石，dim 是其余的压暗多少 */
export interface CanyonWant { replay?: React.RefObject<number>; mark?: [number, number]; dim?: number }

/** 台地、河滩的画法：草、土、碎石 */
export function groundMaterial(kind: 0 | 1, scale = 40) {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.97 })
  mat.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vM; varying float vUp;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvM = position * ${scale.toFixed(1)}; vUp = normal.y;`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vM; varying float vUp;\n${GLSL}`).replace('#include <color_fragment>', kind === 0 ? /* glsl */`
float a = fb3(vM * 0.02), b = vn3(vM * 0.13), c = vn3(vM * 0.6); vec3 col = mix(C(158.0, 134.0, 88.0), C(120.0, 112.0, 62.0), smoothstep(0.38, 0.62, a)); col = mix(col, C(86.0, 92.0, 48.0), 0.7 * smoothstep(0.52, 0.7, b)); col = mix(col, C(186.0, 160.0, 116.0), 0.5 * smoothstep(0.62, 0.8, vn3(vM * 0.05 + 9.0)));
diffuseColor.rgb = col * (0.78 + 0.4 * c) * 0.66;` : /* glsl */`
float a = fb3(vM * 0.03), c = vn3(vM * 0.5), d = vn3(vM * 1.4), h = vM.y; vec3 col = mix(C(150.0, 128.0, 94.0), C(186.0, 166.0, 130.0), a); float gs = fb3(vM * 0.05 + 5.0) * 0.6 + 0.4 * vn3(vM * 0.32); col = mix(col, mix(C(120.0, 112.0, 66.0), C(88.0, 94.0, 48.0), vn3(vM * 0.9)), 0.8 * smoothstep(0.42, 0.62, gs) * smoothstep(7.0, 13.0, h)); col = mix(col, C(112.0, 104.0, 96.0), 0.55 * smoothstep(0.6, 0.72, c)); col *= 0.74 + 0.44 * d; col = mix(C(84.0, 78.0, 60.0), col, smoothstep(2.0, 7.5, h));
diffuseColor.rgb = col * 0.66;`)
  }
  mat.customProgramCacheKey = () => `dating-ground-${kind}-${scale}`
  return mat
}

/** 灌木和树冠：一团团不规则的叶簇 */
export function makeBush(seed: number) {
  const r = rng(seed), parts = Array.from({ length: 6 }, (_, i) => {
    const g = mergeVertices(new THREE.IcosahedronGeometry(0.34 + r() * 0.2, 4).deleteAttribute('uv').deleteAttribute('normal')), p = g.attributes.position
    for (let j = 0; j < p.count; j++) { const x = p.getX(j), y = p.getY(j), z = p.getZ(j), k = 0.74 + 0.55 * vn(x * 9 + z * 5 + i * 7, y * 9 + z * 7); p.setXYZ(j, x * k, y * k * 0.86, z * k) }
    const a = i / 6 * 6.28; g.translate(Math.cos(a) * 0.42 * (i ? 1 : 0), 0.42 + r() * 0.34, Math.sin(a) * 0.42 * (i ? 1 : 0)); return g
  })
  const g = mergeGeometries(parts), p = g.attributes.position, c = new Float32Array(p.count * 3)
  for (let j = 0; j < p.count; j++) { const k = 0.5 + 0.62 * sm(0.1, 1.1, p.getY(j)) * (0.7 + 0.5 * vn(p.getX(j) * 22, p.getZ(j) * 22 + p.getY(j) * 13)); c[j * 3] = c[j * 3 + 1] = c[j * 3 + 2] = k }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); return g
}
export function Scatter({ geo, at, tints = ['#4c5430', '#625f38', '#3e4828', '#6c6240'] }: { geo: THREE.BufferGeometry; at: [number, number, number, number][]; tints?: string[] }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  useEffect(() => {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color(), r = rng(77)
    at.forEach(([x, y, z, s], i) => { const k = 0.8 + 0.4 * r(); m.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(0, r() * 6.28, 0)), new THREE.Vector3(s * k, s * (0.75 + 0.5 * r()), s * k)); ref.current!.setMatrixAt(i, m); ref.current!.setColorAt(i, c.set(tints[Math.floor(r() * tints.length)]).multiplyScalar(0.8 + 0.4 * r())) })
    ref.current!.instanceMatrix.needsUpdate = true; if (ref.current!.instanceColor) ref.current!.instanceColor.needsUpdate = true
    ref.current!.computeBoundingSphere()
  }, [at, tints])
  return <instancedMesh ref={ref} args={[geo, undefined, at.length]} castShadow receiveShadow><meshStandardMaterial vertexColors roughness={0.95} /></instancedMesh>
}

const BACK = [0, 0.12, 0.4, 1, 2, 3.6, 6, 10, 16, 25, 38, 58, 88, 130]
/** 崖顶的高度：离边缘越远起伏越大，远处有几座平顶的山 */
export const plateauY = (x: number, d: number) => TOP * S - (TOP - rimY(x / S)) * S * sm(5, 0, d) + 0.5 * sm(1, 9, d) * (fbm(x * 0.12, d * 0.12, 3) - 0.45) + sm(14, 60, d) * 3.2 * sm(0.5, 0.6, fbm(x * 0.03 + 4, d * 0.03, 3))
function makePlateau(w: Wall) {
  const N = Math.floor(w.nx / 4), M = BACK.length, pos = new Float32Array((N + 1) * M * 3), idx: number[] = []
  for (let k = 0; k < M; k++) for (let i = 0; i <= N; i++) { const x = (w.x0 + (w.x1 - w.x0) * i / N) * S, q = (k * (N + 1) + i) * 3, rim = w.rim[Math.min(w.nx, i * 4)] * S, z = rim * Math.max(0, 1 - BACK[k] / 14) - BACK[k] - (BACK[k] >= 14 ? 5 : 5 * BACK[k] / 14); pos[q] = x; pos[q + 1] = plateauY(x, BACK[k]); pos[q + 2] = z }
  for (let k = 0; k < M - 1; k++) for (let i = 0; i < N; i++) { const a = k * (N + 1) + i; idx.push(a, a + 1, a + N + 1, a + 1, a + N + 2, a + N + 1) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g
}
function Segment({ w, mat, plateau, pg }: { w: Wall; mat: THREE.Material; plateau: THREE.Material; pg: React.RefObject<THREE.Group | null> }) {
  const top = useMemo(() => makePlateau(w), [w]), bush = useMemo(() => makeBush(5), []), gr = useRef<THREE.Group>(null)
  useFrame(() => { if (gr.current && pg.current) gr.current.visible = pg.current.visible })
  const spots = useMemo(() => {
    const r = rng(Math.round(w.x0) + 9001), out: [number, number, number, number][] = [], n = Math.round((w.x1 - w.x0) / 0.9)
    for (let i = 0; i < n; i++) { const t = r(), x = w.x0 + r() * (w.x1 - w.x0), rim = w.rim[Math.min(w.nx, Math.round((x - w.x0) / (w.x1 - w.x0) * w.nx))] * S, d = 0.15 + t * t * 9; if (fbm(x * 0.01, d * 0.6, 3) < 0.47) continue; out.push([x * S, plateauY(x * S, d) - 0.02, rim * (1 - d / 14) - d - 5 * d / 14, 0.07 + r() * 0.13]) }
    return out
  }, [w])
  return <>
    <mesh geometry={w.geo} material={mat} castShadow receiveShadow name="wall" />
    <group ref={gr}><mesh geometry={top} material={plateau} receiveShadow /><Scatter geo={bush} at={spots} /></group>
  </>
}

/** 河滩和河：河水两头流出画面 */
function Valley() {
  const geo = useMemo(() => {
    const xs: number[] = [], zs: number[] = []; for (let x = -92; x <= 76; x += 0.42) xs.push(x); for (let z = -2.6; z < 18; z += 0.22) zs.push(z); for (let z = 18; z < 90; z += 1.2 + (z - 18) * 0.06) zs.push(z)
    const pos = new Float32Array(xs.length * zs.length * 3), idx: number[] = []; let q = 0
    for (const z of zs) for (const x of xs) { pos[q++] = x; pos[q++] = bankY(x, z); pos[q++] = z }
    for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < xs.length - 1; i++) { const a = j * xs.length + i, b = a + xs.length; idx.push(a, b, a + 1, a + 1, b, b + 1) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g
  }, [])
  const mat = useMemo(() => groundMaterial(1), []), ripple = useRipple([26, 1.6], 0.012), bush = useMemo(() => makeBush(11), [])
  const { trees, stones } = useMemo(() => {
    const r = rng(41), t: [number, number, number, number][] = [], s: [number, number, number, number][] = []
    for (let i = 0; i < 5200; i++) { const x = -80 + r() * 130, near = r() < 0.5, z = near ? 1.1 + r() * 2 : 9.2 + r() * r() * 16, y = bankY(x, z); if (y < 0.3 || fbm(x * 0.3, z * 0.3 + 4, 3) < 0.5) continue; t.push([x, y - 0.03, z, 0.07 + r() * r() * 0.22]) }
    for (let i = 0; i < 900; i++) { const x = -80 + r() * 130, z = r() < 0.6 ? -0.4 + r() * 3.4 : 9 + r() * 5; s.push([x, bankY(x, z) - 0.02, z, 0.05 + r() * r() * 0.22]) }
    return { trees: t, stones: s }
  }, [])
  const stone = useMemo(() => { const g = mergeVertices(new THREE.IcosahedronGeometry(1, 3).deleteAttribute('uv').deleteAttribute('normal')), p = g.attributes.position, c = new Float32Array(p.count * 3); for (let j = 0; j < p.count; j++) { const x = p.getX(j), y = p.getY(j), z = p.getZ(j), k = 0.62 + 0.6 * vn(x * 1.7 + 3, y * 1.7 + z * 1.3); p.setXYZ(j, x * k, y * k * 0.7, z * k); c[j * 3] = c[j * 3 + 1] = c[j * 3 + 2] = 0.75 + 0.3 * y } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); return g }, [])
  return <>
    <mesh geometry={geo} material={mat} receiveShadow />
    <mesh rotation-x={-Math.PI / 2} position={[-8, WATER, 6]}><planeGeometry args={[168, 9]} /><meshPhysicalMaterial color="#41584a" roughness={0.1} normalMap={ripple} normalScale={new THREE.Vector2(0.16, 0.16)} transparent opacity={0.9} envMapIntensity={1.2} /></mesh>
    <Scatter geo={bush} at={trees} tints={['#47552a', '#5c6434', '#3a4a26', '#6e6c3c']} /><Scatter geo={stone} at={stones} tints={['#a08c74', '#8c8078', '#b4a188', '#7c6a5a']} />
  </>
}

/** 崖顶的实验室：一排白色的平房，外加观景台 */
function Houses() {
  const geo = useMemo(() => {
    const p: Part[] = [], at = 470, z0 = wallZ(at, TOP) - 1.25, y = plateauY(at * S, 1.2) - 0.02, m = (x: number, yy: number, z: number, w: number, h: number, d: number, c: string) => p.push({ p: [at * S + x * S, y + (yy + h / 2) * S, z0 + z * S], s: [w * S, h * S, d * S], c })
    for (const [x, w] of [[-62, 46], [-8, 52], [50, 48]] as const) {
      m(x, 0, 0, w, 7, 18, '#e9e6dc'); m(x, 7, 0, w + 3, 0.9, 21, '#8d9296'); m(x, 2, 9.1, w - 4, 2.8, 0.4, '#2b4452'); for (let k = -w / 2 + 5; k < w / 2; k += 6) m(x + k, 2, 9.3, 0.7, 2.8, 0.5, '#e9e6dc'); m(x - w / 4, 7.9, -2, 8, 2.4, 5, '#b9bec1')
    }
    m(-35, 0, 0, 9, 4.4, 8, '#c9ccc8'); m(21, 0, 0, 9, 4.4, 8, '#c9ccc8')
    return mergeParts(p)
  }, [])
  return <mesh geometry={geo} castShadow receiveShadow><Painted rough={0.7} metal={0.05} /></mesh>
}
/** 贴着岩壁的“之”字形栈道 */
function Walkway() {
  const geo = useMemo(() => {
    const gs: THREE.BufferGeometry[] = [], add = (a: THREE.Vector3, b: THREE.Vector3, r: number) => { const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r, r, d.length(), 6); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); gs.push(g) }
    const N = 12
    for (let i = 0; i < N; i++) {
      const xa = i % 2 ? 700 : 620, xb = i % 2 ? 620 : 700, pts = Array.from({ length: 11 }, (_, k) => { const x = xa + (xb - xa) * k / 10, y = 20 + (i + k / 10) * 575 / N; return new THREE.Vector3(...onWall(x, y, 0.1)) })
      pts.slice(1).forEach((b, k) => { const a = pts[k], up = new THREE.Vector3(0, 0.07, 0.03); add(a, b, 0.018); add(a.clone().add(up), b.clone().add(up), 0.008); add(b, b.clone().add(up), 0.008); add(b, new THREE.Vector3(b.x, b.y - 0.14, b.z - 0.2), 0.009) })
    }
    return mergeGeometries(gs)
  }, [])
  return <mesh geometry={geo} castShadow><meshStandardMaterial color="#7a5c3c" roughness={0.8} /></mesh>
}

/** 重演时的地面：剖面后面那一片当时的地表，海水、沼泽、沙漠换颜色 */
const SURF = ['#c9a99a', '#cfae74', '#e9e4d6', '#9fb0b4', '#5d6440', '#5d6440', '#5d6440', '#8d8064', '#c2683e', '#c2683e']
function Past({ replay }: { replay: React.RefObject<number> }) {
  const g = useRef<THREE.Group>(null), west = useRef<THREE.Mesh>(null), east = useRef<THREE.Mesh>(null), sea = useRef<THREE.Group>(null), lava = useRef<THREE.PointLight>(null), ripple = useRipple([30, 16], 0.02)
  const tex = useMemo(() => { const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d')!, r = rng(3); x.fillStyle = '#dcdcdc'; x.fillRect(0, 0, 512, 512); for (let i = 0; i < 9000; i++) { const v = 150 + r() * 105; x.fillStyle = `rgba(${v},${v},${v},0.5)`; x.beginPath(); x.ellipse(r() * 512, r() * 512, 1 + r() * 7, 1 + r() * 2, 0, 0, 7); x.fill() } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(9, 14); return t }, [])
  const m = useMemo(() => new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 }), [tex]), c = useMemo(() => new THREE.Color(SURF[0]), []), c2 = useMemo(() => new THREE.Color(), [])
  useFrame((_, dt) => {
    const t = replay.current ?? -1, on = t >= 0; if (!g.current) return; g.current.visible = on; if (!on) { c.set(SURF[0]); return }
    const s = past(t), wy = s.neo ? s.neo : Math.min(s.top, s.cut), ey = s.neo ? s.neo : Math.min(s.top - s.drop, s.cut), xf = faultX(wy) * S
    c.lerp(c2.set(SURF[s.k]), 1 - Math.exp(-dt / 0.3)); m.color.copy(c)
    west.current!.position.set((xf - 60) / 2, wy * S, -45); west.current!.scale.set(xf + 60, 1, 90); east.current!.position.set((xf + 60) / 2, ey * S, -45); east.current!.scale.set(60 - xf, 1, 90)
    g.current.position.y = -s.carve * 0.6; west.current!.visible = east.current!.visible = s.carve < 0.02
    sea.current!.visible = s.sea > 0.01; sea.current!.position.y = wy * S; sea.current!.scale.y = Math.max(0.01, s.sea)
    if (lava.current) { lava.current.intensity = s.glow * 160; lava.current.position.set(0, Math.max(1, s.dyke * S), 1.5) }
  })
  return <group ref={g} visible={false}>
    <mesh ref={west} material={m} receiveShadow><boxGeometry args={[1, 0.004, 1]} /></mesh><mesh ref={east} material={m} receiveShadow><boxGeometry args={[1, 0.004, 1]} /></mesh>
    <group ref={sea}>
      <mesh position={[0, 0.9, -45]} rotation-x={-Math.PI / 2}><planeGeometry args={[120, 90]} /><meshPhysicalMaterial color="#2c7f96" transparent opacity={0.72} roughness={0.08} normalMap={ripple} normalScale={new THREE.Vector2(0.3, 0.3)} /></mesh>
      <mesh position={[0, 0.45, 0.01]}><planeGeometry args={[120, 0.9]} /><meshStandardMaterial color="#3f9cb2" transparent opacity={0.55} roughness={0.1} /></mesh>
    </group>
    <pointLight ref={lava} color="#ff6a20" distance={14} decay={1.4} intensity={0} />
  </group>
}

export function useWalls(first: 'a' | 'b' = 'a') {
  const a = useJob('wallA', () => makeWall(-1240, 1240, 4, 240), first === 'a' ? 0 : 3), b = useJob('wallB', () => makeWall(-3000, -1240, 4.4, 220), first === 'b' ? 0 : 2), c = useJob('wallC', () => makeWall(1240, 2800, 12, 120), 4)
  return { a, b, c }
}
export function Canyon({ want = {}, first }: { want?: CanyonWant; first: 'a' | 'b' }) {
  const { a, b, c } = useWalls(first), { mat, u } = useMemo(() => rockMaterial(), []), plateau = useMemo(() => groundMaterial(0), []), today = useRef<THREE.Group>(null), none = useRef(-1)
  useFrame((s, dt) => {
    const t = want.replay?.current ?? -1, k = 1 - Math.exp(-Math.min(dt, 0.05) / 0.25)
    if (t >= 0) { const p = past(t); u.uTop.value = p.top; u.uDyke.value = p.dyke; u.uDrop.value = p.drop; u.uCut.value = p.cut; u.uNew.value = p.neo; u.uCarve.value = p.carve } else { u.uTop.value = u.uDyke.value = u.uCut.value = u.uNew.value = 999; u.uDrop.value = 40; u.uCarve.value = 1 }
    if (today.current) today.current.visible = u.uCarve.value > 0.98
    const [m0, m1] = want.mark ?? [0, 0]; u.uMark.value.set(m0, m1); u.uPulse.value = 0.5 + 0.5 * Math.sin(s.clock.elapsedTime * 3.4); u.uDim.value += ((want.dim ?? 0) - u.uDim.value) * k
  })
  return <group>
    {[a, b, c].map((w, i) => w && <Segment key={i} w={w} mat={mat} plateau={plateau} pg={today} />)}
    <Valley />
    <group ref={today}><Houses /><Walkway /></group>
    <Past replay={want.replay ?? none} />
  </group>
}
