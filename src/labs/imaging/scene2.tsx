// 医学影像 · 第 2 课的三维场景：射线管、躯干体模、平板探测器在一条线上，右边的大屏显示拍出来的片子。片子是按厚度真算出来的（film.tsx）。
import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { Billboard, RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { useSlide, type Label } from '@/lab-kit'
import { crossings, lungSdf, ribPoint, spineSdf, torsoSdf } from './anat'
import { onFilm, onPlate, place, useFilm, type Shot } from './film'
import { Beam, Detector, Monitor, Pole, XTube, txt } from './gear'
import type { V3 } from './kit'
import { canvasTex, glowMat } from './mats'
import { Torso } from './phantom'
import { MAT_NAME, SPOTS, ballPath, type Mat, type Path, type SpotId } from './physics'
import { Room, X } from './world'

export const FY = 11.8, FOCUS: V3 = [-5.2, FY, 0], PLATE = 1.75, SIZE = 4.3, BODY: V3 = [0.2, FY - 2.95, 0], SCR: V3 = [3.0, FY + 0.15, 4.2], SW = 4.4, SROT = -0.7
/** 正位：胸口朝射线管（前后位），背后是探测器；侧位：转 90° */
export const YAW = { pa: -Math.PI / 2, lat: 0 }
/** 小球离前胸壁 depth（cm）：在体模里的位置。挪动时沿着那条射线走，所以正位片上不动 */
const FRONT = 0.97
const ballAt = (depth: number): V3 => { const z = FRONT - depth / 10 - 0.06, w: V3 = [BODY[0] - 0.31, BODY[1] + 3.35, 0.92], k = (BODY[0] - z - FOCUS[0]) / (w[0] - FOCUS[0]); const y = FOCUS[1] + (w[1] - FOCUS[1]) * k; return [w[2] * k, y - BODY[1], z] }
/** 四个点在体模里的位置 */
const rib: V3 = ribPoint(4, -1, 2.4)
const AT: Record<SpotId, (depth: number) => V3> = { A: () => [0.02, 3.95, 0.3], B: () => [-0.78, 2.72, 0.2], C: () => rib, D: () => [0.02, 2.2, -0.6], ball: ballAt }
const SEG_COLOR: Record<Mat, string> = { soft: '#ff9f97', bone: '#fff3cf', lung: '#7cc6ee', air: '#63e6f2' }
export const shotOf = (view: 'pa' | 'lat', depth: number, extra: Partial<Shot> = {}): Shot => ({ focus: FOCUS, plateX: PLATE, size: SIZE, at: BODY, yaw: YAW[view], ball: ballAt(depth), win: view === 'lat' ? [12.6, 4.6] : undefined, ...extra })
export const spotOnFilm = (id: SpotId, view: 'pa' | 'lat', depth: number) => onFilm(place(AT[id](depth), BODY, YAW[view]), shotOf(view, depth), false)

/** 曝光以前屏上的定位框：四角、十字线和两行字，盖在体模的外轮廓上 */
export const SCOUT = 13
export const useScout = (name: string, wide = SCOUT) => useMemo(() => canvasTex(512, 512, g => {
  g.clearRect(0, 0, 512, 512); g.strokeStyle = '#ffd45e'; g.lineWidth = 5; const h = 256 * SIZE / wide; for (const p of [-1, 1]) for (const q of [-1, 1]) { const a = 256 - h * p, b = 256 - h * q; g.beginPath(); g.moveTo(a + 34 * p, b); g.lineTo(a, b); g.lineTo(a, b + 34 * q); g.stroke() }
  g.strokeStyle = 'rgba(255,212,94,0.6)'; g.lineWidth = 2.5; g.setLineDash([9, 9]); g.beginPath(); g.moveTo(256, 256 - h); g.lineTo(256, 256 + h); g.moveTo(256 - h, 256); g.lineTo(256 + h, 256); g.stroke()
  txt(g, `${name} · 定位`, 24, 36, 30, '#e7f6f7', 'left', 700); txt(g, '还没有曝光', 488, 36, 26, '#8fd0d8', 'right')
}), [name, wide])
/** 屏幕上的片子和可以点的标记 */
function Film({ view, depth, on, sel, onSpot, names }: { view: 'pa' | 'lat'; depth: number; on: boolean; sel: SpotId | null; onSpot: (s: SpotId) => void; names: (id: SpotId) => boolean }) {
  const f = useFilm()
  f.shoot(on ? shotOf(view, depth) : shotOf('pa', depth, { ball: null, scout: true, size: SCOUT }), false)
  const ids = (view === 'pa' ? ['A', 'B', 'C', 'D', 'ball'] : ['ball']) as SpotId[], idle = useScout('胸部正位')
  return <Monitor w={SW} h={SW} mat={f.mat} position={SCR} rotation={SROT}>
    {!on && <mesh position-z={0.012}><planeGeometry args={[SW, SW]} /><meshBasicMaterial map={idle} transparent toneMapped={false} /></mesh>}
    {on && f.ready && ids.map(id => { const [u, v] = spotOnFilm(id, view, depth); return <Mark key={id} at={[u * SW, v * SW, 0.03]} on={sel === id} seen={names(id)} onClick={() => onSpot(id)} /> })}
  </Monitor>
}
function Mark({ at, on, seen, onClick }: { at: V3; on: boolean; seen: boolean; onClick: () => void }) {
  const r = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => { if (r.current) r.current.scale.setScalar(on ? 1.15 + 0.1 * Math.sin(clock.elapsedTime * 5) : 1) })
  return <group position={at}>
    <mesh ref={r} renderOrder={4}><ringGeometry args={[0.115, 0.15, 32]} /><meshBasicMaterial color={on ? '#ffe27a' : seen ? '#35c7b3' : '#8fe9ff'} toneMapped={false} transparent depthWrite={false} /></mesh>
    <mesh onClick={(e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); onClick() }} onPointerOver={() => { document.body.style.cursor = 'pointer' }} onPointerOut={() => { document.body.style.cursor = '' }}><circleGeometry args={[0.3, 20]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
  </group>
}
/** 一条射线：从焦点到探测器，体模里的部分按穿过的东西分段染色 */
function RayLine({ id, depth }: { id: SpotId; depth: number }) {
  const g = useMemo(() => {
    const w = place(AT[id](depth), BODY, YAW.pa), end = onPlate(w, shotOf('pa', depth)), a = FOCUS
    const loc = (p: V3): V3 => [p[2] - BODY[2], p[1] - BODY[1], BODY[0] - p[0]]
    const A = loc(a), E = loc(end), body = crossings(torsoSdf, A, E)[0] ?? [0.5, 0.8], lung = id === 'A' || id === 'D' ? [] : crossings(lungSdf, A, E), sp = id === 'D' ? crossings(spineSdf, A, E) : []
    const len = Math.hypot(end[0] - a[0], end[1] - a[1], end[2] - a[2]), at = (w[0] - a[0]) / (end[0] - a[0])
    const cuts: [number, number, Mat][] = []
    if (id === 'C') cuts.push([at - 0.05 / len, at + 0.05 / len, 'bone'])
    if (id === 'ball') cuts.push([at - 0.06 / len, at + 0.06 / len, 'bone'])
    if (sp.length) cuts.push([sp[0][0], Math.max(sp[sp.length - 1][1], sp[0][0] + 0.4 / len), 'bone'])
    if (lung.length) { const l0 = lung[0][0], l1 = lung[lung.length - 1][1]; if (id === 'ball') cuts.push([l0, at - 0.06 / len, 'lung'], [at + 0.06 / len, l1, 'lung']); else cuts.push([l0, l1, 'lung']) }
    cuts.sort((p, q) => p[0] - q[0])
    const segs: [number, number, Mat][] = [[0.12, body[0], 'air']]; let t = body[0]
    for (const c of cuts) { if (c[0] > t) segs.push([t, c[0], 'soft']); segs.push(c); t = c[1] }
    if (t < body[1]) segs.push([t, body[1], 'soft']); segs.push([body[1], 1, 'air'])
    const A3 = new THREE.Vector3(...a), dir = new THREE.Vector3(...end).sub(A3), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize())
    return { q, segs: segs.map(([s, e, m]) => ({ m, l: (e - s) * len, p: A3.clone().addScaledVector(dir, (s + e) / 2) })), end }
  }, [id, depth])
  return <group>
    {g.segs.map((s, i) => <mesh key={i} position={s.p} quaternion={g.q} renderOrder={20}><cylinderGeometry args={[s.m === 'air' ? 0.03 : 0.085, s.m === 'air' ? 0.03 : 0.085, s.l, 12]} /><meshBasicMaterial color={SEG_COLOR[s.m]} depthTest={false} transparent toneMapped={false} /></mesh>)}
    <mesh position={g.end} rotation-y={-Math.PI / 2} renderOrder={20}><circleGeometry args={[0.1, 20]} /><primitive object={glowMat('#ffe27a')} attach="material" /></mesh>
  </group>
}
/** 小球：可以沿射线方向前后拖 */
function Ball({ depth, yaw, sel, onDrag }: { depth: number; yaw: number; sel: boolean; onDrag: (d: number) => void }) {
  const { camera, size } = useThree(), controls = useThree(s => s.controls) as { enabled: boolean } | null, d0 = useRef<{ x: number; d: number } | null>(null)
  const p = ballAt(depth), w = place(p, BODY, yaw)
  useEffect(() => () => { document.body.style.cursor = '' }, [])
  /** 往右拖 1 像素，离前胸壁多几厘米：看“从胸口往里”这个方向在屏幕上朝哪边 */
  const perPx = () => { const f = -(Math.sin(yaw) * camera.matrixWorld.elements[0] + Math.cos(yaw) * camera.matrixWorld.elements[2]); return 10 * unit() / (Math.abs(f) < 0.35 ? 0.35 * (f < 0 ? -1 : 1) : f) }
  const unit = () => 2 * camera.position.distanceTo(new THREE.Vector3(X.two + w[0], w[1], w[2])) * Math.tan((camera as THREE.PerspectiveCamera).fov * Math.PI / 360) / size.height
  return <group position={w}>
    <mesh renderOrder={19}><sphereGeometry args={[0.065, 24, 16]} /><meshBasicMaterial color="#fff6dc" depthTest={false} transparent toneMapped={false} /></mesh>
    <Billboard><mesh renderOrder={19}><ringGeometry args={[0.15, 0.18, 36]} /><meshBasicMaterial color={sel ? '#ffe27a' : '#8fe9ff'} depthTest={false} transparent toneMapped={false} /></mesh></Billboard>
    <mesh onPointerDown={e => { e.stopPropagation(); (e.target as Element).setPointerCapture(e.pointerId); d0.current = { x: e.nativeEvent.clientX, d: depth }; if (controls) controls.enabled = false }}
      onPointerMove={e => { if (d0.current) onDrag(d0.current.d + (e.nativeEvent.clientX - d0.current.x) * perPx()) }} onPointerUp={() => { d0.current = null; if (controls) controls.enabled = true }}
      onPointerOver={() => { document.body.style.cursor = 'ew-resize' }} onPointerOut={() => { document.body.style.cursor = '' }}><sphereGeometry args={[0.32, 12, 8]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
  </group>
}

export interface Look2 { view: 'pa' | 'lat'; fire: boolean; film: 'pa' | 'lat' | null; sel: SpotId | null; depth: number; seen: SpotId[]; onSpot: (s: SpotId) => void; onDrag: (d: number) => void }
export default function Scene2({ view, fire, film, sel, depth, seen, onSpot, onDrag }: Look2) {
  const yaw = useSlide(YAW[view], 1.1), k = useSlide(fire ? 1 : 0, 4), turned = Math.abs(yaw - YAW[view]) < 0.01
  const path: Path = sel ? (sel === 'ball' ? ballPath(depth) : SPOTS[sel].path) : []
  const sc = (u: number, v: number): V3 => [X.two + SCR[0] + u * SW * Math.cos(SROT), SCR[1] + v * SW, SCR[2] - u * SW * Math.sin(SROT) + 0.05]
  const lat = film === 'lat' && turned, [bu, bv] = spotOnFilm('ball', 'lat', depth)
  const spots = film === 'pa' ? (['A', 'B', 'C', 'D', 'ball'] as SpotId[]) : []
  const labels: Label[] = [
    ...spots.map((id): Label => { const [u, v] = spotOnFilm(id, 'pa', depth); return { id: `s${id}`, at: sc(u, v + (id === 'B' ? -0.052 : 0.052)), ax: 0.5, className: `scene-name ${id === 'B' ? '' : '-translate-y-full'} ${sel === id ? 'font-bold' : ''}`, style: { opacity: 1 }, children: id === 'ball' ? '小球' : <>{id}<span className="max-lg:hidden"> {SPOTS[id].name}</span></> } }),
    ...(lat ? [{ id: 'lat', at: sc(bu, bv - 0.06), ax: 0.5, className: 'scene-tag key', children: <><small>离前胸壁</small>{depth.toFixed(0)} cm</> } as Label] : []),
    ...(sel && path.length && film === 'pa' ? [{ id: 'sum', at: [X.two + 0.1, FY + 2.75, 1], ax: 0.5, className: 'scene-tag -translate-y-full', children: <>{path.map(([m, d]) => `${MAT_NAME[m]} ${+d.toFixed(1)}`).join(' → ')}<small className="ml-1">cm</small></> } as Label] : []),
    { id: 'nT', at: [X.two + FOCUS[0] + 0.4, FY + 1.5, 0.8], ax: 0.5, name: true, className: 'scene-name max-lg:!hidden -translate-y-1/2', children: 'X 射线管' },
    { id: 'nB', at: [X.two + BODY[0], FY - 3.1, 1.2], ax: 0.5, name: true, className: 'scene-name max-lg:!hidden -translate-y-1/2', children: '躯干体模（教学用）' },
    { id: 'nF', at: [X.two + SCR[0], SCR[1] + SW / 2 + 0.35, SCR[2]], ax: 0.5, name: true, className: 'scene-name max-lg:!hidden -translate-y-full', children: '片子：黑是透过得多，白是挡得多' },
  ]
  return <Room at="two" labels={labels}>
    <group position={[X.two, 0, 0]}>
      <XTube position={FOCUS} hang={14.4} on={fire ? 1 : 0} />
      <Beam x0={FOCUS[0] + 2.1} x1={PLATE} y={FY} a={[0.68, 0.68]} b={[SIZE / 2, SIZE / 2]} opacity={0.05 + 0.2 * k} />
      <Torso position={BODY} yaw={yaw} look={{ organs: ['heart', 'liver', 'cyst'] }} />
      <Ball depth={depth} yaw={yaw} sel={sel === 'ball'} onDrag={onDrag} />
      {sel && film === 'pa' && view === 'pa' && turned && <RayLine id={sel} depth={depth} />}
      {/* 转台 */}
      <mesh position={[BODY[0], (BODY[1] - 0.95) / 2, 0]} castShadow receiveShadow><cylinderGeometry args={[1.05, 1.25, BODY[1] - 0.95, 48]} /><meshPhysicalMaterial color="#c9d1cf" roughness={0.4} clearcoat={0.4} /></mesh>
      <mesh position={[BODY[0], BODY[1] - 1.15, 0]} castShadow><cylinderGeometry args={[1.9, 1.9, 0.22, 56]} /><meshStandardMaterial color="#55636a" roughness={0.4} metalness={0.5} /></mesh>
      <Detector position={[PLATE, FY, 0]} column={19} size={SIZE} />
      <Film view={film ?? 'pa'} depth={depth} on={!!film} sel={sel} onSpot={onSpot} names={id => seen.includes(id)} />
      <Pole x={SCR[0] + 0.45} z={SCR[2] - 0.85} h={FY} />
      <RoundedBox args={[1.2, 1.2, 0.5]} radius={0.1} position={[SCR[0] + 0.3, SCR[1], SCR[2] - 0.55]} rotation-y={SROT}><meshStandardMaterial color="#3a444a" /></RoundedBox>
    </group>
  </Room>
}
