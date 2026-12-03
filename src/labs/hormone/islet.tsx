// 放大的胰岛（胰岛 B 细胞多、在中间，胰岛 A 细胞少、在周边，穿插着毛细血管，外面一圈是分泌胰液的腺泡）和一角肝脏（肝细胞里存着糖原颗粒）。
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Flow } from './flow'
import { rng, type V3 } from './kit'
import { gel, wet } from './mats'
import { blobGeo } from './scene1'
import { curveOf } from './sdf'

export const HC = { glucose: '#ffffff', insulin: '#ffd53d', glucagon: '#ff7038', b: '#5b9ff0', a: '#f08a4a', glycogen: '#ffe28a' }
/** 胰岛里的细胞：紧挨着排，朝镜头剖开 */
const CELLS = (() => {
  const r = rng(77), out: { p: V3; s: number; a: boolean; e: V3 }[] = [], R = 2.95, d = 0.92
  for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) for (let k = -4; k <= 4; k++) {
    const x = (i + (j & 1) * 0.5 + (k & 1) * 0.25) * d, y = j * d * 0.87, z = k * d * 0.84, q = Math.hypot(x, y, z)
    if (q > R || z > 1.0) continue
    out.push({ p: [x + (r() - 0.5) * 0.16, y + (r() - 0.5) * 0.16, z + (r() - 0.5) * 0.16], s: 0.5 + r() * 0.07, a: q > R * 0.7 && r() < 0.42, e: [r() * 6, r() * 6, r() * 6] })
  }
  return out
})()
/** 穿过胰岛的毛细血管，各走各的 */
export const CAPS: V3[][] = [
  [[-5.6, 1.6, -0.2], [-3.6, 1.5, 0.7], [-1.9, 0.75, 1.55], [0, 1.2, 1.6], [1.9, 0.4, 1.5], [3.2, -1.2, 0.9], [3.6, -3.2, 0.6], [3.1, -4.6, 0.3]],
  [[-4.4, 1.65, 0.35], [-2.8, 0.1, 1.2], [-1.5, -1.0, 1.6], [0.2, -0.7, 1.75], [1.4, -1.6, 1.45], [2.7, -2.4, 1.0], [3.5, -3.1, 0.65]],
]
const main = curveOf(CAPS[0]), side = curveOf(CAPS[1])
/** ins、glu：胰岛素、胰高血糖素的相对值（平时 100）；g：血糖；hurt：B 细胞受损 */
export function Islet({ ins, glu, g, hurt }: { ins: number; glu: number; g: number; hurt: boolean }) {
  const ref = { b: useRef<THREE.InstancedMesh>(null), a: useRef<THREE.InstancedMesh>(null), n: useRef<THREE.InstancedMesh>(null) }
  const q = useMemo(() => {
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3()
    const mk = (l: typeof CELLS) => l.map(c => M.compose(P.set(...c.p), Q.setFromEuler(E.set(...c.e)), S.set(c.s * 1.05, c.s * 0.95, c.s)).clone())
    const b = CELLS.filter(c => !c.a), a = CELLS.filter(c => c.a), front = CELLS.filter(c => c.p[2] > -0.6)
    return { b: mk(b), a: mk(a), n: front.map(c => M.compose(P.set(c.p[0] + 0.04, c.p[1], c.p[2] + c.s * 0.72), Q.identity(), S.setScalar(c.s * 0.36)).clone()) }
  }, [])
  const set = (m: THREE.InstancedMesh | null, l: THREE.Matrix4[]) => { if (!m) return; l.forEach((x, i) => m.setMatrixAt(i, x)); m.instanceMatrix.needsUpdate = true }
  const m = useMemo(() => ({ b: wet(HC.b, { emissive: new THREE.Color(HC.b), emissiveIntensity: 0.1 }), a: wet(HC.a, { emissive: new THREE.Color(HC.a), emissiveIntensity: 0.1 }), n: wet('#33305f', { transparent: true, opacity: 0.8 }), cap: gel('#e0474b', 0.42), acini: wet('#c9a2c4') }), [])
  const geo = useMemo(() => {
    const cell = blobGeo(5, 0.14, 5), r = rng(9), ac: THREE.BufferGeometry[] = []
    // 腺泡：一圈细胞围成小球，排在胰岛后面和四周
    for (let i = 0; i < 26; i++) { const a = i * 2.39996, rr = 3.35 + (i % 3) * 0.5, x = Math.cos(a) * rr, y = Math.sin(a) * rr * 0.96, z = -1.5 - r() * 1.4; for (let k = 0; k < 7; k++) { const b = k * 0.9; ac.push(new THREE.SphereGeometry(0.36, 12, 9).translate(x + Math.cos(b) * 0.36, y + Math.sin(b) * 0.36, z + (k % 2) * 0.22)) } }
    return { cell, acini: mergeGeometries(ac), c1: new THREE.TubeGeometry(main, 120, 0.3, 16), c2: new THREE.TubeGeometry(side, 90, 0.22, 14) }
  }, [])
  const hold = useRef({ b: 0.1, a: 0.1, h: 0 })
  useFrame(({ clock }, dt) => {
    const k = 1 - Math.exp(-Math.min(dt, 0.05) / 0.4), c = hold.current, beat = 0.85 + 0.15 * Math.sin(clock.elapsedTime * 4)
    c.b += ((hurt ? 0.0 : 0.06 + 0.75 * Math.max(0, (ins - 100) / 300)) - c.b) * k; c.a += (0.06 + 0.9 * Math.max(0, (glu - 100) / 200) - c.a) * k; c.h += ((hurt ? 1 : 0) - c.h) * k
    m.b.emissiveIntensity = c.b * beat; m.a.emissiveIntensity = c.a * beat; m.b.color.set(HC.b).lerp(GREY, c.h * 0.8)
  })
  return <group>
    <mesh geometry={geo.acini} material={m.acini} receiveShadow />
    <instancedMesh ref={r => { ref.b.current = r; set(r, q.b) }} args={[geo.cell, m.b, q.b.length]} castShadow receiveShadow frustumCulled={false} />
    <instancedMesh ref={r => { ref.a.current = r; set(r, q.a) }} args={[geo.cell, m.a, q.a.length]} castShadow receiveShadow frustumCulled={false} />
    <instancedMesh ref={r => { ref.n.current = r; set(r, q.n) }} args={[undefined, m.n, q.n.length]} frustumCulled={false}><sphereGeometry args={[1, 14, 10]} /></instancedMesh>
    <mesh geometry={geo.c1} material={m.cap} renderOrder={6} /><mesh geometry={geo.c2} material={m.cap} renderOrder={6} />
    <Flow path={CAPS[0]} n={70} density={Math.min(1, g / 15)} speed={0.07} size={0.075} color={HC.glucose} spread={0.18} seed={2} glow={1} />
    <Flow path={CAPS[0]} n={60} density={ins / 420} speed={0.07} size={0.1} color={HC.insulin} spread={0.18} seed={3} band={[0.3, 1]} />
    <Flow path={CAPS[1]} n={44} density={ins / 420} speed={0.08} size={0.09} color={HC.insulin} spread={0.12} seed={4} band={[0.25, 1]} />
    <Flow path={CAPS[0]} n={60} density={glu / 320} speed={0.07} size={0.1} color={HC.glucagon} spread={0.18} seed={5} band={[0.2, 1]} />
  </group>
}
const GREY = new THREE.Color('#6b6f78')

// ---------- 肝脏一角 ----------
const HEX: V3[] = (() => { const o: V3[] = []; for (let j = 0; j < 3; j++) for (let i = 0; i < 5 - (j % 2); i++) o.push([(i - 2 + (j % 2) * 0.5) * 1.5, (j - 1) * 1.3, -0.06 * ((i - 2) ** 2)]); return o })()
export const LIVER_VES: V3[] = [[0.0, 3.9, 0.2], [0.4, 2.8, 0.5], [2.2, 2.35, 0.7], [3.9, 1.6, 0.6], [4.2, 0, 0.6], [3.6, -1.7, 0.65], [1.5, -2.2, 0.7], [-1.5, -2.15, 0.7], [-4.4, -2.1, 0.3]]
/** store：糖原多少（0–1）；flow：葡萄糖的进出，1 往细胞里存，−1 往血里放，0 不动 */
export function Liver({ store, flow, vessel = true }: { store: number; flow: number; vessel?: boolean }) {
  const g = useMemo(() => {
    const s = new THREE.Shape(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + Math.PI / 6, x = Math.cos(a) * 0.74, y = Math.sin(a) * 0.74; if (i) s.lineTo(x, y); else s.moveTo(x, y) } s.closePath()
    const cell = new THREE.ExtrudeGeometry(s, { depth: 0.5, bevelEnabled: true, bevelThickness: 0.16, bevelSize: 0.1, bevelSegments: 4 }); cell.translate(0, 0, -0.5)
    return { cells: mergeGeometries(HEX.map(p => cell.clone().translate(p[0], p[1], p[2]))), nuc: mergeGeometries(HEX.map(p => new THREE.SphereGeometry(0.21, 18, 14).scale(1, 1, 0.5).translate(p[0] + 0.02, p[1], p[2] + 0.2))), ves: new THREE.TubeGeometry(curveOf(LIVER_VES), 120, 0.3, 16) }
  }, [])
  const m = useMemo(() => ({ c: wet('#a8533f', { sheenColor: new THREE.Color('#ffb59a') }), n: wet('#4a1f33'), v: gel('#e0474b', 0.42), gl: new THREE.MeshPhysicalMaterial({ color: HC.glycogen, emissive: new THREE.Color('#ffb52e'), emissiveIntensity: 0.55, roughness: 0.35 }) }), [])
  const grains = useMemo(() => { const r = rng(15); return HEX.flatMap(p => Array.from({ length: 20 }, () => { const a = r() * 6.283, q = 0.29 + r() * 0.33; return { p: [p[0] + Math.cos(a) * q, p[1] + Math.sin(a) * q, p[2] + 0.2 + r() * 0.06] as V3, s: 0.06 + r() * 0.035, k: r() } })) }, [])
  const ref = useRef<THREE.InstancedMesh>(null), cur = useRef(store)
  useFrame((_, dt) => { cur.current += (store - cur.current) * (1 - Math.exp(-Math.min(dt, 0.05) / 0.9)); const im = ref.current; if (!im) return; const M = new THREE.Matrix4(); grains.forEach((e, i) => { const v = e.s * Math.min(1, Math.max(0.001, (cur.current - e.k) * 8 + 0.5)); im.setMatrixAt(i, M.makeScale(v, v, v).setPosition(...e.p)) }); im.instanceMatrix.needsUpdate = true })
  return <group>
    <mesh geometry={g.cells} material={m.c} castShadow receiveShadow /><mesh geometry={g.nuc} material={m.n} />
    <instancedMesh ref={ref} args={[undefined, m.gl, grains.length]} frustumCulled={false}><icosahedronGeometry args={[1, 1]} /></instancedMesh>
    {vessel && <mesh geometry={g.ves} material={m.v} renderOrder={6} />}
    {[-1.5, 0, 1.5].map((x, i) => <Flow key={x} path={flow >= 0 ? [[x, -2.1, 0.75], [x + 0.2, -1.6, 0.8], [x, -0.9, 0.55]] : [[x, -0.9, 0.55], [x + 0.2, -1.6, 0.8], [x, -2.1, 0.75]]} n={9} density={Math.abs(flow)} speed={0.35} size={0.08} color={HC.glucose} spread={0.16} seed={i + 30} glow={1} />)}
  </group>
}
