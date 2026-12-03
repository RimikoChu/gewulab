// 各个地段共用的大地：远处一块块的田、成行的树和低山；近处剖开的土（耕作层、犁底层、心土，有石子、根孔和蚯蚓洞）；
// 积雨云、雨；水的剖面。单位是各地段自己的放大尺度，s 说明放大了多少。
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useRipple } from '@/lab-kit'
import { useLazy } from './job'
import { lerp, rng, type V3 } from './kit'
import { fbm } from './sdf'
import { clump, type Spot } from './trees'

const cv = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return { c, g: c.getContext('2d')! } }
const asTex = (c: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t }
export const once = <T,>(f: () => T) => { let v: T | undefined; return () => (v ??= f()) }

// ---------- 远处的田野和低山 ----------
const FARM: [string, string][] = [['#8f9c4a', '#a8b25c'], ['#6f8a3c', '#83a04a'], ['#b8a65a', '#c9b76c'], ['#5c7a34', '#6d8f40'], ['#9a8a52', '#aa9a60'], ['#7c9444', '#90a854']]
/** 从天上看的田：一条条田块，方向一致、宽窄不一，田里有垄，田埂和机耕路颜色发白 */
const farmTex = once(() => {
  const W = 2048, H = 1024, { c, g } = cv(W, H), r = rng(91)
  g.fillStyle = '#7c8b48'; g.fillRect(0, 0, W, H)
  for (let y = 0; y < H;) {
    const h = 34 + r() * 70
    for (let x = 0; x < W;) {
      const w = 60 + r() * 190, [a, b] = FARM[Math.floor(r() * FARM.length)], across = r() < 0.3
      g.fillStyle = a; g.fillRect(x, y, w, h); g.fillStyle = b
      if (across) for (let k = x; k < x + w; k += 5) g.fillRect(k, y, 1.6, h); else for (let k = y; k < y + h; k += 5) g.fillRect(x, k, w, 1.6)
      for (let i = 0; i < 8; i++) { const px = x + r() * w, py = y + r() * h, R = 10 + r() * 26, q = g.createRadialGradient(px, py, 0, px, py, R); q.addColorStop(0, r() < 0.5 ? 'rgba(70,84,36,0.25)' : 'rgba(214,202,130,0.2)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillRect(px - R, py - R, R * 2, R * 2); g.restore() }
      g.strokeStyle = 'rgba(90,96,52,0.8)'; g.lineWidth = 2.5; g.strokeRect(x, y, w, h); x += w
    }
    y += h; if (r() < 0.5) { g.fillStyle = '#b7aa86'; g.fillRect(0, y, W, 5); y += 5 }
  }
  return asTex(c)
})
/** 远处的地面高度：前面是平原，120 以外起山。x、z 是没有放大的坐标 */
const far = (x: number, z: number, seed: number) => {
  const d = Math.max(0, -z - 150 + 30 * fbm(x * 0.01 + seed, 0, 1, 2)), k = Math.min(1, d / 190)
  return 0.55 * k * k * (3 - 2 * k) * (46 + 40 * fbm(x * 0.008 + seed * 3, 2, z * 0.008, 4) + 10 * fbm(x * 0.03, seed, z * 0.03, 3))
}
/** 田野、树、山。s 放大倍数；z0 从哪里往后（离镜头近的地方由各地段自己铺） */
export function Country({ s = 1, seed = 1, z0 = 0, y = -0.06, trees = 1 }: { s?: number; seed?: number; z0?: number; y?: number; trees?: number }) {
  const geo = useLazy(`far${seed}`, () => {
    const W = 1000, D = 420, nx = 150, nz = 84, g = new THREE.PlaneGeometry(W, D, nx, nz); g.rotateX(-Math.PI / 2); g.translate(0, 0, -D / 2)
    const p = g.attributes.position, c = new Float32Array(p.count * 3), wild = new Float32Array(p.count), hill = new THREE.Color('#5f7f45'), rock = new THREE.Color('#8ba45f'), one = new THREE.Color('#ffffff'), q = new THREE.Color()
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), h = far(x, z, seed); p.setY(i, h); const k = Math.min(1, h / 4); wild[i] = k; q.copy(one).lerp(new THREE.Color().copy(hill).lerp(rock, Math.max(0, Math.min(1, 0.45 + 0.9 * fbm(x * 0.035, 5, z * 0.035, 4)))), k); c.set([q.r, q.g, q.b], i * 3) }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('aWild', new THREE.BufferAttribute(wild, 1)); g.computeVertexNormals()
    const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, p.getX(i) / 400 + seed * 0.37, p.getZ(i) / 200)
    return g
  }, 2)
  const map = useMemo(() => { const t = farmTex().clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t }, [])
  const spots = useMemo(() => {
    const r = rng(seed * 31 + 7), a: Spot[] = []
    // 田边成行的树，村边一团团的树
    for (let row = 0; row < 7; row++) { const z = -34 - row * 17 - r() * 8, x0 = (r() - 0.5) * 260, n = 10 + Math.floor(r() * 16); for (let i = 0; i < n; i++) a.push([x0 + i * 5.4 + (r() - 0.5) * 2, z + (r() - 0.5) * 1.6, r() * 6, 0.7 + r() * 0.6]) }
    for (let k = 0; k < 5; k++) { const x = (r() - 0.5) * 300, z = -70 - r() * 60; for (let i = 0; i < 12; i++) a.push([x + (r() - 0.5) * 22, z + (r() - 0.5) * 9, r() * 6, 0.8 + r() * 0.8]) }
    return a.slice(0, Math.floor(a.length * trees))
  }, [seed, trees])
  const tree = useLazy('clump', () => clump(), 1), at = useMemo(() => [0, 1, 2].map(k => spots.filter((_, i) => i % 3 === k).map(([x, z, yaw, s]) => [x, 0, z, s * 2.7, yaw] as [number, number, number, number, number])), [spots])
  // 山坡上不要田块的纹理，只留草坡的颜色
  const mat = useMemo(() => { const m = new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 1, envMapIntensity: 0.5 }); m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aWild; varying float vWild;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvWild = aWild;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vWild;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), clamp(vWild * 1.5, 0.0, 1.0));') }; return m }, [map])
  if (!geo) return null
  return <group scale={s} position={[0, y, z0]}>
    <mesh geometry={geo} material={mat} receiveShadow />
    {trees > 0 && tree && tree.map((g, k) => <Scatter key={k} geo={g} spots={at[k]} shadow={false} tint={0.12} />)}
  </group>
}

// ---------- 剖开的土 ----------
/** 一层土：到多深（占总深的比例）、底色、掺进去的深浅两种颜色 */
export interface Band { to: number; c: string; a: string; b: string; stones?: number }
export const FARM_SOIL: Band[] = [
  { to: 0.34, c: '#4d3826', a: '30,20,12', b: '128,96,64', stones: 0.5 }, { to: 0.45, c: '#6a4f35', a: '50,36,24', b: '146,114,80', stones: 0.3 }, { to: 1.2, c: '#96703f', a: '104,74,40', b: '188,150,96', stones: 1 },
]
const faceCache = new Map<string, THREE.CanvasTexture>()
/** 土壤剖面的贴图：分界线有起伏，土是一团团的，夹着石子、细根、蚯蚓洞 */
export function soilFace(key: string, bands: Band[], aspect: number, fine = 1) {
  const hit = faceCache.get(key); if (hit) return hit
  const W = 2048, H = Math.min(2048, Math.round(W / aspect)), { c, g } = cv(W, H), r = rng(key.length * 77 + 5)
  const edge = (k: number, x: number) => (k < 0 ? 0 : bands[k].to * H + Math.sin(x * 0.006 + k * 2) * 12 + fbm(x * 0.012, k * 5, 0, 3) * 26)
  for (let k = bands.length - 1; k >= 0; k--) { const b = bands[k]; g.fillStyle = b.c; g.beginPath(); g.moveTo(0, 0); for (let x = 0; x <= W; x += 16) g.lineTo(x, Math.min(H, edge(k, x))); g.lineTo(W, 0); g.fill() }
  const bandAt = (x: number, y: number) => { for (let k = 0; k < bands.length; k++) if (y < edge(k, x)) return bands[k]; return bands[bands.length - 1] }
  // 团粒：一小团一小团，左上亮、右下暗
  for (let i = 0; i < 15000 * fine; i++) {
    const x = r() * W, y = r() * H, b = bandAt(x, y), R = (2 + r() * r() * 13) / Math.sqrt(fine), up = r() < 0.5
    g.fillStyle = `rgba(${up ? b.b : b.a},${0.1 + r() * 0.2})`; g.beginPath(); g.ellipse(x, y, R * (1 + r() * 0.5), R * 0.8, r() * 3, 0, 7); g.fill()
    if (R > 6) { g.fillStyle = `rgba(${b.b},0.16)`; g.beginPath(); g.ellipse(x - R * 0.25, y - R * 0.3, R * 0.7, R * 0.4, 0, 0, 7); g.fill() }
  }
  for (let i = 0; i < 150; i++) {
    const x = r() * W, y = r() * H, b = bandAt(x, y); if (r() > (b.stones ?? 0.5)) continue
    const R = 5 + r() * r() * 18, a = r() * 3; g.fillStyle = 'rgba(24,16,10,0.45)'; g.beginPath(); g.ellipse(x + 2, y + 3, R * 1.3, R * 0.95, a, 0, 7); g.fill()
    const v = 130 + r() * 60; g.fillStyle = `rgb(${v + 10},${v},${v - 18})`; g.beginPath(); g.ellipse(x, y, R * 1.25, R * 0.85, a, 0, 7); g.fill(); g.fillStyle = 'rgba(255,250,230,0.25)'; g.beginPath(); g.ellipse(x - R * 0.3, y - R * 0.3, R * 0.6, R * 0.3, a, 0, 7); g.fill()
  }
  // 蚯蚓洞、旧根孔
  for (let i = 0; i < (key === 'plots5' || key === 'mud' || key === 'marsh' || key === 'peat' ? 0 : 12); i++) { let x = r() * W, y = H * 0.05 + r() * H * 0.1; g.strokeStyle = 'rgba(22,14,8,0.6)'; g.lineWidth = 5 + r() * 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 9; k++) { x += (r() - 0.5) * 46; y += r() * H * 0.05; g.lineTo(x, y) } g.stroke() }
  const t = asTex(c); t.wrapS = THREE.MirroredRepeatWrapping; faceCache.set(key, t)
  return t
}
/** 剖面：朝镜头的一张竖直的土面（z = 0），宽 w、深 d，顶在 y。moist 0–1 越大越湿（颜色深） */
export function SoilFace({ id, bands = FARM_SOIL, w, d, y = 0, x = 0, z = 0, moist = 0, fine = 1 }: { id: string; bands?: Band[]; w: number; d: number; y?: number; x?: number; z?: number; moist?: number; fine?: number }) {
  const map = useMemo(() => { const t = soilFace(id, bands, 2, fine).clone(); t.wrapS = THREE.MirroredRepeatWrapping; t.repeat.set(w / d / 2, 1); t.offset.x = -(w / d / 2) / 2; t.needsUpdate = true; return t }, [id, bands, w, d, fine])
  const col = useMemo(() => new THREE.Color(), []); col.setRGB(1, 1, 1).lerp(new THREE.Color('#6d6258'), moist * 0.7)
  return <mesh position={[x, y - d / 2, z]} receiveShadow><planeGeometry args={[w, d]} /><meshStandardMaterial map={map} bumpMap={map} bumpScale={1.6} color={col} roughness={1 - moist * 0.35} envMapIntensity={0.7} /></mesh>
}
/** 翻耕过的地表：一道道垄沟，颜色和耕作层一致 */
export const tilthTex = once(() => {
  const S = 1024, { c, g } = cv(S, S), r = rng(53)
  g.fillStyle = '#5b442f'; g.fillRect(0, 0, S, S)
  for (let i = 0; i < 15000; i++) { const x = r() * S, y = r() * S, R = 1.5 + r() * r() * 11; g.fillStyle = r() < 0.5 ? `rgba(34,23,14,${0.15 + r() * 0.25})` : `rgba(150,116,80,${0.12 + r() * 0.22})`; for (const [ox, oy] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]]) { g.beginPath(); g.ellipse(x + ox, y + oy, R * 1.3, R, r() * 3, 0, 7); g.fill() } }
  const t = asTex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t
})
export function Tilth({ w, d, x = 0, z = 0, y = 0, tile = 4, color = '#ffffff' }: { w: number; d: number; x?: number; z?: number; y?: number; tile?: number; color?: string }) {
  const map = useMemo(() => { const t = tilthTex().clone(); t.repeat.set(w / tile, d / tile); t.needsUpdate = true; return t }, [w, d, tile])
  return <mesh rotation-x={-Math.PI / 2} position={[x, y, z - d / 2]} receiveShadow><planeGeometry args={[w, d]} /><meshStandardMaterial map={map} bumpMap={map} bumpScale={1.2} color={color} roughness={1} envMapIntensity={0.6} /></mesh>
}
/** 草皮 */
export const turfTex = once(() => {
  const S = 512, { c, g } = cv(S, S), r = rng(13)
  g.fillStyle = '#66803c'; g.fillRect(0, 0, S, S)
  for (let i = 0; i < 12000; i++) {
    const x = r() * S, y = r() * S, a = -Math.PI / 2 + (r() - 0.5) * 1.6, L = 6 + r() * 16, v = r()
    g.strokeStyle = v < 0.45 ? `rgba(44,60,24,${0.25 + r() * 0.3})` : v < 0.85 ? `rgba(150,172,84,${0.2 + r() * 0.3})` : `rgba(206,196,120,${0.25 + r() * 0.25})`; g.lineWidth = 0.8 + r() * 1.6
    for (const [ox, oy] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]]) { g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(x + ox + Math.cos(a) * L, y + oy + Math.sin(a) * L); g.stroke() }
  }
  const t = asTex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t
})
export function Turf({ w, d, x = 0, z = 0, y = 0, tile = 3, color = '#ffffff' }: { w: number; d: number; x?: number; z?: number; y?: number; tile?: number; color?: string }) {
  const map = useMemo(() => { const t = turfTex().clone(); t.repeat.set(w / tile, d / tile); t.needsUpdate = true; return t }, [w, d, tile])
  return <mesh rotation-x={-Math.PI / 2} position={[x, y, z - d / 2]} receiveShadow><planeGeometry args={[w, d]} /><meshStandardMaterial map={map} color={color} roughness={1} envMapIntensity={0.5} /></mesh>
}

// ---------- 云和雨 ----------
const puff = once(() => {
  const S = 256, { c, g } = cv(S, S), r = rng(11)
  for (let i = 0; i < 70; i++) { const a = r() * 6.28, d = Math.pow(r(), 0.7) * 82, x = S / 2 + Math.cos(a) * d, y = S / 2 + Math.sin(a) * d, R = 14 + r() * 34 * (1 - d / 120), q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, 'rgba(255,255,255,0.5)'); q.addColorStop(0.6, 'rgba(255,255,255,0.22)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, S, S) }
  return asTex(c)
})
const GLOW = [[-0.2, 0.1], [0.16, 0.14], [0.02, 0.4]]
/** 积雨云：底平而发暗，中间一团团隆起，顶上往两边铺开。c 是云底中心，w 宽，h 高。flash 0–1 闪电照亮云底 */
export function Storm({ c, w, h, n = 230, flash, tone = 1, heavy = false }: { c: V3; w: number; h: number; n?: number; flash?: React.RefObject<number>; tone?: number; heavy?: boolean }) {
  const st = useMemo(() => {
    const r = rng(2024), out: { sp: THREE.Sprite; base: THREE.Color; low: number; g: number[] }[] = []
    const tower = [[0, 1, 0.27], [-0.2, 0.74, 0.22], [0.24, 0.8, 0.23], [-0.36, 0.42, 0.18], [0.4, 0.46, 0.18], [0.08, 0.6, 0.3]]   // 每座云塔：中心、高、半径（占宽）
    for (let i = 0; i < n; i++) {
      const t = tower[i % tower.length], anvil = i % 9 === 0, u = anvil ? 0.9 + r() * 0.1 : Math.pow(r(), 0.8) * t[1]
      const rad = anvil ? 0.5 : t[2] * (1 - 0.35 * u) * Math.sqrt(r()), a = r() * 6.28
      const x = (anvil ? 0 : t[0]) + Math.cos(a) * rad, z = Math.sin(a) * rad * 0.6
      const R = w * (anvil ? 0.2 : 0.13 + r() * 0.12), m = new THREE.SpriteMaterial({ map: puff(), transparent: true, depthWrite: false, opacity: 0.95, fog: false, rotation: r() * 6.28 })
      const sp = new THREE.Sprite(m); sp.position.set(c[0] + x * w, c[1] + u * h + R * 0.3, c[2] + z * w); sp.scale.set(R, R * (anvil ? 0.5 : 0.82), 1)
      // 云底深灰蓝，往上变亮；朝太阳的右边更亮
      const lit = Math.min(1, Math.max(0, (heavy ? -0.3 + u * 1.15 : -0.12 + u * 0.95) + x * 0.35 + (r() - 0.5) * 0.14)), base = new THREE.Color(heavy ? '#1c232d' : '#3d4854').lerp(new THREE.Color('#f4efe6'), lit).multiplyScalar(tone)
      m.color.copy(base); out.push({ sp, base, low: 1 - Math.min(1, u * 2.2), g: GLOW.map(q => Math.exp(-(((x - q[0]) / 0.13) ** 2) - ((u - q[1]) / 0.16) ** 2)) })
    }
    out.sort((a, b) => a.sp.position.z - b.sp.position.z).forEach((q, i) => { q.sp.renderOrder = 2 + i * 0.001 })
    return out
  }, [c[0], c[1], c[2], w, h, n, tone, heavy])   // eslint-disable-line react-hooks/exhaustive-deps
  const white = useMemo(() => new THREE.Color('#e6ecff'), [])
  // 雷雨云自己也会隐隐发亮：三处轮着闪
  useFrame(({ clock }) => {
    if (!flash && !heavy) return
    const f = flash?.current ?? 0, t = clock.elapsedTime, a = heavy ? GLOW.map((_, i) => { const u = (t * 0.31 + i * 0.37) % 1; return 0.1 + 0.5 * Math.exp(-(((u - 0.2) / 0.03) ** 2)) + 0.34 * Math.exp(-(((u - 0.3) / 0.05) ** 2)) }) : []
    for (const q of st) { let k = f * (0.25 + 0.65 * q.low); a.forEach((v, i) => { k += v * q.g[i] }); q.sp.material.color.copy(q.base).lerp(white, Math.min(1, k)) }
  })
  return <group>{st.map((q, i) => <primitive key={i} object={q.sp} />)}</group>
}
/** 雨：x0..x1、z0..z1 里从 top 落到 0 */
export function Rain({ box, top, n = 900, len = 1.2, speed = 16, on = 1, y0 = 0 }: { box: [number, number, number, number]; top: number; n?: number; len?: number; speed?: number; on?: number; y0?: number }) {
  const { geo, d } = useMemo(() => {
    const r = rng(71), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3))
    return { geo, d: Array.from({ length: n }, () => ({ x: lerp(box[0], box[1], r()), z: lerp(box[2], box[3], r()), y: y0 + r() * (top - y0), v: speed * (0.8 + r() * 0.4) })) }
  }, [n, box[0], box[1], box[2], box[3], top])   // eslint-disable-line react-hooks/exhaustive-deps
  useFrame((_, dt0) => {
    const a = geo.attributes.position as THREE.BufferAttribute, arr = a.array as Float32Array, dt = Math.min(dt0, 1 / 30)
    d.forEach((q, i) => { q.y -= q.v * dt; if (q.y < y0) q.y = top; const k = i * 6; arr[k] = q.x; arr[k + 1] = q.y; arr[k + 2] = q.z; arr[k + 3] = q.x - len * 0.1; arr[k + 4] = q.y + len; arr[k + 5] = q.z }); a.needsUpdate = true
  })
  return <lineSegments geometry={geo} frustumCulled={false} visible={on > 0}><lineBasicMaterial color="#cfdce8" transparent opacity={0.42 * on} depthWrite={false} /></lineSegments>
}

// ---------- 水面 ----------
/** 一片水面（从上面、斜着看）。color 是水的颜色，k 波纹强弱 */
export function Water({ w, d, x = 0, z = 0, y = 0, color = '#3d5f66', ripple = 0.35, tile = 5, opacity = 1 }: { w: number; d: number; x?: number; z?: number; y?: number; color?: string | THREE.Color; ripple?: number; tile?: number; opacity?: number }) {
  const n = useRipple([w / tile, d / tile], 0.02), s = useMemo(() => new THREE.Vector2(ripple, ripple), [ripple])
  return <mesh rotation-x={-Math.PI / 2} position={[x, y, z - d / 2]} receiveShadow><planeGeometry args={[w, d]} /><meshPhysicalMaterial color={color} normalMap={n} normalScale={s} roughness={0.12} metalness={0.1} envMapIntensity={1.1} transparent={opacity < 1} opacity={opacity} /></mesh>
}

// ---------- 成片的草（实例化） ----------
export function Scatter({ geo, spots, shadow = true, mat, tint = 0.08 }: { geo: THREE.BufferGeometry; spots: [number, number, number, number, number?][]; shadow?: boolean; mat?: THREE.Material; tint?: number }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  useEffect(() => {
    const m = ref.current; if (!m) return
    const o = new THREE.Object3D(), c = new THREE.Color(), r = rng(spots.length + 3)
    spots.forEach(([x, y, z, s, yaw], i) => { o.position.set(x, y, z); o.rotation.set(0, yaw ?? r() * 6.28, 0); o.scale.set(s, s * (0.9 + r() * 0.2), s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); c.setRGB(1 + (r() - 0.5) * tint * 2, 1 + (r() - 0.5) * tint, 1 + (r() - 0.5) * tint * 2); m.setColorAt(i, c) })
    m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; m.computeBoundingSphere()
  }, [spots, geo])   // eslint-disable-line react-hooks/exhaustive-deps
  return <instancedMesh ref={ref} args={[geo, mat, spots.length]} castShadow={shadow} receiveShadow>{!mat && <meshStandardMaterial vertexColors roughness={0.8} side={THREE.DoubleSide} envMapIntensity={0.55} />}</instancedMesh>
}
