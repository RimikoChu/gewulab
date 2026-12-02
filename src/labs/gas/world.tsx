// 气体和热力学定律实验室的大场景：一座室内潜水训练基地。
// 西端是一口 30 m 深的训练井，朝镜头的一半剖开（剖面上看得见井壁和地层）；井口四周是池边平台、扶手和吊机。
// 东边沿北墙一字排开五间屋子：气瓶间、设备检验间、充气站、减压舱室、高压气泵机房（东头是发动机和示功图屏）。
// 整个实验室只有这一个世界，换课时画布不重建，镜头沿池边平台飞过去。1 个单位 = 1 m。
import { useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { LabStage, Metal, Painted, makeStrata, mergeParts, useConcrete, useFaceGradient, useRipple, type Label, type Part } from '@/lab-kit'
import { BAY, BAY_D, CUT_X, HALL, SPOT, WELL, type Spot, type SpotKey, type V3 } from './layout'
import { benchTex, depthTex, floorTex, rep, signTex, tileTex, wallTex } from './mats'
import { Lamp, ScubaTank, paint } from './gear'
import { Crane, WellRig } from './station1'
import { BottleBath } from './station2'
import { Bench } from './station3'
import { FillPanel } from './station4'
import { Chamber } from './station5'
import { PumpRoom } from './station6'
import { EngineBay } from './station7'
import { Chiller } from './stationx'

export type Station = 'well' | 'bag' | 'bottle' | 'bench' | 'fill' | 'chamber' | 'pump' | 'engine' | 'chill'
/** 每一课交给世界的要求：主灯照哪、灯的颜色；哪一处的器材由这一课自己画（世界里就不画闲置的那一套） */
export interface Want { lamp: V3; cool: boolean; cur: Station | null }

/** 每一课用它交出机位、标签和自己的器材 */
export function Place({ at, spot, cur = null, labels, bloom = 0, children = null }: { at?: SpotKey; spot?: Spot; cur?: Station | null; labels: Label[]; bloom?: number; children?: ReactNode }) {
  const v = spot ?? SPOT[at ?? 'q']
  const want = useMemo<Want>(() => ({ lamp: v.target.toArray() as V3, cool: v.where === 'well', cur }), [v, cur])   // eslint-disable-line react-hooks/exhaustive-deps
  return <LabStage<Want> labels={labels} target={v.target} span={v.span} view={v.view} sky={false} backdrop={v.where === 'well' ? '#0d4256' : '#14181b'} studio env={0.55}
    sun={v.where === 'hall' ? 1.1 : 0.5} fog={v.where === 'well' ? [2.4, 12] : [30, 140]} bloom={bloom} world={want}>{children}</LabStage>
}

const box = (x: number, y0: number, z: number, w: number, h: number, d: number, c: string, r?: V3): Part => ({ p: [x, y0 + h / 2, z], s: [w, h, d], c, r })
const cyl = (x: number, y0: number, z: number, r: number, h: number, c: string, rot?: V3): Part => ({ p: [x, y0 + h / 2, z], s: [r, h, 0], c, cyl: true, r: rot })

const BOTTOM = WELL.water - WELL.depth          // 井底
const SECT = -34                                 // 剖面画到多深

/** 盒子，贴图按世界坐标铺（k 米一张） */
function slab(ax: number, bx: number, ay: number, by: number, az: number, bz: number, k = 2) {
  const g = new THREE.BoxGeometry(bx - ax, by - ay, bz - az); g.translate((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2)
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv
  for (let i = 0; i < p.count; i++) uv.setXY(i, (Math.abs(n.getX(i)) > 0.5 ? p.getZ(i) : p.getX(i)) / k, (Math.abs(n.getY(i)) > 0.5 ? p.getZ(i) : p.getY(i)) / k)
  return g
}

/** 训练井的内壁（朝镜头的一半已经剖掉）：浅蓝瓷砖，越往下越暗——水把光吃掉了 */
function wellGeo() {
  const r = WELL.r, h = WELL.depth + 0.4
  const g = new THREE.CylinderGeometry(r, r, h, 96, 120, true, Math.PI / 2, Math.PI)
  g.translate(WELL.x, BOTTOM + h / 2, WELL.z)
  const p = g.attributes.position, uv = g.attributes.uv, col = new Float32Array(p.count * 3), c = new THREE.Color(), deep = new THREE.Color('#0d3a4c'), top = new THREE.Color('#ffffff')
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), k = Math.min(1, Math.max(0, (WELL.water - y) / 26))
    c.copy(top).lerp(deep, Math.pow(k, 0.7)); col.set([c.r, c.g, c.b], i * 3)
    uv.setXY(i, uv.getX(i) * Math.PI * r, y)
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  return g
}
/** 平台地面（井口一带）：剖面以北的一块，中间挖掉井口的半圆 */
function deckGeo() {
  const R = WELL.r + WELL.wall, s = new THREE.Shape(), y0 = -WELL.z, y1 = -HALL.z0
  s.moveTo(HALL.x0, y0); s.lineTo(WELL.x - R, y0); s.absarc(WELL.x, y0, R, Math.PI, 0, true); s.lineTo(CUT_X, y0); s.lineTo(CUT_X, y1); s.lineTo(HALL.x0, y1); s.closePath()
  const g = new THREE.ShapeGeometry(s, 48); g.rotateX(-Math.PI / 2)
  const p = g.attributes.position, uv = g.attributes.uv
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 1.2, p.getZ(i) / 1.2)
  return g
}
/** 半圈弧形的条带（井口压顶、扶手、深度标线都用它）：半径 r0–r1，高度 y0–y1，只画背后的半圈 */
function arcBand(r0: number, r1: number, y0: number, y1: number, a0 = Math.PI / 2, a1 = Math.PI * 1.5) {
  const s = new THREE.Shape(), n = 64
  for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; if (i) s.lineTo(Math.sin(a) * r1, -Math.cos(a) * r1); else s.moveTo(Math.sin(a) * r1, -Math.cos(a) * r1) }
  for (let i = n; i >= 0; i--) { const a = a0 + (a1 - a0) * i / n; s.lineTo(Math.sin(a) * r0, -Math.cos(a) * r0) }
  const g = new THREE.ExtrudeGeometry(s, { depth: y1 - y0, bevelEnabled: false, curveSegments: 4 }); g.rotateX(-Math.PI / 2); g.translate(WELL.x, y0, WELL.z)
  return g
}

/** 场馆的结构：北墙上的钢柱、屋架、檩条、吊灯；屋子之间的隔墙和墙裙；井边的长凳、挂着的潜水装备、扶梯 */
function hallParts() {
  const steel: Part[] = [], paintP: Part[] = [], lamps: [number, number, number, number][] = []
  const H = HALL
  // 屋架：每 6 m 一榀，下弦、上弦和腹杆；北墙上的钢柱
  for (let x = H.x0 + 3; x <= H.x1 - 2; x += 6) {
    steel.push(box(x, H.h - 1.4, (H.z0 + H.z1) / 2, 0.2, 0.2, H.z1 - H.z0, '#3b4651'), box(x, H.h, (H.z0 + H.z1) / 2, 0.2, 0.2, H.z1 - H.z0, '#3b4651'))
    for (let k = 0; k < 12; k++) { const z = H.z0 + (k + 0.5) * (H.z1 - H.z0) / 12; steel.push(box(x, H.h - 0.7, z, 0.08, 2.0, 0.08, '#3b4651', [k % 2 ? 0.7 : -0.7, 0, 0])) }
    steel.push(box(x, 0, H.z0 + 0.25, 0.4, H.h, 0.4, '#46515c'), box(x, 0, H.z0 + 0.25, 0.6, 0.2, 0.6, '#6d7780'))
  }
  for (let k = 0; k <= 6; k++) steel.push(box((H.x0 + H.x1) / 2, H.h + 0.11, H.z0 + k * (H.z1 - H.z0) / 6, H.x1 - H.x0, 0.12, 0.1, '#3b4651'))
  // 吊灯：每间屋子两盏，井上一圈
  for (const b of Object.values(BAY)) { lamps.push([b.x - (b.x1 - b.x0) * 0.22, 4.6, -8.5, 1], [b.x + (b.x1 - b.x0) * 0.22, 4.6, -8.5, 1]) }
  for (const [x, z] of [[-20, -8], [-14, -9.5], [-8, -8], [-20, 2], [6, 2], [20, 2], [34, 2], [48, 2]]) lamps.push([x, 6.4, z, 1.6])
  // 隔墙：每间屋子东西两道，从北墙伸出来；顶上是玻璃隔断由场景另画
  const walls = new Set<number>(); Object.values(BAY).forEach(b => { walls.add(b.x0); walls.add(b.x1) })
  walls.forEach(x => { if (x < H.x1 - 0.1) { paintP.push(box(x, 0, H.z0 + BAY_D / 2, 0.16, 3.4, BAY_D, '#d6d9d6'), box(x, 0, H.z0 + BAY_D / 2, 0.18, 1.0, BAY_D + 0.02, '#3d5d78'), box(x, 3.4, H.z0 + BAY_D / 2, 0.22, 0.12, BAY_D + 0.04, '#9aa3ab')); paintP.push(box(x, 0, H.z0 + BAY_D + 0.04, 0.24, 3.45, 0.12, '#9aa3ab')) } })
  // 井边：北侧一排长凳，西墙上挂着的浮力背心和气瓶架
  for (const bx of [-21, -7]) { paintP.push(box(bx, 0.42, -10.4, 3.2, 0.06, 0.42, '#8a6a48')); for (const k of [-1.4, 0, 1.4]) steel.push(box(bx + k, 0, -10.4, 0.06, 0.42, 0.36, '#c9ced3')) }
  for (let i = 0; i < 5; i++) {
    const z = -9.6 + i * 1.3
    steel.push(box(H.x0 + 0.35, 1.7, z, 0.1, 0.06, 0.06, '#c9ced3'))
    paintP.push(box(H.x0 + 0.5, 0.9, z, 0.18, 0.75, 0.5, ['#1f3a56', '#2b2f33', '#1f3a56', '#3a3f45', '#1f3a56'][i]), box(H.x0 + 0.62, 1.05, z, 0.06, 0.3, 0.42, '#d6a43a'))
  }
  return { steel, paint: paintP, lamps }
}

/** 水里悬着的细小颗粒和从水面斜射下来的几道光：只在井里看得见 */
function Underwater() {
  const pts = useMemo(() => {
    const n = 5000, a = new Float32Array(n * 3); let s = 9
    const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296
    for (let i = 0; i < n; i++) { const r = Math.sqrt(rnd()) * (WELL.r - 0.2), t = Math.PI / 2 + rnd() * Math.PI; a.set([WELL.x + Math.sin(t) * r, WELL.water - rnd() * WELL.depth, WELL.z + Math.cos(t) * r], i * 3) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); return g
  }, [])
  const ref = useRef<THREE.Points>(null)
  useFrame(({ clock }) => { if (ref.current) ref.current.position.y = Math.sin(clock.elapsedTime / 4) * 0.05 })
  return <group>
    <points ref={ref} geometry={pts}><pointsMaterial color="#d6f3ff" size={0.012} sizeAttenuation transparent opacity={0.55} depthWrite={false} /></points>
    {[[-2.6, -2.7, 0.18], [0.4, -3.1, 0.12], [2.3, -2.4, 0.16]].map(([x, z, o], i) => <mesh key={i} position={[WELL.x + x, WELL.water - 9, WELL.z + z]} rotation-z={0.12 - i * 0.08}>
      <cylinderGeometry args={[0.25, 0.7, 18, 24, 1, true]} /><meshBasicMaterial color="#bfefff" transparent opacity={o * 0.25} depthWrite={false} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} />
    </mesh>)}
  </group>
}

/** 井壁上的东西：贴着后壁的一道爬梯（带扶手），一条深度刻度（每 1 m 一格、每 5 m 一个数），每 5 m 一对水下灯 */
function WallGear() {
  const R = WELL.r, at = (dx: number) => ({ x: WELL.x + dx, z: WELL.z - Math.sqrt(R * R - dx * dx), ry: -Math.asin(dx / R) })
  const geo = useMemo(() => {
    const L = at(1.05), parts: Part[] = []
    for (const o of [-0.22, 0.22]) parts.push(box(o, WELL.water - WELL.depth, 0.16, 0.05, WELL.depth + 1.4, 0.05, '#c9ced3'))
    for (let y = WELL.water - WELL.depth + 0.3; y < 1; y += 0.3) parts.push(box(0, y, 0.16, 0.44, 0.035, 0.035, '#c9ced3'))
    for (let y = WELL.water - WELL.depth + 1; y < 0; y += 1.5) for (const o of [-0.22, 0.22]) parts.push(box(o, y, 0.08, 0.04, 0.04, 0.16, '#9aa3ab'))
    const g = mergeParts(parts); g.rotateY(L.ry); g.translate(L.x, 0, L.z)
    const S = at(-0.95), ticks: Part[] = []
    for (let d = 0; d <= 30; d++) ticks.push(box(0.09, WELL.water - d - 0.02, 0.012, d % 5 ? 0.16 : 0.34, d % 5 ? 0.03 : 0.05, 0.01, d % 5 ? '#e8f4f6' : '#ffd24a'))
    ticks.push(box(0, WELL.water - 30.1, 0.008, 0.06, 30.1, 0.012, '#183447'))
    const t = mergeParts(ticks); t.rotateY(S.ry); t.translate(S.x, 0, S.z)
    return { ladder: g, ticks: t }
  }, [])   // eslint-disable-line react-hooks/exhaustive-deps
  const S = at(-0.95)
  return <group>
    <mesh geometry={geo.ladder} castShadow><Metal kind="stainless" grain="brushed" /></mesh>
    <mesh geometry={geo.ticks}><meshBasicMaterial vertexColors toneMapped={false} /></mesh>
    {[5, 10, 15, 20, 25, 30].map(d => <mesh key={d} position={[S.x + Math.cos(S.ry) * 0.5, WELL.water - d + 0.02, S.z - Math.sin(S.ry) * 0.5 + 0.02]} rotation-y={S.ry}><planeGeometry args={[0.36, 0.18]} /><meshBasicMaterial map={depthTex(`${d}`)} toneMapped={false} /></mesh>)}
    {[5, 15, 25].map(d => [-0.4, 0.5].map(dx => { const p = at(dx * 2.6); return <group key={`${d}${dx}`} position={[p.x, WELL.water - d + 0.6, p.z + 0.04]} rotation-y={p.ry}>
      <mesh rotation-x={Math.PI / 2}><cylinderGeometry args={[0.12, 0.12, 0.05, 24]} /><Metal kind="stainless" /></mesh>
      <mesh position-z={0.03}><circleGeometry args={[0.09, 24]} /><meshBasicMaterial color="#dff6ff" toneMapped={false} /></mesh>
    </group> }))}
  </group>
}

/** 主灯：跟着当前这一课走，从左前上方斜着打下来，主体亮、背景暗；在井里换成偏青的水下灯 */
function Key({ at, cool }: { at: V3; cool: boolean }) {
  const light = useRef<THREE.SpotLight>(null), fill = useRef<THREE.PointLight>(null), cur = useRef<V3>([...at])
  const aim = useMemo(() => new THREE.Object3D(), [])
  const col = useMemo(() => ({ warm: new THREE.Color('#fff1dc'), cool: new THREE.Color('#bfeaff') }), [])
  useFrame((_, d) => {
    const l = light.current; if (!l) return
    const dt = Math.min(d, 1 / 30), k = 1 - Math.exp(-dt / 0.35)
    for (let i = 0; i < 3; i++) cur.current[i] += (at[i] - cur.current[i]) * k
    const [x, y, z] = cur.current
    l.position.set(x - 1.6, y + 3.0, z + 2.6); aim.position.set(x, y, z); aim.updateMatrixWorld()
    l.color.lerp(cool ? col.cool : col.warm, k); l.intensity += ((cool ? 70 : 55) - l.intensity) * k
    fill.current?.position.set(x + 2.2, y + 1.2, z + 2.4)
  })
  return <>
    <primitive object={aim} />
    <spotLight ref={light} target={aim} angle={0.55} penumbra={0.8} intensity={50} distance={14} decay={1.6} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.01}>
      <perspectiveCamera attach="shadow-camera" args={[64, 1, 0.5, 14]} />
    </spotLight>
    <pointLight ref={fill} intensity={6} distance={7} decay={1.6} color="#cfe0ff" />
  </>
}

export function World({ lamp = SPOT.q.target.toArray() as V3, cool = false, cur = null }: Partial<Want>) {
  const [cd, cn, cr] = useConcrete(4, 4)
  const tex = useMemo(() => ({
    floor: rep(floorTex(), 1, 1), tile: tileTex(), wall: wallTex(), strata: (() => { const t = makeStrata(['#7d7568', '#6e6555', '#7a6a52', '#655a4a', '#5a5044', '#4e463c']); t.wrapT = THREE.RepeatWrapping; return t })(),
    signs: Object.fromEntries(Object.entries(BAY).map(([k, b]) => [k, signTex([b.name], '#20425f', '#eef3f6', 512, 112)])),
    hall: signTex(['潜水训练基地'], '#0f2638', '#ffcf5c', 768, 128), top: benchTex(),
    d: [10, 20, 30].map(n => depthTex(`${n} m`)),
  }), [])
  const water = useFaceGradient('70,170,200', 0.34)
  const ripple = useRipple(3, 0.02)
  const geo = useMemo(() => {
    const { steel, paint: pp, lamps } = hallParts(), H = HALL, R = WELL.r, W = WELL.wall
    // 剖面：井两侧的地层、井壁的断面、井底的底板
    const sect = new THREE.Shape(); sect.moveTo(H.x0, SECT); sect.lineTo(CUT_X, SECT); sect.lineTo(CUT_X, -0.3); sect.lineTo(WELL.x + R + W, -0.3); sect.lineTo(WELL.x + R + W, BOTTOM - 0.9); sect.lineTo(WELL.x - R - W, BOTTOM - 0.9); sect.lineTo(WELL.x - R - W, -0.3); sect.lineTo(H.x0, -0.3); sect.closePath()
    const front = new THREE.ShapeGeometry(sect); front.translate(0, 0, WELL.z + 0.002)
    const fu = front.attributes.uv, fp = front.attributes.position; for (let i = 0; i < fp.count; i++) fu.setXY(i, fp.getX(i) / 10, (fp.getY(i) - SECT) / (-SECT) * 3)
    const plane = (w: number, cx: number, cz: number, ry: number) => { const g = new THREE.PlaneGeometry(w, -SECT - 0.3); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 10, uv.getY(i) * 3); g.rotateY(ry); g.translate(cx, (SECT - 0.3) / 2, cz); return g }
    const side = mergeGeometries([plane(H.z1 - WELL.z, CUT_X, (H.z1 + WELL.z) / 2, Math.PI / 2), plane(H.x1 - CUT_X, (H.x1 + CUT_X) / 2, H.z1, 0), plane(H.z1 - H.z0, H.x1 + 0.3, (H.z1 + H.z0) / 2, Math.PI / 2), plane(WELL.z - H.z0, H.x0 - 0.3, (WELL.z + H.z0) / 2, -Math.PI / 2)])
    const wallSect = mergeGeometries([slab(WELL.x - R - W, WELL.x - R, BOTTOM - 0.9, -0.3, WELL.z - 0.02, WELL.z + 0.004, 1.5), slab(WELL.x + R, WELL.x + R + W, BOTTOM - 0.9, -0.3, WELL.z - 0.02, WELL.z + 0.004, 1.5), slab(WELL.x - R, WELL.x + R, BOTTOM - 0.9, BOTTOM, WELL.z - 0.02, WELL.z + 0.004, 1.5)])
    // 平台楼板的断面（剖面最上面一道 30 cm 的混凝土）
    const deckEdge = mergeGeometries([slab(H.x0, WELL.x - R - W, -0.3, 0, WELL.z - 0.02, WELL.z + 0.006, 1.5), slab(WELL.x + R + W, CUT_X, -0.3, 0, WELL.z - 0.02, WELL.z + 0.006, 1.5), slab(CUT_X - 0.006, CUT_X + 0.02, -0.3, 0, WELL.z, H.z1, 1.5), slab(CUT_X, H.x1 + 0.3, -0.3, 0, H.z1 - 0.02, H.z1 + 0.006, 1.5)])
    return {
      inner: wellGeo(), deck: deckGeo(), front, side, wallSect, deckEdge,
      coping: arcBand(R - 0.05, R + W + 0.25, -0.02, 0.12), lip: arcBand(R - 0.06, R + 0.12, 0.12, 0.14),
      stripes: mergeGeometries([10, 20, 30].map(d => arcBand(R - 0.012, R - 0.004, WELL.water - d - 0.12, WELL.water - d + 0.12))),
      rail: mergeGeometries([arcBand(R + 0.5, R + 0.56, 1.05, 1.1, Math.PI / 2 + 0.06, Math.PI - 0.3), arcBand(R + 0.5, R + 0.56, 1.05, 1.1, Math.PI + 0.3, Math.PI * 1.5 - 0.06), arcBand(R + 0.52, R + 0.54, 0.55, 0.58, Math.PI / 2 + 0.06, Math.PI - 0.3), arcBand(R + 0.52, R + 0.54, 0.55, 0.58, Math.PI + 0.3, Math.PI * 1.5 - 0.06)]),
      posts: mergeParts([Math.PI / 2 + 0.06, 1.9, 2.3, 2.6, Math.PI - 0.3, Math.PI + 0.3, 3.7, 4.0, 4.4, Math.PI * 1.5 - 0.06].map(a => cyl(WELL.x + Math.sin(a) * (R + 0.53), 0.12, WELL.z - Math.cos(a) * (R + 0.53), 0.025, 0.98, '#c9ced3'))),
      walls: mergeGeometries([slab(H.x0, H.x1, 0, H.h + 0.3, H.z0 - 0.3, H.z0), slab(H.x0 - 0.3, H.x0, 0, H.h + 0.3, H.z0, WELL.z), slab(H.x1, H.x1 + 0.3, 0, H.h + 0.3, H.z0, H.z1)]),
      steel: mergeParts(steel), paint: mergeParts(pp), lamps,
      ladder: mergeParts([...[-0.22, 0.22].map(o => box(0, -6, o, 0.05, 7.1, 0.05, '#c9ced3')), ...Array.from({ length: 20 }, (_, i) => box(0, -5.8 + i * 0.32, 0, 0.035, 0.035, 0.44, '#c9ced3'))]),
    }
  }, [])
  const R = WELL.r, sx = (a: number) => WELL.x + Math.sin(a) * (R - 0.25), sz = (a: number) => WELL.z - Math.cos(a) * (R - 0.25)
  return (
    <group>
      <hemisphereLight args={['#dfe8f0', '#5c6670', 0.42]} />
      <Key at={lamp} cool={cool} />
      {/* 地面：东边整块池边平台，西边井口一带（剖面以北） */}
      <mesh rotation-x={-Math.PI / 2} position={[(CUT_X + HALL.x1) / 2, 0, (HALL.z0 + HALL.z1) / 2]} receiveShadow><planeGeometry args={[HALL.x1 - CUT_X, HALL.z1 - HALL.z0]} /><meshStandardMaterial map={tex.floor} map-repeat={[(HALL.x1 - CUT_X) / 1.2, (HALL.z1 - HALL.z0) / 1.2]} roughness={0.85} /></mesh>
      <mesh geometry={geo.deck} receiveShadow><meshStandardMaterial map={tex.floor} roughness={0.85} /></mesh>
      {Object.values(BAY).map(b => <mesh key={b.x} rotation-x={-Math.PI / 2} position={[b.x, 0.003, HALL.z0 + BAY_D / 2]} receiveShadow><planeGeometry args={[b.x1 - b.x0 - 0.2, BAY_D]} /><meshStandardMaterial color="#5f6a70" roughness={0.55} metalness={0.05} /></mesh>)}
      {/* 剖面：地层、井壁、楼板 */}
      <mesh geometry={geo.front}><meshStandardMaterial map={tex.strata} color="#a39d92" roughness={0.95} /></mesh>
      <mesh geometry={geo.side}><meshStandardMaterial map={tex.strata} color="#a39d92" roughness={0.95} side={THREE.DoubleSide} /></mesh>
      <mesh geometry={geo.wallSect}><meshStandardMaterial map={cd} normalMap={cn} roughnessMap={cr} color="#b8b4aa" /></mesh>
      <mesh geometry={geo.deckEdge}><meshStandardMaterial map={cd} normalMap={cn} roughnessMap={cr} color="#c9c6bd" /></mesh>
      {/* 井的内壁、井底、深度标线和数字、水下灯、观察窗 */}
      <mesh geometry={geo.inner} receiveShadow><meshStandardMaterial map={tex.tile} vertexColors side={THREE.BackSide} roughness={0.25} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position={[WELL.x, BOTTOM + 0.01, WELL.z]}><circleGeometry args={[R, 64, 0, Math.PI]} /><meshStandardMaterial map={tex.tile} map-repeat={[8, 8]} color="#2f6f84" roughness={0.3} /></mesh>
      <mesh geometry={geo.stripes}><meshStandardMaterial color="#183447" roughness={0.3} /></mesh>
      {[10, 20, 30].map((d, i) => <group key={d}>
        <mesh position={[WELL.x + 1.6, WELL.water - d + 0.4, WELL.z - Math.sqrt(R * R - 2.56) + 0.03]} rotation-y={-Math.asin(1.6 / R)}><planeGeometry args={[0.9, 0.45]} /><meshStandardMaterial map={tex.d[i]} roughness={0.3} /></mesh>
        {[-0.75, 0.75].map(o => <group key={o} position={[sx(Math.PI + o), WELL.water - d + 1.6, sz(Math.PI + o) + 0.2]} rotation-y={-o}>
          <mesh><cylinderGeometry args={[0.16, 0.16, 0.06, 28]} /><Metal kind="stainless" /></mesh>
          <mesh rotation-x={Math.PI / 2} position-z={0.035}><circleGeometry args={[0.12, 28]} /><meshBasicMaterial color="#dff6ff" toneMapped={false} /></mesh>
        </group>)}
      </group>)}
      {[6, 16].map(d => <group key={d} position={[sx(Math.PI - 1.1), WELL.water - d, sz(Math.PI - 1.1) + 0.24]} rotation-y={1.1}>
        <mesh><torusGeometry args={[0.42, 0.06, 12, 48]} /><Metal kind="stainless" grain="brushed" /></mesh>
        <mesh position-z={-0.03}><circleGeometry args={[0.42, 48]} /><meshPhysicalMaterial color="#0b2532" roughness={0.05} clearcoat={1} /></mesh>
      </group>)}
      {/* 水：剖面上的一块（上亮下暗）和水面 */}
      <mesh position={[WELL.x, (WELL.water + BOTTOM) / 2, WELL.z + 0.01]} renderOrder={3}><planeGeometry args={[2 * R, WELL.water - BOTTOM]} />{cool ? <meshBasicMaterial color="#2a8fae" transparent opacity={0.05} depthWrite={false} /> : <meshBasicMaterial map={water} transparent depthWrite={false} />}</mesh>
      <mesh rotation-x={-Math.PI / 2} position={[WELL.x, WELL.water, WELL.z]} renderOrder={2}><circleGeometry args={[R, 64, 0, Math.PI]} /><meshPhysicalMaterial color="#2a8fae" transparent opacity={0.55} roughness={0.06} normalMap={ripple} clearcoat={1} envMapIntensity={1.4} depthWrite={false} side={THREE.DoubleSide} /></mesh>
      {/* 井口：压顶石、蓝色收边、扶手、扶梯 */}
      <mesh geometry={geo.coping} castShadow receiveShadow><meshStandardMaterial color="#e4e1d8" roughness={0.7} /></mesh>
      <mesh geometry={geo.lip}><meshStandardMaterial color="#2c6e93" roughness={0.4} /></mesh>
      <mesh geometry={geo.rail} castShadow><Metal kind="stainless" grain="brushed" /></mesh>
      <mesh geometry={geo.posts} castShadow><Metal kind="stainless" grain="brushed" /></mesh>
      <group position={[sx(Math.PI + 1.15), 0, sz(Math.PI + 1.15)]} rotation-y={-1.15}><mesh geometry={geo.ladder}><Metal kind="stainless" grain="brushed" /></mesh></group>
      <Crane />
      <Underwater />
      <WallGear />
      {/* 场馆：墙、屋架、屋顶、吊灯、标牌 */}
      <mesh geometry={geo.walls} receiveShadow><meshStandardMaterial map={tex.wall} roughness={0.9} /></mesh>
      <mesh position={[(HALL.x0 + HALL.x1) / 2, 0.6, HALL.z0 + 0.005]}><planeGeometry args={[HALL.x1 - HALL.x0, 1.2]} /><meshStandardMaterial color="#3d5d78" roughness={0.8} /></mesh>
      <mesh geometry={geo.steel} receiveShadow><Painted rough={0.45} metal={0.6} /></mesh>
      <mesh geometry={geo.paint} castShadow receiveShadow><Painted rough={0.7} metal={0.05} /></mesh>
      <mesh position={[(HALL.x0 + HALL.x1) / 2, HALL.h + 0.3, (HALL.z0 + HALL.z1) / 2]}><boxGeometry args={[HALL.x1 - HALL.x0 + 1, 0.2, HALL.z1 - HALL.z0 + 1]} /><meshStandardMaterial color="#2c333a" roughness={0.8} /></mesh>
      {geo.lamps.map(([x, y, z, w], i) => <group key={i} position={[x, y, z]}><Lamp w={w} d={0.32} /></group>)}
      {Object.entries(BAY).map(([k, b]) => <mesh key={k} position={[b.x, 3.9, HALL.z0 + 0.02]}><planeGeometry args={[b.name.length * 0.36 + 0.5, 0.42]} /><meshStandardMaterial map={tex.signs[k]} roughness={0.6} /></mesh>)}
      <mesh position={[-14, 6.2, HALL.z0 + 0.02]}><planeGeometry args={[6, 1]} /><meshStandardMaterial map={tex.hall} roughness={0.6} /></mesh>
      {/* 池边平台上的一排气瓶（随堂检测的近景） */}
      <group position={[-9.6, 0, -9.0]} rotation-y={0.4}>
        <mesh position={[0.9, 0.42, 0]} castShadow receiveShadow><boxGeometry args={[2.4, 0.05, 0.5]} />{paint('#36536f', 0.5)}</mesh>
        {[0, 1, 2, 3, 4].map(i => <group key={i} position={[i * 0.42, 0, i % 2 ? 0.04 : -0.04]}><ScubaTank color={['#e6e7e2', '#f2c230', '#e6e7e2', '#2f6db2', '#e6e7e2'][i]} /></group>)}
      </group>
      {/* 各处闲置的器材：这一课自己画的那一处不画 */}
      {cur !== 'bottle' && <BottleBath />}
      {cur !== 'bench' && <Bench />}
      {cur !== 'fill' && <FillPanel />}
      {cur !== 'chamber' && <Chamber />}
      {cur !== 'pump' && <PumpRoom />}
      {cur !== 'engine' && <EngineBay />}
      {cur !== 'chill' && <Chiller />}
      {cur !== 'well' && <WellRig depth={0} V={6} p={1} />}
    </group>
  )
}
