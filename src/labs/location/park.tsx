// 第 5 课的工业园：一座整车厂、变电站和污水处理厂，二十块地。企业一家家进来，路上的车越来越多，最后堵成一片。
import { useMemo, useRef } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { Grow, Kit, Model, mat, useKit, type MatKey } from './kit'
import { PARK, ground } from './layout'
import { Mover } from './moves'
import { Plant, car, truck } from './plants'

/** 二十块地，按离整车厂的远近排好：先来的挨着整车厂 */
export const LOTS: [number, number][] = (() => { const o: [number, number][] = [[-0.6, -2.9], [-0.6, -1.82]]; for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) o.push([-3.35 + i * 1.32, -0.02 + j * 1.3]); return o.sort((a, b) => Math.hypot(a[0] + 2.4, a[1] + 1.4) - Math.hypot(b[0] + 2.4, b[1] + 1.4)) })()
/** 搬出去的那家落在园外的哪里 */
export const OUT = [-0.6, 4.5]
const Y = ground(PARK.x, PARK.z) + 0.02
function base(k: Kit) {
  const A = '#5c5f61', L = '#e9e6dc'
  k.box(PARK.w, 0.012, PARK.d, 0, -0.012, 0, '#a7ab92')
  const road = (w: number, d: number, x: number, z: number) => { k.box(w, 0.008, d, x, 0, z, A); if (w > d) for (let q = -w / 2 + 0.15; q < w / 2; q += 0.36) k.box(0.16, 0.002, 0.014, x + q, 0.008, z, L) }
  road(PARK.w, 0.36, 0, -0.84); road(PARK.w, 0.28, 0, 0.63); road(PARK.w, 0.28, 0, 1.93); road(PARK.w, 0.28, 0, 3.24); road(0.28, PARK.d, -4.15, 0); road(0.28, PARK.d, 4.15, 0)
  // 待建的地块：有的还是草地，有的已经推平，堆着土、插着界桩
  LOTS.forEach(([x, z], i) => { const dug = i % 3 !== 0; k.box(1.2, 0.016, 1.0, x, -0.004, z, dug ? '#a88c64' : '#8fa765'); for (const a of [1, -1]) for (const b of [1, -1]) k.box(0.016, 0.07, 0.016, x + a * 0.56, 0.01, z + b * 0.46, '#e8e2d2'); if (dug) { const g = new THREE.ConeGeometry(0.16, 0.12, 20, 4); g.translate(x - 0.3, 0.07, z - 0.22); k.add('leaf', g, '#8a6a44'); for (let q = 0; q < 4; q++) k.box(0.9, 0.003, 0.02, x, 0.012, z - 0.05 + q * 0.13, '#8f754f') } })
  for (let i = 0; i < 12; i++) { k.tree(-3.9 + i * 0.68, 0, -0.6, 0.55) }
  // 园门：一道横梁
  k.at(-4.3, 0, -0.84, 0, q => { for (const s of [1, -1]) q.box(0.12, 0.62, 0.12, 0, 0, s * 0.36, '#e6e1d6'); q.box(0.1, 0.12, 0.98, 0, 0.62, 0, '#2f7f74') })
}
/** 路上的车：cars 辆，speed 越小越堵 */
const LANES = [-0.91, -0.77, 0.58, 0.69, 1.88, 1.99, 3.19, 3.3]
function Traffic({ n, speed }: { n: number; speed: number }) {
  const a = useKit('car:mix0', k => car(k, 0, 0, 0, 0, '#f0f0ec'), 4), b = useKit('car:mix1', k => car(k, 0, 0, 0, 0, '#c8402f'), 4), c = useKit('truck:mix2', k => truck(k, 0, 0, 0, 0, 'box', '#5d8fb8', 0.72), 4), d = useKit('car:mix3', k => car(k, 0, 0, 0, 0, '#2f5f8a'), 4)
  const refs = useRef<Record<string, THREE.InstancedMesh | null>>({}), t = useRef(0), M = 96, o = useMemo(() => new THREE.Object3D(), [])
  const sets = [a, b, c, d]
  useFrame((_, dt) => {
    t.current += Math.min(dt, 1 / 30) * speed
    for (let i = 0; i < M; i++) {
      const ln = (i * 5) % 8, dir = ln % 2 ? 1 : -1, per = Math.ceil(n / 8), k = Math.floor(i / 8), jam = speed < 0.2 ? 0.27 : PARK.w / Math.max(1, per)
      const s = (k * jam + t.current * (1 + (ln % 3) * 0.2) + ln * 0.9) % PARK.w
      o.position.set(dir * (s - PARK.w / 2), 0.012, LANES[ln]); o.rotation.set(0, dir > 0 ? 0 : Math.PI, 0); o.scale.setScalar(i < n ? 1.15 : 0.0001); o.updateMatrix()
      const g = i % 4; for (const key in refs.current) if (key[0] === String(g)) refs.current[key]?.setMatrixAt(Math.floor(i / 4), o.matrix)
    }
    for (const m of Object.values(refs.current)) if (m) m.instanceMatrix.needsUpdate = true
  })
  return <>{sets.map((p, g) => p && (Object.keys(p) as MatKey[]).map(k => <instancedMesh key={`${g}${k}`} ref={m => { refs.current[`${g}${k}`] = m }} args={[p[k], mat(k), M / 4]} castShadow frustumCulled={false} />))}</>
}
/** 零部件厂和整车厂之间的连廊 */
const links = (k: Kit) => { for (const [x, z] of LOTS.slice(0, 3)) if (z < -1) k.beam([x - 0.5, 0.3, z], [-1.6, 0.36, z < -2.4 ? -2.6 : -2.0], 0.12, 0.12, '#8fa0a9', 'clad'); k.beam([-2.2, 0.42, -1.3], [-2.1, 0.34, -0.3], 0.12, 0.12, '#8fa0a9', 'clad').box(0.06, 0.4, 0.06, -2.15, 0, -1.08, '#8d979b') }

export function ParkModel({ n, out, onLot }: { n: number; out: boolean; onLot: (i: number) => void }) {
  const g = useKit('park', base, 3), l = useKit('parklinks', links, 5)
  return <group>
    <group position={[PARK.x, Y, PARK.z]}>
      <Model parts={g} /><Plant kind="carPlant" position={[-2.82, 0.02, -2.35]} /><Plant kind="utilities" position={[2.35, 0.02, -2.55]} />
      <Grow show={n >= 4}><Model parts={l} /></Grow>
      {LOTS.slice(0, 19).map(([x, z], i) => <group key={i} position={[x, 0.02, z]} onClick={(e: ThreeEvent<MouseEvent>) => { if (e.delta > 6) return; e.stopPropagation(); onLot(i) }} onPointerOver={() => { document.body.style.cursor = 'pointer' }} onPointerOut={() => { document.body.style.cursor = '' }}>
        <mesh position-y={0.02} visible={false}><boxGeometry args={[1.2, 0.04, 1]} /></mesh>
        <Grow show={i < n - 1 && !(out && i === 18)}><Plant kind={(['s0', 's1', 's2', 's3'] as const)[(i * 3 + (i >> 2)) % 4]} /></Grow>
      </group>)}
      <Traffic n={n <= 1 ? 5 : n < 6 ? 12 : n < 12 ? 24 : 92} speed={n > 15 ? 0.05 : n > 10 ? 0.4 : 0.8} />
    </group>
    {n >= 20 && <Mover x={PARK.x + (out ? OUT[0] : LOTS[18][0])} z={PARK.z + (out ? OUT[1] : LOTS[18][1])} y={Y + 0.02}><group visible={out}><Plant kind={(['s0', 's1', 's2', 's3'] as const)[(18 * 3 + 4) % 4]} /></group></Mover>}
  </group>
}
