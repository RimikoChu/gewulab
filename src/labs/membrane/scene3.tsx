// 物质进出细胞 · 第 3 课的器材：白瓷托盘上九只小培养皿（粗梯度五皿、细梯度四皿），每皿一小片紫色表皮；选中的那一皿亮一圈，
// 它的细胞放大到后上方的圆玻片里（20 个细胞，细胞液浓度各不相同）。
import { useMemo } from 'react'
import * as THREE from 'three'
import { Beam, DISH_R, Dish, Lens, TRAY, Tray } from './gear'
import type { V3 } from './kit'
import { M } from './world'

/** 九只皿的浓度（g/mL），按托盘上 3 × 3 的位置排：前两排是粗梯度，最后一排加中间一格是细梯度 */
export const SLOTS = [0.1, 0.2, 0.3, 0.4, 0.5, 0.12, 0.14, 0.16, 0.18]
export const slotAt = (i: number): V3 => [((i % 3) - 1) * TRAY.pitch * M, 0.012 * M, ((Math.floor(i / 3) - 1) * TRAY.pitch - 0.01) * M]
export const FIELD3 = { pos: [0, 1.44, -0.5] as V3, tilt: -0.3, R: 2.0, k: 0.6 }
/** 托盘往前放一点，让出后面放视野 */
export const TRAY_AT: V3 = [0, 0, 0.45]
const SUGAR = new THREE.Color('#d88a20'), CLEAR = new THREE.Color('#e9f0f2')

/** filled：哪些皿倒了溶液；water：哪些皿换回了清水；sel：选中的那一皿 */
export function Bench3({ filled, water, sel, children, onPick }: { filled: Set<number>; water: Set<number>; sel: number | null; children?: React.ReactNode; onPick: (c: number) => void }) {
  const colors = useMemo(() => SLOTS.map(c => CLEAR.clone().lerp(SUGAR, 0.25 + c * 1.2).getStyle()), [])
  const si = sel === null ? -1 : SLOTS.indexOf(sel), sp = si >= 0 ? slotAt(si) : null
  return <group>
    <group position={TRAY_AT}>
      <Tray>
        {SLOTS.map((c, i) => <group key={c} position={slotAt(i)} onClick={e => { e.stopPropagation(); if (filled.has(c)) onPick(c) }}>
          <Dish color={water.has(c) || !filled.has(c) ? '#e2eef2' : colors[i]} label={`${c.toFixed(2)}|g/mL`} />
          {i === si && <mesh position-y={0.001 * M} rotation-x={-Math.PI / 2}><ringGeometry args={[(DISH_R + 0.003) * M, (DISH_R + 0.0055) * M, 48]} /><meshBasicMaterial color="#ffe9a8" toneMapped={false} /></mesh>}
        </group>)}
      </Tray>
    </group>
    {sp && <Beam from={[sp[0] + TRAY_AT[0], sp[1] + 0.01 * M, sp[2] + TRAY_AT[2]]} to={[FIELD3.pos[0], FIELD3.pos[1], FIELD3.pos[2] - 0.4]} r0={0.06} r1={FIELD3.R * FIELD3.k * 0.85} opacity={0.05} />}
    <group position={FIELD3.pos} rotation-x={FIELD3.tilt} scale={FIELD3.k}><Lens r={FIELD3.R} tint="#cfe3ea">{children}</Lens></group>
  </group>
}
