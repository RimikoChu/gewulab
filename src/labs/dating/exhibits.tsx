// 长廊两边的实物：三叶虫石块、蕨叶石板、恐龙脚印石板、人打制的石器，各在自己年代的那一段旁边。长廊坐标，按米。
import { useMemo } from 'react'
import * as THREE from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { Plaque, type Plate } from './fossils'
import { fbm, rng, vn, type V3 } from './geo'
import { makeStone } from './stones'

/** 一件石器：水滴形的扁石头，两面都是打下石片留下的凹疤，边缘薄而曲折 */
function makeTool(seed: number, len: number, wid: number) {
  const r = rng(seed * 331 + 5), g = mergeVertices(new THREE.IcosahedronGeometry(1, 26).deleteAttribute('uv').deleteAttribute('normal')), p = g.attributes.position, c = new Float32Array(p.count * 3)
  const scars = Array.from({ length: 26 }, (_, i) => { const a = i / 13 * 6.283 + r() * 0.3, d = 0.34 + r() * 0.34; return { x: Math.cos(a) * d, y: Math.sin(a) * d, s: i < 13 ? 1 : -1, q: 0.26 + r() * 0.2, h: 0.05 + r() * 0.05 } })
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 - 0.42 * y - 0.1 * y * y; let t = Math.sign(z) * Math.abs(z) ** 1.25 * 0.4, cut = 0
    for (const s of scars) if (s.s * z > 0) { const d = Math.hypot(x - s.x, y - s.y) / s.q; if (d < 1) cut = Math.max(cut, s.h * (1 - d * d) * 1.5) }
    t -= Math.sign(z) * cut; const e = 1 + 0.07 * (vn(x * 5 + seed, y * 5) - 0.5) * (1 - Math.abs(z))
    p.setXYZ(i, x * k * wid * e, y * len * e, t * wid * 0.9); const n = fbm(x * 3 + seed, y * 3 + z, 4), v = 0.62 + 0.5 * n - 2.2 * cut; c.set([v, v, v], i * 3)
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); return g
}
/** 放展品的石墩：粗凿的矮石块 */
function makePlinth(w: number, h: number, d: number, seed: number) {
  const g = new THREE.BoxGeometry(w, h, d, 36, 18, 30), p = g.attributes.position, c = new Float32Array(p.count * 3)
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = fbm(x * 7 + seed, y * 9 + z * 7, 4) - 0.5, top = y > h / 2 - 0.001 ? 0.15 : 1; p.setXYZ(i, x * (1 + 0.1 * n * top), y + 0.03 * n * top, z * (1 + 0.1 * n * top)); const v = 0.75 + 0.6 * n; c.set([v, v, v], i * 3) }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); g.translate(0, h / 2, 0); return g
}
export const SHOW: Record<'trilobite' | 'fern' | 'track' | 'tool', V3> = { trilobite: [-1.62, 0, -4.75], fern: [-1.62, 0, -3.05], track: [1.95, 0, -1.75], tool: [-1.62, 0, -0.95] }
function Slab({ k, at, s, ry, w }: { k: Plate; at: V3; s: number; ry: number; w: number }) {
  const g = useMemo(() => makePlinth(w, 0.3, 0.5, s * 10), [w, s])
  return <group position={at} rotation-y={ry}><mesh geometry={g} position-y={-0.05} castShadow receiveShadow><meshStandardMaterial vertexColors color="#8f8474" roughness={0.95} /></mesh><group position={[0, 0.22 + s * 0.8, 0.03]} rotation-x={-0.55} scale={s}><Plaque k={k} /></group></group>
}
export default function Exhibits() {
  const pl = useMemo(() => makePlinth(0.86, 0.46, 0.52, 3), []), tools = useMemo(() => [makeTool(3, 0.2, 0.105), makeTool(8, 0.16, 0.08), makeTool(12, 0.13, 0.07)], []), core = useMemo(() => makeStone(88, 12, 0.8), [])
  return <group>
    <Slab k="trilobite" at={SHOW.trilobite} s={0.42} ry={0.3} w={0.8} /><Slab k="fern" at={SHOW.fern} s={0.38} ry={0.32} w={0.74} /><Slab k="track" at={SHOW.track} s={0.56} ry={-0.28} w={1.05} />
    <group position={SHOW.tool} rotation-y={0.3}><mesh geometry={pl} position-y={-0.05} castShadow receiveShadow><meshStandardMaterial vertexColors color="#8f8474" roughness={0.95} /></mesh>
      {([[-0.22, 0.5, 0.06, 0.15, '#8a5f3c'], [0.06, 0.49, 0.08, -0.3, '#5e5c58'], [0.29, 0.475, 0.1, 0.5, '#a4703e']] as const).map(([x, y, z, a, c], i) => <mesh key={i} geometry={tools[i]} position={[x, y, z - 0.03]} rotation={[-1.05, 0, a]} castShadow receiveShadow><meshPhysicalMaterial vertexColors color={c} roughness={0.5} clearcoat={0.2} /></mesh>)}
      <mesh geometry={core} position={[0.2, 0.47, -0.15]} scale={0.085} castShadow><meshStandardMaterial vertexColors color="#6e6256" roughness={0.8} /></mesh></group>
  </group>
}
