// 卫星定位 · 第 7 课的三维场景：山下小镇的广场、窄街、镇外的深谷。手机立在地上，天上的卫星画成一圈发亮的点（离手机 70 m，示意）：
// 看得见的连一条亮线，被楼或岩壁挡住的变灰。地上两条 10 m 宽的误差带斜交成菱形，50 次定位的点落在里面（透过楼也看得见）。
import { useMemo } from 'react'
import * as THREE from 'three'
import { LabStage, type Label } from '@/lab-kit'
import { Beam, Dot, Seg } from './earth'
import { Phone, Plinth, type Screen } from './parts'
import { BAND, PLACES, SKY_SATS, VISIBLE, errorDiamond, fixes, type PlaceKey, type V2 } from './physics'
import { CANYON, CANYON_W, GROUND, ST, STREET, STREET_W } from './world'
import { useOnce, usePlaneDrag } from './drag'

export const SPOT7: Record<PlaceKey, THREE.Vector3> = { plaza: ST.town.clone().add(new THREE.Vector3(-8, 0, 4)), street: STREET.clone(), canyon: CANYON.clone() }
const VIEWS: Record<PlaceKey, { off: THREE.Vector3; span: [number, number]; view: [number, number] }> = {
  plaza: { off: new THREE.Vector3(2, 7, 0), span: [46, 28], view: [0.75, 0.36] },
  street: { off: new THREE.Vector3(0, 12, -6), span: [56, 58], view: [0, 0.6] },
  canyon: { off: new THREE.Vector3(0, 20, -10), span: [126, 96], view: [0, 0.62] },
}
const SKY_R = 70
const ANT = 3.0
const skyDir = ([az, el]: [number, number]) => { const a = az * Math.PI / 180, e = el * Math.PI / 180; return new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)) }

/** 两条误差带：长对角线沿 x（横过街），与 x 轴各成 ±θ/2 */
function Bands({ deg, at, shift }: { deg: number; at: THREE.Vector3; shift: number }) {
  const h = deg * Math.PI / 360, len = 160
  const mat = (c: string) => <meshBasicMaterial color={c} transparent opacity={0.22} depthTest={false} depthWrite={false} toneMapped={false} side={THREE.DoubleSide} />
  const d = errorDiamond(BAND, deg)
  const outline = useMemo(() => new THREE.BufferGeometry().setFromPoints([[d.long / 2, 0], [0, -d.short / 2], [-d.long / 2, 0], [0, d.short / 2], [d.long / 2, 0]].map(([x, z]) => new THREE.Vector3(x, 0, z))), [d.long, d.short])
  return (
    <group position={[at.x + shift, at.y + 0.3, at.z]}>
      {[h, -h].map((r, i) => <mesh key={i} rotation={[-Math.PI / 2, 0, r]} renderOrder={30}><planeGeometry args={[len, BAND]} />{mat(i ? '#8fb6ff' : '#7fe3d4')}</mesh>)}
      <lineLoop geometry={outline} renderOrder={31}><lineBasicMaterial color="#ffe9a8" depthTest={false} toneMapped={false} /></lineLoop>
    </group>
  )
}
/** 50 次定位的点：pts 是相对手机的位置（m），n 是已经落下的个数 */
function Fixes({ pts, n, at, shift }: { pts: V2[]; n: number; at: THREE.Vector3; shift: number }) {
  return <>{pts.slice(0, n).map(([x, z], i) => <Dot key={i} at={[at.x + x + shift, at.y + 0.5, at.z + z]} size={1.6} color="#ffffff" front />)}</>
}

/** 一条定位线上的抓手：绕着手机拖它，两条线的交角跟着变（10° 到 90°） */
const HANDLE_R = 17
function AngleHandle({ at, deg, onAngle, onStart, onEnd }: { at: THREE.Vector3; deg: number; onAngle: (d: number) => void; onStart: () => void; onEnd: () => void }) {
  const h = deg * Math.PI / 360
  const grab = usePlaneDrag(at.y + 0.6, p => { const a = Math.abs(Math.atan2(-(p.z - at.z), Math.abs(p.x - at.x))) * 360 / Math.PI; onAngle(Math.min(90, Math.max(10, Math.round(a)))) }, onStart, onEnd)
  return (
    <group position={[at.x + HANDLE_R * Math.cos(h), at.y + 0.6, at.z - HANDLE_R * Math.sin(h)]}>
      <mesh rotation-x={-Math.PI / 2} renderOrder={40}><circleGeometry args={[0.95, 32]} /><meshBasicMaterial color="#ffe9a8" depthTest={false} transparent toneMapped={false} side={THREE.DoubleSide} /></mesh>
      <mesh rotation-x={-Math.PI / 2} renderOrder={39}><ringGeometry args={[1.3, 1.6, 40]} /><meshBasicMaterial color="#ffe9a8" transparent opacity={0.7} depthTest={false} depthWrite={false} toneMapped={false} side={THREE.DoubleSide} /></mesh>
      <mesh {...grab}><sphereGeometry args={[3.2, 12, 10]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
    </group>
  )
}

export default function Scene7({ place, n, ion, reflect, screen, angle, canDrag, dragging, onDragStart, onAngle, onDragEnd }: { place: PlaceKey; n: number; ion: boolean; reflect: boolean; screen: Screen; /** 两条定位线现在的交角 */ angle: number; canDrag: boolean; dragging: boolean; onDragStart: () => void; onAngle: (d: number) => void; onDragEnd: () => void }) {
  const P = SPOT7[place], V = VIEWS[place], ang = angle
  const [tip, used] = useOnce('gewu:gnss:7:drag')
  const ant = P.clone().add(new THREE.Vector3(0, ANT, 0))
  const pts = useMemo(() => fixes(BAND, ang), [ang])
  const shift = ion ? 5 : 0
  const halfW = place === 'street' ? STREET_W / 2 : place === 'canyon' ? CANYON_W / 2 : 999
  const sats = SKY_SATS.map((s, i) => {
    const dd = skyDir(s), ok = VISIBLE[place][i]
    // 挡住的：画到碰上楼或岩壁的地方
    const tWall = Math.abs(dd.x) > 1e-3 ? halfW / Math.abs(dd.x) : 999
    return { pos: ant.clone().addScaledVector(dd, SKY_R), ok, stop: ant.clone().addScaledVector(dd, ok ? SKY_R : Math.min(SKY_R * 0.6, tWall)) }
  })
  const d = errorDiamond(BAND, ang)
  // 反射：东边那颗卫星被东侧的楼挡住了，它的信号打到街西侧楼的玻璃幕墙上，再折到手机
  const refSat = ant.clone().addScaledVector(skyDir([80, 50]), SKY_R), wallPt = new THREE.Vector3(P.x - STREET_W / 2 - 0.2, P.y + 22, P.z - 4)
  const labels: Label[] = [
    { id: 'dia', at: [P.x + shift + d.long / 2 + 1, P.y + 0.5, P.z], className: 'scene-tag -translate-y-1/2 transition-opacity', style: { opacity: n >= 50 ? 1 : 0 }, children: <><small>散开</small>{d.long.toFixed(1)} m × {d.short.toFixed(1)} m</> },
    { id: 'ang', at: [P.x + shift - 2, P.y + 0.5, P.z + 6], ax: 1, className: 'scene-name -translate-y-1/2', children: `两条 10 m 宽的误差带，交角 ${Math.round(ang)}°` },
    { id: 'cnt', at: [P.x, P.y + SKY_R * 0.95, P.z - 10], ax: 0.5, className: 'scene-tag -translate-y-full', children: <><small>看得见的卫星</small>{PLACES[place].sats} 颗</> },
  ]
  const hh = ang * Math.PI / 360
  if (canDrag && tip && !dragging) labels.push({ id: 'tip', at: [P.x + shift + HANDLE_R * Math.cos(hh), P.y + 3, P.z - HANDLE_R * Math.sin(hh)], ax: 0.5, className: 'scene-tag key -translate-y-full', children: '拖这个点，改变交角' })
  if (ion) labels.push({ id: 'ion', at: [P.x + 20, P.y + 42, P.z - 20], className: 'scene-tag -translate-y-1/2', style: { background: '#c9b6ff', color: '#1c1033' }, children: <><small style={{ color: '#1c103399' }}>电离层（示意）</small>每个距离都偏长几米</> })
  if (reflect && place === 'street') labels.push({ id: 'ref', at: [wallPt.x + 1, wallPt.y, wallPt.z], className: 'scene-tag -translate-y-1/2', style: { background: '#ffb4a8', color: '#3a0d06' }, children: <><small style={{ color: '#3a0d0699' }}>玻璃幕墙反射</small>比直接来的多走了路</> })
  return (
    <LabStage labels={labels} target={P.clone().add(V.off)} span={V.span} view={V.view} {...GROUND} fog={[700, 4000]}>
      <group position={P} rotation-y={V.view[0]}><Plinth /><group position-y={0.24}><Phone screen={screen} /></group></group>
      {sats.map((s, i) => <Dot key={i} at={s.pos} size={s.ok ? 5 : 3.6} color={s.ok ? '#ffe9a8' : '#7d838a'} opacity={s.ok ? 1 : 0.7} front={false} />)}
      {sats.map((s, i) => <Beam key={`b${i}`} a={ant} b={s.stop} r={s.ok ? 0.08 : 0.05} color={s.ok ? '#ffe9a8' : '#8a9096'} opacity={s.ok ? 0.35 : 0.22} />)}
      <Bands deg={ang} at={P} shift={shift} />
      <Fixes pts={pts} n={n} at={P} shift={shift} />
      {canDrag && <AngleHandle at={new THREE.Vector3(P.x + shift, P.y, P.z)} deg={ang} onAngle={onAngle} onStart={() => { used(); onDragStart() }} onEnd={onDragEnd} />}
      {ion && <mesh position={[P.x, P.y + 40, P.z]} rotation-x={-Math.PI / 2}><planeGeometry args={[220, 220]} /><meshBasicMaterial color="#b9a2ff" transparent opacity={0.16} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} /></mesh>}
      {reflect && place === 'street' && <>
        <Beam a={refSat} b={wallPt} r={0.16} color="#ff8a7a" opacity={0.9} front />
        <Beam a={wallPt} b={ant} r={0.16} color="#ff8a7a" opacity={0.9} front />
        <Seg a={refSat} b={ant} color="#ffe9a8" dash={1.2} front />
        <Dot at={wallPt} size={3} color="#ff8a7a" front />
      </>}
    </LabStage>
  )
}
