// 特高压直流：换流站（交流场的支柱和断路器、几台油浸式换流变压器的套管斜着伸进阀厅、又高又长的阀厅朝南剖开，
// 里面从屋顶吊下一串串阀塔，直流场的平波电抗器和出线构架），往东一基基钢格构铁塔（两根横担、V 形绝缘子串、每极四根分裂导线、
// 塔顶两根地线），导线按悬链线下垂；东方尽头是一座城市和受端换流站。
import { useMemo } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Painted, mergeParts, type Part } from '@/lab-kit'
import { CITY, CONV, LINE_TOWERS, groundY } from './layout'
import { bar, box, cyl, rng, Flow, type V3 } from './kit'
import { cladTex, facadeTex, gravelTex, rep } from './mats'

// ---------- 铁塔和导线 ----------
export const TOWER = { h: 72, arm: 15, ins: 11 }
/** 第 i 基塔的位置（塔脚的地面高度） */
export const towerAt = (i: number): V3 => { const x = i < 0 ? CONV.x1 - 4 : LINE_TOWERS[i]; return [x, i < 0 ? 0 : groundY(x, 0), 0] }
/** 一极导线挂在塔上的点（分裂导线束的中心）：pole 1 在南、−1 在北 */
export const hangAt = (i: number, pole: number, ins = 1): V3 => {
  const [x, y, z] = towerAt(i)
  if (i < 0) return [x, 26, z + pole * 9]
  return [x, y + TOWER.h - 18 - TOWER.ins * ins, z + pole * TOWER.arm]
}
/** 一极导线整条的曲线：每档按悬链线（近似抛物线）下垂 */
const CURVES = new Map<string, THREE.CatmullRomCurve3>()
export function poleCurve(pole: number, ins = 1) {
  const key = `${pole}:${ins}`, hit = CURVES.get(key); if (hit) return hit
  const pts: THREE.Vector3[] = []
  for (let i = -1; i < LINE_TOWERS.length - 1; i++) {
    const a = hangAt(i, pole, ins), b = hangAt(i + 1, pole, ins), L = b[0] - a[0], sag = L * 0.045
    for (let k = 0; k < 8; k++) { const t = k / 8; pts.push(new THREE.Vector3(a[0] + L * t, a[1] + (b[1] - a[1]) * t - 4 * sag * t * (1 - t), a[2] + (b[2] - a[2]) * t)) }
  }
  pts.push(new THREE.Vector3(...hangAt(LINE_TOWERS.length - 1, pole, ins)))
  const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal'); CURVES.set(key, c)
  return c
}

/** 一基塔：四条主材往上收，层层斜材，塔头两根横担，塔顶两根地线支架 */
function towerParts(ins: number): Part[] {
  const P: Part[] = [], H = TOWER.h, c = '#9ea6ab', c2 = '#b3babe'
  const w = (y: number) => y < H - 24 ? 6.5 - (y / (H - 24)) * 4.6 : 1.9
  const lv = [0, 8, 16, 24, 31, 37, 42, 46, H - 24, H - 18, H - 12, H]
  for (let k = 0; k < lv.length - 1; k++) {
    const y0 = lv[k], y1 = lv[k + 1], a = w(y0), b = w(y1)
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) P.push(bar([sx * a, y0, sz * a], [sx * b, y1, sz * b], 0.32, c))
    for (const [p, q] of [[[1, 1], [1, -1]], [[1, -1], [-1, -1]], [[-1, -1], [-1, 1]], [[-1, 1], [1, 1]]] as const) {
      P.push(bar([p[0] * a, y0, p[1] * a], [q[0] * b, y1, q[1] * b], 0.14, c2), bar([q[0] * a, y0, q[1] * a], [p[0] * b, y1, p[1] * b], 0.14, c2))
      P.push(bar([p[0] * b, y1, p[1] * b], [q[0] * b, y1, q[1] * b], 0.16, c))
    }
  }
  // 横担：两边各一根三角形的梁，伸出去挂导线
  const ya = H - 18
  for (const s of [1, -1]) {
    // 横担：下面两根弦杆宽 6 m（V 串挂在两边），上面一根斜拉到塔身，中间一格格腹杆
    for (const dx of [-3, 3]) { P.push(bar([dx * 0.62, ya, s * 1.9], [dx, ya, s * (TOWER.arm + 1)], 0.28, c)); P.push(bar([dx * 0.62, ya + 5, s * 1.9], [dx * 0.3, ya + 1.2, s * (TOWER.arm + 1)], 0.2, c2)) }
    for (let k = 3; k <= TOWER.arm + 1; k += 3) { const w = 1.86 + (3 - 1.86) * (k - 1.9) / (TOWER.arm - 0.9); P.push(bar([-w, ya, s * k], [w, ya, s * k], 0.14, c2)); P.push(bar([-w, ya, s * k], [0, ya + 4.4 - 3.2 * k / TOWER.arm, s * k], 0.1, c2)); P.push(bar([w, ya, s * k], [0, ya + 4.4 - 3.2 * k / TOWER.arm, s * k], 0.1, c2)) }
    // 地线支架
    P.push(bar([0, H, 0], [0, H + 4, s * 6], 0.2, c))
    // V 形绝缘子串：两串灰白伞裙，从横担两边斜下到导线
    const hy = ya - TOWER.ins * ins
    for (const dx of [-3, 3]) {
      const top: V3 = [dx, ya, s * TOWER.arm], bot: V3 = [0, hy + 0.8, s * TOWER.arm]
      P.push(bar(top, bot, 0.14, '#8d9396'))
      const n = Math.round(10 * ins)
      for (let k = 1; k < n; k++) { const t = k / n; P.push({ p: [top[0] + (bot[0] - top[0]) * t, top[1] + (bot[1] - top[1]) * t, s * TOWER.arm], s: [0.42, 0.08, 0.42], c: '#d9dcd8', cyl: true }) }
    }
    // 分裂导线的间隔棒框
    P.push(box(0, hy, s * TOWER.arm, 0.7, 0.7, 0.7, '#5b6166'))
  }
  return P
}

/** 换流站出线构架 + 一基基铁塔。ins：绝缘子串的长度倍数（电压越高越长） */
export function Towers({ ins = 1 }: { ins?: number }) {
  const geo = useMemo(() => {
    const one = mergeParts(towerParts(ins))
    return mergeGeometries(LINE_TOWERS.map((_, i) => { const g = one.clone(); const [x, y, z] = towerAt(i); g.translate(x, y, z); return g }))
  }, [ins])
  return <mesh geometry={geo} castShadow receiveShadow><Painted rough={0.5} metal={0.55} /></mesh>
}

/** 导线：每极四根分裂导线（四角排开），thick 是截面积的倍数（半径按根号放大）；red 是发红的程度。amps 大于 0 时导线上有电流的光点 */
export function HvdcLine({ amps = 0, red = 0, thick = 1, ins = 1 }: { amps?: number; red?: number; thick?: number; ins?: number }) {
  const r = 0.17 * Math.sqrt(thick)
  const { cond, curves, earth } = useMemo(() => {
    const curves = [1, -1].map(p => poleCurve(p, ins))
    const tubes: THREE.BufferGeometry[] = []
    for (const c of curves) for (const [dy, dz] of [[0.22, 0.22], [0.22, -0.22], [-0.22, 0.22], [-0.22, -0.22]]) {
      const pts = c.getPoints(LINE_TOWERS.length * 24).map(p => p.clone().add(new THREE.Vector3(0, dy, dz)))
      tubes.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length, r, 5, false))
    }
    // 两根地线：塔顶到塔顶
    const earth: THREE.BufferGeometry[] = []
    for (const s of [1, -1]) {
      const pts: THREE.Vector3[] = []
      LINE_TOWERS.forEach((_, i) => { if (i === 0) return; const a = towerAt(i - 1), b = towerAt(i); for (let k = 0; k < 6; k++) { const t = k / 6, L = b[0] - a[0]; pts.push(new THREE.Vector3(a[0] + L * t, a[1] + TOWER.h + 4 + (b[1] - a[1]) * t - 4 * L * 0.03 * t * (1 - t), s * 6)) } })
      earth.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 2, 0.06, 4, false))
    }
    return { cond: mergeGeometries(tubes), curves, earth: mergeGeometries(earth) }
  }, [ins, r])
  const glow = new THREE.Color('#ff3b1f')
  return <group>
    <Towers ins={ins} />
    <mesh geometry={cond}><meshStandardMaterial color={new THREE.Color('#9aa1a6').lerp(glow, red * 0.6)} metalness={0.8} roughness={0.4} emissive={glow} emissiveIntensity={red * 1.6} /></mesh>
    <mesh geometry={earth}><meshStandardMaterial color="#8d9498" metalness={0.7} roughness={0.5} /></mesh>
    {amps > 0 && curves.map((c, i) => <Flow key={i} curve={i === 0 ? c : reverse(c)} n={Math.round(60 + 120 * amps)} rate={180} size={0.7 + 0.25 * Math.sqrt(thick)} color="#ffffff" opacity={0.95} jitter={0.5} seed={i + 3} />)}
  </group>
}
const reverse = (c: THREE.Curve<THREE.Vector3>) => new THREE.CatmullRomCurve3(c.getPoints(400).reverse())

// ---------- 换流站 ----------
/** 阀厅、换流变压器、交流场、直流场。cut：阀厅南墙和半边屋顶剖开 */
export function Converter({ cut = false, glow = 0 }: { cut?: boolean; glow?: number }) {
  const H = CONV.hall
  const clad = useMemo(() => rep(cladTex(), 5, 1.4), [])
  const gravel = useMemo(() => rep(gravelTex(), 25, 17), [])
  const hall = useMemo(() => {
    const P: Part[] = [], t = 0.5, W = H.x1 - H.x0, D = H.z1 - H.z0
    P.push(box((H.x0 + H.x1) / 2, 0, H.z0 + t / 2, W, H.h, t, '#c9cdd0'))
    for (const x of [H.x0 + t / 2, H.x1 - t / 2]) P.push(box(x, 0, (H.z0 + H.z1) / 2, t, H.h, D, '#c9cdd0'))
    P.push(box((H.x0 + H.x1) / 2, H.h, cut ? H.z0 + D * 0.3 : (H.z0 + H.z1) / 2, W + 1, 0.8, cut ? D * 0.6 : D + 1, '#aeb3b6'))
    if (!cut) P.push(box((H.x0 + H.x1) / 2, 0, H.z1 - t / 2, W, H.h, t, '#c9cdd0'))
    // 剖开处的钢框架：一榀榀门式钢架
    for (let x = H.x0 + 7; x < H.x1; x += 7) P.push(box(x, 0, H.z1 - 0.4, 0.7, H.h, 0.7, '#7b8287'), box(x, H.h - 1.2, (H.z0 + H.z1) / 2, 0.6, 1.0, D, '#7b8287'))
    return mergeParts(P)
  }, [cut, H])
  const valves = useMemo(() => {
    const P: Part[] = []
    for (const vx of [H.x0 + 14, H.x0 + 28, H.x0 + 42, H.x0 + 56]) for (const vz of [H.z0 + 11, H.z0 + 26]) {
      for (let k = 0; k < 6; k++) { const y = H.h - 5 - k * 3.1; P.push(box(vx, y - 2.2, vz, 4.6, 2.2, 4.6, '#d5d9dc'), box(vx, y - 2.6, vz, 5.2, 0.35, 5.2, '#a6adb2')) }
      for (const [dx, dz] of [[-1.6, -1.6], [1.6, 1.6], [1.6, -1.6], [-1.6, 1.6]]) P.push(box(vx + dx, H.h - 5, vz + dz, 0.15, 5, 0.15, '#e8e8e4'))
    }
    return mergeParts(P)
  }, [H])
  const yard = useMemo(() => {
    const P: Part[] = [], r = rng(9)
    // 交流场：一排排支柱绝缘子、隔离开关、断路器，上面的管母线和构架
    for (let x = CONV.x0 + 6; x < CONV.x0 + 50; x += 7) for (let z = CONV.z0 + 8; z < CONV.z1 - 6; z += 10) {
      P.push(box(x, 0, z, 0.5, 3, 0.5, '#8f969b'), cyl(x, 3, z, 0.28, 3.2 + r() * 1.2, '#d6d8d4'))
      for (let k = 0; k < 5; k++) P.push(cyl(x, 3.4 + k * 0.6, z, 0.42, 0.1, '#e4e6e2'))
    }
    for (const z of [CONV.z0 + 8, CONV.z1 - 12]) P.push(box(CONV.x0 + 27, 7.6, z, 46, 0.4, 0.4, '#c9ccc8'))
    for (const x of [CONV.x0 + 3, CONV.x0 + 51]) for (const z of [CONV.z0 + 4, CONV.z1 - 4]) P.push(bar([x, 0, z], [x, 16, z], 0.6, '#9ea6ab'))
    P.push(box(CONV.x0 + 27, 16, CONV.z0 + 4, 48, 0.8, 0.8, '#9ea6ab'), box(CONV.x0 + 27, 16, CONV.z1 - 4, 48, 0.8, 0.8, '#9ea6ab'))
    // 换流变压器：靠阀厅西墙一排，油箱、散热片、两根斜着伸进阀厅的长套管
    for (let i = 0; i < 4; i++) {
      const z = H.z0 + 5 + i * 9.5, x = H.x0 - 7
      P.push(box(x, 0, z, 8, 6.2, 6, '#6f7f74'), box(x - 4.4, 0.6, z, 0.9, 5, 5.4, '#5c6a60'))
      for (let k = 0; k < 7; k++) P.push(box(x - 4.9, 0.8, z - 2.4 + k * 0.8, 0.1, 4.6, 0.5, '#7c8b80'))
      P.push(box(x, 6.2, z, 3.2, 1.4, 2.4, '#5c6a60'))
      for (const dz of [-1.4, 1.4]) P.push(bar([x + 2, 7, z + dz], [H.x0 + 1, 15, z + dz], 0.8, '#c9a77a'))
    }
    // 直流场：平波电抗器（竖着的大线圈）、直流滤波器、出线构架
    for (const [x, z] of [[H.x1 + 10, -12], [H.x1 + 10, 12], [H.x1 + 24, -12], [H.x1 + 24, 12]] as const) {
      P.push(cyl(x, 0, z, 0.35, 8, '#d6d8d4'), cyl(x, 8, z, 3.4, 5, '#6a6f73'), cyl(x, 13, z, 3.6, 0.3, '#a3a8ab'))
      for (let k = 0; k < 6; k++) P.push(cyl(x, 0.4 + k * 1.2, z, 0.6, 0.12, '#e4e6e2'))
    }
    for (const z of [-9, 9]) P.push(bar([H.x1, 15, z * 0.6], [H.x1 + 36, 22, z], 0.5, '#b7bdc1'))
    for (const s of [1, -1]) P.push(bar([CONV.x1 - 4, 0, s * 12], [CONV.x1 - 4, 30, s * 9], 0.9, '#9ea6ab'), bar([CONV.x1 - 4, 0, s * 6], [CONV.x1 - 4, 30, s * 9], 0.9, '#9ea6ab'))
    P.push(box(CONV.x1 - 4, 29, 0, 1, 1, 22, '#9ea6ab'))
    // 围墙
    P.push(box((CONV.x0 + CONV.x1) / 2, 0, CONV.z1 + 2, CONV.x1 - CONV.x0, 2.4, 0.3, '#c2bfb6'), box((CONV.x0 + CONV.x1) / 2, 0, CONV.z0 - 2, CONV.x1 - CONV.x0, 2.4, 0.3, '#c2bfb6'))
    return mergeParts(P)
  }, [H])
  return <group>
    <mesh rotation-x={-Math.PI / 2} position={[(CONV.x0 + CONV.x1) / 2, 0.03, 0]} receiveShadow><planeGeometry args={[CONV.x1 - CONV.x0, CONV.z1 - CONV.z0 + 4]} /><meshStandardMaterial map={gravel} color="#8e877a" roughness={0.95} polygonOffset polygonOffsetFactor={-2} /></mesh>
    <mesh geometry={hall} castShadow receiveShadow><meshStandardMaterial map={clad} vertexColors roughness={0.7} metalness={0.2} side={THREE.DoubleSide} /></mesh>
    <mesh geometry={valves} castShadow><meshStandardMaterial vertexColors roughness={0.45} metalness={0.5} emissive="#ffffff" emissiveIntensity={glow * 0.25} /></mesh>
    {/* 阀塔外面的均压环 */}
    {[H.x0 + 14, H.x0 + 28, H.x0 + 42, H.x0 + 56].flatMap(vx => [H.z0 + 11, H.z0 + 26].map(vz => <mesh key={vx + ',' + vz} position={[vx, H.h - 22.6, vz]} rotation-x={Math.PI / 2}><torusGeometry args={[3.6, 0.35, 10, 40]} /><meshStandardMaterial color="#dfe3e5" metalness={0.9} roughness={0.2} /></mesh>))}
    <mesh geometry={yard} castShadow receiveShadow><Painted rough={0.5} metal={0.45} /></mesh>
  </group>
}

// ---------- 城市 ----------
/** 东方尽头的城市：一片高楼，lit 是亮窗的比例；城边一座受端换流站 */
export function City({ lit = 0.5 }: { lit?: number }) {
  const day = useMemo(() => rep(facadeTex(3, 0.5, false), 1, 1), [])
  const night = useMemo(() => rep(facadeTex(3, 1, true), 1, 1), [])
  const blocks = useMemo(() => {
    const r = rng(77), out: { x: number; z: number; w: number; d: number; h: number }[] = []
    for (let i = 0; i < 70; i++) { const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 520; out.push({ x: CITY.x + 220 + Math.cos(a) * d * 0.8, z: CITY.z + Math.sin(a) * d, w: 26 + r() * 30, d: 22 + r() * 26, h: 40 + r() * r() * 240 }) }
    return out
  }, [])
  const geo = useMemo(() => {
    return mergeGeometries(blocks.map(b => { const g = new THREE.BoxGeometry(b.w, b.h, b.d); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * b.w / 40, uv.getY(i) * b.h / 80); g.translate(b.x, groundY(b.x, b.z) + b.h / 2, b.z); return g }))
  }, [blocks])
  const station = useMemo(() => mergeParts([box(CITY.x - 60, groundY(CITY.x - 60, 0), 0, 60, 24, 34, '#c9cdd0'), box(CITY.x - 100, groundY(CITY.x - 100, 0), -20, 20, 7, 8, '#6f7f74'), box(CITY.x - 100, groundY(CITY.x - 100, 0), 20, 20, 7, 8, '#6f7f74')]), [])
  return <group>
    <mesh geometry={geo}><meshStandardMaterial map={day} emissiveMap={night} emissive="#ffffff" emissiveIntensity={lit * 1.4} roughness={0.5} metalness={0.2} /></mesh>
    <mesh geometry={station} castShadow receiveShadow><Painted rough={0.6} metal={0.2} /></mesh>
  </group>
}
