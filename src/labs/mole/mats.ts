// 程序画出来的贴图：洁净车间的环氧地坪、彩钢板墙、吊顶，各种牌子、瓶签、刻度、纸箱和化验单。不用下载素材。
import * as THREE from 'three'

export const rng = (seed: number) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296
function canvas(w: number, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return { c, g: c.getContext('2d')! } }
function tex(c: HTMLCanvasElement, srgb = true) { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t }
const clampT = <T extends THREE.Texture>(t: T) => { t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t }
const once = <T,>(f: () => T) => { let v: T | undefined; return () => (v ??= f()) }
const memo = <T,>(f: (k: string) => T) => { const c = new Map<string, T>(); return (k: string) => { if (!c.has(k)) c.set(k, f(k)); return c.get(k)! } }
export const FONT = '"PingFang SC", "Microsoft YaHei", sans-serif'
const MONO = 'ui-monospace, Menlo, monospace'

/** 环氧自流平地坪：浅灰、有一点云纹和细小的砂点；一格 4 m */
export const epoxyTex = once(() => {
  const S = 512, { c, g } = canvas(S), r = rng(5)
  g.fillStyle = '#b9bfc0'; g.fillRect(0, 0, S, S)
  for (let i = 0; i < 70; i++) { const x = r() * S, y = r() * S, R = 30 + r() * 90; for (const [ox, oy] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]]) { const q = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, R); q.addColorStop(0, r() < 0.5 ? 'rgba(150,158,160,0.22)' : 'rgba(214,220,220,0.22)'); q.addColorStop(1, 'rgba(185,191,192,0)'); g.fillStyle = q; g.fillRect(x + ox - R, y + oy - R, R * 2, R * 2) } }
  for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '120,126,128' : '240,244,244'},${0.08 + r() * 0.12})`; g.fillRect(r() * S, r() * S, 1, 1) }
  return tex(c)
})
/** 彩钢板墙：白色，竖向一道道板缝（一格是一块 1.2 m 宽的板） */
export const panelTex = once(() => {
  const W = 256, H = 512, { c, g } = canvas(W, H), r = rng(11)
  const q = g.createLinearGradient(0, 0, W, 0); q.addColorStop(0, '#eceeee'); q.addColorStop(0.5, '#f4f5f4'); q.addColorStop(1, '#e9ebeb'); g.fillStyle = q; g.fillRect(0, 0, W, H)
  for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '180,184,184' : '255,255,255'},0.12)`; g.fillRect(r() * W, r() * H, 1, 1) }
  g.fillStyle = '#b9bdbe'; g.fillRect(0, 0, 3, H); g.fillStyle = 'rgba(255,255,255,0.8)'; g.fillRect(3, 0, 2, H)
  return tex(c)
})
/** 吊顶：0.6 m 的方格板 */
export const ceilTex = once(() => {
  const S = 256, { c, g } = canvas(S)
  g.fillStyle = '#e8eae9'; g.fillRect(0, 0, S, S); g.fillStyle = '#c3c7c7'; g.fillRect(0, 0, S, 3); g.fillRect(0, 0, 3, S)
  return tex(c)
})
/** 不锈钢台面上的拉丝花纹用 lab-kit 的 Metal；这里是理化板台面：浅灰带细斑 */
export const benchTex = once(() => {
  const S = 256, { c, g } = canvas(S), r = rng(9)
  g.fillStyle = '#d6d9d8'; g.fillRect(0, 0, S, S)
  for (let i = 0; i < 6000; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '120,126,128' : '250,250,250'},${0.12 + r() * 0.15})`; g.fillRect(r() * S, r() * S, 1, 1) }
  return tex(c)
})

/** 一块写字的牌子：底色、字色，lines 每行一句，第一行大 */
export function makeSign(lines: string[], bg: string, fg: string, w = 512, h = 160) {
  const { c, g } = canvas(w, h)
  g.fillStyle = bg; g.fillRect(0, 0, w, h)
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'
  const big = Math.round(h * (lines.length > 1 ? 0.36 : 0.5))
  g.font = `700 ${big}px ${FONT}`; g.fillText(lines[0], w / 2, lines.length > 1 ? h * 0.36 : h / 2, w - 16)
  if (lines[1]) { g.font = `500 ${Math.round(h * 0.18)}px ${FONT}`; g.fillText(lines[1], w / 2, h * 0.75, w - 16) }
  return clampT(tex(c))
}

/** 瓶签：白底、上下两道色带，一行大字加一行小字 */
export const bottleLabel = memo(k => {
  const [text, band, sub] = k.split('|'), W = 256, H = 160, { c, g } = canvas(W, H)
  g.fillStyle = '#f7f6f1'; g.fillRect(0, 0, W, H); g.fillStyle = band; g.fillRect(0, 0, W, 22); g.fillRect(0, H - 10, W, 10)
  g.fillStyle = '#1e1f21'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${text.length > 5 ? 34 : 44}px ${FONT}`; g.fillText(text, W / 2, sub ? 68 : 84, W - 16)
  if (sub) { g.font = `600 27px ${FONT}`; g.fillStyle = '#3c3e42'; g.fillText(sub, W / 2, 114, W - 16) }
  return clampT(tex(c))
})
export const label = (text: string, band = '#2f6fb3', sub = '') => bottleLabel(`${text}|${band}|${sub}`)

/** 输液瓶的瓶签：白底蓝字，“氯化钠注射液 0.9% 500 mL” */
export const ivLabel = (name = '氯化钠注射液', pct = '0.9%') => ivMemo(`${name}|${pct}`)
const ivMemo = memo(k => {
  const [name, pct] = k.split('|'), W = 256, H = 256, { c, g } = canvas(W, H)
  g.fillStyle = '#f6f7f4'; g.fillRect(0, 0, W, H); g.fillStyle = '#1f5fa8'; g.fillRect(0, 0, W, 34)
  g.fillStyle = '#fff'; g.font = `700 22px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('大输液', W / 2, 17)
  g.fillStyle = '#16324f'; g.font = `700 36px ${FONT}`; g.fillText(name, W / 2, 84, W - 14)
  g.font = `700 48px ${FONT}`; g.fillStyle = '#1f5fa8'; g.fillText(pct, W / 2, 146)
  g.font = `600 30px ${FONT}`; g.fillStyle = '#16324f'; g.fillText('500 mL', W / 2, 202)
  g.fillStyle = '#1f5fa8'; g.fillRect(0, H - 14, W, 14)
  return clampT(tex(c))
})

/**
 * 竖直的刻度带：从 0 到 cap，每 step 一短线，每 mid 一中线，每 big 一长线和数字。
 * 原点在贴图底边，总高 H 像素对应 cap。用在量筒、气缸、液位计上。key 写成“cap|step|mid|big|单位”
 */
export const scaleTex = memo(k => {
  const [cap, step, mid, big] = k.split('|').map(Number), unit = k.split('|')[4] ?? ''
  const W = 128, H = 2048, { c, g } = canvas(W, H), per = (H - 60) / cap
  g.clearRect(0, 0, W, H)
  g.fillStyle = '#16233f'; g.textBaseline = 'middle'; g.font = `700 34px ${MONO}`
  for (let i = 0; i * step <= cap + 1e-6; i++) {
    const v = i * step, y = H - 30 - v * per, isBig = Math.abs(v / big - Math.round(v / big)) < 1e-6, isMid = Math.abs(v / mid - Math.round(v / mid)) < 1e-6
    g.fillRect(0, y - (isBig ? 2.5 : 1.5), isBig ? 56 : isMid ? 40 : 24, isBig ? 5 : 3)
    if (isBig && v > 0) g.fillText(`${Math.round(v * 10) / 10}`, 62, y)
  }
  if (unit) { g.font = `700 28px ${FONT}`; g.fillText(unit, 62, 20) }
  const t = tex(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping
  return t
})

/** 纸箱：牛皮纸色，印着品名和“20 瓶” */
export const cartonTex = once(() => {
  const W = 512, H = 256, { c, g } = canvas(W, H), r = rng(23)
  g.fillStyle = '#c69c6d'; g.fillRect(0, 0, W, H)
  for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '150,112,70' : '220,190,150'},0.18)`; g.fillRect(r() * W, r() * H, 2, 1) }
  g.fillStyle = '#7a5530'; g.fillRect(0, 0, W, 10); g.fillRect(0, H - 10, W, 10)
  g.fillStyle = '#23466f'; g.font = `700 44px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'
  g.fillText('氯化钠注射液', W / 2, 90); g.font = `600 34px ${FONT}`; g.fillText('500 mL × 20 瓶', W / 2, 158)
  return clampT(tex(c))
})

/** 化验单：一张白纸，表头、几行项目，只有血糖一行写了数 */
export const reportTex = once(() => {
  const W = 512, H = 680, { c, g } = canvas(W, H)
  g.fillStyle = '#fbfaf6'; g.fillRect(0, 0, W, H)
  g.fillStyle = '#20242a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 36px ${FONT}`; g.fillText('生化检验报告单', W / 2, 56)
  g.fillStyle = '#9aa0a6'; g.fillRect(30, 96, W - 60, 2); g.fillRect(30, 150, W - 60, 1)
  g.fillStyle = '#4a4f56'; g.font = `600 24px ${FONT}`; g.textAlign = 'left'
  g.fillText('项目', 40, 124); g.fillText('结果', 260, 124); g.fillText('单位', 380, 124)
  const rows: [string, string][] = [['葡萄糖', '5.0'], ['钠', ''], ['钾', ''], ['氯', ''], ['尿素', '']]
  rows.forEach(([n, v], i) => {
    const y = 190 + i * 64
    g.fillStyle = i === 0 ? '#fff3c4' : 'rgba(0,0,0,0)'; g.fillRect(30, y - 28, W - 60, 56)
    g.fillStyle = '#20242a'; g.font = `${i === 0 ? 700 : 500} 28px ${FONT}`; g.fillText(n, 40, y)
    g.font = `700 30px ${MONO}`; g.fillText(v || '·', 260, y)
    g.font = `500 24px ${FONT}`; g.fillStyle = '#4a4f56'; g.fillText('mmol/L', 380, y)
    g.fillStyle = '#d5d7d9'; g.fillRect(30, y + 30, W - 60, 1)
  })
  for (let i = 0; i < 6; i++) { g.fillStyle = '#e3e5e7'; g.fillRect(40, 540 + i * 22, 180 + (i * 47) % 200, 8) }
  return clampT(tex(c))
})

/** 网格屏：深色底，几行亮字（检测仪、装箱机计数屏用） */
export function screenTex(lines: string[], color = '#7dffb0', w = 512, h = 256) {
  const { c, g } = canvas(w, h)
  g.fillStyle = '#0b1310'; g.fillRect(0, 0, w, h)
  g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'
  const n = lines.length
  lines.forEach((s, i) => { g.font = `${i === n - 1 ? 700 : 500} ${i === n - 1 ? Math.round(h * 0.34) : Math.round(h * 0.17)}px ${i === n - 1 ? MONO : FONT}`; g.fillText(s, w / 2, h * (n === 1 ? 0.5 : i === n - 1 ? 0.66 : 0.22 + i * 0.2), w - 16) })
  return clampT(tex(c))
}
