// 集控大屏上画的东西（画在一张画布上，贴到大屏上）：基地一天逐小时的发电（水电蓝、风电青、光伏金黄叠起来）、
// 城市要的送电计划（白色虚线），多出来的（浅黄）、缺的（橙红），储能充进去、放出来的（紫），右边一根储能柱。
import * as THREE from 'three'
import { FONT } from './mats'
import { STORE, f, hm, socAt } from './physics'

export interface ScreenData {
  pv: number[]; wind: number[]; hydro: number[]; load: number[]
  charge: number[] | null; out: number[] | null
  /** 画到哪个时刻（0–24） */
  upto: number; t: number
  kind: 'battery' | 'pumped'
  title: string
}
const C = { pv: '#f2b631', wind: '#3fd0e0', hydro: '#3d8bff', store: '#a67cff', surplus: 'rgba(255,233,160,0.55)', deficit: 'rgba(255,106,61,0.75)' }

export function makeScreen() {
  const c = document.createElement('canvas'); c.width = 1280; c.height = 720
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
  return { canvas: c, tex: t }
}

export function drawScreen(cv: HTMLCanvasElement, d: ScreenData) {
  const g = cv.getContext('2d')!, W = cv.width, H = cv.height
  g.fillStyle = '#0b1219'; g.fillRect(0, 0, W, H)
  g.fillStyle = '#e8eef3'; g.font = `600 34px ${FONT}`; g.textBaseline = 'top'; g.fillText(d.title, 40, 26)
  g.font = `500 26px ${FONT}`; g.fillStyle = '#9fb0bd'; g.textAlign = 'right'; g.fillText(`北京时间 ${hm(d.t)}`, W - 40, 30); g.textAlign = 'left'
  // 坐标
  const x0 = 90, x1 = W - 230, y0 = H - 70, y1 = 110, X = (h: number) => x0 + h / 24 * (x1 - x0), Y = (p: number) => y0 - p / 7.5 * (y0 - y1)
  g.strokeStyle = 'rgba(255,255,255,0.12)'; g.lineWidth = 1.5; g.fillStyle = '#7f8f9c'; g.font = `500 22px ${FONT}`
  for (const p of [0, 2, 4, 6]) { g.beginPath(); g.moveTo(x0, Y(p)); g.lineTo(x1, Y(p)); g.stroke(); g.textAlign = 'right'; g.fillText(String(p), x0 - 12, Y(p) - 11) }
  g.textAlign = 'center'; for (const h of [0, 6, 12, 18, 24]) g.fillText(String(h), X(h), y0 + 14)
  g.textAlign = 'left'; g.fillText('GW', 22, y1 - 34)
  const n = Math.min(24, Math.floor(d.upto)), frac = d.upto - n
  // 逐小时的发电（水电在下，风电在中，光伏在上）
  for (let h = 0; h < Math.min(24, Math.ceil(d.upto)); h++) {
    const w = (X(h + 1) - X(h)) * (h < n ? 1 : frac), xa = X(h)
    let base = 0
    for (const [v, col] of [[d.hydro[h], C.hydro], [d.wind[h], C.wind], [d.pv[h], C.pv]] as const) { g.fillStyle = col; g.globalAlpha = 0.85; g.fillRect(xa, Y(base + v), w, Y(base) - Y(base + v)); base += v }
    g.globalAlpha = 1
    const gen = base, L = d.load[h]
    if (gen > L) {
      const ch = d.charge?.[h] ?? 0
      if (ch > 0) { g.fillStyle = C.store; g.fillRect(xa, Y(L + ch), w, Y(L) - Y(L + ch)) }
      g.fillStyle = C.surplus; g.fillRect(xa, Y(gen), w, Y(L + ch) - Y(gen))
    } else {
      const o = d.out?.[h] ?? 0
      if (o > 0) { g.fillStyle = C.store; g.fillRect(xa, Y(gen + o), w, Y(gen) - Y(gen + o)) }
      g.fillStyle = C.deficit; g.fillRect(xa, Y(L), w, Y(gen + o) - Y(L))
    }
  }
  // 送电计划：白色虚线（整条都画）
  g.setLineDash([14, 10]); g.strokeStyle = '#ffffff'; g.lineWidth = 4; g.beginPath()
  for (let h = 0; h < 24; h++) { g.lineTo(X(h), Y(d.load[h])); g.lineTo(X(h + 1), Y(d.load[h])) }
  g.stroke(); g.setLineDash([])
  // 时间游标
  g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 3; g.beginPath(); g.moveTo(X(d.t), y1 - 8); g.lineTo(X(d.t), y0); g.stroke()
  // 图例
  g.font = `500 22px ${FONT}`
  const leg: [string, string][] = [['光伏', C.pv], ['风电', C.wind], ['水电', C.hydro], ['多出来', '#ffe9a0'], ['缺', '#ff6a3d'], ['储能', C.store]]
  leg.forEach(([s, col], i) => { const x = 90 + i * 150; g.fillStyle = col; g.fillRect(x, 78, 22, 16); g.fillStyle = '#c8d3db'; g.fillText(s, x + 30, 74) })
  g.strokeStyle = '#fff'; g.setLineDash([8, 6]); g.lineWidth = 3; g.beginPath(); g.moveTo(1000, 86); g.lineTo(1040, 86); g.stroke(); g.setLineDash([]); g.fillStyle = '#c8d3db'; g.fillText('送电计划', 1048, 74)
  // 储能柱：0–12 GW·h
  const bx = W - 150, bw = 70, top = y1 + 20, bot = y0
  g.strokeStyle = 'rgba(200,180,255,0.6)'; g.lineWidth = 3; g.strokeRect(bx, top, bw, bot - top)
  if (d.charge && d.out) {
    const s = socAt(d.charge, d.out, STORE[d.kind].eff, d.t), hgt = s / STORE.cap * (bot - top)
    g.fillStyle = C.store; g.fillRect(bx + 3, bot - hgt, bw - 6, hgt)
    g.fillStyle = '#e8ddff'; g.font = `600 26px ${FONT}`; g.textAlign = 'center'; g.fillText(f(s, 1), bx + bw / 2, bot - hgt - 34)
  }
  g.fillStyle = '#b9a8e8'; g.font = `500 21px ${FONT}`; g.textAlign = 'center'; g.fillText('储能 GW·h', bx + bw / 2, y0 + 14); g.fillText('12', bx + bw / 2, top - 28)
  g.textAlign = 'left'
}
