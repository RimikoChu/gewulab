// 给地球测年龄实验室的大场景：一道峡谷（canyon.tsx）、崖顶的室外、同位素实验室的房间。整个实验室只有这一个世界，换课时画布不重建，镜头飞过去。
import { useEffect, useState, type ReactNode } from 'react'
import { LabStage, type Label } from '@/lab-kit'
import { Canyon, type CanyonWant } from './canyon'
import { M, ROOM0, ROOMS, SPOT, type RoomKey, type Spot, type SpotKey } from './layout'
import { Lights, type LightWant } from './lights'
import { Rim, useLater } from './rim'
import { Rooms } from './rooms'
import { Sky } from './sky'

export interface Want { spot: SpotKey; canyon?: CanyonWant; west?: boolean; light?: LightWant }
export function Place({ spot, labels, children = null, canyon, west = false, light, bloom = 0, sun = 4.4, env = 0.62 }: { spot: SpotKey; labels: Label[]; children?: ReactNode; canyon?: CanyonWant; west?: boolean; light?: LightWant; bloom?: number; sun?: number; env?: number }) {
  const v: Spot = SPOT[spot], out = v.zone !== 'room'
  return <LabStage<Want> labels={labels} target={v.target} span={v.span} view={v.view} free={v.free} bloom={bloom} sun={out ? sun : 0} env={out ? env : 0.55} studio={!out} sky={out} backdrop="#14181b" fog={v.fog ?? (out ? [150, 900] : [180, 700])} world={{ spot, canyon, west, light }}>{children}</LabStage>
}
/** 把按米写的器材放进某个房间 */
export const InRoom = ({ room, children }: { room: RoomKey; children: ReactNode }) => <group position={[ROOM0[0] + ROOMS[room].x * M, ROOM0[1], ROOM0[2]]} scale={M}>{children}</group>

export function World({ want = { spot: 'l1' } }: { want?: Want }) {
  const v: Spot = SPOT[want.spot], [all, setAll] = useState(true), canyon = useLater(v.zone === 'canyon', 3), rooms = useLater(v.zone === 'room', 2.5)
  useEffect(() => { setAll(true); const t = setTimeout(() => setAll(false), 3600); return () => clearTimeout(t) }, [v.zone])
  return <group>
    {v.zone !== 'room' && <Sky />}
    <Lights at={v.target} on={v.zone === 'room' || want.spot.startsWith('l4')} want={want.light ?? {}} />
    <group visible={v.zone === 'canyon' || all}>{canyon && <Canyon want={want.canyon} first={want.west ? 'b' : 'a'} />}</group>
    <group visible={v.zone === 'rim' || all}><Rim spot={want.spot} here={v.zone === 'rim'} /></group>
    <group visible={v.zone === 'room' || all} position={ROOM0} scale={M}>{rooms && <Rooms />}</group>
  </group>
}
