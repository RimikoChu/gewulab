// 激素调节和稳态 · 第 3 课的场景：科学史展台上的一套器官模型（一段小肠、胰腺和胰管、连着两者的血管和神经），旁边研钵、注射器；
// 展台东头站着一尊半透明的人体，标着六处内分泌腺。模型比真实的大几倍；血液真实的走法要经过心脏，这里画成一根直通的管（示意）。
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Metal, disc, type Label } from '@/lab-kit'
import { ORGAN_AT, STAND_Y, Standing, type Organ } from './body'
import { taper } from './flow'
import { Cylinder, Hand, Mortar, Syringe } from './gear'
import { useJob } from './job'
import { lerp, rng, smooth, type Story, type V3 } from './kit'
import { gel, wet } from './mats'
import { GLANDS, STEPS3, secretes, type GlandId, type Step3 } from './physics'
import { curveOf, ellipsoid, fbm, lin, mix3, noise, roundCone, sminAll, sstep, surfaceNetsGen } from './sdf'
import { Room, TOP, X } from './world'

const O: V3 = [X.three - 1, TOP + 0.95, 0]
// ---------- 形体 ----------
const GUT: V3[] = [[-0.2, 4.75, 0], [-1.7, 5.0, 0], [-3.3, 4.6, 0], [-4.2, 3.3, 0], [-4.05, 1.8, 0], [-2.8, 0.8, 0], [-1.1, 0.62, 0], [0.5, 0.95, 0]]
const VES: V3[] = [[-4.5, 1.7, -0.35], [-5.3, 1.0, 0.1], [-4.9, 0.05, 1.0], [-3.2, -0.35, 1.6], [-0.8, -0.4, 1.75], [2.0, -0.35, 1.5], [4.3, 0.1, 1.0], [5.2, 1.6, 0.4], [4.9, 3.3, 0.2], [3.7, 4.15, 0.2], [2.3, 3.75, 0.2], [1.2, 3.2, 0.1]]
const gutC = curveOf(GUT), vesC = curveOf(VES)
/** 静脉上扎针的地方在全程的哪里 */
const PRICK = 0.33, MOUTH: V3 = [0.15, 4.9, 0]
const pan = (x: number, y: number, z: number) => {
  const d = sminAll([ellipsoid(x, y, z, [-1.7, 2.75, 0], [1.25, 1.2, 0.72]), roundCone(x, y, z, [-1.1, 3.0, 0], [3.4, 3.85, -0.1], 0.82, 0.5), ellipsoid(x, y, z, [3.3, 3.85, -0.1], [0.75, 0.6, 0.5])], 0.5)
  const c = noise(x * 2.1, y * 2.1, z * 2.1), l = Math.abs(noise(x * 4.6 + 7, y * 4.6, z * 4.6))
  return d - 0.09 * c + 0.036 * Math.exp(-l * l / 0.014) - 0.03
}
export function* bellyGen() {
  const a = lin('#f2c396'), b = lin('#dd9d74'), c = lin('#f9dcb8')
  return yield* surfaceNetsGen(pan, [[-3.4, 1.0, -1.2], [4.6, 5.0, 1.2]], 0.05, p => { const l = Math.abs(noise(p[0] * 4.6 + 7, p[1] * 4.6, p[2] * 4.6)), n = 0.5 + 0.5 * fbm(p[0] * 2, p[1] * 2, p[2] * 2, 2); return mix3(mix3(a, c, n), b, 0.7 * (1 - sstep(0.02, 0.17, l))) })
}
/** 胰腺：表面一团团的小叶，前面看得见胰管，散着几处胰岛 */
export function Pancreas({ hot = 0 }: { hot?: number }) {
  const g = useJob('belly', bellyGen)
  const m = useMemo(() => wet(null, { emissive: new THREE.Color('#b98bff'), emissiveIntensity: 0 }), []), isl = useMemo(() => wet('#ff7d9c', { emissive: new THREE.Color('#ff5a86'), emissiveIntensity: 0.35 }), [])
  const spots = useMemo(() => [[-2.0, 3.2, 0.66], [-1.2, 2.4, 0.7], [-0.2, 3.35, 0.74], [0.9, 3.2, 0.72], [1.8, 3.8, 0.58], [2.7, 3.65, 0.53]] as V3[], [])
  useFrame((_, dt) => { m.emissiveIntensity += (0.4 * hot - m.emissiveIntensity) * (1 - Math.exp(-Math.min(dt, 0.05) / 0.3)) })
  return <>{g && <mesh geometry={g} material={m} castShadow receiveShadow />}{spots.map((p, i) => <mesh key={i} position={p} scale={[0.17, 0.14, 0.1]} material={isl}><sphereGeometry args={[1, 16, 12]} /></mesh>)}</>
}
/** 一段小肠：朝镜头剖开一半，里面一圈圈皱褶，长满绒毛。wet 是盐酸流到哪里（0–1） */
export function Intestine({ curve = gutC, r = 0.82, win = [0.2, 0.96], glow = 0, villi = 900 }: { curve?: THREE.CatmullRomCurve3; r?: number; win?: [number, number]; glow?: number; villi?: number }) {
  const g = useMemo(() => {
    const rd = rng(21), N = 200, pts = curve.getSpacedPoints(N), T = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), B = new THREE.Vector3(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3()
    const tuft = new THREE.CapsuleGeometry(0.036, 0.15, 3, 7).translate(0, 0.08, 0), list: THREE.BufferGeometry[] = []
    for (let i = 0; i < villi; i++) {
      const u = Math.min(0.999, Math.max(0.001, win[0] + (win[1] - win[0]) * rd())), k = u * N, a = Math.min(N - 1, Math.floor(k)); T.copy(pts[a + 1]).sub(pts[a]).normalize(); B.crossVectors(T, Z).normalize()
      const an = Math.PI * (0.04 + 0.92 * rd()); d.copy(B).multiplyScalar(Math.cos(an)).addScaledVector(Z, -Math.sin(an))      // 只长在背后那一半
      const p = new THREE.Vector3().lerpVectors(pts[a], pts[a + 1], k - a).addScaledVector(d, r * 0.83)
      list.push(tuft.clone().applyQuaternion(q.setFromUnitVectors(up, d.clone().negate())).translate(p.x, p.y, p.z))
    }
    const rr = (t: number) => r * (1 + 0.035 * Math.sin(t * 62))
    return { out: taper(curve, rr, 260, 48), inn: taper(curve, t => rr(t) * 0.86, 260, 48), v: mergeGeometries(list) }
  }, [curve, r, villi])   // eslint-disable-line react-hooks/exhaustive-deps
  const m = useMemo(() => {
    const cut = (color: string, key: string) => { const q = wet(color, { side: THREE.DoubleSide }); q.defines = { ...q.defines, USE_UV: '' }; q.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObjN;').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvObjN = normal;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vObjN;').replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\nif (normalize(vObjN).z > 0.12 && vUv.x > ${win[0].toFixed(3)} && vUv.x < ${win[1].toFixed(3)}) discard;`) }; q.customProgramCacheKey = () => `hormone-gut-${key}-${win}`; return q }
    return { out: cut('#d98078', 'o'), inn: cut('#eaa394', 'i'), v: wet('#f5ab9c', { emissive: new THREE.Color('#c58bff'), emissiveIntensity: 0 }) }
  }, [])   // eslint-disable-line react-hooks/exhaustive-deps
  useFrame((_, dt) => { m.v.emissiveIntensity += (0.75 * glow - m.v.emissiveIntensity) * (1 - Math.exp(-Math.min(dt, 0.05) / 0.35)) })
  return <><mesh geometry={g.inn} material={m.inn} receiveShadow /><mesh geometry={g.out} material={m.out} castShadow /><mesh geometry={g.v} material={m.v} castShadow /></>
}
/** 神经：一束乳白色的细纤维，两头分叉搭在小肠和胰腺上；剪断后两截垂下来 */
function Nerve({ cut }: { cut: boolean }) {
  const A: V3 = [-2.3, 5.75, 0.35], B: V3 = [2.4, 4.45, 0.45]
  const g = useMemo(() => {
    const bundle = (p: V3[], ends: V3[][]) => mergeGeometries([...[0, 1, 2, 3].map(i => { const a = i * 1.57; return new THREE.TubeGeometry(curveOf(p.map(q => [q[0], q[1] + 0.045 * Math.cos(a), q[2] + 0.045 * Math.sin(a)] as V3)), 40, 0.055, 8) }), ...ends.map(e => new THREE.TubeGeometry(curveOf(e), 16, 0.035, 7))])
    const rel = (o: V3, p: V3[]) => p.map(q => [q[0] - o[0], q[1] - o[1], q[2] - o[2]] as V3)
    return {
      l: bundle(rel(A, [A, [-1.4, 6.35, 0.45], [0.05, 6.35, 0.5]]), [rel(A, [A, [-2.7, 5.6, 0.45], [-3.0, 5.35, 0.55]]), rel(A, [A, [-2.4, 5.5, 0.55], [-2.35, 5.3, 0.7]]), rel(A, [A, [-1.9, 5.65, 0.5], [-1.7, 5.45, 0.65]])]),
      r: bundle(rel(B, [[0.05, 6.35, 0.5], [1.5, 5.9, 0.5], B]), [rel(B, [B, [2.7, 4.2, 0.45], [2.9, 4.0, 0.5]]), rel(B, [B, [2.3, 4.15, 0.5], [2.25, 3.95, 0.55]]), rel(B, [B, [1.9, 4.3, 0.5], [1.6, 3.9, 0.6]])]),
    }
  }, [])   // eslint-disable-line react-hooks/exhaustive-deps
  const m = useMemo(() => wet('#f6edc8', { emissive: new THREE.Color('#d8b95a'), emissiveIntensity: 0.25 }), []), l = useRef<THREE.Mesh>(null), r = useRef<THREE.Mesh>(null), k = useRef(0)
  useFrame((_, dt) => { k.current += ((cut ? 1 : 0) - k.current) * (1 - Math.exp(-Math.min(dt, 0.05) / 0.35)); if (l.current) l.current.rotation.z = -0.85 * k.current; if (r.current) r.current.rotation.z = 0.62 * k.current })
  return <><mesh ref={l} geometry={g.l} material={m} position={A} castShadow /><mesh ref={r} geometry={g.r} material={m} position={B} castShadow /></>
}
const ACID = '#c9ff5a', SEC = '#c77dff'
/** 一群颗粒沿曲线的一段走过去 */
function Run({ curve, from, to, p, color, n = 34, size = 0.085, spread = 0.2 }: { curve: THREE.CatmullRomCurve3; from: number; to: number; p: () => number; color: string; n?: number; size?: number; spread?: number }) {
  const ref = useRef<THREE.InstancedMesh>(null), s = useMemo(() => { const r = rng(n + 3); return Array.from({ length: n }, () => ({ d: r() * 0.3, o: [r() - 0.5, r() - 0.5, r() - 0.5].map(x => x * 2 * spread) })) }, [n, spread])
  const m = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(1.25), toneMapped: false }), [color]), M = useMemo(() => new THREE.Matrix4(), []), P = useMemo(() => new THREE.Vector3(), [])
  useFrame(() => {
    const q = p(), im = ref.current; if (!im) return; im.visible = q > 0 && q < 1; if (!im.visible) return
    s.forEach((e, i) => { const u = Math.min(1, Math.max(0, (q - e.d) / 0.7)); curve.getPointAt(lerp(from, to, u), P); const k = size * (u <= 0 || u >= 1 ? 0.001 : Math.min(1, u * 10, (1 - u) * 10)); im.setMatrixAt(i, M.makeScale(k, k, k).setPosition(P.x + e.o[0], P.y + e.o[1], P.z + e.o[2])) })
    im.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={ref} args={[undefined, m, n]} frustumCulled={false} renderOrder={5}><sphereGeometry args={[1, 10, 8]} /></instancedMesh>
}
const seg = (t: number, a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)))

interface Props { act: Step3 | null; story: Story; cut: boolean; drops: number; body: boolean; lit: GlandId[]; cur: GlandId | null; onGland: (g: GlandId) => void }
function Stand({ act, story, cut, drops }: Props) {
  const m = useMemo(() => {
    const ves = new THREE.MeshPhysicalMaterial({ vertexColors: true, transparent: true, opacity: 0.6, roughness: 0.3, clearcoat: 0.7, depthWrite: false })
    return { ves, lumen: gel('#f0a59a', 0.2), duct: wet('#f3ead2') }
  }, [])
  const g = useMemo(() => {
    const v = taper(vesC, t => 0.27 + 0.03 * Math.sin(t * 9), 180, 24), n = v.attributes.position.count, c = new Float32Array(n * 3), a = new THREE.Color('#3d63c9'), b = new THREE.Color('#d8323a'), q = new THREE.Color()
    for (let i = 0; i < n; i++) { const t = Math.floor(i / 25) / 180; q.copy(a).lerp(b, smooth(0.5, 0.75, t)); c.set([q.r, q.g, q.b], i * 3) }
    v.setAttribute('color', new THREE.BufferAttribute(c, 3))
    return { v, duct: new THREE.TubeGeometry(curveOf([[-1.6, 2.6, 0.72], [-0.3, 2.95, 0.78], [0.8, 2.75, 0.85], [1.35, 2.3, 1.2], [1.5, 1.95, 1.35], [1.5, 1.75, 1.35]]), 60, 0.085, 12), tube: new THREE.TubeGeometry(curveOf([[1.35, 2.3, 1.2], [1.5, 1.95, 1.35], [1.5, 1.7, 1.35]]), 20, 0.12, 12), base: disc(1.0, 0.16), knot: new THREE.TorusGeometry(0.12, 0.035, 8, 20) }
  }, [])
  const drop = useRef<THREE.Mesh>(null), syr = useRef<THREE.Group>(null)
  const pass = act ? secretes(STEPS3[act]) : false
  const into = act === 'lumen' || act === 'cut'
  useFrame(() => {
    const t = story.ref.current, on = !!act && pass && t > 0.66 && t < 0.995
    if (drop.current) { const q = (t * 26) % 1; drop.current.visible = on; drop.current.position.set(1.5, 1.68 - 1.15 * q * q, 1.35) }
    if (syr.current) { const inn = smooth(0, 0.08, t) * (1 - smooth(0.27, 0.36, t)); syr.current.visible = !!act && t > 0.001 && t < 0.36; syr.current.position.y = 2.2 * (1 - inn) }
  })
  const t = story.now, push = seg(t, 0.1, 0.25), at = into ? MOUTH : (() => { const p = vesC.getPointAt(PRICK); return [p.x, p.y + 0.15, p.z] as V3 })()
  const P = (a: number, b: number) => () => (act ? seg(story.ref.current, a, b) : 0)
  return <group position={O}>
    {/* 展台板和支架 */}
    <RoundedBox args={[13.4, 0.36, 6.6]} radius={0.16} smoothness={4} position={[0, -0.78, 0.7]} castShadow receiveShadow><meshStandardMaterial color="#e2e5df" roughness={0.5} /></RoundedBox>
    {[[-3.6, 2.2], [0, 1.2], [2.9, 3.6]].map(([x, h]) => <group key={x} position={[x, -0.6, -1.0]}><mesh geometry={g.base} castShadow><Metal kind="aluminum" grain="turned" /></mesh><mesh position-y={h / 2 + 0.1} castShadow><cylinderGeometry args={[0.07, 0.07, h + 0.4, 14]} /><Metal kind="chrome" /></mesh></group>)}
    <Intestine glow={act && act !== 'vein' && t > 0.2 && t < 0.97 && into ? 1 : 0} />
    <Pancreas hot={act && t > 0.6 && t < 0.99 && pass ? 1 : 0} />
    <mesh geometry={g.duct} material={m.duct} castShadow /><mesh geometry={g.tube} renderOrder={6}><meshPhysicalMaterial color="#dff0f2" transparent opacity={0.55} roughness={0.05} clearcoat={1} /></mesh>
    <mesh ref={drop} visible={false}><sphereGeometry args={[0.085, 14, 10]} /><meshPhysicalMaterial color="#fff2b8" roughness={0.1} clearcoat={1} /></mesh>
    <group position={[1.5, -0.6, 1.35]}><Cylinder r={0.36} h={1.75} fill={0.06 + drops * 0.2} color="#f6e39a" label="mL" ticks={8} /></group>
    <mesh geometry={g.v} material={m.ves} renderOrder={6} />
    <Nerve cut={cut} />
    {/* 走动的东西：盐酸沿肠腔流；促胰液素从黏膜进血管，绕到胰腺 */}
    {into && <Run curve={gutC} from={0.02} to={0.85} p={P(0.1, 0.46)} color={ACID} spread={0.3} n={46} />}
    {into && <Run curve={vesC} from={0.0} to={1} p={P(0.32, 0.74)} color={SEC} spread={0.13} />}
    {act === 'vein' && <Run curve={vesC} from={PRICK} to={1} p={P(0.14, 0.66)} color={ACID} spread={0.13} />}
    {act === 'extract' && <Run curve={vesC} from={PRICK} to={1} p={P(0.14, 0.7)} color={SEC} spread={0.13} n={46} />}
    {/* 注射器和手 */}
    <group position={at}><group ref={syr} visible={false}><group rotation={into ? [0.1, 0, -0.75] : [0.2, 0, -0.18]}><group scale={0.2}><Syringe push={push} color={act === 'extract' ? '#c9a0dc' : '#d8f0a0'} /></group><group position-y={2.2} scale={0.2}><Hand /></group></group></group></group>
    <group position={[4.3, -0.6, 2.5]} scale={0.2}><Mortar grind={act === 'extract' && t < 0.15} /></group>
  </group>
}
/** 人体模型的位置（脚底在地面） */
const MAN: V3 = [X.three + 15.5, 0, -2]
const ORG: Record<GlandId, Organ> = { hypo: 'hypo', pit: 'pit', thy: 'thy', adr: 'adr', pan: 'pan', gon: 'gon' }
/** 点得到的范围：看不见的球。下丘脑和垂体挨得近，球小一些，错开 */
const HIT: [GlandId, V3, number][] = [['hypo', [0, 6.97, 0.2], 0.22], ['pit', [0, 6.52, 0.25], 0.2], ['thy', [0, 5.42, 0.3], 0.46], ['adr', [0.72, 1.86, -0.3], 0.34], ['adr', [-0.72, 1.86, -0.3], 0.34], ['pan', [0.05, 1.28, 0.2], 0.42], ['gon', [0.62, -0.62, 0.2], 0.4], ['gon', [-0.62, -0.62, 0.2], 0.4]]
function Man({ lit, cur, body, onGland }: Props) {
  const hi: Partial<Record<Organ, number>> = {}
  for (const g of lit) hi[ORG[g]] = 0.55
  if (cur) hi[ORG[cur]] = 1
  const base = useMemo(() => disc(3.4, 0.6, { chamfer: 0.12 }), [])
  return <group position={MAN}>
    <mesh geometry={base} castShadow receiveShadow><meshStandardMaterial color="#e2e5df" roughness={0.5} /></mesh>
    <Standing position={[0, STAND_Y + 0.6, 0]} look={{ hi, dim: 0.75, show: ['brain', 'hypo', 'pit', 'thy', 'adr', 'pan', 'gon', 'kidney', 'liver', 'stomach', 'heart'] }} />
    {body && HIT.map(([id, q, r], i) => <mesh key={i} position={[q[0], STAND_Y + 0.6 + q[1], q[2]]} onClick={e => { e.stopPropagation(); onGland(id) }} onPointerOver={() => { document.body.style.cursor = 'pointer' }} onPointerOut={() => { document.body.style.cursor = '' }}><sphereGeometry args={[r, 16, 12]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>)}
  </group>
}
export default function Scene3(q: Props) {
  const at = (a: V3): V3 => [O[0] + a[0], O[1] + a[1], O[2] + a[2]], SIDE: Record<GlandId, number> = { hypo: -1, pit: 1, thy: -1, adr: 1, pan: -1, gon: 1 }
  const labels: Label[] = q.body ? GLANDS.map(g => { const p = ORGAN_AT[g.id], s = SIDE[g.id], on = q.lit.includes(g.id); return { id: g.id, at: [MAN[0] + s * (p[1] > 5 ? 1.5 : 2.0), MAN[1] + STAND_Y + 0.6 + p[1], MAN[2] + p[2] + 0.9] as V3, ax: s < 0 ? 1 : 0, className: `scene-tag -translate-y-1/2 ${q.cur === g.id ? 'key' : ''}`, style: { opacity: on ? 1 : 0.5, fontSize: 15 }, children: on ? <><small>{g.name}</small>{g.hormone}</> : g.name } }) : [
    { id: 'gut', at: at([-4.6, 4.75, 0.5]), ax: 1, className: 'scene-tag -translate-y-1/2', children: '小肠' },
    { id: 'pan', at: at([2.9, 5.0, 0.5]), ax: 0.2, className: 'scene-tag -translate-y-1/2', children: '胰腺' },
    { id: 'nerve', at: at([0.1, 6.75, 0.5]), ax: 0.5, className: 'scene-tag -translate-y-1/2', children: <>{q.cut ? '神经，已切断' : '神经'}</> },
    { id: 'ves', at: at([-2.6, -0.95, 2.0]), ax: 0.5, className: 'scene-tag -translate-y-1/2', children: <><small>血液循环</small>静脉</> },
    { id: 'juice', at: at([2.2, 0.2, 1.8]), ax: 0, className: `scene-tag -translate-y-1/2 ${q.drops ? 'key' : ''}`, children: <><small>接胰液</small>{q.act && q.story.busy && q.story.now > 0.66 ? (secretes(STEPS3[q.act]) ? '滴出来了' : '没有滴') : '量筒'}</> },
    { id: 'mor', at: at([4.3, -0.65, 3.6]), ax: 0.5, name: true, className: 'scene-name', children: '研钵：小肠黏膜、稀盐酸和沙子' },
  ]
  return <Room at={q.body ? 'threeB' : 'three'} labels={labels}><Stand {...q} /><Man {...q} /></Room>
}
