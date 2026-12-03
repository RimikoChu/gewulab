// 第 7 课的器材：立在长廊两边的事件牌、峡谷岩层的小牌、二十四小时走一圈的大钟。长廊坐标，按米。
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Metal, lathe, useSlide } from '@/lab-kit'
import Exhibits from './exhibits'
import { ERA_COL } from './gallery'
import type { V3 } from './geo'
import { FONT, canvas, tex } from './mats'
import { EARTH, ERAS, EVENTS, MEASURED, clockOfDay, secondOfDay, type EKey, type MKey } from './physics'
import { MCOL, MNAME, MAGE } from './scene6'

export const EK = Object.keys(EVENTS) as EKey[]
/** 事件牌立在长廊哪一侧 */
export const SIDE: Record<EKey, number> = { zircon: -1, life: 1, cambrian: -1, dino: 1, sapiens: -1 }
export const EPOS = (k: EKey): V3 => [SIDE[k] * (EVENTS[k].t > 20 ? 1.75 : 1.42), 1.32, -EVENTS[k].t]
export const ROCKS: MKey[] = ['base', 'ashA', 'dyke', 'ashB']
export const CLOCK = { x: 2.3, y: 2.1, z: -5, r: 0.92, sub: 0.36, suby: 0.68, ry: 0.06 }

export function Sign({ name, say, time, col, w = 0.86, up, at, ry = 0, h = 1.1 }: { name: string; say: string; time?: string; col: string; w?: number; up: boolean; at: V3; ry?: number; h?: number }) {
  const t = useSlide(up ? 1 : 0, 0.45), H = w * 0.52, map = useMemo(() => { const W = 640, Q = Math.round(W * 0.52), [c, g] = canvas(W, Q); g.fillStyle = '#f5f2e8'; g.fillRect(0, 0, W, Q); g.fillStyle = col; g.fillRect(0, 0, W, 30); g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillStyle = '#1b2125'; g.font = `800 ${name.length > 6 ? 78 : 92}px ${FONT}`; g.fillText(name, W / 2, time ? 98 : 130); g.font = `600 64px ${FONT}`; g.fillStyle = '#4a545a'; g.fillText(say, W / 2, time ? 184 : 238); if (time) { g.fillStyle = '#b8401a'; g.font = `800 78px ${FONT}`; g.fillText(time, W / 2, 276) } return tex(c) }, [name, say, time, col])
  if (t < 0.01) return null
  return <group position={[at[0], 0, at[2]]} rotation={[(1 - t) * 1.4, ry, 0]}>
    <mesh position-y={h / 2} castShadow><cylinderGeometry args={[0.026, 0.03, h, 20]} /><Metal kind="steel" grain="brushed" /></mesh><mesh position-y={0.01}><cylinderGeometry args={[0.11, 0.12, 0.03, 32]} /><Metal kind="iron" /></mesh>
    <group position={[0, h + H * 0.3, 0.03]} rotation-x={-0.12}><RoundedBox args={[w + 0.05, H + 0.05, 0.035]} radius={0.015} position-z={-0.022} castShadow><meshPhysicalMaterial color="#33454a" roughness={0.4} metalness={0.5} clearcoat={0.3} /></RoundedBox><mesh><planeGeometry args={[w, H]} /><meshBasicMaterial map={map} color="#e6e6e6" toneMapped={false} /></mesh></group>
  </group>
}
const TAU = Math.PI * 2
function face() {
  const N = 1024, R = N / 2, [c, g] = canvas(N, N); g.translate(R, R); g.fillStyle = '#f6f3e9'; g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill()
  const arc = (t0: number, t1: number, col: string) => { const a = (t: number) => secondOfDay(t) / 86400 * TAU - Math.PI / 2; g.beginPath(); g.arc(0, 0, R * 0.96, a(t0), a(t1)); g.arc(0, 0, R * 0.76, a(t1), a(t0), true); g.closePath(); g.fillStyle = col; g.fill() }
  arc(EARTH, ERAS[0].t, ERA_COL.pre); arc(ERAS[0].t, ERAS[1].t, ERA_COL.pal); arc(ERAS[1].t, ERAS[2].t, ERA_COL.mes); arc(ERAS[2].t, 0, ERA_COL.cen)
  for (let h = 0; h < 24; h++) { g.save(); g.rotate(h / 24 * TAU); g.fillStyle = '#20282c'; g.fillRect(-4, -R * 0.75, 8, h % 3 ? 22 : 40); g.restore(); if (h % 3 === 0) { const a = h / 24 * TAU; g.fillStyle = '#20282c'; g.font = `700 66px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(h || 24), Math.sin(a) * R * 0.6, -Math.cos(a) * R * 0.6) } }
  g.fillStyle = '#4c575d'; g.font = `600 46px ${FONT}`; g.fillText('一圈 = 一天', 0, R * 0.26); g.save(); g.translate(0, 0); g.fillStyle = '#fff'; g.font = `700 50px ${FONT}`; g.fillText('前寒武纪', 0, R * 0.865); g.restore(); return tex(c)
}
function subFace() {
  const N = 512, R = N / 2, [c, g] = canvas(N, N); g.translate(R, R); g.fillStyle = '#f6f3e9'; g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill(); const s = 86400 - secondOfDay(EVENTS.sapiens.t); g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R * 0.94, -Math.PI / 2 - s / 60 * TAU, -Math.PI / 2); g.closePath(); g.fillStyle = '#d8401c'; g.fill()
  for (let i = 0; i < 60; i++) { g.save(); g.rotate(i / 60 * TAU); g.fillStyle = '#20282c'; g.fillRect(-2, -R * 0.94, i % 5 ? 3 : 6, i % 5 ? 14 : 28); g.restore() } g.fillStyle = '#20282c'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 52px ${FONT}`; g.fillText('最后', 0, R * 0.22); g.fillText('一分钟', 0, R * 0.5); return tex(c)
}
/** 大钟：一圈 24 小时；下面的小盘是最后一分钟。hour 是指针指着的钟点 */
function Clock({ hour }: { hour: React.RefObject<number> }) {
  const f = useMemo(face, []), s = useMemo(subFace, []), hand = useRef<THREE.Group>(null), sec = useRef<THREE.Group>(null), { r } = CLOCK
  const g = useMemo(() => ({ rim: lathe([[r, -0.12], [r + 0.07, -0.12], [r + 0.1, -0.09], [r + 0.1, 0.06], [r + 0.07, 0.1], [r + 0.02, 0.1], [r, 0.07]], { segs: 96, closed: true }), rim2: lathe([[CLOCK.sub, -0.06], [CLOCK.sub + 0.04, -0.06], [CLOCK.sub + 0.055, -0.03], [CLOCK.sub + 0.055, 0.04], [CLOCK.sub + 0.02, 0.06], [CLOCK.sub, 0.04]], { segs: 72, closed: true }), post: lathe([[0, 0], [0.34, 0], [0.34, 0.06], [0.26, 0.09], [0.2, 0.18], [0.13, 0.24], [0.11, 0.4], [0.11, 1.2], [0, 1.2]], { segs: 48 }) }), [r])
  useFrame(() => { if (hand.current) hand.current.rotation.z = -hour.current / 24 * TAU; if (sec.current) sec.current.rotation.z = -Math.max(0, (hour.current - 23.9) / 0.1) * TAU })
  const green = <meshPhysicalMaterial color="#1f4a44" roughness={0.4} metalness={0.35} clearcoat={0.5} />, dark = <meshPhysicalMaterial color="#15191c" roughness={0.35} clearcoat={0.6} />
  return <group position={[CLOCK.x, 0, CLOCK.z]} rotation-y={CLOCK.ry}>
    <mesh geometry={g.post} castShadow receiveShadow position-z={-0.14}>{green}</mesh>
    <group position={[0, CLOCK.y, 0]}><mesh geometry={g.rim} rotation-x={Math.PI / 2} castShadow>{green}</mesh><mesh position-z={-0.11} rotation-x={Math.PI / 2} castShadow><cylinderGeometry args={[r, r, 0.02, 64]} />{green}</mesh><mesh><circleGeometry args={[r, 96]} /><meshBasicMaterial map={f} color="#dedede" toneMapped={false} /></mesh>
      <group ref={hand} position-z={0.03}><mesh position-y={r * 0.34} castShadow><boxGeometry args={[0.035, r * 0.86, 0.012]} />{dark}</mesh><mesh position-y={r * 0.82}><coneGeometry args={[0.055, 0.14, 4]} />{dark}</mesh><mesh rotation-x={Math.PI / 2}><cylinderGeometry args={[0.07, 0.07, 0.03, 40]} /><Metal kind="brass" /></mesh></group></group>
    <group position={[0, CLOCK.suby, 0.1]}><mesh geometry={g.rim2} rotation-x={Math.PI / 2} castShadow>{green}</mesh><mesh><circleGeometry args={[CLOCK.sub, 72]} /><meshBasicMaterial map={s} color="#dedede" toneMapped={false} /></mesh><group ref={sec} position-z={0.02}><mesh position-y={CLOCK.sub * 0.36}><boxGeometry args={[0.014, CLOCK.sub * 0.9, 0.008]} />{dark}</mesh></group></group>
  </group>
}
/** 钟面上某个时刻的点（长廊坐标） */
export const onClock = (t: number, k = 0.86): V3 => { const a = secondOfDay(t) / 86400 * TAU; return [CLOCK.x + Math.sin(a) * CLOCK.r * k, CLOCK.y + Math.cos(a) * CLOCK.r * k, CLOCK.z + 0.05] }
export default function Scene7({ put, day, rocks, hour, cursor }: { put: EKey[]; day: boolean; rocks: boolean; hour: React.RefObject<number>; cursor: number | null }) {
  const m = useRef<THREE.Mesh>(null); useFrame(s => { if (m.current) m.current.position.y = 0.5 + 0.04 * Math.sin(s.clock.elapsedTime * 3) })
  const dots = useMemo(() => EK.filter(k => k !== 'sapiens').map(k => ({ k, p: onClock(EVENTS[k].t) })), [])
  return <group>
    <Exhibits />
    <Sign name="地球形成" say="约 46 亿年前" time={day ? '0:00' : undefined} col="#8a3a22" w={1.5} h={1.3} up at={[1.7, 0, -EARTH]} /><Sign name="今天" say="从这里往回数" time={day ? '24:00' : undefined} col="#2a7a6c" up at={[1.4, 0, 0.35]} w={0.5} h={0.5} />
    {EK.map(k => <Sign key={k} name={EVENTS[k].name} say={EVENTS[k].say} time={day ? clockOfDay(EVENTS[k].t) : undefined} col={k === 'zircon' || k === 'life' ? ERA_COL.pre : k === 'cambrian' ? ERA_COL.pal : ERA_COL.cen} up={put.includes(k)} at={EPOS(k)} w={EVENTS[k].t < 1 ? 0.56 : EVENTS[k].t > 20 ? 1.5 : 0.86} h={EVENTS[k].t < 1 ? 0.62 : EVENTS[k].t > 20 ? 1.3 : 1.1} />)}
    {ROCKS.map(k => <Sign key={k} name={MNAME[k]} say={MAGE(k)} time={rocks ? clockOfDay(MEASURED[k]) : undefined} col={MCOL[k]} up={rocks} at={[1.4, 0, -MEASURED[k]]} w={k === 'base' ? 1.3 : 0.66} h={k === 'base' ? 1 : 0.46} ry={-0.5} />)}
    <Clock hour={hour} />{day && dots.map(d => <mesh key={d.k} position={d.p}><sphereGeometry args={[0.04, 24, 16]} /><meshBasicMaterial color="#d8401c" toneMapped={false} /></mesh>)}
    {cursor !== null && <group position={[0, 0, -cursor]}><mesh position-y={0.09}><boxGeometry args={[2.1, 0.02, 0.06]} /><meshBasicMaterial color="#ffe27a" toneMapped={false} /></mesh><mesh ref={m} rotation-x={Math.PI}><coneGeometry args={[0.12, 0.28, 24]} /><meshBasicMaterial color="#ffe27a" toneMapped={false} /></mesh></group>}
  </group>
}
