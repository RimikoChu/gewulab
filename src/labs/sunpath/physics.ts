// 昼夜长短和正午太阳高度实验室的计算核心。画面、读数、任务判定都从这里取数，界面文件里不做计算。
// 角度内部一律用度（小数），显示时用 dms 转成度分。场景单位 1 = 1 m。取值约定写在规格卡 docs/specs/sunpath.md 里。

const RAD = Math.PI / 180
const sin = (d: number) => Math.sin(d * RAD), cos = (d: number) => Math.cos(d * RAD), tan = (d: number) => Math.tan(d * RAD)
const asin = (x: number) => Math.asin(Math.max(-1, Math.min(1, x))) / RAD, acos = (x: number) => Math.acos(Math.max(-1, Math.min(1, x))) / RAD

/** 黄赤交角 23°26′，算式里按 23.43° 代入 */
export const TILT = 23.43
/** 一年的天数（平年） */
export const YEAR = 365
/** 二分二至是一年里的第几天：春分 3 月 21 日、夏至 6 月 22 日、秋分 9 月 23 日、冬至 12 月 22 日 */
export const TERM = { spring: 80, summer: 173, autumn: 266, winter: 356 } as const
export type TermKey = keyof typeof TERM
export const TERM_NAME: Record<TermKey, string> = { spring: '春分', summer: '夏至', autumn: '秋分', winter: '冬至' }

// ---------- 日期 ----------
const MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
/** 一年里的第几天（平年）：3 月 21 日是第 80 天 */
export function dayOfYear(month: number, day: number) { let n = day; for (let m = 1; m < month; m++) n += MONTH[m - 1]; return n }
/** 第几天是几月几日 */
export function dateOf(N: number): [number, number] {
  let n = ((Math.round(N) - 1) % YEAR + YEAR) % YEAR + 1, m = 0
  while (n > MONTH[m]) { n -= MONTH[m]; m++ }
  return [m + 1, n]
}
export const dateText = (N: number) => { const [m, d] = dateOf(N); return `${m} 月 ${d} 日` }

// ---------- 第 1 课：直射点 ----------
/** 直射点纬度 δ（北正南负）：两段正弦曲线，夏半年（春分到秋分）186 天，冬半年 179 天 */
export function declination(N: number) {
  if (N >= TERM.spring && N <= TERM.autumn) return TILT * sin(180 * (N - TERM.spring) / (TERM.autumn - TERM.spring))
  // 冬半年 179 天，正中是第 355.5 天；冬至取第 356 天，这一天按教材值 23°26′S（两段正弦算出来只差 0.0001°）
  if (N === TERM.winter) return -TILT
  const n = N < TERM.spring ? N + YEAR : N
  return -TILT * sin(180 * (n - TERM.autumn) / (YEAR - (TERM.autumn - TERM.spring)))
}
/** 直射点这一天移动了多少纬度（°/天，只看大小） */
export const speed = (N: number) => Math.abs(declination(N + 1) - declination(N))
/** 春分到秋分、秋分到下一个春分各多少天 */
export const halfYears = () => [TERM.autumn - TERM.spring, YEAR - (TERM.autumn - TERM.spring)] as const
/** 全年平均每天移动多少（一年走四个 23°26′） */
export const meanSpeed = () => 4 * TILT / YEAR
/** 地球仪支架的转盘转到哪个方位（弧度）：地轴始终斜 23°26′，转盘让地轴朝向太阳灯的分量等于 sin δ（太阳灯在 −x 方向） */
export function standYaw(N: number) {
  const u = Math.asin(Math.max(-1, Math.min(1, sin(declination(N)) / sin(TILT))))
  if (N >= TERM.spring && N <= TERM.autumn) return N <= TERM.summer ? Math.PI / 2 + u : 3 * Math.PI / 2 - u
  const n = N < TERM.spring ? N + YEAR : N
  return n <= TERM.winter ? 3 * Math.PI / 2 - u : 5 * Math.PI / 2 + u
}

// ---------- 读数的写法 ----------
/** 度（小数）写成度分，四舍五入到分：82.43 → 82°26′ */
export function dms(x: number, unit = true) {
  const a = Math.abs(x), t = Math.round(a * 60), d = Math.floor(t / 60), m = t % 60
  return `${x < 0 && t ? '−' : ''}${d}°${unit ? String(m).padStart(2, '0') + '′' : ''}`
}
/** 纬度：23°26′N、0°、23°26′S */
export const latText = (x: number) => { const t = Math.round(Math.abs(x) * 60); return t === 0 ? '0°' : `${t % 60 ? dms(Math.abs(x)) : `${t / 60}°`}${x > 0 ? 'N' : 'S'}` }
/** 时长写成“14 小时 01 分” */
export function hm(h: number) { const t = Math.round(h * 60); return `${Math.floor(t / 60)} 小时 ${String(t % 60).padStart(2, '0')} 分` }
/** 表格里用的短写法：“14时01分” */
export function hmShort(h: number) { const t = Math.round(h * 60); return `${Math.floor(t / 60)}时${String(t % 60).padStart(2, '0')}分` }
/** 时刻写成“5:00” */
export function clock(h: number) { const t = Math.round(h * 60); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}` }
/** 时长四舍五入到分（分钟数）：年变化幅度用两个四舍五入后的昼长相减 */
export const minutes = (h: number) => Math.round(h * 60)

// ---------- 第 2、3 课：昼弧和昼长 ----------
/** 昼弧（度）= 2 × arccos(−tan φ × tan δ)；极昼 360°，极夜 0° */
export function dayArc(lat: number, dec: number) {
  const x = -tan(lat) * tan(dec)
  if (x <= -1 + 1e-9) return 360
  if (x >= 1 - 1e-9) return 0
  return 2 * acos(x)
}
/** 昼长（小时）= 昼弧 ÷ 15° */
export const dayLength = (lat: number, dec: number) => dayArc(lat, dec) / 15
/** 日出、日落的地方时：关于 12 时对称 */
export const sunrise = (lat: number, dec: number) => 12 - dayLength(lat, dec) / 2
export const sunset = (lat: number, dec: number) => 12 + dayLength(lat, dec) / 2
/** 极昼（极夜）圈的纬度 = 90° − |δ| */
export const polarLimit = (dec: number) => 90 - Math.abs(dec)

// ---------- 第 4 课：正午太阳高度和影子 ----------
/** 正午太阳高度 H = 90° − |φ − δ| */
export const noonAltitude = (lat: number, dec: number) => 90 - Math.abs(lat - dec)
/** 影长 = 杆高 ÷ tan H */
export const shadow = (h: number, H: number) => h / tan(H)
/** 正午影子朝哪边：太阳在正南，影子朝北 */
export function shadowSide(lat: number, dec: number): 'north' | 'south' | 'none' {
  if (Math.abs(lat - dec) < 1e-6) return 'none'
  return lat > dec ? 'north' : 'south'
}
/** 回归线之间的地方一年里太阳直射的两天（第几天，带小数） */
export function directDays(lat: number): [number, number] {
  const [summer, winter] = halfYears()
  if (lat >= 0) { const n = summer / 180 * asin(lat / TILT); return [TERM.spring + n, TERM.autumn - n] }
  const n = winter / 180 * asin(-lat / TILT); return [TERM.autumn + n, (TERM.autumn + winter - n) % YEAR]
}

// ---------- 第 5 课：楼间距 ----------
/** 冬至正午太阳高度（北半球） */
export const winterNoon = (lat: number) => 90 - lat - TILT
/** 最小楼间距 = 前楼高 ÷ tan（冬至正午太阳高度） */
export const spacing = (h: number, lat: number) => h / tan(winterNoon(lat))
/** 按某个正午太阳高度算楼间距（南半球按 6 月 22 日） */
export const spacingAt = (h: number, H: number) => h / tan(H)
/** 后楼南墙被挡住的高度 = 前楼高 − 间距 × tan H（小于 0 记 0） */
export const shaded = (h: number, gap: number, H: number) => Math.max(0, h - gap * tan(H))
/** 每层 3 m：整层都在影子里的层数 */
export const FLOOR = 3
export const floorsShaded = (x: number) => Math.floor(x / FLOOR + 1e-9)

// ---------- 第 6 课：集热板 ----------
/** 集热板正对正午太阳时和地面的夹角 = 90° − H = |φ − δ| */
export const tilt = (lat: number, dec: number) => Math.abs(lat - dec)
/** 正午板面接收的太阳辐射占正对时的比例 */
export const receive = (t: number, lat: number, dec: number) => Math.max(0, cos(Math.abs(tilt(lat, dec) - t)))

// ---------- 第 7 课：太阳一天的路 ----------
/** 日出方位：正东偏北（正）或偏南（负）多少度（球面天文的公式，界面只显示结果） */
export const azimuthRise = (lat: number, dec: number) => 90 - acos(sin(dec) / cos(lat))
/** 地方时 hour 这一刻的太阳高度（度） */
export const altitudeAt = (lat: number, dec: number, hour: number) => asin(sin(lat) * sin(dec) + cos(lat) * cos(dec) * cos(15 * (hour - 12)))
/** 这一刻太阳在天上的方向：[东, 北, 上] 三个分量（单位向量） */
export function sunVector(lat: number, dec: number, hour: number): [number, number, number] {
  const h = 15 * (hour - 12)
  return [-cos(dec) * sin(h), cos(lat) * sin(dec) - sin(lat) * cos(dec) * cos(h), sin(lat) * sin(dec) + cos(lat) * cos(dec) * cos(h)]
}
/** 这一刻高 h 的杆，影子端点在杆脚的哪边多远：[东, 北]（m） */
export function shadowTip(lat: number, dec: number, hour: number, h: number): [number, number] {
  const [e, n, u] = sunVector(lat, dec, hour)
  return [-e / u * h, -n / u * h]
}
/** 午夜（0 时）的太阳高度 */
export const midnightAltitude = (lat: number, dec: number) => altitudeAt(lat, dec, 0)
/** 正午太阳的方向（场景里用）：[东, 北, 上] */
export const noonVector = (lat: number, dec: number) => sunVector(lat, dec, 12)

// ---------- 拓展 1：遮阳板 ----------
/** 伸出 w 的遮阳板在窗面上投下的影子有多高 = w × tan H */
export const overhangShade = (w: number, H: number) => w * tan(H)

// ---------- 城市（纬度取整） ----------
export const CITY = {
  haikou: { name: '海口', lat: 20 }, guangzhou: { name: '广州', lat: 23 }, shanghai: { name: '上海', lat: 31 },
  beijing: { name: '北京', lat: 40 }, harbin: { name: '哈尔滨', lat: 46 }, mohe: { name: '漠河', lat: 53 }, sydney: { name: '悉尼', lat: -34 },
} as const
export type CityKey = keyof typeof CITY
/** 立杆高 2 m；前楼 18 层、高 54 m */
export const POLE = 2, STOREYS = 18, FRONT_H = STOREYS * FLOOR
