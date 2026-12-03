// 大场景的位置表。三片地方在同一个世界里：峡谷（1 个单位 = 40 m）、崖顶的室外（1 m = R 个单位）、实验室的房间（1 m = M 个单位）。
// 各处都用米写，到这里统一换算。各课的机位也在这里。
import * as THREE from 'three'
import type { V3 } from './geo'

export const M = 6, R = 1.6
export const ROOM0: V3 = [0, 0, 900], RIM0: V3 = [0, 0, 480]
/** 房间：x 是房间中间，w 宽、d 深、h 高（m）。后墙在 z = 0，朝镜头的一面敞开 */
export const ROOMS = { l3: { x: 0, w: 9, d: 7, h: 4.4 }, l5: { x: 10, w: 9, d: 7, h: 4.4 } } as const
export type RoomKey = keyof typeof ROOMS
export const inRoom = (r: RoomKey, x: number, y: number, z: number): V3 => [ROOM0[0] + (ROOMS[r].x + x) * M, ROOM0[1] + y * M, ROOM0[2] + z * M]
/** 崖顶室外的几处（m）：长廊的“今天”一端、洞穴、院子。台地的边在 z = −56 */
export const YARD = { gallery: [0, 0, 0], cave: [-90, -6, -44], yard: [34, 0, -6] } as const
export const onRim = (k: keyof typeof YARD, x: number, y: number, z: number): V3 => [RIM0[0] + (YARD[k][0] + x) * R, RIM0[1] + (YARD[k][1] + y) * R, RIM0[2] + (YARD[k][2] + z) * R]

export interface Spot { zone: 'canyon' | 'rim' | 'room'; target: THREE.Vector3; span: [number, number]; view: [number, number]; free?: boolean; fog?: [number, number] }
const c = (x: number, y: number, z: number, w: number, h: number, az: number, el: number): Spot => ({ zone: 'canyon', target: new THREE.Vector3(x, y, z), span: [w, h], view: [az, el] })
const o = (k: keyof typeof YARD, x: number, y: number, z: number, w: number, h: number, az: number, el: number, fog?: [number, number]): Spot => ({ zone: 'rim', target: new THREE.Vector3(...onRim(k, x, y, z)), span: [w * R, h * R], view: [az, el], fog })
const i = (r: RoomKey, x: number, y: number, z: number, w: number, h: number, az: number, el: number, free = false): Spot => ({ zone: 'room', target: new THREE.Vector3(...inRoom(r, x, y, z)), span: [w * M, h * M], view: [az, el], free })
export const SPOT = {
  l1: c(0.3, 8.1, -2, 21, 15.6, 0.16, 0.12),
  l1x: c(-0.6, 7.6, -2, 13, 10, 0.1, 0.1),
  l1r: c(0.3, 6.6, -4, 21, 15.6, 0.1, 0.3),
  l2: c(-48.8, 7.6, 4, 21.5, 15.6, -0.02, 0.1),
  l2n: c(-40, 7.4, -1, 17, 15.6, 0.1, 0.1),
  l1t: c(-2, 9.6, -1, 13, 11, 0.04, 0.05),
  l3: i('l3', 0, 1.075, 1.36, 1.4, 1.1, 0, 0.62),
  l4: o('cave', 0.2, 0.74, -0.9, 3.0, 2.2, 0.04, 0.22, [170, 800]),
  l5: i('l5', 0.0, 1.69, 1.1, 2.66, 1.9, 0.02, 0.1),
  l5w: i('l5', -3.1, 1.78, 0.1, 2.15, 1.65, -0.14, 0.02),
  l6: c(2.2, 7.3, 1, 15.8, 14.8, 0.5, 0.02),
  l7: o('gallery', 0.42, 0.98, -3.4, 5.1, 3.9, 0.0, 0.25, [170, 900]),
  l7a: o('gallery', 0, 0.95, -39.5, 7, 5.2, 0.16, 0.17, [170, 900]),
  l7b: o('gallery', 0.15, 0.4, -1.75, 4.3, 2.6, 0.04, 0.36, [170, 900]),
  l7d: o('gallery', 2.35, 1.78, -4.8, 4.4, 3.3, 0.42, 0.06, [170, 900]),
  l7c: o('gallery', 0.9, 0.75, -5.0, 6.8, 4.5, -0.56, 0.2, [170, 900]),
  x1: o('yard', 0, 1.42, 0, 2.95, 2.0, 0.1, 0.1, [170, 900]),
  x2: i('l5', 0.6, 1.66, 0.9, 2.3, 1.75, -0.22, 0.1),
  x3: o('gallery', 0.1, 0.75, -18.9, 4.9, 3.3, -0.12, 0.2, [170, 900]),
  q: c(-4, 8.2, -1, 22, 16.2, -0.5, 0.09),
} satisfies Record<string, Spot>
export type SpotKey = keyof typeof SPOT
