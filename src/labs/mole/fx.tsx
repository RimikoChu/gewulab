// 放大窗：一只浮在器材旁边的透明圆球，里面是放大了的粒子（示意）。水分子挤在一起不停地抖；气体分子隔得很远、到处飞；
// 固体粒子整整齐齐排成格子；“拆开”时只剩一个水分子，氢原子和氧原子分开。还有一条细线连到它放大的那个地方。
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { V3 } from './world'

export type MagKind = 'water' | 'gas' | 'solid' | 'split'
const O_COL = '#d8413a', H_COL = '#f3f4f2', GAS_COL = '#e9e2b8'

/** 一个水分子里两个氢原子相对氧原子的位置（键角 104.5°），a 是氧原子半径 */
const hPos = (a: number): [V3, V3] => { const d = a * 1.15, t = 104.5 / 2 * Math.PI / 180; return [[Math.sin(t) * d, -Math.cos(t) * d, 0], [-Math.sin(t) * d, -Math.cos(t) * d, 0]] }

interface P { p: THREE.Vector3; v: THREE.Vector3; q: THREE.Quaternion; w: THREE.Vector3 }
/**
 * 放大窗。at 球心（m），r 半径（m），from 它放大的那个点（画一条细线连过去），open 0–1 张开的程度。
 * kind：water 液态水（挤满）、gas 气体（稀疏，飞得快）、solid 固体（排成格子）、split 一个拆开的水分子
 */
export function Magnifier({ at, r, from, open, kind, split = 0 }: { at: V3; r: number; from?: V3; open: number; kind: MagKind; split?: number }) {
  const a = kind === 'gas' ? r * 0.07 : kind === 'split' ? r * 0.2 : r * 0.085
  const n = kind === 'water' ? 70 : kind === 'gas' ? 9 : kind === 'solid' ? 64 : 1
  const parts = useMemo<P[]>(() => {
    let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647
    const out: P[] = []
    for (let i = 0; i < n; i++) {
      let p: THREE.Vector3
      if (kind === 'solid') { const k = 4, g = r * 0.36; p = new THREE.Vector3(((i % k) - (k - 1) / 2) * g, ((Math.floor(i / k) % k) - (k - 1) / 2) * g, ((Math.floor(i / k / k)) - (k - 1) / 2) * g) }
      else if (kind === 'split') p = new THREE.Vector3(0, 0, 0)
      else { do p = new THREE.Vector3(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1).multiplyScalar(r * 0.82); while (p.length() > r * 0.82) }
      out.push({ p, v: new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(kind === 'gas' ? r * 1.6 : r * 0.05), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 6, rnd() * 6, rnd() * 6)), w: new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(2) })
    }
    return out
  }, [n, kind, r])
  const geo = useMemo(() => ({ o: new THREE.SphereGeometry(a, 18, 12), h: new THREE.SphereGeometry(a * 0.62, 14, 10) }), [a])
  const isWater = kind === 'water' || kind === 'split'
  const om = useRef<THREE.InstancedMesh>(null), hm = useRef<THREE.InstancedMesh>(null)
  const tmp = useMemo(() => ({ m: new THREE.Matrix4(), o: new THREE.Object3D(), e: new THREE.Quaternion(), hp: hPos(a).map(x => new THREE.Vector3(...x)), v: new THREE.Vector3() }), [a])
  useFrame((_, d) => {
    const dt = Math.min(d, 1 / 30), O = om.current; if (!O) return
    parts.forEach((P, i) => {
      if (kind === 'gas' || kind === 'water') {
        P.p.addScaledVector(P.v, dt)
        if (kind === 'water') { P.p.x += (Math.random() - 0.5) * r * 0.004; P.p.y += (Math.random() - 0.5) * r * 0.004; P.p.z += (Math.random() - 0.5) * r * 0.004 }
        if (P.p.length() > r * 0.84) { P.p.setLength(r * 0.84); P.v.reflect(tmp.v.copy(P.p).normalize()) }
      } else if (kind === 'solid') { /* 在格点上轻轻振动 */ }
      tmp.e.setFromEuler(new THREE.Euler(P.w.x * dt, P.w.y * dt, P.w.z * dt)); if (kind !== 'split') P.q.multiply(tmp.e)
      const jit = kind === 'solid' ? Math.sin(performance.now() / 90 + i) * r * 0.008 : 0
      tmp.o.position.set(P.p.x + jit, P.p.y, P.p.z); tmp.o.quaternion.copy(kind === 'split' ? new THREE.Quaternion() : P.q); tmp.o.scale.setScalar(1); tmp.o.updateMatrix()
      O.setMatrixAt(i, tmp.o.matrix)
      if (isWater && hm.current) tmp.hp.forEach((h, j) => {
        const k = kind === 'split' ? 1 + split * 1.6 : 1
        tmp.v.copy(h).multiplyScalar(k).applyQuaternion(tmp.o.quaternion).add(tmp.o.position)
        tmp.m.makeTranslation(tmp.v.x, tmp.v.y, tmp.v.z); hm.current!.setMatrixAt(i * 2 + j, tmp.m)
      })
    })
    O.instanceMatrix.needsUpdate = true; if (hm.current) hm.current.instanceMatrix.needsUpdate = true
  })
  const lineGeo = useMemo(() => {
    if (!from) return null
    const g = new THREE.BufferGeometry(), f = new THREE.Vector3(...from).sub(new THREE.Vector3(...at)), side = new THREE.Vector3(-f.y, f.x, 0).normalize().multiplyScalar(r * 0.92)
    g.setFromPoints([f, side, f, side.clone().negate()]); return g
  }, [from, at, r])
  useEffect(() => () => { geo.o.dispose(); geo.h.dispose() }, [geo])
  if (open < 0.01) return null
  return <group position={at} scale={0.2 + 0.8 * open}>
    {/* 深色的底，粒子才看得清；外面一层亮的玻璃边 */}
    <mesh renderOrder={2}><sphereGeometry args={[r, 40, 24]} /><meshBasicMaterial color="#0e1c24" transparent opacity={0.82 * open} side={THREE.BackSide} depthWrite={false} /></mesh>
    <mesh renderOrder={9}><sphereGeometry args={[r * 1.005, 40, 24]} /><meshPhysicalMaterial color="#cfe6ee" transparent opacity={0.1 * open} roughness={0.02} clearcoat={1} envMapIntensity={2.5} depthWrite={false} /></mesh>
    <mesh renderOrder={9}><torusGeometry args={[r, r * 0.02, 8, 64]} /><meshStandardMaterial color="#e8eef0" metalness={0.6} roughness={0.25} transparent opacity={open} /></mesh>
    <instancedMesh ref={om} args={[geo.o, undefined, n]} renderOrder={3}><meshStandardMaterial color={isWater ? O_COL : kind === 'gas' ? GAS_COL : '#a9adb3'} roughness={0.35} metalness={kind === 'solid' ? 0.6 : 0} emissive={isWater ? '#3a0a08' : '#000000'} /></instancedMesh>
    {isWater && <instancedMesh ref={hm} args={[geo.h, undefined, n * 2]} renderOrder={3}><meshStandardMaterial color={H_COL} roughness={0.35} /></instancedMesh>}
    {lineGeo && <lineSegments geometry={lineGeo}><lineBasicMaterial color="#e6f2f5" transparent opacity={0.55 * open} /></lineSegments>}
  </group>
}
