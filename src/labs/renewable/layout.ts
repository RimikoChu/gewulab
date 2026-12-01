// 高原风光水储基地的总平面：每一处设施在哪、多大，以及地形的高度。x 向东，z 向南，y 向上，单位 m。
// 西边是峡谷和水电站，中间台地上是光伏园区，北面山脊上是风电场，东边是集控中心、储能电站、换流站，特高压线路一直往东伸到城市。
// 各个场景文件和各课都从这里取位置，改布局只改这里。

/** 峡谷和水电站：河的中线在 x = DAM.x（坝上游往西北拐），坝轴线在 z = DAM.z。上游水位、下游水位相差 120 m */
export const DAM = { x: -1050, z: -150, up: 62, down: -58, crest: 70, base: -66, thick: 42 }
/** 坝下的厂房：三台机组沿 x 排开，厂房的南墙朝镜头剖开 */
export const PH = { z0: -112, z1: -80, x0: -1098, x1: -1002, floor: -40, roof: -14, units: [-1082, -1050, -1018] as number[] }
/** 抽水蓄能的上水库（山顶）和下到水库边的输水管道 */
export const UPPER = { x: -930, z: -800, y: 420, r: 95 }
/** 光伏园区（固定支架阵列）和最南边路旁的户外测试台 */
export const PARK = { x0: -700, x1: -100, z0: 0, z1: 300 }
export const BENCH = { x: -380, z: 318 }
/** 北面山脊上的风机（x、z），离镜头最近的那一台剖开机舱 */
export const RIDGE_Z = -600
export const TURBINES: number[] = [-570, -310, -50, 210, 450]
/** 后面山坡上再一排（x、z） */
export const TURBINES2: [number, number][] = [[-420, -980], [-150, -1020], [120, -1060], [380, -1000], [600, -930]]
export const NEAR_T = -50
/** 集控中心和储能电站 */
export const CTRL = { x: 40, z: 60 }
export const SCREEN = { x: 58, z: 112, w: 16, h: 9, y0: 4 }
export const BESS = { x0: 80, x1: 220, z0: 10, z1: 120 }
/** 电解槽（拓展 2） */
export const ELY = { x: 250, z: 150 }
/** 换流站：交流场、换流变压器、阀厅（南面剖开）、直流场；直流出线往东 */
export const CONV = { x0: 300, x1: 480, z0: -60, z1: 60, hall: { x0: 360, x1: 430, z0: -22, z1: 18, h: 28 } }
/** 特高压直流线路：铁塔的 x，线路沿 z = 0 往东 */
export const LINE_TOWERS: number[] = Array.from({ length: 12 }, (_, i) => 520 + i * 230)
/** 东方尽头的城市 */
export const CITY = { x: 3300, z: 0 }
/** 第 5 课的四块候选地 */
export const SITE_POS = { A: { x: -300, z: 470 }, B: { x: 155, z: -800 }, C: { x: -1040, z: 330 }, D: { x: 520, z: 400 } } as const
/** 高原湖泊 */
export const LAKE = { x: 520, z: 420, r: 175, y: -1 }

// ---------- 地形 ----------
const sm = (t: number) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k) }
function hash(x: number, y: number) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) }
function noise(x: number, y: number) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf)
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1)
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}
export function fbm(x: number, y: number) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < 4; i++) { s += a * noise(x * f, y * f); f *= 2.03; a *= 0.5 } return s / 0.9375 }

/** 河的中线：坝上游往西北拐，下游往东南略弯 */
export const riverX = (z: number) => z < -380 ? DAM.x - 0.45 * (-380 - z) : z > 120 ? DAM.x + 40 * sm((z - 120) / 500) : DAM.x
/** 下游的河槽半宽、河滩到哪 */
const bedW = 38
const flatW = (z: number) => 72 + 128 * sm((z + 40) / 380)

/** 地形高度（不含河水、湖水）：台地是 0，西边是被峡谷切开的山，北面是山脊和更高的山，东边往平原缓缓下降 */
export function terrain(x: number, z: number) {
  // 台地上的起伏：园区、集控、换流站一带是平的
  const flat = sm((Math.max(Math.abs(x + 100) - 720, Math.abs(z - 100) - 520)) / 160)
  let h = flat * (fbm(x * 0.004, z * 0.004) - 0.45) * 14
  // 西边的山体：峡谷两岸 120 多米，再往西更高
  const west = sm((-770 - x) / 240)
  h += west * (118 + 50 * fbm(x * 0.006 + 2, z * 0.006)) + sm((-1350 - x) / 600) * (160 + 260 * fbm(x * 0.002, z * 0.002 + 4))
  // 北面：风机所在的山脊，后面缓缓升起更高的山；东头两座山包夹着一个垭口
  const ridge = 62 * Math.exp(-(((z - RIDGE_Z) / 105) ** 2)) * sm((x + 900) / 220) * sm((560 - x) / 200)
  const north = (170 + 300 * fbm(x * 0.0022 + 7, z * 0.0022)) * sm((-660 - z) / 650)
  const knobs = 230 * (Math.exp(-(((x - 10) / 150) ** 2 + ((z + 880) / 150) ** 2)) + Math.exp(-(((x - 300) / 150) ** 2 + ((z + 880) / 150) ** 2)))
  // 西北的高山：抽水蓄能的上水库就修在其中一座山顶上
  const nw = (260 + 140 * fbm(x * 0.003 + 1, z * 0.003 + 2)) * sm((-380 - z) / 320) * sm((-760 - x) / 260)
  h += ridge + Math.max(north + knobs, nw)
  // 上水库所在的山顶：削平，挖一只浅盆
  const du = Math.hypot(x - UPPER.x, z - UPPER.z)
  const peak = UPPER.y * Math.exp(-((Math.max(0, du - 110) / 260) ** 2)) * sm((-300 - z) / 320)
  h = Math.max(h, du < 110 ? UPPER.y - 6 * sm(1 - du / UPPER.r) : Math.min(peak, UPPER.y))
  // 南边、东边远处的丘陵；东边往平原降
  h += sm((z - 750) / 500) * (40 + 120 * fbm(x * 0.003, z * 0.003 + 9))
  h += sm((x - 700) / 300) * sm((Math.abs(z) - 260) / 400) * (30 + 140 * fbm(x * 0.003 + 5, z * 0.003))
  h -= 130 * sm((x - 900) / 1600)
  // 峡谷：沿河中线切下去。上游是水库（库底 −50），下游是河槽（−66）和两岸河滩（−54）
  const d = Math.abs(x - riverX(z))
  const up = 1 - sm((z - DAM.z + 25) / 40)
  const floorDown = d < bedW ? DAM.base : DAM.base + 12 * sm((d - bedW) / 10)
  const wallDown = Math.max(0, d - flatW(z))
  const cutDown = d < flatW(z) ? floorDown : -54 + (h + 54) * sm(wallDown / 110)
  const cutUp = d < 60 ? -50 : -50 + (h + 50) * sm((d - 60) / 130)
  const cut = up * cutUp + (1 - up) * cutDown
  if (x < -700) h = Math.min(h, cut)
  // 高原湖：一只浅盆，湖边是湿地
  const dl = Math.hypot((x - LAKE.x) / 1.25, z - LAKE.z)
  if (dl < LAKE.r * 1.3) h = Math.min(h, -4.5 + 4.2 * sm(dl / LAKE.r) + 1.6 * sm((dl - LAKE.r) / (LAKE.r * 0.3)))
  return h
}
/** 一处地面的高度：放东西用 */
export const groundY = (x: number, z: number) => terrain(x, z)
