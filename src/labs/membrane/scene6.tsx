// 物质进出细胞 · 第 6 课的画面：膜右段的钾离子泵。膜外钾离子少、膜内多，泵每翻一次，从膜外抓一个钾离子放进膜内，
// 细胞质一侧一个 ATP 靠上来、掉下一个 Pi、变成 ADP；右下方的线粒体越亮，供的能量越多。换成钙离子，泵不理它。坐标相对 MEM。
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { rng } from './kit'
import { PROT, PZ, live } from './mem'
import { MOL_COLOR } from './mol'
import type { Ion } from './physics'
import { Swarm, Trips, type Trip } from './scene5'

const X = PROT.pump.x
/** once：每加一，运一次；rate：正在连续测时的速率（0 不在测）；energy 0–1：供能多少（线粒体亮度） */
export function Scene6({ once, rate, ion, energy, onDone }: { once: number; rate: number; ion: Ion; energy: number; onDone?: () => void }) {
  const trips = useRef<Trip[]>([]), r = useMemo(() => rng(5), [])
  const outK = useRef(5), inK = useRef(18), outCa = useRef(ion === 'Ca' ? 6 : 0), atp = useRef(6)
  outCa.current = ion === 'Ca' ? 6 : 0
  const cyc = useRef<{ t0: number; ion: Ion; ok: boolean } | null>(null), lastRun = useRef(0)
  useEffect(() => { live.mito = energy }, [energy])
  useEffect(() => () => { live.pump = 0; live.mito = 0.6 }, [])
  /** 开始一次循环：离子从膜外游到泵口；钾离子被运进来，钙离子被弹回去 */
  const begin = (now: number, ok: boolean, which: Ion, dur: number) => {
    cyc.current = { t0: now, ion: which, ok }
    const k = which === 'K' ? 'k' : 'ca'
    if (ok) {
      trips.current.push({ kind: k, path: [[X + 1.6, 3.6, PZ + 0.8], [X, 2.2, PZ + 0.5], [X, 0.2, PZ + 0.4], [X, -1.6, PZ + 0.6], [X - 1.2, -3.8, PZ + 1]], t0: now, dur })
      trips.current.push({ kind: 'atp', path: [[X + 2.8, -5.2, PZ + 0.6], [X + 0.9, -2.6, PZ + 0.8], [X + 0.6, -2.4, PZ + 0.8]], t0: now, dur: dur * 0.45 })
      trips.current.push({ kind: 'adp', path: [[X + 0.6, -2.4, PZ + 0.8], [X + 1.8, -4.2, PZ + 0.8], [X + 3.2, -5.6, PZ]], t0: now + dur * 0.45, dur: dur * 0.55 })
      trips.current.push({ kind: 'pi', path: [[X + 0.3, -2.6, PZ + 1], [X - 0.6, -4.2, PZ + 1.2], [X - 1.4, -5.8, PZ + 0.6]], t0: now + dur * 0.45, dur: dur * 0.55 })
    } else trips.current.push({ kind: k, path: [[X + 1.8, 3.8, PZ + 0.9], [X + 0.2, 2.2, PZ + 0.6], [X + 0.3, 2.0, PZ + 0.6], [X + 2.4, 3.9, PZ + 1]], t0: now, dur })
  }
  const lastOnce = useRef(once)
  useFrame(({ clock }) => {
    const now = clock.elapsedTime
    if (once !== lastOnce.current) { lastOnce.current = once; begin(now, ion === 'K' && energy > 0.02, ion, 2.6) }
    if (rate > 0 && (!cyc.current || now - cyc.current.t0 > 1.2) && now - lastRun.current > 8 / rate) { lastRun.current = now; begin(now, true, 'K', 1.6) }
    // 泵的形状：抓到离子以后翻向膜内，放下以后翻回来
    const c = cyc.current
    if (c) {
      const k = (now - c.t0) / (rate > 0 ? 1.6 : 2.6)
      live.pump = c.ok ? (k < 0.35 ? 0 : k < 0.55 ? (k - 0.35) / 0.2 : k < 0.75 ? 1 : k < 0.95 ? 1 - (k - 0.75) / 0.2 : 0) : 0
      if (k > 1) { cyc.current = null; if (rate <= 0) onDone?.() }
    }
  })
  // 浓度条：膜两侧各一根，高度表示钾离子多少
  return <group>
    <Swarm kind="k" max={6} count={outK} box={[5.6, 15, 2.4, 5.5, -6, 0.5]} seed={11} speed={0.35} />
    <Swarm kind="k" max={20} count={inK} box={[5.6, 15, -6.5, -2.6, -6, 0.5]} seed={12} speed={0.35} />
    <Swarm kind="ca" max={6} count={outCa} box={[5.6, 15, 2.4, 5.5, -6, 0.5]} seed={13} speed={0.35} />
    <Swarm kind="atp" max={6} count={atp} box={[9, 15, -6.2, -3.4, -4, 0.2]} seed={14} speed={0.25} />
    <Trips kind="k" trips={trips} /><Trips kind="ca" trips={trips} /><Trips kind="atp" trips={trips} /><Trips kind="adp" trips={trips} /><Trips kind="pi" trips={trips} />
    {([[4.4, 1.3, 0.9], [4.4, -1.3, 3.0]] as const).map(([x, y, h], i) => <group key={i} position={[x, y, 0.6]}>
      <mesh position-y={(i ? -1 : 1) * (h / 2 + 0.05)}><cylinderGeometry args={[0.36, 0.36, h + 0.1, 24, 1, true]} /><meshPhysicalMaterial color="#dfe8ee" transparent opacity={0.25} roughness={0.05} clearcoat={1} depthWrite={false} side={2} /></mesh>
      <mesh position-y={(i ? -1 : 1) * h / 2}><cylinderGeometry args={[0.3, 0.3, h, 24]} /><meshStandardMaterial color={MOL_COLOR.k} emissive={MOL_COLOR.k} emissiveIntensity={0.12} roughness={0.45} /></mesh>
    </group>)}
  </group>
}
