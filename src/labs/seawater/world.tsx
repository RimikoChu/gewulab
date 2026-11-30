// 海水里的化学实验室的大场景：一座海边的盐化工厂。西边是海，自西向东依次是盐田、精制车间、化验楼、电解车间、
// 漂白液工段、提溴工段、提镁工段，一条管廊从头连到尾；码头在最西头的海边。总平面在 layout.ts。
// 整个实验室只有这一个世界，换课时画布不重建，镜头飞过去。各课的机位写在 SPOT 里。单位 m。
import { useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { LabStage, type Label } from '@/lab-kit'
import { Hall } from './hall'
import { ABS, BLEACH, BLOW, BZ, DTABLE, HALL, HOOD, KTABLE, MGL, SEA, ST, TABLE, TOP, WORK } from './layout'
import { MagnesiumLine } from './magnesium'
import { asphaltTex, rep, slabTex } from './mats'
import { BleachTower, BromineLine } from './plant'
import { Distant, ElecHall, PipeRack, SaltField, Sea, Wharf, Workshop } from './site'

type Kind = 'lab' | 'work' | 'out'
/** 一个机位：看向哪里、要装进画面的宽和高、方位角和仰角、在哪种地方、雾的起止 */
const spot = (x: number, y: number, z: number, w: number, h: number, view: [number, number], kind: Kind, fog: [number, number] = [90, 700]) => ({ target: new THREE.Vector3(x, y, z), span: [w, h] as [number, number], view, kind, fog })
export const SPOT = {
  l1f: spot(-142, 0, -36, 92, 38, [-0.4, 0.48], 'out', [160, 1300]),
  l1: spot(TABLE.x + 0.05, TABLE.top + 0.14, TABLE.z - 0.08, 0.62, 0.34, [0.04, 0.3], 'work'),
  l2: spot(ST.sink - 0.04, TOP + 0.14, BZ + 0.08, 0.47, 0.24, [-0.06, 0.18], 'lab'),
  l2h: spot(ST.sink - 0.08, TOP + 0.15, BZ, 0.28, 0.2, [-0.1, 0.42], 'lab'),
  l2w: spot(ST.sink + 0.14, TOP + 0.1, BZ + 0.08, 0.32, 0.2, [0.04, 0.07], 'lab'),
  l3a: spot(ST.heat - 0.35, TOP + 0.12, BZ + 0.04, 0.3, 0.22, [-0.12, 0.14], 'lab'),
  l3: spot(ST.heat + 0.02, TOP + 0.14, BZ + 0.04, 0.4, 0.26, [0.0, 0.12], 'lab'),
  l3c: spot(ST.heat + 0.36, TOP + 0.14, BZ + 0.05, 0.28, 0.3, [0.12, 0.12], 'lab'),
  l4: spot(HOOD.x - 0.17, TOP + 0.31, BZ + 0.24, 0.84, 0.42, [0.0, 0.12], 'lab'),
  l4r: spot(HOOD.x + 0.62, TOP + 0.15, BZ + 0.24, 0.24, 0.32, [-0.06, 0.12], 'lab'),
  l5: spot(ST.bleach - 0.05, TOP + 0.16, BZ + 0.04, 0.62, 0.3, [0.14, 0.11], 'lab'),
  l5t: spot(BLEACH.x + 1.4, 6.0, BLEACH.z, 10, 11.4, [-0.12, 0.1], 'out'),
  l6: spot(77.5, 8.4, 0, 40, 18.5, [-0.04, 0.1], 'out', [120, 800]),
  l7: spot(MGL.pond.x + 11, 3.0, 0, 50, 15, [-0.5, 0.2], 'out', [150, 900]),
  l7a: spot(MGL.slake.x, 4.2, 1, 28, 12.5, [-0.3, 0.15], 'out', [150, 900]),
  l7b: spot((MGL.pond.x + MGL.dis.x) / 2 + 1, 3.4, 1, 26, 11, [-0.12, 0.15], 'out', [150, 900]),
  l7c: spot(MGL.cell.x - 1, 5.2, 0, 24, 12.5, [0.18, 0.13], 'out', [150, 900]),
  x1: spot(ST.sink - 0.2, TOP + 0.15, BZ + 0.24, 0.4, 0.24, [-0.12, 0.1], 'lab'),
  x2: spot(KTABLE.x - 0.02, KTABLE.top + 0.12, KTABLE.z, 0.62, 0.3, [0.12, 0.2], 'out'),
  x3: spot(DTABLE.x + 0.06, DTABLE.top + 0.2, DTABLE.z, 0.72, 0.4, [-0.12, 0.16], 'out'),
  q: spot(15, 6, -12, 210, 50, [0.7, 0.42], 'out', [500, 2400]),
}
export type SpotKey = keyof typeof SPOT
/** 哪个工段朝镜头剖开 */
export type Cut = '' | 'bleach' | 'br' | 'mg'
/** 每一课交给世界的要求：工作灯跟到哪；通风橱的视窗拉下多少；窗外的阳光；剖开哪个工段；漂白塔、提溴、提镁各开车进到哪 */
export interface Want { x: number; z: number; kind: Kind; sash: number; sun: boolean; cut: Cut; bl: number; br: number; mg: number }

/** 这一课的舞台：选一处机位。室内点亮工作灯、换成摄影棚式的环境光；室外是傍晚的斜阳 */
export function Place({ at, labels, children = null, sash = 0, sun = false, cut = '', bl = 0, br = 0, mg = 0 }: { at: SpotKey; labels: Label[]; children?: ReactNode; sash?: number; sun?: boolean; cut?: Cut; bl?: number; br?: number; mg?: number }) {
  const v = SPOT[at]
  const want = useMemo<Want>(() => ({ x: v.target.x, z: v.target.z, kind: v.kind, sash, sun, cut, bl, br, mg }), [v, sash, sun, cut, bl, br, mg])
  const indoor = v.kind !== 'out'
  return <LabStage<Want> labels={labels} target={v.target} span={v.span} view={v.view} sun={indoor ? 0.6 : 2.6} env={indoor ? 0.42 : 0.9} studio={indoor} fog={v.fog} bloom={indoor ? 0.45 : 0.5} world={want}>{children}</LabStage>
}

/** 室内的工作灯：跟着当前这一课从前上方打下来，只在化验楼、精制车间里的课亮 */
function Key({ x, z, kind }: { x: number; z: number; kind: Kind }) {
  const light = useRef<THREE.SpotLight>(null), cur = useRef(new THREE.Vector3(x, 0, z))
  const aim = useMemo(() => new THREE.Object3D(), [])
  useFrame((_, d) => {
    const l = light.current; if (!l) return
    const dt = Math.min(d, 1 / 30), k = 1 - Math.exp(-dt / 0.45)
    cur.current.x += (x - cur.current.x) * k; cur.current.z += (z - cur.current.z) * k
    const lab = kind === 'lab'
    l.position.set(cur.current.x - 1.2, lab ? HALL.h - 0.4 : WORK.eave - 2.6, cur.current.z + (lab ? 4.4 : 3.6)); aim.position.set(cur.current.x, TOP + 0.15, cur.current.z); aim.updateMatrixWorld()
    l.intensity += ((kind === 'out' ? 0 : lab ? 26 : 40) - l.intensity) * (1 - Math.exp(-dt / 0.3))
  })
  return <>
    <primitive object={aim} />
    <spotLight ref={light} target={aim} angle={0.5} penumbra={0.9} intensity={0} distance={18} decay={1.4} color="#fff4e4" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0003} shadow-normalBias={0.01} />
  </>
}

export function World({ x = ST.sink, z = BZ, kind = 'lab', sash = 0, sun = false, cut = '', bl = 0, br = 0, mg = 0 }: Partial<Want>) {
  const tex = useMemo(() => ({ ground: rep(asphaltTex(), 140, 140), slab: rep(slabTex(), 300 / 6, 40 / 6), road: rep(asphaltTex(), 60, 1.5) }), [])
  return (
    <group>
      <hemisphereLight args={['#eef2f6', '#8a8276', kind === 'out' ? 0.35 : 0.22]} />
      <Key x={x} z={z} kind={kind} />
      {/* 厂区地面：沥青，设备区一片混凝土地坪，一条东西向的主路 */}
      <mesh rotation-x={-Math.PI / 2} position={[SEA.x + 600, -0.02, -60]} receiveShadow><planeGeometry args={[1200, 1200]} /><meshStandardMaterial map={tex.ground} color="#9a9894" roughness={0.95} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position={[80, 0.01, -4]} receiveShadow><planeGeometry args={[300, 40]} /><meshStandardMaterial map={tex.slab} color="#8f8d88" roughness={0.9} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.015, 13]} receiveShadow><planeGeometry args={[420, 9]} /><meshStandardMaterial map={tex.road} color="#7d7c78" roughness={0.92} /></mesh>
      {Array.from({ length: 70 }, (_, i) => <mesh key={i} rotation-x={-Math.PI / 2} position={[-200 + i * 6, 0.03, 13]}><planeGeometry args={[3, 0.15]} /><meshStandardMaterial color="#e8e4d6" roughness={0.8} /></mesh>)}
      <Sea />
      <SaltField />
      <Workshop />
      <Hall sash={sash} sun={sun} />
      <ElecHall />
      <PipeRack />
      <BleachTower cut={cut === 'bleach'} k={bl} />
      <BromineLine cut={cut === 'br'} br={br} />
      <MagnesiumLine cut={cut === 'mg'} mg={mg} />
      <Wharf />
      <Distant />
    </group>
  )
}
