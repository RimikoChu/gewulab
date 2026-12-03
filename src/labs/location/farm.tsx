// 地里种的东西：第 1 课四块地上的水稻、茶树、林木（长得好、发黄、稀疏三种样子），第 2 课城市周围的大棚、果园和一座小农场，拓展课的花田。
import { useMemo, useRef } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Grow, Kit, Many, Model, blob, mat, rng, shadeY, useKit, type Inst } from './kit'
import { CITY, COUNTY, PARK, PLOT_AT, QUAY, TB, farmZ, ground, noise, riverW, riverZ, roadZ } from './layout'
import { useJob } from './job'
import { fit, type CropKey, type PlotKey } from './physics'
import { car, truck } from './plants'

/** 一丛稻苗：几片往外弯的叶子 */
const tuft = (() => { let g: THREE.BufferGeometry | null = null; return () => g ??= (() => {
  const out: THREE.BufferGeometry[] = []
  for (let i = 0; i < 6; i++) { const b = new THREE.PlaneGeometry(0.16, 1, 1, 3), p = b.attributes.position; for (let j = 0; j < p.count; j++) { const t = p.getY(j) + 0.5; p.setXYZ(j, p.getX(j) * (1 - t * 0.85), t * (1 - 0.18 * t), 0.5 * t * t) } b.rotateY(i * 1.05 + 0.3); b.translate(0, 0, 0); out.push(b.toNonIndexed()) }
  const m = mergeGeometries(out)!; for (let i = 0; i < m.attributes.normal.count; i++) m.attributes.normal.setXYZ(i, 0, 1, 0); return shadeY(m, '#ffffff', -0.2, 0.9)
})() })()
const blade = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide, envMapIntensity: 0.4 })

/** 贴着地面的一块：默认是翻好的土垄，种水稻时是水田，发了水的是积水 */
function patchGeo(p: { x: number; z: number; hw: number; hd: number }) {
  const g = new THREE.PlaneGeometry(p.hw * 2, p.hd * 2, 72, 60); g.rotateX(-Math.PI / 2); g.translate(p.x, 0, p.z)
  const a = g.attributes.position; for (let i = 0; i < a.count; i++) a.setY(i, ground(a.getX(i), a.getZ(i)) + 0.022); g.computeVertexNormals(); return g
}
const soilTex = (() => { let t: THREE.CanvasTexture | null = null; return () => t ??= (() => { const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d')!; g.fillStyle = '#80603f'; g.fillRect(0, 0, 512, 512); let s = 3; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let y = 0; y < 512; y += 16) { const q = g.createLinearGradient(0, y, 0, y + 16); q.addColorStop(0, '#5d4229'); q.addColorStop(0.5, '#9a7650'); q.addColorStop(1, '#5d4229'); g.fillStyle = q; g.fillRect(0, y, 512, 16) } for (let i = 0; i < 5000; i++) { g.fillStyle = r() < 0.5 ? 'rgba(50,32,18,0.3)' : 'rgba(190,155,110,0.25)'; g.fillRect(r() * 512, r() * 512, 1 + r() * 4, 1 + r() * 3) } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2.2, 1.5); t.anisotropy = 8; return t })() })()

/** 一块地上该种出什么样子 */
function* growCrop(crop: CropKey, plot: PlotKey) {
  const P = PLOT_AT[plot], lv = fit(crop, plot).level, r = rng(crop.length * 31 + plot.length * 7 + 11), list: Inst[] = [], c = new THREE.Color()
  const put = (x: number, z: number, s: number | [number, number, number], col: string, jit = 0.14, up = 0, ry = r() * 6.28) => { c.set(col).multiplyScalar(1 - jit + 2 * jit * r()); list.push({ p: [x, ground(x, z) + 0.02 + up, z], s, ry, c: c.clone() }) }
  let n = 0
  if (crop === 'rice') {
    const good = lv === 'good', st = 0.082, keep = good ? 0.985 : plot === 'steep' ? 0.36 : 0.5
    for (let x = -P.hw + 0.1; x < P.hw - 0.06; x += st) for (let z = -P.hd + 0.1; z < P.hd - 0.06; z += st) {
      if (Math.abs(((x + P.hw) % (P.hw / 2)) - 0) < 0.06 || Math.abs(((z + P.hd) % (P.hd * 2 / 3))) < 0.06) continue   // 田埂上不种
      if (r() > keep) continue; const h = good ? 0.125 + 0.035 * r() : 0.085 + 0.04 * r()
      put(P.x + x + (r() - 0.5) * 0.02, P.z + z + (r() - 0.5) * 0.02, [good ? 0.085 : 0.075, h, good ? 0.085 : 0.075], good ? '#8fbf45' : '#d3d06a'); if (++n % 1500 === 0) yield
    }
  } else if (crop === 'tea') {
    const good = lv === 'good', rows = 11
    for (let j = 0; j < rows; j++) { const z0 = -P.hd + 0.24 + j * (2 * P.hd - 0.48) / (rows - 1); for (let x = -P.hw + 0.16; x < P.hw - 0.12; x += 0.1) { if (Math.abs(x - 0.35) < 0.09 || (!good && r() < 0.14)) continue; const z = z0 + 0.1 * Math.sin(x * 1.1 + 0.6); put(P.x + x, P.z + z, good ? [0.085, 0.088 + 0.012 * r(), 0.105] : [0.062, 0.05 + 0.02 * r(), 0.07], good ? '#5f9a3a' : '#cdb63f', 0.16, good ? 0.045 : 0.025) } if (j % 3 === 2) yield }
  } else {
    for (let i = 0; i < 330; i++) { const x = P.x + (r() * 2 - 1) * (P.hw - 0.15), z = P.z + (r() * 2 - 1) * (P.hd - 0.15), k = 0.12 + 0.07 * r(); put(x, z, [k, k * (1.05 + 0.5 * r()), k], r() < 0.12 ? '#93913c' : r() < 0.5 ? '#4d7a34' : '#37602c', 0.1, k * 0.6) } yield
  }
  return { list, lv }
}
export function CropField({ plot, crop, sel, onPick }: { plot: PlotKey; crop: CropKey | null; sel: boolean; onPick?: () => void }) {
  const P = PLOT_AT[plot], geo = useMemo(() => patchGeo(P), [P])
  const got = useJob(`crop:${crop ?? '-'}:${plot}`, function* () { if (!crop) return null; return yield* growCrop(crop, plot) }, 2)
  const good = got?.lv === 'good', paddy = crop === 'rice' && good, wet = crop === 'tea' && (plot === 'plain' || plot === 'terrace')
  const leaf = useMemo(() => shadeY(blob(4).clone(), '#ffffff', -1, 0.7), [])
  const edge = useMemo(() => { const p: number[] = [], add = (x0: number, z0: number, x1: number, z1: number) => { for (let i = 0; i < 40; i++) for (const t of [i / 40, (i + 1) / 40]) { const x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; p.push(x, ground(x, z) + 0.07, z) } }; const a = P.x - P.hw, b = P.x + P.hw, c = P.z - P.hd, d = P.z + P.hd; add(a, c, b, c); add(b, c, b, d); add(b, d, a, d); add(a, d, a, c); const o: THREE.BufferGeometry[] = []; for (let i = 0; i < p.length; i += 6) { const A = new THREE.Vector3(p[i], p[i + 1], p[i + 2]), B = new THREE.Vector3(p[i + 3], p[i + 4], p[i + 5]), g = new THREE.CylinderGeometry(0.03, 0.03, A.distanceTo(B) * 1.05, 6); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize())); g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); o.push(g) } return mergeGeometries(o)! }, [P])
  const bunds = useMemo(() => { const k = new Kit(), seg = (x0: number, z0: number, x1: number, z1: number) => { const n = 18; for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, xa = P.x + x0 + (x1 - x0) * a, za = P.z + z0 + (z1 - z0) * a, xb = P.x + x0 + (x1 - x0) * b, zb = P.z + z0 + (z1 - z0) * b; k.beam([xa, ground(xa, za) + 0.035, za], [xb, ground(xb, zb) + 0.035, zb], 0.07, 0.05, '#8d7a4c') } }; for (let i = 0; i <= 4; i++) seg(-P.hw + i * P.hw / 2, -P.hd, -P.hw + i * P.hw / 2, P.hd); for (let i = 0; i <= 3; i++) seg(-P.hw, -P.hd + i * P.hd * 2 / 3, P.hw, -P.hd + i * P.hd * 2 / 3); return k.done() }, [P])
  return <group onClick={(e: ThreeEvent<MouseEvent>) => { if (e.delta > 6) return; e.stopPropagation(); onPick?.() }} onPointerOver={() => { if (onPick) document.body.style.cursor = 'pointer' }} onPointerOut={() => { document.body.style.cursor = '' }}>
    <mesh geometry={geo} receiveShadow>{paddy || wet ? <meshStandardMaterial key="w" color={paddy ? '#5b6a4a' : '#6f6b4c'} roughness={0.16} metalness={0.1} envMapIntensity={0.9} /> : <meshStandardMaterial key="s" map={soilTex()} color={crop === 'wood' ? '#5d5a3a' : crop === 'tea' ? '#b98a68' : '#ffffff'} roughness={0.95} />}</mesh>
    {crop === 'rice' && <Model parts={bunds} />}
    <mesh geometry={edge} visible={sel}><meshBasicMaterial color="#ffd966" toneMapped={false} /></mesh>
    {got && crop && <Many key={`${crop}${plot}`} geo={crop === 'rice' ? tuft() : leaf} list={got.list} material={crop === 'rice' ? blade : mat('leaf')} shadow={crop !== 'rice'} />}
  </group>
}

// ---------- 第 2 课：三圈 ----------
/** 大棚：半圆的白棚膜，一排排 */
const house = (() => { let g: THREE.BufferGeometry | null = null; return () => g ??= (() => { const a = new THREE.CylinderGeometry(0.06, 0.06, 0.62, 14, 1, false, -Math.PI / 2, Math.PI); a.rotateZ(Math.PI / 2); a.rotateX(0); const k = new Kit(); a.computeBoundingBox(); if (a.boundingBox!.min.y < -0.01) a.rotateX(Math.PI); k.add('paint', a, '#f3f6f4'); for (let i = 0; i < 7; i++) { const t = new THREE.TorusGeometry(0.061, 0.003, 5, 12, Math.PI); t.rotateY(Math.PI / 2); t.translate(-0.3 + i * 0.1, 0, 0); k.add('paint', t, '#b9c2c0') } k.box(0.004, 0.06, 0.05, 0.312, 0, 0, '#6f7d80'); return k.done().paint! })() })()
const farmable = (x: number, z: number) => {
  const y = ground(x, z); if (y > 0.95 || y < 0.1) return false
  if (Math.abs(ground(x + 0.3, z) - y) > 0.06 || Math.abs(ground(x, z + 0.3) - y) > 0.06) return false
  if (Math.abs(z - riverZ(x)) < riverW(x) + 0.3 || Math.abs(z - roadZ(x)) < 0.42 || (z > roadZ(x) && Math.abs(z - roadZ(x) - 4.35) < 0.55) || Math.abs(x - 7.2) < 0.5 || Math.abs(z - CITY.z + 0.43) < 0.4 && x > 6.5 && x < 24) return false
  if (Math.hypot(x - CITY.x, z - CITY.z) < 5.6 || Math.abs(x - PARK.x) < PARK.w / 2 + 0.3 && Math.abs(z - PARK.z) < PARK.d / 2 + 0.3 || x > QUAY.x - 3.6 && z > 4.8 || x > 30.6) return false
  if (Math.hypot((x - COUNTY.x) / 3.2, (z - COUNTY.z) / 2) < 1.15 || Math.abs(z - farmZ(x)) < 1.2 && x < 13) return false
  return true
}
function* rings() {
  const r = rng(91), veg: Inst[] = [], orch: Inst[] = [], far: Inst[] = [], c = new THREE.Color(); let n = 0
  for (let gx = -19; gx < 31; gx += 1.0) for (let gz = TB.z0 + 0.6; gz < TB.z1 - 0.4; gz += 0.82) {
    if (++n % 60 === 0) yield
    const x = gx + (r() - 0.5) * 0.2, z = gz + (r() - 0.5) * 0.15; if (!farmable(x, z) || !farmable(x + 0.36, z + 0.3) || !farmable(x - 0.36, z - 0.3)) continue
    const d = Math.hypot(x - CITY.x, z - CITY.z) / 0.6, ry = Math.floor(noise(x * 0.3, z * 0.3) * 4) * 0.12 - 0.2, y = ground(x, z)
    if (noise(x * 1.3, z * 1.3 + 4) < 0.22) continue
    const cos = Math.cos(ry), sin = Math.sin(ry), at = (u: number, v: number): [number, number, number] => [x + u * cos + v * sin, y + 0.012, z - u * sin + v * cos]
    const green = (o: Inst[]) => { for (let i = 0; i < 4; i++) o.push({ p: at(0, -0.26 + i * 0.175), s: [1.2, 1.5, 1.3], ry, c: '#ffffff' }) }
    if (d < 25) { if (r() < 0.62) green(veg) }
    else { if (r() < 0.6) green(far); if (d < 50) for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) { const k = 0.06 + 0.016 * r(); c.set(r() < 0.5 ? '#3f6b2c' : '#527d33'); const p = at(-0.36 + i * 0.18, -0.27 + j * 0.18); p[1] += k * 0.9; orch.push({ p, s: [k, k * 1.05, k], ry: r() * 6, c: c.clone() }) } }
  }
  return { veg, orch, far }
}
export function Rings({ show, cold }: { show: boolean; cold: boolean }) {
  const g = useJob('rings', rings, 4), leaf = useMemo(() => shadeY(blob(4).clone(), '#ffffff', -1, 0.7), [])
  if (!g) return null
  return <><Grow show={show} speed={2.6}><Many geo={house()} list={g.veg} material={mat('paint')} /></Grow><Grow show={show && !cold} speed={2.6}><Many geo={leaf} list={g.orch} material={mat('leaf')} /></Grow><Grow show={cold} speed={1.6}><Many geo={house()} list={g.far} material={mat('paint')} /></Grow></>
}
/** 一座小农场：农舍、谷仓、三小块地（大棚菜、果树、稻子）、一辆等着装货的货车 */
export function Farm({ cold }: { cold: boolean }) {
  const p = useKit(`farm${cold ? 1 : 0}`, k => {
    k.box(2.3, 0.05, 1.5, 0, -0.02, 0, '#a89468').box(2.34, 0.03, 1.54, 0, -0.03, 0, '#7d6c48')
    k.shed(0.46, 0.2, 0.3, -0.85, 0.03, -0.5, { wall: '#b5432f', roof: '#59646b', light: false, door: 1, rise: 0.12 }).shed(0.34, 0.15, 0.22, -0.4, 0.03, -0.54, { wall: '#f4efe2', roof: '#93513f', light: true, door: 1, rise: 0.09 }); k.turn([[0.07, 0], [0.07, 0.34], [0.05, 0.39], [0, 0.41]], -1.04, 0.03, -0.24, '#d5dadb', 'metal')
    truck(k, -0.55, 0.03, -0.14, 0, cold ? 'cool' : 'box', cold ? '#f6f8f8' : '#d9b23a', 1.35)
    k.box(0.68, 0.012, 0.62, -0.74, 0.03, 0.37, '#6b5136').box(0.68, 0.012, 0.62, 0.0, 0.03, 0.37, '#6a6a3a').box(0.68, 0.012, 0.62, 0.74, 0.03, 0.37, '#8a7a3a')
    for (let i = 0; i < 4; i++) { const g = house().clone(); g.deleteAttribute('color'); g.scale(1, 1.1, 1); g.translate(-0.74, 0.04, 0.14 + i * 0.155); k.add('paint', g, '#f3f6f4') }
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = -0.25 + i * 0.165, z = 0.14 + j * 0.155; k.cyl(0.008, 0.06, x, 0.04, z, '#6b5138', 'paint', 0.006, 6); const g = blob(4).clone(); g.scale(0.062, 0.06, 0.062); g.translate(x, 0.13, z); k.add('leaf', shadeY(g, '#4f7a34', 0.06, 0.19)); for (let q = 0; q < 4; q++) { const s = new THREE.SphereGeometry(0.009, 6, 5); s.translate(x + Math.cos(q * 1.7 + i) * 0.056, 0.12 + 0.02 * (q % 3), z + Math.sin(q * 1.7 + i) * 0.056); k.add('paint', s, '#e8632a') } }
    const r = rng(4); for (let i = 0; i < 15; i++) for (let j = 0; j < 13; j++) { const g = tuft().clone(); g.deleteAttribute('color'); g.scale(0.045, 0.1 + 0.02 * r(), 0.045); g.translate(0.74 - 0.315 + i * 0.045, 0.04, 0.37 - 0.28 + j * 0.0465); k.add('leaf', shadeY(g, '#d9b440', 0, 0.12)) }
    k.box(0.5, 0.012, 0.34, 0.75, 0.03, -0.42, '#b9b1a0'); car(k, 0.72, 0.042, -0.42, 0.2, '#c8402f', 1.3); for (let i = 0; i < 5; i++) k.box(0.07, 0.045, 0.05, 0.15 + (i % 3) * 0.08, 0.03 + (i > 2 ? 0.047 : 0), -0.35, '#c79a62')
  }, 2)
  return <Model parts={p} />
}
/** 拓展：一片花田，一垄一种颜色 */
export function Flowers({ x, z, w, d, wilt = 0 }: { x: number; z: number; w: number; d: number; wilt?: number }) {
  const list = useMemo(() => { const r = rng(8), o: Inst[] = [], C = ['#e84a6a', '#f2c230', '#f4f0ea', '#b85ad0', '#f08038', '#f29ac0']; for (let j = 0; j < Math.round(d / 0.13); j++) for (let i = 0; i < Math.round(w / 0.07); i++) { if (r() < 0.06) continue; const c = new THREE.Color(C[Math.floor(j / 2) % 6]).lerp(new THREE.Color('#8a6a3a'), wilt); const px = x - w / 2 + i * 0.07, pz = z - d / 2 + j * 0.13 + (r() - 0.5) * 0.03; o.push({ p: [px, ground(px, pz) + 0.09 - 0.03 * wilt, pz], s: [0.036, 0.028, 0.036], ry: r() * 6, c }) } return o }, [x, z, w, d, wilt])
  const stems = useMemo(() => list.map(i => ({ p: [i.p[0], i.p[1] - 0.085, i.p[2]] as [number, number, number], s: [0.04, 0.085, 0.04] as [number, number, number], ry: i.ry, c: '#5c8a3c' })), [list])
  return <><Many geo={blob(3)} list={list} material={petal} shadow={false} /><Many geo={tuft()} list={stems} material={blade} shadow={false} /></>
}
const petal = new THREE.MeshStandardMaterial({ roughness: 0.7 })
/** 转着圈飘的一点点东西用不上时间轴的，都放在 moves.tsx */
export function Bob({ amp = 0.06, children }: { amp?: number; children: React.ReactNode }) { const ref = useRef<THREE.Group>(null); useFrame(s => { if (ref.current) ref.current.position.y = amp * Math.sin(s.clock.elapsedTime * 2) }); return <group ref={ref}>{children}</group> }
