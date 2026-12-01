// 新能源和电网实验室的大场景：一片高原上的风光水储基地。西边峡谷里是水电站，中间台地上是光伏园区，北面山脊上是风电场，
// 东边是集控中心、储能电站和换流站，特高压直流线路一直往东伸到天边的城市。
// 整个实验室只有这一个世界，换课时画布不重建，镜头飞过去。各课的机位写在 SPOT 里。单位 m。
// 每一课自己要动手操作的那件器材（测试台、剖开的风机、厂房……）由这一课自己画，世界里的那一件就藏起来（hide）。
import { useMemo, type ReactNode } from 'react'
import * as THREE from 'three'
import { LabStage, type Label } from '@/lab-kit'
import { BENCH, CONV, DAM, ELY, LINE_TOWERS, NEAR_T, PARK, PH, RIDGE_Z, SCREEN, UPPER, groundY } from './layout'
import { Terrain, Waters } from './terrain'
import { SolarPark, TestBench, SunDisc } from './solar'
import { WindFarm } from './wind'
import { Dam, Powerhouse, UpperReservoir } from './hydro'
import { ControlCenter, BigScreen, Bess, Electrolyzers } from './grid'
import { Converter, HvdcLine, City } from './hvdc'
import { AltWorld, type Env } from './alt'
import type { Season } from './physics'

/** 一个机位：看向哪里、要装进画面的宽和高、方位角和仰角、雾的起止 */
const spot = (x: number, y: number, z: number, w: number, h: number, view: [number, number], fog: [number, number]) => ({ target: new THREE.Vector3(x, y, z), span: [w, h] as [number, number], view, fog })
const tY = groundY(NEAR_T, RIDGE_Z)
export const SPOT = {
  l1: spot(BENCH.x - 0.05, 1.3, BENCH.z + 0.2, 4.1, 2.3, [0.42, 0.07], [140, 1600]),
  l2: spot(NEAR_T - 2, tY + 76, RIDGE_Z, 92, 112, [-0.75, 0.06], [700, 5000]),
  l2n: spot(NEAR_T + 1, tY + 88, RIDGE_Z, 34, 19, [-0.85, 0.14], [400, 4000]),
  l3: spot(DAM.x + 20, -38, PH.z0 + 2, 128, 66, [0.2, 0.2], [600, 5000]),
  l4: spot((PARK.x0 + PARK.x1) / 2 + 30, 0, (PARK.z0 + PARK.z1) / 2 - 10, 430, 190, [-0.5, 0.3], [1200, 7000]),
  l5: spot(-330, 0, -150, 2050, 1250, [0.1, 0.88], [3000, 12000]),
  l6: spot(SCREEN.x + 10, 7, SCREEN.z - 2, 40, 21, [-0.42, 0.13], [500, 5000]),
  l6p: spot(UPPER.x - 40, UPPER.y - 60, UPPER.z + 40, 420, 240, [0.35, 0.28], [1500, 8000]),
  l7: spot((CONV.hall.x0 + CONV.hall.x1) / 2 + 70, 22, 6, 200, 105, [-1.0, 0.16], [1200, 9000]),
  l7t: spot(LINE_TOWERS[1], 60, 0, 40, 30, [0.5, 0.05], [500, 6000]),
  x1: spot(DAM.x - 40, 40, DAM.z - 110, 360, 200, [1.25, 0.42], [900, 6000]),
  x2: spot(ELY.x, 3, ELY.z, 30, 13, [0.2, 0.14], [300, 4000]),
  q: spot(-200, 0, -100, 1900, 1000, [0.55, 0.5], [3000, 12000]),
}
export type SpotKey = keyof typeof SPOT

/** 每一课交给世界的要求 */
export interface Want {
  /** 第 1、2、3 课换地点时，测试台、风机、厂房周围换成另一处环境 */
  scene: Env
  /** 这一课自己画的东西，世界里的那一件藏起来：bench、turbine、powerhouse、hall、screen */
  hide: string
  /** 北京时间（h），太阳的位置和园区的明暗；sun 为假时不画太阳 */
  hour: number; showSun: boolean; season: Season
  /** 云影多少（0–1）、天色多暗（阴天 0–1） */
  cloud: number; dim: number
  /** 风电场的转速（每秒几圈） */
  farm: number
  /** 园区里弃光（变灰）的比例 */
  curtail: number
  /** 城市亮着的窗户（0–1） */
  lit: number
  /** 抽水蓄能上水库的水有多满（0–1），水往哪流（1 往上抽、−1 往下放） */
  upper: number; pump: number
  /** 水库水位（m），开着几台机组 */
  levelUp: number; units: number
  /** 储能预制舱的电量（0–1）、在充还是在放（1、−1） */
  soc: number; bess: number
  /** 集控大屏上画的东西 */
  screen: THREE.Texture | null
  /** 特高压线上的电流（相对 ±800 kV 的倍数，0 不送）、导线发红的程度、导线加粗的倍数 */
  amps: number; red: number; thick: number; ins: number
  /** 电解槽在不在工作 */
  ely: boolean
  /** 夜里有多暗（0–1） */
  dark: number
}
const DEF: Want = { scene: 'base', hide: '', hour: 15.5, showSun: false, season: 'summer', cloud: 0, dim: 0, farm: 0.18, curtail: 0, lit: 0.55, upper: 0.5, pump: 0, levelUp: DAM.up, units: 2, soc: 0.3, bess: 0, screen: null, amps: 0, red: 0, thick: 1, ins: 1, ely: false, dark: 0 }

/** 这一课的舞台：选一处机位 */
export function Place({ at, labels, children = null, sun = 3.2, env = 0.8, bloom = 0.4, sky = true, backdrop, ...w }: { at: SpotKey; labels: Label[]; children?: ReactNode; sun?: number; env?: number; bloom?: number; sky?: boolean; backdrop?: string } & Partial<Want>) {
  const v = SPOT[at]
  const want = useMemo<Want>(() => ({ ...DEF, ...w }), [w.scene, w.hide, w.hour, w.showSun, w.season, w.cloud, w.dim, w.farm, w.curtail, w.lit, w.upper, w.pump, w.levelUp, w.units, w.soc, w.bess, w.screen, w.amps, w.red, w.thick, w.ins, w.ely, w.dark])   // eslint-disable-line react-hooks/exhaustive-deps
  return <LabStage<Want> labels={labels} target={v.target} span={v.span} view={v.view} sun={sun} env={env} fog={v.fog} bloom={bloom} sky={sky} backdrop={backdrop} world={want}>{children}</LabStage>
}

export function World(p: Partial<Want>) {
  const w = { ...DEF, ...p }
  const hide = (k: string) => w.hide.split(',').includes(k)
  const base = w.scene === 'base'
  return (
    <group>
      <hemisphereLight args={['#e6eef6', '#8a7c66', 0.42 * (1 - 0.85 * w.dark)]} />
      <Terrain show={base} />
      <Waters show={base} levelUp={w.levelUp} />
      {base && <>
        <SolarPark curtail={w.curtail} hour={w.showSun ? w.hour : -1} season={w.season} cloud={w.cloud} dim={w.dim} />
        {!hide('bench') && <TestBench yaw={0} />}
        <WindFarm farm={w.farm} hideNear={hide('turbine')} />
        <Dam />
        {!hide('powerhouse') && <Powerhouse units={w.units} />}
        <UpperReservoir fill={w.upper} pump={w.pump} />
        <ControlCenter />
        {!hide('screen') && <BigScreen map={w.screen} />}
        <Bess soc={w.soc} mode={w.bess} />
        <Electrolyzers on={w.ely} />
        {!hide('hall') && <Converter cut={false} />}
        <HvdcLine amps={w.amps} red={w.red} thick={w.thick} ins={w.ins} />
        <City lit={w.lit} />
      </>}
      {!base && <AltWorld env={w.scene} />}
      {w.showSun && <SunDisc hour={w.hour} season={w.season} />}
    </group>
  )
}
