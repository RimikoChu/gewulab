// 第 6 课的器材：集控楼前的大屏（画布贴图）、开着门的预制舱上方放电时冒出的一股淡橙色的“热”，
// 抽水蓄能时输水管道里的水往上抽、往下放。
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Flow } from './kit'
import { UP_PIPE } from './hydro'
import { OPEN } from './grid'

/** 一股淡橙色的热：几团半透明的球从舱顶慢慢升起、散开 */
export function Heat({ on }: { on: number }) {
  const ref = useRef<THREE.Group>(null), t = useRef(0)
  useFrame((_, dt) => {
    t.current += Math.min(dt, 0.05)
    ref.current?.children.forEach((m, i) => { const u = (t.current * 0.35 + i / 8) % 1; m.position.set(OPEN.x - 3 + i * 0.9, 3.6 + u * 7, OPEN.z + Math.sin(i * 2.3) * 0.8); m.scale.setScalar(0.6 + u * 2.4); ((m as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = on * 0.28 * (1 - u) })
  })
  return <group ref={ref}>{Array.from({ length: 8 }, (_, i) => <mesh key={i}><sphereGeometry args={[1, 16, 12]} /><meshBasicMaterial color="#ffb070" transparent depthWrite={false} toneMapped={false} /></mesh>)}</group>
}

/** 抽水蓄能输水管道里的水：dir 1 往上抽，−1 往下放 */
export function PumpFlow({ dir }: { dir: number }) {
  const up = useMemo(() => new THREE.CatmullRomCurve3([...UP_PIPE].reverse().map(p => new THREE.Vector3(p[0], p[1] + 3.2, p[2]))), [])
  const down = useMemo(() => new THREE.CatmullRomCurve3(UP_PIPE.map(p => new THREE.Vector3(p[0], p[1] + 3.2, p[2]))), [])
  if (!dir) return null
  return <Flow curve={dir > 0 ? up : down} n={46} rate={60} size={2.6} color={dir > 0 ? '#b48cff' : '#5aa8ff'} jitter={1} />
}
