// 氧化还原反应实验室的计算核心。画面、读数、任务判定都从这里取数，界面文件里不做计算。
// 取值约定写在规格卡 docs/specs/redox.md 里：相对原子质量 H 1、O 16、Cl 35.5、Mn 55、Fe 56、Cu 64、Na 23；
// N_A = 6.02×10²³ mol⁻¹；气体按标准状况，V_m = 22.4 L/mol。
export const NA = 6.02e23
export const VM = 22.4
export const AR = { H: 1, O: 16, Cl: 35.5, Mn: 55, Fe: 56, Cu: 64, Na: 23 } as const

// ---------- 物质和化合价 ----------
/** 一种物质：f 是显示用的化学式；atoms 各元素的原子数；q 总电荷；fix 预先给定的化合价（一种物质里有两种以上不确定的元素时用）；ions 复分解时交换的两部分 */
export interface Species { f: string; atoms: Record<string, number>; q?: number; fix?: Record<string, number>; ions?: [string, string] }
const S = (f: string, atoms: Record<string, number>, more: Partial<Species> = {}): Species => ({ f, atoms, ...more })
/** 本实验室用到的全部物质 */
export const SP = {
  Fe: S('Fe', { Fe: 1 }), Cu: S('Cu', { Cu: 1 }), Na: S('Na', { Na: 1 }), Zn: S('Zn', { Zn: 1 }),
  H2: S('H₂', { H: 2 }), O2: S('O₂', { O: 2 }), Cl2: S('Cl₂', { Cl: 2 }), I2: S('I₂', { I: 2 }),
  CuSO4: S('CuSO₄', { Cu: 1, S: 1, O: 4 }, { fix: { S: 6 }, ions: ['Cu', 'SO4'] }),
  FeSO4: S('FeSO₄', { Fe: 1, S: 1, O: 4 }, { fix: { S: 6 }, ions: ['Fe', 'SO4'] }),
  CuO: S('CuO', { Cu: 1, O: 1 }), H2O: S('H₂O', { H: 2, O: 1 }, { ions: ['H', 'OH'] }),
  CaO: S('CaO', { Ca: 1, O: 1 }), CaOH2: S('Ca(OH)₂', { Ca: 1, O: 2, H: 2 }),
  H2O2: S('H₂O₂', { H: 2, O: 2 }, { fix: { O: -1 } }),
  CaCO3: S('CaCO₃', { Ca: 1, C: 1, O: 3 }, { ions: ['Ca', 'CO3'] }), CO2: S('CO₂', { C: 1, O: 2 }), CO: S('CO', { C: 1, O: 1 }),
  NaOH: S('NaOH', { Na: 1, O: 1, H: 1 }, { ions: ['Na', 'OH'] }), HCl: S('HCl', { H: 1, Cl: 1 }, { ions: ['H', 'Cl'] }),
  NaCl: S('NaCl', { Na: 1, Cl: 1 }, { ions: ['Na', 'Cl'] }), Na2CO3: S('Na₂CO₃', { Na: 2, C: 1, O: 3 }, { ions: ['Na', 'CO3'] }),
  CaCl2: S('CaCl₂', { Ca: 1, Cl: 2 }, { ions: ['Ca', 'Cl'] }), Fe2O3: S('Fe₂O₃', { Fe: 2, O: 3 }),
  FeCl3: S('FeCl₃', { Fe: 1, Cl: 3 }, { fix: { Cl: -1 } }), FeCl2: S('FeCl₂', { Fe: 1, Cl: 2 }, { fix: { Cl: -1 } }),
  CuCl2: S('CuCl₂', { Cu: 1, Cl: 2 }, { fix: { Cl: -1 } }), MnO2: S('MnO₂', { Mn: 1, O: 2 }), MnCl2: S('MnCl₂', { Mn: 1, Cl: 2 }, { fix: { Cl: -1 } }),
  HNO3: S('HNO₃', { H: 1, N: 1, O: 3 }), CuNO32: S('Cu(NO₃)₂', { Cu: 1, N: 2, O: 6 }, { fix: { N: 5 } }), NO: S('NO', { N: 1, O: 1 }),
  NaClO: S('NaClO', { Na: 1, Cl: 1, O: 1 }), ClO2: S('ClO₂', { Cl: 1, O: 2 }),
  'Fe2+': S('Fe²⁺', { Fe: 1 }, { q: 2 }), 'Fe3+': S('Fe³⁺', { Fe: 1 }, { q: 3 }), 'Cu2+': S('Cu²⁺', { Cu: 1 }, { q: 2 }), 'Zn2+': S('Zn²⁺', { Zn: 1 }, { q: 2 }),
  'Mn2+': S('Mn²⁺', { Mn: 1 }, { q: 2 }), 'H+': S('H⁺', { H: 1 }, { q: 1 }), 'Cl-': S('Cl⁻', { Cl: 1 }, { q: -1 }), 'I-': S('I⁻', { I: 1 }, { q: -1 }),
  'MnO4-': S('MnO₄⁻', { Mn: 1, O: 4 }, { q: -1 }), 'ClO3-': S('ClO₃⁻', { Cl: 1, O: 3 }, { q: -1 }),
} satisfies Record<string, Species>
export type SpKey = keyof typeof SP

/** 化合物里一般不变的化合价：H +1、O −2、Na +1、K +1、Ca +2 */
const USUAL: Record<string, number> = { H: 1, O: -2, Na: 1, K: 1, Ca: 2 }
/**
 * 各元素的化合价：单质为 0；离子里各元素化合价的代数和等于离子电荷，化合物里等于 0。
 * 先用 fix 和常见化合价，剩下的那一种元素由代数和算出来。
 */
export function oxidationStates(sp: Species): Record<string, number> {
  const els = Object.keys(sp.atoms), q = sp.q ?? 0
  if (els.length === 1) return { [els[0]]: q / sp.atoms[els[0]] }
  const out: Record<string, number> = {}
  let unknown: string | null = null, sum = 0
  for (const e of els) {
    const v = sp.fix?.[e] ?? USUAL[e]
    if (v === undefined) { if (unknown) throw new Error(`${sp.f} 里有两种化合价不确定的元素`); unknown = e; continue }
    out[e] = v; sum += v * sp.atoms[e]
  }
  if (unknown) out[unknown] = (q - sum) / sp.atoms[unknown]
  else if (Math.abs(sum - q) > 1e-9) throw new Error(`${sp.f} 的化合价代数和对不上`)
  return out
}
export const ox = (k: SpKey) => oxidationStates(SP[k])
/** 化合价的写法：+2、0、−1 */
export const fmtOx = (v: number) => v > 0 ? `+${v}` : v < 0 ? `−${-v}` : '0'

// ---------- 反应 ----------
export type Side = [number, SpKey][]
/** 一个反应：cond 反应条件（写在等号上方）；gas、ppt 标 ↑ ↓ 的生成物；tag 写在化学式后面的说明，比如（浓） */
export interface Reaction { left: Side; right: Side; cond?: string; gas?: SpKey[]; ppt?: SpKey[]; tag?: Partial<Record<SpKey, string>> }
export const R = (left: Side, right: Side, more: Partial<Reaction> = {}): Reaction => ({ left, right, ...more })

/** 某元素在一边的全部原子，按化合价分组：{化合价: [原子数, 所在物质]} */
function atomsOf(side: Side, el: string) {
  const out: { v: number; n: number; sp: SpKey }[] = []
  for (const [c, k] of side) { const n = SP[k].atoms[el]; if (n) out.push({ v: ox(k)[el], n: n * c, sp: k }) }
  return out
}
export interface Change { el: string; from: number[]; to: number[]; up: number; down: number; atomsUp: number; atomsDown: number; perUp: number; perDown: number }
/** 每种元素的化合价变化。先把两边化合价相同的原子配掉，剩下的从低到高一一对应，算出升高和降低的总数 */
export function changes(r: Reaction): Change[] {
  const els = [...new Set(r.left.flatMap(([, k]) => Object.keys(SP[k].atoms)))]
  const out: Change[] = []
  for (const el of els) {
    const L = atomsOf(r.left, el), Rt = atomsOf(r.right, el)
    const lv: number[] = [], rv: number[] = []
    for (const a of L) for (let i = 0; i < a.n; i++) lv.push(a.v)
    for (const a of Rt) for (let i = 0; i < a.n; i++) rv.push(a.v)
    // 配掉化合价没变的原子
    const restL: number[] = [], pool = [...rv]
    for (const v of lv) { const j = pool.indexOf(v); if (j >= 0) pool.splice(j, 1); else restL.push(v) }
    if (!restL.length) continue
    restL.sort((a, b) => a - b); pool.sort((a, b) => a - b)
    let up = 0, down = 0, atomsUp = 0, atomsDown = 0, perUp = 0, perDown = 0
    restL.forEach((v, i) => { const d = pool[i] - v; if (d > 0) { up += d; atomsUp++; perUp = d } else if (d < 0) { down -= d; atomsDown++; perDown = -d } })
    out.push({ el, from: [...new Set(L.map(a => a.v))], to: [...new Set(Rt.map(a => a.v))], up, down, atomsUp, atomsDown, perUp, perDown })
  }
  return out
}
/** 是不是氧化还原反应：有元素的化合价升降 */
export function isRedox(r: Reaction) {
  const c = changes(r)
  return { redox: c.length > 0, up: c.filter(x => x.up > 0).map(x => x.el), down: c.filter(x => x.down > 0).map(x => x.el), changes: c }
}
export type BasicType = '化合' | '分解' | '置换' | '复分解' | '都不是'
const isElement = (k: SpKey) => Object.keys(SP[k].atoms).length === 1 && !SP[k].q
/** 四种基本反应类型 */
export function basicType(r: Reaction): BasicType {
  const L = r.left.map(x => x[1]), Rt = r.right.map(x => x[1])
  if (L.length >= 2 && Rt.length === 1) return '化合'
  if (L.length === 1 && Rt.length >= 2) return '分解'
  if (L.length === 2 && Rt.length === 2 && L.filter(isElement).length === 1 && Rt.filter(isElement).length === 1) return '置换'
  if (L.length === 2 && Rt.length === 2 && [...L, ...Rt].every(k => SP[k].ions)) {
    const [a, b] = L.map(k => SP[k].ions!), want = new Set([`${a[0]}|${b[1]}`, `${b[0]}|${a[1]}`])
    if (Rt.every(k => want.has(SP[k].ions!.join('|')))) return '复分解'
  }
  return '都不是'
}
/** 氧化剂、还原剂、氧化产物、还原产物：所含元素化合价降低的反应物是氧化剂，升高的是还原剂 */
export function roles(r: Reaction) {
  const c = changes(r)
  const pick = (side: Side, el: string, vs: number[], other: number[]) => side.find(([, k]) => SP[k].atoms[el] && vs.includes(ox(k)[el]) && !other.includes(ox(k)[el]))?.[1] ?? side.find(([, k]) => SP[k].atoms[el] && vs.includes(ox(k)[el]))![1]
  const up = c.find(x => x.up > 0)!, dn = c.find(x => x.down > 0)!
  const upTo = up.to.filter(v => v > Math.min(...up.from)), dnTo = dn.to.filter(v => v < Math.max(...dn.from))
  return {
    oxidant: pick(r.left, dn.el, dn.from, []), reductant: pick(r.left, up.el, up.from, []),
    oxProduct: pick(r.right, up.el, upTo, up.from), redProduct: pick(r.right, dn.el, dnTo, dn.from),
  }
}
/** 按方程式的系数，转移电子的物质的量（mol）：升高总数 = 降低总数 */
export function electrons(r: Reaction) {
  const c = changes(r), up = c.reduce((s, x) => s + x.up, 0), down = c.reduce((s, x) => s + x.down, 0)
  return { up, down, n: up }
}
const eText = (a: number, b: number) => a === 1 ? `${b}e⁻` : `${a}×${b === 1 ? '' : b}e⁻`
/** 双线桥：上面一条连还原剂和氧化产物（失电子），下面一条连氧化剂和还原产物（得电子） */
export function bridge(r: Reaction) {
  const c = changes(r), up = c.find(x => x.up > 0)!, dn = c.find(x => x.down > 0)!, ro = roles(r)
  return {
    lose: { el: up.el, from: ro.reductant, to: ro.oxProduct, text: `失 ${eText(up.atomsUp, up.perUp)}`, a: up.atomsUp, b: up.perUp },
    gain: { el: dn.el, from: ro.oxidant, to: ro.redProduct, text: `得 ${eText(dn.atomsDown, dn.perDown)}`, a: dn.atomsDown, b: dn.perDown },
  }
}
/** 某反应物里有几份的某元素变了价、几份没变（比如浓盐酸里被氧化的和只起酸作用的） */
export function partlyOxidized(r: Reaction, k: SpKey, el: string) {
  const [coef] = r.left.find(x => x[1] === k)!, total = coef * SP[k].atoms[el], c = changes(r).find(x => x.el === el)
  const changed = c ? c.atomsUp + c.atomsDown : 0
  const per = SP[k].atoms[el]
  return { total: coef, changed: changed / per, unchanged: (total - changed) / per }
}
/** n mol 某物质，每摩尔转移 perMole mol 电子：转移电子的物质的量和个数 */
export const electronsFor = (n: number, perMole: number) => ({ mol: n * perMole, count: n * perMole * NA })

// ---------- 第 1 课：九张反应牌 ----------
export const CARDS: Reaction[] = [
  R([[1, 'Fe'], [1, 'CuSO4']], [[1, 'FeSO4'], [1, 'Cu']]),
  R([[1, 'CuO'], [1, 'H2']], [[1, 'Cu'], [1, 'H2O']], { cond: '△' }),
  R([[2, 'H2'], [1, 'O2']], [[2, 'H2O']], { cond: '点燃' }),
  R([[1, 'CaO'], [1, 'H2O']], [[1, 'CaOH2']]),
  R([[2, 'H2O2']], [[2, 'H2O'], [1, 'O2']], { cond: 'MnO₂', gas: ['O2'] }),
  R([[1, 'CaCO3']], [[1, 'CaO'], [1, 'CO2']], { cond: '高温', gas: ['CO2'] }),
  R([[1, 'NaOH'], [1, 'HCl']], [[1, 'NaCl'], [1, 'H2O']]),
  R([[1, 'Na2CO3'], [1, 'CaCl2']], [[1, 'CaCO3'], [2, 'NaCl']], { ppt: ['CaCO3'] }),
  R([[1, 'Fe2O3'], [3, 'CO']], [[2, 'Fe'], [3, 'CO2']], { cond: '高温' }),
]
/** 判定过的牌里，有几张是氧化还原反应 */
export const countRedox = (idx: number[]) => idx.filter(i => isRedox(CARDS[i]).redox).length
/** 一张牌的化合价变化写成一句话：“Fe 0 → +2，Cu +2 → 0” */
export function changeText(r: Reaction) {
  const c = changes(r)
  if (!c.length) return '化合价都没有变'
  return c.map(x => `${x.el} ${x.from.map(fmtOx).join('、')} → ${x.to.filter(v => !x.from.includes(v) || x.to.length === 1).map(fmtOx).join(' 和 ')}`).join('；')
}

// ---------- 第 2 课：铁和硫酸铜溶液 ----------
export const L2 = { v: 0.1, c: 1.0 }   // 100 mL 1.0 mol/L 硫酸铜溶液
/** 加足量铁粉：溶解的铁、析出的铜、转移的电子、固体质量的变化 */
export function ironCopper(v = L2.v, c = L2.c) {
  const n = v * c, e = electronsFor(n, 2)
  return { nCu: n, nFe: n, mFe: n * AR.Fe, mCu: n * AR.Cu, eMol: e.mol, eCount: e.count, dm: n * (AR.Cu - AR.Fe) }
}
export const L2_REACT = {
  fe: R([[1, 'Fe'], [1, 'Cu2+']], [[1, 'Fe2+'], [1, 'Cu']]),
  na: R([[2, 'Na'], [1, 'Cl2']], [[2, 'NaCl']], { cond: '点燃' }),
  h: R([[1, 'H2'], [1, 'Cl2']], [[2, 'HCl']], { cond: '点燃' }),
}

// ---------- 第 3 课：蚀刻机 ----------
export const L3_REACT = {
  etch: R([[2, 'FeCl3'], [1, 'Cu']], [[2, 'FeCl2'], [1, 'CuCl2']]),
  blast: R([[1, 'Fe2O3'], [3, 'CO']], [[2, 'Fe'], [3, 'CO2']], { cond: '高温' }),
  mn: R([[1, 'MnO2'], [4, 'HCl']], [[1, 'MnCl2'], [1, 'Cl2'], [2, 'H2O']], { cond: '△', gas: ['Cl2'], tag: { HCl: '(浓)' } }),
}
/** 这块板蚀掉 6.4 g 铜：用掉的氯化铁、转移的电子 */
export function etchBoard(mCu = 6.4) {
  const nCu = mCu / AR.Cu, r = L3_REACT.etch, e = electrons(r).n
  return { nCu, nFeCl3: nCu * 2, eMol: nCu * e }
}
/** 1 mol 二氧化锰和浓盐酸：被氧化的 HCl、起酸作用的 HCl、转移的电子、标准状况下的氯气体积 */
export function mnHcl(nMnO2 = 1) {
  const p = partlyOxidized(L3_REACT.mn, 'HCl', 'Cl')
  return { oxidized: p.changed * nMnO2, acid: p.unchanged * nMnO2, eMol: electrons(L3_REACT.mn).n * nMnO2, vCl2: nMnO2 * VM }
}

// ---------- 第 4 课：强弱顺序 ----------
export type Particle = 'Cl2' | 'Fe3+' | 'Cu2+' | 'Fe2+'
export const PNAME: Record<Particle, string> = { Cl2: 'Cl₂', 'Fe3+': 'Fe³⁺', 'Cu2+': 'Cu²⁺', 'Fe2+': 'Fe²⁺' }
/** 氧化剂和它被还原后的样子（还原剂）：Cl₂/Cl⁻、Fe³⁺/Fe²⁺、Cu²⁺/Cu、Fe²⁺/Fe */
export const COUPLE: Record<Particle, SpKey> = { Cl2: 'Cl-', 'Fe3+': 'Fe2+', 'Cu2+': 'Cu', 'Fe2+': 'Fe' }
export type Tube = 'A' | 'B' | 'C' | 'D' | 'E'
export const TUBES: Record<Tube, { r: Reaction | null; oxidant: Particle; reductant: SpKey; what: string; see: string }> = {
  A: { r: R([[2, 'Fe2+'], [1, 'Cl2']], [[2, 'Fe3+'], [2, 'Cl-']]), oxidant: 'Cl2', reductant: 'Fe2+', what: '氯化亚铁溶液 + 氯水', see: '浅绿变棕黄，滴硫氰化钾溶液变红' },
  B: { r: R([[2, 'Fe3+'], [1, 'Cu']], [[2, 'Fe2+'], [1, 'Cu2+']]), oxidant: 'Fe3+', reductant: 'Cu', what: '氯化铁溶液 + 铜片', see: '铜片溶解，溶液变绿' },
  C: { r: R([[1, 'Cu2+'], [1, 'Fe']], [[1, 'Fe2+'], [1, 'Cu']]), oxidant: 'Cu2+', reductant: 'Fe', what: '硫酸铜溶液 + 铁钉', see: '铁钉表面出现红色固体' },
  D: { r: null, oxidant: 'Fe2+', reductant: 'Cu', what: '氯化亚铁溶液 + 铜片', see: '没有变化' },
  E: { r: R([[2, 'Fe3+'], [1, 'Fe']], [[3, 'Fe2+']]), oxidant: 'Fe3+', reductant: 'Fe', what: '氯化铁溶液 + 铁粉', see: '棕黄褪成浅绿' },
}
const asParticle = (k: SpKey): Particle | null => (['Cl2', 'Fe3+', 'Cu2+', 'Fe2+'] as string[]).includes(k) ? k as Particle : null
/** 由一个能发生的反应：氧化性 氧化剂 > 氧化产物，还原性 还原剂 > 还原产物 */
export function stronger(r: Reaction) {
  const ro = roles(r)
  return { ox: [ro.oxidant, ro.oxProduct] as [SpKey, SpKey], red: [ro.reductant, ro.redProduct] as [SpKey, SpKey] }
}
/** 一支试管给出的结论：[更强的, 更弱的]（都写成氧化剂）。D 管不反应：说明 Fe²⁺ 氧化不了铜，即 Cu²⁺ > Fe²⁺ */
export function tubePair(t: Tube): [Particle, Particle] {
  const d = TUBES[t]
  if (d.r) { const s = stronger(d.r).ox; return [asParticle(s[0])!, asParticle(s[1])!] }
  const prod = (Object.keys(COUPLE) as Particle[]).find(p => COUPLE[p] === d.reductant)!
  return [prod, d.oxidant]
}
/** 一组结论里，每种粒子比几种粒子强（传递着算） */
export function knownBelow(pairs: [Particle, Particle][]) {
  const all: Particle[] = ['Cl2', 'Fe3+', 'Cu2+', 'Fe2+'], below: Record<Particle, Set<Particle>> = { Cl2: new Set(), 'Fe3+': new Set(), 'Cu2+': new Set(), 'Fe2+': new Set() }
  for (const [a, b] of pairs) below[a].add(b)
  for (let k = 0; k < 4; k++) for (const p of all) for (const q of [...below[p]]) for (const r of below[q]) below[p].add(r)
  return Object.fromEntries(all.map(p => [p, below[p].size])) as Record<Particle, number>
}
/** 排顺序：信息够了给出从强到弱的一列；不够就说还缺哪一对 */
export function rank(pairs: [Particle, Particle][]): { order: Particle[] | null; missing: [Particle, Particle] | null } {
  const k = knownBelow(pairs), all = (Object.keys(k) as Particle[]).sort((a, b) => k[b] - k[a])
  for (let i = 0; i < all.length - 1; i++) if (k[all[i]] === k[all[i + 1]]) return { order: null, missing: [all[i], all[i + 1]] }
  return { order: all, missing: null }
}
/** 按排好的顺序判断能不能反应：氧化剂要比还原剂被氧化后的样子强 */
export function willReact(order: Particle[], oxidant: Particle, reductant: SpKey) {
  const prod = (Object.keys(COUPLE) as Particle[]).find(p => COUPLE[p] === reductant)
  if (!prod) return false
  return order.indexOf(oxidant) < order.indexOf(prod)
}

// ---------- 第 5 课：中间价态 ----------
export const L5 = { vH2O2: 10.0, cH2O2: 0.1, cKMnO4: 0.02 }
export const L5_REACT = {
  mno4: R([[5, 'H2O2'], [2, 'MnO4-'], [6, 'H+']], [[2, 'Mn2+'], [5, 'O2'], [8, 'H2O']], { gas: ['O2'] }),
  ki: R([[1, 'H2O2'], [2, 'I-'], [2, 'H+']], [[1, 'I2'], [2, 'H2O']]),
  cl: R([[2, 'Fe2+'], [1, 'Cl2']], [[2, 'Fe3+'], [2, 'Cl-']]),
  zn: R([[1, 'Fe2+'], [1, 'Zn']], [[1, 'Fe'], [1, 'Zn2+']]),
}
/** 高锰酸钾溶液滴定过氧化氢：终点体积（mL）、放出氧气（mol、标准状况 mL）、两边的电子（mol）。2MnO₄⁻ ~ 5H₂O₂ ~ 5O₂ */
export function titrate(nH2O2: number, cKMnO4: number) {
  const nMn = nH2O2 * 2 / 5
  return { vEnd: nMn / cKMnO4 * 1000, nMn, nO2: nH2O2, vO2: nH2O2 * VM * 1000, eLost: nH2O2 * 2, eGain: nMn * 5 }
}
/** 物质里某元素这一次是升还是降：给出反应前后的化合价 */
export function valenceMove(r: Reaction, k: SpKey, el: string) {
  const c = changes(r).find(x => x.el === el)!, from = ox(k)[el]
  const to = c.to.find(v => !c.from.includes(v))!
  return { from, to, role: to > from ? '还原剂' : '氧化剂' }
}
/** 铁的三种价态各有什么性质：最高价只能降，最低价只能升，中间价态两样都有 */
export const IRON_STATES = [{ v: 3, can: '只有氧化性' }, { v: 2, can: '既有氧化性又有还原性' }, { v: 0, can: '只有还原性' }]

// ---------- 第 6 课：废液回收 ----------
export const WASTE = { fe3: 0.4, fe2: 2.0, cu2: 1.0, fecl3Start: 2.4, cuEtched: 1.0 }
/**
 * 往含 Fe³⁺、Cu²⁺ 的废液里投 mFe 克铁粉。氧化性 Fe³⁺ > Cu²⁺，铁先和 Fe³⁺ 反应（2Fe³⁺ + Fe = 3Fe²⁺），用完了才置换铜（Cu²⁺ + Fe = Fe²⁺ + Cu）
 */
export function ironDose(nFe3: number, nCu2: number, mFe: number, nFe2 = 0) {
  const nFe = mFe / AR.Fe
  const s1 = Math.min(nFe, nFe3 / 2), s2 = Math.min(nFe - s1, nCu2)
  return {
    nFe, step1: s1, step2: s2, ironLeft: nFe - s1 - s2,
    cu: s2, mCu: s2 * AR.Cu, fe3Left: nFe3 - 2 * s1, cu2Left: nCu2 - s2, fe2: nFe2 + 3 * s1 + s2,
    eLost: 2 * (s1 + s2), eGainFe3: 2 * s1, eGainCu: 2 * s2,
  }
}
/** 把 nFe2 mol Fe²⁺ 全部变回 Fe³⁺ 要的氯气：2Fe²⁺ ~ Cl₂ */
export function chlorineFor(nFe2: number) {
  const n = nFe2 / 2
  return { n, v: n * VM, m: n * AR.Cl * 2, eLost: nFe2, eGain: n * 2 }
}
export const DOSES = { a: 56.0, b: 67.2 } as const
export type Dose = keyof typeof DOSES

// ---------- 第 7 课：配平 ----------
export const SKELETONS: { r: Reaction; name: string }[] = [
  { r: R([[1, 'Cu'], [1, 'HNO3']], [[1, 'CuNO32'], [1, 'NO'], [1, 'H2O']], { gas: ['NO'], tag: { HNO3: '(稀)' } }), name: '铜和稀硝酸' },
  { r: R([[1, 'MnO4-'], [1, 'Fe2+'], [1, 'H+']], [[1, 'Mn2+'], [1, 'Fe3+'], [1, 'H2O']]), name: '高锰酸根和亚铁离子' },
  { r: R([[1, 'ClO3-'], [1, 'Fe2+'], [1, 'H+']], [[1, 'Cl-'], [1, 'Fe3+'], [1, 'H2O']]), name: '氯酸根和亚铁离子' },
]
const gcd = (a: number, b: number): number => b ? gcd(b, a % b) : a
const lcm = (a: number, b: number) => a * b / gcd(a, b)
/** 两边各元素的原子数、总电荷是不是相等 */
export function conserved(r: Reaction) {
  const els = new Set([...r.left, ...r.right].flatMap(([, k]) => Object.keys(SP[k].atoms)))
  const cnt = (s: Side, e: string) => s.reduce((t, [c, k]) => t + c * (SP[k].atoms[e] ?? 0), 0)
  const chg = (s: Side) => s.reduce((t, [c, k]) => t + c * (SP[k].q ?? 0), 0)
  const atoms = [...els].every(e => cnt(r.left, e) === cnt(r.right, e))
  const e = electrons(r)
  return { atoms, charge: chg(r.left) === chg(r.right), chargeL: chg(r.left), chargeR: chg(r.right), electrons: e.up === e.down && e.up > 0 }
}
/**
 * 化合价升降法：① 标变价 ② 列出每个“单位”升几、降几 ③ 求最小公倍数，两边各乘几 ④ 配变价物质的系数 ⑤ 用原子守恒（离子方程式还有电荷守恒）配其余的
 */
export function balance(sk: Reaction) {
  // ① 变价元素：在左边各取一个单位（一个原子）看升降
  const els = [...new Set(sk.left.flatMap(([, k]) => Object.keys(SP[k].atoms)))]
  const moves: { el: string; from: number; to: number; spL: SpKey; spR: SpKey }[] = []
  for (const el of els) {
    const L = sk.left.filter(([, k]) => SP[k].atoms[el]).map(([, k]) => ({ k, v: ox(k)[el] }))
    const Rt = sk.right.filter(([, k]) => SP[k].atoms[el]).map(([, k]) => ({ k, v: ox(k)[el] }))
    const to = Rt.find(x => !L.some(l => l.v === x.v))
    if (to) moves.push({ el, from: L[0].v, to: to.v, spL: L[0].k, spR: to.k })
  }
  const up = moves.find(x => x.to > x.from)!, dn = moves.find(x => x.to < x.from)!
  // 每个变价的单位按一个原子算
  const du = up.to - up.from, dd = dn.from - dn.to
  const L = lcm(du, dd), ku = L / du, kd = L / dd
  // ④ 变价物质的系数：只含变价那部分的物质（硝酸里有一部分 N 不变价，留到第 ⑤ 步）
  const coef: Partial<Record<SpKey, number>> = {}
  const alsoUnchanged = (k: SpKey, el: string) => sk.right.some(([, x]) => x !== k && SP[x].atoms[el] && ox(x)[el] === ox(k)[el])
  for (const [m, k] of [[up, ku], [dn, kd]] as [typeof up, number][]) {
    if (!alsoUnchanged(m.spL, m.el)) coef[m.spL] = k / SP[m.spL].atoms[m.el]
    coef[m.spR] = k / SP[m.spR].atoms[m.el]
  }
  const fixed = { ...coef }
  // ⑤ 其余的：在 1–16 里找让原子和电荷都守恒的最小整数
  const rest = [...sk.left, ...sk.right].map(x => x[1]).filter(k => coef[k] === undefined)
  const all = [...sk.left, ...sk.right].map(x => x[1])
  const build = (c: Partial<Record<SpKey, number>>): Reaction => ({ ...sk, left: sk.left.map(([, k]) => [c[k]!, k]), right: sk.right.map(([, k]) => [c[k]!, k]) })
  let found: Partial<Record<SpKey, number>> | null = null
  const tryAt = (i: number, c: Partial<Record<SpKey, number>>): boolean => {
    if (i === rest.length) { const t = conserved(build(c)); if (t.atoms && t.charge) { found = { ...c }; return true } return false }
    for (let v = 1; v <= 16; v++) { c[rest[i]] = v; if (tryAt(i + 1, c)) return true }
    return false
  }
  tryAt(0, { ...coef })
  const final = found as Partial<Record<SpKey, number>> | null
  if (!final || all.some(k => !final[k])) throw new Error('配不平')
  const result = build(final)
  return {
    up: { el: up.el, from: up.from, to: up.to, per: du, times: ku, sp: up.spR }, down: { el: dn.el, from: dn.from, to: dn.to, per: dd, times: kd, sp: dn.spR },
    lcm: L, fixed, coef: final, result, check: conserved(result), e: electrons(result).n,
  }
}

// ---------- 拓展：消毒剂 ----------
export const MIX = R([[1, 'NaClO'], [2, 'HCl']], [[1, 'NaCl'], [1, 'Cl2'], [1, 'H2O']], { gas: ['Cl2'] })
/** 每克消毒剂得电子的物质的量，以及相当于氯气的几倍：(e / M) ÷ (2 / 71) */
export function availableChlorine(M: number, e: number) {
  const perGram = e / M
  return { perGram, ratio: perGram / (2 / (AR.Cl * 2)) }
}
export const DISINFECT = {
  cl2: { name: '氯气', f: 'Cl₂', M: AR.Cl * 2, e: 2 },
  clo2: { name: '二氧化氯', f: 'ClO₂', M: AR.Cl + AR.O * 2, e: 5 },
  naclo: { name: '次氯酸钠', f: 'NaClO', M: AR.Na + AR.Cl + AR.O, e: 2 },
} as const
export type Disinfect = keyof typeof DISINFECT

// ---------- 显示 ----------
/** 写成 1.204×10²³ 这样 */
export function sci(v: number, digits = 4) {
  if (v === 0) return '0'
  const e = Math.floor(Math.log10(Math.abs(v))), m = v / 10 ** e
  const sup = String(e).replace(/-/g, '⁻').replace(/\d/g, d => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+d])
  return `${m.toFixed(digits - 1)}×10${sup}`
}
/** 物质的量、质量这类读数：保留 n 位小数 */
export const fix = (v: number, n = 2) => (Math.abs(v) < 1e-9 ? 0 : v).toFixed(n)
