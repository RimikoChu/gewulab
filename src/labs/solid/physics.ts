// 立体几何实验室的计算核心。画面、读数、任务判定、随堂检测都从这里取数，界面文件里不做计算。
// 工作室里的模型用 dm，工地上用 m；取值约定写在规格卡 docs/specs/solid.md 里。全部是纯函数。
export type V3 = [number, number, number]
const PI = Math.PI
export const deg = (r: number) => r * 180 / PI
export const rad = (d: number) => d * PI / 180

// ---------- 向量 ----------
export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k]
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const len = (a: V3) => Math.hypot(a[0], a[1], a[2])
export const lerp3 = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]

// ---------- 格式 ----------
/** 保留 n 位小数 */
export const fx = (v: number, n = 2) => (Math.abs(v) < 0.5 * 10 ** -n ? 0 : v).toFixed(n)
/** 带 π 的结果：“15π ≈ 47.12”。k 是 π 的系数 */
export const piText = (k: number) => `${String(+k.toFixed(2))}π ≈ ${fx(k * PI)}`
/** 一个量是 π 的几倍 */
export const piOf = (v: number) => v / PI
/** 向量写成“(−3, 0, 4)” */
export const vecText = (v: V3) => `(${v.map(x => (x < 0 ? `−${+Math.abs(x).toFixed(2)}` : `${+x.toFixed(2)}`)).join(', ')})`
/** 角度：整度不写小数，其余保留两位 */
export const degText = (d: number) => (Math.abs(d - Math.round(d)) < 0.005 ? `${Math.round(d)}°` : `${fx(d)}°`)

// ---------- 第 1 课 表面积 ----------
/** 母线（或斜高）：√(r² + h²) */
export const slant = (r: number, h: number) => Math.hypot(r, h)
export interface Area { side: number; base: number; total: number; sideK?: number; baseK?: number; totalK?: number }
/** 圆柱：侧面 2πrh，两个底 */
export const cylinderArea = (r: number, h: number): Area => ({ side: 2 * PI * r * h, base: PI * r * r, total: 2 * PI * r * (r + h), sideK: 2 * r * h, baseK: r * r, totalK: 2 * r * (r + h) })
/** 圆锥：侧面 πrl */
export const coneArea = (r: number, l: number): Area => ({ side: PI * r * l, base: PI * r * r, total: PI * r * (r + l), sideK: r * l, baseK: r * r, totalK: r * (r + l) })
/** 圆台：侧面 π(r₁ + r₂)l；base 是两个底面积之和 */
export const frustumArea = (r1: number, r2: number, l: number): Area => ({ side: PI * (r1 + r2) * l, base: PI * (r1 * r1 + r2 * r2), total: PI * ((r1 + r2) * l + r1 * r1 + r2 * r2), sideK: (r1 + r2) * l, baseK: r1 * r1 + r2 * r2, totalK: (r1 + r2) * l + r1 * r1 + r2 * r2 })
/** 正四棱锥：底边 a，斜高 hs；侧面 4 × ½ × a × hs */
export const pyramidArea = (a: number, hs: number): Area => ({ side: 2 * a * hs, base: a * a, total: 2 * a * hs + a * a })
/** 圆锥侧面展开扇形的圆心角：弧长 2πr = 半径 l × 圆心角 */
export const sectorAngle = (r: number, l: number) => ({ rad: 2 * PI * r / l, deg: 360 * r / l })

/** 第 1 课的四只卡纸模型（dm） */
export const MODELS = {
  cyl: { name: '圆柱', r: 3, h: 4 },
  cone: { name: '圆锥', r: 3, h: 4 },
  frus: { name: '圆台', r: 3, r2: 1.5, h: 2 },
  pyr: { name: '正四棱锥', a: 6, h: 4 },
} as const
export type ModelKey = keyof typeof MODELS
/** 一只模型展开后能量到的东西 */
export function unfoldOf(k: ModelKey) {
  if (k === 'cyl') { const { r, h } = MODELS.cyl; return { shape: '矩形', dims: [['长', 2 * PI * r], ['宽', h]] as [string, number][], area: cylinderArea(r, h) } }
  if (k === 'cone') { const { r, h } = MODELS.cone, l = slant(r, h); return { shape: '扇形', dims: [['半径', l], ['弧长', 2 * PI * r]] as [string, number][], angle: sectorAngle(r, l).deg, l, area: coneArea(r, l) } }
  if (k === 'frus') { const { r, r2, h } = MODELS.frus, l = slant(r - r2, h), L = slant(MODELS.cone.r, MODELS.cone.h); return { shape: '扇环', dims: [['外半径', L], ['内半径', L - l]] as [string, number][], angle: sectorAngle(r, L).deg, l, area: frustumArea(r, r2, l) } }
  const { a, h } = MODELS.pyr, hs = slant(a / 2, h)
  return { shape: '四个三角形', dims: [['底', a], ['斜高', hs]] as [string, number][], hs, area: pyramidArea(a, hs) }
}

// ---------- 第 2 课 体积 ----------
export const cylinderVol = (r: number, h: number) => PI * r * r * h
export const coneVol = (r: number, h: number) => PI * r * r * h / 3
export const frustumVol = (r1: number, r2: number, h: number) => PI * h * (r1 * r1 + r1 * r2 + r2 * r2) / 3
export const sphereVol = (R: number) => 4 / 3 * PI * R ** 3
export const sphereArea = (R: number) => 4 * PI * R * R
/** 小容器倒几次能把大容器倒满 */
export const pours = (vSmall: number, vBig: number) => vBig / vSmall
/** 半球在离底面（大圆那一面）d 处的截面面积 π(R² − d²) */
export const sliceHemisphere = (R: number, d: number) => PI * (R * R - d * d)
/** 圆柱挖去圆锥后，在离圆锥尖所在那一面 d 处的环形截面 πR² − πd² */
export const sliceRing = (R: number, d: number) => PI * R * R - PI * d * d
/** 第 2 课的容器（dm）：K 是体积里 π 的系数 */
export const VESSELS = {
  tube: { name: '圆柱筒', r: 3, h: 4 },
  cup: { name: '圆锥杯', r: 3, h: 4 },
  bowl: { name: '半球碗', R: 3 },
  ring: { name: '等高圆柱筒', R: 3, h: 3 },
  frus: { name: '圆台杯', r: 3, r2: 1.5, h: 2 },
} as const
export const GROUPS = { cone: '圆锥和圆柱', hemi: '半球和圆柱', frus: '圆台' } as const
export type GroupKey = keyof typeof GROUPS
/** 光幕的两个位置（dm，离口沿往下量） */
export const CUT_D = [1, 2]

// ---------- 第 3 课 截面 ----------
export const CUBE = 4
export interface Plane { n: V3; d: number }
/** 三个点定一个平面：n = (p₂ − p₁) × (p₃ − p₁)，n·x = d。三点共线时返回 null */
export function planeFrom(p1: V3, p2: V3, p3: V3): Plane | null {
  const n = cross(sub(p2, p1), sub(p3, p1))
  if (len(n) < 1e-9) return null
  return { n, d: dot(n, p1) }
}
/** 正方体的八个顶点（A、B、C、D 在下，A₁… 在上）和名字 */
export const VERTS: Record<string, V3> = { A: [0, 0, 0], B: [4, 0, 0], C: [4, 4, 0], D: [0, 4, 0], A1: [0, 0, 4], B1: [4, 0, 4], C1: [4, 4, 4], D1: [0, 4, 4] }
export const VNAME: Record<string, string> = { A: 'A', B: 'B', C: 'C', D: 'D', A1: 'A₁', B1: 'B₁', C1: 'C₁', D1: 'D₁' }
/** 十二条棱 */
export const EDGES: [string, string][] = [['A', 'B'], ['B', 'C'], ['C', 'D'], ['D', 'A'], ['A1', 'B1'], ['B1', 'C1'], ['C1', 'D1'], ['D1', 'A1'], ['A', 'A1'], ['B', 'B1'], ['C', 'C1'], ['D', 'D1']]
/** 六个面：名字和它的四个顶点 */
export const FACES: { key: string; name: string; v: string[] }[] = [
  { key: 'bottom', name: '下底面', v: ['A', 'B', 'C', 'D'] }, { key: 'top', name: '上底面', v: ['A1', 'B1', 'C1', 'D1'] },
  { key: 'front', name: '前面', v: ['A', 'B', 'B1', 'A1'] }, { key: 'back', name: '后面', v: ['D', 'C', 'C1', 'D1'] },
  { key: 'left', name: '左面', v: ['A', 'D', 'D1', 'A1'] }, { key: 'right', name: '右面', v: ['B', 'C', 'C1', 'B1'] },
]
const sc = (v: V3, a: number) => mul(v, a / CUBE)
/** 平面截正方体（棱长 a）：截面的顶点（按绕向排好）、每条边落在哪个面上 */
export function cubeSection(a: number, pl: Plane) {
  const eps = 1e-7 * Math.max(1, len(pl.n))
  const pts: V3[] = []
  for (const [u, w] of EDGES) {
    const p = sc(VERTS[u], a), q = sc(VERTS[w], a), fp = dot(pl.n, p) - pl.d, fq = dot(pl.n, q) - pl.d
    if (Math.abs(fp) < eps) pts.push(p)
    if (Math.abs(fq) < eps) pts.push(q)
    if ((fp < -eps && fq > eps) || (fp > eps && fq < -eps)) pts.push(lerp3(p, q, fp / (fp - fq)))
  }
  // 去掉重复的点（顶点会被三条棱各算一次）
  const uniq: V3[] = []
  for (const p of pts) if (!uniq.some(q => len(sub(p, q)) < 1e-6)) uniq.push(p)
  if (uniq.length < 3) return { pts: uniq, faces: [] as string[] }
  // 按绕向排序：在平面里绕中心转一圈
  const c = mul(uniq.reduce((s, p) => add(s, p), [0, 0, 0] as V3), 1 / uniq.length)
  const nn = mul(pl.n, 1 / len(pl.n)), u0 = sub(uniq[0], c), u = mul(u0, 1 / len(u0)), v = cross(nn, u)
  uniq.sort((p, q) => Math.atan2(dot(sub(p, c), v), dot(sub(p, c), u)) - Math.atan2(dot(sub(q, c), v), dot(sub(q, c), u)))
  // 每条边在哪个面上：两个端点都在这个面上
  const onFace = (p: V3, f: string) => { const [x, y, z] = p; return f === 'bottom' ? z < 1e-6 : f === 'top' ? z > a - 1e-6 : f === 'front' ? y < 1e-6 : f === 'back' ? y > a - 1e-6 : f === 'left' ? x < 1e-6 : x > a - 1e-6 }
  const faces = uniq.map((p, i) => { const q = uniq[(i + 1) % uniq.length]; return FACES.find(f => onFace(p, f.key) && onFace(q, f.key))?.key ?? '' })
  return { pts: uniq, faces }
}
/** 多边形：边数、各边长、面积、是不是正多边形 */
export function polygon(pts: V3[]) {
  const n = pts.length, sides = pts.map((p, i) => len(sub(pts[(i + 1) % n], p)))
  let s: V3 = [0, 0, 0]
  for (let i = 1; i < n - 1; i++) s = add(s, cross(sub(pts[i], pts[0]), sub(pts[i + 1], pts[0])))
  const area = len(s) / 2
  // 正多边形：边都相等，角也都相等（看对角线 i 到 i+2 是否都相等）
  const diag = n > 3 ? pts.map((p, i) => len(sub(pts[(i + 2) % n], p))) : []
  const same = (xs: number[]) => xs.every(x => Math.abs(x - xs[0]) < 1e-6)
  return { n, sides, area, regular: same(sides) && (n === 3 || same(diag)) }
}
/** 多边形的名字 */
export function shapeName(pts: V3[]) {
  const p = polygon(pts)
  if (p.n === 3) return p.regular ? '正三角形' : '三角形'
  if (p.n === 4) {
    const d1 = len(sub(pts[2], pts[0])), d2 = len(sub(pts[3], pts[1]))
    if (p.regular) return '正方形'
    if (Math.abs(p.sides[0] - p.sides[2]) < 1e-6 && Math.abs(p.sides[1] - p.sides[3]) < 1e-6) return Math.abs(d1 - d2) < 1e-6 ? '矩形' : '平行四边形'
    return '四边形'
  }
  if (p.n === 5) return p.regular ? '正五边形' : '五边形'
  return p.regular ? '正六边形' : '六边形'
}
/** 第 3 课的四种切法：三个定面点各在哪条棱上、在棱上的位置 t（0 在棱的第一个端点，1 在第二个） */
export const CUTS = {
  corner: { name: '截一个角', pts: [{ e: 0, t: 0.5 }, { e: 3, t: 0.5 }, { e: 8, t: 0.5 }] },
  diag: { name: '沿对角面', pts: [{ e: 0, t: 0 }, { e: 10, t: 0 }, { e: 10, t: 1 }] },
  penta: { name: '过两个中点和 D₁', pts: [{ e: 0, t: 0.5 }, { e: 1, t: 0.5 }, { e: 11, t: 1 }] },
  hexa: { name: '过六条棱的中点', pts: [{ e: 1, t: 0.5 }, { e: 9, t: 0.5 }, { e: 4, t: 0.5 }] },
} as const
export type CutKey = keyof typeof CUTS
export interface EdgePt { e: number; t: number }
/** 棱上一点的坐标（dm） */
export const edgePoint = (p: EdgePt): V3 => { const [u, w] = EDGES[p.e]; return lerp3(VERTS[u], VERTS[w], p.t) }
/** 一种切法的平面和截面 */
export function cutOf(ps: readonly EdgePt[]) {
  const [p1, p2, p3] = ps.map(edgePoint)
  const pl = planeFrom(p1, p2, p3)
  if (!pl) return null
  const sec = cubeSection(CUBE, pl)
  return { pl, sec, poly: polygon(sec.pts), name: shapeName(sec.pts) }
}
/** 平面方程写成整系数：“2x − 2y + 3z = 4” */
export function planeText(pl: Plane) {
  const nz = pl.n.find(v => Math.abs(v) > 1e-9) ?? 1
  const base = Math.min(...pl.n.filter(v => Math.abs(v) > 1e-9).map(Math.abs))
  let k = Math.sign(nz) / base
  for (const m of [1, 2, 3, 4, 6]) { const c = [...pl.n, pl.d].map(v => v * k * m); if (c.every(v => Math.abs(v - Math.round(v)) < 1e-6)) { k *= m; break } }
  const c = pl.n.map(v => Math.round(v * k * 100) / 100), d = Math.round(pl.d * k * 100) / 100
  let out = ''
  ;['x', 'y', 'z'].forEach((v, i) => { const a = c[i]; if (Math.abs(a) < 1e-9) return; const m = Math.abs(a) === 1 ? '' : String(Math.abs(a)); out += out ? (a < 0 ? ` − ${m}${v}` : ` + ${m}${v}`) : (a < 0 ? `−${m}${v}` : `${m}${v}`) })
  return `${out} = ${d < 0 ? '−' + Math.abs(d) : d}`
}
/** 第三种切法里要延长才找得到的两个点：底面上的交线 MN 和 AD、CD 的延长线的交点 */
export const PENTA_AUX: V3[] = [[0, -2, 0], [6, 4, 0]]

// ---------- 点、线、面的距离和角 ----------
/** 点到平面的距离 |n·p − d| ÷ |n| */
export const distPointPlane = (p: V3, pl: Plane) => Math.abs(dot(pl.n, p) - pl.d) / len(pl.n)
/** 两条直线所成的角（0°–90°） */
export const angleLines = (u: V3, v: V3) => deg(Math.acos(Math.min(1, Math.abs(dot(u, v)) / (len(u) * len(v)))))
/** 直线和平面所成的角（0°–90°）：sin θ = |u·n| ÷ (|u||n|) */
export const angleLinePlane = (u: V3, n: V3) => deg(Math.asin(Math.min(1, Math.abs(dot(u, n)) / (len(u) * len(n)))))
/** 两个法向量的夹角（0°–180°） */
export const angleNormals = (n1: V3, n2: V3) => deg(Math.acos(Math.max(-1, Math.min(1, dot(n1, n2) / (len(n1) * len(n2))))))
/** 二面角：等于法向量的夹角或它的补角，看这个二面角是不是钝角 */
export const dihedral = (n1: V3, n2: V3, obtuse: boolean) => { const a = angleNormals(n1, n2); return obtuse === a > 90 ? a : 180 - a }

// ---------- 第 4 课 平行 ----------
/** 檩条全长（m） */
export const PURLIN = 12
/** 檩条南端、北端离楼板的高度 → 三处距离、平行与否、延长线在南端以南多远穿过楼板所在的平面 */
export function purlinGaps(zSouth: number, zNorth: number) {
  const mid = (zSouth + zNorth) / 2, slope = (zNorth - zSouth) / PURLIN
  const parallel = Math.abs(slope) < 1e-9
  return { south: zSouth, mid, north: zNorth, parallel, hit: parallel || slope < 0 ? null : zSouth / slope }
}
/** 第 4 课的四种情形 */
export const CASES = { para: '檩条和边梁平行', tilt: '檩条一头高', truss: '两榀屋架', slope: '两坡屋面' } as const
export type CaseKey = keyof typeof CASES
/** 檩条吊到位的高度、一头高时北端多收的高度（m） */
export const PURLIN_H = 1.5, PURLIN_LIFT = 0.6
/** 相邻两榀屋架的间距（m） */
export const BAY = 3

// ---------- 第 5 课 垂直 ----------
/** 中柱向东歪 tilt 度，角尺沿从正东起算 az 度的方向 → 两者的夹角；柱高 3 m 时柱顶偏了多远 */
export function postAngle(tiltDeg: number, azDeg: number, h = 3) {
  return { angle: deg(Math.acos(Math.sin(rad(tiltDeg)) * Math.cos(rad(azDeg)))), offset: h * Math.sin(rad(tiltDeg)) }
}
export const POST_TILT = 5
/** 角尺沿的两根梁：方位角（从正东起算） */
export const BEAMS = { ns: { name: '南北向', az: 90 }, ew: { name: '东西向', az: 0 } } as const
export type BeamKey = keyof typeof BEAMS
/** 转着量一圈时停的方向 */
export const SWEEP = [30, 60, 135]

// ---------- 第 6 课 二面角 ----------
/** 屋面坡角：半跨 4 m、脊高 3 m */
export const PITCH = deg(Math.atan2(3, 4))
/** 屋面内一条和檐口成 skew 度的直线，和楼板所成的角：sin = sin 坡角 × sin 夹角 */
export const rulerAngle = (pitchDeg: number, skewDeg: number) => deg(Math.asin(Math.sin(rad(pitchDeg)) * Math.sin(rad(skewDeg))))
export const SKEWS = { s90: { name: '垂直 90°', v: 90 }, s60: { name: '60°', v: 60 }, s45: { name: '45°', v: 45 } } as const
export type SkewKey = keyof typeof SKEWS
/** 量角器在檐口上的两个位置：离南端几米 */
export const EAVE_AT = [0.5, 7.5]

// ---------- 第 7 课 空间向量 ----------
/** 屋架各点的坐标（课内坐标：原点 A 在楼板西南角，x 向东，y 向北，z 向上；m） */
export const ROOF: Record<string, V3> = { A: [0, 0, 0], B: [8, 0, 0], C: [8, 12, 0], D: [0, 12, 0], R1: [4, 0, 3], R2: [4, 12, 3], E: [4, 6, 3], P: [4, 6, 0] }
export const RNAME: Record<string, string> = { A: 'A', B: 'B', C: 'C', D: 'D', R1: 'R₁', R2: 'R₂', E: 'E', P: 'P' }
export const N0: V3 = [0, 0, 1]
/** 西坡（过 A、D、R₁）和东坡（过 B、C、R₁）的法向量：取 z 分量为正的那一个，再约掉公因数 */
export function roofNormal(side: 'west' | 'east'): V3 {
  const [p, q] = side === 'west' ? [ROOF.A, ROOF.D] : [ROOF.B, ROOF.C]
  let n = cross(sub(q, p), sub(ROOF.R1, p))
  if (n[2] < 0) n = mul(n, -1)
  const g = n.map(Math.abs).filter(x => x > 1e-9).reduce((a, b) => gcd(a, b))
  return n.map(x => x / g + 0) as V3
}
const gcd = (a: number, b: number): number => (b < 1e-9 ? a : gcd(b, a % b))
/** 第 7 课的四项：要测的点、用到的向量 */
export const ITEMS = {
  roof: { name: '屋面和楼板', pts: ['A', 'D', 'R1'] },
  ridge: { name: '两坡屋面', pts: ['A', 'D', 'R1', 'B', 'C'] },
  brace: { name: '斜撑和东坡屋面', pts: ['A', 'E', 'B', 'C', 'R1'] },
  lamp: { name: '灯到西坡屋面', pts: ['P', 'A', 'D', 'R1'] },
} as const
export type ItemKey = keyof typeof ITEMS
/** 四项的结果 */
export function itemResult(k: ItemKey) {
  const n1 = roofNormal('west'), n2 = roofNormal('east')
  if (k === 'roof') return { value: angleNormals(n1, N0), cos: dot(n1, N0) / (len(n1) * len(N0)), unit: '°' }
  if (k === 'ridge') return { value: dihedral(n1, n2, true), normals: angleNormals(n1, n2), cos: dot(n1, n2) / (len(n1) * len(n2)), unit: '°' }
  if (k === 'brace') { const ae = sub(ROOF.E, ROOF.A); return { value: angleLinePlane(ae, n2), sin: Math.abs(dot(ae, n2)) / (len(ae) * len(n2)), dotv: dot(ae, n2), ae: len(ae), unit: '°' } }
  const ap = sub(ROOF.P, ROOF.A)
  return { value: distPointPlane(ROOF.P, { n: n1, d: dot(n1, ROOF.A) }), dotv: Math.abs(dot(ap, n1)), unit: 'm' }
}
/** P 到西坡屋面的垂足 */
export function footOnWest(): V3 { const n = roofNormal('west'), k = (dot(n, ROOF.P) - dot(n, ROOF.A)) / dot(n, n); return sub(ROOF.P, mul(n, k)) }
/** AE 在东坡屋面上的射影的终点（E 在东坡上的垂足） */
export function footOnEast(p: V3): V3 { const n = roofNormal('east'), k = (dot(n, p) - dot(n, ROOF.B)) / dot(n, n); return sub(p, mul(n, k)) }

// ---------- 拓展 ----------
/** 长方体 a × b × c，从一个顶点沿表面到对角顶点：三种展开路线 */
export function boxPaths(a: number, b: number, c: number) {
  const paths = [Math.hypot(a, b + c), Math.hypot(b, a + c), Math.hypot(c, a + b)]
  return { paths, min: Math.min(...paths) }
}
export const BOX = { a: 4, b: 3, c: 2 }
/**
 * 纸盒（长 a 沿 x、高 c 沿 y、宽 b 沿 z）从前左下角 S(0, 0, 0) 沿表面到对角 E(a, c, b) 的三种摊法：
 * 0 前面 + 顶面（共用长 a 的棱），1 左面 + 顶面（共用宽 b 的棱），2 前面 + 右面（共用高 c 的棱）。
 * 返回红线和共用棱的交点 Q（盒子上的位置）和线长
 */
export function boxRoute(way: 0 | 1 | 2) {
  const { a, b, c } = BOX
  if (way === 0) return { q: [a * c / (c + b), c, 0] as V3, len: Math.hypot(a, c + b) }
  if (way === 1) return { q: [0, c, b * c / (c + a)] as V3, len: Math.hypot(b, c + a) }
  return { q: [a, c * a / (a + b), 0] as V3, len: Math.hypot(c, a + b) }
}
/** 平面截球：截面圆的半径和面积；d ≥ R 时只碰到一个点（或碰不到） */
export const sphereCut = (R: number, d: number) => { const r = Math.sqrt(Math.max(0, R * R - d * d)); return { r, area: PI * r * r, k: r * r } }
export const BALL = 3
export const BALL_D = [0, 1.8, 3]
/** 斜二测直观图的面积 (√2/4)S */
export const obliqueArea = (S: number) => Math.SQRT2 / 4 * S
export const PLATE = 4
