// 崖顶的年代长廊：1 m 代表 1 亿年，从脚下的“今天”一直铺到 46 m 外的“地球形成”。石板、铜刻线、台地的草地和远处的护栏。按米写，长廊沿 −z，“今天”在原点。
import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Metal } from '@/lab-kit'
import { fbm, rng } from './geo'
import { FONT, canvas, makeFloor, tex } from './mats'
import { EARTH, ERAS, galleryM } from './physics'
import { GLSL } from './rock'
import { Tree, makeStone } from './stones'

export const ERA_COL = { pre: '#6a7a88', pal: '#5b8a7c', mes: '#ab8046', cen: '#cdb456' } as const
const EDGE = -56
/** 某个年代（亿年前）属于哪一段 */
export const eraOf = (t: number): keyof typeof ERA_COL => (t > ERAS[0].t ? 'pre' : t > ERAS[1].t ? 'pal' : t > ERAS[2].t ? 'mes' : 'cen')
export const ERA_NAME = { pre: '前寒武纪', pal: '古生代', mes: '中生代', cen: '新生代' } as const
export const gy = (x: number, z: number) => { const d = Math.max(0, Math.max(Math.abs(x - 0.6) - 4.2, 0) + Math.max(0, z - 3)), e = Math.max(0, EDGE + 3 * (fbm(x * 0.12, 4, 3) - 0.5) * 2 - z); return -0.06 + 0.5 * Math.min(1, d / 7) * (fbm(x * 0.14 + 7, z * 0.14, 4) - 0.42) * 2.2 - e * 1.6 }
/** 台地的地面：干草、土、砂砾 */
function yardMaterial() {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.98 })
  mat.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vM;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvM = position;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vM;\n${GLSL}`).replace('#include <color_fragment>', /* glsl */`
vec3 p = vec3(vM.x, 0.0, vM.z); float n = fb3(p * 0.35), m = fb3(p * 1.3 + 4.0), g = vn3(p * 22.0), k = vn3(p * 27.0); vec3 col = mix(C(140.0, 112.0, 78.0), C(170.0, 142.0, 100.0), m);
float gr = smoothstep(0.42, 0.6, n * 0.65 + m * 0.4); col = mix(col, mix(C(128.0, 122.0, 66.0), C(92.0, 100.0, 48.0), vn3(p * vec3(30.0, 1.0, 9.0))), 0.85 * gr); col = mix(col, C(188.0, 172.0, 146.0), (1.0 - gr) * 0.3 * smoothstep(0.7, 0.8, k)); col *= 0.82 + 0.36 * vn3(p * 85.0); diffuseColor.rgb = col * (0.72 + 0.46 * g) * 0.62;`)
  }
  mat.customProgramCacheKey = () => 'dating-yard'
  return mat
}
function makeGround() { const g = new THREE.PlaneGeometry(150, 80, 260, 190); g.rotateX(-Math.PI / 2); g.translate(8, 0, -22); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, gy(p.getX(i), p.getZ(i))); g.computeVertexNormals(); return g }
/** 一丛草：十几根弯的细叶 */
function makeTuft() {
  const r = rng(3), gs = Array.from({ length: 16 }, () => { const a = r() * 6.28, h = 0.5 + r() * 0.5, l = 0.25 + r() * 0.4, w = 0.022, pos: number[] = [], idx: number[] = []; for (let j = 0; j <= 4; j++) { const t = j / 4, o = l * t * t, ww = w * (1 - t * 0.92); pos.push(Math.cos(a) * o - Math.sin(a) * ww, h * t * (1 - 0.15 * t), Math.sin(a) * o + Math.cos(a) * ww, Math.cos(a) * o + Math.sin(a) * ww, h * t * (1 - 0.15 * t), Math.sin(a) * o - Math.cos(a) * ww) } for (let j = 0; j < 4; j++) idx.push(j * 2, j * 2 + 1, j * 2 + 2, j * 2 + 1, j * 2 + 3, j * 2 + 2); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g })
  const g = mergeGeometries(gs), p = g.attributes.position, c = new Float32Array(p.count * 3), nn = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const k = 0.45 + 0.6 * p.getY(i); c.set([k, k, k * 0.95], i * 3); nn.set([0, 1, 0], i * 3) } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); return g
}
function Tufts() {
  const geo = useMemo(makeTuft, []), ref = useRef<THREE.InstancedMesh>(null), at = useMemo(() => { const r = rng(61), o: number[][] = []; while (o.length < 2500) { const x = -26 + r() * 68, z = 2 - r() * 56; if (Math.abs(x) < 1.35 || Math.hypot(x - 34, (z + 3.5) * 0.7) < 3.6 || (x > 1.4 && x < 3.4 && z > -6 && z < -3) || fbm(x * 0.35, z * 0.35, 3) < 0.46) continue; o.push([x, z, 0.22 + r() * 0.3, r() * 6.28, r()]) } return o }, [])
  useLayoutEffect(() => { const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color(); at.forEach(([x, z, s, a, k], i) => { ref.current!.setMatrixAt(i, m.compose(new THREE.Vector3(x, gy(x, z) - 0.02, z), q.setFromEuler(e.set(0, a, 0)), new THREE.Vector3(s, s * (0.8 + k * 0.5), s))); ref.current!.setColorAt(i, c.set(['#a89a58', '#8c9250', '#76803e', '#b8a86a'][i % 4]).multiplyScalar(0.8 + 0.35 * k)) }); ref.current!.instanceMatrix.needsUpdate = true; ref.current!.instanceColor!.needsUpdate = true; ref.current!.computeBoundingSphere() }, [at])
  return <instancedMesh ref={ref} args={[geo, undefined, at.length]} receiveShadow><meshStandardMaterial vertexColors side={THREE.DoubleSide} roughness={0.9} /></instancedMesh>
}
/** 石板路、铜刻线和数字 */
function Slabs({ onTap }: { onTap?: (t: number) => void }) {
  const cuts = useMemo(() => [...new Set([...Array.from({ length: EARTH + 1 }, (_, i) => i), ...ERAS.map(e => e.t)])].sort((a, b) => a - b), [])
  const geo = useMemo(() => {
    const r = rng(17), by: Record<string, THREE.BufferGeometry[]> = { pre: [], pal: [], mes: [], cen: [] }, br: THREE.BufferGeometry[] = [], kb: THREE.BufferGeometry[] = []
    for (let i = 0; i < cuts.length - 1; i++) { const a = cuts[i], b = cuts[i + 1], k = eraOf((a + b) / 2); const rows = Math.max(1, Math.round((b - a) * 2)), L = galleryM(b - a) / rows
      for (let q = 0; q < rows; q++) { const off = (i + q) % 2 ? 0.25 : 0; for (let x0 = -1 - off; x0 < 0.99; x0 += 0.5) { const l = Math.max(-0.99, x0), h = Math.min(0.99, x0 + 0.5); if (h - l < 0.05) continue; const g = new THREE.BoxGeometry(h - l - 0.012, 0.1, L - 0.012); g.translate((l + h) / 2, 0.012 + r() * 0.007, -galleryM(a) - (q + 0.5) * L); const c = 0.74 + r() * 0.42; g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(c), 3)); by[k].push(g) } } }
    for (let i = 0; i <= EARTH; i++) { const g = new THREE.BoxGeometry(i % 10 ? 0.7 : 2, 0.012, i % 10 ? 0.018 : 0.05); g.translate(i % 10 ? -0.65 : 0, 0.066, -i); br.push(g) } for (const e of ERAS) { const g = new THREE.BoxGeometry(2, 0.014, 0.035); g.translate(0, 0.067, -e.t); br.push(g) }
    for (let i = 0; i < EARTH; i++) for (const s of [-1, 1]) { const g = new THREE.BoxGeometry(0.16, 0.2, 0.985); g.translate(s * 1.085, 0.02, -0.5 - i); kb.push(g) }
    return { by: Object.fromEntries(Object.entries(by).map(([k, v]) => [k, mergeGeometries(v)])), br: mergeGeometries(br), kb: mergeGeometries(kb) }
  }, [cuts])
  const maps = useMemo(() => Object.fromEntries(Object.entries(ERA_COL).map(([k, c], i) => [k, makeFloor(c, ['#ffffff', '#15191c', '#c8c0b0', '#2c3236'], i + 3)])), []), num = useMemo(() => Array.from({ length: EARTH }, (_, i) => i + 1).filter(i => i <= 5 || i % 5 === 0 || i === EARTH).map(i => { const big = i % 10 === 0, [c, g] = canvas(big ? 640 : 256, 160); g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillStyle = '#fff6df'; g.font = `700 ${big ? 112 : 96}px ${FONT}`; g.fillText(big ? `${i} 亿年前` : String(i), c.width / 2, 84); return { i, t: tex(c), w: big ? 1.8 : 0.72, h: big ? 1.7 : 0.82, x: big ? 0 : -0.6 } }), [])
  return <group onClick={onTap && (e => { if (e.delta > 6) return; e.stopPropagation(); const o = e.eventObject.worldToLocal(e.point.clone()); onTap(Math.min(EARTH, Math.max(0, -o.z))) })}>
    {Object.entries(geo.by).map(([k, g]) => <mesh key={k} geometry={g} receiveShadow castShadow><meshStandardMaterial map={maps[k]} vertexColors roughness={0.72} /></mesh>)}
    <mesh position={[0, 0.01, -EARTH / 2]} receiveShadow><boxGeometry args={[2, 0.08, EARTH]} /><meshStandardMaterial color="#4a453e" roughness={1} /></mesh>
    <mesh geometry={geo.kb} receiveShadow castShadow><meshStandardMaterial color="#a99c88" roughness={0.9} /></mesh><mesh geometry={geo.br}><Metal kind="brass" rough={0.28} /></mesh>
    {num.map(n => <mesh key={n.i} position={[n.x, 0.074, -n.i + n.h / 2 + 0.04]} rotation-x={-Math.PI / 2}><planeGeometry args={[n.w, n.h]} /><meshBasicMaterial map={n.t} transparent depthWrite={false} /></mesh>)}
  </group>
}
/** 悬崖边的钢护栏 */
function Rail() {
  const g = useMemo(() => { const gs: THREE.BufferGeometry[] = []; for (let x = -42; x <= 56; x += 2.5) { const p = new THREE.CylinderGeometry(0.04, 0.04, 1.15, 10); p.translate(x, 0.5, 0); gs.push(p) } for (const y of [0.3, 0.6, 0.85, 1.08]) { const p = new THREE.CylinderGeometry(y > 1 ? 0.035 : 0.012, y > 1 ? 0.035 : 0.012, 98, 8); p.rotateZ(Math.PI / 2); p.translate(7, y, 0); gs.push(p) } return mergeGeometries(gs) }, [])
  return <mesh geometry={g} position={[0, 0, -51]} castShadow><meshStandardMaterial color="#5b646a" metalness={0.7} roughness={0.4} /></mesh>
}
export default function Gallery({ onTap }: { onTap?: (t: number) => void }) {
  const ground = useMemo(makeGround, []), mat = useMemo(yardMaterial, []), st = useMemo(() => [41, 42].map(s => makeStone(s, 10)), []), rocks = useMemo(() => { const r = rng(72), o: { x: number; z: number; s: number; k: number; a: number }[] = []; while (o.length < 70) { const x = -24 + r() * 56, z = 1 - r() * 50; if (Math.abs(x) < 1.6 || (x > 1.2 && x < 4 && z > -5)) continue; o.push({ x, z, s: 0.06 + r() ** 4 * 0.6, k: o.length % 2, a: r() * 6 }) } return o }, [])
  return <group>
    <mesh geometry={ground} material={mat} receiveShadow /><Tufts /><Slabs onTap={onTap} /><Rail />
    {rocks.map((q, i) => <mesh key={i} geometry={st[q.k]} position={[q.x, gy(q.x, q.z) + q.s * 0.25, q.z]} rotation-y={q.a} scale={q.s} castShadow receiveShadow><meshStandardMaterial vertexColors color="#a58a6c" roughness={0.95} /></mesh>)}
    <Tree base={[-9.5, gy(-9.5, -17) - 0.1, -17]} dir={[0.1, 1, 0]} len={2.6} r={0.15} seed={5} depth={4} leaf={0.17} per={9} spread={0.95} />
    <Tree base={[11, gy(11, -27) - 0.1, -27]} dir={[-0.1, 1, 0.1]} len={2.9} r={0.17} seed={8} depth={4} leaf={0.18} per={9} spread={0.95} />
    <Tree base={[-14, gy(-14, -38) - 0.1, -38]} dir={[0.1, 1, 0.1]} len={2.4} r={0.15} seed={12} depth={4} leaf={0.17} per={9} spread={0.95} />
  </group>
}
