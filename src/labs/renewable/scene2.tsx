// 第 2 课的器材：山脊上离镜头最近的那台风机（机舱朝南剖开）。风从东边吹来：青色的风线穿过风轮后变慢、散开；
// 风轮前面一段和风轮一样粗的半透明圆柱，是 1 秒里穿过风轮的空气（长 v 米）。风太大时三片叶片一起转个角度（变桨）。
import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { NEAR_T, RIDGE_Z, groundY } from './layout'
import { rng } from './kit'
import { HUB_AT, Turbine } from './wind'
import { TURBINE } from './physics'

const Y0 = groundY(NEAR_T, RIDGE_Z)
/** 轮毂中心在世界里的位置 */
export const HUB = new THREE.Vector3(NEAR_T + HUB_AT[0], Y0 + TURBINE.hub - 2.4 + HUB_AT[1], RIDGE_Z)
const R = TURBINE.D / 2

/** 风线：一根根青色的短线从东往西流，穿过风轮后变慢、往外散一点。速度是示意（画面上比真实快 6 倍） */
function WindLines({ v, dense }: { v: number; dense: number }) {
  const N = 170, ref = useRef<THREE.InstancedMesh>(null)
  const seeds = useMemo(() => { const r = rng(12); return Array.from({ length: N }, () => { const a = r() * Math.PI * 2, rr = Math.sqrt(r()) * R * 1.25; return { y: Math.sin(a) * rr, z: Math.cos(a) * rr, u: r(), k: 0.8 + r() * 0.4 } }) }, [])
  const m = useMemo(() => new THREE.Matrix4(), []), q = useMemo(() => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2), [])
  const s = useMemo(() => new THREE.Vector3(), []), p = useMemo(() => new THREE.Vector3(), [])
  const t = useRef(0)
  useFrame((_, dt) => {
    const im = ref.current; if (!im) return
    t.current += Math.min(dt, 0.05)
    const L0 = 170, L1 = 170, sp = v * 6
    seeds.forEach((d, i) => {
      // u：在这条风线上走到哪了（0 在上游，1 在下游）；穿过风轮后速度降到六成
      const total = L0 + L1 / 0.6
      const travel = ((d.u * total + t.current * sp * d.k) % total + total) % total
      const inDisc = Math.hypot(d.y, d.z) < R
      let x: number, spread = 1, len = Math.max(0.5, v * 1.6)
      if (travel < L0) x = HUB.x + L0 - travel
      else { const a = (travel - L0) * (inDisc ? 0.6 : 1); x = HUB.x - a; if (inDisc) { spread = 1 + 0.16 * Math.min(1, a / 60); len *= 0.6 } }
      const fade = Math.min(1, (travel / total) * 8, (1 - travel / total) * 8)
      p.set(x, HUB.y + d.y * spread, HUB.z + d.z * spread); s.set(0.35 * fade, len * fade + 1e-3, 0.35 * fade)
      im.setMatrixAt(i, m.compose(p, q, s))
    })
    im.instanceMatrix.needsUpdate = true
  })
  useLayoutEffect(() => { ref.current?.computeBoundingSphere() })
  return <instancedMesh ref={ref} args={[undefined, undefined, N]} frustumCulled={false} visible={v > 0.05}>
    <cylinderGeometry args={[1, 1, 1, 6]} /><meshBasicMaterial color={new THREE.Color('#7de8f2').lerp(new THREE.Color('#1aa6c4'), dense)} transparent opacity={0.55 + 0.3 * dense} toneMapped={false} depthWrite={false} />
  </instancedMesh>
}

/** 1 秒里穿过风轮的空气：一段和风轮一样粗、长 v 米的半透明圆柱，贴在风轮的上游一侧 */
function AirSlab({ v, dense }: { v: number; dense: number }) {
  if (v < 0.3) return null
  return <group position={[HUB.x + 1.2 + v / 2, HUB.y, HUB.z]} rotation-z={Math.PI / 2}>
    <mesh><cylinderGeometry args={[R, R, v, 64, 1, true]} /><meshBasicMaterial color="#5fd9e6" transparent opacity={0.1 + 0.08 * dense} side={THREE.DoubleSide} depthWrite={false} /></mesh>
    {[-v / 2, v / 2].map(y => <mesh key={y} position-y={y} rotation-x={Math.PI / 2}><ringGeometry args={[R - 0.4, R, 72]} /><meshBasicMaterial color="#9ff1f8" transparent opacity={0.8} side={THREE.DoubleSide} toneMapped={false} /></mesh>)}
  </group>
}

export function Wind2({ v, spin, pitch, dense, glow, onPick }: { v: number; spin: number; pitch: number; dense: number; glow: number; onPick: () => void }) {
  return <group onClick={e => { e.stopPropagation(); onPick() }}>
    <Turbine x={NEAR_T} z={RIDGE_Z} spin={spin} pitch={pitch} cut glow={glow} />
    <WindLines v={v} dense={dense} />
    <AirSlab v={v} dense={dense} />
  </group>
}
