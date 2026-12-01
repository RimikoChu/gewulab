// 牛顿运动定律实验室的布局：分拣中心厂房、各处器材的位置、各课的机位、全间统一的颜色。
// 单独一个文件，场景（world）和各课都从这里取，免得互相引用。1 个单位 = 1 m；x 自西向东，镜头都从南（+z，剖开的那面墙）往北看。
import * as THREE from 'three'

export type V3 = [number, number, number]
/** 厂房：东西两端、北墙、南面剖开处，檐口高度 */
export const HALL = { x0: -46, x1: 54, z0: -22, z1: 4, h: 12.5 }
/** 调试间（玻璃隔间）和里面的测试轨道：轨道起点（小车出发处）在 x0，向东 3 m；轨面高度 top */
export const ROOM = { x0: -35, x1: -24, z0: -7, z1: -0.6 }
export const TRK = { x0: -31.2, z: -3.4, top: 0.52 }
/** 调试间里的小实验台（拓展 1） */
export const DESK = { x: -26.6, z: -5.6, top: 0.82 }
/** 一层主通道：机器人从 x0 出发，向东走 */
export const AISLE = { x0: -21, z: -0.2 }
/** 北侧环线：牵引车车头起步时的位置 */
export const LOOP = { x: -2, z: -15.2 }
/** 夹层（二层平台）和滑槽：槽顶在夹层边上，向西斜下来，接水平缓冲段 */
export const MEZZ = { x0: 22, x1: 35, z0: -14, z1: -3, y: 3 }
export const CH = { top: 22, z: -8.6 }
/** 货梯井：轿厢地板在一层时 y = 0，三层 10 m */
export const LIFTP = { x: 38.6, z: -8.6 }
/** 主分拣线：水平皮带机，上包点在 x0，出口在 x0 + 5 */
export const BELTP = { x0: 41.2, z: -1.4, top: 0.8 }
/** 包装检测角的跌落试验机 */
export const DROPP = { x: 47.2, z: -12.6 }
/** 爬坡皮带：下端在东边地面附近，向西爬到夹层上方 */
export const RAMPP = { x: 50, z: -19.2, y: 0.9 }

/** 全间统一的颜色：动力 / 拉力、阻力 / 摩擦力、合力、加速度、速度、重力、支持力 */
export const COL = { F: '#5ab4ff', f: '#ff6b6b', net: '#ffd24a', a: '#ffa040', v: '#7be08a', G: '#e6ebf0', N: '#5ab4ff', ok: '#7fe3d4', warn: '#ff9a7a' }

export interface Spot { target: THREE.Vector3; span: [number, number]; view: [number, number]; key: number }
const spot = (x: number, y: number, z: number, w: number, h: number, view: [number, number], key = 0.6): Spot => ({ target: new THREE.Vector3(x, y, z), span: [w, h], view, key })
/** 各课的机位：同一处的两课靠高低和远近区分 */
export const SPOT = {
  l1: spot(TRK.x0 + 1.75, TRK.top + 0.28, TRK.z, 2.9, 1.0, [-1.0, 0.15]),
  l2: spot(TRK.x0 + 1.35, TRK.top + 0.25, TRK.z, 2.7, 1.2, [-0.62, 0.42]),
  l3a: spot(AISLE.x0 + 1.4, 1.45, AISLE.z, 5.2, 2.6, [-1.0, 0.13]),
  l3b: spot(AISLE.x0 + 9.4, 1.45, AISLE.z, 5.2, 2.6, [-1.0, 0.13]),
  l3c: spot(AISLE.x0 + 21.4, 1.45, AISLE.z, 5.2, 2.6, [-1.0, 0.13]),
  l4: spot(LOOP.x - 1.9, 1.1, LOOP.z, 5.4, 2.0, [0.95, 0.14]),
  l4c: spot(LOOP.x + 1.75, 0.55, LOOP.z, 2.4, 1.0, [0.3, 0.22]),
  l5: spot(CH.top - 2.6, 2.05, CH.z, 6.6, 3.8, [0.04, 0.1]),
  l5w: spot(CH.top - 7.0, 1.4, CH.z, 13.2, 3.4, [0.0, 0.12]),
  l5t: spot(CH.top - 1.2, 2.5, CH.z, 4.2, 1.9, [0.18, 0.12]),
  l6: spot(LIFTP.x - 0.2, 1.45, LIFTP.z, 4.4, 4.2, [0.08, 0.06]),
  l6t: spot(LIFTP.x - 0.2, 11.45, LIFTP.z, 4.4, 4.2, [0.08, 0.02]),
  l7: spot(BELTP.x0 + 2.2, 1.15, BELTP.z, 4.6, 1.5, [0.5, 0.17]),
  xa: spot(DESK.x + 0.05, DESK.top + 0.1, DESK.z, 1.15, 0.5, [-0.4, 0.3]),
  xb: spot(DROPP.x, 1.05, DROPP.z, 2.1, 2.2, [-0.3, 0.12]),
  xc: spot(RAMPP.x - 3.2, RAMPP.y + 0.9, RAMPP.z, 6.6, 2.4, [-0.5, 0.16]),
  q: spot(3, 7.2, -9, 30, 9, [-0.25, 0.16], 0),
}
export type SpotKey = keyof typeof SPOT
/** 由世界画“不在这一课时”的样子的几处器材 */
export type StKey = 'track' | 'robot' | 'tug' | 'chute' | 'lift' | 'belt' | 'drop' | 'ramp' | 'desk'
