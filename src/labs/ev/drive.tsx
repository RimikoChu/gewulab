// 跑道上的车：第 5、6 课和拓展课共用。车画在起点线那个位置不动，世界朝反方向平移（见 layout.ts 的 DRIVE）。
import { useEffect, useRef, type ReactNode, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Car, type CarLive } from './car'
import { DRIVE, RAMP, START } from './layout'
import { MOTOR, SLOPE } from './physics'

/** 车每帧的状态：速度（m/s）、平路上开出去多远、是不是在坡道上、沿坡道开了多远 */
export interface DriveLive extends CarLive { v: number; s: number; slope: boolean; sl: number }
/** s：一开始就在跑道上多远的地方（第 6 课和拓展课在跑道中段，离厂房和坡道远） */
export const newDrive = (v = 0, s = 0): DriveLive => ({ wheel: 0, disc: 0, v, s, slope: false, sl: 20 })
/** 往前走一小段时间：路程、车轮转角跟着速度走；坡道快到顶了就回到坡脚 */
export function advance(L: DriveLive, dt: number) {
  if (L.slope) { L.sl += L.v * dt; if (L.sl > RAMP.len - 40) L.sl = 20 } else L.s += L.v * dt
  L.wheel += L.v * dt / MOTOR.wheel
}

const COS = Math.sqrt(1 - SLOPE * SLOPE), TH = Math.asin(SLOPE)
export function TrackCar({ live, ghost, soc, heat, color, children }: { live: RefObject<DriveLive>; ghost?: boolean; soc?: number | null; heat?: number; color?: string; children?: ReactNode }) {
  const g = useRef<THREE.Group>(null)
  useFrame((_, dt) => {
    const L = live.current; if (!L) return
    if (L.slope) DRIVE.p.set(RAMP.x0 - START[0] + L.sl * COS, L.sl * SLOPE, RAMP.z - START[2]); else DRIVE.p.set(L.s, 0, 0)
    if (g.current) g.current.rotation.z += ((L.slope ? TH : 0) - g.current.rotation.z) * (1 - Math.exp(-Math.min(dt, 1 / 30) / 0.25))
  })
  useEffect(() => () => { DRIVE.p.set(0, 0, 0) }, [])
  return <group ref={g} position={START}><Car live={live} ghost={ghost} soc={soc} heat={heat} color={color}>{children}</Car></group>
}
