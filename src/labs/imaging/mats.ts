// 各处共用的材质和程序画出来的贴图：半透明的人体、湿润的组织、玻璃、地胶板、木饰面、牌子和屏幕。不用下载素材。
import * as THREE from 'three'

/** 半透明的人体：正对着看很透，轮廓处变实，像一层磨砂玻璃；带一点朝上的受光，看得出起伏。亮墙、暗墙前面都看得清 */
export function ghostMat(color = '#a9e2ee', base = 0.07, rim = 0.78, pow = 1.9) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uBase: { value: base }, uRim: { value: rim }, uPow: { value: pow }, uTint: { value: new THREE.Color('#ffffff') }, uTintK: { value: 0 } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; varying vec3 vW; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vW = normalize(mat3(modelMatrix) * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform vec3 uColor; uniform vec3 uTint; uniform float uTintK; uniform float uBase; uniform float uRim; uniform float uPow; varying vec3 vN; varying vec3 vV; varying vec3 vW; void main(){ float f = pow(clamp(1.0 - abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0), uPow); float l = 0.55 + 0.45 * clamp(dot(normalize(vW), normalize(vec3(0.5, 0.75, 0.45))), 0.0, 1.0); vec3 h = normalize(vec3(0.35, 0.55, 0.76)); float s = pow(clamp(dot(normalize(vN), h), 0.0, 1.0), 40.0); vec3 c = mix(uColor, uTint, uTintK); gl_FragColor = vec4(c * l + vec3(s * 0.28), clamp(uBase + uRim * f + s * 0.14 + uTintK * 0.16, 0.0, 1.0)); }',
    transparent: true, depthWrite: false, side: THREE.FrontSide,
  })
}
/** 湿润的组织：器官、细胞、血管 */
export const wet = (color: string | null, o: Partial<THREE.MeshPhysicalMaterialParameters> = {}) => new THREE.MeshPhysicalMaterial({ ...(color ? { color } : { vertexColors: true }), roughness: 0.45, clearcoat: 0.55, clearcoatRoughness: 0.28, sheen: 0.4, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ffd9cc'), ...o })
/** 半透明的软东西（血管壁、细胞膜、组织液） */
export const gel = (color: string, opacity: number, o: Partial<THREE.MeshPhysicalMaterialParameters> = {}) => new THREE.MeshPhysicalMaterial({ color, transparent: true, opacity, roughness: 0.25, clearcoat: 0.6, clearcoatRoughness: 0.2, depthWrite: false, ...o })
export const glassMat = (opacity = 0.2, tint = '#b9d5da') => new THREE.MeshPhysicalMaterial({ color: tint, transparent: true, opacity, roughness: 0.03, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 2.6, depthWrite: false, side: THREE.DoubleSide })
/** 玻璃器皿：正对着看几乎全透，边缘和高光处变实，里面的液体颜色不发灰 */
export function clearGlass(base = 0.05, edge = 0.5, tint = '#c9e2e6') {
  const m = new THREE.MeshPhysicalMaterial({ color: tint, transparent: true, roughness: 0.03, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.5, depthWrite: false, side: THREE.DoubleSide })
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `float fr = pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 2.6);\nfloat sp = dot(reflectedLight.directSpecular + reflectedLight.indirectSpecular, vec3(0.333));\ndiffuseColor.a = clamp(${base.toFixed(3)} + ${edge.toFixed(3)} * fr + sp * 0.55, 0.0, 0.95);\n#include <opaque_fragment>`) }
  m.customProgramCacheKey = () => `imaging-glass-${base}-${edge}`
  return m
}
export const glowMat = (color: string, k = 1.4) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), toneMapped: false })

// ---------- 贴图 ----------
const FONT = '"PingFang SC", "Microsoft YaHei", sans-serif'
const rnd = (seed: number) => { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647 }
export function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat?: [number, number]) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat) }
  return t
}
/** 医院走廊的地胶板：暖灰色，很细的斑点，隔一段一道焊缝 */
export const vinyl = (repeat: [number, number]) => canvasTex(512, 512, g => {
  const r = rnd(5); g.fillStyle = '#a7aca8'; g.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${r() > 0.55 ? '222,226,220' : '98,108,108'},${0.1 + r() * 0.22})`; g.fillRect(r() * 512, r() * 512, 1 + r() * 2.4, 1 + r() * 2) }
  g.fillStyle = 'rgba(80,90,92,0.5)'; g.fillRect(0, 0, 2, 512)
}, repeat)
export const wood = (repeat: [number, number], base = '#b98d5f') => canvasTex(512, 256, g => {
  const r = rnd(11); g.fillStyle = base; g.fillRect(0, 0, 512, 256)
  for (let i = 0; i < 280; i++) { const y = r() * 256; g.strokeStyle = `rgba(${r() > 0.5 ? '98,66,36' : '230,198,154'},${0.08 + r() * 0.2})`; g.lineWidth = 0.6 + r() * 1.8; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(170, y + (r() - 0.5) * 9, 340, y + (r() - 0.5) * 9, 512, y + (r() - 0.5) * 5); g.stroke() }
  g.fillStyle = 'rgba(60,40,22,0.45)'; g.fillRect(0, 0, 2, 256)
}, repeat)
/** 墙面：一种颜色，从上往下有一点被灯照亮的渐变，加很细的滚涂纹 */
export const wall = (hex: string) => canvasTex(256, 512, g => {
  const r = rnd(23), c = new THREE.Color(hex), s = (k: number) => `#${c.clone().multiplyScalar(k).getHexString()}`
  const q = g.createLinearGradient(0, 0, 0, 512); q.addColorStop(0, s(1.45)); q.addColorStop(0.45, s(1.1)); q.addColorStop(1, s(0.78)); g.fillStyle = q; g.fillRect(0, 0, 256, 512)
  for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '0,0,0'},${r() * 0.028})`; g.fillRect(r() * 256, r() * 512, 2, 2) }
})
/** 一块字牌 */
export const plate = (text: string, sub = '', o: { w?: number; h?: number; bg?: string; fg?: string; size?: number } = {}) => canvasTex(o.w ?? 512, o.h ?? 160, g => {
  const w = o.w ?? 512, h = o.h ?? 160, z = o.size ?? 64
  g.fillStyle = o.bg ?? '#f4f6f4'; g.fillRect(0, 0, w, h); g.fillStyle = o.fg ?? '#1d3540'; g.textAlign = 'center'; g.textBaseline = 'middle'
  g.font = `700 ${z}px ${FONT}`; g.fillText(text, w / 2, sub ? h * 0.4 : h * 0.53); if (sub) { g.font = `500 ${z * 0.48}px ${FONT}`; g.globalAlpha = 0.75; g.fillText(sub, w / 2, h * 0.76) }
})
/** 从窗户看出去：傍晚的天、远处的楼和树 */
export const cityView = () => canvasTex(1024, 512, g => {
  const r = rnd(77), q = g.createLinearGradient(0, 0, 0, 512); q.addColorStop(0, '#7fa8c4'); q.addColorStop(0.6, '#dcd6c2'); q.addColorStop(1, '#c9b48e'); g.fillStyle = q; g.fillRect(0, 0, 1024, 512)
  for (const [y, col, n] of [[300, '#93a5b0', 22], [340, '#74889a', 18]] as [number, string, number][]) for (let i = 0; i < n; i++) {
    const x = r() * 1024, w = 30 + r() * 60, h = 60 + r() * 150; g.fillStyle = col; g.fillRect(x, y - h + 90, w, h + 200)
    g.fillStyle = 'rgba(255,236,190,0.5)'; for (let a = 6; a < w - 6; a += 10) for (let b = 8; b < h; b += 14) if (r() > 0.62) g.fillRect(x + a, y - h + 90 + b, 5, 7)
  }
  for (let i = 0; i < 260; i++) { const x = r() * 1024, y = 430 + r() * 80, s = 14 + r() * 30; g.fillStyle = ['#4c6a46', '#5d7c4e', '#3d5a3f'][i % 3]; g.beginPath(); g.arc(x, y, s, 0, 7); g.fill() }
})
export { FONT }
/** 喷漆的仪器外壳：暖白、浅灰 */
export const shellPaint = (color = '#e9ebe8', rough = 0.36) => new THREE.MeshPhysicalMaterial({ color, roughness: rough, clearcoat: 0.5, clearcoatRoughness: 0.25 })
export const beamMat = (color = '#5fe3f0', opacity = 0.3) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })
/** 电离辐射标志：黄底黑三叶 */
export const trefoil = (text = '当心电离辐射') => canvasTex(256, 300, g => {
  g.fillStyle = '#f2c230'; g.fillRect(0, 0, 256, 300); g.strokeStyle = '#16181a'; g.lineWidth = 10; g.strokeRect(9, 9, 238, 282)
  g.fillStyle = '#16181a'; g.translate(128, 118)
  for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + i * Math.PI * 2 / 3 + Math.PI / 3; g.beginPath(); g.arc(0, 0, 78, a - Math.PI / 6, a + Math.PI / 6); g.arc(0, 0, 24, a + Math.PI / 6, a - Math.PI / 6, true); g.fill() }
  g.beginPath(); g.arc(0, 0, 15, 0, 7); g.fill(); g.setTransform(1, 0, 0, 1, 0, 0); g.textAlign = 'center'; g.font = `700 34px ${FONT}`; g.fillText(text, 128, 252)
})
