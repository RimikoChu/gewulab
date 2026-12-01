// 牛顿运动定律实验室的大场景：一座两层的物流分拣中心，钢结构大厂房，朝镜头的南墙整面剖开。
// 自西向东：收货月台、玻璃调试间（测试轨道）、一层主通道（搬运机器人）、北侧环线（牵引车）、夹层和滑槽、货梯井、主分拣线（皮带机）、
// 检测角（跌落试验机）、沿北墙的爬坡皮带、发货月台。北墙前是一排货架。整个实验室只有这一个世界，换课时画布不重建，镜头飞过去。
import { useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { LabStage, Metal, Painted, mergeParts, useConcrete, type Label, type Part } from '@/lab-kit'
import { AISLE, BELTP, CH, HALL, LIFTP, LOOP, MEZZ, ROOM, SPOT, TRK, type SpotKey, type StKey, type V3 } from './layout'
import { hazardTex, panelTex, rep, sign } from './mats'
import { IDLE } from './idle'

/** 每一课交给世界的要求：哪一处器材由这一课自己画（世界就不画它的静止样子） */
export interface Want { cur: StKey[]; at: V3; span: number }
export function Place({ at, cur = [], labels, children = null }: { at: SpotKey; cur?: StKey[]; labels: Label[]; children?: ReactNode }) {
  const v = SPOT[at]
  const want = useMemo<Want>(() => ({ cur, at: v.target.toArray() as V3, span: Math.max(...v.span) }), [cur.join(','), v])   // eslint-disable-line react-hooks/exhaustive-deps
  return <LabStage<Want> labels={labels} target={v.target} span={v.span} view={v.view} studio env={0.62} sun={at === 'q' ? 2.2 : 1.5}
    fog={at === 'q' ? [120, 600] : [60, 260]} world={want}>{children}</LabStage>
}

const box = (x: number, y0: number, z: number, w: number, h: number, d: number, c: string, r?: V3): Part => ({ p: [x, y0 + h / 2, z], s: [w, h, d], c, r })
const cyl = (x: number, y0: number, z: number, r: number, h: number, c: string, rot?: V3): Part => ({ p: [x, y0 + h / 2, z], s: [r, h, 0], c, cyl: true, r: rot })
const rnd = (() => { let s = 17; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296 })()

/** 厂房的钢结构：H 型钢柱、屋架、檩条、柱间支撑、吊灯；南面剖开处的柱子截在 1.2 m 高 */
function frameParts() {
  const S: Part[] = [], L: Part[] = [], D: Part[] = []
  const { x0, x1, z0, z1, h } = HALL, steel = '#59636e', lamp = '#fff7e6'
  for (let x = x0; x <= x1 + 0.1; x += 10) {
    // 北墙柱子（H 型钢：两块翼缘一块腹板）
    S.push(box(x, 0, z0 + 0.25, 0.4, h, 0.02, steel), box(x, 0, z0 + 0.45, 0.4, h, 0.02, steel), box(x, 0, z0 + 0.35, 0.02, h, 0.2, steel))
    S.push(box(x, 0, z0 + 0.35, 0.6, 0.05, 0.5, '#7b848c'))
    // 南面剖开：柱子齐地截断，只留柱脚，截面涂红
    S.push(box(x, 0, z1 - 0.25, 0.4, 0.3, 0.24, steel)); D.push(box(x, 0.3, z1 - 0.25, 0.42, 0.012, 0.26, '#c94a3a'))
    // 屋架：上弦带一点坡，下弦水平，中间斜腹杆
    const span = z1 - z0, n = 14
    S.push(box(x, h, (z0 + z1) / 2, 0.18, 0.2, span, steel))
    for (let k = 0; k < 2; k++) { const zz = k ? (z0 + z1) / 2 + span / 4 : (z0 + z1) / 2 - span / 4; S.push(box(x, h + 1.25, zz, 0.16, 0.18, span / 2 + 0.3, steel, [k ? 0.1 : -0.1, 0, 0])) }
    for (let k = 0; k < n; k++) { const zz = z0 + (k + 0.5) * span / n, top = h + 2.55 - Math.abs(zz - (z0 + z1) / 2) * 0.2; S.push(box(x, h, zz, 0.07, top - h, 0.07, steel, [k % 2 ? 0.45 : -0.45, 0, 0])) }
    // 吊灯：每榀屋架下挂一排工矿灯
    if (x < x1) for (let zz = z0 + 4; zz < z1 - 2; zz += 6.5) {
      if (Math.abs(x + 5 - LIFTP.x) < 3 && Math.abs(zz - LIFTP.z) < 3) continue   // 货梯井里不挂灯
      S.push(box(x + 5, h - 1.4, zz, 0.02, 1.4, 0.02, '#2a3036'))
      D.push(cyl(x + 5, h - 1.75, zz, 0.32, 0.35, '#3a4046')); L.push(cyl(x + 5, h - 1.78, zz, 0.27, 0.03, lamp))
    }
  }
  // 檩条
  for (let k = 0; k <= 10; k++) { const zz = z0 + k * (z1 - z0) / 10; S.push(box((x0 + x1) / 2, h + 2.6 - Math.abs(zz - (z0 + z1) / 2) * 0.2, zz, x1 - x0, 0.14, 0.1, '#4f5963')) }
  // 北墙下面一圈砌块墙裙、墙裙顶的压条；北墙柱间的 X 形支撑
  D.push(box((x0 + x1) / 2, 0, z0 + 0.06, x1 - x0, 1.2, 0.12, '#8d9096'), box((x0 + x1) / 2, 1.2, z0 + 0.13, x1 - x0, 0.06, 0.04, '#5c6168'))
  for (const x of [x0 + 20, x1 - 20]) for (const s of [-1, 1]) S.push(box(x + 5, 1.5, z0 + 0.5, 0.06, 13.4, 0.06, '#4f5963', [0, 0, s * 0.64]))
  // 南面剖开处地面上的一道墙基（截面涂红）
  D.push(box((x0 + x1) / 2, 0, z1 - 0.25, x1 - x0, 0.3, 0.3, '#878a8f'), box((x0 + x1) / 2, 0.3, z1 - 0.25, x1 - x0, 0.01, 0.3, '#b2493b'))
  return { S, L, D }
}

/** 北墙前的一排货架（橙色横梁、蓝色立柱），每格放托盘和纸箱、缠膜的货 */
function rackParts() {
  const P: Part[] = [], z = HALL.z0 + 2.0, d = 1.1
  for (let x = HALL.x0 + 2; x < 22; x += 2.8) {
    for (const s of [-1, 1]) for (const dz of [-1, 1]) P.push(box(x + s * 1.35, 0, z + dz * d / 2, 0.08, 7.2, 0.08, '#23446b'))
    for (const s of [-1, 1]) for (let y = 1.0; y < 7.2; y += 2.0) P.push(box(x + s * 1.35, y, z, 0.03, 0.03, d, '#23446b', [0.7, 0, 0]))
    for (let y = 1.6; y < 7; y += 1.8) for (const dz of [-1, 1]) P.push(box(x, y, z + dz * d / 2, 2.7, 0.12, 0.05, '#a8501c'))
    for (let lv = 0; lv < 4; lv++) {
      const y = lv === 0 ? 0 : 1.72 + (lv - 1) * 1.8
      for (const px of [-0.65, 0.65]) {
        if (rnd() < 0.12) continue
        P.push(box(x + px, y, z, 1.1, 0.14, 1.0, '#7d6448'))
        const kind = rnd(), hh = 0.6 + rnd() * 0.7
        if (kind < 0.35) P.push(box(x + px, y + 0.14, z, 1.05, hh, 0.95, '#8d8c84'))                                       // 缠膜的整托货
        else for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) for (let k = 0; k < (hh > 1 ? 3 : 2); k++) {
          const c = ['#8c6a46', '#86653f', '#90704b', '#8a6843'][Math.floor(rnd() * 4)]
          P.push(box(x + px - 0.26 + i * 0.52, y + 0.14 + k * 0.4, z - 0.23 + j * 0.46, 0.5, 0.39, 0.44, c))
        }
      }
    }
  }
  return P
}

/** 月台：西头收货、东头发货。卸货口（卷帘门开着）、门外的厢式货车车尾、笼车和托盘 */
function dockParts() {
  const P: Part[] = [], M: Part[] = []
  for (const zz of [-15, -8]) {
    // 西墙上的卸货口：门洞两边的门框、上方卷起来的卷帘箱、地面上的调节板
    P.push(box(HALL.x0 + 0.05, 0, zz - 1.6, 0.25, 3.6, 0.2, '#e0b23a'), box(HALL.x0 + 0.05, 0, zz + 1.6, 0.25, 3.6, 0.2, '#e0b23a'), box(HALL.x0 + 0.2, 3.4, zz, 0.6, 0.5, 3.4, '#9aa0a6'))
    P.push(box(HALL.x0 + 1.0, 0, zz, 2, 0.04, 3.0, '#4b5158'))
    // 门外的厢式货车：车厢、底盘、轮子
    P.push(box(HALL.x0 - 5.2, 1.25, zz, 9, 2.7, 2.5, '#eef0f1'), box(HALL.x0 - 5.2, 0.6, zz, 9, 0.65, 1.2, '#2a2d31'))
    for (const wx of [-1.6, -2.9]) for (const s of [-1, 1]) M.push(cyl(HALL.x0 + wx, 0, zz + s * 1.05, 0.5, 0.3, '#1a1c1e', [Math.PI / 2, 0, 0]))
    // 笼车和托盘
    P.push(box(HALL.x0 + 3.2, 0.1, zz + 2.4, 0.8, 1.6, 0.7, '#9aa2a8'), box(HALL.x0 + 4.2, 0, zz + 2.2, 1.2, 0.14, 1.0, '#b08a5a'), box(HALL.x0 + 4.2, 0.14, zz + 2.2, 1.1, 0.8, 0.95, '#c39563'))
  }
  // 东头的发货口和格口下的笼车
  for (const zz of [-16, -10]) P.push(box(HALL.x1 - 0.05, 0, zz - 1.6, 0.25, 3.6, 0.2, '#e0b23a'), box(HALL.x1 - 0.05, 0, zz + 1.6, 0.25, 3.6, 0.2, '#e0b23a'), box(HALL.x1 - 0.2, 3.4, zz, 0.6, 0.5, 3.4, '#9aa0a6'))
  for (let i = 0; i < 4; i++) P.push(box(BELTP.x0 + 7.2 + (i % 2) * 1.0, 0.12, BELTP.z - 2.6 - Math.floor(i / 2) * 1.0, 0.8, 1.55, 0.72, '#9aa2a8'))
  return { P, M }
}

/** 夹层：钢平台、立柱、楼梯、黄色护栏；平台上几托货和一台给滑槽上包的短皮带 */
function mezzParts() {
  const S: Part[] = [], Y: Part[] = [], P: Part[] = []
  const { x0, x1, z0, z1, y } = MEZZ
  P.push(box((x0 + x1) / 2, y - 0.25, (z0 + z1) / 2, x1 - x0, 0.25, z1 - z0, '#7a828a'))
  S.push(box((x0 + x1) / 2, y - 0.6, z1 - 0.1, x1 - x0, 0.35, 0.2, '#4b5560'), box((x0 + x1) / 2, y - 0.6, z0 + 0.1, x1 - x0, 0.35, 0.2, '#4b5560'))
  for (let x = x0 + 0.2; x <= x1; x += 4.2) for (const zz of [z0 + 0.2, z1 - 0.2]) S.push(box(x, 0, zz, 0.25, y - 0.25, 0.25, '#4b5560'), box(x, 0, zz, 0.45, 0.04, 0.45, '#6b737b'))
  // 护栏：南沿和西沿（西沿留出滑槽口）
  for (let x = x0; x <= x1; x += 1.3) Y.push(box(x, y, z1 - 0.05, 0.05, 1.1, 0.05, '#e2b52b'))
  Y.push(box((x0 + x1) / 2, y + 1.05, z1 - 0.05, x1 - x0, 0.05, 0.05, '#e2b52b'), box((x0 + x1) / 2, y + 0.55, z1 - 0.05, x1 - x0, 0.04, 0.04, '#e2b52b'), box((x0 + x1) / 2, y, z1 - 0.05, x1 - x0, 0.12, 0.02, '#e2b52b'))
  for (const [za, zb] of [[z0, CH.z - 0.8], [CH.z + 0.8, z1]]) {
    for (let zz = za; zz <= zb; zz += 1.3) Y.push(box(x0 + 0.05, y, zz, 0.05, 1.1, 0.05, '#e2b52b'))
    Y.push(box(x0 + 0.05, y + 1.05, (za + zb) / 2, 0.05, 0.05, zb - za, '#e2b52b'), box(x0 + 0.05, y + 0.55, (za + zb) / 2, 0.04, 0.04, zb - za, '#e2b52b'))
  }
  // 楼梯：从东头南侧往下
  for (let i = 0; i < 16; i++) S.push(box(x1 - 0.4 - i * 0.25, y - (i + 1) * 0.19, z0 - 0.6, 0.26, 0.04, 1.0, '#6b737b'))
  for (const s of [-1, 1]) S.push(box(x1 - 2.4, 1.5, z0 - 0.6 + s * 0.52, 4.3, 0.2, 0.05, '#4b5560', [0, 0, 0.65]))
  // 平台上的货
  for (let i = 0; i < 4; i++) { const x = x0 + 5 + i * 1.8, zz = z0 + 1.4; P.push(box(x, y, zz, 1.1, 0.14, 1.0, '#b08a5a'), box(x, y + 0.14, zz, 1.05, 0.9 + (i % 2) * 0.4, 0.95, i % 2 ? '#c9ccc7' : '#b98a57')) }
  // 滑槽口的上包短皮带
  S.push(box(x0 + 1.4, y, CH.z, 2.6, 0.55, 0.12, '#59636e'), box(x0 + 1.4, y + 0.55, CH.z, 2.6, 0.06, 0.75, '#2a2e31'))
  return { S, Y, P }
}

const hazard = (len: number) => rep(hazardTex(), len / 0.14, 1)
/** 玻璃调试间：铝合金框、玻璃墙、浅灰环氧地坪、墙上的白板、门边的牌子 */
function Room() {
  const { x0, x1, z0, z1 } = ROOM, H = 3.0
  const parts = useMemo(() => {
    const A: Part[] = [], W: Part[] = []
    // 北面和东西两面是玻璃墙的框，南面敞着（镜头这一侧）
    for (let x = x0; x <= x1 + 0.01; x += (x1 - x0) / 6) A.push(box(x, 0, z0, 0.06, H, 0.06, '#c9cdd1'))
    for (const x of [x0, x1]) for (let zz = z0; zz <= z1; zz += (z1 - z0) / 3) A.push(box(x, 0, zz, 0.06, H, 0.06, '#c9cdd1'))
    A.push(box((x0 + x1) / 2, H, z0, x1 - x0, 0.08, 0.08, '#c9cdd1'), box((x0 + x1) / 2, 0, z0, x1 - x0, 0.1, 0.08, '#c9cdd1'))
    for (const x of [x0, x1]) A.push(box(x, H, (z0 + z1) / 2, 0.08, 0.08, z1 - z0, '#c9cdd1'), box(x, 0, (z0 + z1) / 2, 0.08, 0.1, z1 - z0, '#c9cdd1'))
    // 北面是一道实墙（浅灰隔墙板），上半截是玻璃
    W.push(box((x0 + x1) / 2, 0, z0 - 0.04, x1 - x0, 1.9, 0.06, '#d9dcdf'), box((x0 + x1) / 2, 1.9, z0 - 0.01, x1 - x0, 0.05, 0.05, '#aab0b6'))
    for (let x = x0 + (x1 - x0) / 6; x < x1 - 0.1; x += (x1 - x0) / 6) W.push(box(x, 0, z0 + 0.0, 0.012, 1.9, 0.012, '#b7bcc1'))
    // 白板和墙边的工具柜
    W.push(box(x0 + 2.4, 1.0, z0 + 0.06, 2.4, 1.2, 0.03, '#f4f4f1'), box(x0 + 2.4, 0.95, z0 + 0.1, 2.3, 0.03, 0.08, '#9aa1a8'))
    W.push(box(x0 + 0.9, 0, z0 + 0.4, 1.2, 1.0, 0.6, '#c43a31'), box(x0 + 0.9, 1.0, z0 + 0.4, 1.24, 0.04, 0.64, '#5a5f66'))
    for (let i = 0; i < 4; i++) W.push(box(x0 + 0.9, 0.12 + i * 0.22, z0 + 0.705, 1.1, 0.18, 0.01, '#d24a40'))
    return { A: mergeParts(A), W: mergeParts(W) }
  }, [x0, x1, z0, z1])
  return <group>
    {/* 测试区：轨道下面一块深灰的橡胶地垫，四周贴黄黑警示胶带 */}
    <mesh rotation-x={-Math.PI / 2} position={[TRK.x0 + 1.6, 0.008, TRK.z]} receiveShadow><planeGeometry args={[4.6, 1.7]} /><meshStandardMaterial color="#3a4046" roughness={0.9} /></mesh>
    {[[TRK.x0 + 1.6, TRK.z - 1.0, 5.0, 0], [TRK.x0 + 1.6, TRK.z + 1.0, 5.0, 0], [TRK.x0 - 0.9, TRK.z, 2.0, 1], [TRK.x0 + 4.1, TRK.z, 2.0, 1]].map(([x, z, len, r], i) =>
      <mesh key={i} rotation={[-Math.PI / 2, 0, r * Math.PI / 2]} position={[x, 0.009, z]}><planeGeometry args={[len, 0.07]} /><meshStandardMaterial map={hazard(len)} roughness={0.6} /></mesh>)}
    <mesh rotation-x={-Math.PI / 2} position={[(x0 + x1) / 2, 0.004, (z0 + z1) / 2]} receiveShadow><planeGeometry args={[x1 - x0, z1 - z0]} /><meshStandardMaterial color="#9aa3a9" roughness={0.42} metalness={0.05} /></mesh>
    <mesh geometry={parts.A} castShadow><Painted rough={0.35} metal={0.6} /></mesh>
    <mesh geometry={parts.W} receiveShadow castShadow><Painted rough={0.5} metal={0.1} /></mesh>
    {/* 玻璃：北墙和两侧 */}
    {[[(x0 + x1) / 2, z0 + 0.0, x1 - x0, 0, 1], [x0, (z0 + z1) / 2, z1 - z0, Math.PI / 2], [x1, (z0 + z1) / 2, z1 - z0, Math.PI / 2]].map(([x, z, w, r], i) =>
      <mesh key={i} position={[x, H / 2 + 0.05, z]} rotation-y={r}><planeGeometry args={[w, H - 0.1]} /><meshPhysicalMaterial color="#cfe3ea" transparent opacity={0.13} roughness={0.05} metalness={0} depthWrite={false} side={THREE.DoubleSide} envMapIntensity={1.4} /></mesh>)}
    <mesh position={[x0 + 0.9, 2.65, z0 + 0.05]}><planeGeometry args={[1.4, 0.34]} /><meshStandardMaterial map={sign(['调试间'], '#1f5d8c', '#ffffff')} roughness={0.6} /></mesh>
  </group>
}

export function World({ cur = [], at = [0, 0, 0], span = 4 }: Partial<Want>) {
  const [cd, cn, cr] = useConcrete(30, 9)
  const geo = useMemo(() => {
    const f = frameParts(), d = dockParts(), m = mezzParts()
    return { steel: mergeParts([...f.S, ...m.S]), lamp: mergeParts(f.L), dark: mergeParts([...f.D, ...d.P, ...m.P]), rack: mergeParts(rackParts()), tyre: mergeParts(d.M), yellow: mergeParts(m.Y) }
  }, [])
  const wall = useMemo(() => { const p = panelTex(); return { x: [rep(p.map, 26, 3), rep(p.normal, 26, 3)], e: [rep(p.map, 7, 3), rep(p.normal, 7, 3)] } }, [])
  const W = HALL.x1 - HALL.x0, D = HALL.z1 - HALL.z0, cx = (HALL.x0 + HALL.x1) / 2, cz = (HALL.z0 + HALL.z1) / 2
  const lanes = useMemo(() => {
    // 地面上的标线：主通道两侧的黄线、北侧环线的黄线、皮带机和滑槽周围的警示区
    const P: Part[] = []
    const line = (xa: number, xb: number, z: number) => P.push(box((xa + xb) / 2, 0, z, xb - xa, 0.006, 0.1, '#e2b52b'))
    line(AISLE.x0 - 2, AISLE.x0 + 39, AISLE.z - 1.25); line(AISLE.x0 - 2, AISLE.x0 + 39, AISLE.z + 1.25)
    line(LOOP.x - 14, LOOP.x + 12, LOOP.z - 1.4); line(LOOP.x - 14, LOOP.x + 12, LOOP.z + 1.4)
    for (let x = AISLE.x0 + 2; x < AISLE.x0 + 39; x += 3) P.push(box(x, 0, AISLE.z, 1.4, 0.006, 0.1, '#e8e6df'))
    for (let i = 0; i <= 10; i++) { const x = AISLE.x0 + i * 4; P.push(box(x, 0, AISLE.z - 1.6, 0.08, 0.008, 0.5, '#f1efe8')) }
    return mergeParts(P)
  }, [])
  return (
    <group>
      <hemisphereLight args={['#dfe8f0', '#6b6157', 0.38]} />
      <Key at={at} span={span} />
      {/* 地面：厂房里是磨光的混凝土地坪，外面是深一点的场地 */}
      <mesh rotation-x={-Math.PI / 2} position={[cx, 0, cz]} receiveShadow><planeGeometry args={[W, D]} /><meshStandardMaterial map={cd} normalMap={cn} roughnessMap={cr} color="#c4c2ba" roughness={0.75} envMapIntensity={0.5} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position={[cx, -0.02, cz]} receiveShadow><planeGeometry args={[600, 400]} /><meshStandardMaterial color="#8b8e90" roughness={0.95} /></mesh>
      <mesh geometry={lanes} position-y={0.003} receiveShadow><Painted rough={0.6} metal={0} /></mesh>
      {/* 墙：北墙和东西两墙是压型钢板，北墙高处一排采光窗 */}
      <mesh position={[cx, HALL.h / 2 + 1.0, HALL.z0]}><planeGeometry args={[W, HALL.h + 2]} /><meshStandardMaterial map={wall.x[0]} normalMap={wall.x[1]} color="#9ea6ad" roughness={0.6} metalness={0.3} /></mesh>
      {[HALL.x0, HALL.x1].map((x, i) => <mesh key={x} position={[x, HALL.h / 2 + 1.0, cz]} rotation-y={i ? -Math.PI / 2 : Math.PI / 2}><planeGeometry args={[D, HALL.h + 2]} /><meshStandardMaterial map={wall.e[0]} normalMap={wall.e[1]} color="#9ea6ad" roughness={0.6} metalness={0.3} side={THREE.DoubleSide} /></mesh>)}
      {Array.from({ length: 16 }, (_, i) => <mesh key={i} position={[HALL.x0 + 4 + i * 6.2, 9.6, HALL.z0 + 0.03]}><planeGeometry args={[4.6, 1.3]} /><meshBasicMaterial color="#cfe0ee" toneMapped={false} /></mesh>)}
      {/* 屋面板（从下面看是深灰的） */}
      <mesh position={[cx, HALL.h + 2.75, cz]} rotation-x={Math.PI / 2}><planeGeometry args={[W, D]} /><meshStandardMaterial color="#4b525a" roughness={0.8} side={THREE.DoubleSide} /></mesh>
      <mesh geometry={geo.steel}><Painted rough={0.5} metal={0.4} /></mesh>
      <mesh geometry={geo.dark} receiveShadow><Painted rough={0.7} metal={0.1} /></mesh>
      <mesh geometry={geo.rack}><Painted rough={0.6} metal={0.15} /></mesh>
      <mesh geometry={geo.yellow} castShadow><Painted rough={0.4} metal={0.3} /></mesh>
      <mesh geometry={geo.tyre}><Painted rough={0.9} metal={0} /></mesh>
      <mesh geometry={geo.lamp}><meshBasicMaterial vertexColors toneMapped={false} /></mesh>
      <Room />
      {/* 各处的牌子 */}
      <mesh position={[MEZZ.x0 + 6, MEZZ.y + 1.6, MEZZ.z0 + 0.05]}><planeGeometry args={[3.2, 0.6]} /><meshStandardMaterial map={sign(['夹层 · 二层平台'], '#1f5d8c', '#ffffff')} roughness={0.6} /></mesh>
      <mesh position={[BELTP.x0 + 2.5, 3.6, HALL.z0 + 0.05]}><planeGeometry args={[3.2, 0.6]} /><meshStandardMaterial map={sign(['主分拣线'], '#1f5d8c', '#ffffff')} roughness={0.6} /></mesh>
      <mesh position={[HALL.x0 + 0.06, 4.6, -11.5]} rotation-y={Math.PI / 2}><planeGeometry args={[3.2, 0.6]} /><meshStandardMaterial map={sign(['收货月台'], '#1f5d8c', '#ffffff')} roughness={0.6} /></mesh>
      <mesh position={[HALL.x1 - 0.06, 4.6, -13]} rotation-y={-Math.PI / 2}><planeGeometry args={[3.2, 0.6]} /><meshStandardMaterial map={sign(['发货月台'], '#1f5d8c', '#ffffff')} roughness={0.6} /></mesh>
      {/* 不在这一课时，各处器材照常摆着 */}
      {(Object.keys(IDLE) as StKey[]).filter(k => !cur.includes(k)).map(k => <group key={k}>{IDLE[k]()}</group>)}
      {/* 测试轨道旁边：调试间里靠墙码着的配重箱 */}
      <group position={[TRK.x0 - 1.2, 0, TRK.z - 1.6]}><Metalrack /></group>
    </group>
  )
}

/** 调试间西北角的一只钢货架，上面放工具箱和备用的配重箱 */
function Metalrack() {
  return <group>
    {[-1, 1].flatMap(a => [-1, 1].map(b => <mesh key={`${a}${b}`} position={[a * 0.55, 0.9, b * 0.25]} castShadow><boxGeometry args={[0.04, 1.8, 0.04]} /><Metal kind="zinc" /></mesh>))}
    {[0.15, 0.85, 1.55].map(y => <mesh key={y} position={[0, y, 0]} castShadow receiveShadow><boxGeometry args={[1.14, 0.025, 0.54]} /><meshStandardMaterial color="#8a9198" metalness={0.5} roughness={0.5} /></mesh>)}
    <mesh position={[-0.2, 0.98, 0]} castShadow><boxGeometry args={[0.5, 0.24, 0.28]} /><meshPhysicalMaterial color="#c73a2c" roughness={0.4} clearcoat={0.4} /></mesh>
    <mesh position={[0.3, 1.6, 0]} castShadow><boxGeometry args={[0.36, 0.1, 0.3]} /><meshStandardMaterial color="#2c5d96" roughness={0.5} /></mesh>
  </group>
}

/** 跟着当前这一课走的主灯：从左前上方斜着打在这一课的器材上，主体亮、背景暗。距离按这一课的画面大小放远放近 */
function Key({ at, span }: { at: V3; span: number }) {
  const light = useRef<THREE.SpotLight>(null), cur = useRef<V3>([...at]), sp = useRef(span)
  const aim = useMemo(() => new THREE.Object3D(), [])
  useFrame((_, d) => {
    const l = light.current; if (!l) return
    const k = 1 - Math.exp(-Math.min(d, 1 / 30) / 0.5)
    for (let i = 0; i < 3; i++) cur.current[i] += (at[i] - cur.current[i]) * k
    sp.current += (span - sp.current) * k
    const r = Math.min(30, sp.current * 0.9 + 2.5), c = cur.current
    l.position.set(c[0] - r * 0.35, c[1] + r * 0.85, c[2] + r * 0.55); aim.position.set(c[0], c[1] * 0.5, c[2]); aim.updateMatrixWorld()
    l.distance = r * 3; l.intensity = 2.2 * r * r * 0.5 + 8
  })
  return <>
    <primitive object={aim} />
    <spotLight ref={light} target={aim} angle={0.55} penumbra={0.8} intensity={0} decay={1.6} color="#fff3e2" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0003} shadow-normalBias={0.02} />
  </>
}
