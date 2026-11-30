// 试车站的平面布局（画面单位，1 m = M 个单位）。自西向东：燃料化验室、推进剂贮罐区、试车台和导流槽；测控间在试车台正南、道路对面。
import { M } from './live'

export type V3 = [number, number, number]
export const TOP = 0.85 * M                 // 化验台台面的高度
export const u = (v: number) => v * M

/** 化验室：x 的范围、后墙和门脸的 z、层高 */
export const HALL = { x0: -270, x1: -140, z0: -18, z1: 4, h: 22 }
/** 化验台：沿北墙一条长台子 */
export const BENCH = { x0: -262, x1: -168, z0: -17.4, z1: -12.9 }
export const BZ = -15
/** 化验室里各课的位置：第 1 课在台子西头，第 4 课在中间；第 5 课的能量台阶屏挂在东墙；拓展的小桌在东北角 */
export const ST = { l1: -246, l4: -206, screen: { x: HALL.x1 - 0.7, y: 13.5, z: -7, w: 19, h: 10.7 }, nook: { x: -156, z: -11 } }
/** 推进剂贮罐区 */
export const TANK = {
  h2: { x: -8, z: -78, r: 30, y: 48 },      // 液氢球罐：直径 10 m，球心离地 8 m
  o2: { x: 66, z: -70, r: 12, h: 54 },      // 液氧立式罐：直径 4 m
  ch4: { x: -86, z: -60, r: 8.4, len: 50 }, // 液态甲烷卧式罐
}
/** 第 6 课的样品台、拓展 1 的计算台 */
export const SAMPLE = { x: 10, z: 6 }
/** 试车台：混凝土基座、上面的钢桁架塔；发动机喷管出口离地多高 */
export const STAND = { x: 296, z: -64, base: 30, half: 28, tower: 150, exit: 47, w: 22 }
/** 导流槽：从基座东面伸出去 */
export const TRENCH = { x0: STAND.x + STAND.half, x1: 470, z0: -80, z1: -48, wall: 14 }
/** 测控间：半埋在土里，北墙一条观察窗正对试车台 */
export const BUNKER = { x0: 266, x1: 326, z0: 150, z1: 214, h: 34, win: { y0: 6, y1: 31, x0: 272, x1: 320 } }
/** 测控间里的大屏：立在观察窗前，屏的上方看得见试车台 */
export const SCREEN3 = { x: 296, y: 7.6, z: BUNKER.z0 + 10, w: 19, h: 8.4 }
/** 管廊：从罐区接到试车台 */
export const RACK = { x0: 40, x1: STAND.x - STAND.half, z: -26, y: 20 }
export const ROAD_Z = 30
