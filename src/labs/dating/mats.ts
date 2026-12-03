// 程序画的贴图：木纹、地面、柔光。都用画布画，不下载素材。
import * as THREE from 'three'
import { rng } from './geo'

export const FONT = '"PingFang SC","Microsoft YaHei","Noto Sans SC",sans-serif'
export const tex = (c: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t }
export function canvas(w: number, h: number) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!] as const }
/** 自流平地面的细碎斑点 */
export function makeFloor(base: string, spots: string[], seed = 5) {
  const [c, g] = canvas(512, 512); g.fillStyle = base; g.fillRect(0, 0, 512, 512); const r = rng(seed)
  for (let i = 0; i < 5200; i++) { g.globalAlpha = 0.1 + r() * 0.22; g.fillStyle = spots[Math.floor(r() * spots.length)]; const s = 0.8 + r() * 2; g.fillRect(r() * 512, r() * 512, s, s) }
  g.globalAlpha = 1; const t = tex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t
}
/** 木台面：沿长边的细纹 */
export function makeWood(base: string) {
  const [c, g] = canvas(1024, 512), r = rng(23); g.fillStyle = base; g.fillRect(0, 0, 1024, 512)
  for (let i = 0; i < 420; i++) { const y = r() * 512, a = 2 + r() * 5, f = 0.003 + r() * 0.004, p = r() * 6; g.strokeStyle = r() < 0.6 ? `rgba(70,40,18,${0.05 + r() * 0.1})` : `rgba(255,232,196,${0.05 + r() * 0.1})`; g.lineWidth = 0.6 + r() * 2; g.beginPath(); for (let x = 0; x <= 1024; x += 32) g.lineTo(x, y + Math.sin(x * f + p) * a); g.stroke() }
  const t = tex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t
}
let glow: THREE.Texture | null = null
/** 圆形柔光 */
export function glowTex() {
  if (glow) return glow
  const [c, g] = canvas(128, 128), q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.25, 'rgba(255,255,255,0.6)'); q.addColorStop(0.6, 'rgba(255,255,255,0.14)'); q.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = q; g.fillRect(0, 0, 128, 128); return (glow = tex(c))
}
