// 海边盐化工厂的总平面：各处设备、建筑、器材的位置和大小（单位 m）。x 自西向东：海、盐田、精制车间、化验楼、
// 电解车间、漂白液工段、提溴工段、提镁工段；码头在最西头的海边。镜头一般从 +z 往 −z 看，剖面都朝 +z。

/** 海：x 小于 SEA.x 是海，海面高 SEA.y */
export const SEA = { x: -206, y: -1.4 } as const
/** 盐田：x、z 的范围；每格池子的长宽；土埂高 */
export const SALT = { x0: -200, x1: -112, z0: -78, z1: 6, cw: 11, rw: 10, berm: 0.45 } as const
/** 纳潮闸：在海堤上 */
export const GATE = { x: -203, z: 8.6 } as const
/** 精制车间：钢结构厂房，朝镜头一面敞开；操作台在 TABLE */
export const WORK = { x0: -102, x1: -74, z0: -18, z1: 6, eave: 9, ridge: 11 } as const
export const TABLE = { x: -86, z: -0.6, top: 0.9, w: 1.8, d: 0.8 } as const
/** 化验楼：一层敞着门脸；靠后墙一条化验台（台面高 TOP），器材摆在 z = BZ 这条线上 */
export const HALL = { x0: -62, x1: -18, z0: -9, z1: 3, h: 4.4 } as const
export const BENCH = { z0: -8.95, z1: -8.0, top: 0.9 } as const
export const TOP = BENCH.top, BZ = -8.45
/** 化验台上各处的中心（x）：水槽台、加热台、通风橱、漂白台；漂白台左手边后墙上开一扇窗 */
export const ST = { sink: -54, heat: -45, hood: -35.5, bleach: -26.2 } as const
export const HOOD = { x: ST.hood, w: 2.0, d: 0.86, h: 1.25 } as const
export const WIN = { x: -26.86, y0: 1.04, y1: 2.3, w: 0.9 } as const
/** 电解车间（只看外观）：x、z 的范围、檐高 */
export const ELEC = { x0: -8, x1: 30, z0: -34, z1: -10, h: 11 } as const
/** 管廊：电解车间出来的氯气、氢气总管沿它往东送 */
export const RACK = { z: -13, x0: -6, x1: 182, y: [6.4, 8.8] } as const
/** 漂白液工段：碱液吸收塔、成品罐 */
export const BLEACH = { x: 42, z: -2, r: 1.2, y0: 1.4, y1: 10.5 } as const
export const BTANK = { x: 48.5, z: -3, r: 2.0, h: 4.6 } as const
/** 提溴工段：酸化氯化罐、吹出塔、吸收塔、蒸馏釜和冷凝器、液溴接收瓶 */
export const BRT = { x: 60, z: 0, r: 2.3, y0: 0.6, h: 5.2 } as const
export const BLOW = { x: 69.5, z: 0, r: 1.5, y0: 1.6, y1: 17 } as const
export const ABS = { x: 78.5, z: 0, r: 1.3, y0: 1.6, y1: 15.5 } as const
export const STILL = { x: 87, z: 0, r: 1.4, y0: 1.2, h: 2.6 } as const
export const COND = { x0: 88.6, x1: 93.2, y: 6.4, r: 0.38, z: 0 } as const
export const RECV = { x: 94.2, z: 0.4 } as const
/** 提镁工段：贝壳堆、石灰窑、消化池、沉淀池、过滤机、溶解槽、脱水炉、电解槽、镁锭、盐酸合成炉 */
export const MGL = {
  pile: { x: 109, z: 5 }, kiln: { x: 116, z: 0, r: 2.6, h: 10.5 }, slake: { x: 124.5, z: 1, w: 5, d: 3.4, h: 1.8 },
  pond: { x: 136, z: 0, r: 7, h: 2.6 }, filter: { x: 147.5, z: 0.5 }, dis: { x: 154.5, z: 0, r: 1.8, h: 4 },
  dry: { x: 161.5, z: 0, w: 4.2, d: 3, h: 4.6 }, cell: { x: 170, z: 0.4, w: 6.4, d: 2.8, h: 2.6 }, ingot: { x: 177.5, z: 1.5 },
  hcl: { x: 165, z: -8.2, r: 0.9, h: 8.5 },
} as const
/** 码头：海边的木码头，晒海带的棚子、小实验台、海水蒸馏装置 */
export const WHARF = { x0: -232, x1: -204, z0: 12, z1: 30 } as const
export const SHED = { x: -219, z: 14.6, w: 9, d: 5, h: 3.2 } as const
export const KTABLE = { x: -217.5, z: 19.2, top: 0.85 } as const
export const DTABLE = { x: -212.5, z: 19.6, top: 0.85 } as const
