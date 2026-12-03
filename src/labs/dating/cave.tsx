// 第 4 课的洞穴：从洞里往外看，火塘在中间，洞口横着一段半埋的古木，洞外一棵活着的树和对岸的岩壁。全部按米写，洞底 y = 0，洞口朝 −z。
import { useMemo } from 'react'
import * as THREE from 'three'
import { RoundedBox } from '@react-three/drei'
import { Metal, shell } from '@/lab-kit'
import { fbm, rng, sm, vn, type V3 } from './geo'
import { canvas, tex } from './mats'
import { GLSL } from './rock'
import { Pebbles, Tree, caveMaterial, dirtMaterial, makeLog, makeStone } from './stones'

/** 洞的横截面：底平、顶拱，越往里越窄一点；洞口参差不齐 */
function makeShell() {
  const NZ = 130, NA = 120, Z0 = -5.4, Z1 = 13, pos: number[] = [], idx: number[] = [], W = NA + 1
  for (let j = 0; j <= NZ + 8; j++) for (let i = 0; i <= NA; i++) {
    const a = (i / NA) * Math.PI * 1.12 - 0.06 * Math.PI, t = Math.max(0, j - 8) / NZ, lip = j < 8 ? (8 - j) / 8 : 0, z = Z0 + (Z1 - Z0) * t + 1.1 * (fbm(Math.cos(a) * 1.8 + 4, Math.sin(a) * 1.8, 3) - 0.5) * 2 * (1 - t) ** 4 + lip * 0.2
    const w = 3.7 + 0.5 * t + 1.1 * (1 - t) ** 6, h = 3.25 + 0.7 * t, rr = 1 + 0.2 * (fbm(Math.cos(a) * 2.2 + z * 0.55, Math.sin(a) * 2.2 + z * 0.3 + 9, 4) - 0.5) + 0.06 * (vn(a * 9, z * 2.4) - 0.5) + lip * 1.6, led = 0.12 * (vn(3, Math.sin(a) * h * 2.6 + 0.3 * vn(z, 1)) - 0.5)
    pos.push(Math.cos(a) * w * (rr + led), Math.max(-0.8, Math.sin(a) * h * rr), z)
  }
  for (let j = 0; j < NZ + 8; j++) for (let i = 0; i < NA; i++) { const a = j * W + i; idx.push(a, a + W, a + 1, a + 1, a + W, a + W + 1) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g
}
export const floorY = (x: number, z: number) => 0.16 * (fbm(x * 0.9 + 3, z * 0.9, 4) - 0.5) - 0.12 * Math.exp(-((x + 0.75) ** 2 + (z + 0.6) ** 2) * 1.6) + (z < -6.5 ? -1.2 * (-6.5 - z) : 0) + 0.02 * x * x * 0.6
function makeFloorMesh() { const g = new THREE.PlaneGeometry(16, 24, 190, 280); g.rotateX(-Math.PI / 2); g.translate(0, 0, 3.4); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, floorY(p.getX(i), p.getZ(i))); g.computeVertexNormals(); return g }

/** 火塘：一圈熏黑的石头，里面是灰、炭屑和几根烧剩的木头。圆心在原点 */
export function Hearth() {
  const st = useMemo(() => [1, 2, 3].map(s => makeStone(s, 12, 0.72)), []), coal = useMemo(() => [5, 6].map(s => makeStone(s, 5, 0.8)), []), logs = useMemo(() => [makeLog(0.42, 0.04, 4, 2), makeLog(0.3, 0.036, 9, 2), makeLog(0.26, 0.04, 13, 2)], [])
  const ash = useMemo(() => { const g = new THREE.CircleGeometry(0.62, 60, 0, Math.PI * 2), q = new THREE.PlaneGeometry(1.3, 1.3, 60, 60); g.dispose(); q.rotateX(-Math.PI / 2); const p = q.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), d = Math.hypot(x, z) / 0.6, n = fbm(x * 7, z * 7, 4); p.setY(i, 0.05 * Math.max(0, 1 - d * d) + 0.035 * (n - 0.5) - (d > 1 ? 0.1 * (d - 1) : 0)); const k = n > 0.52 ? 0.04 + 0.08 * n : 0.12 + 0.3 * n; c.set([k, k * 0.98, k * 0.95], i * 3) } q.setAttribute('color', new THREE.BufferAttribute(c, 3)); q.computeVertexNormals(); return q }, [])
  const ring = useMemo(() => { const r = rng(8); return Array.from({ length: 11 }, (_, i) => { const a = i / 11 * 6.283 + (r() - 0.5) * 0.16, s = 0.12 + r() * 0.06; return { a, s, k: i % 3, ry: r() * 6, d: 0.62 + r() * 0.06 } }) }, []), bits = useMemo(() => { const r = rng(19); return Array.from({ length: 90 }, () => { const a = r() * 6.283, d = Math.sqrt(r()) * 0.46; return { x: Math.cos(a) * d, z: Math.sin(a) * d, s: 0.016 + r() * 0.034, r: [r() * 6, r() * 6, r() * 6] as [number, number, number], k: r() < 0.5 ? 0 : 1 } }) }, [])
  return <group>
    <mesh geometry={ash} receiveShadow><meshStandardMaterial vertexColors roughness={1} /></mesh>
    {ring.map((s, i) => <mesh key={i} geometry={st[s.k]} position={[Math.cos(s.a) * s.d, s.s * 0.42, Math.sin(s.a) * s.d]} rotation={[0.1, s.ry, 0]} scale={s.s} castShadow receiveShadow><meshStandardMaterial vertexColors color="#5a4f47" roughness={0.95} /></mesh>)}
    {bits.map((b, i) => <mesh key={i} geometry={coal[b.k]} position={[b.x, 0.055, b.z]} rotation={b.r} scale={[b.s * 1.5, b.s, b.s]} castShadow><meshStandardMaterial vertexColors color="#1d1c1d" roughness={0.55} /></mesh>)}
    {([[0.02, 0.1, 0.06, 0.4, 0.14], [-0.1, 0.12, -0.08, 2.1, -0.16], [0.14, 0.1, -0.12, 1.2, 0.1]] as const).map(([x, y, z, ry, rz], i) => <mesh key={i} geometry={logs[i]} position={[x, y, z]} rotation={[0, ry, rz]} castShadow receiveShadow><meshStandardMaterial vertexColors color="#2c2724" roughness={0.75} /></mesh>)}
  </group>
}
/** 化石骨头的画法：浅棕色，顺着骨干的细裂纹，深色的矿物斑 */
function boneMaterial() {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.72 })
  mat.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vM;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvM = position;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vM;\n${GLSL}`).replace('#include <color_fragment>', /* glsl */`
vec3 q = vM + 0.012 * vec3(vn3(vM * 30.0), vn3(vM * 30.0 + 5.0), vn3(vM * 30.0 + 9.0)); float n = fb3(vM * 14.0), f = vn3(vM * vec3(60.0, 260.0, 260.0)), e = smoothstep(0.24, 0.4, abs(vM.x));
float c1 = smoothstep(0.0, 0.035, abs(vn3(q * vec3(7.0, 42.0, 42.0)) - 0.5)), c2 = smoothstep(0.0, 0.05, abs(vn3(q * vec3(34.0, 12.0, 12.0) + 3.0) - 0.5)), pit = smoothstep(0.66, 0.74, vn3(vM * 190.0)) * e;
float ck = c1 * mix(c2, 1.0, smoothstep(0.42, 0.5, vn3(vM * 11.0 + 2.0))); vec3 col = mix(C(104.0, 78.0, 56.0), C(164.0, 134.0, 100.0), smoothstep(0.25, 0.7, n)); col = mix(col, C(66.0, 48.0, 38.0), 0.6 * smoothstep(0.62, 0.78, fb3(vM * 9.0 + 4.0)));
col *= (0.86 + 0.24 * f) * (0.36 + 0.64 * ck) * (1.0 - 0.5 * pit); diffuseColor.rgb = col * 0.85; float bp = 0.9 * ck + 0.12 * f - 0.7 * pit + 0.4 * n;`)
      .replace('#include <normal_fragment_maps>', '{ vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1); normal = normalize(abs(dt) * normal - sign(dt) * (dFdx(bp) * r1 + dFdy(bp) * r2) * 0.012); }')
  }
  mat.customProgramCacheKey = () => 'dating-bone'
  return mat
}
const BL = 1, CUT = 0.04
/** 股骨的表面：x 从 −0.5 到 0.5。左端是球形的股骨头和旁边的大转子，右端是并排的两个圆髁，中间是细的骨干 */
function bonePoint(x: number, a: number): V3 {
  const c = Math.cos(a), s = Math.sin(a), L = sm(-0.2, -0.43, x), Q = sm(0.18, 0.42, x), cap = Math.sqrt(Math.max(0, 1 - Math.max(0, (Math.abs(x) - 0.4) / 0.1) ** 2.4))
  const w = 0.062 + 0.07 * L + 0.085 * Q, h = 0.056 + 0.028 * L + 0.05 * Q
  // 两端各是两个鼓包，中间一道沟
  const g = (L * 0.2 + Q * 0.42) * Math.exp(-((c / 0.3) ** 2)) * (0.55 + 0.45 * (Q ? (s > 0 ? 1 : 0.7) : 1)), n = 1 + 0.06 * (fbm(x * 9 + c * 1.6, s * 1.6 + 5, 4) - 0.5) - g
  const hd = L * 0.05 * Math.max(0, c) ** 2
  return [x * BL - hd * 0.6, h * n * cap * s + 0.018 * Math.sin((x + 0.5) * Math.PI), (w * n * cap + hd * cap) * c]
}
function makeBone(x0: number, x1: number) {
  const NA = 110, NL = 130, pos: number[] = [], idx: number[] = [], W = NA + 1, br = (x: number, a: number) => (Math.abs(x - CUT) < 0.001 ? 0.018 * (vn(Math.cos(a) * 5 + 3, Math.sin(a) * 5) - 0.5) : 0)
  for (let j = 0; j <= NL; j++) for (let i = 0; i <= NA; i++) { const t = j / NL, x = x0 + (x1 - x0) * t, a = i / NA * Math.PI * 2, p = bonePoint(x, a); pos.push(p[0] + br(x, a), p[1], p[2]) }
  for (let j = 0; j < NL; j++) for (let i = 0; i < NA; i++) { const a = j * W + i; idx.push(a, a + W, a + 1, a + 1, a + W, a + W + 1) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g
}
/** 断面：外圈是致密的骨壁，里面是蜂窝一样的海绵质 */
function makeCut(dir: number) {
  const NA = 110, NR = 40, pos: number[] = [], uv: number[] = [], idx: number[] = [], W = NA + 1
  for (let j = 0; j <= NR; j++) for (let i = 0; i <= NA; i++) { const r = j / NR, a = i / NA * Math.PI * 2, p = bonePoint(CUT, a), c = bonePoint(CUT, 0), o = bonePoint(CUT, Math.PI), cy = (bonePoint(CUT, Math.PI / 2)[1] + bonePoint(CUT, -Math.PI / 2)[1]) / 2, cz = (c[2] + o[2]) / 2, rim = 0.018 * (vn(Math.cos(a) * 5 + 3, Math.sin(a) * 5) - 0.5); pos.push(CUT * BL + rim * r + dir * (r < 0.72 ? 0.008 + 0.014 * (fbm(Math.cos(a) * r * 5, Math.sin(a) * r * 5 + 3, 4) - 0.3) : 0.004 * (1 - r)), cy + (p[1] - cy) * r, cz + (p[2] - cz) * r); uv.push(0.5 + 0.5 * r * Math.cos(a), 0.5 + 0.5 * r * Math.sin(a)) }
  for (let j = 0; j < NR; j++) for (let i = 0; i < NA; i++) { const a = j * W + i; idx.push(...(dir > 0 ? [a, a + 1, a + W, a + 1, a + W + 1, a + W] : [a, a + W, a + 1, a + 1, a + W, a + W + 1])) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g
}
function cutTex() {
  const [c, g] = canvas(512, 512), r = rng(29); g.fillStyle = '#c9a97c'; g.fillRect(0, 0, 512, 512); g.fillStyle = '#8f6f4c'; g.beginPath(); g.arc(256, 256, 186, 0, 7); g.fill()
  for (let i = 0; i < 900; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 180, s = 4 + r() * 11 * (1 - d / 300); g.beginPath(); g.ellipse(256 + Math.cos(a) * d, 256 + Math.sin(a) * d, s, s * (0.5 + 0.4 * r()), r() * 6, 0, 7); g.fillStyle = `rgba(38,24,16,${0.65 + 0.3 * r()})`; g.fill(); g.strokeStyle = `rgba(222,190,146,${0.5 + 0.4 * r()})`; g.lineWidth = 2.2; g.stroke() }
  for (let i = 0; i < 260; i++) { const a = r() * 6.283, d = 196 + r() * 56; g.fillStyle = 'rgba(96,70,46,0.5)'; g.beginPath(); g.arc(256 + Math.cos(a) * d, 256 + Math.sin(a) * d, 0.8 + r() * 1.6, 0, 7); g.fill() }
  g.strokeStyle = 'rgba(80,56,36,0.8)'; g.lineWidth = 4; g.beginPath(); g.arc(256, 256, 190, 0, 7); g.stroke(); return tex(c)
}
/** 装在石膏托里的恐龙腿骨：两端是膨大的关节，中间断开，断面朝外，看得见里面的海绵质 */
export function Bone() {
  const a = useMemo(() => makeBone(-0.5, CUT), []), b = useMemo(() => makeBone(CUT, 0.5), []), ca = useMemo(() => makeCut(1), []), cb = useMemo(() => makeCut(-1), []), mat = useMemo(boneMaterial, []), map = useMemo(cutTex, []), cut = <meshStandardMaterial map={map} roughness={0.9} side={THREE.DoubleSide} />
  const jacket = useMemo(() => { const h = new THREE.SphereGeometry(1, 80, 30, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), p = h.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + 0.1 * (fbm(p.getX(i) * 5, p.getZ(i) * 5 + p.getY(i) * 4, 4) - 0.5); p.setXYZ(i, Math.sign(p.getX(i)) * Math.abs(p.getX(i)) ** 0.6 * 0.68 * k, p.getY(i) * 0.13 * k, Math.sign(p.getZ(i)) * Math.abs(p.getZ(i)) ** 0.7 * 0.33 * k) } h.computeVertexNormals(); return h }, [])
  return <group position-y={0.12}><mesh geometry={jacket} castShadow receiveShadow><meshStandardMaterial color="#d8d3c6" roughness={0.95} side={THREE.DoubleSide} /></mesh><mesh position-y={-0.02} scale={[0.66, 0.03, 0.3]}><sphereGeometry args={[1, 48, 14]} /><meshStandardMaterial color="#8a7860" roughness={1} /></mesh>
    <group position={[-0.07, 0.075, -0.03]} rotation={[0.25, 0.04, 0]} scale={1.12}><mesh geometry={a} material={mat} castShadow receiveShadow /><mesh geometry={ca}>{cut}</mesh></group>
    <group position={[0.17, 0.085, 0.2]} rotation={[0.1, 0.85, 0]} scale={1.12}><mesh geometry={b} material={mat} castShadow receiveShadow /><mesh geometry={cb}>{cut}</mesh></group></group>
}
/** 折叠野外桌：铝框、帆布面 */
export function Table({ w = 1.5, d = 0.62, h = 0.74 }) {
  return <group>
    <RoundedBox args={[w, 0.028, d]} radius={0.01} position-y={h} castShadow receiveShadow><meshStandardMaterial color="#5a6a4a" roughness={0.85} /></RoundedBox>
    {[-1, 1].map(s => <mesh key={s} position={[0, h - 0.004, s * d / 2]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.014, 0.014, w + 0.02, 16]} /><Metal kind="aluminum" /></mesh>)}
    {[-1, 1].flatMap(s => [-1, 1].map(z => <mesh key={`${s}${z}`} position={[s * (w / 2 - 0.06), h / 2, 0]} rotation-x={z * 0.62} castShadow><cylinderGeometry args={[0.013, 0.013, h * 1.2, 14]} /><Metal kind="aluminum" /></mesh>))}
  </group>
}
/** 取样瓶：带黑盖的小玻璃瓶，里面的样品颜色随样品变 */
export function Vial({ color, fill = 0.7 }: { color: string; fill?: number }) {
  const g = useMemo(() => shell([[0, 0], [0.038, 0], [0.042, 0.006], [0.042, 0.1], [0.03, 0.115], [0.03, 0.128]], 0.003), [])
  return <group><mesh geometry={g} renderOrder={3}><meshPhysicalMaterial color="#9fb8b4" transparent opacity={0.2} roughness={0.08} depthWrite={false} envMapIntensity={0.5} /></mesh><mesh position-y={0.006 + 0.045 * fill}><cylinderGeometry args={[0.036, 0.036, 0.09 * fill, 24]} /><meshStandardMaterial color={color} roughness={0.9} /></mesh><mesh position-y={0.14} castShadow><cylinderGeometry args={[0.036, 0.036, 0.032, 28]} /><meshPhysicalMaterial color="#181b1d" roughness={0.4} clearcoat={0.4} /></mesh></group>
}
export default function Cave() {
  const shellG = useMemo(makeShell, []), floorG = useMemo(makeFloorMesh, []), rock = useMemo(() => caveMaterial(1), []), dirt = useMemo(dirtMaterial, []), log = useMemo(() => makeLog(2.7, 0.25, 21, 2.4), []), st = useMemo(() => [21, 22, 23].map(s => makeStone(s, 12)), [])
  const rubble = useMemo(() => { const r = rng(33); return Array.from({ length: 60 }, () => { const s = r() < 0.5 ? -1 : 1, z = -5.6 + r() * 13, x = s * (2.5 + r() * 1.3); return { x, z, s: 0.05 + r() ** 3 * 0.34, k: Math.floor(r() * 3), ry: r() * 6 } }) }, [])
  const grit = useMemo(() => { const r = rng(91), o: [number, number, number, number][] = []; while (o.length < 900) { const x = -3 + r() * 6.2, z = -5 + r() * 8; if (Math.hypot(x + 0.75, z + 0.6) < 0.85) continue; const s = 0.008 + r() ** 4 * 0.05; o.push([x, floorY(x, z) + s * 0.3, z, s]) } return o }, [])
  return <group>
    <mesh geometry={shellG} material={rock} castShadow receiveShadow /><mesh geometry={floorG} material={dirt} receiveShadow />
    <group position={[-0.75, -0.08, -0.6]}><Hearth /></group>
    <mesh geometry={log} position={[-0.3, 0.18, -2.1]} rotation={[0, 0.2, 0.06]} castShadow receiveShadow><meshStandardMaterial vertexColors color="#a08a70" roughness={0.95} /></mesh>
    {rubble.map((q, i) => <mesh key={i} geometry={st[q.k]} position={[q.x, floorY(q.x, q.z) + q.s * 0.3, q.z]} rotation-y={q.ry} scale={q.s} castShadow receiveShadow><meshStandardMaterial vertexColors color="#86755c" roughness={0.95} /></mesh>)}
    <Pebbles at={grit} color="#b09a7a" />
    <Tree base={[-1.72, -0.25, -4.5]} dir={[0.16, 1, 0.12]} len={1.05} r={0.05} seed={5} depth={3} leaf={0.17} per={10} spread={0.85} />
  </group>
}
