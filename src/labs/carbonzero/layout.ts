// 产业园的总平面：每一处设施在哪、多大。x 向东，z 向南，y 向上，单位 m。山在西边和北边，海在东边。
// 各个场景文件和各课都从这里取位置，改布局只改这里。

/** 海岸线（以东是海）、海面高度、海水朝镜头剖开的那个面（z）和剖开的那一段到哪（x） */
export const SEA = { shore: 205, y: -1.2, cutZ: 45, cutX1: 440, floor: -26 }
/** 海底离海面多深（m，示意）：岸脚 3 m，往东很快到 16–20 m */
export const seaDepth = (x: number) => { const k = Math.min(1, Math.max(0, (x - SEA.shore) / 40)); return 3 + 13 * (k * k * (3 - 2 * k)) + Math.min(4, Math.max(0, (x - 245) / 50)) }
export const seabedY = (x: number) => SEA.y - seaDepth(x)

/** 注入井下方的地下剖面：一个朝南开口的“坑”，北壁是剖面。竖直方向 1 m 画成 25 m */
export const PIT = { x0: 60, x1: 160, z0: 10, z1: 46, scale: 25 }
/** 真实深度（m）→ 剖面上的 y */
export const depthY = (d: number) => -d / PIT.scale
/** 剖面画到多深（真实 m） */
export const PIT_DEPTH = 1550

/** 人工林：三块，由西往东是幼龄、中龄、成熟；z0–z1 是南北范围，林缘在 z1，朝镜头剖开 */
export const FOREST = {
  young: { x0: -318, x1: -272, h: 4.5, gap: 3.0 },
  mid: { x0: -262, x1: -214, h: 13, gap: 4.4 },
  old: { x0: -204, x1: -160, h: 22, gap: 6.2 },
  z0: -96, z1: 18,
}
/** 林缘的土壤剖面：在中龄林南边挖开的一条沟，北壁是剖面 */
export const SOIL = { x0: -258, x1: -220, z0: 18.4, z1: 80, d: 3.2 }
/** 中龄林里的通量观测塔 */
export const FLUX = { x: -236, z: -2, h: 35 }

/** 展示厅前广场上的地球能量收支演示台（台面中心） */
export const DEMO = { x: -120, z: 30, top: 0.92 }
/** 燃气电厂：燃机厂房、余热锅炉、烟囱、汽机房、冷却塔、调压站；厂房南侧的燃料对比台 */
export const PLANT = {
  hall: { x0: -44, x1: -10, z0: -44, z1: -20, h: 22 },
  hrsg: { x0: -6, x1: 10, z0: -40, z1: -24, h: 26 },
  stack: { x: 17, z: -32, h: 60 },
  steam: { x0: -44, x1: -14, z0: -64, z1: -48, h: 18 },
  cool: { x0: 18, x1: 48, z0: -62, z1: -48, h: 12 },
  gas: { x: -58, z: -30 },
  bench: { x: -24, z: -6, top: 0.9 },
}
/** 石灰窑 */
export const KILN = { x: 36, z: -100, h: 34, r: 3.6 }
/** 碳捕集：吸收塔、再生塔、换热器和泵、压缩机房、注入井口 */
export const CCS = {
  abs: { x: 92, z: -14, r: 3.0, y0: 2.4, y1: 30 },
  reg: { x: 113, z: -14, r: 2.4, y0: 6.0, y1: 26 },
  comp: { x: 132, z: -18 },
  well: { x: 128, z: 7 },
  stack: { x: 92, z: -14 },
}
/** 碳监测塔、塔下的分析小屋和大屏 */
export const MON = { x: 0, z: 60, h: 80, screen: { x: 9, z: 70 } }
/** 调度中心和楼前的碳账本大屏、车棚 */
export const CTRL = { x: -52, z: 98, screen: { x: -14, z: 168, w: 30, h: 16.9, y0: 7, yaw: 0.35 } }
/** 园区门口的充电站 */
export const CHARGE = { x: -100, z: 112 }
/** 山脊上的风机（x、z） */
export const TURBINES: [number, number][] = [[-300, -560], [-170, -600], [-40, -585], [80, -540], [-430, -520]]

/** 山的高度（m）：北边、西边起伏，靠近园区和海边降到地面以下 */
export function hill(x: number, z: number) {
  const sm = (t: number) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k) }
  const mask = Math.max(sm((-330 - z) / 520), sm((-420 - x) / 320) * sm((60 - z) / 260)) * (1 - sm((x - 90) / 160))
  const n = fbm(x * 0.0022, z * 0.0022) * 0.75 + fbm(x * 0.007 + 3, z * 0.007 - 5) * 0.25
  // 离山远的地方压到很深的地下：山的网格铺到园区和海下面，不能从剖开的坑、海水里露出来
  return mask < 0.02 ? -140 : mask * (20 + 120 * n) - 3
}
function hash(x: number, y: number) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) }
function noise(x: number, y: number) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf)
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1)
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}
export function fbm(x: number, y: number) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < 4; i++) { s += a * noise(x * f, y * f); f *= 2.03; a *= 0.5 } return s / 0.9375 }
