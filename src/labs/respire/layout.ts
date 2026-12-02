// 酶和细胞呼吸 · 大场景的尺寸和各课的位置（单独一个文件，场景里的各个部分都从这里取，免得互相引用）。
import type { V3 } from './kit'

export const M = 4, TOP = 0.9 * M          // 1 m 在画面里多长；实验台台面高
export const HALL = { x0: -64, x1: 84, z0: -14, z1: 12, h: 24, mid: -6 }   // mid：化验室和发酵车间的分界
export const BENCH = { z0: -13.6, z1: -10.6 }
/** 实验台上的器材摆在 z = BZ 这条线上 */
export const BZ = -12.0
/** 各课的位置（x） */
export const ST = { l1: -52, l2: -40, l3: -27, l4: -14, l5: 6, tank: 36, cold: 60, yog: 72, run: 96 }
/** 发酵罐区：三只罐的中心 x 和 z */
export const TANKS = { xs: [23, 36, 49], z: -6 }
/** 放大出来的酵母细胞的原点 */
export const CELL: V3 = [420, 0, 0]

