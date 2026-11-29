// 卫星定位 · 第 5 课的三维场景：太空远景。地球在自转，一颗卫星沿选中的轨道转（轨道大小压缩了，卫星画大了，示意），
// 卫星到地心的连线和地面的交点就是星下点（轨迹画在右侧面板的世界地图上）。点亮星座时三种轨道的 30 颗卫星一起出现。
import { useMemo } from 'react'
import * as THREE from 'three'
import { LabStage, type Label } from '@/lab-kit'
import { NavSat } from './craft'
import { Beam, Circle3, Dot, ecef } from './earth'
import { OMEGA_E, ORBITS, constellation, groundTrack, inertial, orbitNormal, type Orbit, type OrbitKey } from './physics'
import { KM, RE, SPACE, ST, type Want } from './world'
import { R } from './physics'
import { ecefDir } from './scene3'

export const VIEW5: [number, number] = [-2.25, 0.95]
const TARGET = ST.earth.clone().add(new THREE.Vector3(0, -2, 0))
const SPAN: [number, number] = [74, 64]
const ALL_SPAN: [number, number] = [80, 70]
/** 画面上的轨道半径：按 (r / R)^0.6 压缩了（示意），地球才不至于小得看不清；面板上的数都是真实的 */
const dispR = (r: number) => RE * Math.pow(r / R, 0.6)

/** 惯性空间里卫星的位置 → 世界坐标 */
const satPos = (o: Orbit, t: number) => ecef(inertial(o, t), KM).setLength(dispR(o.r)).add(ST.earth)

export default function Scene5({ kind, t, all }: { kind: OrbitKey; t: number; all: boolean }) {
  const E = ST.earth, O = ORBITS[kind], o = O.orbit
  const spin = OMEGA_E * t
  const sat = satPos(o, t), sub = sat.clone().sub(E).setLength(RE * 1.005).add(E)
  const g = groundTrack(o, t)
  const fleet = useMemo(() => constellation(), [])
  const labels: Label[] = all ? [] : [
    { id: 'sat', at: [sat.x + 3, sat.y + 2, sat.z], className: 'scene-name -translate-y-1/2', children: `${O.full}的卫星` },
    { id: 'sub', at: [sub.x + 1.2, sub.y, sub.z], className: 'scene-tag -translate-y-1/2', children: <><small>星下点</small>{g.lat > -0.5 ? '北纬' : '南纬'} {Math.abs(g.lat).toFixed(0)}°，{g.lon >= 0 ? '东经' : '西经'} {Math.abs(g.lon).toFixed(0)}°</> },
  ]
  labels.push({ id: 'note', at: [E.x, E.y - RE - 1.5, E.z], ax: 0.5, className: 'scene-name', children: '轨道大小压缩了，卫星画大了（示意）' })
  const want: Want = { space: true, spin }
  const n = new THREE.Vector3(...ecefDir(orbitNormal(o)))
  return (
    <LabStage<Want> labels={labels} target={TARGET} span={all ? ALL_SPAN : SPAN} view={VIEW5} {...SPACE} world={want}>
      {!all && <Circle3 center={E} normal={n} r={dispR(o.r)} color={O.color} width={0.18} opacity={0.85} />}
      {!all && <group position={sat} onUpdate={gr => gr.lookAt(E)}><group scale={0.45}><NavSat /></group></group>}
      {!all && <Beam a={sat} b={sub} r={0.07} color={O.color} opacity={0.7} />}
      {!all && <Dot at={sub} size={2.2} color={O.color} front />}
      {all && fleet.map((f, i) => <Dot key={i} at={satPos(f.orbit, t)} size={2.4} color={ORBITS[f.kind].color} />)}
      {all && fleet.filter((f, i) => f.kind !== 'meo' || i % 8 === 0).map((f, i) => <Circle3 key={i} center={E} normal={new THREE.Vector3(...ecefDir(orbitNormal(f.orbit)))} r={dispR(f.orbit.r)} color={ORBITS[f.kind].color} width={0.1} opacity={0.45} />)}
    </LabStage>
  )
}
