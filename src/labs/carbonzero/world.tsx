// 碳循环和碳中和实验室的大场景：一座建在海湾边的零碳产业园，背后是山。西边山坡上是人工林，往东依次是展示厅和演示台、
// 燃气电厂、石灰窑、碳捕集装置和注入井（下面朝镜头剖开一段地层），最东边是海岸；园区中央是碳监测塔，南边是调度中心和充电站。
// 整个实验室只有这一个世界，换课时画布不重建，镜头飞过去。各课的机位写在 SPOT 里。单位 m。
import { useMemo, type ReactNode } from 'react'
import * as THREE from 'three'
import { LabStage, type Label } from '@/lab-kit'
import { CCS, CHARGE, CTRL, DEMO, FOREST, KILN, MON, PIT, PLANT, SEA, SOIL, depthY } from './layout'
import { Ground, Hills, Pave, Pit, Sea, SoilCut } from './terrain'
import { Kiln, PowerPlant } from './plant'
import { CaptureUnit, Wellbore } from './ccs'
import { Forest } from './forest'
import { BigScreen, MonScreen, Park } from './park'
import { Coast } from './coast'
import { Mist } from './flow'

/** 一个机位：看向哪里、要装进画面的宽和高、方位角和仰角、雾的起止 */
const spot = (x: number, y: number, z: number, w: number, h: number, view: [number, number], fog: [number, number] = [160, 1400]) => ({ target: new THREE.Vector3(x, y, z), span: [w, h] as [number, number], view, fog })
export const SPOT = {
  l1: spot(DEMO.x + 0.1, DEMO.top + 0.6, DEMO.z, 2.45, 1.4, [0.06, 0.18], [40, 600]),
  l2: spot(PLANT.bench.x - 0.1, PLANT.bench.top + 0.42, PLANT.bench.z, 6.1, 2.4, [0.04, 0.26], [60, 700]),
  l2y: spot(-6, 18, -30, 92, 54, [0.32, 0.22], [140, 1100]),
  l3: spot(25, 0, -60, 520, 230, [0.5, 0.6], [900, 4000]),
  l4: spot((SOIL.x0 + SOIL.x1) / 2 + 2, 4.0, SOIL.z0 + 1, 28, 15, [0.06, 0.05], [120, 1400]),
  l4h: spot(-500, 0, -300, 13000, 9000, [0.25, 1.15], [30000, 60000]),
  l5: spot(272, -6, SEA.cutZ, 42, 19, [0.0, 0.06], [140, 1600]),
  l6: spot((CCS.abs.x + CCS.reg.x) / 2 + 1, 15, CCS.abs.z, 40, 31, [0.16, 0.14], [160, 1600]),
  l6d: spot(CCS.well.x - 12, depthY(800), PIT.z0, 64, 66, [0.0, 0.02], [200, 1600]),
  l7: spot(-52, 4, 0, 195, 92, [0.35, 0.22], [400, 3000]),
  l7p: spot(40, 10, -20, 300, 120, [0.18, 0.32], [400, 2600]),
  x1: spot(CHARGE.x + 0.4, 1.75, CHARGE.z + 1.6, 9.6, 3.0, [0.12, 0.13], [80, 900]),
  x2: spot(MON.screen.x, 3.6, MON.screen.z, 13, 7, [-0.1, 0.1], [80, 1200]),
  q: spot(-45, 0, -45, 320, 135, [-0.42, 0.56], [900, 4000]),
}
export type SpotKey = keyof typeof SPOT

/** 每一课交给世界的要求：燃机转速；风光电占多少（0–1）；碳捕集开没开（捕集装置亮起、小锅炉冒烟）；山坡的林亮不亮；
 * 烟囱、石灰窑的烟有多浓（0–1）；海水冷暖；中龄林长了多少；吸收塔底溶液多深色、再沸器多热；通量塔在不在记录；两块大屏上画什么 */
export interface Want { cut: boolean; spin: number; share: number; capture: boolean; glow: number; smoke: number; kiln: number; cold: number; grow: number; rich: number; reboil: number; blink: boolean; screen: THREE.Texture | null; mon: THREE.Texture | null }
const DEF: Want = { cut: false, spin: 0.3, share: 0, capture: false, glow: 0, smoke: 0.6, kiln: 0.6, cold: 0, grow: 1, rich: 0.6, reboil: 0, blink: false, screen: null, mon: null }

/** 这一课的舞台：选一处机位 */
export function Place({ at, labels, children = null, ...w }: { at: SpotKey; labels: Label[]; children?: ReactNode } & Partial<Want>) {
  const v = SPOT[at]
  const want = useMemo<Want>(() => ({ ...DEF, ...w }), [w.cut, w.spin, w.share, w.capture, w.glow, w.smoke, w.kiln, w.cold, w.grow, w.rich, w.reboil, w.blink, w.screen, w.mon])   // eslint-disable-line react-hooks/exhaustive-deps
  return <LabStage<Want> labels={labels} target={v.target} span={v.span} view={v.view} sun={2.9} env={0.95} fog={v.fog} bloom={0.45} world={want}>{children}</LabStage>
}

export function World(p: Partial<Want>) {
  const w = { ...DEF, ...p }
  return (
    <group>
      <hemisphereLight args={['#eef2f6', '#7d7a6e', 0.4]} />
      <Ground />
      <Hills />
      <Sea cold={w.cold} cut={w.cut} />
      <Pit />
      <SoilCut />
      {/* 电厂和石灰窑的硬化地坪，园区的主路 */}
      <Pave x0={-70} x1={52} z0={-70} z1={14} />
      <Pave x0={60} x1={150} z0={-40} z1={8} />
      <Pave x0={-150} x1={56} z0={34} z1={44} kind="road" />
      <Pave x0={164} x1={204} z0={34} z1={44} kind="road" />
      <Pave x0={-60} x1={-48} z0={14} z1={34} kind="road" />
      <Pave x0={-90} x1={20} z0={120} z1={128} kind="road" />
      <Pave x0={-118} x1={-80} z0={117} z1={140} kind="road" y={0.025} />
      <Pave x0={-90} x1={-80} z0={44} z1={120} kind="road" />
      <PowerPlant spin={w.spin} />
      <Kiln />
      <CaptureUnit rich={w.rich} hot={w.reboil} />
      <Wellbore />
      <Forest grow={w.grow} blink={w.blink} />
      <Park share={w.share} />
      <BigScreen map={w.screen} />
      <MonScreen map={w.mon} />
      <Coast />
      {/* 烟：电厂烟囱、石灰窑、捕集装置的小锅炉 */}
      <Mist at={[PLANT.stack.x, PLANT.stack.h + 9, PLANT.stack.z]} size={[10, 18, 10]} n={22} r={3.4} rise={2.2} on={w.smoke} opacity={0.18} color="#e9e7e2" />
      <Mist at={[KILN.x, KILN.h + 7, KILN.z]} size={[7, 14, 7]} n={18} r={2.6} rise={1.8} on={w.kiln} opacity={0.2} color="#e2ded6" />
      <Mist at={[CCS.reg.x + 8.4, 15, CCS.reg.z - 9]} size={[3, 8, 3]} n={14} r={1.8} rise={1.2} on={w.capture ? 0.6 : 0} opacity={0.12} color="#eeeeea" />
      {/* 算上森林时，山坡上的林亮起一片青色 */}
      {w.glow > 0.01 && <mesh rotation-x={-Math.PI / 2} position={[(FOREST.young.x0 + FOREST.old.x1) / 2, 26, (FOREST.z0 + FOREST.z1) / 2]}><planeGeometry args={[FOREST.old.x1 - FOREST.young.x0 + 6, FOREST.z1 - FOREST.z0 + 6]} /><meshBasicMaterial color="#3fd8d0" transparent opacity={0.28 * w.glow} depthWrite={false} toneMapped={false} /></mesh>}
    </group>
  )
}
