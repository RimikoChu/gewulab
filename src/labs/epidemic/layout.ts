// 大场景的布局：小城的街道、居民楼、学校、菜市场、医院、接种点、车站，河对岸小山上的疾控中心和观景台。
// world、各课的器材都从这里取坐标。1 个单位 = 1 m，x 朝东，z 朝南，城里的地面 y = 0。
import { clamp, sstep } from './parts'

/** 主街：东西向，车行道 z 在 6 到 16，北侧人行道 0 到 6，南侧 16 到 22 */
export const STREET = { z0: 6, z1: 16, north: 0, south: 22, x0: -160, x1: 160 }
/** 南北向的两条支路（x 中心，宽 9 m） */
export const AVENUES = [-92, 92]
/** 城南的一条支路：只在主街以南 */
export const SOUTH_AVE = 0
/** 河：南岸堤顶 z = −34，北岸 −78；水面 y = −2.6 */
export const RIVER = { south: -34, north: -78, water: -2.6 }

/** 居民楼：五个开间，地上六层（一层是门厅和临街的商铺，上面五层住人）。两个长面每层每开间一扇窗，一栋 50 扇，二十栋正好 1000 扇 */
export const BLOCK = { A: { bays: 5, floors: 5, ground: 3.6 } } as const
export type BlockKind = keyof typeof BLOCK
export const BAY = 3.4, FLOOR = 3, DEPTH = 12
export const blockLen = (k: BlockKind) => BLOCK[k].bays * BAY + 1.6
/** 楼：中心 (x, z)，长边沿 x；front 是正门朝哪一边（1 朝南、−1 朝北） */
export interface Block { x: number; z: number; kind: BlockKind; front: 1 | -1; hue: number }
const row = (z: number, front: 1 | -1, xs: number[], h0: number): Block[] => xs.map((x, i) => ({ x, z, kind: 'A', front, hue: (h0 + i * 3) % 5 }))
export const BLOCKS: Block[] = [
  // 主街北侧，正门朝南（第 1 课那户人家在 x = −50.6 那一栋，单元门在最东边的开间）
  ...row(-12, 1, [-140, -116, -92, -70, -50.6, 36, 60, 84, 108, 132], 0),
  // 主街南侧，正门朝北；再往南是第二排
  ...row(34, -1, [-68, -44, -20, 20, 44, 68], 1),
  ...row(68, -1, [-56, -32, 32, 56], 2),
]
/** 全城的窗一共多少扇（要正好 1000） */
export const windowCount = () => BLOCKS.reduce((s, b) => s + BLOCK[b.kind].bays * BLOCK[b.kind].floors * 2, 0)

/** 第 1 课：一位感染者沿主街北侧人行道走过的五处（x），z 都在人行道上 */
export const WALK_Z = 3.2
export const STOPS = [
  { x: -43.8, name: '单元门' }, { x: -30, name: '公交站' }, { x: -16, name: '学校门口' }, { x: 1.5, name: '菜市场' }, { x: 16, name: '街角小广场' },
] as const
/** 学校、菜市场、小广场的范围 [x0, x1, z0, z1] */
export const SCHOOL = [-33, -7, -34, -2] as const
export const MARKET = [-4, 10, -20, -2] as const
export const CORNER = [12, 24, -14, -1] as const

/** 医院（城西）、社区接种点（城东小广场）、长途车站（城南） */
export const HOSPITAL = { x: -134, z: 82, w: 34, d: 18, floors: 5 }
export const HOSP_PLAZA = { x: -134, z: 62 }
export const VACC = { x: 142, z: 56 }
export const STATION = { x: 0, z: 128 }

/** 疾控中心：在河北岸的小山上。地面高 HILL_Y；楼长 48（x）、深 26（z），正面（南面）是玻璃幕墙 */
export const HILL_Y = 42
export const OVERLOOK = { x: -58, z: -138 }
export const CDC = { x: 52, z: -150, w: 48, d: 34, y: HILL_Y }
/** 大厅：一层通高 8 m，占楼的西边三分之二；数据室在东边二层；楼顶平台 */
export const HALL = { x0: CDC.x - 24, x1: CDC.x + 8, z0: CDC.z - 17, z1: CDC.z + 17, h: 8 }
export const DATA = { x0: CDC.x + 8.3, x1: CDC.x + 24, z0: CDC.z - 17, z1: CDC.z + 1, y: CDC.y + 4.4, h: 4 }
export const ROOF_Y = CDC.y + 8.9
/** 数据室的大桌：靠北墙，墙上是软木报告板 */
export const DESK = { x: (DATA.x0 + DATA.x1) / 2, z: DATA.z0 + 1.6, y: DATA.y + 0.76 }
/** 水柜在大厅里的位置：靠南边的玻璃幕墙，并排在 x 方向 */
export const TANKS = { x: CDC.x - 9, z: CDC.z + 12 }

/** 观景台的地面高度 */
export const OVERLOOK_Y = 41
// ---------- 地面高度 ----------
/** 城里是平的；河道往下凹；过了北岸往上是小山，山顶留出疾控中心的平台和观景台 */
export function ground(x: number, z: number) {
  if (z >= RIVER.south) return 0
  if (z > RIVER.north) return -6     // 河床：两岸是直的石砌堤
  const k = sstep(RIVER.north - 6, RIVER.north - 70, z)
  let h = 46 * k * (0.75 + 0.25 * Math.cos(x / 260)) + 3.5 * Math.sin(x * 0.035 + z * 0.02) * k + 2 * Math.sin(x * 0.09 - z * 0.06) * k
  h *= clamp(1 - Math.max(0, Math.abs(x) - 170) / 120, 0.25, 1)
  // 疾控中心的平台、观景台：推平
  const flat = (cx: number, cz: number, R: number, y: number) => { const d = Math.hypot(x - cx, z - cz); if (d < R) h = h + (y - h) * sstep(R, R * 0.45, d) }
  flat(CDC.x, CDC.z, 54, HILL_Y)
  flat(OVERLOOK.x, OVERLOOK.z - 2, 24, OVERLOOK_Y)
  return h
}

