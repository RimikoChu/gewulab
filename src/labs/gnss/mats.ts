// 卫星定位实验室用到的程序贴图：草坪、试验场的坐标格、水泥、岩壁、地砖、玻璃幕墙、电路板、屏幕。不用下载素材。
import * as THREE from 'three'

export const rng = (seed: number) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296
export const FONT = '"PingFang SC","Microsoft YaHei",system-ui,sans-serif'
export const MONO = 'ui-monospace, Menlo, Consolas, monospace'
export function canvas(w: number, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return { c, g: c.getContext('2d')! } }
export function tex(c: HTMLCanvasElement, wrap = false, srgb = true) { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t }
const cache = new Map<string, THREE.Texture>()
export const once = <T extends THREE.Texture>(key: string, f: () => T) => { let t = cache.get(key) as T | undefined; if (!t) { t = f(); cache.set(key, t) } return t }
/** 同一张贴图换一个重复次数（克隆，共享图像） */
export const rep = (t: THREE.Texture, rx: number, ry: number) => { const c = t.clone(); c.wrapS = c.wrapT = THREE.RepeatWrapping; c.repeat.set(rx, ry); c.needsUpdate = true; return c }

/** 山顶的草坪：修剪过的草，深浅两种割草的条带，细草叶 */
export function makeLawn() {
  return once('lawn', () => {
    const S = 512, { c, g } = canvas(S), r = rng(5)
    g.fillStyle = '#5d7a3a'; g.fillRect(0, 0, S, S)
    for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? 'rgba(120,150,70,0.16)' : 'rgba(40,60,20,0.12)'; g.fillRect(0, i * S / 4, S, S / 4) }
    for (let i = 0; i < 140; i++) {
      const x = r() * S, y = r() * S, rad = 14 + r() * 50, col = r() < 0.5 ? '120,132,64' : '58,84,36'
      for (const [ox, oy] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]]) { const q = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad); q.addColorStop(0, `rgba(${col},0.35)`); q.addColorStop(1, `rgba(${col},0)`); g.fillStyle = q; g.fillRect(x + ox - rad, y + oy - rad, rad * 2, rad * 2) }
    }
    for (let i = 0; i < 26000; i++) { const x = r() * S, y = r() * S, l = 1.5 + r() * 3.5; g.strokeStyle = r() < 0.5 ? `rgba(150,176,96,${0.18 + r() * 0.3})` : `rgba(36,56,22,${0.2 + r() * 0.3})`; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 2, y - l); g.stroke() }
    return tex(c, true)
  })
}

/** 试验场：草坪上用白漆画的坐标格（1 格 1 km），每 5 格一道粗线，坐标轴上写数 */
export function makeField(x0: number, x1: number, y0: number, y1: number, per = 96) {
  return once(`field${x0}${x1}${y0}${y1}`, () => {
    const W = (x1 - x0) * per, H = (y1 - y0) * per, { c, g } = canvas(W, H), r = rng(9)
    const lawn = makeLawn().image as HTMLCanvasElement
    for (let y = 0; y < H; y += 512) for (let x = 0; x < W; x += 512) g.drawImage(lawn, x, y)
    // 白漆：细线、粗线、坐标轴；漆面有点斑驳
    const X = (v: number) => (v - x0) * per, Y = (v: number) => (y1 - v) * per
    for (let v = x0; v <= x1; v++) { g.strokeStyle = v === 0 ? 'rgba(250,250,240,0.95)' : v % 5 === 0 ? 'rgba(240,242,232,0.7)' : 'rgba(235,238,228,0.42)'; g.lineWidth = v === 0 ? 7 : v % 5 === 0 ? 5 : 3; g.beginPath(); g.moveTo(X(v), 0); g.lineTo(X(v), H); g.stroke() }
    for (let v = y0; v <= y1; v++) { g.strokeStyle = v === 0 ? 'rgba(250,250,240,0.95)' : v % 5 === 0 ? 'rgba(240,242,232,0.7)' : 'rgba(235,238,228,0.42)'; g.lineWidth = v === 0 ? 7 : v % 5 === 0 ? 5 : 3; g.beginPath(); g.moveTo(0, Y(v)); g.lineTo(W, Y(v)); g.stroke() }
    g.fillStyle = 'rgba(245,246,238,0.9)'; g.font = `700 ${per * 0.42}px Geist, Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'top'
    for (let v = x0; v <= x1; v += 2) if (v !== 0) g.fillText(String(v), X(v), Y(0) + 10)
    g.textAlign = 'right'; g.textBaseline = 'middle'
    for (let v = y0; v <= y1; v += 2) if (v !== 0) g.fillText(String(v), X(0) - 12, Y(v))
    g.font = `italic 700 ${per * 0.55}px "Times New Roman", serif`; g.textAlign = 'left'; g.fillText('x / km', X(x1) - per * 2.4, Y(0) - per * 0.45); g.fillText('y / km', X(0) + 16, per * 0.5)
    // 草从漆线里冒出来：再撒一层草点
    for (let i = 0; i < W * H / 60; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '70,96,40' : '120,150,80'},${0.15 + r() * 0.25})`; g.fillRect(r() * W, r() * H, 1.5, 2.5) }
    return tex(c)
  })
}

/** 水泥 / 混凝土：细颗粒、几道水渍、模板留下的接缝 */
export function makeConcrete(base = [176, 174, 168], seed = 3, seams = 0) {
  return once(`conc${base}${seed}${seams}`, () => {
    const S = 512, { c, g } = canvas(S), r = rng(seed)
    g.fillStyle = `rgb(${base})`; g.fillRect(0, 0, S, S)
    for (let i = 0; i < 26000; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '70,66,60' : '240,236,228'},${0.08 + r() * 0.16})`; g.fillRect(r() * S, r() * S, 1 + r(), 1 + r()) }
    for (let i = 0; i < 30; i++) { const x = r() * S, y = r() * S, q = g.createRadialGradient(x, y, 0, x, y, 30 + r() * 70); q.addColorStop(0, 'rgba(60,62,58,0.10)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, S, S) }
    if (seams) { g.fillStyle = 'rgba(70,70,66,0.35)'; for (let k = 0; k <= seams; k++) { g.fillRect(0, k * S / seams - 1, S, 2); g.fillRect(k * S / seams - 1, 0, 2, S) } }
    return tex(c, true)
  })
}

/** 岩壁：深浅不一的岩块、斜向的裂隙、细颗粒 */
export function makeRock(seed = 13) {
  return once(`rock${seed}`, () => {
    const S = 512, { c, g } = canvas(S), r = rng(seed)
    g.fillStyle = '#7a7163'; g.fillRect(0, 0, S, S)
    for (let i = 0; i < 900; i++) {
      const x = r() * S, y = r() * S, rad = 6 + r() * 34, v = (r() - 0.5) * 60
      g.fillStyle = `rgba(${122 + v},${113 + v},${99 + v * 0.9},0.35)`; g.beginPath()
      for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + r() * 0.6, rr = rad * (0.6 + r() * 0.6); g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.7) }
      g.fill()
    }
    for (let i = 0; i < 160; i++) { let x = r() * S, y = r() * S; g.strokeStyle = `rgba(34,30,26,${0.25 + r() * 0.35})`; g.lineWidth = 0.8 + r() * 1.8; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 40; y += 6 + r() * 26; g.lineTo(x, y) } g.stroke() }
    for (let i = 0; i < 24000; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '40,36,30' : '210,200,184'},${0.08 + r() * 0.14})`; g.fillRect(r() * S, r() * S, 1 + r() * 1.5, 1 + r() * 1.5) }
    return tex(c, true)
  })
}

/** 广场铺装：浅色花岗岩方砖，砖缝、每块深浅不一 */
export function makePaving(tile = 64, base = [178, 172, 162]) {
  return once(`pave${tile}${base}`, () => {
    const S = 512, { c, g } = canvas(S), r = rng(11)
    g.fillStyle = '#7d7a74'; g.fillRect(0, 0, S, S)
    for (let y = 0; y < S; y += tile) for (let x = 0; x < S; x += tile) {
      const v = (r() - 0.5) * 18; g.fillStyle = `rgb(${base[0] + v},${base[1] + v},${base[2] + v})`; g.fillRect(x + 1.5, y + 1.5, tile - 3, tile - 3)
      for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '90,88,84' : '235,232,226'},${0.2 + r() * 0.3})`; g.fillRect(x + 2 + r() * (tile - 4), y + 2 + r() * (tile - 4), 1 + r(), 1 + r()) }
    }
    return tex(c, true)
  })
}

/** 沥青路面：深灰细颗粒，中间一道黄线、两边白线（u 横过路面） */
export function makeAsphalt(lines = true) {
  return once(`asphalt${lines}`, () => {
    const S = 512, { c, g } = canvas(S), r = rng(19)
    g.fillStyle = '#3c3d3f'; g.fillRect(0, 0, S, S)
    for (let i = 0; i < 30000; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '20,20,22' : '120,120,118'},${0.15 + r() * 0.2})`; g.fillRect(r() * S, r() * S, 1 + r(), 1 + r()) }
    if (lines) { g.fillStyle = 'rgba(232,186,60,0.85)'; g.fillRect(S / 2 - 5, 0, 4, S); g.fillRect(S / 2 + 3, 0, 4, S); g.fillStyle = 'rgba(235,235,230,0.8)'; g.fillRect(18, 0, 6, S); g.fillRect(S - 24, 0, 6, S) }
    return tex(c, true)
  })
}

/** 玻璃幕墙：一格一格的深色玻璃，映着天光，格子之间是铝框；每隔几层一道层间的横梁。cols×rows 格 */
export function makeCurtain(seed = 43, tint: [number, number, number] = [44, 64, 78]) {
  return once(`curtain${seed}${tint}`, () => {
    const W = 512, H = 512, { c, g } = canvas(W, H), r = rng(seed), nx = 4, ny = 4
    g.fillStyle = '#9aa2a6'; g.fillRect(0, 0, W, H)
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
      const q = g.createLinearGradient(0, y * H / ny, 0, (y + 1) * H / ny), v = r() * 14
      q.addColorStop(0, `rgb(${tint[0] + 30 + v},${tint[1] + 34 + v},${tint[2] + 36 + v})`); q.addColorStop(0.55, `rgb(${tint[0] + v},${tint[1] + v},${tint[2] + v})`); q.addColorStop(1, `rgb(${tint[0] - 16 + v},${tint[1] - 18 + v},${tint[2] - 18 + v})`)
      g.fillStyle = q; g.fillRect(x * W / nx + 5, y * H / ny + 5, W / nx - 10, H / ny - 14)
      // 有的窗后亮着灯、有的拉着百叶
      if (r() < 0.22) { g.fillStyle = 'rgba(255,228,170,0.16)'; g.fillRect(x * W / nx + 5, y * H / ny + 5, W / nx - 10, H / ny - 14) }
      if (r() < 0.25) { g.fillStyle = 'rgba(210,212,206,0.25)'; for (let k = 0; k < 10; k++) g.fillRect(x * W / nx + 5, y * H / ny + 8 + k * 9, W / nx - 10, 3) }
    }
    g.fillStyle = '#c3c8ca'; for (let y = 0; y < ny; y++) g.fillRect(0, (y + 1) * H / ny - 10, W, 6)
    return tex(c, true)
  })
}

/** 住宅楼的外墙：浅色涂料、一排排窗、窗下的空调机位 */
export function makeFacade(seed = 7, base = [214, 206, 192]) {
  return once(`facade${seed}${base}`, () => {
    const W = 256, H = 256, { c, g } = canvas(W, H), r = rng(seed)
    g.fillStyle = `rgb(${base})`; g.fillRect(0, 0, W, H)
    for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '120,112,100' : '250,246,238'},${0.08 + r() * 0.1})`; g.fillRect(r() * W, r() * H, 1.5, 1.5) }
    for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) {
      const px = x * 128 + 24, py = y * 128 + 22, q = g.createLinearGradient(0, py, 0, py + 70)
      q.addColorStop(0, '#5f7482'); q.addColorStop(1, '#2c3a44'); g.fillStyle = '#e8e4dc'; g.fillRect(px - 4, py - 4, 88, 78)
      g.fillStyle = q; g.fillRect(px, py, 80, 70); g.fillStyle = '#e8e4dc'; g.fillRect(px + 38, py, 4, 70)
      if (r() < 0.3) { g.fillStyle = 'rgba(255,226,170,0.25)'; g.fillRect(px, py, 80, 70) }
      g.fillStyle = 'rgba(80,76,70,0.5)'; g.fillRect(px - 6, py + 80, 92, 4)
    }
    return tex(c, true)
  })
}

/** 电路板：深绿色的阻焊层、铜走线、焊盘、丝印 */
export function makePcb() {
  return once('pcb', () => {
    const S = 512, { c, g } = canvas(S), r = rng(23)
    g.fillStyle = '#14402c'; g.fillRect(0, 0, S, S)
    for (let i = 0; i < 220; i++) {
      let x = r() * S, y = r() * S; g.strokeStyle = `rgba(${r() < 0.5 ? '196,150,72' : '60,120,80'},0.7)`; g.lineWidth = 1 + r() * 2.5; g.beginPath(); g.moveTo(x, y)
      for (let k = 0; k < 4; k++) { if (r() < 0.5) x += (r() - 0.5) * 120; else y += (r() - 0.5) * 120; g.lineTo(x, y) }
      g.stroke()
    }
    for (let i = 0; i < 260; i++) { g.fillStyle = '#c8a35a'; g.beginPath(); g.arc(r() * S, r() * S, 2 + r() * 2.5, 0, 7); g.fill() }
    g.strokeStyle = 'rgba(235,235,225,0.6)'; g.lineWidth = 1.5; for (let i = 0; i < 26; i++) g.strokeRect(r() * S, r() * S, 10 + r() * 40, 8 + r() * 26)
    return tex(c, true)
  })
}

/** 一块会换内容的屏幕：draw 里画字，返回贴图；内容变了调用 redraw */
export function makeScreen(w: number, h: number) {
  const { c, g } = canvas(w, h), t = tex(c)
  return { c, g, t }
}
