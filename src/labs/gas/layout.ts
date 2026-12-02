// 气体和热力学定律实验室的布局：潜水训练基地的场馆、训练井、各间屋子在哪里，各课的机位，全间统一的颜色。
// 单独一个文件，场景（world）和各课都从这里取，免得互相引用。1 个单位 = 1 m，镜头都从南（+z）往北看。
import * as THREE from 'three'

export type V3 = [number, number, number]
/** 场馆：西端是训练井，东边沿北墙一字排开五间屋子；南面是池边平台，朝镜头敞开 */
export const HALL = { x0: -28, x1: 62, z0: -12, z1: 8, h: 9 }
/** 训练井：圆心、半径、井壁厚、水面高度（池边平台是 y = 0）、井深。朝镜头的一半在 z = WELL.z 处剖开 */
export const WELL = { x: -14, z: -4, r: 4, wall: 0.45, water: -0.4, depth: 31 }
/** 剖开的范围：x 小于 CUT_X 的地方，z 大于 WELL.z 的部分都切掉了 */
export const CUT_X = -3
/** 仪器架吊在井里的位置（离剖面 0.9 m，整个看得见） */
export const RACK = { x: WELL.x + 0.2, z: WELL.z - 0.9 }
/** 深度 d（m）时气缸轴线的高度 */
export const rackY = (d: number) => WELL.water - Math.max(0.45, d)
/** 各间屋子：中心 x 和东西两道隔墙；隔墙从北墙伸出 BAY_D 深 */
export const BAY = {
  bottle: { x: 3, x0: -2, x1: 8, name: '气瓶间' },
  bench: { x: 13, x0: 8, x1: 18, name: '设备检验间' },
  fill: { x: 22, x0: 18, x1: 26, name: '充气站' },
  chamber: { x: 32, x0: 26, x1: 38, name: '减压舱室' },
  pump: { x: 44, x0: 38, x1: 50, name: '高压气泵机房' },
  engine: { x: 56, x0: 50, x1: 62, name: '机房东头' },
}
export const BAY_D = 7
/** 台面高度 */
export const TOP = 0.9

/** 全间统一的颜色：压强、体积、温度（热 / 冷）、功、吸热、放热 */
export const COL = { p: '#8fb4ff', V: '#7fe3d4', hot: '#ff9a4a', cold: '#6fb7ff', W: '#ffd24a', Qin: '#ff7a3d', Qout: '#58a6ff', ok: '#7fe3d4' }

export interface Spot { target: THREE.Vector3; span: [number, number]; view: [number, number]; where: 'well' | 'room' | 'hall' }
const spot = (x: number, y: number, z: number, w: number, h: number, view: [number, number], where: Spot['where'] = 'room'): Spot => ({ target: new THREE.Vector3(x, y, z), span: [w, h], view, where })
const cache = new Map<string, Spot>()
const memo = (k: string, f: () => Spot) => { let v = cache.get(k); if (!v) { v = f(); cache.set(k, v) } return v }
/** 第 1 课：气缸在深度 d 处的机位（剖面平视，镜头跟着仪器架；每半米一个，仪器架走的时候镜头一路跟着） */
export const wellSpot = (d: number) => { const k = Math.round(d * 2) / 2; return memo(`w${k}`, () => spot(RACK.x + 0.1, rackY(k) - 0.01, RACK.z, 1.3, 0.8, [0, 0.02], 'well')) }
/** 拓展 1：提升袋在深度 d 处的机位（略偏一点的平视） */
export const bagSpot = (d: number) => { const k = Math.round(d * 2) / 2; return memo(`b${k}`, () => spot(WELL.x - 1.6, WELL.water - Math.max(0.9, k) + 0.25, WELL.z - 1.2, 2.4, 1.6, [0.16, 0.04], 'well')) }
/** 各课的机位：每一处的远近和角度都不一样 */
export const SPOT = {
  l2: spot(BAY.bottle.x + 0.05, 0.62, -8.1, 1.5, 1.15, [-0.3, 0.26]),
  l3: spot(BAY.bench.x + 0.04, TOP + 0.36, -8.2, 1.05, 0.86, [0.04, 0.12]),
  l4: spot(BAY.fill.x - 0.45, 0.98, -10.9, 2.15, 1.6, [0.12, 0.1]),
  l5: spot(BAY.chamber.x + 0.75, 1.85, -8.4, 6.0, 2.4, [-0.1, 0.09]),
  l6: spot(BAY.pump.x - 0.08, TOP + 0.2, -8.0, 0.98, 0.52, [0.22, 0.12]),
  l7: spot(BAY.engine.x - 0.45, 1.9, -9.8, 3.1, 1.75, [-0.1, 0.07]),
  xb: spot(BAY.chamber.x - 1.5, 1.0, -7.8, 2.1, 1.35, [0.1, 0.12]),
  xc: spot(BAY.fill.x + 2.85, 0.7, -10.4, 2.1, 1.3, [-0.22, 0.2]),
  q: spot(-12.2, -2.2, -5.2, 10.5, 8.5, [0.24, 0.36], 'hall'),
}
export type SpotKey = keyof typeof SPOT
