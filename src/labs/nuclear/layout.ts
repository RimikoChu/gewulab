// 大场景的位置表：厂区、计量楼里的每一间、各课的机位。
// 厂区按 1 m = P 个画面单位画，计量楼和展厅里的器材小，按 1 m = M 个单位画；两处用米写，到这里统一换算。
import * as THREE from 'three'
import type { V3 } from './geo'

export const M = 6, P = 0.4
/** 室内部分在世界里的位置：在厂区的南面 */
export const INDOOR: V3 = [0, 0, 600]

/** 计量楼和展厅的房间：x、y 是房间中间的地面，w 宽、d 深、h 高（m）。后墙都在 z = 0，朝镜头的一面敞开 */
export const ROOMS = {
  l1: { x: 0, y: 0, w: 8.6, d: 7, h: 4.2, name: '射线检定室' },
  l2: { x: 9.2, y: 0, w: 8.6, d: 7, h: 4.4, name: '核素图墙' },
  l3: { x: 18.4, y: 0, w: 8.6, d: 7, h: 4.2, name: '计数室' },
  x1: { x: -11, y: 0, w: 12, d: 13, h: 4.2, name: '检定室的长导轨' },
  l4: { x: 0, y: 5, w: 8.6, d: 7, h: 4.2, name: '仪表校验间' },
  l5: { x: 9.2, y: 5, w: 8.6, d: 7, h: 4.2, name: '质谱室' },
  l7: { x: -28, y: 0, w: 14, d: 11, h: 7.5, name: '展厅' },
} as const
export type RoomKey = keyof typeof ROOMS
/** 房间里的一点（m）在世界里的坐标 */
export const at = (r: RoomKey, x: number, y: number, z: number): V3 => [INDOOR[0] + (ROOMS[r].x + x) * M, INDOOR[1] + (ROOMS[r].y + y) * M, INDOOR[2] + z * M]
/** 厂区里的一点（m）在世界里的坐标 */
export const atP = (x: number, y: number, z: number): V3 => [x * P, y * P, z * P]

export interface Spot { target: THREE.Vector3; span: [number, number]; view: [number, number]; out: boolean; room?: RoomKey; free?: boolean }
const inside = (room: RoomKey, x: number, y: number, z: number, w: number, h: number, view: [number, number], free = false): Spot => ({ target: new THREE.Vector3(...at(room, x, y, z)), span: [w * M, h * M], view, out: false, room, free })
const outside = (x: number, y: number, z: number, w: number, h: number, view: [number, number]): Spot => ({ target: new THREE.Vector3(...atP(x, y, z)), span: [w * P, h * P], view, out: true })

/** 各课的机位（m）：带后缀的是这一课里镜头会飞去的第二处 */
export const SPOT = {
  l1: inside('l1', -0.1, 1.27, 2.2, 2.08, 0.78, [-0.34, 0.31]),
  l2: inside('l2', 1.55, 2.35, 0.2, 3.1, 1.95, [0.1, 0.02]),
  l2w: inside('l2', 0, 2.02, 0.2, 6.1, 2.9, [0.0, 0.03]),
  l3: inside('l3', 0.08, 1.74, 1.5, 2.62, 1.35, [0.16, 0.08]),
  l4: inside('l4', 0.05, 1.74, 1.5, 2.55, 1.75, [-0.16, 0.06]),
  l5: inside('l5', 0.3, 1.82, 1.4, 2.75, 1.85, [0.08, 0.06]),
  l6: outside(4.4, 11.6, 0, 20.5, 14.2, [0.1, 0.08]),
  l6w: outside(47, 20, 0, 126, 54, [-0.08, 0.19]),
  l7: inside('l7', 0.46, 1.5, 4.2, 4.5, 2.5, [-0.1, 0.17]),
  l7s: inside('l7', 0.2, 6.2, 3.4, 5.4, 3.2, [0.1, -0.62], true),
  x1: inside('x1', -0.72, 1.42, 2.2, 4.4, 1.0, [-0.6, 0.03]),
  x2: outside(49, 15, 0, 126, 50, [0.04, 0.19]),
  x3: inside('l3', -0.3, 4.17, 2.6, 0.175, 0.085, [-0.22, -0.26], true),
  q: outside(33, 22, 0, 132, 54, [0.56, 0.12]),
} as const satisfies Record<string, Spot>
export type SpotKey = keyof typeof SPOT
