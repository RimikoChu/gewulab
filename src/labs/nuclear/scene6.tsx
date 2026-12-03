// 第 6 课画在厂区里的东西：可以拖的控制棒、堆芯里的中子、一只放大镜（铀核裂开、三个中子接着去打下一代）。坐标按米，原点在厂区原点。
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useLiftDrag } from '@/lab-kit'
import { Lens } from './fx'
import { clamp01, ease, rng, type V3 } from './geo'
import { P, atP } from './layout'
import { glowTex } from './mats'
import { Nucleon, Nucleons, pack } from './nucleus'
import { RODS, type RodKey } from './physics'
import { PIT } from './plant'
import { CORE, Neutrons, Rods } from './reactor'

export const LENS6: { at: V3; r: number } = { at: [9.0, 12.5, 7.4], r: 3.9 }
/** 一次完整的示意：第一个核裂开，然后三个中子里的两个各打裂一个 */
export const CHAIN_T = 8.2
const D = 0.34                           // 一个核子画多大（m，放大镜里）

/** 铀核的 236 个核子（235 加打进来的一个）：裂开以后哪些归钡、哪些归氪、哪三个飞走 */
const SPLIT = (() => {
  let memo: { pts: THREE.Vector3[]; isP: boolean[]; to: THREE.Vector3[]; g: number[] } | null = null
  return () => {
    if (memo) return memo
    const { pts } = pack(236), r = rng(5), idx = pts.map((_, i) => i).sort((a, b) => pts[a].y - pts[b].y), g = new Array<number>(236).fill(0), ba = pack(144).pts, kr = pack(89).pts, to = pts.map(() => new THREE.Vector3())
    const lo = idx.slice(0, 144), mid = idx.slice(144, 147), hi = idx.slice(147)
    const match = (ids: number[], tp: THREE.Vector3[], k: number) => { const a = [...ids].sort((p, q) => pts[p].y + pts[p].x * 0.1 - pts[q].y - pts[q].x * 0.1), b = tp.map((_, i) => i).sort((p, q) => tp[p].y + tp[p].x * 0.1 - tp[q].y - tp[q].x * 0.1); a.forEach((i, j) => { to[i].copy(tp[b[j]]); g[i] = k }) }
    match(lo, ba, 0); match(hi, kr, 1); mid.forEach(i => { g[i] = 2 })
    const isP = new Array<boolean>(236).fill(false), mark = (ids: number[], z: number) => { const s = [...ids]; for (let i = s.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [s[i], s[j]] = [s[j], s[i]] } s.slice(0, z).forEach(i => { isP[i] = true }) }
    mark(lo, 56); mark(hi, 36)
    return (memo = { pts, isP, to, g })
  }
})()
const OUT = [new THREE.Vector3(1, 0.42, 0.06), new THREE.Vector3(1, -0.42, 0.1), new THREE.Vector3(1, 0.0, 0.2)]

/** 一个铀核。t 到了 0 就被打中：抖、拉长、断成一大一小，飞出三个中子 */
function Fission({ at, clock, t0, reach }: { at: V3; clock: React.RefObject<number>; t0: number; reach: number }) {
  const S = SPLIT(), fl = useRef<THREE.Mesh>(null), gl = useMemo(glowTex, []), v2 = useMemo(() => new THREE.Vector3(), []), ns = useRef<(THREE.Group | null)[]>([])
  const u = () => clock.current - t0
  useFrame(() => {
    const t = u()
    if (fl.current) { const q = t - 1.15; fl.current.visible = clock.current >= 0 && q > 0 && q < 1; (fl.current.material as THREE.MeshBasicMaterial).opacity = Math.exp(-q * 4.5); fl.current.scale.setScalar(0.8 + q * 2.2) }
    ns.current.forEach((o, i) => { if (!o) return; const q = clock.current < 0 ? -1 : t - 1.1; o.visible = q > 0 && (reach === 0 || i === 2 || q * 6.2 < reach); o.position.copy(OUT[i]).multiplyScalar(q * 6.2) })
  })
  return <group position={at}>
    <group scale={D}><Nucleons isP={S.isP} place={(i, v, time) => {
      const t = clock.current < 0 ? -1 : u(), g = S.g[i]
      v.copy(S.pts[i]); const j = t > 0 && t < 1.2 ? 0.1 : 0.02; v.x += Math.sin(time * 29 + i * 5) * j; v.y += Math.cos(time * 33 + i * 3) * j
      if (t <= 0) return
      const wob = t < 1.2 ? Math.sin(t * 13) * 0.12 * Math.min(1, t * 3) : 0, el = ease(t / 1.2) * 0.55; v.y *= 1 + wob + el; v.x *= 1 - wob * 0.5 - el * 0.28; v.z *= 1 - el * 0.28
      if (t > 1.0) { if (g === 2) return 0.0001; const k = ease((t - 1.0) / 0.5), e = 1 - Math.exp(-(t - 1.0) * 1.5); v2.copy(S.to[i]); v2.y += (g ? 1 : -1) * (3.4 + e * (g ? 5 : 3.6)); v2.x += (g ? 0.9 : 0.5) * e; v.lerp(v2, k) }
    }} /></group>
    <mesh ref={fl} visible={false} position-z={1.6}><planeGeometry args={[6, 6]} /><meshBasicMaterial map={gl} color="#ffe6a8" transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh>
    {OUT.map((_, i) => <group key={i} ref={o => { ns.current[i] = o }} visible={false}><Nucleon d={D * 1.25} /></group>)}
  </group>
}
/** 放大镜里的一整段：默认是一个完整的铀核，左边一个中子等着；开始以后中子打进来 */
function ChainView({ clock }: { clock: React.RefObject<number> }) {
  const g = useRef<THREE.Group>(null), n0 = useRef<THREE.Group>(null), late = useRef<THREE.Group>(null)
  useFrame(s => {
    const t = clock.current, k = ease((t - 2.9) / 1.1)
    if (g.current) { g.current.scale.setScalar(1.15 - k * 0.75); g.current.position.x = -k * 2.5 }
    if (n0.current) { n0.current.visible = t < 0.95; const q = t < 0 ? 0 : clamp01(t / 0.9); n0.current.position.set(-3.3 + q * 2.9, 0.04 * Math.sin(s.clock.elapsedTime * 3) * (1 - q), 0.3) }
    if (late.current) late.current.visible = t > 2.7
  })
  return <group ref={g}>
    <Fission at={[0, 0, 0]} clock={clock} t0={0.8} reach={0} />
    <group ref={n0}><Nucleon d={D * 1.25} /></group>
    <group ref={late} visible={false}><Fission at={[8.4, 3.53, 0]} clock={clock} t0={4.2} reach={0} /><Fission at={[8.4, -3.53, 0]} clock={clock} t0={4.5} reach={0} /></group>
  </group>
}

/** 可以上下拖的控制棒：拖到哪一档附近就停在哪一档 */
function DragRods({ rod, onRod, locked }: { rod: RodKey; onRod: (k: RodKey) => void; locked: boolean }) {
  const H = CORE.h * P, about = useMemo(() => new THREE.Vector3(...atP(0, PIT + CORE.y + 2, 0)), [])
  const near = (d: number) => (Object.keys(RODS) as RodKey[]).sort((a, b) => Math.abs(RODS[a].depth - d) - Math.abs(RODS[b].depth - d))[0]
  const drag = useLiftDrag(RODS[rod].depth * H, H, v => { if (locked) return; const k = near(v / H); if (k !== rod) onRod(k) }, about)
  return <Rods rod={rod} drag={drag} />
}

export default function Scene6({ rod, onRod, locked, n, clock, lens }: { rod: RodKey; onRod: (k: RodKey) => void; locked: boolean; n: number; clock: React.RefObject<number>; lens: boolean }) {
  return <group scale={P}>
    <group position-y={PIT}><DragRods rod={rod} onRod={onRod} locked={locked} /><Neutrons n={n} /></group>
    {lens && <Lens at={LENS6.at} r={LENS6.r} from={[0.7, PIT + CORE.y + 1.6, 0.6]}><group scale={0.84}><ChainView clock={clock} /></group></Lens>}
  </group>
}
