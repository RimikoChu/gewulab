// 统计和概率分布的地图：质检车间的范围、各课器材的位置、各处的机位。
// x 向东，z 向南，y 向上，单位 m。车间 x −30 ~ 30，z −12 ~ 12，檐高 8 m，南墙朝镜头敞开。
import * as THREE from 'three'

export const HALL = { x0: -30, x1: 30, z0: -12, z1: 12, h: 8 }
/** 各课器材的位置（地面上的一点） */
export const POS = {
  rack: { x: -25, z: -4 },          // 第 1 课：料架（正面朝南）
  gauge: { x: -17, z: 2 },          // 第 2 课：测量工位
  latheA: { x: -8, z: -8 },         // 第 3 课：机床 A
  latheC: { x: -2, z: -8 },         // 第 3 课：机床 C
  check: { x: 4, z: 2 },            // 第 4 课：包装抽检台
  sorter: { x: 13, z: -3 },         // 第 5 课：全检线
  plate: { x: 22, z: -8 },          // 第 6 课：检验平台
  board: { x: 24, z: 4 },           // 第 7 课：班组看板
  galton: { x: -28.2, z: 6.6 },     // 拓展：钉板
  trace: { x: -25.6, z: 7.4 },      // 拓展：追溯台
} as const
/** 首件检验台：在各自机床的南边 */
export const INSPECT = { A: { x: POS.latheA.x + 0.2, z: POS.latheA.z + 2.1 }, C: { x: POS.latheC.x + 0.2, z: POS.latheC.z + 2.1 } }

type Spot = { target: THREE.Vector3; span: [number, number]; view: [number, number] }
const s = (x: number, y: number, z: number, span: [number, number], az: number, el: number): Spot => ({ target: new THREE.Vector3(x, y, z), span, view: [az, el] })
/** 各处的机位：target 看向哪里，span 画面里要装下的宽和高，view 方位角（0 = 从南往北看）和仰角 */
export const SPOT = {
  rack: s(-24.42, 1.2, -3.7, [4.55, 2.45], 0.08, 0.12),
  gauge: s(-17.04, 1.2, 2.12, [1.0, 0.5], 0.03, 0.05),
  gaugeWide: s(-17.07, 1.2, 2.12, [1.35, 0.78], 0.05, 0.22),
  inspA: s(INSPECT.A.x - 0.36, 0.97, INSPECT.A.z - 0.13, [0.58, 0.32], 0.22, 0.25),
  inspC: s(INSPECT.C.x - 0.36, 0.97, INSPECT.C.z - 0.13, [0.58, 0.32], -0.18, 0.25),
  inspWide: s(INSPECT.A.x - 0.02, 1.05, INSPECT.A.z - 0.05, [1.45, 0.85], 0.12, 0.42),
  check: s(4.0, 1.35, 2.0, [3.8, 1.95], 0.0, 0.1),
  checkDesk: s(3.72, 1.0, 2.45, [1.25, 0.72], 0.1, 0.42),
  checkNear: s(3.0, 1.25, 2.0, [2.6, 1.55], 0.12, 0.22),
  sorter: s(12.75, 1.6, -2.85, [4.0, 3.15], 0.0, 0.1),
  plate: s(21.8, 0.92, -7.95, [1.55, 0.85], 0.1, 0.55),
  plateWide: s(21.95, 0.92, -7.95, [1.95, 1.05], 0.1, 0.55),
  board: s(23.72, 1.2, 4.05, [2.45, 1.55], -0.1, 0.34),
  galton: s(-28.2, 1.15, 6.75, [1.75, 2.1], 0.05, 0.08),
  trace: s(-25.6, 0.95, 7.45, [1.9, 1.05], 0.1, 0.62),
  over: s(-2, 2.6, 0, [44, 12], -0.18, 0.36),
} satisfies Record<string, Spot>
export type SpotKey = keyof typeof SPOT
