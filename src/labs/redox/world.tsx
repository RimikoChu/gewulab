// 氧化还原反应实验室的大场景：一座印制电路板厂。自西向东：化验室（一条长化验台、墙上的反应牌墙、东头的保洁间和小仓库）→
// 蚀刻车间（门脸朝镜头敞开，里面一台水平喷淋蚀刻机和看板台）→ 废液回收站（置换槽、再生塔、氯气钢瓶间、控制柜），一条管廊把三处连成回路。
// 整个实验室只有这一个世界，换课时画布不重建，镜头飞过去。画面里 1 m 画成 M 个单位。
import { useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBox } from '@react-three/drei'
import { LabStage, Metal, Painted, mergeParts, useConcrete, type Label, type Part } from '@/lab-kit'
import { benchTex, bottleLabel, epoxyTex, facadeTex, grassTex, makeBoard, makeSign, ribTex, rng, tileTex, wallTileTex } from './mats'
import { BOARD3, CAB, CYL, ControlCabinet, CylinderRoom, ETCH, EtchMachine, PipeLoop, ReplaceTank, RegenTower, Rotameter, SAMPLE, Scrubber, TANK, TOWER } from './plant'
import { SOL } from './parts'
import { TOP, u, type V3 } from './units'

/** 一块板，贴图按它在世界里的位置铺，k 是贴图一格多大 */
export function slab(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, k = 6) {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv
  for (let i = 0; i < p.count; i++) uv.setXY(i, Math.abs(n.getX(i)) > 0.5 ? p.getZ(i) / k : p.getX(i) / k, Math.abs(n.getY(i)) > 0.5 ? p.getZ(i) / k : p.getY(i) / k)
  return g
}

/** 化验室：x 范围、后墙和门脸的 z、层高；化验台的前后沿；器材摆在 z = BZ 这条线上 */
export const HALL = { x0: -172, x1: -60, z0: -18, z1: 4, h: 22 }
export const BENCH = { x0: -168, x1: -86, z0: -17.4, z1: -12.9 }
export const BZ = -15
/** 各处的中心（x）：牌墙（第 1 课）、试管架（第 4 课）、滴定台（第 5 课）、保洁间和仓库（拓展） */
export const ST = { l1: -150, l4: -126, l5: -106, x: -74 }
/** 反应牌墙：中心、宽、高（贴在后墙上） */
export const WALL1 = { x: ST.l1, y: TOP + 6.8, z: BENCH.z0 + 0.04, w: 17.6, h: 11.6 }
/** 蚀刻车间 */
export const SHOP = { x0: -54, x1: 6, z0: -24, z1: 8, h: u(5.5) }
/** 保洁间：拖把池、墙上的搁板；小仓库的货架；化验台最东头放维生素 C 的那支试管 */
export const MOP = { x: -79, z: HALL.z0 + 2.2 }
export const RACK = { x: -66.5, z: HALL.z0 + 2.4 }
export const VITC = { x: BENCH.x1 - 3.2, z: BZ + 1.2 }

export type Kind = 'lab' | 'shop' | 'out'
const spot = (x: number, y: number, z: number, w: number, h: number, view: [number, number], kind: Kind, fog: [number, number] = [160, 1400]) => ({ target: new THREE.Vector3(x, y, z), span: [w, h] as [number, number], view, kind, fog })
/** 各课的机位：每一处的远近和角度都不一样 */
export const SPOT = {
  l1a: spot(ST.l1 - 6.2, TOP + 0.3, BZ + 1.75, 1.15, 0.78, [-0.12, 0.24], 'lab'),
  l1: spot(WALL1.x + 0.25, WALL1.y + 0.1, WALL1.z, 15.3, 11.0, [0, 0.08], 'lab'),
  l1z: spot(WALL1.x + 2.85, WALL1.y + 1.7, WALL1.z, 11.4, 7.0, [0, 0.08], 'lab'),
  l2: spot(SAMPLE.x + 0.2, SAMPLE.top + 0.5, SAMPLE.z + 0.8, 2.6, 1.45, [0.16, 0.24], 'out'),
  l3: spot(ETCH.x - 0.6, ETCH.roll + 1.6, ETCH.z + 0.5, 17, 6.4, [0.0, 0.42], 'shop'),
  l3s: spot(BOARD3.x, BOARD3.screenY - 0.2, BOARD3.z, 8.2, 5.2, [0, 0.06], 'shop'),
  l4: spot(ST.l4 + 0.05, TOP + 0.8, BZ + 1.5, 2.35, 1.6, [0.06, 0.2], 'lab'),
  l5ax: spot(ST.l5 + 1.3, TOP + 1.4, BZ + 0.7, 1.7, 2.6, [-0.3, 0.08], 'lab'),
  l5: spot(ST.l5 - 0.15, TOP + 1.5, BZ + 0.8, 3.7, 3.0, [-0.12, 0.14], 'lab'),
  l6: spot(TANK.x + 6, 6.5, TANK.z, 30, 15, [0.08, 0.2], 'out'),
  l6t: spot(TOWER.x + 3, 25, TOWER.z, 26, 40, [-0.1, 0.12], 'out'),
  l6w: spot(38, 6, -14, 92, 34, [0.12, 0.32], 'out', [500, 2400]),
  l7: spot(CAB.x, CAB.screenY - 1.05, CAB.z + CAB.d / 2, 4.6, 4.6, [0, 0.05], 'out'),
  x1: spot(MOP.x, 3.75, HALL.z0 + 1.15, 3.1, 1.75, [0.05, 0.16], 'lab'),
  x2: spot(RACK.x, 5.0, RACK.z, 8.4, 5.0, [-0.12, 0.16], 'lab'),
  x3: spot(VITC.x + 0.3, TOP + 0.55, VITC.z, 1.7, 1.1, [0.1, 0.2], 'lab'),
  q: spot(30, 14, -14, 170, 56, [0.3, 0.2], 'out', [700, 2800]),
}
export type SpotKey = keyof typeof SPOT

/** 每一课交给世界的要求：室内灯跟到哪；蚀刻机、置换槽、再生塔、管道、控制柜现在的样子 */
export interface Want {
  x: number; kind: Kind
  sump?: string; spray?: boolean; etchBoard?: ReactNode
  tank?: { liquid: string; copper: number; stir: boolean; feed: boolean; basket: number }
  tower?: { k: number; gas: boolean }; flow?: number
  pipes?: { waste?: string; fe2?: string; fe3?: string }
  lamps?: boolean[]
}
/** 这一课的舞台：选一处机位。室内点亮工作灯、换成摄影棚式的环境光；室外是傍晚的斜阳 */
export function Place({ at, labels, children = null, want }: { at: SpotKey; labels: Label[]; children?: ReactNode; want?: Partial<Want> }) {
  const v = SPOT[at]
  const w = useMemo<Want>(() => ({ x: v.target.x, kind: v.kind, ...want }), [v, want])
  const indoor = v.kind !== 'out'
  return <LabStage<Want> labels={labels} target={v.target} span={v.span} view={v.view} sun={indoor ? 1.0 : 1.55} env={indoor ? 0.6 : 0.62} studio={indoor} fog={v.fog} bloom={0.45} world={w}>{children}</LabStage>
}

// ---------- 化验室 ----------
const PILLARS = [-168, -138, -116, -96, -84]
function hallParts() {
  const P: Part[] = [], H = HALL, B = BENCH
  for (const x of PILLARS) { P.push({ p: [x, H.h / 2, H.z0 + 0.7], s: [1.4, H.h, 1.4], c: '#e4e4df' }, { p: [x, 0.5, H.z0 + 0.7], s: [1.5, 1, 1.5], c: '#5b6063' }) }
  for (const x of [-170, -128, -86]) P.push({ p: [x, H.h / 2, H.z1 - 0.8], s: [1.6, H.h, 1.6], c: '#e4e4df' })
  P.push({ p: [(H.x0 + H.x1) / 2, H.h - 1.6, H.z1 - 0.8], s: [H.x1 - H.x0, 3.2, 1.6], c: '#d9d8d1' })
  // 化验台柜体：一扇扇柜门，每扇一只拉手；踢脚
  for (let x = B.x0; x < B.x1 - 0.1; x += 4.5) {
    const w = Math.min(4.3, B.x1 - x - 0.2)
    P.push({ p: [x + w / 2 + 0.1, (TOP - 0.4) / 2 + 0.3, B.z1 - 0.12], s: [w, TOP - 0.9, 0.2], c: '#d7dad8' })
    P.push({ p: [x + w / 2 + 0.1, TOP - 1.2, B.z1 + 0.04], s: [1.3, 0.16, 0.16], c: '#7b8085' })
  }
  P.push({ p: [(B.x0 + B.x1) / 2, 0.15, (B.z0 + B.z1) / 2], s: [B.x1 - B.x0, 0.3, B.z1 - B.z0 - 0.4], c: '#3d4146' })
  P.push({ p: [(B.x0 + B.x1) / 2, TOP + 0.12, B.z0 + 0.12], s: [B.x1 - B.x0, 0.24, 0.24], c: '#c9ccca' })
  for (const x of [ST.l1 - 9.5, ST.l4 - 5, ST.l4 + 6, ST.l5 + 6]) P.push({ p: [x, TOP + 1.1, B.z0 + 0.3], s: [0.9, 0.6, 0.12], c: '#e8e6df' })
  // 试管架和滴定台后墙上的试剂架
  for (const x of [ST.l4, ST.l5]) for (const y of [TOP + 5.4, TOP + 8.0]) P.push({ p: [x, y, H.z0 + 0.9], s: [9, 0.25, 1.6], c: '#b48a5a' })
  // 两格之间的水槽和鹅颈龙头
  for (const x of [ST.l4 + 10, -94]) { P.push({ p: [x, TOP + 0.01, (B.z0 + B.z1) / 2 - 0.8], s: [2.2, 0.06, 1.6], c: '#9aa0a4' }); P.push({ p: [x, TOP + 1.3, B.z0 + 0.4], s: [0.12, 2.6, 0.12], c: '#c6cbce', cyl: true }) }
  // 保洁间的隔墙（半高）和门框
  P.push({ p: [-84.3, 7, H.z0 + 4.5], s: [0.3, 14, 9], c: '#e9e9e4' })
  return P
}
/** 试剂架上的瓶子：棕色的、透明的 */
function bottles() {
  const gs: THREE.BufferGeometry[] = [], r = rng(17)
  for (const [x0, y, n] of [ST.l4, ST.l5].flatMap(x => [[x, TOP + 5.53, 8], [x, TOP + 8.13, 8]])) for (let i = 0; i < n; i++) {
    if (r() < 0.16) continue
    const rad = 0.24 + r() * 0.14, h = 0.9 + r() * 0.7, x = x0 - 3.8 + i * 1.05, z = HALL.z0 + 0.9 + (r() - 0.5) * 0.5
    const body = new THREE.CylinderGeometry(rad, rad, h, 14); body.translate(x, y + h / 2, z)
    const neck = new THREE.CylinderGeometry(rad * 0.45, rad * 0.55, h * 0.22, 12); neck.translate(x, y + h + h * 0.11, z)
    const cap = new THREE.CylinderGeometry(rad * 0.5, rad * 0.5, h * 0.12, 12); cap.translate(x, y + h * 1.28, z)
    const col = new THREE.Color(r() < 0.55 ? '#5a3214' : '#c7d6d8'), capC = new THREE.Color(r() < 0.5 ? '#1f2124' : '#d6d4cc')
    for (const [g, c] of [[body, col], [neck, col], [cap, capC]] as [THREE.BufferGeometry, THREE.Color][]) { const n2 = g.attributes.position.count, a = new Float32Array(n2 * 3); for (let k = 0; k < n2; k++) { a[k * 3] = c.r; a[k * 3 + 1] = c.g; a[k * 3 + 2] = c.b } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); gs.push(g.toNonIndexed()) }
  }
  return mergeGeometries(gs)
}
/** 反应牌墙的底板：一块浅灰的软木板，铝合金包边，四角螺钉 */
function CardWall() {
  const { x, y, z, w, h } = WALL1
  const cork = useMemo(() => {
    const { c, g } = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; return { c, g: c.getContext('2d')! } })(), r = rng(23)
    g.fillStyle = '#e9e7e1'; g.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '190,186,176' : '255,255,250'},0.35)`; g.fillRect(r() * 256, r() * 256, 1 + r() * 2, 1) }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 2.4); return t
  }, [])
  return <group position={[x, y, z]}>
    <RoundedBox args={[w, h, 0.16]} radius={0.05} position-z={0.08} receiveShadow castShadow><meshStandardMaterial map={cork} roughness={0.9} /></RoundedBox>
    {[[0, h / 2, w + 0.2, 0.22], [0, -h / 2, w + 0.2, 0.22], [w / 2, 0, 0.22, h], [-w / 2, 0, 0.22, h]].map(([a, b, ww, hh], i) => <mesh key={i} position={[a, b, 0.18]}><boxGeometry args={[ww, hh, 0.12]} /><Metal kind="aluminum" grain="brushed" /></mesh>)}
  </group>
}
/** 拖把池：一只水磨石的方池子，池沿宽，后面墙上贴瓷砖，一只水龙头；墙上一层搁板 */
function MopRoom() {
  const g = useMemo(() => {
    const P: Part[] = [], { x, z } = MOP, W = u(0.7), D = u(0.55), H = u(0.45), t = u(0.07)
    P.push({ p: [x, t / 2, z], s: [W, t, D], c: '#b9b5aa' })
    P.push({ p: [x, H / 2, z - D / 2 + t / 2], s: [W, H, t], c: '#bfbbb0' }, { p: [x, H / 2, z + D / 2 - t / 2], s: [W, H, t], c: '#bfbbb0' })
    P.push({ p: [x - W / 2 + t / 2, H / 2, z], s: [t, H, D], c: '#bfbbb0' }, { p: [x + W / 2 - t / 2, H / 2, z], s: [t, H, D], c: '#bfbbb0' })
    P.push({ p: [x, u(1.3), HALL.z0 + 0.35], s: [u(0.9), u(0.03), u(0.25)], c: '#d8d6cf' })
    return mergeParts(P)
  }, [])
  const tile = useMemo(() => { const t = wallTileTex().clone(); t.repeat.set(3, 4); t.needsUpdate = true; return t }, [])
  const sign = useMemo(() => makeSign(['保洁间'], '#2a6f9e', '#ffffff', 384, 120), [])
  return <group>
    <mesh geometry={g} castShadow receiveShadow><Painted rough={0.75} metal={0.05} /></mesh>
    <mesh position={[MOP.x, u(0.75), HALL.z0 + 0.03]}><planeGeometry args={[u(1.2), u(1.5)]} /><meshStandardMaterial map={tile} roughness={0.25} /></mesh>
    <mesh position={[-84.12, 15.3, HALL.z0 + 6]} rotation-y={Math.PI / 2}><planeGeometry args={[4, 1.25]} /><meshStandardMaterial map={sign} roughness={0.6} /></mesh>
  </group>
}
/** 小仓库的货架：三层的钢货架 */
function StoreRack() {
  const g = useMemo(() => {
    const P: Part[] = [], { x, z } = RACK, W = u(1.2), D = u(0.45)
    for (const a of [-1, 1]) for (const b of [-1, 1]) P.push({ p: [x + a * W / 2, u(0.9), z + b * D / 2], s: [u(0.05), u(1.8), u(0.05)], c: '#e07b2a' })
    for (const y of [u(0.12), u(0.75), u(1.38)]) P.push({ p: [x, y, z], s: [W + u(0.04), u(0.03), D + u(0.02)], c: '#9aa0a4' }, { p: [x, y - u(0.04), z + D / 2], s: [W, u(0.06), u(0.03)], c: '#e07b2a' })
    return mergeParts(P)
  }, [])
  const sign = useMemo(() => makeSign(['消毒剂仓库'], '#2a6f9e', '#ffffff', 384, 120), [])
  return <group>
    <mesh geometry={g} castShadow receiveShadow><Painted rough={0.5} metal={0.4} /></mesh>
    {[-0.4, 0, 0.4].map((dx, i) => <group key={i} position={[RACK.x + u(dx), u(0.765), RACK.z - u(0.04)]}>
      {i === 0 ? <>
        {/* 一只小钢瓶（氯气是气体，装在钢瓶里） */}
        <mesh position-y={u(0.21)} castShadow><capsuleGeometry args={[u(0.08), u(0.26), 8, 28]} /><meshPhysicalMaterial color="#7d8780" roughness={0.4} clearcoat={0.4} /></mesh>
        <mesh position-y={u(0.43)}><cylinderGeometry args={[u(0.025), u(0.03), u(0.06), 16]} /><Metal kind="brass" /></mesh>
      </> : <>
        <mesh position-y={u(0.22)} castShadow><cylinderGeometry args={[u(0.15), u(0.15), u(0.44), 28]} /><meshPhysicalMaterial color={i === 1 ? '#dfe9f2' : '#f0ede4'} roughness={0.45} clearcoat={0.3} /></mesh>
        <mesh position-y={u(0.46)}><cylinderGeometry args={[u(0.05), u(0.05), u(0.04), 16]} /><meshStandardMaterial color={i === 1 ? '#2f8f6b' : '#c2402c'} roughness={0.5} /></mesh>
        <mesh position-y={u(0.25)} rotation-y={0.1}><cylinderGeometry args={[u(0.151), u(0.151), u(0.16), 28, 1, true, -0.8, 1.6]} /><meshStandardMaterial map={bottleLabel(i === 1 ? '二氧化氯' : '次氯酸钠', i === 1 ? '#2f8f6b' : '#c2402c', '消毒剂')} roughness={0.6} side={THREE.DoubleSide} /></mesh>
      </>}
    </group>)}
    <mesh position={[RACK.x, u(2.05), HALL.z0 + 0.05]}><planeGeometry args={[4, 1.25]} /><meshStandardMaterial map={sign} roughness={0.6} /></mesh>
  </group>
}

// ---------- 蚀刻车间 ----------
/**
 * 门式钢架的厂房：后墙和两头山墙是压型钢板，屋面坡向前后，靠镜头一面敞开（只剩立柱和吊车梁）。
 * 里面：环氧地坪、黄色通道线，顶上一排条形灯，后墙边一摞覆铜板、一台烘干架，看板台在东头。
 */
function Workshop() {
  const S = SHOP, W = S.x1 - S.x0, D = S.z1 - S.z0
  const tex = useMemo(() => {
    const wall = ribTex([206, 210, 208]).clone(); wall.repeat.set(W / 3, 1); wall.needsUpdate = true
    const end = ribTex([206, 210, 208]).clone(); end.repeat.set(D / 3, 1); end.needsUpdate = true
    const floor = epoxyTex().clone(); floor.repeat.set(W / 12, D / 12); floor.needsUpdate = true
    return { wall, end, floor, name: makeSign(['蚀刻车间'], '#2a6f9e', '#ffffff', 512, 128), rules: makeBoard('蚀刻岗位', ['进车间穿防护服、戴手套和护目镜', '蚀刻液溅到皮肤立即冲洗', '换板时先停喷淋', '废液走回收管道，不随意排放']) }
  }, [W, D])
  const frame = useMemo(() => {
    const P: Part[] = []
    for (let x = S.x0; x <= S.x1 + 0.1; x += 10) {
      // 门脸一侧只在两头留立柱，中间整段敞开（一根大跨度的托梁）
      for (const z of [S.z0 + 0.4, S.z1 - 0.4]) if (z < S.z1 - 1 || x === S.x0 || x >= S.x1 - 0.1) P.push({ p: [x, S.h / 2, z], s: [0.6, S.h, 0.9], c: '#40607a' })
      P.push({ p: [x, S.h + 0.6, (S.z0 + S.z1) / 2], s: [0.6, 1.2, D], c: '#40607a' })
    }
    P.push({ p: [(S.x0 + S.x1) / 2, S.h - 1.5, S.z1 - 0.4], s: [W, 1.0, 0.7], c: '#40607a' })
    // 后墙边：一摞覆铜板（托盘上）、一台烘干架
    P.push({ p: [S.x0 + 8, 0.3, S.z0 + 3], s: [7, 0.6, 5], c: '#a07b4c' }, { p: [S.x0 + 8, 1.2, S.z0 + 3], s: [6, 1.2, 4.2], c: '#c38157' })
    for (let i = 0; i < 6; i++) P.push({ p: [S.x0 + 20 + i * 1.1, 4, S.z0 + 2.5], s: [0.1, 8, 4], c: '#b9bec2' })
    P.push({ p: [S.x0 + 22.75, 8.1, S.z0 + 2.5], s: [6.2, 0.2, 4.2], c: '#b9bec2' })
    // 黄色通道线
    P.push({ p: [(S.x0 + S.x1) / 2, 0.05, S.z1 - 3], s: [W - 2, 0.04, 0.35], c: '#e0b52a' })
    // 看板台：一张不锈钢桌，屏的立柱
    P.push({ p: [BOARD3.x, u(0.88), BOARD3.z], s: [u(1.4), u(0.04), u(0.7)], c: '#c9cdcf' })
    for (const a of [-1, 1]) for (const b of [-1, 1]) P.push({ p: [BOARD3.x + a * u(0.65), u(0.44), BOARD3.z + b * u(0.3)], s: [u(0.04), u(0.86), u(0.04)], c: '#b9bec2' })
    P.push({ p: [BOARD3.x, (u(0.9) + BOARD3.screenY) / 2, BOARD3.z - u(0.3)], s: [u(0.08), BOARD3.screenY - u(0.9), u(0.08)], c: '#8a9094' })
    return mergeParts(P)
  }, [S, W, D])
  return <group>
    <mesh geometry={useMemo(() => slab(S.x0, S.x1, 0, 0.1, S.z0, S.z1, 12), [S, W, D])} receiveShadow><meshStandardMaterial map={tex.floor} roughness={0.35} /></mesh>
    <mesh position={[(S.x0 + S.x1) / 2, S.h / 2, S.z0]} receiveShadow><planeGeometry args={[W, S.h]} /><meshStandardMaterial map={tex.wall} roughness={0.6} metalness={0.3} /></mesh>
    {[S.x0, S.x1].map((x, i) => <mesh key={i} position={[x, S.h / 2, (S.z0 + S.z1) / 2]} rotation-y={i ? -Math.PI / 2 : Math.PI / 2} receiveShadow><planeGeometry args={[D, S.h]} /><meshStandardMaterial map={tex.end} roughness={0.6} metalness={0.3} side={THREE.DoubleSide} /></mesh>)}
    {[-1, 1].map(s => <mesh key={s} position={[(S.x0 + S.x1) / 2, S.h + 1.2 + 0.6, (S.z0 + S.z1) / 2 + s * D / 4]} rotation-x={s * 0.08 - Math.PI / 2 * 0} castShadow><boxGeometry args={[W + 1, 0.25, D / 2 + 0.6]} /><meshStandardMaterial map={tex.wall} roughness={0.6} metalness={0.3} /></mesh>)}
    <mesh geometry={frame} castShadow receiveShadow><Painted rough={0.45} metal={0.3} /></mesh>
    {Array.from({ length: 6 }, (_, i) => <mesh key={i} position={[S.x0 + 5 + i * 10, S.h - 0.3, (S.z0 + S.z1) / 2 - 3]} rotation-x={Math.PI / 2}><planeGeometry args={[6, 0.6]} /><meshBasicMaterial color="#fff8ea" toneMapped={false} /></mesh>)}
    <mesh position={[(S.x0 + S.x1) / 2, S.h - 1.5, S.z1 - 0.02]}><planeGeometry args={[14, 3.5]} /><meshStandardMaterial map={tex.name} roughness={0.6} /></mesh>
    <mesh position={[S.x0 + 34, 9, S.z0 + 0.05]}><planeGeometry args={[4.2, 5.6]} /><meshStandardMaterial map={tex.rules} roughness={0.8} /></mesh>
  </group>
}

/** 远处的厂房和办公楼：几栋盒子形的楼，贴立面贴图 */
function Skyline() {
  const g = useMemo(() => {
    const r = rng(77), out: { p: V3; s: V3 }[] = []
    for (let i = 0; i < 9; i++) { const w = 30 + r() * 40, h = 20 + r() * 50; out.push({ p: [-220 + i * 52 + r() * 10, h / 2, -150 - r() * 60], s: [w, h, 24 + r() * 20] }) }
    return out
  }, [])
  const tex = useMemo(() => { const t = facadeTex().clone(); t.repeat.set(4, 3); t.needsUpdate = true; return t }, [])
  return <group>{g.map((b, i) => <mesh key={i} position={b.p} castShadow receiveShadow><boxGeometry args={b.s} /><meshStandardMaterial map={tex} roughness={0.85} /></mesh>)}</group>
}

/** 室内的工作灯：跟着当前这一课从前上方打下来，室外的课熄掉 */
function Key({ x, kind }: { x: number; kind: Kind }) {
  const light = useRef<THREE.SpotLight>(null), cur = useRef(x)
  const aim = useMemo(() => new THREE.Object3D(), [])
  useFrame((_, d) => {
    const l = light.current; if (!l) return
    const dt = Math.min(d, 1 / 30)
    cur.current += (x - cur.current) * (1 - Math.exp(-dt / 0.45))
    const shop = kind === 'shop'
    l.position.set(cur.current - 5, shop ? SHOP.h - 2 : HALL.h - 2, shop ? 26 : BZ + 14); aim.position.set(cur.current, shop ? 5 : TOP + 1, shop ? ETCH.z : BZ); aim.updateMatrixWorld()
    l.intensity += ((kind === 'out' ? 0 : shop ? 420 : 170) - l.intensity) * (1 - Math.exp(-dt / 0.3))
    l.distance = shop ? 120 : 60
  })
  return <>
    <primitive object={aim} />
    <spotLight ref={light} target={aim} angle={0.55} penumbra={0.9} intensity={0} distance={60} decay={1.6} color="#fff4e4" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.02} />
  </>
}

export function World({ x = ST.l1, kind = 'lab', sump = SOL.fe3, spray = false, etchBoard = null, tank, tower, flow = 0, pipes, lamps }: Partial<Want>) {
  const [cd, cn, cr] = useConcrete(30, 24)
  const tex = useMemo(() => {
    const grass = grassTex().clone(); grass.repeat.set(70, 70); grass.needsUpdate = true
    const tile = tileTex().clone(); tile.repeat.set(1, 1); tile.needsUpdate = true
    const splash = wallTileTex().clone(); splash.repeat.set((BENCH.x1 - BENCH.x0) / 0.6 / 4, 4.2 / 0.6 / 4); splash.needsUpdate = true
    return { grass, tile, splash, bench: benchTex(), name: makeSign(['质检化验室'], '#2a6f9e', '#ffffff', 768, 128), station: makeSign(['蚀刻液回收站'], '#2a6f9e', '#ffffff', 768, 128),
      rules: makeBoard('化验室规则', ['取用试剂戴好手套和护目镜', '氯水在通风处取用', '滴瓶的滴管不混用', '废液倒进指定的废液桶']) }
  }, [])
  const geo = useMemo(() => {
    const H = HALL
    return {
      hall: mergeParts(hallParts()), splash: new THREE.PlaneGeometry(BENCH.x1 - BENCH.x0, 4.2),
      floor: slab(H.x0, H.x1, 0, 0.12, H.z0, H.z1, 3.6), back: slab(H.x0, H.x1, 0, H.h, H.z0 - 0.6, H.z0, 12),
      ends: mergeGeometries([slab(H.x0 - 0.6, H.x0, 0, H.h, H.z0, H.z1, 12), slab(H.x1, H.x1 + 0.6, 0, H.h, H.z0, H.z1, 12)]), ceil: slab(H.x0, H.x1, H.h, H.h + 0.6, H.z0, H.z1, 12),
      top: slab(BENCH.x0, BENCH.x1, TOP - 0.3, TOP, BENCH.z0, BENCH.z1, 3), bottles: bottles(),
      upper: slab(H.x0 - 0.6, H.x1 + 0.6, H.h + 0.6, H.h + 20, H.z0 - 0.6, H.z1, 6),
    }
  }, [])
  const facade = useMemo(() => { const t = facadeTex().clone(); t.repeat.set((HALL.x1 - HALL.x0) / 18, 1.2); t.needsUpdate = true; return t }, [])
  const t6 = tank ?? { liquid: SOL.waste, copper: 0, stir: false, feed: false, basket: 0 }
  return (
    <group>
      <hemisphereLight args={['#dfe7f0', '#7d7466', kind === 'out' ? 0.3 : 0.5]} />
      <Key x={x} kind={kind} />
      {/* 地面：草地上铺一大片混凝土厂区，一条深色的厂内道路 */}
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.05, -60]} receiveShadow><planeGeometry args={[1800, 1400]} /><meshStandardMaterial map={tex.grass} roughness={1} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position={[-20, 0.01, -40]} receiveShadow><planeGeometry args={[340, 150]} /><meshStandardMaterial map={cd} normalMap={cn} roughnessMap={cr} color="#b8b6ad" /></mesh>
      <mesh rotation-x={-Math.PI / 2} position={[-20, 0.03, 24]} receiveShadow><planeGeometry args={[340, 12]} /><meshStandardMaterial color="#4a4d50" roughness={0.9} /></mesh>
      {[0, 1].map(i => <mesh key={i} rotation-x={-Math.PI / 2} position={[-20, 0.04, 18.4 + i * 11.2]}><planeGeometry args={[340, 0.5]} /><meshStandardMaterial color="#e9e6dc" roughness={0.8} /></mesh>)}
      <Skyline />
      {/* 化验室 */}
      <mesh geometry={geo.floor} receiveShadow><meshStandardMaterial map={tex.tile} roughness={0.35} /></mesh>
      <mesh geometry={geo.back} receiveShadow><meshStandardMaterial color="#eceeeb" roughness={0.9} /></mesh>
      <mesh position={[(HALL.x0 + HALL.x1) / 2, 3.2, HALL.z0 + 0.02]}><planeGeometry args={[HALL.x1 - HALL.x0, 6.4]} /><meshStandardMaterial color="#bccacd" roughness={0.7} /></mesh>
      <mesh geometry={geo.ends} receiveShadow><meshStandardMaterial color="#e6e6e1" roughness={0.9} /></mesh>
      <mesh geometry={geo.ceil}><meshStandardMaterial color="#dadad5" roughness={0.9} /></mesh>
      <mesh geometry={geo.upper} castShadow receiveShadow><meshStandardMaterial color="#e1dbcf" roughness={0.85} /></mesh>
      <mesh position={[(HALL.x0 + HALL.x1) / 2, HALL.h + 10.3, HALL.z1 + 0.02]}><planeGeometry args={[HALL.x1 - HALL.x0, 19.4]} /><meshStandardMaterial map={facade} roughness={0.8} /></mesh>
      {[ST.l1, ST.l4, ST.l5, ST.x, -140, -118].flatMap(cx => [-12, -4].map(cz => <mesh key={`${cx}${cz}`} position={[cx, HALL.h - 0.05, cz]} rotation-x={Math.PI / 2}><planeGeometry args={[7, 3.6]} /><meshBasicMaterial color="#fff8ea" toneMapped={false} /></mesh>))}
      <mesh geometry={geo.hall} castShadow receiveShadow><Painted rough={0.6} metal={0.1} /></mesh>
      <mesh geometry={geo.top} castShadow receiveShadow><meshPhysicalMaterial map={tex.bench} roughness={0.48} clearcoat={0.3} clearcoatRoughness={0.45} /></mesh>
      <mesh position={[(BENCH.x0 + BENCH.x1) / 2, TOP - 0.15, BENCH.z1]} rotation-z={Math.PI / 2} castShadow><cylinderGeometry args={[0.15, 0.15, BENCH.x1 - BENCH.x0, 16]} /><meshPhysicalMaterial color="#606a6e" roughness={0.4} clearcoat={0.4} /></mesh>
      <mesh geometry={geo.bottles} castShadow><meshPhysicalMaterial vertexColors roughness={0.15} clearcoat={1} transparent opacity={0.88} /></mesh>
      <mesh position={[(HALL.x0 + HALL.x1) / 2, HALL.h - 1.6, HALL.z1 + 0.02]}><planeGeometry args={[22, 2.4]} /><meshStandardMaterial map={tex.name} roughness={0.6} /></mesh>
      <mesh position={[ST.l4 + 6.4, TOP + 7.2, HALL.z0 + 0.05]}><planeGeometry args={[4.2, 5.6]} /><meshStandardMaterial map={tex.rules} roughness={0.8} /></mesh>
      <mesh geometry={geo.splash} position={[(BENCH.x0 + BENCH.x1) / 2, TOP + 0.9, BENCH.z0 + 0.02]} receiveShadow><meshStandardMaterial map={tex.splash} roughness={0.25} /></mesh>
      <CardWall />
      <MopRoom />
      <StoreRack />
      {/* 蚀刻车间 */}
      <Workshop />
      <EtchMachine sump={sump} run={spray}>{etchBoard}</EtchMachine>
      {/* 回收站：混凝土地坪、围堰；设备和管廊 */}
      <mesh position={[66, 0.06, -12]} receiveShadow><boxGeometry args={[100, 0.12, 40]} /><meshStandardMaterial color="#a9a79f" roughness={0.9} /></mesh>
      <mesh position={[66, 3, -32.2]} castShadow receiveShadow><boxGeometry args={[100, 6, 0.6]} /><meshStandardMaterial color="#c4c1b8" roughness={0.9} /></mesh>
      <mesh position={[52, 4.2, -31.85]}><planeGeometry args={[16, 2.6]} /><meshStandardMaterial map={tex.station} roughness={0.6} /></mesh>
      <ReplaceTank liquid={t6.liquid} copper={t6.copper} stir={t6.stir} feed={t6.feed} basket={t6.basket} />
      <SampleTable />
      <RegenTower k={tower?.k ?? 1} gas={tower?.gas ?? false} />
      <group position={[TOWER.x + u(1.6), 0, TOWER.z + u(0.9)]}><Rotameter q={flow} /></group>
      <CylinderRoom />
      <Scrubber at={[TOWER.x - u(2.4), 0, TOWER.z - u(1.2)]} />
      <ControlCabinet lamps={lamps} />
      <PipeLoop colors={pipes} />
      {/* 氯气：钢瓶间 → 流量计 → 塔底进口 */}
      <PipeChlorine />
    </group>
  )
}

/** 置换槽前面的取样台：一张不锈钢的小桌 */
function SampleTable() {
  const g = useMemo(() => {
    const P: Part[] = [], { x, z, top } = SAMPLE, W = u(1.1), D = u(0.6)
    for (const a of [-1, 1]) for (const b of [-1, 1]) P.push({ p: [x + a * (W / 2 - u(0.04)), top / 2, z + b * (D / 2 - u(0.04))], s: [u(0.04), top, u(0.04)], c: '#c4c8ca' })
    P.push({ p: [x, u(0.18), z], s: [W - u(0.08), u(0.02), D - u(0.08)], c: '#b9bec2' })
    return mergeParts(P)
  }, [])
  return <group>
    <mesh geometry={g} castShadow receiveShadow><Painted rough={0.35} metal={0.8} /></mesh>
    <RoundedBox args={[u(1.1), u(0.03), u(0.6)]} radius={u(0.008)} position={[SAMPLE.x, SAMPLE.top - u(0.015), SAMPLE.z]} castShadow receiveShadow><Metal kind="stainless" grain="brushed" rough={0.3} /></RoundedBox>
  </group>
}
/** 一根紫铜管：从钢瓶阀到流量计，再到塔底的进气口 */
function PipeChlorine() {
  const pts = useMemo(() => {
    const f: V3 = [TOWER.x + u(1.6), u(0.33), TOWER.z + u(0.9)]
    return { a: [[CYL.x + u(1.12), u(0.75), CYL.z - u(0.5)], [CYL.x + u(1.12), u(0.75), TOWER.z + u(0.9)], [f[0] + u(0.3), u(0.75), f[2]], [f[0], u(0.75), f[2]], [f[0], u(0.33), f[2]]] as V3[],
      b: [[f[0], u(0.77), f[2] + u(0.03)], [f[0], u(1.25), f[2] + u(0.03)], [TOWER.x + TOWER.r + u(0.5), u(1.25), TOWER.z - u(0.1)], [TOWER.x + TOWER.r + u(0.5), TOWER.skirt + u(0.3), TOWER.z - u(0.1)], [TOWER.x + TOWER.r + u(0.3), TOWER.skirt + u(0.3), TOWER.z - u(0.1)]] as V3[] }
  }, [])
  return <group>
    {[pts.a, pts.b].map((p, i) => <PipeLine key={i} pts={p} />)}
  </group>
}
function PipeLine({ pts }: { pts: V3[] }) {
  const geo = useMemo(() => { const path = new THREE.CurvePath<THREE.Vector3>(); for (let i = 1; i < pts.length; i++) path.add(new THREE.LineCurve3(new THREE.Vector3(...pts[i - 1]), new THREE.Vector3(...pts[i]))); return new THREE.TubeGeometry(path, pts.length * 12, u(0.014), 10, false) }, [pts])
  return <mesh geometry={geo} castShadow><Metal kind="copper" rough={0.35} /></mesh>
}
