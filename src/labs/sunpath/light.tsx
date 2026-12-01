// 这一课自己的太阳：一盏平行光，方向由纬度、日期、时刻算出来（physics.ts 的 sunVector），影子是真算出来的。
// 用它的课把舞台自带的阳光关掉（sun={0}），画面里只有这一个太阳、只有一套影子。
import { useMemo } from 'react'
import * as THREE from 'three'

type V3 = [number, number, number]
/** [东, 北, 上] 换成场景坐标：+x 东，−z 北，+y 上 */
export const enu = ([e, n, u]: V3): V3 => [e, u, -n]

/** dir：太阳的方向 [东, 北, 上]；at：影子要算准的那一块的中心；size：影子范围的半宽（m） */
export function SunLight({ dir, at, size, intensity = 5.2, far = 400 }: { dir: V3; at: V3; size: number; intensity?: number; far?: number }) {
  const aim = useMemo(() => { const o = new THREE.Object3D(); o.position.set(...at); o.updateMatrixWorld(); return o }, [at[0], at[1], at[2]])   // eslint-disable-line react-hooks/exhaustive-deps
  const d = new THREE.Vector3(...enu(dir)).normalize(), up = d.y
  const pos = d.clone().multiplyScalar(far / 2).add(new THREE.Vector3(...at))
  return (
    <>
      <primitive object={aim} />
      <directionalLight castShadow target={aim} position={pos.toArray()} intensity={up > 0 ? intensity * Math.min(1, up * 6) : 0} color="#fff1dc"
        shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.02} shadow-radius={2}>
        <orthographicCamera attach="shadow-camera" args={[-size, size, size, -size, 1, far]} />
      </directionalLight>
      {/* 天光：阴影里不是一片黑 */}
      <hemisphereLight args={['#cfe0ff', '#6f6656', 0.25]} />
    </>
  )
}
