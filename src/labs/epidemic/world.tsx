// 传染病和数学模型实验室的大场景：一座河边十万人的小城和河对岸小山上的疾控中心。整个实验室只有这一个世界，
// 各课在里面各占一处，换课时画布不重建，镜头飞过去。各课的机位写在 SPOT 里；全城 1000 扇窗的颜色由当前这一课交上来的人数决定。
import { useMemo, type ReactNode } from 'react'
import * as THREE from 'three'
import { LabStage, type Label } from '@/lab-kit'
import { Cdc } from './cdc'
import { City, VaccTent, Windows, type Pop } from './city'
import { CDC, DESK, HOSPITAL, OVERLOOK, OVERLOOK_Y, ROOF_Y, STATION, STOPS, TANKS, VACC, WALK_Z } from './layout'
import { Mountains, River, Terrain, Trees, forestSpots } from './terrain'

/** 这一课对整个世界的要求：pop 是全城的人数（感染、康复、接种），窗户的颜色按它变 */
export interface Want { pop?: Pop; night?: boolean }

export function World({ want }: { want?: Want }) {
  const forest = useMemo(forestSpots, [])
  return (
    <group>
      <Terrain />
      <River />
      <Mountains />
      <Trees id="forest" spots={forest} cards={70} />
      <City />
      <Windows pop={want?.pop} night={want?.night} />
      <Cdc />
      <VaccTent at={[VACC.x + 4, 0.12, VACC.z - 3]} />
    </group>
  )
}

const spot = (x: number, y: number, z: number, w: number, h: number, az: number, el: number) => ({ target: new THREE.Vector3(x, y, z), span: [w, h] as [number, number], view: [az, el] as [number, number] })
/** 各课的机位：每一处的远近和角度都不一样 */
export const SPOT = {
  /** 第 1 课：主街上的五处，最后一处是整条街 */
  s1a: spot(STOPS[0].x, 1.05, WALK_Z - 0.2, 9.4, 4.9, -0.42, 0.3),
  s1b: spot(STOPS[1].x, 1.05, WALK_Z - 0.2, 9.4, 4.9, -0.3, 0.3),
  s1c: spot(STOPS[2].x, 1.05, WALK_Z - 0.2, 9.4, 4.9, -0.42, 0.3),
  s1d: spot(STOPS[3].x, 1.05, WALK_Z - 0.2, 9.4, 4.9, -0.3, 0.3),
  s1e: spot(STOPS[4].x, 1.05, WALK_Z - 0.2, 9.4, 4.9, -0.42, 0.3),
  s1all: spot(-14, 1.5, WALK_Z - 1, 50, 16, -0.12, 0.8),
  /** 第 2 课：山顶观景台，大屏在右，城在左下 */
  s2: spot(-30, 8, -40, 70, 36, Math.PI + 0.3, 0.45),
  /** 第 3 课：疾控中心大厅，正对三只水柜 */
  s3: spot(TANKS.x, CDC.y + 2.25, TANKS.z, 7.8, 4.7, Math.PI, 0.1),
  /** 第 4 课：楼顶平台，大屏在前、城在后 */
  s4: spot(15, 5, -20, 90, 48, Math.PI - 0.27, 0.42),
  /** 第 5 课：城东接种点，斜俯视 */
  s5: spot(VACC.x + 1.2, 1.5, VACC.z - 1.6, 11.5, 5.8, 0.95, 0.34),
  /** 第 6 课：医院门前，略仰着看楼和楼前的大屏 */
  s6: spot(-106, 8, 50, 40, 20, Math.PI - 0.7, 0.3),
  /** 第 7 课：数据室的桌面 */
  s7: spot(DESK.x - 0.08, DESK.y + 0.05, DESK.z + 0.02, 2.2, 1.15, 0.05, 0.86),
  /** 拓展：大厅里的四只水柜；城南的长途车站 */
  xHall: spot(TANKS.x, CDC.y + 2.25, TANKS.z, 9.8, 4.9, Math.PI + 0.04, 0.1),
  xBus: spot(STATION.x + 3.5, 2.6, STATION.z - 4, 19, 8.5, Math.PI - 0.42, 0.2),
  /** 随堂检测：全城上空 */
  q: spot(0, 8, 10, 280, 110, -0.36, 0.42),
}
export type SpotKey = keyof typeof SPOT
const INDOOR: SpotKey[] = ['s3', 's7', 'xHall']

/** 每一课用它代替 LabStage：只要说在哪一处。pop 交给整个世界去改窗户的颜色；night 是夜景（第 2 课） */
export function Place({ at, labels, children = null, pop, night = false, bloom }: { at: SpotKey; labels: Label[]; children?: ReactNode; pop?: Pop; night?: boolean; bloom?: number }) {
  const v = SPOT[at], indoor = INDOOR.includes(at), far = at === 'q' || at === 's2' || at === 's1all'
  const fog = useMemo<[number, number]>(() => (night ? [160, 900] : far ? [260, 1500] : [120, 1100]), [night, far])
  const want = useMemo<Want>(() => ({ pop, night }), [pop?.I, pop?.R, pop?.V, night])   // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <LabStage<Want> labels={labels} target={v.target} span={v.span} view={v.view} fog={fog} world={want}
      sky={!night} backdrop="#0e1724" sun={night ? 0.35 : indoor ? 2.6 : 3.2} env={night ? 0.18 : indoor ? 0.7 : 1.0} studio={indoor} bloom={bloom ?? (night ? 1.1 : 0.55)}>
      {children}
    </LabStage>
  )
}
