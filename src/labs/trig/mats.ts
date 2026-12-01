// 程序画出来的贴图：广场铺装、座舱门上的号码、刻度环的号牌、水尺、货轮船名。不用下载素材。
import * as THREE from 'three'

export const rng = (seed: number) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296
export const FONT = '"PingFang SC","Microsoft YaHei",system-ui,sans-serif'
export const NUM = 'Geist, "Helvetica Neue", Arial, sans-serif'
export function canvas(w: number, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return { c, g: c.getContext('2d')! } }
export function tex(c: HTMLCanvasElement, wrap = false) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t }
const cache = new Map<string, THREE.Texture>()
export const once = (key: string, f: () => THREE.Texture) => { let t = cache.get(key); if (!t) { t = f(); cache.set(key, t) } return t }

/** 广场铺装：浅灰花岗岩条石错缝铺，每块深浅略有不同，缝是深灰的；四边能拼接。一张图 = 6 m × 6 m */
export function makePaving() {
  return once('paving', () => {
    const S = 1024, { c, g } = canvas(S), r = rng(5), rows = 12, bw = S / 6, bh = S / rows
    g.fillStyle = '#7b7a76'; g.fillRect(0, 0, S, S)
    for (let j = 0; j < rows; j++) for (let i = -1; i < 7; i++) {
      const x = i * bw + (j % 2 ? bw / 2 : 0), v = 168 + Math.floor(r() * 26), w = (r() - 0.5) * 8
      g.fillStyle = `rgb(${v + w},${v + w - 2},${v - 6})`; g.fillRect(x + 2, j * bh + 2, bw - 4, bh - 4)
    }
    for (let k = 0; k < 60000; k++) { const v = 120 + Math.floor(r() * 110); g.fillStyle = `rgba(${v},${v},${v - 4},0.22)`; g.fillRect(r() * S, r() * S, 1.4, 1.4) }
    for (let k = 0; k < 30; k++) { const x = r() * S, y = r() * S, q = g.createRadialGradient(x, y, 0, x, y, 40 + r() * 90); q.addColorStop(0, 'rgba(70,66,60,0.10)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, S, S) }
    return tex(c, true)
  })
}

/** 座舱门上的号码牌 */
export function makeNumber(n: number, bg: string, fg: string) {
  return once(`num${n}${bg}`, () => {
    const { c, g } = canvas(128)
    g.fillStyle = bg; g.fillRect(0, 0, 128, 128)
    g.fillStyle = fg; g.font = `700 84px ${NUM}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), 64, 70)
    return tex(c)
  })
}

/** 刻度环上的号牌：白底黑字 */
export function makePlate(text: string) {
  return once(`plate${text}`, () => {
    const { c, g } = canvas(256, 128)
    g.fillStyle = '#f4f4f0'; g.fillRect(0, 0, 256, 128)
    g.strokeStyle = '#30343a'; g.lineWidth = 8; g.strokeRect(4, 4, 248, 120)
    g.fillStyle = '#1d2126'; g.font = `700 82px ${NUM}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 128, 70)
    return tex(c)
  })
}

/** 水尺：搪瓷板，红白相间，每 0.1 m 一格，整米处有数字。图从下到上是 0 到 m 米 */
export function makeStaff(m: number) {
  return once(`staff${m}`, () => {
    const W = 128, H = 128 * m * 2, { c, g } = canvas(W, H), px = H / m
    g.fillStyle = '#f6f4ee'; g.fillRect(0, 0, W, H)
    for (let k = 0; k < m * 10; k++) {
      const y = H - (k + 1) * px / 10
      if (k % 2 === 0) { g.fillStyle = (Math.floor(k / 10) % 2) ? '#1d2a6b' : '#c8261e'; g.fillRect(0, y, W * 0.5, px / 10) }
    }
    g.fillStyle = '#c8261e'; g.font = `700 ${px * 0.32}px ${NUM}`; g.textAlign = 'center'; g.textBaseline = 'middle'
    for (let k = 0; k <= m; k++) g.fillText(String(k), W * 0.76, H - k * px - (k === 0 ? -px * 0.18 : 0) - (k === m ? -px * 0.18 : 0))
    return tex(c)
  })
}

/** 一块文字牌：深底浅字 */
export function makeSign(text: string, w = 512, h = 128, bg = '#1e2a33', fg = '#f2f4f5', size = 0.56) {
  return once(`sign${text}${bg}`, () => {
    const { c, g } = canvas(w, h)
    g.fillStyle = bg; g.fillRect(0, 0, w, h)
    g.fillStyle = fg; g.font = `600 ${Math.round(h * size)}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h * 0.54)
    return tex(c)
  })
}

/** 船舷上的吃水标尺：白色数字，每 2 m 一个 */
export function makeDraft() {
  return once('draft', () => {
    const { c, g } = canvas(64, 512)
    g.clearRect(0, 0, 64, 512)
    g.fillStyle = '#ffffff'; g.font = `700 40px ${NUM}`; g.textAlign = 'center'; g.textBaseline = 'middle'
    for (let k = 0; k <= 8; k += 2) g.fillText(`${k}M`.replace('0M', '0'), 32, 512 - k * 56 - 28)
    return tex(c)
  })
}
