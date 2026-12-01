// 程序画出来的贴图：切割垫的方格、红砖墙、泡沫的泡孔、沙子、纸板、钢尺的刻度、图纸。不用下载素材。
import * as THREE from 'three'

export const rng = (seed: number) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296
export const NUM = 'Geist, "Helvetica Neue", Arial, sans-serif'
export const FONT = '"PingFang SC","Microsoft YaHei",system-ui,sans-serif'
function canvas(w: number, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return { c, g: c.getContext('2d')! } }
function tex(c: HTMLCanvasElement, wrap = false, srgb = true) { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t }
const cache = new Map<string, THREE.Texture>()
const once = (key: string, f: () => THREE.Texture) => { let t = cache.get(key); if (!t) { t = f(); cache.set(key, t) } return t }

/** 绿色切割垫：1 cm 一格的白色细线，每 5 cm 一道粗线，边上有刻度数字。一张图 = 30 cm × 30 cm，可以拼 */
export function makeMat() {
  return once('mat', () => {
    const S = 1024, { c, g } = canvas(S), px = S / 30, r = rng(3)
    g.fillStyle = '#2f6b4f'; g.fillRect(0, 0, S, S)
    for (let k = 0; k < 9000; k++) { g.fillStyle = `rgba(${r() < 0.5 ? '20,60,40' : '70,130,95'},0.18)`; g.fillRect(r() * S, r() * S, 2, 2) }
    for (let i = 0; i <= 30; i++) {
      const w = i % 5 === 0 ? 2.6 : 1.1
      g.fillStyle = i % 5 === 0 ? 'rgba(235,245,238,0.75)' : 'rgba(235,245,238,0.42)'
      g.fillRect(i * px - w / 2, 0, w, S); g.fillRect(0, i * px - w / 2, S, w)
    }
    return tex(c, true)
  })
}

/** 红砖墙：错缝的砖，灰缝浅灰，每块砖深浅略不同。一张图 = 宽 1.0 m × 高 0.9 m（12 皮砖） */
export function makeBrick() {
  return once('brick', () => {
    const W = 512, H = 460, { c, g } = canvas(W, H), r = rng(11), rows = 12, bh = H / rows, bw = W / 4
    g.fillStyle = '#b9b2a6'; g.fillRect(0, 0, W, H)
    for (let j = 0; j < rows; j++) for (let i = -1; i < 5; i++) {
      const x = i * bw + (j % 2 ? bw / 2 : 0), v = r()
      g.fillStyle = `rgb(${150 + v * 40},${66 + v * 22},${48 + v * 14})`; g.fillRect(x + 3, j * bh + 3, bw - 6, bh - 5)
    }
    for (let k = 0; k < 16000; k++) { const v = r(); g.fillStyle = `rgba(${v < 0.5 ? '60,25,18' : '210,150,120'},0.16)`; g.fillRect(r() * W, r() * H, 1.6, 1.6) }
    return tex(c, true)
  })
}

/** 挤塑泡沫：蓝色底上细密的泡孔 */
export function makeFoam() {
  return once('foam', () => {
    const S = 512, { c, g } = canvas(S), r = rng(17)
    g.fillStyle = '#4f8fd0'; g.fillRect(0, 0, S, S)
    for (let k = 0; k < 26000; k++) { const v = r(); g.fillStyle = `rgba(${v < 0.5 ? '30,80,150' : '150,200,245'},0.22)`; g.beginPath(); g.arc(r() * S, r() * S, 0.8 + r() * 1.6, 0, 6.29); g.fill() }
    return tex(c, true)
  })
}

/** 白色发泡（EPS）泡沫：白底上一颗颗压在一起的小珠粒 */
export function makeEps() {
  return once('eps', () => {
    const S = 512, { c, g } = canvas(S), r = rng(19)
    g.fillStyle = '#f2f1ec'; g.fillRect(0, 0, S, S)
    for (let k = 0; k < 9000; k++) { const x = r() * S, y = r() * S, rr = 2 + r() * 3; g.strokeStyle = `rgba(150,148,140,${0.12 + r() * 0.12})`; g.lineWidth = 0.8; g.beginPath(); g.arc(x, y, rr, 0, 6.29); g.stroke() }
    for (let k = 0; k < 20000; k++) { g.fillStyle = `rgba(${r() < 0.5 ? '200,198,190' : '255,255,252'},0.3)`; g.fillRect(r() * S, r() * S, 1.2, 1.2) }
    return tex(c, true)
  })
}

/** 切开的泡沫断面：琥珀色底上一层泡孔（截面统一用琥珀色） */
export function makeCutFace() {
  return once('cutface', () => {
    const S = 512, { c, g } = canvas(S), r = rng(23)
    g.fillStyle = '#f2b24a'; g.fillRect(0, 0, S, S)
    for (let k = 0; k < 20000; k++) { const v = r(); g.fillStyle = `rgba(${v < 0.5 ? '180,110,30' : '255,220,150'},0.28)`; g.beginPath(); g.arc(r() * S, r() * S, 0.8 + r() * 1.8, 0, 6.29); g.fill() }
    return tex(c, true)
  })
}

/** 细沙：浅黄底上的颗粒 */
export function makeSand() {
  return once('sand', () => {
    const S = 512, { c, g } = canvas(S), r = rng(29)
    g.fillStyle = '#d9bf86'; g.fillRect(0, 0, S, S)
    for (let k = 0; k < 60000; k++) { const v = r(); g.fillStyle = v < 0.45 ? 'rgba(150,115,60,0.35)' : v < 0.9 ? 'rgba(245,228,180,0.4)' : 'rgba(90,70,45,0.5)'; g.fillRect(r() * S, r() * S, 1.5, 1.5) }
    return tex(c, true)
  })
}

/** 白卡纸：很淡的纤维 */
export function makeCard() {
  return once('card', () => {
    const S = 256, { c, g } = canvas(S), r = rng(31)
    g.fillStyle = '#f1efe8'; g.fillRect(0, 0, S, S)
    for (let k = 0; k < 900; k++) { g.strokeStyle = `rgba(160,150,130,${0.05 + r() * 0.06})`; g.lineWidth = 0.6; g.beginPath(); const x = r() * S, y = r() * S, a = r() * 6.28; g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9); g.stroke() }
    return tex(c, true)
  })
}

/** 瓦楞纸板：土黄色，带一道道很淡的楞 */
export function makeCardboard() {
  return once('cardboard', () => {
    const S = 256, { c, g } = canvas(S), r = rng(37)
    g.fillStyle = '#b98f5c'; g.fillRect(0, 0, S, S)
    for (let x = 0; x < S; x += 6) { g.fillStyle = 'rgba(120,85,45,0.16)'; g.fillRect(x, 0, 2, S) }
    for (let k = 0; k < 4000; k++) { g.fillStyle = `rgba(${r() < 0.5 ? '90,60,30' : '220,190,140'},0.14)`; g.fillRect(r() * S, r() * S, 1.5, 1.5) }
    return tex(c, true)
  })
}

/** 钢直尺：拉丝的钢色底，毫米刻度，每厘米一个数。len 是长度（cm） */
export function makeRuler(len: number) {
  return once(`ruler${len}`, () => {
    const W = Math.max(512, len * 40), H = 64, { c, g } = canvas(W, H), px = W / len
    g.fillStyle = '#c7cacc'; g.fillRect(0, 0, W, H)
    for (let k = 0; k < 600; k++) { g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(Math.random() * W, Math.random() * H, 30, 1) }
    g.fillStyle = '#1d2126'
    for (let mm = 0; mm <= len * 10; mm++) { const x = mm * px / 10, h = mm % 10 === 0 ? 26 : mm % 5 === 0 ? 18 : 10; g.fillRect(x, 0, 1.4, h) }
    g.font = `600 20px ${NUM}`; g.textAlign = 'center'
    for (let cm = 1; cm < len; cm++) g.fillText(String(cm), cm * px, 50)
    return tex(c)
  })
}

/** 灰白的墙面漆：极淡的斑驳 */
export function makePlaster() {
  return once('plaster', () => {
    const S = 512, { c, g } = canvas(S), r = rng(41)
    g.fillStyle = '#dcdad4'; g.fillRect(0, 0, S, S)
    for (let k = 0; k < 40; k++) { const x = r() * S, y = r() * S, q = g.createRadialGradient(x, y, 0, x, y, 40 + r() * 80); q.addColorStop(0, 'rgba(150,145,135,0.08)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, S, S) }
    for (let k = 0; k < 9000; k++) { g.fillStyle = `rgba(${r() < 0.5 ? '120,115,105' : '250,250,245'},0.08)`; g.fillRect(r() * S, r() * S, 1.5, 1.5) }
    return tex(c, true)
  })
}

/** 压型钢板的波纹（法线贴图）：一道道梯形的肋，横向重复 */
export function makeRibs() {
  return once('ribs', () => {
    const W = 256, H = 4, { c, g } = canvas(W, H)
    for (let x = 0; x < W; x++) {
      const t = (x % 64) / 64, s = t < 0.1 ? 1 : t < 0.2 ? 0 : t < 0.3 ? -1 : 0
      g.fillStyle = `rgb(${Math.round(128 + s * 90)},128,${Math.round(255 - Math.abs(s) * 50)})`; g.fillRect(x, 0, 1, H)
    }
    return tex(c, true, false)
  })
}

/** 一块文字牌 */
export function makeSign(text: string, w = 512, h = 128, bg = '#1e2a33', fg = '#f2f4f5', size = 0.5) {
  return once(`sign${text}${bg}${w}`, () => {
    const { c, g } = canvas(w, h)
    g.fillStyle = bg; g.fillRect(0, 0, w, h)
    g.fillStyle = fg; g.font = `600 ${Math.round(h * size)}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h * 0.54)
    return tex(c)
  })
}

/** 立柱上的高度刻度：白底，每 1 cm 一格，每 10 cm 一个数（单位 dm）。len：几分米 */
export function makeScale(len: number) {
  return once(`scale${len}`, () => {
    const W = 64, H = 128 * len, { c, g } = canvas(W, H), px = H / len
    g.fillStyle = '#f1f0ea'; g.fillRect(0, 0, W, H)
    g.fillStyle = '#1d2126'
    for (let k = 0; k <= len * 10; k++) { const y = H - k * px / 10, w = k % 10 === 0 ? 40 : k % 5 === 0 ? 28 : 16; g.fillRect(0, Math.min(H - 2, Math.max(0, y - 1)), w, 2) }
    g.font = `700 30px ${NUM}`; g.textAlign = 'right'; g.textBaseline = 'middle'
    for (let k = 1; k < len; k++) g.fillText(String(k), W - 4, H - k * px)
    return tex(c)
  })
}

/** 量角器的刻度盘：半圆，每度一格，每 10° 一个数，0° 在右边。画在 2:1 的图里，圆心在底边中点 */
export function makeDial() {
  return once('dial', () => {
    const S = 1024, { c, g } = canvas(S, S / 2), R = S / 2 - 8, cx = S / 2, cy = S / 2
    g.clearRect(0, 0, S, S / 2)
    g.fillStyle = 'rgba(214,220,226,1)'; g.beginPath(); g.arc(cx, cy, R, Math.PI, 0); g.fill()
    g.fillStyle = 'rgba(160,170,180,1)'; g.beginPath(); g.arc(cx, cy, R * 0.42, Math.PI, 0); g.fill()
    g.strokeStyle = '#1d2126'; g.fillStyle = '#1d2126'
    for (let d = 0; d <= 180; d++) {
      const a = -d * Math.PI / 180, l = d % 10 === 0 ? 46 : d % 5 === 0 ? 30 : 16
      g.lineWidth = d % 10 === 0 ? 3 : 1.6; g.beginPath(); g.moveTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); g.lineTo(cx + Math.cos(a) * (R - l), cy + Math.sin(a) * (R - l)); g.stroke()
    }
    g.font = `600 30px ${NUM}`; g.textAlign = 'center'; g.textBaseline = 'middle'
    for (let d = 0; d <= 180; d += 10) { const a = -d * Math.PI / 180; g.fillText(String(d), cx + Math.cos(a) * (R - 76), cy + Math.sin(a) * (R - 76)) }
    return tex(c)
  })
}

/** 图纸：淡蓝的方格，一格 1 cm。一张图 = 50 cm 见方 */
export function makeGridPaper() {
  return once('gridpaper', () => {
    const S = 1000, { c, g } = canvas(S), px = S / 50
    g.fillStyle = '#f6f5ef'; g.fillRect(0, 0, S, S)
    for (let i = 0; i <= 50; i++) { g.fillStyle = i % 10 === 0 ? 'rgba(80,140,190,0.55)' : 'rgba(80,140,190,0.25)'; const w = i % 10 === 0 ? 2.4 : 1; g.fillRect(i * px - w / 2, 0, w, S); g.fillRect(0, i * px - w / 2, S, w) }
    return tex(c)
  })
}

/** 夜间大楼的窗：一格格的灰玻璃，有的亮 */
export function makeFacade(seed: number) {
  return once(`facade${seed}`, () => {
    const W = 256, H = 512, { c, g } = canvas(W, H), r = rng(seed)
    g.fillStyle = '#b9b4aa'; g.fillRect(0, 0, W, H)
    for (let j = 0; j < 16; j++) for (let i = 0; i < 6; i++) { const v = r(); g.fillStyle = v < 0.15 ? '#8fa3b2' : `rgb(${60 + v * 30},${72 + v * 30},${84 + v * 30})`; g.fillRect(8 + i * 41, 10 + j * 31, 30, 20) }
    return tex(c, true)
  })
}
