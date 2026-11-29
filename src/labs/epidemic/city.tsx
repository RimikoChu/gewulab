// 小城：居民楼（阳台、空调外机、楼顶水箱和楼梯间、临街的商铺）、全城会变色的 1000 扇窗、街道、学校、菜市场、街角小广场、
// 医院、社区接种点、长途车站、路灯、行道树、停着的车。静止的东西按零件清单合成几个网格，窗户是一个 InstancedMesh。
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Metal } from '@/lab-kit'
import { AVENUES, BAY, BLOCK, BLOCKS, CORNER, DEPTH, FLOOR, HOSPITAL, MARKET, SCHOOL, SOUTH_AVE, STATION, STREET, VACC, blockLen, type Block } from './layout'
import { Kit, canvasTex, rng, speckle, useJob, type V3 } from './parts'
import { Trees } from './terrain'

const WALL = ['#e9e1d2', '#ddd2c0', '#d6dbd8', '#e6d6c4', '#d4cec4']
const ACCENT = ['#9a6e52', '#62778a', '#86906f', '#a2655a', '#6a7f74']
const PIER = ['#d9d0bf', '#cbbfad', '#c5ccca', '#d6c3ae', '#c3bdb2']
const SPANDREL = ['#c9b49a', '#a9a092', '#9fb0b4', '#c7a68e', '#a8a497']
const SIGNS = ['#b8372d', '#1f6aa5', '#2f8a57', '#c98a1c', '#6d4c9a', '#c45a2a', '#20807a']

// ---------- 窗户 ----------
export interface Win { p: V3; s: 1 | -1 }
/** 一栋楼的窗：两个长面，每层每个开间一扇 */
function blockWindows(b: Block): Win[] {
  const K = BLOCK[b.kind], L = blockLen(b.kind), base = 0.6 + K.ground, out: Win[] = []
  for (const s of [1, -1] as const) for (let f = 0; f < K.floors; f++) for (let i = 0; i < K.bays; i++)
    out.push({ p: [b.x - L / 2 + 0.8 + BAY * (i + 0.5), base + f * FLOOR + 1.62, b.z + s * (DEPTH / 2 + 0.05)], s })
  return out
}
export const WINS: Win[] = BLOCKS.flatMap(blockWindows)
/** 每扇窗在“变色顺序”里排第几：打乱以后，同一类人的窗散在全城各处 */
const RANK = (() => { const r = rng(2024), idx = WINS.map((_, i) => i); for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]] } const rank = new Array<number>(idx.length); idx.forEach((w, k) => { rank[w] = k }); return rank })()
/** 窗的四种颜色：易感灰白、感染红、康复绿、接种蓝（亮度大于 1 的部分会在泛光里溢出一圈） */
export const WIN_COL = { S: '#e9dcc0', I: '#ff3b2e', R: '#3fdc7e', V: '#3f8dff' }
const COL = { S: new THREE.Color(WIN_COL.S).multiplyScalar(0.8), I: new THREE.Color(WIN_COL.I).multiplyScalar(2.1), R: new THREE.Color(WIN_COL.R).multiplyScalar(1.35), V: new THREE.Color(WIN_COL.V).multiplyScalar(1.6) }
/** 一扇窗代表 100 人；人数是小数时，边上那一扇按比例混色 */
export interface Pop { I: number; R: number; V: number }
const overlap = (k: number, a: number, b: number) => Math.max(0, Math.min(k + 1, b) - Math.max(k, a))
/** night：夜里窗更亮，颜色最显眼 */
export function Windows({ pop, night = false }: { pop?: Pop; night?: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const geo = useMemo(() => new THREE.PlaneGeometry(1.46, 1.5), [])
  const cur = useRef(new Float32Array(WINS.length * 3)), goal = useMemo(() => new Float32Array(WINS.length * 3), [])
  useEffect(() => {
    const m = ref.current; if (!m) return
    const o = new THREE.Object3D()
    WINS.forEach((w, i) => { o.position.set(...w.p); o.rotation.set(0, w.s > 0 ? 0 : Math.PI, 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix) })
    m.instanceMatrix.needsUpdate = true
    for (let i = 0; i < WINS.length; i++) cur.current.set([COL.S.r, COL.S.g, COL.S.b], i * 3)
  }, [])
  useEffect(() => {
    const kN = night ? 1.7 : 1
    const V = (pop?.V ?? 0) / 100, R = V + (pop?.R ?? 0) / 100, I = R + (pop?.I ?? 0) / 100, c = new THREE.Color()
    WINS.forEach((_, i) => {
      const k = RANK[i], fV = overlap(k, 0, V), fR = overlap(k, V, R), fI = overlap(k, R, I), fS = Math.max(0, 1 - fV - fR - fI)
      c.setRGB(0, 0, 0).add(COL.V.clone().multiplyScalar(fV)).add(COL.R.clone().multiplyScalar(fR)).add(COL.I.clone().multiplyScalar(fI)).add(COL.S.clone().multiplyScalar(fS))
      c.multiplyScalar(kN); goal.set([c.r, c.g, c.b], i * 3)
    })
  }, [pop?.I, pop?.R, pop?.V, goal, night])
  useFrame((_, dt) => {
    const m = ref.current; if (!m) return
    const a = cur.current, k = 1 - Math.exp(-Math.min(0.05, dt) / 0.18); let moved = false
    for (let i = 0; i < a.length; i++) { const d = goal[i] - a[i]; if (Math.abs(d) > 1e-3) { a[i] += d * k; moved = true } }
    if (!moved && m.instanceColor) return
    const c = new THREE.Color()
    for (let i = 0; i < WINS.length; i++) m.setColorAt(i, c.setRGB(a[i * 3], a[i * 3 + 1], a[i * 3 + 2]))
    if (m.instanceColor) m.instanceColor.needsUpdate = true
  })
  return <instancedMesh ref={ref} args={[geo, undefined, WINS.length]} frustumCulled={false}><meshBasicMaterial toneMapped={false} /></instancedMesh>
}

// ---------- 居民楼 ----------
function buildBlock(K: Kit, b: Block) {
  const T = BLOCK[b.kind], L = blockLen(b.kind), D = DEPTH, wall = WALL[b.hue], acc = ACCENT[b.hue], r = rng(b.x * 7 + b.z * 3 + 11)
  const base = 0.6, top = base + T.ground + T.floors * FLOOR, x0 = b.x - L / 2
  K.box(L + 7, 0.07, D + 7, b.x, 0, b.z, '#bdb5a3')                              // 楼四周的铺地
  K.box(L + 0.3, base, D + 0.3, b.x, 0, b.z, '#8c8a84')                         // 勒脚
  K.box(L, top - base, D, b.x, base, b.z, wall)                                  // 墙体
  if (T.ground) K.box(L + 0.12, T.ground, D + 0.12, b.x, base, b.z, '#b9b1a3')   // 一层石材贴面
  for (let f = 0; f <= T.floors; f++) K.box(L + 0.16, 0.16, D + 0.16, b.x, base + T.ground + f * FLOOR - 0.08, b.z, f === T.floors ? acc : '#f1ede4')   // 每层一道腰线
  K.box(L + 0.3, 0.9, 0.22, b.x, top, b.z + D / 2, acc); K.box(L + 0.3, 0.9, 0.22, b.x, top, b.z - D / 2, acc)   // 女儿墙
  K.box(0.22, 0.9, D, x0, top, b.z, acc); K.box(0.22, 0.9, D, x0 + L, top, b.z, acc)
  // 楼梯间、水箱、太阳能热水器、天线
  const sx = x0 + L * (0.3 + r() * 0.4)
  K.box(4.2, 3, 5, sx, top, b.z - 1, wall); K.box(4.5, 0.2, 5.3, sx, top + 3, b.z - 1, acc)
  K.cyl(0.08, 1.6, sx + 1.2, top, b.z - 3, '#888')
  const tx = x0 + L * (r() < 0.5 ? 0.15 : 0.82)
  for (const [dx, dz] of [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]]) K.box(0.12, 1.2, 0.12, tx + dx, top, b.z + 1.5 + dz, '#6f6f6c')
  K.cyl(1.25, 2.2, tx, top + 1.2, b.z + 1.5, '#c9c7c1', 20); K.cyl(1.3, 0.12, tx, top + 3.4, b.z + 1.5, '#a9a7a2', 20)
  for (let i = 0; i < 3; i++) { const hx = x0 + 3 + i * 2.4 + r() * 3; K.geo(new THREE.BoxGeometry(1.9, 0.08, 1.3), '#263446', [hx, top + 1.1, b.z + D / 2 - 1.8], [-0.7, 0, 0]); K.box(0.1, 1, 0.1, hx, top, b.z + D / 2 - 1.2, '#999') }
  // 落水管
  for (const px of [x0 + 0.3, x0 + L - 0.3, b.x]) for (const s of [1, -1]) K.cyl(0.07, top, px, 0, b.z + s * (D / 2 + 0.12), '#d3d0c8', 8)
  // 窗框、窗台、阳台、空调外机
  for (const s of [1, -1] as const) {
    const zf = b.z + s * D / 2, out = (d: number) => zf + s * d
    // 立面分格：开间之间的壁柱，窗下的浅色窗间板，墙面看着是一格一格的，不是一整块
    const y0 = base + T.ground, hh = T.floors * FLOOR
    for (let i = 0; i <= T.bays; i++) K.box(i === 0 || i === T.bays ? 0.5 : 0.26, hh, 0.12, x0 + 0.8 + BAY * i, y0, out(0.06), PIER[b.hue])
    for (let f = 0; f < T.floors; f++) for (let i = 0; i < T.bays; i++) K.box(BAY - 0.3, 0.62, 0.05, x0 + 0.8 + BAY * (i + 0.5), y0 + f * FLOOR + 0.1, out(0.025), SPANDREL[b.hue])
    for (let f = 0; f < T.floors; f++) for (let i = 0; i < T.bays; i++) {
      const cx = x0 + 0.8 + BAY * (i + 0.5), yb = base + T.ground + f * FLOOR, wy = yb + 1.62
      K.box(1.72, 1.78, 0.06, cx, wy - 0.89, out(0.0), '#4d5257')               // 窗洞里的深色窗套
      K.box(0.06, 1.5, 0.06, cx, wy - 0.75, out(0.11), '#e4e6e6')                // 中梃
      K.box(1.5, 0.06, 0.06, cx, wy + 0.2, out(0.11), '#e4e6e6')                 // 上亮子的横框
      K.box(1.86, 0.08, 0.24, cx, wy - 0.86, out(0.1), '#efebe2')               // 窗台
      const balcony = s === 1 && i % 2 === 0
      if (balcony) {
        K.box(BAY - 0.25, 0.14, 1.25, cx, yb - 0.02, out(0.62), '#ece8df')       // 阳台板
        K.box(BAY - 0.25, 1.0, 0.1, cx, yb + 0.12, out(1.2), '#f2efe8')          // 栏板
        K.box(BAY - 0.15, 0.06, 0.16, cx, yb + 1.12, out(1.2), acc)              // 扶手
        for (const e of [-1, 1]) K.box(0.1, 1.0, 1.2, cx + e * (BAY / 2 - 0.17), yb + 0.12, out(0.62), '#f2efe8')
        if (r() < 0.5) K.box(BAY - 0.6, 0.03, 0.03, cx, yb + 2.3, out(1.05), '#bbb')   // 晾衣杆
      } else if (r() < 0.55) {
        const ax = cx + (r() < 0.5 ? -0.55 : 0.55)
        K.box(1.0, 0.08, 0.5, ax, wy - 1.7, out(0.3), '#9a9a96')                // 托架
        K.box(0.86, 0.6, 0.36, ax, wy - 1.62, out(0.3), '#ecece8')               // 空调外机
        K.geo(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 18), '#3a3d40', [ax - 0.12, wy - 1.32, out(0.49)], [Math.PI / 2, 0, 0])
      }
    }
    // 一层：临街一面是商铺（玻璃门面、招牌），最东边的开间是单元门；背街一面是单元门和小窗
    if (T.ground) for (let i = 0; i < T.bays; i++) {
      const cx = x0 + 0.8 + BAY * (i + 0.5), street = s === b.front, door = i === 4 || (!street && i === 1)
      if (door) {
        K.box(1.6, 2.4, 0.14, cx, base, out(0.06), '#5a3f2e'); K.box(0.08, 2.4, 0.16, cx, base, out(0.08), '#3e2c20')
        K.box(2.6, 0.16, 1.4, cx, base + 2.75, out(0.7), '#dcd7cc'); K.box(2.2, 0.36, 0.08, cx, base + 2.9, out(1.4), acc)
        K.box(2.4, 0.15, 1.5, cx, 0, out(0.75), '#a8a49a')
      } else if (street) {
        K.box(BAY - 0.45, 2.5, 0.1, cx, base + 0.15, out(0.06), '#2b3a44')        // 门面玻璃
        K.box(0.08, 2.5, 0.14, cx, base + 0.15, out(0.1), '#c8cbcc')
        K.box(BAY - 0.2, 0.62, 0.18, cx, base + 2.8, out(0.12), SIGNS[(i + b.hue * 3) % SIGNS.length])   // 招牌
      } else K.box(1.2, 0.8, 0.1, cx, base + 1.9, out(0.04), '#3d4549')
    }
  }
}

// ---------- 街道 ----------
function makeRoad() {
  return canvasTex(512, 512, g => {
    speckle(g, 512, 512, '#3b3e40', '30,30,32', '120,120,118', 16000, 5)
    g.fillStyle = 'rgba(236,232,220,0.85)'; for (let x = 0; x < 512; x += 128) g.fillRect(x, 252, 70, 8)   // 中心虚线
    g.fillStyle = 'rgba(236,232,220,0.7)'; g.fillRect(0, 22, 512, 6); g.fillRect(0, 484, 512, 6)
  })
}
function makeTiles(base = '#b9b4a8') {
  return canvasTex(256, 256, g => {
    speckle(g, 256, 256, base, '80,76,70', '230,226,214', 3500, 8)
    g.strokeStyle = 'rgba(70,66,60,0.35)'; g.lineWidth = 2; for (let i = 0; i <= 256; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(256, i); g.stroke() }
  })
}
function Strip({ x0, x1, z0, z1, y, map, rep, rough = 0.9, rot = false }: { x0: number; x1: number; z0: number; z1: number; y: number; map: THREE.Texture; rep: [number, number]; rough?: number; rot?: boolean }) {
  const t = useMemo(() => { const c = map.clone(); c.repeat.set(...rep); if (rot) { c.rotation = Math.PI / 2; c.center.set(0.5, 0.5) } c.needsUpdate = true; return c }, [map, rep[0], rep[1], rot])   // eslint-disable-line react-hooks/exhaustive-deps
  return <mesh rotation-x={-Math.PI / 2} position={[(x0 + x1) / 2, y, (z0 + z1) / 2]} receiveShadow><planeGeometry args={[x1 - x0, z1 - z0]} /><meshStandardMaterial map={t} roughness={rough} envMapIntensity={0.5} /></mesh>
}
function Streets() {
  const road = useMemo(makeRoad, []), tiles = useMemo(() => makeTiles(), []), plaza = useMemo(() => makeTiles('#c9c1b0'), [])
  const S = STREET, W = S.x1 - S.x0
  const curbs = useMemo(() => {
    const K = new Kit()
    K.box(W, 0.16, 0.22, 0, 0, S.z0, '#c8c3b6'); K.box(W, 0.16, 0.22, 0, 0, S.z1, '#c8c3b6')
    for (const ax of [...AVENUES, SOUTH_AVE]) { K.box(0.22, 0.16, 128, ax - 4.5, 0, 86, '#c8c3b6'); K.box(0.22, 0.16, 128, ax + 4.5, 0, 86, '#c8c3b6') }
    // 斑马线
    for (const ax of [...AVENUES, SOUTH_AVE]) for (let k = -4; k <= 4; k++) K.box(0.5, 0.02, 3.6, ax + k * 0.95, 0.04, S.z1 - 2.2, '#e8e4d8')
    return K.build()
  }, [W, S.z0, S.z1])
  return (
    <group>
      <Strip x0={S.x0} x1={S.x1} z0={S.z0} z1={S.z1} y={0.03} map={road} rep={[W / 20, 1]} />
      {AVENUES.map(ax => <Strip key={ax} x0={ax - 4.5} x1={ax + 4.5} z0={S.south} z1={150} y={0.025} map={road} rep={[6.4, 1]} rot />)}
      <Strip x0={SOUTH_AVE - 4.5} x1={SOUTH_AVE + 4.5} z0={S.south} z1={150} y={0.025} map={road} rep={[6.4, 1]} rot />
      <Strip x0={S.x0} x1={S.x1} z0={S.north - 6} z1={S.z0} y={0.06} map={tiles} rep={[W / 4, 3]} />
      <Strip x0={S.x0} x1={S.x1} z0={S.z1} z1={S.south + 5} y={0.06} map={tiles} rep={[W / 4, 2.75]} />
      {[...AVENUES, SOUTH_AVE].map(ax => <Strip key={ax} x0={ax - 7} x1={ax + 7} z0={S.south} z1={150} y={0.02} map={plaza} rep={[2.8, 25.6]} />)}
      <Strip x0={HOSPITAL.x - 20} x1={HOSPITAL.x + 18} z0={S.south + 5} z1={HOSPITAL.z} y={0.05} map={plaza} rep={[7.6, 11]} />
      <mesh geometry={curbs} receiveShadow><meshStandardMaterial vertexColors roughness={0.85} /></mesh>
    </group>
  )
}

// ---------- 其余的建筑 ----------
function buildSchool(K: Kit) {
  const [x0, x1, z0, z1] = SCHOOL, cx = (x0 + x1) / 2
  // 教学楼：四层，走廊朝南，红色的檐口和窗间墙
  const bx = cx, bz = z0 + 8, L = x1 - x0 - 2, H = 15
  K.box(L, 0.5, 11, bx, 0, bz, '#8c8a84'); K.box(L - 0.2, H, 10.6, bx, 0.5, bz, '#efe9dc')
  for (let f = 0; f < 4; f++) {
    const y = 0.5 + f * 3.6
    K.box(L + 0.4, 0.22, 2.2, bx, y + 3.4, bz + 6.2, '#e8e1d2'); K.box(L + 0.4, 1.0, 0.14, bx, y + 3.62, bz + 7.25, '#b44a3a')
    for (let i = 0; i < 7; i++) { const wx = bx - L / 2 + 1.8 + i * (L - 3.6) / 6; K.box(2.2, 1.6, 0.12, wx, y + 1.3, bz + 5.32, '#4d6470'); K.box(2.3, 0.08, 0.2, wx, y + 1.25, bz + 5.38, '#f0ebe0') }
  }
  K.box(L + 0.6, 0.8, 11.6, bx, H + 0.5, bz, '#b44a3a')
  // 操场、围栏、校门
  K.box(x1 - x0 - 2, 0.05, 11, cx, 0.02, z1 - 7.5, '#a44f3c')
  for (let x = x0; x <= x1; x += 2.4) if (Math.abs(x - (-16)) > 2.6) { K.box(0.12, 1.9, 0.12, x, 0, z1 - 0.6, '#30353a') }
  K.box(x1 - x0, 0.06, 0.06, cx, 1.7, z1 - 0.6, '#30353a'); K.box(x1 - x0, 0.06, 0.06, cx, 0.3, z1 - 0.6, '#30353a')
  for (const gx of [-19, -13]) K.box(0.8, 3, 0.8, gx, 0, z1 - 0.6, '#9e9a90')
  K.box(7, 0.7, 0.4, -16, 3, z1 - 0.6, '#b44a3a')
  K.cyl(0.07, 12, cx + 6, 0, z1 - 12, '#cfd2d4')
}
function buildMarket(K: Kit) {
  const [x0, x1, z0, z1] = MARKET, cx = (x0 + x1) / 2, L = x1 - x0
  K.box(L, 5.5, z1 - z0 - 5, cx, 0, (z0 + z1) / 2 - 2.5, '#d8d2c2')
  const roof = new THREE.CylinderGeometry(L / 2 + 0.4, L / 2 + 0.4, z1 - z0 - 4, 24, 1, false, -Math.PI / 2, Math.PI); roof.scale(1, 0.32, 1)
  K.geo(roof, '#6e7f88', [cx, 5.5, (z0 + z1) / 2 - 2.5], [Math.PI / 2, 0, Math.PI / 2])
  K.box(L - 4, 3.2, 0.1, cx, 0.2, z1 - 4.9, '#2e3b42')
  K.box(L - 2, 0.9, 0.3, cx, 4.3, z1 - 4.9, '#2f8a57')
  // 门前的棚子：钢架加红白条纹的篷布，下面几张摊位桌
  for (const px of [x0 + 0.6, x1 - 0.6]) for (const pz of [z1 - 4.6, z1 - 0.6]) K.cyl(0.06, 2.7, px, 0, pz, '#8a8f93', 8)
  for (let i = 0; i < 8; i++) K.geo(new THREE.BoxGeometry(L / 8, 0.05, 4.4), i % 2 ? '#f2efe8' : '#c8392d', [x0 + L / 16 + i * L / 8, 2.95, z1 - 2.6], [-0.12, 0, 0])
  for (const tx of [x0 + 3, cx, x1 - 3]) { K.box(2.4, 0.06, 1, tx, 0.85, z1 - 3.2, '#c9b28a'); for (const e of [-1, 1]) K.box(0.06, 0.85, 0.9, tx + e * 1.1, 0, z1 - 3.2, '#777'); for (let k = 0; k < 3; k++) K.box(0.6, 0.3, 0.4, tx - 0.7 + k * 0.7, 0.91, z1 - 3.2, ['#e0a33a', '#6aa84f', '#d1543b'][k]) }
}
function buildCorner(K: Kit) {
  const [x0, x1, z0, z1] = CORNER, cx = (x0 + x1) / 2
  K.box(x1 - x0, 0.12, z1 - z0, cx, 0, (z0 + z1) / 2, '#c2b9a6')
  for (const bx of [x0 + 2.5, x1 - 2.5]) { K.box(1.8, 0.08, 0.5, bx, 0.45, z1 - 3, '#8a5f3d'); K.box(1.8, 0.45, 0.08, bx, 0.5, z1 - 3.25, '#8a5f3d'); for (const e of [-1, 1]) K.box(0.08, 0.45, 0.45, bx + e * 0.8, 0, z1 - 3, '#333') }
  K.box(3.2, 2.8, 2.6, cx, 0, z0 + 2.5, '#c7d3cf'); K.box(3.6, 0.15, 3, cx, 2.8, z0 + 2.5, '#2f6b63')
  for (const [px, pz] of [[x0 + 1.5, z0 + 6], [x1 - 1.5, z0 + 6]]) { K.cyl(1.2, 0.45, px, 0, pz, '#9d9686', 18) }
}
function buildHospital(K: Kit) {
  const H = HOSPITAL, L = H.w, D = H.d, top = 0.6 + H.floors * 3.8
  K.box(L + 0.3, 0.6, D + 0.3, H.x, 0, H.z, '#8c8a84'); K.box(L, top - 0.6, D, H.x, 0.6, H.z, '#f1f2ef')
  // 每层一排窗：深蓝玻璃、白色窗框，窗间是竖向的白色装饰条
  for (let f = 1; f < H.floors; f++) for (const s of [-1, 1]) for (let x = H.x - L / 2 + 1.6; x < H.x + L / 2 - 1; x += 2.6) {
    const y = 0.6 + f * 3.8 + 0.8, zf = H.z + s * (D / 2 + 0.04)
    K.box(2.0, 2.1, 0.06, x, y, zf, '#e6e8e5'); K.box(1.8, 1.9, 0.08, x, y + 0.1, zf + s * 0.01, '#3e6a8c'); K.box(0.06, 1.9, 0.1, x, y + 0.1, zf + s * 0.02, '#e6e8e5')
    K.box(0.35, 3.8, 0.4, x + 1.3, 0.6 + f * 3.8, H.z + s * (D / 2 + 0.2), '#f6f6f3')
  }
  K.box(L + 0.1, 0.2, D + 0.1, H.x, 0.6 + 3.8, H.z, '#c8ccc9')
  K.box(L - 2, 2.6, 0.08, H.x, 0.8, H.z - D / 2 - 0.02, '#2e4452')
  K.box(L + 0.4, 0.8, D + 0.4, H.x, top, H.z, '#d9dcd8')
  // 门诊雨棚、救护车通道的斜坡
  const zf = H.z - D / 2
  K.box(14, 0.4, 6, H.x, 4, zf - 3, '#e8eae7'); for (const px of [-6.5, 6.5]) K.cyl(0.2, 4, H.x + px, 0, zf - 5.6, '#cfd3d4', 12)
  K.box(10, 0.15, 7, H.x, 0, zf - 3.5, '#a7a299')
  K.box(3.8, 3.8, 0.3, H.x, top + 1.2, zf + 0.4, '#f1f2ef'); K.box(3, 0.8, 0.35, H.x, top + 2.7, zf + 0.4, '#d6332b'); K.box(0.8, 3, 0.35, H.x, top + 1.6, zf + 0.4, '#d6332b')
}
function buildStation(K: Kit) {
  const { x, z } = STATION
  K.box(36, 0.3, 20, x, 0, z + 4, '#b8b2a5')
  K.box(30, 5, 7, x, 0.3, z + 11, '#dfe3e2'); K.box(28, 2.8, 0.12, x, 0.6, z + 7.44, '#2c3a43'); K.box(30.4, 0.8, 7.4, x, 5.3, z + 11, '#2a6f9a')
  K.box(32, 0.25, 9, x, 4.2, z + 3, '#e3e6e5'); for (let i = -3; i <= 3; i++) K.cyl(0.14, 4.2, x + i * 5, 0.3, z - 1, '#a9adb0', 10)
  for (let i = -2; i <= 2; i++) K.box(0.25, 0.12, 9, x + i * 6.4 + 3.2, 0.3, z - 2, '#f0ede4')
}
function buildVacc(K: Kit) {
  const { x, z } = VACC
  K.box(24, 0.12, 22, x, 0, z, '#c9c0ad')
  for (const bx of [x - 8, x - 3]) { K.box(1.8, 0.08, 0.5, bx, 0.45, z + 8, '#8a5f3d'); K.box(1.8, 0.45, 0.08, bx, 0.5, z + 8.25, '#8a5f3d'); for (const e of [-1, 1]) K.box(0.08, 0.45, 0.45, bx + e * 0.8, 0, z + 8, '#333') }
}

/** 停着的小汽车：车身、车窗、车轮 */
function carGeo(color: string) {
  const K = new Kit()
  K.box(4.3, 0.75, 1.8, 0, 0.3, 0, color); K.geo(new THREE.BoxGeometry(2.3, 0.62, 1.66), '#1c2328', [-0.15, 1.36, 0]); K.box(2.1, 0.06, 1.6, -0.15, 1.67, 0, color)
  for (const [x, zz] of [[-1.35, 0.86], [1.35, 0.86], [-1.35, -0.86], [1.35, -0.86]]) K.geo(new THREE.CylinderGeometry(0.33, 0.33, 0.24, 16), '#1a1a1a', [x, 0.33, zz], [Math.PI / 2, 0, 0])
  K.box(0.06, 0.18, 1.3, 2.16, 0.65, 0, '#f4f1e0'); K.box(0.06, 0.15, 1.4, -2.16, 0.7, 0, '#9a1f1a')
  return K.build()
}
function Cars() {
  const kinds = useMemo(() => ['#e8e8e4', '#2b3440', '#8c1f24', '#6f7a80', '#d9d3c4'].map(carGeo), [])
  const spots = useMemo(() => {
    const r = rng(31), out: { k: number; p: V3; ry: number }[] = []
    for (let x = STREET.x0 + 10; x < STREET.x1 - 10; x += 7 + r() * 9) { if (Math.abs(x + 30) < 12 || Math.abs(x) < 6 || AVENUES.some(a => Math.abs(x - a) < 8)) continue; out.push({ k: Math.floor(r() * 5), p: [x, 0.03, r() < 0.5 ? STREET.z0 + 1.3 : STREET.z1 - 1.3], ry: r() < 0.5 ? 0 : Math.PI }) }
    for (let i = 0; i < 6; i++) out.push({ k: i % 5, p: [STATION.x + 20 + i * 2.8, 0.3, STATION.z + 2], ry: Math.PI / 2 })
    return out
  }, [])
  return <>{spots.map((s, i) => <mesh key={i} geometry={kinds[s.k]} position={s.p} rotation-y={s.ry} castShadow receiveShadow><meshStandardMaterial vertexColors roughness={0.35} metalness={0.35} /></mesh>)}</>
}
/** 路灯：主街两侧每隔 22 m 一根 */
function Lamps() {
  const geo = useMemo(() => {
    const K = new Kit()
    for (let x = STREET.x0 + 6; x < STREET.x1; x += 22) for (const s of [-1, 1]) {
      if (s < 0 && x > -64 && x < 30) continue   // 第 1 课那一段不立路灯，免得挡住人
      const z = s < 0 ? STREET.z0 - 0.7 : STREET.z1 + 0.7
      K.cyl(0.09, 7, x, 0, z, '#5d6266', 10, 0.06); K.box(0.08, 0.08, 1.6, x, 6.9, z - s * 0.7, '#5d6266'); K.box(0.32, 0.14, 0.7, x, 6.8, z - s * 1.4, '#3f4447')
    }
    return K.build()
  }, [])
  return <mesh geometry={geo} castShadow><meshStandardMaterial vertexColors roughness={0.5} metalness={0.5} /></mesh>
}

/** 公交站的候车亭：放在第 1 课的第二处 */
function busShelter(K: Kit, x: number) {
  const z = 1.2
  for (const px of [-1.8, 1.8]) K.box(0.1, 2.5, 0.1, x + px, 0, z - 0.6, '#7d8488')
  K.box(4, 0.12, 1.8, x, 2.5, z, '#d9dcdc'); K.box(3.6, 2, 0.04, x, 0.4, z - 0.7, '#b7c9cf'); K.box(1.4, 2, 0.1, x - 1.2, 0.35, z - 0.68, '#2f6f9e')
  K.box(2.4, 0.08, 0.45, x + 0.4, 0.48, z - 0.4, '#8a5f3d'); K.cyl(0.05, 2.9, x + 2.4, 0, z + 0.4, '#5d6266'); K.box(0.6, 0.6, 0.05, x + 2.4, 2.4, z + 0.4, '#2f6f9e')
}

export function City() {
  const geo = useJob('city', function* () {
    const K = new Kit()
    for (const b of BLOCKS) { buildBlock(K, b); yield }
    buildSchool(K); buildMarket(K); buildCorner(K); yield
    buildHospital(K); buildStation(K); buildVacc(K); busShelter(K, -30); yield
    return K.build()
  }, 2)
  const streetTrees = useMemo(() => {
    const out: [number, number, number][] = [], r = rng(41)
    // 主街两侧：第 1 课那一段（单元门到街角小广场）不种，免得挡住镜头
    for (let x = STREET.x0 + 4; x < STREET.x1; x += 10) { if (x > -62 && x < 28) continue; out.push([x, STREET.z0 - 1.4, 6.5]); out.push([x + 5, STREET.z1 + 1.4, 6.5]) }
    for (const ax of [...AVENUES, SOUTH_AVE]) for (let z = 30; z < 146; z += 10) { if (ax === SOUTH_AVE && z > 92) continue; out.push([ax - 6, z, 6]); out.push([ax + 6, z, 6]) }
    for (let x = -150; x < 160; x += 9) out.push([x, -28, 7])
    // 小区里的树：楼和楼之间的空地
    for (let i = 0; i < 160; i++) {
      const x = -150 + r() * 300, z = 26 + r() * 100
      if (BLOCKS.some(b => Math.abs(x - b.x) < 13 && Math.abs(z - b.z) < 10) || [...AVENUES, SOUTH_AVE].some(a => Math.abs(x - a) < 9) || (Math.abs(x - HOSPITAL.x) < 22 && z > 46 && z < 95) || (Math.abs(x - VACC.x) < 15 && Math.abs(z - VACC.z) < 14) || (Math.abs(x - STATION.x) < 22 && z > 110)) continue
      out.push([x, z, 5 + r() * 4])
    }
    return out
  }, [])
  return (
    <group>
      <Streets />
      {geo && <mesh geometry={geo} castShadow receiveShadow><meshStandardMaterial vertexColors roughness={0.82} envMapIntensity={0.7} /></mesh>}
      <Lamps />
      <Cars />
      <Trees id="street" spots={streetTrees} cards={240} leaf={0.017} shadows />
    </group>
  )
}

/** 社区接种点的蓝棚子（城东小广场），带不锈钢腿和压脚 */
export function VaccTent({ at }: { at: V3 }) {
  return (
    <group position={at}>
      {[[-2.9, -2.9], [2.9, -2.9], [-2.9, 2.9], [2.9, 2.9]].map(([x, z], i) => <mesh key={i} position={[x, 1.35, z]} castShadow><cylinderGeometry args={[0.045, 0.045, 2.7, 10]} /><Metal kind="aluminum" grain="brushed" /></mesh>)}
      <mesh position={[0, 3.15, 0]} rotation-y={Math.PI / 4} castShadow><coneGeometry args={[4.15, 1.0, 4, 1, true]} /><meshStandardMaterial color="#2f62b5" roughness={0.7} side={THREE.DoubleSide} /></mesh>
      <mesh position={[0, 2.5, 0]} rotation-y={Math.PI / 4}><cylinderGeometry args={[4.15, 4.15, 0.3, 4, 1, true]} /><meshStandardMaterial color="#2a58a3" roughness={0.75} side={THREE.DoubleSide} /></mesh>
    </group>
  )
}
