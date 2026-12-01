// 第 7 课的器材：换流站剖开的阀厅（送电时阀塔亮起），一团白光沿着线路从换流站跑到 1500 km 外的城市（画面上压缩成约 3 km）。
import { useMemo } from 'react'
import { Converter, poleCurve } from './hvdc'

/** 沿正极导线走到 k（0–1）处的位置 */
export function along(k: number, ins = 1) { return poleCurve(1, ins).getPointAt(Math.max(0, Math.min(1, k))) }

export function Hvdc7({ sending, k, ins, onTower }: { sending: boolean; k: number; ins: number; onTower: () => void }) {
  const p = useMemo(() => along(k, ins), [k, ins])
  const q = useMemo(() => poleCurve(-1, ins).getPointAt(Math.max(0, Math.min(1, k))), [k, ins])
  return <group>
    <group onClick={e => { e.stopPropagation(); onTower() }}><Converter cut glow={sending ? 1 : 0} /></group>
    {sending && k > 0 && k < 1 && [p, q].map((v, i) => <group key={i} position={v}>
      <mesh><sphereGeometry args={[4, 20, 14]} /><meshBasicMaterial color="#ffffff" toneMapped={false} /></mesh>
      <mesh><sphereGeometry args={[11, 20, 14]} /><meshBasicMaterial color="#cfe8ff" transparent opacity={0.3} depthWrite={false} toneMapped={false} /></mesh>
    </group>)}
  </group>
}
