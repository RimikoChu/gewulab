// 程序画的贴图：标牌、电离辐射标志、屏幕的底、核素符号。都用画布画，不下载素材。
import * as THREE from 'three'
import { rng } from './geo'

export const FONT = '"PingFang SC","Microsoft YaHei","Noto Sans SC",sans-serif'
export const tex = (c: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t }
export function canvas(w: number, h: number) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!] as const }

/** 一块标牌：第一行大，后面的行小；even 为真时每行一样大 */
export function makeSign(lines: string[], bg: string, fg: string, w = 512, h = 128, even = false) {
  const [c, g] = canvas(w, h); g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'
  if (even) { g.font = `600 ${h * 0.34}px ${FONT}`; lines.forEach((l, i) => g.fillText(l, w / 2, h * (i + 0.5) / lines.length, w * 0.94)); return tex(c) }
  const big = lines.length > 1 ? h * 0.42 : h * 0.56
  g.font = `600 ${big}px ${FONT}`; g.fillText(lines[0], w / 2, lines.length > 1 ? h * 0.36 : h * 0.53, w * 0.92)
  lines.slice(1).forEach((l, i) => { g.font = `400 ${h * 0.2}px ${FONT}`; g.fillText(l, w / 2, h * (0.76 + i * 0.22), w * 0.92) })
  return tex(c)
}
/** 电离辐射警告标志：黄底黑边三角，里面三叶形 */
export function makeTrefoil(text = '当心电离辐射') {
  const [c, g] = canvas(512, 620); g.clearRect(0, 0, 512, 620)
  const tri = (k: number) => { g.beginPath(); const cx = 256, cy = 300; for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + i * Math.PI * 2 / 3; g[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * k, cy + Math.sin(a) * k) } g.closePath() }
  g.lineJoin = 'round'; g.lineWidth = 36; g.strokeStyle = '#15181a'; g.fillStyle = '#15181a'; tri(248); g.fill(); g.stroke(); g.lineWidth = 20; g.strokeStyle = g.fillStyle = '#f6c324'; tri(218); g.fill(); g.stroke()
  g.fillStyle = '#15181a'; g.beginPath(); g.arc(256, 306, 18, 0, Math.PI * 2); g.fill()
  for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + Math.PI / 3 + i * Math.PI * 2 / 3 - Math.PI; g.beginPath(); g.arc(256, 306, 92, a - Math.PI / 6, a + Math.PI / 6); g.arc(256, 306, 28, a + Math.PI / 6, a - Math.PI / 6, true); g.closePath(); g.fill() }
  g.font = `600 52px ${FONT}`; g.textAlign = 'center'; g.fillStyle = '#15181a'; g.fillRect(40, 508, 432, 84); g.fillStyle = '#f6c324'; g.fillText(text, 256, 568)
  return tex(c)
}
/** 在画布上写一个核素符号：左上质量数、左下电荷数。返回写到了哪（右边缘） */
export function drawNuc(g: CanvasRenderingContext2D, x: number, y: number, n: { z: number; a: number }, sym: string, size: number, color = '#fff') {
  const f = (k: number) => `600 ${size * k}px Georgia, "Times New Roman", serif`
  g.fillStyle = color; g.textBaseline = 'alphabetic'; g.font = f(0.5)
  const A = String(n.a), Z = n.z < 0 ? `−${-n.z}` : String(n.z), w = Math.max(g.measureText(A).width, g.measureText(Z).width)
  g.textAlign = 'right'; g.fillText(A, x + w, y - size * 0.4); g.fillText(Z, x + w, y + size * 0.2)
  g.textAlign = 'left'; g.font = f(1); g.fillText(sym, x + w + size * 0.05, y)
  return x + w + size * 0.05 + g.measureText(sym).width
}
/** 水磨石 / 自流平地面的细碎斑点 */
export function makeFloor(base: string, spots: string[], seed = 5) {
  const [c, g] = canvas(512, 512); g.fillStyle = base; g.fillRect(0, 0, 512, 512); const r = rng(seed)
  for (let i = 0; i < 5200; i++) { g.globalAlpha = 0.1 + r() * 0.22; g.fillStyle = spots[Math.floor(r() * spots.length)]; const s = 0.8 + r() * 2; g.fillRect(r() * 512, r() * 512, s, s) }
  g.globalAlpha = 1
  const t = tex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t
}
/** 圆形柔光：亮斑、光晕用 */
let glow: THREE.Texture | null = null
export function glowTex() {
  if (glow) return glow
  const [c, g] = canvas(128, 128); const q = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.25, 'rgba(255,255,255,0.6)'); q.addColorStop(0.6, 'rgba(255,255,255,0.14)'); q.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = q; g.fillRect(0, 0, 128, 128); return (glow = tex(c))
}

/** 清水混凝土：浅灰底，大块的深浅、几道竖向的水痕、一格格模板缝。size 是一张贴图盖多少米 */
const conc = new Map<string, THREE.Texture>()
export function concreteTex(size: number, base = '#cbc8bf', joints = true) {
  const key = `${size}${base}${joints}`, hit = conc.get(key); if (hit) return hit
  const [c, g] = canvas(1024, 1024), r = rng(17); g.fillStyle = base; g.fillRect(0, 0, 1024, 1024)
  for (let i = 0; i < 260; i++) { const x = r() * 1024, y = r() * 1024, s = 30 + r() * 110, d = r() < 0.5 ? '70,68,62' : '250,248,240'; for (const [ox, oy] of [[0, 0], [1024, 0], [-1024, 0], [0, 1024], [0, -1024]]) { const q = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, s); q.addColorStop(0, `rgba(${d},0.07)`); q.addColorStop(1, `rgba(${d},0)`); g.fillStyle = q; g.fillRect(x + ox - s, y + oy - s, s * 2, s * 2) } }
  for (let i = 0; i < 9000; i++) { g.fillStyle = r() < 0.6 ? 'rgba(60,58,52,0.1)' : 'rgba(255,255,255,0.12)'; g.fillRect(r() * 1024, r() * 1024, 1 + r() * 2, 1 + r() * 2) }
  if (joints) { for (let i = 0; i < 4; i++) { g.fillStyle = 'rgba(50,48,44,0.3)'; g.fillRect(i * 256, 0, 2.5, 1024); g.fillRect(0, i * 256, 1024, 2.5) } }
  const t = tex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / size, 1 / size); conc.set(key, t); return t
}

/** 木台面：沿长边的细纹 */
export function makeWood(base: string) {
  const [c, g] = canvas(1024, 512), r = rng(23); g.fillStyle = base; g.fillRect(0, 0, 1024, 512)
  for (let i = 0; i < 420; i++) { const y = r() * 512, a = 2 + r() * 5, f = 0.003 + r() * 0.004, p = r() * 6; g.strokeStyle = r() < 0.6 ? `rgba(92,52,20,${0.05 + r() * 0.1})` : `rgba(255,232,196,${0.05 + r() * 0.1})`; g.lineWidth = 0.6 + r() * 2; g.beginPath(); for (let x = 0; x <= 1024; x += 32) g.lineTo(x, y + Math.sin(x * f + p) * a); g.stroke() }
  const t = tex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t
}
