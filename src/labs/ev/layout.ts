// 电动汽车实验室的布局：各课在工厂里的位置、机位、全间统一的颜色，以及“车开到哪了”这个量。
// 单独一个文件，场景（world）和各课的器材（sceneN）都从这里取，免得互相引用。1 个单位 = 1 m。
import * as THREE from 'three'
import type { V3 } from './physics'

/** 电池车间的范围和高度 */
export const HALL = { x0: -34, x1: 6, z0: -8, z1: 12, h: 10 }
/** 车间里四个工位的位置（x）；都在 z = ZS 这条线上 */
export const ST = { l1: -27, l2: -19, l3: -11, l4: -2 }
export const ZS = -2
/** 充电场里停车位的中心；跑道起点线上车的位置；坡道（另一条道）的起点 */
export const YARD: V3 = [17, 0, 3]
export const START: V3 = [40, 0, 30]
export const RAMP = { x0: 70, z: 21, len: 600 }
/** 跑道两旁重复出现的东西（灯杆、里程牌）每隔多远重复一次 */
export const PERIOD = 100

/** 全间统一的颜色：锂离子、电子、电流、力、热、磁场 */
export const COL = { li: '#7dffb0', e: '#5cc8ff', cur: '#ffd34d', F: '#ff4fa0', f: '#eef4ff', hot: '#ff5a2a', N: '#d8402f', S: '#2d62c4', hv: '#ff8a1e', cool: '#59d2ff' }

/**
 * 车在跑道上开出去多远：p 是车离开停车点的位移。镜头看向的点不动，世界朝反方向平移这么多，
 * 等价于镜头跟着车走。开车的那几课每帧改它，离开时归零。
 */
export const DRIVE = { p: new THREE.Vector3() }

export interface Spot { target: THREE.Vector3; span: [number, number]; view: [number, number]; light: V3; indoor: boolean; fog: [number, number] }
function spot(t: V3, span: [number, number], view: [number, number], indoor: boolean, fog: [number, number] = indoor ? [16, 90] : [90, 420]): Spot {
  return { target: new THREE.Vector3(...t), span, view, indoor, fog, light: [t[0] - 1.8, t[1] + 3.4, t[2] + 2.6] }
}
export const SPOT = {
  l1: spot([ST.l1, 1.4, ZS], [1.95, 1.3], [0.14, 0.13], true),
  l2: spot([ST.l2 + 0.1, 0.98, ZS], [1.05, 0.55], [-0.32, 0.5], true),
  l3: spot([ST.l3 + 0.42, 0.8, ZS], [3.2, 1.5], [-0.42, 0.66], true),
  l4: spot([ST.l4 + 0.12, 0.98, ZS], [1.65, 0.9], [0.5, 0.3], true),
  l5: spot([START[0], 0.72, START[2]], [5.1, 2.05], [0.6, 0.32], false),
  l6: spot([START[0] - 0.5, 0.56, START[2]], [4.4, 1.8], [-0.72, 0.24], false),
  l7: spot([YARD[0] - 1.55, 1.35, YARD[2] + 1.0], [6.6, 1.9], [0.2, 0.2], false),
  x: spot([START[0] + 0.6, 0.6, START[2]], [5.6, 2.4], [-1.06, 0.42], false),
  q: spot([14.2, 2.3, 3.4], [9.6, 3.2], [0.58, 0.2], false, [120, 600]),
}
export type SpotKey = keyof typeof SPOT
