// 闭合电路实验室的布局：电池检测间的尺寸、北墙工作台上各格的位置、各课的机位、全间统一的颜色。
// 单独一个文件，场景（world）和各课的器材（sceneN）都从这里取，免得互相引用。1 个单位 = 1 m。
import * as THREE from 'three'
import type { V3 } from './physics'

/** 屋子：东西 x0–x1、南北 z0（北墙）–z1（南面朝镜头剖开）、层高 */
export const ROOM = { x0: -7.4, x1: 7.6, z0: -3.2, z1: 3.0, h: 3.3 }
/** 北墙的工作台：台面高、前沿和后沿的 z、东西两头 */
export const BENCH = { top: 0.9, zf: -2.42, zb: -3.18, x0: -3.5, x1: 5.1 }
/** 器材在台面上的中线（z） */
export const BZ = -2.76
/** 工作台上各格的中心（x）：电池架、负载台、电子负载、伏安法台、万用表台 */
export const ST = { l1: -2.65, l2: -0.95, l3: 0.75, l4: 2.45, l7: 4.15 }
/** 举升架（西头）：车的中心 */
export const LIFT = { x: -5.25, z: -1.55, deck: 0.42 }
/** 充电柜（东头靠北墙）和线材架旁的小台 */
export const CAB = { x: 6.35, z: -2.75 }
export const WIRE_T = { x: 6.55, z: -0.2, top: 0.86 }

/** 全间统一的颜色：电流、电势升高、电势降低、发热、旧电池、新电池、待测电池 */
export const COL = { cur: '#ffd34d', up: '#5cc8ff', down: '#ff8a3d', hot: '#ff4d2a', old: '#ff9f43', new: '#5cc8ff', unk: '#7dffb0', mech: '#7dffb0', inner: '#ff6b6b', coil: '#ffb020' }

export interface Spot { target: THREE.Vector3; span: [number, number]; view: [number, number]; light: V3 }
function spot(t: V3, span: [number, number], view: [number, number], light?: V3): Spot {
  return { target: new THREE.Vector3(...t), span, view, light: light ?? [t[0] - 0.9, t[1] + 2.1, t[2] + 1.9] }
}
export const SPOT = {
  l1: spot([ST.l1 + 0.03, 1.04, BZ + 0.02], [0.88, 0.46], [0.04, 0.3]),
  l2: spot([ST.l2 + 0.04, 1.2, BZ - 0.06], [1.08, 0.74], [-0.1, 0.24]),
  l3: spot([ST.l3 - 0.03, 1.04, BZ + 0.0], [0.7, 0.36], [0.04, 0.26]),
  l4: spot([ST.l4 + 0.03, 0.96, BZ + 0.1], [0.86, 0.44], [0.12, 0.72]),
  l5: spot([ST.l3 - 0.02, 1.04, BZ + 0.02], [0.68, 0.38], [-0.5, 0.3], [ST.l3 - 1.6, 2.6, BZ + 1.6]),
  l6: spot([LIFT.x + 0.2, 0.9, LIFT.z], [1.95, 0.95], [0.12, 0.14], [LIFT.x + 0.8, 2.8, LIFT.z + 2.2]),
  l7: spot([ST.l7 - 0.06, 1.03, BZ + 0.04], [0.62, 0.32], [-0.02, 0.36]),
  xbad: spot([CAB.x - 0.03, 0.98, CAB.z + 0.45], [1.3, 0.5], [-0.12, 0.3], [CAB.x - 1.2, 2.6, CAB.z + 2.4]),
  xlamp: spot([LIFT.x - 0.55, 1.0, LIFT.z], [1.7, 0.85], [-0.62, 0.2], [LIFT.x - 1.2, 2.7, LIFT.z + 2]),
  xwire: spot([WIRE_T.x - 0.05, 0.98, WIRE_T.z], [0.95, 0.46], [-0.1, 0.42], [WIRE_T.x - 1, 2.6, WIRE_T.z + 1.8]),
  q: spot([ST.l1 + 1.3, 1.1, BZ + 0.2], [3.0, 1.3], [-0.45, 0.3], [ST.l1 - 0.5, 2.8, BZ + 2]),
}
export type SpotKey = keyof typeof SPOT
