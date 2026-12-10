// 卫星定位 · 第 4 课的三维场景，一课走三处：
// ① 机房门前那部手机，背壳朝镜头掀开，看它的石英晶振；机房里那台原子钟机柜。
// ② 草坪试验场：钟快了 1 μs，三个圆都大了一圈（多出的环带涂成淡红），围出一个小三角形；对钟时三个圆一起缩。
// ③ 太空：四颗卫星各张开一个球面（半径是带钟差的伪距），加上第四颗星后四个球面一起收缩。
import { useMemo } from 'react'
import * as THREE from 'three'
import { LabStage, type Label } from '@/lab-kit'
import { Phone, Plinth, type Screen } from './parts'
import { BEACON_COLORS, Beacons, FieldCircle } from './field'
import { Dot, Shell } from './earth'
import { SAT_COLORS, SATW, SatAt, PW, VIEW3 } from './scene3'
import { BEACONS, BEACON_NAMES, type V2 } from './physics'
import { GROUND, INDOOR, KM, SPACE, ST, fieldAt, type Want } from './world'
import { km } from './fmt'

export type Spot = 'crystal' | 'clock' | 'field' | 'space' | 'near'
/** 机房门前放手机的地方 */
const L4P = new THREE.Vector3(-29, 0, -1.5)
const AZ_PHONE = Math.PI / 2 - 0.42
const RACK = ST.room.clone().add(new THREE.Vector3(-9, 0, -6))
const SHOTS: Record<Spot, { target: THREE.Vector3; span: [number, number]; view: [number, number] }> = {
  crystal: { target: L4P.clone().add(new THREE.Vector3(0, 1.9, 0)), span: [3.6, 3.4], view: [AZ_PHONE, 0.12] },
  clock: { target: RACK.clone().add(new THREE.Vector3(0.6, 1.15, 0.6)), span: [3.6, 2.8], view: [0.35, 0.1] },
  field: { target: fieldAt(4.6, 3.3, 0.5), span: [9.5, 7], view: [0.2, 0.95] },
  space: { target: ST.earth.clone().add(new THREE.Vector3(-14, 16, -14)), span: [74, 54], view: VIEW3 },
  near: { target: PW.clone().add(new THREE.Vector3(-0.6, 0.8, -0.4)), span: [22, 15], view: VIEW3 },
}

export default function Scene4({ spot, open, crystal, screen, radii, tri, guess, rings, fix, nSats }: {
  spot: Spot; open: number; crystal: boolean; screen: Screen
  /** 试验场：三个圆的半径（km）和多出的环带宽（km） */ rings: { r: number; band: number }[]
  /** 两两的交点（围成小三角形） */ tri: V2[]
  /** 对钟时假定的钟差（μs，给标签） */ guess: string
  /** 太空：各球面的半径（km） */ radii: number[]
  /** 太空：解出的点（世界坐标）和颗数 */ fix: THREE.Vector3 | null; nSats: number
}) {
  const S = SHOTS[spot]
  const space = spot === 'space' || spot === 'near'
  const indoor = spot === 'clock'
  const labels: Label[] = []
  if (spot === 'crystal') labels.push(
    { id: 'xtal', at: [L4P.x + 0.6, 2.95, L4P.z - 0.2], className: 'scene-tag key -translate-y-1/2 transition-opacity', style: { opacity: crystal ? 1 : 0 }, children: <><small>石英晶振</small>手机的钟</> },
    { id: 'nPh', at: [L4P.x + 0.3, 0.7, L4P.z + 1.0], name: true, className: 'scene-name -translate-y-1/2', children: crystal ? '背壳掀开：主板、电池、晶振' : '手机的背面' },
    { id: 'nWin', at: [ST.room.x + 12.3, 4.6, ST.room.z - 3], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '机房：里面有原子钟' },
  )
  if (spot === 'clock') labels.push(
    { id: 'rack', at: [RACK.x + 0.4, 2.1, RACK.z + 0.6], className: 'scene-tag key -translate-y-full', children: <><small>原子钟</small>比石英钟准得多</> },
    { id: 'nRack', at: [RACK.x + 1.4, 0.6, RACK.z + 0.6], name: true, className: 'scene-name -translate-y-1/2', children: '19 英寸机柜里几只抽屉式机箱' },
  )
  if (spot === 'field') {
    rings.forEach((r, i) => { const p = fieldAt(BEACONS[i][0], BEACONS[i][1]); const c0 = fieldAt(4, 3), q = c0.clone().add(p.clone().sub(c0).setLength(2.6 * 1.5)); labels.push({ id: `r${i}`, at: [q.x, 0.3, q.z], ax: 0.5, className: 'scene-tag -translate-y-full', style: { background: BEACON_COLORS[i], color: '#10151a' }, children: <><small style={{ color: '#10151a99' }}>到 {BEACON_NAMES[i]}</small>{km(r.r, 2)} km</> }) })
    const c = fieldAt(4, 3)
    labels.push({ id: 'tri', at: [c.x - 1.3, 0.3, c.z - 0.9], ax: 1, className: 'scene-tag -translate-y-1/2', children: guess.startsWith('拨') ? guess : <><small>还没对准的钟差</small>{guess}</> })
  }
  if (space) SATW.slice(0, nSats).forEach((p, i) => labels.push({ id: `s${i}`, at: [p.x + 3, p.y + 1.6, p.z], className: 'scene-name -translate-y-1/2', children: `${i + 1} 号卫星` }))
  if (spot === 'near' && fix) labels.push({ id: 'fix', at: [PW.x + 0.6, PW.y + 0.9, PW.z], className: 'scene-tag key -translate-y-full', children: <><small>{nSats === 4 ? '四颗星解出' : '三颗星解出'}</small>{nSats === 4 ? '北纬 40°，东经 116°' : '在地面以下'}</> })
  const want: Want = space ? { space: true, spin: 0 } : {}
  const stage = space ? SPACE : indoor ? INDOOR : GROUND
  return (
    <LabStage<Want> labels={labels} target={S.target} span={S.span} view={S.view} {...stage} world={want}>
      {/* 机房门前的手机：背壳朝镜头 */}
      <group position={L4P} rotation-y={AZ_PHONE + Math.PI + 0.35}>
        <Plinth />
        <group position-y={0.24}><Phone screen={screen} open={open} crystal={crystal} /></group>
      </group>
      {/* 试验场 */}
      {spot === 'field' && <>
        <Beacons />
        {rings.map((r, i) => <FieldCircle key={i} c={BEACONS[i]} r={r.r} color={BEACON_COLORS[i]} band={r.band} width={0.05} />)}
        {tri.map((p, i) => <Dot key={i} at={fieldAt(p[0], p[1], 0.25)} size={0.5} color="#ffe9a8" />)}
        {/* 三个交点围成的小三角形：涂上色才看得见 */}
        {tri.length === 3 && <Tri pts={tri} />}
        {/* 手机举在一根细杆上，不压住脚下的小三角形 */}
        <group position={fieldAt(4, 3)} rotation-y={0.2}>
          <mesh position-y={0.8}><cylinderGeometry args={[0.02, 0.02, 1.6, 8]} /><meshStandardMaterial color="#e9e7e0" metalness={0.6} roughness={0.3} /></mesh>
          <group position-y={1.6} scale={0.42}><group position-y={0.02}><Phone screen={screen} /></group></group>
        </group>
      </>}
      {space && <>
        {[0, 1, 2, 3].slice(0, nSats).map(i => <SatAt key={i} i={i} />)}
        {radii.map((r, i) => <Shell key={i} at={SATW[i]} r={r / KM} color={SAT_COLORS[i]} opacity={spot === 'near' ? 0.18 : 0.24} grid={0.4} />)}
        {fix && <Dot at={fix} size={spot === 'near' ? 1.4 : 3} color={nSats === 4 ? '#ffe9a8' : '#ff8a7a'} front />}
        <Dot at={PW} size={spot === 'near' ? 0.7 : 1.4} color="#7fe3d4" front />
      </>}
    </LabStage>
  )
}

/** 贴在草皮上的一个三角形（三个交点围成的那一小块） */
function Tri({ pts }: { pts: V2[] }) {
  const geo = useMemo(() => { const g = new THREE.BufferGeometry().setFromPoints(pts.map(p => fieldAt(p[0], p[1], 0.12))); g.setIndex([0, 1, 2]); return g }, [pts])
  return <mesh geometry={geo} renderOrder={6}><meshBasicMaterial color="#ff8a7a" transparent opacity={0.75} side={THREE.DoubleSide} depthWrite={false} toneMapped={false} /></mesh>
}
