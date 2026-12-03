// 氮的旅程 · 第 3 课的画面：化肥仓库门口的四垛袋装化肥和地磅（1 个单位 50 厘米）；太阳底下的电子秤和两盘碳酸氢铵（1 个单位约 3 厘米）；
// 田边一株缺氮的小麦和一株正常的小麦（1 个单位 15 厘米）。
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { Led, Metal, Painted, lathe, mergeParts, shell, type Label } from '@/lab-kit'
import { clamp01, lerp, makeWood, rng, seg, type V3 } from './kit'
import { C, Lens } from './lens'
import { Country, Scatter, Tilth, Turf, once } from './land'
import { Crop, WHEAT, rows, wheatGeo } from './crops'
import { paleWheat } from './fields'
import { useLazy } from './job'
import { Mist } from './flow'
import { FONT, cladTex, makeSign, rep, slabTex, tagTex } from './mats'
import { box } from './steel'
import { At, Spot } from './stage'
import { BAG, DOSE, FERT, SAMPLE, fertNeeded, nPercent, type FertKey } from './physics'

export const FK: FertKey[] = ['urea', 'an', 'as', 'abc']
const INK: Record<FertKey, [string, string]> = { urea: ['#1f7a4a', '#f4f6f1'], an: ['#b5452c', '#f5f2ea'], as: ['#2a62a8', '#f3f5f6'], abc: ['#8a6a1c', '#f6f2e4'] }
const PX: Record<FertKey, number> = { urea: -3.48, an: -1.16, as: 1.16, abc: 3.48 }
const DOCK = 0.85                                                  // 装卸平台的高度

// ---------- 编织袋 ----------
const BW = 1.64, BH = 0.34, BD = 1.06
const bagTex = (() => {
  const cache = new Map<FertKey, THREE.CanvasTexture>()
  return (k: FertKey) => {
    const hit = cache.get(k); if (hit) return hit
    const W = 1024, H = 768, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!, [ink, bg] = INK[k], F = FERT[k], r = rng(5)
    g.fillStyle = bg; g.fillRect(0, 0, W, H)
    for (let i = 0; i < W; i += 6) { g.fillStyle = `rgba(120,120,110,${i % 12 ? 0.07 : 0.03})`; g.fillRect(i, 0, 3, H) } for (let i = 0; i < H; i += 6) { g.fillStyle = `rgba(255,255,255,${i % 12 ? 0.18 : 0.05})`; g.fillRect(0, i, W, 3) }
    // 上半幅是袋面，下面一条是朝前的侧边
    g.fillStyle = ink; g.fillRect(70, 40, W - 140, 16); g.fillRect(70, 470, W - 140, 16); g.textAlign = 'center'; g.textBaseline = 'middle'
    g.font = `800 190px ${FONT}`; g.fillText(F.name, W / 2, 190, W - 180); g.font = `600 78px ${FONT}`; g.fillText(`总氮 ≥ ${nPercent(k).toFixed(1)}%`, W / 2, 340, W - 200); g.font = `500 54px ${FONT}`; g.fillText('净含量 50 kg', W / 2, 425)
    g.fillStyle = ink; g.fillRect(0, 560, W, 170); g.fillStyle = bg; g.font = `800 118px ${FONT}`; g.fillText(F.name, W * 0.4, 648, 560); g.font = `700 70px ${FONT}`; g.fillText('50 kg', W * 0.84, 650)
    for (let i = 0; i < 60; i++) { const x = r() * W, y = r() * H, R = 20 + r() * 70, q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, 'rgba(110,100,80,0.09)'); q.addColorStop(1, 'rgba(110,100,80,0)'); g.fillStyle = q; g.fillRect(x - R, y - R, R * 2, R * 2) }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; cache.set(k, t); return t
  }
})()
const bagGeo = once(() => {
  const g = new THREE.BoxGeometry(1, 1, 1, 18, 6, 12), p = g.attributes.position, uv = g.attributes.uv, f = new THREE.Vector3(), r = rng(4), ph = r() * 6
  for (let i = 0; i < p.count; i++) {
    f.fromBufferAttribute(p, i); const u = Math.abs(f.x * 2), w = Math.abs(f.z * 2), th = 0.18 + 0.82 * Math.pow(Math.max(0, 1 - u ** 5), 0.5) * Math.pow(Math.max(0, 1 - w ** 5), 0.5), round = 1 - 0.07 * (f.y * 2) ** 2
    const wr = 0.02 * Math.sin(f.x * 17 + ph) * Math.cos(f.z * 11) + 0.012 * Math.sin(f.x * 31 + f.z * 23)
    uv.setXY(i, 0.5 + f.x, f.z > 0.499 ? 0.04 + 0.24 * (f.y + 0.5) : 0.3 + 0.7 * (0.5 - f.z))
    p.setXYZ(i, f.x * BW * round * (1 - 0.04 * w * w), (f.y * th + wr * th) * BH, f.z * BD * round * (1 - 0.05 * u * u))
  }
  g.computeVertexNormals(); return g
})
/** 一垛袋子：n 袋，排在 (x, z)，每层两袋、逐层转向 */
const layout = (i: number, per: number, ox = 0): { p: V3; yaw: number } => { const L = Math.floor(i / per), k = i % per, r = Math.sin(i * 12.9) * 0.04; return per === 4 ? { p: [ox + (k % 2 ? 0.84 : -0.84) + r, BH * (0.5 + L * 0.97), (k < 2 ? -0.54 : 0.54) + r], yaw: r * 0.6 } : { p: [ox + r, BH * (0.5 + L * 0.97), (k ? 0.54 : -0.54) + r], yaw: r } }
function Bags({ k, list }: { k: FertKey; list: { p: V3; yaw: number; s?: V3 }[] }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  useEffect(() => { const m = ref.current; if (!m) return; const o = new THREE.Object3D(); list.forEach((b, i) => { o.position.set(...b.p); o.rotation.set(0, b.yaw, 0); o.scale.set(...(b.s ?? [1, 1, 1])); o.updateMatrix(); m.setMatrixAt(i, o.matrix) }); m.count = list.length; m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere() }, [list])
  return <instancedMesh ref={ref} args={[bagGeo(), undefined, 24]} castShadow receiveShadow><meshStandardMaterial map={bagTex(k)} roughness={0.72} envMapIntensity={0.6} /></instancedMesh>
}
const palletGeo = once(() => mergeParts([...[-0.7, 0, 0.7].map(z => box(0, 0, z, 2.1, 0.22, 0.2, '#a8875a')), ...[-0.9, -0.45, 0, 0.45, 0.9].map(x => box(x, 0.22, 0, 0.34, 0.06, 2.1, '#b8966a'))]))
/** 垛后面墙上的含氮量牌子：名称、化学式、一根竖条 */
function board(k: FertKey) {
  const W = 512, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!, F = FERT[k], ink = INK[k][0], n = nPercent(k)
  g.fillStyle = '#f7f6f0'; g.fillRect(0, 0, W, H); g.fillStyle = ink; g.fillRect(0, 0, W, 106); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 70px ${FONT}`; g.fillText(F.name, W / 2, 56, W - 30)
  g.fillStyle = '#e1dfd4'; g.fillRect(48, 136, 92, 340); g.fillStyle = ink; g.fillRect(48, 476 - 340 * n / 50, 92, 340 * n / 50); g.fillStyle = '#22282b'; g.textAlign = 'left'; g.font = `600 64px ${FONT}`; g.fillText('含氮', 178, 194); g.font = `800 112px ${FONT}`; g.fillText(`${n.toFixed(1)}%`, 178, 300, 310); g.font = `600 46px Times, serif`; g.fillText(F.formula, 182, 420, 310)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t
}
/** 仓库门口：彩钢墙前的装卸平台，上面四垛化肥；平台下面是地磅 */
export function StoreGround() {
  const slab = useMemo(() => rep(slabTex(), 14, 7), []), clad = useMemo(() => rep(cladTex(), 20, 2), []), boards = useMemo(() => FK.map(board), []), sign = useMemo(() => makeSign(['氮肥仓库'], '#1f6f66', '#ffffff', 768, 128), [])
  const frame = useMemo(() => mergeParts([
    box(0, 0, -1.45, 44, DOCK, 3.7, '#b4b1a6'), box(0, DOCK, -1.45, 44, 0.02, 3.7, '#c6c3b8'), ...Array.from({ length: 44 }, (_, i) => box(-21.5 + i, DOCK - 0.16, 0.41, 0.5, 0.17, 0.03, '#e9b82e')), ...Array.from({ length: 44 }, (_, i) => box(-21 + i, DOCK - 0.16, 0.41, 0.5, 0.17, 0.03, '#2b2f31')),
    ...[-4.9, -2.32, 2.32, 4.9].map(x => box(x, 0.12, 0.48, 0.24, 0.5, 0.16, '#24292b')),
    box(0, 7.6, -2.5, 44, 0.3, 2.6, '#4e5d66'), box(0, 7.3, -1.25, 44, 0.4, 0.2, '#3f4c54'), ...[-5.2, 5.2, -14, 14].map(x => box(x, DOCK, -3.15, 0.3, 6.8, 0.3, '#8c999f')),
  ]), [])
  return <>
    <mesh rotation-x={-Math.PI / 2} position={[0, 0, 4]} receiveShadow><planeGeometry args={[60, 34]} /><meshStandardMaterial map={slab} color="#d2cdbd" roughness={0.9} /></mesh>
    <mesh position={[0, 3.8, -3.3]} receiveShadow><planeGeometry args={[46, 7.6]} /><meshStandardMaterial map={clad} color="#cfdfe4" roughness={0.6} metalness={0.2} /></mesh>
    <mesh geometry={frame} castShadow receiveShadow><Painted rough={0.75} metal={0.05} /></mesh>
    <mesh position={[0, 5.75, -3.1]}><planeGeometry args={[4.4, 0.74]} /><meshStandardMaterial map={sign} /></mesh>
    {FK.map((k, i) => <group key={k} position={[PX[k], DOCK, -1.75]}>
      <mesh geometry={palletGeo()} castShadow receiveShadow><Painted rough={0.9} metal={0} /></mesh>
      <group position-y={0.28}><Bags k={k} list={Array.from({ length: 10 }, (_, j) => layout(j, 2))} /></group>
      <mesh position={[0, 3.35, -1.36]} castShadow><boxGeometry args={[2.06, 2.06, 0.06]} /><meshStandardMaterial color="#d8d6cc" /></mesh><mesh position={[0, 3.35, -1.32]}><planeGeometry args={[2.0, 2.0]} /><meshBasicMaterial map={boards[i]} color="#d6d6d2" toneMapped={false} /></mesh>
    </group>)}
  </>
}
/** 平台边上的一排样品：每种化肥一盘，看看长什么样 */
function Samples() {
  const g = useMemo(() => ({ tray: mergeParts([box(0, 0, 0, 1.5, 0.05, 1.05, '#c9d0d2'), ...[-1, 1].flatMap(s => [box(s * 0.75, 0, 0, 0.05, 0.2, 1.05, '#dfe5e6'), box(0, 0, s * 0.52, 1.5, 0.2, 0.05, '#dfe5e6')])]) }), [])
  return <group position={[0, DOCK + 0.02, -0.2]}>{FK.map(k => <group key={k} position={[PX[k], 0.06, 0]} rotation-x={0.12} scale={1.18}><mesh geometry={g.tray} castShadow receiveShadow><Painted rough={0.35} metal={0.5} /></mesh><Grains kind={k} /><mesh position={[0, 0.1, 0.56]}><planeGeometry args={[1.0, 0.19]} /><meshBasicMaterial map={nameTex(k)} toneMapped={false} /></mesh></group>)}</group>
}
const nameTex = (() => { const m = new Map<FertKey, THREE.CanvasTexture>(); return (k: FertKey) => { const h = m.get(k); if (h) return h; const t = makeSign([FERT[k].name], INK[k][0], '#ffffff', 512, 96); m.set(k, t); return t } })()
/** 一盘化肥：尿素、硝酸铵是小圆粒，硫酸铵是细晶体，碳酸氢铵是粉状的 */
function Grains({ kind }: { kind: FertKey }) {
  const ref = useRef<THREE.InstancedMesh>(null), ball = kind === 'urea' || kind === 'an', N = ball ? 620 : 1100, s0 = kind === 'urea' ? 0.04 : kind === 'an' ? 0.034 : kind === 'as' ? 0.026 : 0.02
  useEffect(() => { const m = ref.current; if (!m) return; const r = rng(N + s0 * 1000), o = new THREE.Object3D(), c = new THREE.Color(); for (let i = 0; i < N; i++) { const x = (r() * 2 - 1) * 0.68, z = (r() * 2 - 1) * 0.46, h = 0.34 * Math.max(0, 1 - (x / 0.74) ** 2) * Math.max(0, 1 - (z / 0.52) ** 2); o.position.set(x, 0.07 + h * (0.35 + 0.65 * r()), z); o.rotation.set(r() * 6, r() * 6, r() * 6); const s = s0 * (0.8 + r() * 0.5); o.scale.set(s, s * (kind === 'as' ? 1.8 : 1), s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); const v = 0.9 + r() * 0.1; c.setRGB(v, v, v * (kind === 'an' ? 0.95 : 1)); m.setColorAt(i, c) } m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere() }, [N, s0, kind])
  return <instancedMesh ref={ref} args={[undefined, undefined, N]} castShadow receiveShadow>{ball ? <sphereGeometry args={[1, 8, 6]} /> : <boxGeometry args={[1.7, 1.7, 1.7]} />}<meshStandardMaterial color="#f3f5f4" roughness={0.4} /></instancedMesh>
}
const scaleParts = once(() => mergeParts([box(0, 0, 0, 3.9, 0.12, 2.7, '#58646a'), box(0, 0.12, 0, 3.7, 0.1, 2.5, '#8f9ca2'), box(3.1, 0, 0.5, 0.9, 0.1, 0.6, '#58646a'), box(3.1, 0.1, 0.45, 0.2, 0.3, 0.2, '#aab4b8'), box(3.1, 0.36, 0.5, 1.72, 0.86, 0.3, '#2c363b'), box(2.2, 0.02, 0.5, 1.0, 0.07, 0.1, '#2c363b')]))
/** 地磅：k 0–1 把够 150 千克氮的袋数一袋袋码上去 */
function FloorScale({ f, k }: { f: FertKey; k: number }) {
  const need = fertNeeded(f, DOSE), bags = need / BAG, full = Math.floor(bags), part = bags - full, N = full + 1, t = k * N
  const list = useMemo(() => Array.from({ length: N }, (_, i) => { const q = clamp01(t - i), L = layout(i, 4); if (q <= 0) return null; const fall = (1 - q) * (1 - q) * 1.6; return { p: [L.p[0], L.p[1] + fall + (i === full ? -0.5 * BH * (1 - Math.max(0.45, part)) : 0), L.p[2]] as V3, yaw: L.yaw, s: (i === full ? [0.55 + 0.45 * part, Math.max(0.45, part), 0.9] : [1, 1, 1]) as V3 } }).filter(x => x !== null), [t, N, full, part])
  return <group position={[-0.5, 0, 2.25]}><mesh geometry={scaleParts()} castShadow receiveShadow><Painted rough={0.45} metal={0.45} /></mesh><Led text={`${Math.round(Math.min(need, Math.floor(t + 0.001) >= N ? need : Math.floor(t) * BAG))}`} w={1.5} h={0.66} position={[3.1, 0.79, 0.66]} /><group position-y={0.22}><Bags k={f} list={list} /></group></group>
}

// ---------- 太阳底下的电子秤 ----------
const plank = once(() => makeWood('#b08a5a', '70,48,26', '206,174,126', 6, 11))
export function SunGround() {
  const w = useMemo(() => rep(plank(), 5, 1.6), [])
  return <><mesh position={[0, -0.2, -0.3]} receiveShadow castShadow><boxGeometry args={[30, 0.4, 8.4]} /><meshStandardMaterial map={w} bumpMap={w} bumpScale={0.6} roughness={0.72} /></mesh><mesh position={[0, -3, 3.4]}><boxGeometry args={[30, 5.4, 0.3]} /><meshStandardMaterial color="#5a4a34" roughness={0.9} /></mesh><Turf w={200} d={60} z={-5} y={-5.1} tile={7} /><Country s={2.2} seed={8} z0={-50} y={-5.2} trees={1} /></>
}
/** 一小堆晶体：m 是剩下的比例，ash 0–1 掺进多少草木灰 */
function Heap({ m, ash = 0 }: { m: number; ash?: number }) {
  const ref = useRef<THREE.InstancedMesh>(null), N = 1500
  const st = useMemo(() => { const r = rng(21); return Array.from({ length: N }, () => { const a = r() * 6.283, d = Math.sqrt(r()) * 0.86; return { x: Math.cos(a) * d, z: Math.sin(a) * d, h: r(), s: 0.022 + r() * 0.03, r: [r() * 6, r() * 6, r() * 6] as V3, g: r() } }) }, [])
  useEffect(() => {
    const M = ref.current; if (!M) return; const o = new THREE.Object3D(), c = new THREE.Color(), R = Math.pow(Math.max(m, 0.0001), 0.4)
    st.forEach((q, i) => { const d = Math.hypot(q.x, q.z), top = 0.46 * R * Math.max(0, 1 - (d / 0.9) ** 1.5), grey = ash > 0 && q.g < ash * 0.6; o.position.set(q.x * R, 0.07 + d * d * 0.07 + top * (0.35 + 0.65 * q.h), q.z * R); o.rotation.set(...q.r); const s = i / N < m * 1.05 ? q.s * (0.7 + 0.5 * R) : 0.0001; o.scale.set(s, s * 0.8, s * 1.1); o.updateMatrix(); M.setMatrixAt(i, o.matrix); c.set(grey ? (q.g < 0.15 ? '#6f6c66' : '#97938a') : '#f7fafa'); M.setColorAt(i, c) })
    M.instanceMatrix.needsUpdate = true; if (M.instanceColor) M.instanceColor.needsUpdate = true; M.computeBoundingSphere()
  }, [m, ash, st])
  return <instancedMesh ref={ref} args={[undefined, undefined, N]} castShadow receiveShadow><boxGeometry args={[1, 1, 1]} /><meshStandardMaterial roughness={0.35} envMapIntensity={0.9} /></instancedMesh>
}
const dishGeo = once(() => shell([[0, 0], [0.3, 0.01], [0.75, 0.09], [1.1, 0.24], [1.22, 0.33]], 0.03, { segs: 56 }))
/** 湿润的石蕊试纸：夹在小架子上，悬在盘子上方。b 0 红 → 1 蓝，从下往上变 */
function Litmus({ x, b }: { x: number; b: number }) {
  const tex = useMemo(() => { const c = document.createElement('canvas'); c.width = 64; c.height = 256; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t }, [])
  useEffect(() => { const g = (tex.image as HTMLCanvasElement).getContext('2d')!, q = g.createLinearGradient(0, 256, 0, 0), e = b * 1.3; q.addColorStop(0, b > 0.02 ? '#3f5fc4' : '#e0586a'); q.addColorStop(Math.max(0.01, Math.min(0.98, e - 0.3)), b > 0.02 ? '#3f5fc4' : '#e0586a'); q.addColorStop(Math.max(0.02, Math.min(0.99, e)), b >= 0.99 ? '#3f5fc4' : '#e0586a'); q.addColorStop(1, b >= 0.99 ? '#4566c8' : '#e0586a'); g.fillStyle = q; g.fillRect(0, 0, 64, 256); tex.needsUpdate = true }, [b, tex])
  return <group position={[x, 0, 0]}>
    <mesh position={[-1.5, 0.05, -0.9]} castShadow><cylinderGeometry args={[0.42, 0.46, 0.1, 30]} /><Metal kind="steel" grain="turned" /></mesh><mesh position={[-1.5, 1.45, -0.9]} castShadow><cylinderGeometry args={[0.04, 0.04, 2.8, 12]} /><Metal kind="steel" grain="brushed" /></mesh>
    <mesh position={[-0.75, 2.75, -0.45]} rotation={[0, -0.54, Math.PI / 2]} castShadow><cylinderGeometry args={[0.035, 0.035, 1.75, 12]} /><Metal kind="steel" grain="brushed" /></mesh>
    <mesh position={[0, 2.72, 0]} castShadow><boxGeometry args={[0.34, 0.16, 0.12]} /><meshStandardMaterial color="#3a4247" /></mesh><mesh position={[0, 2.12, 0.02]} rotation-y={-0.1}><planeGeometry args={[0.3, 1.1]} /><meshStandardMaterial map={tex} roughness={0.3} side={THREE.DoubleSide} emissive="#ffffff" emissiveMap={tex} emissiveIntensity={0.25} /></mesh>
  </group>
}
function SunBench({ sun, ash }: { sun: number; ash: number }) {
  const body = useMemo(() => mergeParts([box(0, 0.06, 0, 3.6, 0.5, 3.3, '#e9ecea'), box(0, 0.5, 0, 3.4, 0.12, 3.1, '#dfe3e1'), box(0, 0.14, 1.68, 2.9, 0.34, 0.06, '#39444a'), ...[-0.95, 0.95, 1.25].map(x => box(x, 0.2, 1.72, 0.2, 0.14, 0.04, '#b9c4c8')), ...[[-1.5, -1.3], [1.5, -1.3], [-1.5, 1.3], [1.5, 1.3]].map(([x, z]) => box(x, 0, z, 0.3, 0.06, 0.3, '#22282b'))]), [])
  const jar = useMemo(() => ({ g: shell([[0.5, 0], [0.56, 0.04], [0.56, 0.95], [0.5, 1.02]], 0.04, { segs: 36 }), p: lathe([[0, 0.05], [0.5, 0.05], [0.5, 0.62], [0.2, 0.74], [0, 0.78]], { segs: 32 }), pan: lathe([[0, 0], [1.3, 0], [1.34, 0.03], [1.34, 0.07], [0, 0.07]], { segs: 48 }) }), []), tag = tagTex('草木灰', '#7b7468')
  const pour = seg(ash, 0.05, 0.3), mixk = seg(ash, 0.2, 0.55), mass = SAMPLE * (1 - clamp01((sun - 0.1) / 0.8)), Glas = <meshPhysicalMaterial color="#4f7076" transparent opacity={0.16} roughness={0.05} clearcoat={1} depthWrite={false} side={THREE.DoubleSide} />
  return <group>
    <group position={[-1.75, 0, 0]}>
      <mesh geometry={body} castShadow receiveShadow><Painted rough={0.4} metal={0.1} /></mesh><mesh geometry={jar.pan} position-y={0.66} castShadow receiveShadow><Metal kind="steel" grain="turned" /></mesh><Led text={mass < 0.005 ? '0.00' : mass.toFixed(2)} w={1.5} h={0.3} position={[-0.05, 0.31, 1.725]} />
      <group position-y={0.73}><Heap m={mass / SAMPLE} /><mesh geometry={dishGeo()} renderOrder={6}>{Glas}</mesh></group>
    </group>
    <Litmus x={-1.75} b={seg(sun, 0.25, 0.7)} />
    <Mist at={[-1.75, 2.3, 0]} size={[1.1, 2.4, 0.7]} n={16} color={C.NH} on={sun > 0.08 && sun < 0.95 ? 1 : 0} rise={0.55} r={0.36} opacity={0.2} /><Mist at={[-1.45, 2.5, -0.3]} size={[1.0, 2.6, 0.6]} n={12} color="#ffffff" on={sun > 0.08 && sun < 0.95 ? 1 : 0} rise={0.7} r={0.34} opacity={0.14} />
    <group position={[2.0, 0, 0.2]}><Heap m={0.72} ash={mixk} /><mesh geometry={dishGeo()} renderOrder={6}>{Glas}</mesh>
      <group position={[0.35 + Math.sin(ash * 46) * 0.28 * (mixk > 0 && mixk < 1 ? 1 : 0), 0.14, Math.cos(ash * 46) * 0.24 * (mixk > 0 && mixk < 1 ? 1 : 0)]} rotation-z={-0.62}><mesh position-y={1.1} castShadow><cylinderGeometry args={[0.045, 0.045, 2.2, 14]} /><meshPhysicalMaterial color="#dbe9ea" transparent opacity={0.55} roughness={0.05} clearcoat={1} /></mesh></group>
      {pour > 0 && pour < 1 && <Scatter geo={DUST()} spots={Array.from({ length: 70 }, (_, i) => { const u = (i / 70 + ash * 9) % 1; return [0.1 + Math.sin(i * 2.3) * 0.16 * (1 + u), 1.7 - u * 1.4, Math.cos(i * 3.1) * 0.16 * (1 + u), 0.03, i] as [number, number, number, number, number] })} shadow={false} />}
      <group position={[0.75, 1.85, 0]} rotation-z={1.9} visible={ash > 0.01 && pour < 1}><mesh castShadow><boxGeometry args={[0.1, 2, 0.06]} /><Metal kind="steel" grain="brushed" /></mesh><mesh position-y={1.1} scale={[0.22, 0.34, 0.1]} castShadow><sphereGeometry args={[1, 20, 14]} /><meshStandardMaterial color="#918d84" roughness={0.9} /></mesh></group>
    </group>
    <Litmus x={2.0} b={seg(ash, 0.45, 0.85)} />
    <Mist at={[2.0, 1.9, 0.2]} size={[1.1, 2.2, 0.8]} n={18} color={C.NH} on={ash > 0.35 && ash < 0.98 ? 1 : 0} rise={0.7} r={0.38} opacity={0.24} />
    <group position={[4.0, 0, -0.9]}><mesh geometry={jar.p}><meshStandardMaterial color="#8d897f" roughness={1} /></mesh><mesh geometry={jar.g} renderOrder={6}>{Glas}</mesh><mesh position-y={0.5} renderOrder={7}><cylinderGeometry args={[0.572, 0.572, 0.46, 24, 1, true, -0.7, 1.4]} /><meshStandardMaterial map={tag} roughness={0.8} /></mesh></group>
  </group>
}
const DUST = once(() => { const g = new THREE.SphereGeometry(1, 6, 5), n = g.attributes.position.count; g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, () => 0.42), 3)); return g })

// ---------- 缺氮的小麦 ----------
const HX = -1.35, PXW = 1.35
export function SickGround() {
  const geos = useLazy('wheat', () => WHEAT(), 2), back = useMemo(() => rows(-30, 30, -11, -30, 1.7, 1.15, 4.4, 45), []), look = useMemo(() => ({ h: 1, ear: 1 }), [])
  return <><Tilth w={120} d={70} z={22} tile={8} /><Country s={2.4} seed={7} z0={-44} trees={0.9} />{geos && <Crop geos={geos} spots={back} look={look} />}</>
}
function Pair({ onPick }: { onPick: () => void }) {
  const g = useLazy('wpair', () => [wheatGeo(31, 7, true), paleWheat(32)], 1), a = useMemo(() => [[0, 0, 5.4, 0.4], [0.2, -0.2, 5.1, 2], [-0.22, -0.1, 5.2, 4], [0.05, 0.2, 4.9, 5]] as [number, number, number, number][], []), b = useMemo(() => [[0, 0, 4.0, 1.2], [0.2, -0.16, 3.7, 3], [-0.16, 0.1, 3.8, 5]] as [number, number, number, number][], []), L1 = useMemo(() => ({ h: 1, ear: 1 }), [])
  if (!g) return null
  return <><group position={[HX, 0, 0]}><Crop geos={[g[0]]} spots={a} look={L1} /></group><group position={[PXW, 0, 0]} onClick={e => { e.stopPropagation(); onPick() }} onPointerOver={() => { document.body.style.cursor = 'pointer' }} onPointerOut={() => { document.body.style.cursor = '' }}><Crop geos={[g[1]]} spots={b} look={L1} /><mesh position-y={1.9} visible={false}><cylinderGeometry args={[1.1, 1.1, 4, 10]} /></mesh></group></>
}
/** 放大窗里的两个叶肉细胞：green 有多少叶绿体、多绿 */
function Cell({ pale }: { pale: boolean }) {
  const bg = useMemo(() => {
    const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d')!; g.fillStyle = pale ? '#d9d6a0' : '#bcd79a'; g.fillRect(0, 0, S, S)
    const cell = (x: number, y: number, rx: number, ry: number) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0.06, 0, 7); g.fillStyle = pale ? '#efe9bf' : '#dcebc2'; g.fill(); g.lineWidth = 13; g.strokeStyle = pale ? '#a8a05c' : '#6f9a4a'; g.stroke(); g.beginPath(); g.ellipse(x, y, rx * 0.56, ry * 0.62, 0.06, 0, 7); g.fillStyle = pale ? '#f6f3da' : '#eef5e2'; g.fill(); g.lineWidth = 3; g.strokeStyle = 'rgba(90,110,70,0.35)'; g.stroke() }
    cell(150, 250, 108, 214); cell(372, 262, 108, 214); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
  }, [pale])
  const dots = useMemo(() => { const n = pale ? 5 : 12, o: { p: V3; r: number }[] = []; for (const cx of [-0.41, 0.45]) for (let i = 0; i < n; i++) { const a = i / n * 6.283 + cx, x = cx + Math.cos(a) * 0.315, y = Math.sin(a) * 0.67 + (cx < 0 ? 0.02 : -0.02); o.push({ p: [x, y, 0], r: Math.atan2(Math.cos(a) * 0.67, -Math.sin(a) * 0.315) }) } return o }, [pale])
  return <><mesh position-z={-0.3}><circleGeometry args={[1.0, 64]} /><meshBasicMaterial map={bg} toneMapped={false} /></mesh>{dots.map((d, i) => <mesh key={i} position={d.p} rotation-z={d.r} scale={pale ? [0.085, 0.05, 0.05] : [0.115, 0.068, 0.06]}><sphereGeometry args={[1, 20, 14]} /><meshStandardMaterial color={pale ? '#b8bd55' : '#3f8a34'} roughness={0.5} emissive={pale ? '#8a8c3a' : '#1f5a1c'} emissiveIntensity={0.4} /></mesh>)}</>
}

export interface S3 { at: 'store' | 'sun' | 'sick'; f: FertKey; k: number; sun: number; ash: number; look: number; onPick: () => void }
export default function Scene3({ at, f, k, sun, ash, look, onPick }: S3) {
  const need = fertNeeded(f, DOSE), op = (v: boolean) => ({ opacity: v ? 1 : 0 }), cls = 'scene-tag -translate-y-1/2 transition-opacity'
  const labels: Label[] = at === 'store' ? [
    { id: 'n', at: [-0.5, 2.75, 2.25], ax: 0.5, className: `${cls} key`, style: op(k >= 1), children: <><small>{FERT[f].name}</small>{Math.round(need)} kg，{(need / BAG).toFixed(1)} 袋</> },
    { id: 'p', at: [PX[f], 1.62, 0.1], ax: 0.5, className: cls, style: op(k < 1), children: `${FERT[f].look}` },
    { id: 's', at: [2.6, 0.12, 3.2], ax: 0.5, className: 'scene-name', name: true, children: '地磅，单位 kg' },
  ] : at === 'sun' ? [
    { id: 'a', at: [-1.75, 3.35, 0], ax: 0.5, className: cls, style: op(sun > 0), children: sun < 0.95 ? '晒着太阳，放快了' : '氮变成氨气跑了' },
    { id: 'b', at: [2.0, 3.35, 0], ax: 0.5, className: cls, style: op(ash > 0), children: ash < 0.9 ? '掺进草木灰，拌一拌' : '放出了氨气' },
    { id: 'l', at: [-1.75 + 0.3, 2.1, 0], ax: 0, className: 'scene-name', name: true, children: '湿润的红色石蕊试纸' },
    { id: 'm', at: [-1.75, 0.1, 2.0], ax: 0.5, className: 'scene-name', name: true, children: '碳酸氢铵，单位 g' },
  ] : [
    { id: 'h', at: [HX, 6.0, 0], ax: 0.5, className: 'scene-name', name: true, children: '氮够' }, { id: 'q', at: [PXW, 4.6, 0], ax: 0.5, className: 'scene-name', name: true, children: '缺氮' },
    { id: 'c1', at: [-3.8, 1.25, 0.5], ax: 0.5, className: cls, style: op(look > 0.5), children: '叶绿体多，颜色深' }, { id: 'c2', at: [3.8, 1.25, 0.5], ax: 0.5, className: `${cls} key`, style: op(look > 0.5), children: '叶绿体少，颜色淡' },
  ]
  return <Spot at={at} labels={labels}>
    <At place="store">{at === 'store' && <><FloorScale f={f} k={k} /><Samples /></>}</At>
    <At place="sun">{at === 'sun' && <SunBench sun={sun} ash={ash} />}</At>
    <At place="sick">{at === 'sick' && <><Pair onPick={onPick} /><Lens at={[-3.8, 3.3, 0.5]} r={1.6} from={[HX - 0.5, 3.0, 0.3]} k={look}><Cell pale={false} /></Lens><Lens at={[3.8, 3.3, 0.5]} r={1.6} from={[PXW + 0.3, 1.5, 0.3]} k={look}><Cell pale /></Lens></>}</At>
  </Spot>
}
void lerp
