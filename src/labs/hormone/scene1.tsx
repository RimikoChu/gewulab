// 激素调节和稳态 · 第 1 课的场景：展台上一只剖开的内环境模型——毛细血管、组织细胞、毛细淋巴管，三种液体三种颜色；
// 旁边一支离心后分层的血样、一小段消化道。原点在模型底板正中，模型比真实的大几万倍（示意）。
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { Metal, disc, lathe, shell, type Label, type RY } from '@/lab-kit'
import { Flow, taper } from './flow'
import { lerp, rng, smooth, type Story, type V3 } from './kit'
import { gel, clearGlass, wet } from './mats'
import { THINGS, type Where } from './physics'
import { curveOf, fbm } from './sdf'
import { Room, TOP, X } from './world'

const O: V3 = [X.one, TOP + 0.55, 0]
const C1 = { plasma: '#f0cf63', tissue: '#f4dfa2', lymph: '#7fcf8e', water: '#39a8ff' }
// ---------- 走向 ----------
const CAP: V3[] = [[-5.6, 1.25, 0.1], [-3.4, 1.35, 0.2], [-1.2, 1.12, 0.25], [1.2, 1.3, 0.2], [3.4, 1.16, 0.2], [5.6, 1.3, 0.1]]
const LYM: V3[] = [[-1.5, 3.55, 0.05], [-0.4, 3.78, 0.1], [1.2, 3.95, 0.1], [2.8, 4.1, 0.05], [4.3, 4.35, 0], [5.5, 4.25, 0], [6.15, 3.4, 0.05], [6.2, 2.3, 0.1], [5.75, 1.6, 0.1], [5.2, 1.32, 0.12]]
const cap = curveOf(CAP), lym = curveOf(LYM)
const lymR = (t: number) => t < 0.05 ? 0.12 + 0.42 * Math.sqrt(t / 0.05) : t < 0.5 ? 0.54 : lerp(0.54, 0.34, smooth(0.5, 0.75, t))

/** 一个略有起伏的细胞 */
const BASE = new Map<number, THREE.BufferGeometry>()
const base = (d: number) => { let g = BASE.get(d); if (!g) { const i = new THREE.IcosahedronGeometry(1, d); i.deleteAttribute('uv'); i.deleteAttribute('normal'); g = mergeVertices(i, 1e-4); BASE.set(d, g) } return g }
export function blobGeo(seed: number, amp = 0.16, detail = 8) {
  const g = base(detail).clone(), p = g.attributes.position, v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); const k = 1 + amp * fbm(v.x * 1.5 + seed * 3.1, v.y * 1.5, v.z * 1.5 + seed, 3); p.setXYZ(i, v.x * k, v.y * k, v.z * k) }
  g.computeVertexNormals(); return g
}
/** 组织细胞：位置、大小。水肿时往外让开 */
const CELLS: { at: V3; s: V3; seed: number }[] = [
  { at: [-4.3, 3.45, -0.35], s: [1.05, 0.8, 0.85], seed: 1 }, { at: [-2.55, 2.85, 0.15], s: [0.92, 0.62, 0.75], seed: 2 }, { at: [-2.9, 4.35, -0.5], s: [0.95, 0.66, 0.8], seed: 3 },
  { at: [-0.45, 2.55, 0.05], s: [1.0, 0.52, 0.75], seed: 4 }, { at: [1.75, 2.7, 0.0], s: [1.02, 0.58, 0.8], seed: 5 }, { at: [3.95, 2.85, -0.1], s: [0.92, 0.66, 0.8], seed: 6 }, { at: [-4.55, 2.2, -1.2], s: [0.8, 0.6, 0.7], seed: 7 }, { at: [0.4, 4.9, -1.2], s: [1.2, 0.5, 0.7], seed: 8 }, { at: [3.0, 3.3, -1.7], s: [1.1, 0.7, 0.7], seed: 9 },
]
function Cells({ swell }: { swell: number }) {
  const g = useMemo(() => CELLS.map(c => blobGeo(c.seed)), [])
  const m = useMemo(() => ({ body: new THREE.MeshPhysicalMaterial({ color: '#f0a0a6', transparent: true, opacity: 0.5, roughness: 0.42, clearcoat: 0.5, sheen: 0.6, sheenColor: new THREE.Color('#ffd6dc') }), nuc: wet('#7a2f86', { emissive: new THREE.Color('#5a1c6a'), emissiveIntensity: 0.4 }), mito: wet('#f0a25a') }), [])
  const refs = useRef<(THREE.Group | null)[]>([]), cur = useRef(0)
  useFrame((_, dt) => {
    cur.current += (swell - cur.current) * (1 - Math.exp(-Math.min(dt, 0.05) / 0.9)); const k = cur.current
    CELLS.forEach((c, i) => { const r = refs.current[i]; if (!r) return; r.position.set(c.at[0] * (1 + 0.04 * k), 1.2 + (c.at[1] - 1.2) * (1 + 0.2 * k), c.at[2] - 0.15 * k); const s = 1 - 0.2 * k; r.scale.set(c.s[0] * s, c.s[1] * s, c.s[2] * s) })
  })
  return <>{CELLS.map((c, i) => <group key={i} ref={e => { refs.current[i] = e }} position={c.at} scale={c.s}>
    <mesh position={[0.12, 0.02, 0.66]} scale={[0.38, 0.44, 0.36]}><sphereGeometry args={[1, 24, 18]} /><primitive object={m.nuc} attach="material" /></mesh>
    {[[-0.52, 0.24, 0.68], [-0.35, -0.42, 0.72], [0.58, -0.3, 0.64]].map((p, j) => <mesh key={j} position={p as V3} rotation-z={j * 1.1} scale={[0.15, 0.07, 0.09]}><capsuleGeometry args={[1, 1.6, 6, 12]} /><primitive object={m.mito} attach="material" /></mesh>)}
    <mesh geometry={g[i]} material={m.body} castShadow />
  </group>)}</>
}
/** 红细胞：中间凹的圆盘，顺着血流慢慢走 */
const discRBC = () => lathe([[0, -0.05], [0.12, -0.06], [0.24, -0.1], [0.32, -0.085], [0.36, 0], [0.32, 0.085], [0.24, 0.1], [0.12, 0.06], [0, 0.05]] as RY[], { segs: 32, crease: 80 })
function RBCs() {
  const ref = useRef<THREE.InstancedMesh>(null), g = useMemo(discRBC, []), mat = useMemo(() => wet('#d21f26', { sheen: 0, emissive: new THREE.Color('#7a0509'), emissiveIntensity: 0.5 }), [])
  const s = useMemo(() => { const r = rng(5); return Array.from({ length: 13 }, (_, i) => ({ u: (i + r() * 0.5) / 13, y: (r() - 0.5) * 0.55, z: -0.3 + r() * 0.35, a: r() * 6, b: r() * 0.9 - 0.45, w: 0.2 + r() * 0.3 })) }, [])
  useFrame(({ clock }) => {
    const m = ref.current; if (!m) return; const t = clock.elapsedTime, M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), one = new THREE.Vector3()
    s.forEach((c, i) => { const u = (c.u + t * 0.016) % 1; cap.getPointAt(u, p); p.y += c.y; p.z += c.z; const k = Math.min(1, u * 22, (1 - u) * 22); m.setMatrixAt(i, M.compose(p, q.setFromEuler(e.set(1.0 + Math.sin(t * c.w + c.a) * 0.45, 0.3, c.b + Math.sin(t * c.w * 0.7) * 0.3)), one.setScalar(k + 1e-4))) })
    m.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={ref} args={[g, mat, 13]} frustumCulled={false} castShadow />
}
/** 一个水分子：一个氧两个氢，外面一圈柔光 */
export function Water({ s = 1 }: { s?: number }) {
  const m = useMemo(() => ({ o: wet('#2a8ff0', { emissive: new THREE.Color('#1f7fe6'), emissiveIntensity: 0.7 }), h: wet('#f4fbff', { emissive: new THREE.Color('#9fd4ff'), emissiveIntensity: 0.4 }), halo: new THREE.MeshBasicMaterial({ color: '#6cc4ff', transparent: true, opacity: 0.2, depthWrite: false }) }), [])
  return <group scale={s}>
    <mesh material={m.o}><sphereGeometry args={[0.2, 24, 18]} /></mesh>
    {[-0.91, 0.91].map(a => <mesh key={a} material={m.h} position={[Math.sin(a) * 0.21, -Math.cos(a) * 0.21, 0.02]}><sphereGeometry args={[0.12, 20, 14]} /></mesh>)}
    <mesh material={m.halo} renderOrder={9}><sphereGeometry args={[0.4, 24, 18]} /></mesh>
  </group>
}
const IN_CAP: V3 = [-1.75, 1.2, 0.62], IN_TIS: V3 = [-1.5, 2.95, 0.95], IN_LYM: V3 = [1.1, 3.95, 0.35], BACK: V3 = [2.75, 1.25, 0.65]
const PATHS = {
  out: curveOf([[-3.6, 1.35, 0.6], IN_CAP, [-1.6, 2.0, 0.9], IN_TIS]),
  lym: curveOf([IN_TIS, [-1.75, 3.5, 0.95], [-1.0, 3.75, 0.55], [0.1, 3.85, 0.35], IN_LYM]),
  home: curveOf([IN_LYM, [2.8, 4.1, 0.3], [4.3, 4.35, 0.25], [5.5, 4.25, 0.25], [6.15, 3.4, 0.3], [6.2, 2.3, 0.35], [5.75, 1.6, 0.35], [5.0, 1.3, 0.45], [4.2, 1.2, 0.55]]),
  again: curveOf([[4.2, 1.2, 0.55], [3.3, 1.2, 0.65], [2.9, 2.0, 1.0], [2.75, 2.25, 1.05], [2.3, 2.0, 1.0], BACK]),
  bump: curveOf([IN_LYM, [0.45, 3.88, 0.35], [0.42, 3.88, 0.35], IN_LYM]),
}
/** 已经走过的那几条路各画一支箭头 */
function Arrow({ pts, on, color }: { pts: V3[]; on: boolean; color: string }) {
  const g = useMemo(() => { const c = curveOf(pts), d = c.getTangentAt(1), e = c.getPointAt(1); const cone = new THREE.ConeGeometry(0.16, 0.36, 18); cone.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d)); cone.translate(e.x, e.y, e.z); return mergeGeometries([new THREE.TubeGeometry(c, 30, 0.055, 8), cone]) }, [pts])
  return <mesh geometry={g} renderOrder={10}><meshBasicMaterial color={on ? color : '#ffffff'} transparent opacity={on ? 1 : 0.16} depthTest={false} toneMapped={false} /></mesh>
}
const ARW: V3[][] = [[[-1.15, 1.5, 1.15], [-1.0, 1.9, 1.2], [-1.1, 2.35, 1.2]], [[-2.2, 3.35, 1.05], [-1.9, 3.75, 1.0], [-1.3, 3.8, 0.85]], [[6.75, 3.7, 0.4], [6.82, 2.7, 0.45], [6.45, 1.75, 0.5]], [[3.1, 2.35, 1.15], [3.0, 1.95, 1.2], [3.1, 1.5, 1.15]]]

function Model({ story, back, swell }: { story: Story; back: Story; swell: number }) {
  const g = useMemo(() => {
    const rr = (t: number) => 0.88 + 0.03 * Math.sin(t * 40)
    const nuclei: THREE.BufferGeometry[] = []
    for (let i = 0; i < 9; i++) { const p = cap.getPointAt((i + 0.5) / 9), a = [2.2, 3.6, 4.4, 2.7, 1.9][i % 5]; nuclei.push(new THREE.SphereGeometry(1, 14, 10).scale(0.3, 0.1, 0.18).rotateX(-a).translate(p.x, p.y + Math.sin(a + Math.PI / 2) * 0.9 * 0, p.z).translate(0, -Math.cos(a) * 0.93, -Math.abs(Math.sin(a)) * 0.93)) }
    // 毛细淋巴管的瓣：一对朝前合拢的薄片
    const flap = (t: number) => { const p = lym.getPointAt(t), d = lym.getTangentAt(t), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d); const c = new THREE.CylinderGeometry(0.1, 0.5, 0.5, 20, 4, true, Math.PI * 0.55, Math.PI * 1.1); c.applyQuaternion(q); c.translate(p.x, p.y, p.z); return c }
    return {
      capOut: taper(cap, t => rr(t) + 0.09, 130, 40, [0.0, 0.0]), capIn: taper(cap, rr, 130, 40), nuclei: mergeGeometries(nuclei), lym: taper(lym, t => lymR(t), 150, 32), lymIn: taper(lym, t => lymR(t) * 0.93, 150, 32), flaps: mergeGeometries([0.1, 0.3, 0.47].map(flap)),
      plasma: taper(cap, t => rr(t) - 0.02, 80, 32),
    }
  }, [])
  // 朝镜头剖开：把管子面向镜头（+z）的那一条去掉。按法线方向丢弃，比按角度挑面干净
  const m = useMemo(() => {
    const cut = (mat: THREE.MeshPhysicalMaterial, c: number) => { mat.side = THREE.DoubleSide; mat.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObjN;').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvObjN = normal;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vObjN;').replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\nif (normalize(vObjN).z > ${c.toFixed(2)}) discard;`) }; mat.customProgramCacheKey = () => `hormone-cut-${c}`; return mat }
    return { wall: cut(wet('#d8606a'), 0.42), inner: cut(wet('#e98a86'), 0.42), nuc: wet('#8f3550'), plasma: gel(C1.plasma, 0.16), lym: cut(wet('#5fb06f'), 0.35), lymIn: cut(wet('#9fdba4'), 0.35), flap: wet('#c9f0c4', { side: THREE.DoubleSide }), tissue: gel('#ffe9a6', 0.24, { side: THREE.FrontSide, emissive: new THREE.Color('#e8b94a'), emissiveIntensity: 0.5 }), lymph: gel(C1.lymph, 0.35) }
  }, [])
  const mol = useRef<THREE.Group>(null), block = useRef<THREE.Group>(null), sw = useRef(0)
  useFrame(({ clock }, dt) => {
    sw.current += (swell - sw.current) * (1 - Math.exp(-Math.min(dt, 0.05) / 0.9)); block.current?.scale.set(1, 1 + 0.2 * sw.current, 1 + 0.06 * sw.current); m.tissue.opacity = 0.24 + 0.08 * sw.current
    const r = mol.current; if (!r) return
    const t = story.ref.current, b = back.ref.current
    if (b > 0 && b < 1) PATHS.bump.getPoint(b, r.position)
    else if (t <= 1) PATHS.out.getPointAt(smooth(0, 1, t), r.position)
    else if (t <= 2) PATHS.lym.getPointAt(smooth(1, 2, t), r.position)
    else if (t <= 3) PATHS.home.getPointAt(smooth(2, 3, t), r.position)
    else PATHS.again.getPointAt(smooth(3, 4, t), r.position)
    const e = clock.elapsedTime; r.position.y += 0.04 * Math.sin(e * 2.1); r.rotation.set(0.3 * Math.sin(e * 0.9), e * 0.7, 0.4 * Math.sin(e * 1.2))
  })
  return <>
    <mesh geometry={g.capIn} material={m.inner} receiveShadow /><mesh geometry={g.capOut} material={m.wall} castShadow /><mesh geometry={g.nuclei} material={m.nuc} />
    <mesh geometry={g.plasma} material={m.plasma} renderOrder={2} />
    <RBCs />
    <Flow path={CAP} n={46} density={1 - 0.8 * swell} speed={0.018} size={0.075} color="#ffc93d" spread={0.62} seed={4} glow={1.05} />
    <mesh geometry={g.lymIn} material={m.lymIn} /><mesh geometry={g.lym} material={m.lym} castShadow /><mesh geometry={g.flaps} material={m.flap} />
    <Flow path={LYM} n={30} speed={0.02} size={0.05} color="#eaffd8" spread={0.3} seed={8} glow={0.95} />
    <Cells swell={swell} />
    {/* 组织液：细胞之间淡黄色的一整块 */}
    <group ref={block} position={[0, 0.32, -0.75]}><RoundedBox args={[11.0, 5.0, 3.5]} radius={0.42} smoothness={4} position={[0, 2.5, 0]} renderOrder={6}><primitive object={m.tissue} attach="material" /></RoundedBox></group>
    <group ref={mol}><Water s={1.15} /></group>
  </>
}

/** 一支离心后的血样，立在小架子上：上层血浆，中间一薄层，下层血细胞 */
function Sample() {
  const g = useMemo(() => { const r = 0.36, p: RY[] = []; for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 2; p.push([Math.sin(a) * r, r - Math.cos(a) * r]) } return { glass: shell([...p, [r, 3.7]], 0.03, { segs: 40, crease: 50 }), cap: lathe([[0, 3.45], [0.3, 3.45], [0.32, 3.68], [0.42, 3.7], [0.45, 3.78], [0.45, 4.2], [0.4, 4.28], [0, 4.28]] as RY[]), red: lathe([...p.map(([a, b]) => [a * 0.9, b * 0.95 + 0.03] as RY), [0.325, 1.5], [0, 1.5]]), base: disc(0.9, 0.22), ring: disc(0.62, 0.14, { hole: 0.38 }) } }, [])
  return <group position={[-6.35, -0.06, 1.2]} scale={0.82}>
    <mesh geometry={g.base} castShadow receiveShadow><Metal kind="aluminum" grain="turned" /></mesh>
    <mesh geometry={g.ring} position-y={2.5} castShadow><Metal kind="aluminum" grain="turned" /></mesh>
    {[-0.52, 0.52].map(x => <mesh key={x} position={[x, 1.3, 0]} castShadow><cylinderGeometry args={[0.05, 0.05, 2.5, 14]} /><Metal kind="chrome" /></mesh>)}
    <group position-y={0.2}>
      <mesh geometry={g.red}><meshPhysicalMaterial color="#6e0f14" roughness={0.3} clearcoat={0.6} /></mesh>
      <mesh position-y={1.55}><cylinderGeometry args={[0.325, 0.325, 0.1, 32]} /><meshStandardMaterial color="#efe0c4" roughness={0.6} /></mesh>
      <mesh position-y={2.4} renderOrder={4}><cylinderGeometry args={[0.325, 0.325, 1.6, 32]} /><meshPhysicalMaterial color="#f2c84a" roughness={0.2} transparent opacity={0.82} emissive="#b98a14" emissiveIntensity={0.25} /></mesh>
      <mesh geometry={g.cap} castShadow><meshStandardMaterial color="#7a5bb0" roughness={0.5} /></mesh>
      <mesh geometry={g.glass} material={useMemo(() => clearGlass(0.06, 0.5), [])} renderOrder={7} />
    </group>
  </group>
}
/** 一小段消化道：剖开一半，里面有一层绒毛；它和外界相通 */
function Gut() {
  const g = useMemo(() => {
    const v: THREE.BufferGeometry[] = [], r = rng(3)
    for (let i = 0; i < 12; i++) for (let j = 0; j < 9; j++) { const a = Math.PI * (0.08 + 0.84 * (j + r() * 0.5) / 9), y = 0.12 + i * 0.13; v.push(new THREE.CapsuleGeometry(0.045, 0.12, 4, 8).rotateZ(Math.PI / 2).translate(-0.48, 0, 0).rotateY(-a - Math.PI * 1.0 + Math.PI).translate(0, y, 0)) }
    return { out: new THREE.CylinderGeometry(0.72, 0.72, 1.7, 40, 1, true, Math.PI / 2, Math.PI), inn: new THREE.CylinderGeometry(0.58, 0.58, 1.7, 40, 1, true, Math.PI / 2, Math.PI), top: new THREE.RingGeometry(0.58, 0.72, 40, 1, 0, Math.PI), villi: mergeGeometries(v) }
  }, [])
  const m = useMemo(() => ({ w: wet('#d8837c', { side: THREE.DoubleSide }), i: wet('#eeb0a2', { side: THREE.DoubleSide }), v: wet('#f3a99a') }), [])
  return <group position={[4.7, -0.04, 2.9]} scale={0.82}>
    <mesh geometry={useMemo(() => disc(0.95, 0.16), [])} castShadow receiveShadow><meshStandardMaterial color="#e6e7e1" roughness={0.5} /></mesh>
    <group position-y={0.16}>
      <mesh geometry={g.out} material={m.w} position-y={0.85} castShadow /><mesh geometry={g.inn} material={m.i} position-y={0.85} />
      <mesh geometry={g.top} material={m.w} position-y={1.7} rotation-x={-Math.PI / 2} /><mesh geometry={g.villi} material={m.v} />
      {[-0.72 + 0.07, 0.65].map(x => <mesh key={x} position={[x, 0.85, 0]} material={m.w}><boxGeometry args={[0.14, 1.7, 0.02]} /></mesh>)}
    </group>
  </group>
}
const WHERE: Record<Where, V3[]> = { plasma: [[-4.3, 0.98, 1.0], [1.3, 1.0, 1.0]], redcell: [[3.1, 1.05, 1.0]], cell: [[3.95, 2.95, 0.7]], tissue: [[0.65, 3.15, 1.0]], lymph: [[2, 4, 1]], gut: [[4.7, 1.75, 2.9]] }

export default function Scene1({ story, back, swell, passed, placed, pos }: { story: Story; back: Story; swell: number; passed: boolean[]; placed: string[]; pos: string }) {
  const at = (p: V3): V3 => [O[0] + p[0], O[1] + p[1], O[2] + p[2]]
  const used: Partial<Record<Where, number>> = {}
  const labels: Label[] = [
    { id: 'n1', at: at([-5.2, 0.15, 1.3]), ax: 0, className: 'scene-tag -translate-y-1/2', children: <><small>毛细血管里</small>血浆</> },
    { id: 'n2', at: at([-4.9, 5.0, 1.0]), ax: 0, className: 'scene-tag -translate-y-1/2', children: <><small>细胞之间</small>组织液</> },
    { id: 'n3', at: at([3.2, 5.0, 0.5]), ax: 0.5, className: 'scene-tag -translate-y-1/2', children: <><small>毛细淋巴管里</small>淋巴液</> },
    { id: 'n4', at: at([-6.75, 3.95, 1.2]), ax: 0, name: true, className: 'scene-name -translate-y-1/2', children: '离心后的血样，上层是血浆' },
    { id: 'n5', at: at([4.7, -0.3, 3.7]), ax: 0.5, name: true, className: 'scene-name -translate-y-1/2', children: '消化道的一段' },
    { id: 'mol', at: at([0.3, -0.35, 1.9]), ax: 0.5, className: 'scene-tag key -translate-y-1/2', children: <><small>这个水分子在</small>{pos}</> },
  ]
  for (const id of placed) { const t = THINGS.find(x => x.id === id)!, k = used[t.where] ?? 0; used[t.where] = k + 1; labels.push({ id: `p-${id}`, at: at(WHERE[t.where][Math.min(k, WHERE[t.where].length - 1)]), ax: 0.5, className: 'scene-tag pop -translate-y-1/2', style: { fontSize: 14 }, children: t.name }) }
  return <Room at="one" labels={labels}>
    <group position={O}>
      <RoundedBox args={[16.4, 0.5, 8]} radius={0.2} smoothness={4} position={[-0.2, -0.28, 0.6]} castShadow receiveShadow><meshStandardMaterial color="#e4e6e0" roughness={0.45} /></RoundedBox>
      <Model story={story} back={back} swell={swell} />
      {ARW.map((p, i) => <Arrow key={i} pts={p} on={passed[i]} color={['#ffe04a', '#8dff9e', '#8dff9e', '#ffe04a'][i]} />)}
      <Sample /><Gut />
    </group>
  </Room>
}
