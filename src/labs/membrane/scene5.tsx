// 物质进出细胞 · 第 5、6 课共用的“分子群”，和第 5 课的画面：膜上方细胞外的分子多、下方细胞内的少；氧气直接从磷脂分子之间穿过去，
// 葡萄糖一个一个被载体蛋白“翻”过去，水分子排着队从水通道蛋白里过。坐标都相对 MEM。
import { useEffect, useMemo, useRef, type MutableRefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { ForceArrow } from '@/lab-kit'
import { ease, rng, type V3 } from './kit'
import { PROT, PZ, live } from './mem'
import { molMesh, type MolKind } from './mol'

/** 一群在盒子里慢慢漂的分子：count 是现在要显示几个（每帧读），盒子 [x0,x1]×[y0,y1]×[z0,z1] */
export function Swarm({ kind, max, count, box, seed = 1, speed = 0.5 }: { kind: MolKind; max: number; count: MutableRefObject<number>; box: [number, number, number, number, number, number]; seed?: number; speed?: number }) {
  const mesh = useMemo(() => molMesh(kind, max), [kind, max])
  const st = useMemo(() => { const r = rng(seed); return Array.from({ length: max }, () => ({ p: new THREE.Vector3(box[0] + r() * (box[1] - box[0]), box[2] + r() * (box[3] - box[2]), box[4] + r() * (box[5] - box[4])), v: new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize().multiplyScalar(speed * (0.5 + r())), s: 0, rot: new THREE.Euler(r() * 6, r() * 6, r() * 6) })) }, [max, seed, speed, box[0], box[1], box[2], box[3], box[4], box[5]])   // eslint-disable-line react-hooks/exhaustive-deps
  const M4 = useMemo(() => new THREE.Matrix4(), []), q = useMemo(() => new THREE.Quaternion(), []), one = useMemo(() => new THREE.Vector3(), [])
  useFrame((_, d) => {
    const dt = Math.min(d, 1 / 30), n = Math.round(count.current)
    st.forEach((a, i) => {
      a.p.addScaledVector(a.v, dt)
      for (const [ax, lo, hi] of [['x', box[0], box[1]], ['y', box[2], box[3]], ['z', box[4], box[5]]] as const) { if (a.p[ax] < lo) { a.p[ax] = lo; a.v[ax] = Math.abs(a.v[ax]) } else if (a.p[ax] > hi) { a.p[ax] = hi; a.v[ax] = -Math.abs(a.v[ax]) } }
      a.s += ((i < n ? 1 : 0) - a.s) * Math.min(1, dt * 4)
      a.rot.x += dt * 0.6; a.rot.y += dt * 0.4
      mesh.setMatrixAt(i, M4.compose(a.p, q.setFromEuler(a.rot), one.setScalar(a.s)))
    })
    mesh.instanceMatrix.needsUpdate = true
  })
  return <primitive object={mesh} />
}

/** 一批正在穿膜的分子：每个有一条路径（几个点）和开始的时刻；走完就消失 */
export interface Trip { kind: MolKind; path: V3[]; t0: number; dur: number }
export function Trips({ kind, trips, max = 24 }: { kind: MolKind; trips: MutableRefObject<Trip[]>; max?: number }) {
  const mesh = useMemo(() => molMesh(kind, max), [kind, max])
  const M4 = useMemo(() => new THREE.Matrix4(), []), q = useMemo(() => new THREE.Quaternion(), []), s = useMemo(() => new THREE.Vector3(), []), p = useMemo(() => new THREE.Vector3(), [])
  useFrame(({ clock }) => {
    const now = clock.elapsedTime, list = trips.current.filter(t => t.kind === kind && now - t.t0 < t.dur)
    trips.current = trips.current.filter(t => t.kind !== kind || now - t.t0 < t.dur)
    for (let i = 0; i < max; i++) {
      const t = list[i]
      if (!t) { mesh.setMatrixAt(i, M4.makeScale(0, 0, 0)); continue }
      const k = (now - t.t0) / t.dur, segs = t.path.length - 1, f = Math.min(segs - 1e-6, Math.max(0, k * segs)), j = Math.floor(f), u = ease(f - j)
      const a = t.path[j], b = t.path[j + 1]; p.set(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u)
      const fade = Math.min(1, k * 8, (1 - k) * 8)
      mesh.setMatrixAt(i, M4.compose(p, q.setFromEuler(new THREE.Euler(now * 0.7 + i, now * 0.5, 0)), s.setScalar(Math.max(0.001, fade))))
    }
    mesh.instanceMatrix.needsUpdate = true
  })
  return <primitive object={mesh} />
}

/** 第 5 课：way 运输方式；rate 现在的速率（相对值，0 表示没在测）；dcOut 细胞外比细胞内多多少（决定膜上方的分子数）；n 转运蛋白的数量；water 水通道里放一队水 */
export function Scene5({ way, rate, dc, n, water, onWater }: { way: 'simple' | 'facilitated'; rate: number; dc: number; n: number; water: number; onWater?: () => void }) {
  const outN = useRef(0), inN = useRef(3), outG = useRef(0), inG = useRef(3), outW = useRef(10), inW = useRef(10)
  outN.current = way === 'simple' ? 4 + Math.round(dc * 0.55) : 0; inN.current = way === 'simple' ? 3 : 0
  outG.current = way === 'facilitated' ? 4 + Math.round(dc * 0.55) : 0; inG.current = way === 'facilitated' ? 3 : 0
  const trips = useRef<Trip[]>([]), last = useRef({ o2: 0, glc: 0, flip: 0, flip2: 0 }), r = useMemo(() => rng(3), [])
  // 转运蛋白加倍：第二个载体蛋白长出来
  useFrame((_, d) => { live.carrier2 += ((n > 1 ? 1 : 0) - live.carrier2) * Math.min(1, d * 2) })
  useEffect(() => () => { live.carrier = 0; live.carrier2 = 0 }, [])
  // 水通道：放一队水分子
  useEffect(() => { if (!water) return; const t0 = performance.now() / 1000; void t0; for (let i = 0; i < 6; i++) trips.current.push({ kind: 'h2o', path: [[PROT.aqua.x + (i % 2 ? 0.3 : -0.3), 3.2, PZ], [PROT.aqua.x, 1.4, PZ], [PROT.aqua.x, -1.4, PZ], [PROT.aqua.x + (i % 2 ? 0.5 : -0.5), -3.4, PZ + 0.4]], t0: -1 - i * 0.5, dur: 3.2 }) }, [water])
  useFrame(({ clock }) => {
    const now = clock.elapsedTime
    // 水通道那一队：t0 写的是相对开始时刻的负延迟，第一次见到时换成真正的时刻
    trips.current.forEach(t => { if (t.t0 < 0) t.t0 = now - t.t0 - 1 })
    if (rate <= 0) { live.carrier += (0 - live.carrier) * 0.1; return }
    if (way === 'simple') {
      // 每秒穿过的个数和速率成正比
      if (now - last.current.o2 > 1.6 / rate) {
        last.current.o2 = now
        const x = r() < 0.6 ? -11 + r() * 2.6 : 3.2 + r() * 0.6, z = -0.4 - r() * 2.5
        trips.current.push({ kind: 'o2', path: [[x + (r() - 0.5), 3.4, z], [x, 1.5, z], [x + 0.1, -1.5, z], [x + (r() - 0.5) * 1.5, -3.6, z]], t0: now, dur: 2.6 })
      }
    } else {
      // 载体蛋白一开一合，每翻一次运过去一个葡萄糖；速率高时翻得快，到了最大速率一直在翻
      const f = 0.09 * rate / n, ph = (now * f) % 1
      live.carrier = 0.5 - 0.5 * Math.cos(ph * Math.PI * 2)
      if (now - last.current.flip > 1 / f) {
        last.current.flip = now
        for (const cx of n > 1 ? [PROT.carrier.x, PROT.carrier2.x] : [PROT.carrier.x])
          trips.current.push({ kind: 'glc', path: [[cx + (r() - 0.5) * 2, 3.6, PZ + 0.6], [cx, 2.0, PZ + 0.3], [cx, 0.3, PZ + 0.2], [cx, -1.6, PZ + 0.3], [cx + (r() - 0.5) * 2, -3.6, PZ + 0.6]], t0: now, dur: 1 / f })
      }
    }
  })
  // 饱和时：膜外载体蛋白口上排着队的葡萄糖
  const queue = way === 'facilitated' && rate > 0 ? Math.max(0, Math.round((dc - 10) / 9)) : 0
  const qN = useRef(0); qN.current = queue
  return <group>
    <Swarm kind="o2" max={34} count={outN} box={[-11.5, 5.5, 2.4, 6, -6, 0.5]} seed={2} />
    <Swarm kind="o2" max={6} count={inN} box={[-11.5, 5.5, -6.5, -2.4, -6, 0.5]} seed={3} />
    <Swarm kind="glc" max={34} count={outG} box={[-11.5, 5.5, 2.4, 6, -6, 0.5]} seed={4} />
    <Swarm kind="glc" max={6} count={inG} box={[-11.5, 5.5, -6.5, -2.4, -6, 0.5]} seed={5} />
    <Swarm kind="h2o" max={12} count={outW} box={[-9.5, -4.5, 2.2, 4.5, -3, 0.5]} seed={6} speed={0.35} />
    <Swarm kind="h2o" max={12} count={inW} box={[-9.5, -4.5, -4.5, -2.2, -3, 0.5]} seed={7} speed={0.35} />
    <Swarm kind="glc" max={6} count={qN} box={[PROT.carrier.x - 1.2, PROT.carrier.x + 1.2, 2.3, 2.9, PZ, PZ + 0.8]} seed={8} speed={0.15} />
    <Trips kind="o2" trips={trips} /><Trips kind="glc" trips={trips} /><Trips kind="h2o" trips={trips} />
    {/* 点水通道蛋白：放一队水过去（看不见的点击区） */}
    <mesh position={[PROT.aqua.x, 0, PZ]} onClick={e => { e.stopPropagation(); onWater?.() }} onPointerOver={() => { document.body.style.cursor = 'pointer' }} onPointerOut={() => { document.body.style.cursor = '' }}><cylinderGeometry args={[1.1, 1.1, 3, 12]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
    {/* 顺浓度梯度：从多的一侧指向少的一侧 */}
    <ForceArrow tip={[4.3, -2.2, 0.6]} dir={[0, -1, 0]} len={4.4} color="#ffe9a8" thick={1.4} />
  </group>
}
