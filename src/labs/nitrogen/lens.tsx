// 放大窗和里面的东西：一只圆窗，始终朝着镜头，里面用球棍画分子、离子、细菌。大小不按比例。
// 氮蓝、氧红、氢白、碳深灰；硫这一间用不到。离子在土里、水里成群走的时候，用带颜色的小球代表（氨和铵青、硝酸根橙、氮气灰蓝）。
import { useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { clamp01, lerp, rng, type V3 } from './kit'
import { once } from './land'

export const C = { NH: '#35c7b3', NO: '#eef2f4', NO2: '#c8643a', NO3: '#ff9a3c', N2: '#a9bdd0', ORG: '#7fc35a', O2: '#e0574c' }

const lensBg = once(() => {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d')!, q = g.createRadialGradient(S * 0.42, S * 0.36, 10, S / 2, S / 2, S / 2)
  q.addColorStop(0, '#22363f'); q.addColorStop(0.7, '#13232b'); q.addColorStop(1, '#0a151b'); g.fillStyle = q; g.fillRect(0, 0, S, S)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
})
/** 圆窗：圆心在 at、半径 r，children 用窗内坐标（−1 到 1 是窗的边）。from 是被放大的地方，画一条引线过去。k 0–1 张开多少 */
export function Lens({ at, r, from, k = 1, bg, children }: { at: V3; r: number; from?: V3; k?: number; bg?: THREE.Texture; children: ReactNode }) {
  const g = useRef<THREE.Group>(null), line = useRef<THREE.Mesh>(null), tmp = useMemo(() => ({ a: new THREE.Vector3(), b: new THREE.Vector3(), w: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0) }), [])
  const s = r * (k < 1 ? 1 - (1 - k) ** 3 : 1)
  useFrame(({ camera }) => {
    if (g.current) g.current.quaternion.copy(camera.quaternion)
    const l = line.current; if (!l || !from) return
    tmp.a.set(...from); tmp.b.set(...at).sub(tmp.a); const L = tmp.b.length(), d = Math.max(0.01, L - s); tmp.b.normalize()
    l.quaternion.setFromUnitVectors(tmp.up, tmp.b); l.position.copy(tmp.a).addScaledVector(tmp.b, d / 2); l.scale.set(1, d, 1)
  })
  if (k <= 0.01) return null
  return <>
    <group ref={g} position={at} scale={s}>
      <mesh position-z={-0.4}><circleGeometry args={[1, 72]} /><meshBasicMaterial map={bg ?? lensBg()} toneMapped={false} /></mesh>
      <mesh position-z={-0.26}><ringGeometry args={[0.985, 1.045, 80]} /><meshBasicMaterial color="#f2f6f5" toneMapped={false} /></mesh>
      <mesh position-z={-0.33}><ringGeometry args={[1.0, 1.085, 80]} /><meshBasicMaterial color="#10181c" toneMapped={false} /></mesh>
      {children}
    </group>
    {from && <>
      <mesh ref={line}><cylinderGeometry args={[r * 0.011, r * 0.011, 1, 8]} /><meshBasicMaterial color="#f2f6f5" toneMapped={false} /></mesh>
      <mesh position={from}><sphereGeometry args={[r * 0.04, 14, 10]} /><meshBasicMaterial color="#f2f6f5" toneMapped={false} /></mesh>
    </>}
  </>
}

// ---------- 分子 ----------
type El = 'N' | 'O' | 'H' | 'C'
const EL: Record<El, [string, number]> = { N: ['#3f74e8', 0.1], O: ['#e0382e', 0.095], H: ['#f1f3f4', 0.062], C: ['#4b5157', 0.1] }
const s60 = Math.sin(Math.PI / 3)
interface Geo { atoms: [El, number, number, number][]; bonds: [number, number, number][] }
/** 各种分子、离子的样子：原子的位置，键连着谁、几根 */
const MOL: Record<string, Geo> = {
  N2: { atoms: [['N', -0.13, 0, 0], ['N', 0.13, 0, 0]], bonds: [[0, 1, 3]] }, O2: { atoms: [['O', -0.13, 0, 0], ['O', 0.13, 0, 0]], bonds: [[0, 1, 2]] }, H2: { atoms: [['H', -0.08, 0, 0], ['H', 0.08, 0, 0]], bonds: [[0, 1, 1]] },
  NO: { atoms: [['N', -0.12, 0, 0], ['O', 0.12, 0, 0]], bonds: [[0, 1, 2]] }, CO: { atoms: [['C', -0.12, 0, 0], ['O', 0.12, 0, 0]], bonds: [[0, 1, 3]] },
  NO2: { atoms: [['N', 0, 0.05, 0], ['O', -0.19, -0.06, 0], ['O', 0.19, -0.06, 0]], bonds: [[0, 1, 1], [0, 2, 2]] }, CO2: { atoms: [['C', 0, 0, 0], ['O', -0.23, 0, 0], ['O', 0.23, 0, 0]], bonds: [[0, 1, 2], [0, 2, 2]] },
  H2O: { atoms: [['O', 0, 0.03, 0], ['H', -0.12, -0.08, 0], ['H', 0.12, -0.08, 0]], bonds: [[0, 1, 1], [0, 2, 1]] },
  NH3: { atoms: [['N', 0, 0.04, 0], ['H', -0.14, -0.06, 0.04], ['H', 0.14, -0.06, 0.04], ['H', 0, -0.06, -0.14]], bonds: [[0, 1, 1], [0, 2, 1], [0, 3, 1]] },
  NH4: { atoms: [['N', 0, 0, 0], ['H', -0.14, -0.06, 0.04], ['H', 0.14, -0.06, 0.04], ['H', 0, -0.06, -0.14], ['H', 0, 0.16, 0]], bonds: [[0, 1, 1], [0, 2, 1], [0, 3, 1], [0, 4, 1]] },
  NO3: { atoms: [['N', 0, 0, 0], ['O', 0, 0.2, 0], ['O', -0.2 * s60, -0.1, 0], ['O', 0.2 * s60, -0.1, 0]], bonds: [[0, 1, 1], [0, 2, 1], [0, 3, 1]] },
  HNO3: { atoms: [['N', 0, 0, 0], ['O', 0, 0.2, 0], ['O', -0.2 * s60, -0.1, 0], ['O', 0.2 * s60, -0.1, 0], ['H', 0.28, -0.2, 0]], bonds: [[0, 1, 2], [0, 2, 1], [0, 3, 1], [3, 4, 1]] },
}
export type MolKey = 'N2' | 'O2' | 'H2' | 'NO' | 'CO' | 'NO2' | 'CO2' | 'H2O' | 'NH3' | 'NH4' | 'NO3' | 'HNO3'
const ball = once(() => new THREE.SphereGeometry(1, 24, 18)), stick = once(() => new THREE.CylinderGeometry(1, 1, 1, 10))
const Atom = ({ el, p, s = 1 }: { el: El; p: V3; s?: number }) => <mesh geometry={ball()} position={p} scale={EL[el][1] * s}><meshPhysicalMaterial color={EL[el][0]} roughness={0.32} clearcoat={0.5} clearcoatRoughness={0.25} envMapIntensity={0.8} emissive={EL[el][0]} emissiveIntensity={0.18} /></mesh>
function Bond({ a, b, n }: { a: V3; b: V3; n: number }) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), m = A.add(B).multiplyScalar(0.5)
  return <group position={m} quaternion={q}>{Array.from({ length: n }, (_, i) => <mesh key={i} geometry={stick()} position={[(i - (n - 1) / 2) * 0.046, 0, 0]} scale={[0.014, L, 0.014]}><meshStandardMaterial color="#dfe6ea" roughness={0.4} emissive="#8a969c" emissiveIntensity={0.3} /></mesh>)}</group>
}
/** 一个分子。tumble：自己慢慢翻动 */
export function Mol({ kind, at = [0, 0, 0], s = 1, rot = 0, tumble = 0, halo }: { kind: MolKey; at?: V3; s?: number; rot?: number; tumble?: number; halo?: string }) {
  const g = useRef<THREE.Group>(null), m = MOL[kind]
  useFrame(({ clock }) => { if (g.current && tumble) { const t = clock.elapsedTime * tumble; g.current.rotation.set(Math.sin(t * 0.9 + rot * 3) * 0.5, Math.sin(t * 0.7 + rot) * 0.7, rot + Math.sin(t * 0.5 + rot * 2) * 0.4) } })
  return <group position={at} scale={s}>
    {halo && <mesh position-z={-0.16}><circleGeometry args={[0.36, 32]} /><meshBasicMaterial color={halo} transparent opacity={0.3} depthWrite={false} toneMapped={false} /></mesh>}
    <group ref={g} rotation-z={rot}>{m.bonds.map(([a, b, n], i) => <Bond key={i} a={m.atoms[a].slice(1) as V3} b={m.atoms[b].slice(1) as V3} n={n} />)}{m.atoms.map((a, i) => <Atom key={i} el={a[0]} p={[a[1], a[2], a[3]]} />)}</group>
  </group>
}
/** 几个原子从一种搭法换到另一种搭法：t 0–1。每个原子写起点、终点；中间把旧键松开、到位后连上新键 */
export function React2({ t, atoms, from, to, s = 1 }: { t: number; atoms: { el: El; a: V3; b: V3 }[]; from: [number, number, number][]; to: [number, number, number][]; s?: number }) {
  const k = clamp01((t - 0.2) / 0.6), e = k * k * (3 - 2 * k), p = atoms.map((a, i) => { const j = Math.sin(e * Math.PI) * 0.1 * (i % 2 ? 1 : -1); return [lerp(a.a[0], a.b[0], e), lerp(a.a[1], a.b[1], e) + j, lerp(a.a[2], a.b[2], e)] as V3 }), bd = t < 0.22 ? from : t > 0.78 ? to : []
  return <group scale={s}>{bd.map(([a, b, n], i) => <Bond key={i} a={p[a]} b={p[b]} n={n} />)}{atoms.map((a, i) => <Atom key={i} el={a.el} p={p[i]} />)}</group>
}
/** 把几个分子摊成原子表（配合 React2 用） */
export const spread = (l: { kind: MolKey; at: V3; rot?: number }[]) => {
  const at: { el: El; p: V3 }[] = [], bd: [number, number, number][] = []
  for (const q of l) { const n0 = at.length, c = Math.cos(q.rot ?? 0), s = Math.sin(q.rot ?? 0); for (const [el, x, y, z] of MOL[q.kind].atoms) at.push({ el, p: [q.at[0] + x * c - y * s, q.at[1] + x * s + y * c, q.at[2] + z] }); for (const [a, b, n] of MOL[q.kind].bonds) bd.push([a + n0, b + n0, n]) }
  return { at, bd }
}
/** 反应前后的分子 → 每个反应物原子对上一个同种的生成物原子 */
export function pair(A: ReturnType<typeof spread>, B: ReturnType<typeof spread>) {
  const used = new Set<number>(), map: number[] = []
  for (const a of A.at) { let best = -1, bd = 1e9; B.at.forEach((b, j) => { if (used.has(j) || b.el !== a.el) return; const d = Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1]); if (d < bd) { bd = d; best = j } }); used.add(best); map.push(best) }
  const inv = new Map(map.map((b, a) => [b, a]))
  return { atoms: A.at.map((a, i) => ({ el: a.el, a: a.p, b: B.at[map[i]].p })), from: A.bd, to: B.bd.map(([a, b, n]) => [inv.get(a)!, inv.get(b)!, n] as [number, number, number]) }
}

// ---------- 细菌 ----------
/** 一个细菌：杆状或球状，半透明的壁、里面一点淡色的拟核，能长一根鞭毛。on 0–1：活动时亮、会轻轻扭 */
export function Germ({ at, s = 1, rot = 0, color, on = 1, round = false, tail = false }: { at: V3; s?: number; rot?: number; color: string; on?: number; round?: boolean; tail?: boolean }) {
  const g = useRef<THREE.Group>(null), col = useMemo(() => new THREE.Color(), []), base = useMemo(() => new THREE.Color(color), [color])
  col.copy(base).lerp(new THREE.Color('#59605e'), 1 - on)
  const flag = useMemo(() => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 14 }, (_, i) => new THREE.Vector3(-0.3 - i * 0.04, Math.sin(i * 1.1) * 0.05, 0))), 40, 0.009, 6), [])
  useFrame(({ clock }) => { if (g.current) { const t = clock.elapsedTime; g.current.rotation.z = rot + Math.sin(t * 2.1 + rot * 5) * 0.07 * on; g.current.scale.setScalar(s * (1 + Math.sin(t * 3 + rot) * 0.02 * on)) } })
  return <group ref={g} position={at} rotation-z={rot} scale={s}>
    <mesh rotation-z={Math.PI / 2}>{round ? <sphereGeometry args={[0.2, 28, 20]} /> : <capsuleGeometry args={[0.13, 0.32, 12, 24]} />}<meshPhysicalMaterial color={col} roughness={0.35} clearcoat={0.6} transparent opacity={0.82} emissive={col} emissiveIntensity={0.12 + 0.28 * on} /></mesh>
    <mesh rotation-z={Math.PI / 2} position-z={0.05} scale={[1, 1, 0.8]}>{round ? <sphereGeometry args={[0.09, 16, 12]} /> : <capsuleGeometry args={[0.05, 0.17, 8, 14]} />}<meshStandardMaterial color="#f5efdc" transparent opacity={0.5} emissive="#f5efdc" emissiveIntensity={0.2 * on} /></mesh>
    {tail && <mesh geometry={flag}><meshStandardMaterial color={col} /></mesh>}
  </group>
}
/** 窗里的一支箭头：从 a 到 b */
export function Arrow({ a, b, color, w = 0.02, k = 1 }: { a: V3; b: V3; color: string; w?: number; k?: number }) {
  const { q, L } = useMemo(() => { const d = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)), L = d.length(); return { q: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), L } }, [a[0], a[1], a[2], b[0], b[1], b[2]])   // eslint-disable-line react-hooks/exhaustive-deps
  if (k <= 0.02) return null
  const l = L * k, h = Math.min(w * 5, l * 0.6), m = <meshBasicMaterial color={color} toneMapped={false} />
  return <group position={a} quaternion={q}><mesh position-y={(l - h) / 2}><cylinderGeometry args={[w, w, l - h, 10]} />{m}</mesh><mesh position-y={l - h / 2}><coneGeometry args={[w * 2.6, h, 18]} />{m}</mesh></group>
}

// ---------- 成群的小球 ----------
/** 一群小球，每颗自己沿一条路走：path(i, u, out) 给出位置，返回大小（0 不画）。color(i, u) 可以变色 */
export function Dots({ n, size, speed, path, color, order = 4 }: { n: number; size: number; speed: (i: number) => number; path: (i: number, u: number, out: THREE.Vector3, t: number) => number; color: (i: number, u: number) => string; order?: number }) {
  const ref = useRef<THREE.InstancedMesh>(null), u = useMemo(() => { const r = rng(n + 5); return Float32Array.from({ length: n }, () => r()) }, [n]), tmp = useMemo(() => ({ o: new THREE.Object3D(), v: new THREE.Vector3(), c: new Map<string, THREE.Color>() }), [])
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ toneMapped: false }), [])
  const fn = useRef({ path, color, speed }); fn.current = { path, color, speed }
  useFrame(({ clock }, d) => {
    const m = ref.current; if (!m) return; const dt = Math.min(d, 1 / 30)
    for (let i = 0; i < n; i++) {
      u[i] = (u[i] + dt * fn.current.speed(i)) % 1
      const s = fn.current.path(i, u[i], tmp.v, clock.elapsedTime), cs = fn.current.color(i, u[i]); let c = tmp.c.get(cs); if (!c) { c = new THREE.Color(cs); tmp.c.set(cs, c) }
      tmp.o.position.copy(tmp.v); tmp.o.scale.setScalar(size * s); tmp.o.updateMatrix(); m.setMatrixAt(i, tmp.o.matrix); m.setColorAt(i, c)
    }
    m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true
  })
  return <instancedMesh ref={ref} args={[undefined, mat, n]} frustumCulled={false} renderOrder={order}><sphereGeometry args={[1, 14, 10]} /></instancedMesh>
}
