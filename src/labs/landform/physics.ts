// 地表形态的塑造实验室的计算核心。画面、读数、任务判定、随堂检测都从这里取数，界面文件里不做计算。
// 除特别说明外都是为了算得清楚取的示意模型，取值约定写在规格卡 docs/specs/landform.md 里。

// ---------- 第 1 课：内力和外力 ----------
/** 抬升速率（m/年）、侵蚀系数（每年削去高度的比例）、一步走多少年 */
export const UPLIFT = 0.005, ERODE = 1e-6, STEP = 1e6
/** 山的高度（m）：经过 t 年，开始时 h0，抬升速率 u，侵蚀系数 k。变化 = 抬升 − 侵蚀，侵蚀量和高度成正比 */
export const height = (t: number, h0: number, u: number, k: number) => u / k + (h0 - u / k) * Math.exp(-k * t)
/** 平衡高度：抬升和侵蚀相等，高度不再变 */
export const balance = (u: number, k: number) => u / k
/** 这一刻的侵蚀速率（m/年） */
export const erosion = (h: number, k: number) => k * h
/** 只抬升、不侵蚀时的高度（m） */
export const noErosion = (u: number, t: number) => u * t
/** 这段时间削下来的总厚度（m）：抬升的总量减去高度的增量 */
export const eroded = (t: number, h0: number, u: number, k: number) => u * t - (height(t, h0, u, k) - h0)

// ---------- 第 2 课：岩石圈的物质循环 ----------
export type Rock = 'magma' | 'igneous' | 'sedimentary' | 'metamorphic'
export type Act = 'cool' | 'outer' | 'meta' | 'melt'
export const ROCK: Record<Rock, string> = { magma: '岩浆', igneous: '岩浆岩', sedimentary: '沉积岩', metamorphic: '变质岩' }
export const ACT: Record<Act, string> = { cool: '冷却凝固', outer: '外力作用', meta: '变质作用', melt: '重熔再生' }
/** 八条箭头：从谁、经过什么、变成谁 */
export const ARROWS: { from: Rock; by: Act; to: Rock }[] = [
  { from: 'magma', by: 'cool', to: 'igneous' },
  { from: 'igneous', by: 'outer', to: 'sedimentary' },
  { from: 'igneous', by: 'meta', to: 'metamorphic' },
  { from: 'igneous', by: 'melt', to: 'magma' },
  { from: 'sedimentary', by: 'meta', to: 'metamorphic' },
  { from: 'sedimentary', by: 'melt', to: 'magma' },
  { from: 'metamorphic', by: 'outer', to: 'sedimentary' },
  { from: 'metamorphic', by: 'melt', to: 'magma' },
]
/** 手里的东西受到这种作用，变成什么；不行就给出原因 */
export function canTurn(from: Rock, by: Act): { to: Rock } | { no: string } {
  const a = ARROWS.find(x => x.from === from && x.by === by)
  if (a) return { to: a.to }
  if (from === 'magma') return { no: '岩浆只有冷却凝固这一条路' }
  if (by === 'cool') return { no: '要先重熔成岩浆，岩浆再冷却凝固' }
  return { no: from === 'sedimentary' ? '它已经是沉积岩了，换一种作用试试' : '它已经是变质岩了，换一种作用试试' }
}
export const arrowId = (from: Rock, by: Act) => `${from}-${by}`

// ---------- 第 3 课：褶皱 ----------
/** 每层厚、振幅、波长、剥平到的高度（m）；五口钻的位置（km） */
export const LAYER = 200, FOLD_A = 400, FOLD_L = 4000, PLANE = 500
export const HOLES = [0, 0.5, 1, 1.5, 2]
/** 岩层被挤短的比例（正弦形褶皱弧长的近似） */
export const shorten = (A: number, L: number) => 1 - 1 / (1 + (Math.PI * A / L) ** 2)
/** 沿线 x（m，背斜轴处为 0）剥蚀到高度 level 时，地面出露第几层（1 最老，5 最新） */
export const layerAt = (x: number, level: number, A = FOLD_A, L = FOLD_L) => Math.floor((level - A * Math.cos(2 * Math.PI * x / L)) / LAYER) + 1
/** 沿线出露的岩层序号：中间老两边新是背斜，中间新两边老是向斜 */
export function foldType(list: number[]): 'anticline' | 'syncline' | null {
  const m = list[(list.length - 1) / 2], a = list[0], b = list[list.length - 1]
  return m < a && m < b ? 'anticline' : m > a && m > b ? 'syncline' : null
}

// ---------- 第 4 课：断层 ----------
export const SLIP = 1000, DIP = 60
/** 沿断层面滑动 slip（m），断层面倾角 dip（度）：垂直方向错开多少、水平方向拉开多少 */
export const faultThrow = (slip: number, dip: number) => ({ down: slip * Math.sin(dip * Math.PI / 180), apart: slip * Math.cos(dip * Math.PI / 180) })
export type Dam = 'a' | 'b' | 'c'
export const DAMS: Record<Dam, { name: string; where: string; ok: boolean; why: string }> = {
  a: { name: '甲', where: '断层带上', ok: false, why: '这里正在断层带上，岩石破碎，容易漏水，地震时还可能再次错动。' },
  b: { name: '乙', where: '上升岩块的峡谷', ok: true, why: '岩石完整，峡谷又窄，坝可以修得短而稳。' },
  c: { name: '丙', where: '下降岩块的平原', ok: false, why: '这里地势平、河谷宽，坝要修得很长，而且下面是松散的沉积物。' },
}

// ---------- 第 5 课：河谷 ----------
/** 谷宽 ÷ 谷深 */
export const valleyRatio = (w: number, d: number) => w / d
export type Reach = 'up' | 'mid' | 'low'
export const REACH: Record<Reach, { name: string; w: number; d: number; shape: string }> = {
  up: { name: '上游', w: 200, d: 400, shape: 'V 形' },
  mid: { name: '中游', w: 2000, d: 100, shape: '变宽' },
  low: { name: '下游', w: 10000, d: 20, shape: '槽形' },
}
/** 河湾两岸的流速（m/s）：凹岸、凸岸；曲流颈宽（m）、凹岸每年后退（m） */
export const V_OUT = 2, V_IN = 0.5, NECK = 200, RETREAT = 2
/** 曲流颈两侧的凹岸相向后退，多少年冲开 */
export const cutoffYears = (neck: number, rate: number) => neck / (2 * rate)
/** 过了 t 年，曲流颈还剩多宽（m） */
export const neckLeft = (t: number) => Math.max(0, NECK - 2 * RETREAT * t)

// ---------- 第 6 课：堆积 ----------
/** 流速 v（m/s）时能沉下来的最粗颗粒（mm）和分级 */
export function grain(v: number) { const d = 4 * v * v; return { d, kind: d > 2 ? '砾石' : d >= 0.0625 ? '沙' : '粉沙和黏土' } }
export type Site6 = 'top' | 'mid' | 'edge' | 'plain' | 'mouth'
export const SAMPLES: { id: Site6; name: string; v: number }[] = [
  { id: 'top', name: '扇顶', v: 2 }, { id: 'mid', name: '扇中', v: 1 }, { id: 'edge', name: '扇缘', v: 0.5 }, { id: 'plain', name: '平原', v: 0.3 }, { id: 'mouth', name: '河口', v: 0.1 },
]
/** 粒径的写法：1 mm 以上写整数，以下保留两位 */
export const fmtGrain = (d: number) => d >= 1 ? d.toFixed(0) : `约 ${d.toFixed(2)}`
/** 每年输到河口的泥沙（亿 t）：修水库以前、以后；海浪每年侵蚀掉的面积（km²） */
export const LOAD = 1, LOAD_DAM = 0.2, WAVE = 2
/** 每年堆出的面积（km²）：七成堆在河口，密度 1.4 t/m³，平均堆厚 10 m */
export const deltaBuild = (load: number) => load * 1e8 * 0.7 / 1.4 / 10 / 1e6
/** 三角洲每年净增的面积（km²） */
export const deltaRate = (load: number, wave: number) => deltaBuild(load) - wave

// ---------- 第 7 课：聚落和交通 ----------
export const FLOOD = 6, MAX_SLOPE = 0.08, RISE = 600, STRAIGHT = 3000
export type Site = 'a' | 'b' | 'c' | 'd'
export const SITES: Record<Site, { name: string; where: string; above: number; land: string; water: string }> = {
  a: { name: '甲', where: '峡谷谷底', above: 3, land: '很少', water: '方便' },
  b: { name: '乙', where: '冲积扇中下部', above: 15, land: '多', water: '方便' },
  c: { name: '丙', where: '河漫滩低处', above: 2, land: '最肥沃', water: '方便' },
  d: { name: '丁', where: '河流阶地', above: 10, land: '多', water: '方便' },
}
export const flooded = (above: number, flood: number) => above < flood
/** 坡度（%）= 高差 ÷ 水平长度 × 100 */
export const slope = (dh: number, len: number) => dh / len * 100
/** 坡度不超过 max 时，线路至少多长（m） */
export const minLength = (dh: number, max: number) => dh / max

// ---------- 第 1 课：画面用的换算 ----------
/** 山的高度（m）画成多高；原来地面就有的低丘陵画多高 */
export const reliefY = (h: number) => 3.6 + h * 0.003
/** 切割的程度（0–1）：削下来的总厚度越大，沟谷越深 */
export const dissect = (er: number) => Math.min(1, 0.6 + er / 4000)
/** 下游堆积的程度（0–1）：削下来的越多，平原越厚、三角洲越往海里伸 */
export const deposit = (er: number) => Math.min(1, er / 9000)
/** 第 6 课：三角洲的面积变化（km²），过 years 年 */
export const deltaGrow = (load: number, years: number) => deltaRate(load, WAVE) * years
