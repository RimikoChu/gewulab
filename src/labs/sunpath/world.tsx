// 昼夜长短和正午太阳高度实验室的大场景：一座住宅小区（正南正北布置，+x 东、−z 北，1 m 画成 1 个单位）。
// 中心广场上一只大地球仪和西边的太阳灯；广场南边一根立杆和圭表；东边小区南部一前一后两栋 18 层住宅，后楼楼顶一台太阳能热水器、一层东头剖开一间客厅。
// 整个实验室只有这一个世界，换课时画布不重建，镜头飞过去。各课的机位写在 SPOT 里。
import { useMemo } from 'react'
import * as THREE from 'three'
import { Metal, Painted, mergeParts, type Part } from '@/lab-kit'
import { GLOBE, Globe, type GlobeWant } from './globe'
import { GNO, Gnomon } from './gnomon'
import { Heater, PANEL } from './heater'
import { BLD, Building, Ground, Hedge, StreetLamp, Tree } from './town'

type V3 = [number, number, number]
/** 前楼的中心；前楼北墙到后楼南墙的距离就是楼间距 */
export const FRONT: V3 = [120, 0, 60]
export const FRONT_N = FRONT[2] - BLD.dep / 2
/** 后楼在楼间距为 gap 时的中心 */
export const rearAt = (gap: number): V3 => [FRONT[0], 0, FRONT_N - gap - BLD.dep / 2]
/** 后楼楼顶上热水器的位置（相对后楼中心） */
export const HEATER: V3 = [BLD.len / 2 - 4.5, BLD.h, 1.2]
/** 热水器铰轴在场景里的位置（楼间距为 gap 时） */
export const hingeAt = (gap: number): V3 => { const r = rearAt(gap); return [r[0] + HEATER[0], HEATER[1] + 0.12 + PANEL.hinge, r[2] + HEATER[2] + 0.9] }
/** 默认的楼间距：上海冬至正午刚好不挡 */
export const GAP0 = 75.5

/** 这一课对整个世界的要求 */
export interface Want {
  globe?: GlobeWant
  /** 楼间距（m） */ gap?: number
  /** 集热板的倾角（度） */ tilt?: number
}

/** 远处的别的楼和近处的配景：树、绿篱、路灯、长椅、单元门前的停车位 */
function Props() {
  const benches = useMemo(() => {
    const P: Part[] = []
    for (const a of [0.6, 1.4, 2.5, 3.6, 4.6, 5.5]) {
      const x = Math.cos(a) * 11.5, z = Math.sin(a) * 11.5, r = -a + Math.PI / 2
      const c = Math.cos(r), s = Math.sin(r), at = (dx: number, dz: number): V3 => [x + dx * c + dz * s, 0, z - dx * s + dz * c]
      for (const k of [-0.12, 0, 0.12]) { const p = at(0, k); P.push({ p: [p[0], 0.45, p[2]], s: [1.8, 0.05, 0.1], c: '#9a7652', r: [0, r, 0] }) }
      for (const dx of [-0.75, 0.75]) { const p = at(dx, 0); P.push({ p: [p[0], 0.22, p[2]], s: [0.07, 0.44, 0.42], c: '#3b3f43', r: [0, r, 0] }) }
    }
    return mergeParts(P)
  }, [])
  const trees: [V3, number, number][] = [
    [[-20, 0, 6], 1, 1.1], [[-38, 0, 24], 1, 1], [[-36, 0, 62], 2, 1.05], [[36, 0, 66], 0, 1.1], [[40, 0, 22], 1, 0.9],
    [[-34, 0, -44], 2, 1], [[30, 0, -48], 0, 1.05], [[48, 0, 12], 1, 1], [[48, 0, -12], 2, 0.95], [[74, 0, 85], 0, 1.1], [[90, 0, 85], 1, 1], [[150, 0, 85], 2, 1.05], [[170, 0, 85], 0, 1],
    [[78, 0, -40], 1, 1.1], [[78, 0, -90], 2, 1], [[166, 0, -20], 0, 1], [[166, 0, -70], 1, 1.05], [[-40, 0, -40], 2, 1.1], [[-44, 0, 80], 0, 1], [[30, 0, 110], 1, 1.05], [[-20, 0, 110], 2, 1],
  ]
  return <group>
    <mesh geometry={benches} castShadow receiveShadow><Painted rough={0.7} metal={0.1} /></mesh>
    {trees.map(([p, k, s], i) => <Tree key={i} at={p} k={k} s={s} />)}
    <Hedge at={[-6, 0, 15.5]} len={7} /><Hedge at={[6, 0, 15.5]} len={7} />
    <Hedge at={[FRONT[0], 0, FRONT[2] + BLD.dep / 2 + 6]} len={56} />
    {[[-16, 0, -6], [16, 0, 4], [60 - 5, 0, 30], [60 - 5, 0, -30], [60 - 5, 0, -90]].map((p, i) => <StreetLamp key={i} at={p as V3} />)}
    {/* 远处的楼：小区里别的几栋和更远的一圈 */}
    {([[-130, 0, -40], [-120, 0, 175], [-40, 0, -180], [70, 0, -200], [-60, 0, 160], [260, 0, 180], [-260, 0, -160], [-280, 0, 120]] as V3[]).map((p, i) => <Building key={i} at={p} />)}
  </group>
}

/** 后楼地基两侧的距离标线：从前楼北墙往北，每 5 m 一格，每 25 m 一条长线 */
function GapMarks() {
  const g = useMemo(() => {
    const P: Part[] = [], x0 = FRONT[0] + BLD.len / 2 + 3
    P.push({ p: [x0, 0.03, FRONT_N - 80], s: [0.25, 0.02, 160], c: '#f1efe6' })
    for (let d = 0; d <= 160; d += 5) P.push({ p: [x0 - (d % 25 === 0 ? 1.2 : 0.7), 0.03, FRONT_N - d], s: [d % 25 === 0 ? 2.6 : 1.4, 0.02, d % 25 === 0 ? 0.3 : 0.18], c: '#f1efe6' })
    // 后楼能挪动的那块空地：浅色的铺地，两条导轨样的白线
    P.push({ p: [FRONT[0], 0.012, FRONT_N - 80], s: [BLD.len + 6, 0.01, 160], c: '#b9b4a8' })
    for (const x of [-BLD.len / 2 - 1.5, BLD.len / 2 + 1.5]) P.push({ p: [FRONT[0] + x, 0.025, FRONT_N - 80], s: [0.18, 0.02, 160], c: '#e8e6df' })
    return mergeParts(P)
  }, [])
  return <mesh geometry={g} receiveShadow><Painted rough={0.9} metal={0} /></mesh>
}

export function World({ want = {} }: { want?: Want }) {
  const rear = rearAt(want.gap ?? GAP0)
  return (
    <group>
      <Ground />
      <Props />
      <Globe want={want.globe ?? { N: 173, beam: true }} />
      <Gnomon />
      <GapMarks />
      <Building at={FRONT} />
      <Building at={rear} cut />
      <group position={[rear[0] + HEATER[0], HEATER[1], rear[2] + HEATER[2]]}>
        <mesh position-y={0.06} receiveShadow><boxGeometry args={[3.2, 0.12, 3.4]} /><meshStandardMaterial color="#9b958a" roughness={0.9} /></mesh>
        <group position={[0, 0.12, 0.9]}><Heater tilt={want.tilt ?? 31} /></group>
        {/* 屋面上的一根保温水管，从热水器通到楼梯间 */}
        <mesh position={[-6, 0.2, -1.4]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.06, 0.06, 9, 12]} /><Metal kind="aluminum" /></mesh>
      </group>
    </group>
  )
}

/** 机位：看向哪、装进多宽多高、从哪个方向看 */
const spot = (t: V3, w: number, h: number, view: [number, number]) => ({ target: new THREE.Vector3(...t), span: [w, h] as [number, number], view })
const G: V3 = [GLOBE.x, GLOBE.y, GLOBE.z]
export const SPOT = {
  globeSide: spot([G[0] - 2.75, G[1] - 0.1, G[2]], 8.8, 4.4, [-0.12, 0.06]),
  globeTop: spot([G[0] - 0.25, G[1] + 0.1, G[2]], 5.0, 4.5, [-0.55, 0.6]),
  globeSouth: spot([G[0] - 0.4, G[1] - 0.35, G[2]], 4.8, 3.9, [-1.12, 0.03]),
  globeFar: spot([G[0] - 0.3, G[1] + 0.1, G[2]], 5.0, 4.4, [-0.5, 0.36]),
  pole: spot([GNO.x, 0.95, GNO.z - 1.25], 4.2, 2.4, [Math.PI / 2 + 0.1, 0.2]),
  poleFar: spot([GNO.x, 1.0, GNO.z - 3.9], 8.8, 3.4, [Math.PI / 2 + 0.1, 0.2]),
  towers: spot([FRONT[0], 26, FRONT_N - 60], 205, 74, [Math.PI / 2, 0.035]),
  roof: (gap: number) => { const r = rearAt(gap); return spot([r[0] + HEATER[0] + 0.3, HEATER[1] + 0.95, r[2] + HEATER[2] + 0.5], 5.0, 3.3, [Math.PI / 2 - 0.42, 0.36]) },
  sky: spot([GNO.x, 2.6, GNO.z + 2], 20, 10, [Math.PI, 0.3]),
  room: (gap: number) => { const r = rearAt(gap); return spot([r[0] + BLD.len / 2, 2.15, r[2] + BLD.dep / 2 - 2.3], 5.2, 2.6, [Math.PI / 2 + 0.02, 0.05]) },
  overview: spot([70, 10, 10], 260, 120, [-0.62, 0.42]),
}
/** 远景的雾：看楼、看小区时推远 */
export const FAR = { fog: [500, 1500] as [number, number] }
export const NEAR = { fog: [120, 900] as [number, number] }
