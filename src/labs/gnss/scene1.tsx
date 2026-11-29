// 卫星定位 · 第 1 课的三维场景：天线场上那部三米高的手机，头顶一颗导航卫星（高度压缩了，示意），天边另一颗。
// 发信号时一圈圈淡黄色的波阵面从卫星扩开，落到手机上，手机屏幕亮一下。右边竖着一条从地面到卫星的缩尺。
import * as THREE from 'three'
import { LabStage, type Label } from '@/lab-kit'
import { NavSat } from './craft'
import { Dot, Seg, Shell } from './earth'
import { Phone, Plinth, type Screen } from './parts'
import { MEO_H, SKY, type SkyKey } from './physics'
import { GROUND, ST } from './world'

const P0 = ST.ant
export const VIEW1: [number, number] = [0.45, 0.17]
const RIGHT = new THREE.Vector3(Math.cos(VIEW1[0]), 0, -Math.sin(VIEW1[0])), BACK = new THREE.Vector3(-Math.sin(VIEW1[0]), 0, -Math.cos(VIEW1[0]))
/** 手机顶上的天线（接收信号的地方） */
export const ANT1 = P0.clone().add(new THREE.Vector3(0, 3.24, 0))
/** 头顶那颗卫星画在 10 m 高处（21528 km 压缩成 10 m）；天边那颗按同样的比例放在 12.6 m 外、几乎平着 */
const TOP_H = 8.6
export const SAT1: Record<SkyKey, THREE.Vector3> = {
  top: P0.clone().add(new THREE.Vector3(0, TOP_H, 0)),
  low: ANT1.clone().addScaledVector(RIGHT.clone().multiplyScalar(0.55).add(BACK.clone().multiplyScalar(0.83)).normalize(), TOP_H * 27162 / MEO_H).add(new THREE.Vector3(0, 1.4, 0)),
}
const RULER = P0.clone().addScaledVector(RIGHT, 2.6)
const TARGET = P0.clone().add(new THREE.Vector3(0.9, 4.75, 0))
const SPAN: [number, number] = [9, 10.6]
const PART_TARGET = P0.clone().add(new THREE.Vector3(-3, 6.5, -6))
const PART_SPAN: [number, number] = [26, 19]
const DISH = new THREE.Vector3(-6, 0, -58)

/** 缩尺：一根细杆，每隔一段一个刻度，底下是 0，顶上是 21528 km */
function Ruler() {
  return (
    <group position={RULER}>
      <mesh position-y={TOP_H / 2}><boxGeometry args={[0.06, TOP_H, 0.06]} /><meshBasicMaterial color="#f2f0e6" toneMapped={false} /></mesh>
      {Array.from({ length: 8 }, (_, i) => <mesh key={i} position={[0.12, i * TOP_H / 7, 0]}><boxGeometry args={[i % 7 === 0 ? 0.4 : 0.22, 0.04, 0.04]} /><meshBasicMaterial color="#f2f0e6" toneMapped={false} /></mesh>)}
    </group>
  )
}

export default function Scene1({ sky, p, flying, arrived, screen, ms, parts, delta, zoom }: {
  sky: SkyKey; p: number; flying: boolean; arrived: boolean; screen: Screen; ms: string; parts: number; delta: string | null; zoom: [string, string, string]
}) {
  const sat = SAT1[sky], dist = sat.distanceTo(ANT1)
  const front = sat.clone().lerp(ANT1, p)
  const show = parts > 0
  const labels: Label[] = [
    { id: 'top', at: [RULER.x + 0.3, TOP_H, RULER.z], className: 'scene-tag -translate-y-1/2', children: <><small>卫星高度</small>{MEO_H.toLocaleString()} km</> },
    { id: 'zero', at: [RULER.x + 0.3, 0.1, RULER.z], className: 'scene-name -translate-y-full', children: '地面 0 km（缩尺，示意）' },
    { id: 'nSat', at: [sat.x + 2.6, sat.y + 0.6, sat.z], name: true, className: 'scene-name -translate-y-1/2', children: `${SKY[sky].name}的导航卫星` },
    { id: 'nPhone', at: [P0.x - 1.2, 0.6, P0.z], ax: 1, name: true, className: 'scene-name -translate-y-1/2', children: '手机（放大到 3 m）' },
    { id: 'clock', at: [front.x + 0.5, front.y, front.z], className: 'scene-tag -translate-y-1/2 transition-opacity', style: { opacity: flying ? 1 : 0 }, children: <><small>已走</small>{ms} ms</> },
    // 屏幕的放大窗：发出、收到两个时刻和中间的差
    { id: 'zoom', at: [P0.x - 1.3, 2.6, P0.z], ax: 1, className: 'scene-tag -translate-y-1/2 transition-opacity', style: { opacity: parts ? 0 : 1 }, children: <div className="flex flex-col gap-0.5 py-1 text-left leading-tight"><span><small>发出</small>{zoom[0]}</span><span><small>收到</small>{zoom[1]}</span><span><small>时间差</small><b className="text-[#0b8277]">{zoom[2]}</b></span></div> },
    { id: 'delta', at: [P0.x + 1.0, 3.6, P0.z], className: 'scene-tag -translate-y-full transition-opacity', style: { opacity: delta && arrived && !parts ? 1 : 0 }, children: <>距离<span className="delta" style={{ background: '#ffb4a8', color: '#5a1408' }}>{delta ?? ''}</span></> },
    { id: 'pSat', at: [SAT1.top.x - 2.8, SAT1.top.y + 0.4, SAT1.top.z], ax: 1, className: 'scene-tag key -translate-y-1/2 transition-opacity', style: { opacity: parts >= 1 ? 1 : 0 }, children: <><small>空间部分</small>导航卫星</> },
    { id: 'pDish', at: [DISH.x, 9.5, DISH.z], ax: 0.5, className: 'scene-tag key -translate-y-full transition-opacity', style: { opacity: parts >= 2 ? 1 : 0 }, children: <><small>地面控制部分</small>地面站</> },
    { id: 'pPhone', at: [P0.x + 0.9, 3.4, P0.z], className: 'scene-tag key -translate-y-1/2 transition-opacity', style: { opacity: parts >= 3 ? 1 : 0 }, children: <><small>用户部分</small>手机</> },
  ]
  // 三道波阵面：前后错开一点
  const waves = flying ? [0, 1.1, 2.2].map(k => Math.max(0, p * dist - k)) : []
  return (
    <LabStage labels={labels} target={show ? PART_TARGET : TARGET} span={show ? PART_SPAN : SPAN} view={VIEW1} {...GROUND}>
      <group position={P0}>
        <Plinth />
        <group position-y={0.24} rotation-y={VIEW1[0]}><Phone screen={screen} /></group>
      </group>
      {(['top', 'low'] as SkyKey[]).map(k => (
        <group key={k} position={SAT1[k]} visible={k === sky || show} onUpdate={g => g.lookAt(ANT1)}>
          <group scale={0.3}><NavSat glow={k === sky && flying && p < 0.15 ? 1 - p / 0.15 : 0} /></group>
        </group>
      ))}
      <Ruler />
      {waves.map((r, i) => <Shell key={i} at={sat} r={r} color="#ffe9a8" opacity={0.5 - i * 0.13} grid={0} />)}
      {(flying || arrived) && <Seg a={sat} b={ANT1} color="#ffe9a8" opacity={0.75} dash={0.35} />}
      {flying && <Dot at={front} size={0.9} color="#ffe9a8" />}
      {arrived && <Dot at={ANT1} size={1.4} color="#ffe9a8" opacity={0.9} />}
      {parts >= 2 && <Dot at={DISH.clone().add(new THREE.Vector3(0, 8.5, 0))} size={2.4} color="#7fe3d4" opacity={0.8} />}
      {parts >= 1 && <Dot at={SAT1.top} size={3} color="#7fe3d4" opacity={0.6} />}
      {parts >= 3 && <Dot at={ANT1} size={2.2} color="#7fe3d4" opacity={0.7} />}
    </LabStage>
  )
}
