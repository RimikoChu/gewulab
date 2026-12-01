// 立体几何的地图：工作室里四张台子的位置和朝向、工地上小楼的位置、各课的机位。
// x 向东，z 向南，y 向上，单位 m。工作室在西（x −22 ~ −4），小楼在东（x 4 ~ 12，z −6 ~ 6），二层楼板顶面离地 3.5 m。
import * as THREE from 'three'
import type { V3 } from './physics'

/**
 * 工作室里的一张台子：o 是台面中心（台面顶），f 是朝向（台子的“前方”对着方位角 f，镜头从这边看）。
 * 台子上的器材按分米建模：用 toW 把台面坐标（dm，x 向右、y 向上、z 朝镜头）换成世界坐标。
 */
export interface Desk { o: V3; f: number }
export const DESK = {
  one: { o: [-18, 0.9, -4], f: 0.62 },
  two: { o: [-18, 0.9, 4], f: 2.25 },
  three: { o: [-11, 0.9, 0], f: 0.42 },
  x: { o: [-7, 0.9, -5], f: -0.32 },
} satisfies Record<string, Desk>
export function toW(d: Desk, p: V3): V3 {
  const c = Math.cos(d.f), s = Math.sin(d.f), x = p[0] * 0.1, z = p[2] * 0.1
  return [d.o[0] + x * c + z * s, d.o[1] + p[1] * 0.1, d.o[2] - x * s + z * c]
}

/** 小楼：楼板西南角 A 的世界坐标；课内坐标（x 东、y 北、z 上）换成世界坐标 */
export const SLAB = 3.5
export const A0: V3 = [4, SLAB, 6]
export const roofW = (p: V3): V3 => [A0[0] + p[0], A0[1] + p[2], A0[2] - p[1]]

type Spot = { target: THREE.Vector3; span: [number, number]; view: [number, number] }
const v = (p: V3) => new THREE.Vector3(...p)
const deskSpot = (d: Desk, p: V3, span: [number, number], dAz: number, el: number): Spot => ({ target: v(toW(d, p)), span, view: [d.f + dAz, el] })
/** 各处的机位 */
export const SPOT: Record<string, Spot> = {
  unfold: deskSpot(DESK.one, [0, 0.5, 0], [2.45, 1.45], 0, 0.8),
  unfoldSide: deskSpot(DESK.one, [0, 2.2, 2.6], [1.2, 0.85], 0.05, 0.4),
  sand: deskSpot(DESK.two, [-6.6, 2.8, 0], [1.4, 0.9], 0.05, 0.3),
  sandHemi: deskSpot(DESK.two, [6.7, 2.4, 2.5], [1.6, 0.88], -0.05, 0.42),
  sandFrus: deskSpot(DESK.two, [-3.5, 2.6, 1.5], [1.25, 0.8], 0.05, 0.26),
  cut: deskSpot(DESK.three, [0.4, 2.3, 0.4], [1.38, 0.88], 0.12, 0.6),
  cutWide: deskSpot(DESK.three, [-1.6, 2.0, -0.2], [1.45, 0.95], -0.2, 0.55),
  bench: deskSpot(DESK.x, [-7.9, 2.0, 0.6], [1.0, 0.66], 0.15, 0.62),
  benchBall: deskSpot(DESK.x, [-0.6, 3.0, 1.8], [1.4, 0.85], 0, 0.42),
  benchDraw: deskSpot(DESK.x, [6.9, 3.0, 0.5], [1.2, 0.8], -0.05, 0.62),
  roofSW: { target: v([7.5, 5.2, 1]), span: [15, 8.6], view: [-0.78, 0.36] },
  roofFar: { target: v([6, 4.2, 19]), span: [40, 12], view: [-1.42, 0.3] },
  roofSE: { target: v([8, 5, 4.2]), span: [10, 6], view: [-0.32, 0.32] },
  roofS: { target: v([8, 5.2, 3]), span: [11, 5.6], view: [0.02, 0.06] },
  postW: { target: v([8, 5.0, 0]), span: [2.6, 3.5], view: [-Math.PI / 2 + 0.18, 0.2] },
  postS: { target: v([8, 5.0, 0]), span: [2.6, 3.5], view: [0.16, 0.2] },
  postFar: { target: v([8, 5.0, 0.5]), span: [9.5, 5.2], view: [0.62, 0.3] },
  postTop: { target: v([8, 4.3, 0]), span: [3.6, 2.6], view: [0.5, 0.75] },
  eaveS: { target: v([4.9, 4.3, 5.5]), span: [4.0, 2.3], view: [0.04, 0.06] },
  eaveSW: { target: v([4.6, 4.1, 2.2]), span: [5.6, 3.0], view: [-0.7, 0.42] },
  ridgeS: { target: v([8, 6.0, 6.1]), span: [3.8, 2.2], view: [0.06, 0.04] },
  survey: { target: v([8, 5.2, 0.5]), span: [13, 7.6], view: [-0.42, 0.5] },
  surveyWest: { target: v([6.2, 5, 0.5]), span: [9, 5.4], view: [-1.15, 0.3] },
  surveyS: { target: v([8, 5.7, 1]), span: [11.5, 6.4], view: [0.05, 0.1] },
  surveySE: { target: v([8.5, 5.0, 2]), span: [11, 6.2], view: [0.65, 0.3] },
  over: { target: v([-2, 3, 0]), span: [34, 15], view: [-0.32, 0.42] },
}
