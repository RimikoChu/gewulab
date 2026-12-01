// 物质进出细胞实验室的计算核心。画面、读数、任务判定、随堂检测都从这里取数，界面文件里不做计算。
// 取值约定写在规格卡 docs/specs/membrane.md 的总览里：蔗糖溶液用 g/mL，运输速率是相对值，模型参数都是示意。

// ---------- 第 1 课：渗透作用 ----------
/** 漏斗口蒙的膜：半透膜（玻璃纸）或纱布 */
export type Film = 'semi' | 'gauze'
export type Flow = 'in' | 'out' | 'none'
/** 漏斗里可以装的三瓶蔗糖溶液（g/mL） */
export const SUCROSE = [0.1, 0.3, 0.5] as const
/** 教材实验用的浓度（g/mL） */
export const TEXTBOOK_C = 0.3

/** 水的净移动方向：水从溶液浓度低的一侧向浓度高的一侧渗透；纱布连蔗糖也放过去，不发生渗透 */
export function waterFlow(cIn: number, cOut: number, film: Film): Flow {
  if (film === 'gauze' || Math.abs(cIn - cOut) < 1e-9) return 'none'
  return cIn > cOut ? 'in' : 'out'
}
/** 漏斗液面最终比烧杯液面高多少（cm，示意）：40 ×（漏斗内浓度 − 烧杯内浓度），纱布为 0。只用来比较大小 */
export function riseCm(cIn: number, cOut: number, film: Film) {
  if (waterFlow(cIn, cOut, film) === 'none') return 0
  return Math.round(40 * (cIn - cOut) * 100) / 100
}

// ---------- 第 2、3 课：质壁分离 ----------
/** 这片表皮 20 个细胞各自的细胞液浓度（相当于多大浓度的蔗糖溶液，g/mL，示意值）。平均 0.15 */
export const CELLS: number[] = [
  0.125, 0.125,
  0.135, 0.135, 0.135, 0.135,
  0.145, 0.145, 0.145, 0.145,
  0.155, 0.155, 0.155, 0.155,
  0.165, 0.165, 0.165, 0.165,
  0.175, 0.175,
]
/** 细胞液的平均浓度（g/mL） */
export const MEAN = CELLS.reduce((s, c) => s + c, 0) / CELLS.length
/** 外界溶液浓度大于细胞液浓度时，细胞失水，发生质壁分离 */
export const plasmolysed = (c: number, c0: number) => c > c0 + 1e-9
/** 液泡体积占原来的比例：把细胞当成理想的渗透计，失水到内外浓度相等为止；细胞壁限制了吸水，所以不超过 1 */
export const vacuoleRatio = (c: number, c0: number = MEAN) => (c <= c0 ? 1 : c0 / c)
/** 20 个细胞里发生质壁分离的个数和比例 */
export function fraction(c: number) {
  const n = CELLS.filter(c0 => plasmolysed(c, c0)).length
  return { n, of: CELLS.length, p: n / CELLS.length }
}
/** 粗梯度、细梯度（g/mL） */
export const COARSE = [0.1, 0.2, 0.3, 0.4, 0.5]
export const FINE = [0.12, 0.14, 0.16, 0.18]
/**
 * 细胞液浓度所在的区间：在一排浓度里，找质壁分离的比例从不到一半变成一半以上的那两个相邻浓度。
 * 粗梯度里就是“一个都没分离”和“全部分离”的两皿；细梯度里是 30% 和 70% 的两皿。
 */
export function bracket(list: number[]): [number, number] | null {
  const s = [...list].sort((a, b) => a - b)
  for (let i = 0; i + 1 < s.length; i++) if (fraction(s[i]).p < 0.5 && fraction(s[i + 1]).p >= 0.5) return [s[i], s[i + 1]]
  return null
}
/** 泡回清水能不能复原：浓度过高，细胞失水过多而死亡（分界是示意） */
export const canRecover = (c: number) => c <= 0.4 + 1e-9

// ---------- 第 4 课：膜的结构 ----------
/** 红细胞的脂质铺成单分子层，面积是红细胞表面积的几倍（教材） */
export const LIPID_RATIO = 2
export type Temp = 'warm' | 'cold'
/** 融合后两种荧光混匀的时间常数（min）：37 ℃ 时取 13，让 40 min 混匀约 95%；低温是示意 */
export const TAU: Record<Temp, number> = { warm: 13, cold: 200 }
/** 融合后 t 分钟，两种荧光混匀的程度（0–1） */
export const mixed = (t: number, temp: Temp = 'warm') => 1 - Math.exp(-Math.max(0, t) / TAU[temp])
/** 融合实验看到多少分钟（教材） */
export const FUSE_MIN = 40

// ---------- 第 5 课：被动运输 ----------
/** 测速率时依次用的三个浓度差（mmol/L） */
export const DCS = [5, 15, 45]
/** 自由扩散的速率（相对值）：和浓度差成正比 */
export const simple = (dc: number) => 0.2 * dc
/** 协助扩散的速率（相对值）：转运蛋白数量有限，会饱和。n 是转运蛋白的数量（1 为原来的数量） */
export const facilitated = (dc: number, n = 1) => (n * 10 * dc) / (5 + dc)
/** 协助扩散的最大速率（浓度差很大时的极限） */
export const facilitatedMax = (n = 1) => 10 * n
export type Passive = 'simple' | 'facilitated'
/** 被动运输的速率：不消耗能量，所以加不加呼吸抑制剂都一样 */
export const passive = (way: Passive, dc: number, n = 1, _blocked = false) => (way === 'simple' ? simple(dc) : facilitated(dc, n))

// ---------- 第 6 课：主动运输 ----------
/** 测速率时依次用的四个氧气浓度（%） */
export const O2S = [0, 5, 10, 21]
/** 主动运输的速率（相对值，示意）：氧气为 0 时无氧呼吸仍供给少量能量；氧气够多以后受载体蛋白数量限制；加呼吸抑制剂为 0 */
export const pump = (o2: number, blocked = false) => (blocked ? 0 : Math.min(10, 2 + 0.8 * o2))
export type Ion = 'K' | 'Ca'
/** 这个载体蛋白运不运这种离子：载体蛋白有专一性，只运钾离子 */
export const carries = (ion: Ion) => ion === 'K'

// ---------- 第 7 课：胞吞、胞吐 ----------
/** 细胞膜面积（相对值）：胞吞一次，一小块细胞膜变成囊泡膜；胞吐一次，囊泡膜并入细胞膜。一个囊泡记 1 */
export const area = (a0: number, endo: number, exo: number) => a0 - endo + exo
export const AREA0 = 100
export type Way = 'simple' | 'facilitated' | 'active' | 'endo' | 'exo'
/** 穿过的生物膜层数（教材习题口径）：胞吞、胞吐为 0 */
export const layers = (way: Way) => (way === 'endo' || way === 'exo' ? 0 : 1)
/** 穿过的磷脂分子层数：一层生物膜 = 两层磷脂分子 */
export const lipidLayers = (way: Way) => layers(way) * 2
/** 消不消耗能量 */
export const needsEnergy = (way: Way) => way === 'active' || way === 'endo' || way === 'exo'

// ---------- 拓展 ----------
/** 生理盐水：0.9% 的氯化钠溶液（教材） */
export const SALINE = 0.9
export type Bath = 'water' | 'saline' | 'brine'
/** 红细胞放进三种液体里会怎样：没有细胞壁，吸水会涨破 */
export const rbcFate = (b: Bath) => (b === 'water' ? 'burst' : b === 'saline' ? 'normal' : 'shrink')
export type Feed = 'water' | 'some' | 'much'
/** 浇水、浇适量肥水、浇过量肥水：土壤溶液浓度超过根细胞的细胞液浓度时，根失水，叶子蔫 */
export const wilts = (f: Feed) => f === 'much'
/** 泡在硝酸钾溶液里的洋葱细胞，液泡体积随时间的变化（示意）：先失水变小，钾离子和硝酸根离子被细胞吸收以后又吸水复原。t 从 0 到 1 */
export const kno3Ratio = (t: number) => { const x = Math.min(1, Math.max(0, t)); return x < 0.35 ? 1 - 0.45 * Math.sin((x / 0.35) * Math.PI / 2) : 0.55 + 0.45 * (1 - Math.cos(((x - 0.35) / 0.65) * Math.PI)) / 2 }
