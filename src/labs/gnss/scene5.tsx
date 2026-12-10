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
import { GrabRing, useFaceDrag, useOnce } from './drag'
import { SIDEREAL, periodOf } from './physics'

export const VIEW5: [number, number] = [-2.25, 0.95]
const TARGET = ST.earth.clone().add(new THREE.Vector3(0, -2, 0))
const SPAN: [number, number] = [74, 64]
const ALL_SPAN: [number, number] = [80, 70]
/** 画面上的轨道半径：按 (r / R)^0.6 压缩了（示意），地球才不至于小得看不清；面板上的数都是真实的 */
const dispR = (r: number) => RE * Math.pow(r / R, 0.6)

/** 那句“示意”的说明放在轨道外面、朝着镜头的一侧，不压在地球上 */
const NOTE_R = -(dispR(42164) + 4)

/** 惯性空间里卫星的位置 → 世界坐标 */
const satPos = (o: Orbit, t: number) => ecef(inertial(o, t), KM).setLength(dispR(o.r)).add(ST.earth)

/** 卫星可以沿轨道拖：指针落在轨道面上的方向定出卫星转到了哪儿，换算成时刻（0 到一个恒星日，拖过一圈接着往下数） */
function DragSat({ o, t, color, busy, onScrub, onStart, onEnd }: { o: Orbit; t: number; color: string; busy: boolean; onScrub: (t: number) => void; onStart: () => void; onEnd: () => void }) {
  const E = ST.earth, sat = satPos(o, t)
  const frame = useMemo(() => {
    const n = new THREE.Vector3(...ecefDir(orbitNormal(o))).normalize()
    const u = satPos(o, 0).sub(E).normalize(), v = n.clone().cross(u).normalize()
    // 卫星是顺着 v 走还是逆着走
    if (satPos(o, periodOf(o) / 40).sub(E).dot(v) < 0) v.negate()
    return { n, u, v, q: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n) }
  }, [o, E])
  const grab = useFaceDrag(E, frame.n, p => {
    const d = p.clone().sub(E), T = periodOf(o)
    let a = Math.atan2(d.dot(frame.v), d.dot(frame.u)); if (a < 0) a += 2 * Math.PI
    // 同一个方向对应好几个时刻（每圈一个）：取离现在最近的那个
    let best = t, gap = Infinity
    for (let k = -1; k <= Math.ceil(SIDEREAL / T) + 1; k++) { const c = (a / (2 * Math.PI) + k) * T; if (Math.abs(c - t) < gap) { gap = Math.abs(c - t); best = c } }
    onScrub(Math.min(SIDEREAL, Math.max(0, best)))
  }, onStart, onEnd)
  return (
    <group position={sat}>
      <group onUpdate={gr => gr.lookAt(E)}><group scale={0.45}><NavSat /></group></group>
      {!busy && <group quaternion={frame.q}><GrabRing r={2.6} color={color} /></group>}
      {!busy && <mesh {...grab}><sphereGeometry args={[3.2, 16, 12]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>}
    </group>
  )
}

export default function Scene5({ kind, t, all, busy, dragging, onScrub, onDragStart, onDragEnd }: { kind: OrbitKey; t: number; all: boolean; busy: boolean; dragging: boolean; onScrub: (t: number) => void; onDragStart: () => void; onDragEnd: () => void }) {
  const [tip, used] = useOnce('gewu:gnss:5:drag')
  const E = ST.earth, O = ORBITS[kind], o = O.orbit
  const spin = OMEGA_E * t
  const sat = satPos(o, t), sub = sat.clone().sub(E).setLength(RE * 1.005).add(E)
  const g = groundTrack(o, t)
  const fleet = useMemo(() => constellation(), [])
  const labels: Label[] = all ? [] : [
    { id: 'sat', at: [sat.x + 3, sat.y + 2, sat.z], className: 'scene-name -translate-y-1/2', style: { opacity: tip && !busy && !dragging ? 0 : 1 }, children: `${O.full}的卫星` },
    { id: 'sub', at: [sub.x + 1.2, sub.y, sub.z], className: 'scene-tag -translate-y-1/2', children: <><small>星下点</small>{g.lat > -0.5 ? '北纬' : '南纬'} {Math.abs(g.lat).toFixed(0)}°，{g.lon >= 0 ? '东经' : '西经'} {Math.abs(g.lon).toFixed(0)}°</> },
  ]
  if (!all && tip && !busy && !dragging) labels.push({ id: 'tip', at: [sat.x, sat.y + 4.5, sat.z], ax: 0.5, className: 'scene-tag key -translate-y-full', children: '按住卫星，沿轨道拖' })
  labels.push({ id: 'note', at: [E.x + Math.sin(VIEW5[0]) * NOTE_R, E.y, E.z + Math.cos(VIEW5[0]) * NOTE_R], ax: 0.5, className: 'scene-name', children: '轨道大小压缩了，卫星画大了（示意）' })
  const want: Want = { space: true, spin }
  const n = new THREE.Vector3(...ecefDir(orbitNormal(o)))
  return (
    <LabStage<Want> labels={labels} target={TARGET} span={all ? ALL_SPAN : SPAN} view={VIEW5} {...SPACE} world={want}>
      {!all && <Circle3 center={E} normal={n} r={dispR(o.r)} color={O.color} width={0.18} opacity={0.85} />}
      {!all && <DragSat o={o} t={t} color={O.color} busy={busy} onScrub={onScrub} onStart={() => { used(); onDragStart() }} onEnd={onDragEnd} />}
      {!all && <Beam a={sat} b={sub} r={0.07} color={O.color} opacity={0.7} />}
      {!all && <Dot at={sub} size={2.2} color={O.color} front />}
      {all && fleet.map((f, i) => <Dot key={i} at={satPos(f.orbit, t)} size={2.4} color={ORBITS[f.kind].color} />)}
      {all && fleet.filter((f, i) => f.kind !== 'meo' || i % 8 === 0).map((f, i) => <Circle3 key={i} center={E} normal={new THREE.Vector3(...ecefDir(orbitNormal(f.orbit)))} r={dispR(f.orbit.r)} color={ORBITS[f.kind].color} width={0.1} opacity={0.45} />)}
    </LabStage>
  )
}
