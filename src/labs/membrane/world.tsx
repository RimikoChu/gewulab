// 物质进出细胞实验室的大场景：一间细胞生物学实验室，靠后墙一条长实验台，各课占一格（渗透装置、显微镜、梯度盘、铺展水槽、拓展的三样）；
// 实验室外很远的地方是“放大出来的世界”：一只正在融合的细胞（第 4 课），和一大片朝镜头剖开的细胞膜（第 4–7 课，从左到右依次是膜的成分、
// 被动运输、主动运输、胞吞胞吐）。整个实验室只有这一个世界，换课时画布不重建，镜头飞过去。实验室里 1 m 画成 M 个单位；放大的部分大小都是示意。
import { memo, useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { LabStage, Painted, lathe, mergeParts, type Label, type Part } from '@/lab-kit'
import { rng, useLazy, type V3 } from './kit'
import { MemWorld } from './mem'

export const M = 6, TOP = 0.85 * M      // 1 m 在画面里多长；实验台台面的高度
export const HALL = { x0: -54, x1: 56, z0: -18, z1: 12, h: 20 }
export const BENCH = { z0: -17.4, z1: -12.6 }
/** 器材摆在 z = BZ 这条线上 */
export const BZ = -15
/** 实验台上各格的中心（x） */
export const ST = { l1: -36, l2: -18, l3: 0, l4: 17, x: 35 }
/** 放大出来的世界：融合的细胞、细胞膜各自的原点 */
export const FUSE: V3 = [260, 0, 0], MEM: V3 = [420, 0, 0]

type Kind = 'lab' | 'cell'
const spot = (p: V3, w: number, h: number, view: [number, number], kind: Kind = 'lab', fog: [number, number] = [160, 1200]) => ({ target: new THREE.Vector3(...p), span: [w, h] as [number, number], view, kind, fog })
/** 各课的机位：每一处的远近和角度都不一样 */
export const SPOT = {
  osmo: spot([ST.l1 + 1.05, TOP + 1.2, BZ + 0.2], 3.0, 2.5, [-0.1, 0.1]),
  scope: spot([ST.l2 - 0.4, TOP + 3.0, BZ + 0.4], 7.6, 6.0, [0.1, 0.16]),
  cut: spot([ST.l2 + 0.9, TOP + 3.25, BZ + 0.6], 3.3, 2.1, [0.06, 0.32]),
  tray: spot([ST.l3, TOP + 1.2, BZ + 0.0], 3.4, 3.4, [-0.1, 0.36]),
  trough: spot([ST.l4 + 0.1, TOP + 0.2, BZ + 0.1], 1.9, 1.25, [0.6, 0.55]),
  fuse: spot([FUSE[0], FUSE[1], FUSE[2]], 11, 8.6, [-0.2, 0.18], 'cell', [60, 260]),
  memL: spot([MEM[0] - 15, MEM[1] + 0.3, MEM[2] - 2], 15, 9, [0.18, 0.5], 'cell', [40, 200]),
  memM: spot([MEM[0] - 3.4, MEM[1] + 0.5, MEM[2]], 16, 10, [-0.05, 0.08], 'cell', [40, 200]),
  memR: spot([MEM[0] + 9.4, MEM[1] - 2.6, MEM[2] - 0.5], 15, 10.5, [0.1, 0.05], 'cell', [40, 200]),
  memE: spot([MEM[0] + 21.5, MEM[1] - 3.3, MEM[2] - 1], 19, 13, [0.04, 0.06], 'cell', [50, 220]),
  rbc: spot([ST.x - 3.2, TOP + 0.55, BZ + 0.3], 4.3, 1.75, [-0.06, 0.1]),
  plant: spot([ST.x + 4.9, TOP + 0.95, BZ + 0.2], 4.2, 2.5, [0.12, 0.2]),
  quiz: spot([MEM[0] + 0, MEM[1] - 1.5, MEM[2] - 3], 36, 18, [0.36, 0.3], 'cell', [40, 260]),
}
export type SpotKey = keyof typeof SPOT

/** 每一课交给世界的要求：工作灯跟到哪；现在在实验室里还是放大的世界里 */
export interface Want { x: number; kind: Kind }

/** 这一课的舞台：选一处机位。实验室里点亮工作灯；放大的世界里是暗处的几盏柔光 */
export function Place({ at, labels, children = null, bloom }: { at: SpotKey; labels: Label[]; children?: ReactNode; bloom?: number }) {
  const v = SPOT[at]
  const want = useMemo<Want>(() => ({ x: v.target.x, kind: v.kind }), [v])
  const lab = v.kind === 'lab'
  return <LabStage<Want> labels={labels} target={v.target} span={v.span} view={v.view} studio sky={false} world={want} fog={v.fog} free={!lab}
    sun={lab ? 1.0 : 1.1} env={lab ? 0.62 : 0.55} bloom={bloom ?? (lab ? 0.3 : 0.55)} backdrop={lab ? '#10161a' : '#08161a'}>{children}</LabStage>
}

// ---------- 程序画的贴图 ----------
function canvasTex(S: number, draw: (g: CanvasRenderingContext2D, r: () => number) => void, seed = 5) {
  const c = document.createElement('canvas'); c.width = c.height = S; draw(c.getContext('2d')!, rng(seed))
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t
}
/** 地面：浅灰的水磨石砖 */
const floorTex = () => canvasTex(512, (g, r) => {
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const v = 170 + Math.floor(r() * 12); g.fillStyle = `rgb(${v},${v + 2},${v + 2})`; g.fillRect(i * 256, j * 256, 256, 256) }
  for (let i = 0; i < 7000; i++) { const k = r(); g.fillStyle = k < 0.4 ? `rgba(90,96,98,${0.2 + r() * 0.3})` : k < 0.8 ? `rgba(235,238,236,${0.2 + r() * 0.3})` : `rgba(150,120,90,${0.25})`; g.fillRect(r() * 512, r() * 512, 1 + r() * 3, 1 + r() * 3) }
  g.fillStyle = '#7b8284'; for (const k of [0, 256]) { g.fillRect(k, 0, 3, 512); g.fillRect(0, k, 512, 3) }
})
/** 实验台台面：深灰的环氧树脂板，带一点云纹 */
const benchTex = () => canvasTex(256, (g, r) => {
  g.fillStyle = '#353c40'; g.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 50; i++) { const x = r() * 256, y = r() * 256, R = 10 + r() * 40, q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, r() < 0.5 ? 'rgba(24,30,34,0.25)' : 'rgba(110,120,124,0.18)'); q.addColorStop(1, 'rgba(90,100,104,0)'); g.fillStyle = q; g.fillRect(x - R, y - R, R * 2, R * 2) }
  for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '20,24,28' : '140,148,152'},${0.12 + r() * 0.15})`; g.fillRect(r() * 256, r() * 256, 1, 1) }
}, 9)
/** 后墙下半截：白瓷砖 */
const tileTex = () => canvasTex(256, (g, r) => {
  g.fillStyle = '#9aa09e'; g.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 4; i++) for (let j = 0; j < 8; j++) { const v = 222 + Math.floor(r() * 12), q = g.createLinearGradient(i * 64, j * 32, i * 64 + 64, j * 32 + 32); q.addColorStop(0, `rgb(${v},${v + 2},${v + 1})`); q.addColorStop(1, `rgb(${v - 10},${v - 8},${v - 9})`); g.fillStyle = q; g.fillRect(i * 64 + 1.5, j * 32 + 1.5, 61, 29) }
}, 13)
/** 一块板，贴图按它在世界里的位置铺，k 是贴图一格多大 */
function slab(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, k = 6) {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv
  for (let i = 0; i < p.count; i++) uv.setXY(i, Math.abs(n.getX(i)) > 0.5 ? p.getZ(i) / k : p.getX(i) / k, Math.abs(n.getY(i)) > 0.5 ? p.getZ(i) / k : p.getY(i) / k)
  return g
}

// ---------- 实验室 ----------
const SHELF = { z: -17.0, y0: TOP + 0.9, y1: TOP + 1.9 }      // 台面后沿的试剂架：两层搁板
const CAB = { y0: TOP + 4.2, y1: TOP + 8.4, z: -16.6 }         // 墙上的吊柜
function hallParts() {
  const P: Part[] = [], H = HALL, B = BENCH, L = H.x1 - H.x0, cx = (H.x0 + H.x1) / 2
  // 实验台：一条长的柜体，柜门一扇扇，每扇一只拉手；踢脚深色
  for (let x = H.x0 + 2; x < H.x1 - 2; x += 4.5) {
    P.push({ p: [x + 2.25, (TOP - 0.4) / 2 + 0.3, B.z1 - 0.12], s: [4.34, TOP - 0.9, 0.2], c: '#d6dad7' })
    P.push({ p: [x + 2.25, TOP - 1.0, B.z1 + 0.04], s: [1.3, 0.12, 0.12], c: '#8a9095' })
  }
  P.push({ p: [cx, 0.15, (B.z0 + B.z1) / 2], s: [L - 4, 0.3, B.z1 - B.z0 - 0.4], c: '#3a3f44' })
  // 台面后沿的试剂架：立柱、两层搁板
  for (let x = H.x0 + 3; x <= H.x1 - 3; x += 9) P.push({ p: [x, (TOP + SHELF.y1 + 0.1) / 2, SHELF.z], s: [0.12, SHELF.y1 + 0.1 - TOP, 0.12], c: '#9ba2a6' })
  for (const y of [SHELF.y0, SHELF.y1]) P.push({ p: [cx, y, SHELF.z], s: [L - 6, 0.08, 0.95], c: '#c7cbc8' })
  // 墙上的吊柜：柜体、柜门的框、拉手
  P.push({ p: [cx, (CAB.y0 + CAB.y1) / 2, -17.4], s: [L - 6, CAB.y1 - CAB.y0, 1.2], c: '#dfe1dc' })
  for (let x = H.x0 + 3; x < H.x1 - 3; x += 5) {
    for (const [dx, w] of [[0.12, 0.14], [4.88, 0.14]] as const) P.push({ p: [x + dx, (CAB.y0 + CAB.y1) / 2, CAB.z + 0.12], s: [w, CAB.y1 - CAB.y0 - 0.2, 0.1], c: '#c4c7c2' })
    P.push({ p: [x + 2.5, CAB.y0 + 0.15, CAB.z + 0.12], s: [4.8, 0.14, 0.1], c: '#c4c7c2' }, { p: [x + 2.5, CAB.y1 - 0.15, CAB.z + 0.12], s: [4.8, 0.14, 0.1], c: '#c4c7c2' })
    P.push({ p: [x + 4.6, CAB.y0 + 0.6, CAB.z + 0.2], s: [0.08, 0.6, 0.08], c: '#7d8388' })
  }
  // 设备带上的插座
  for (const x of Object.values(ST)) for (const s of [-1, 1]) P.push({ p: [x + s * 6.6, TOP + 0.55, H.z0 + 0.12], s: [0.7, 0.45, 0.1], c: '#ecebe4' })
  // 吊柜上方的墙
  P.push({ p: [cx, (CAB.y1 + H.h) / 2, H.z0 - 0.2], s: [L, H.h - CAB.y1, 0.4], c: '#d4d5cf' })
  return P
}
/** 试剂架上、吊柜里的一排排瓶子：棕色、白色的试剂瓶和几只锥形瓶。合成一个模型 */
function bottlesGeo() {
  const r = rng(17), gs: THREE.BufferGeometry[] = [], col = new THREE.Color()
  const bottle = lathe([[0, 0], [0.045, 0], [0.05, 0.01], [0.05, 0.16], [0.036, 0.2], [0.02, 0.215], [0.02, 0.25], [0, 0.25]].map(([a, b]) => [a * M, b * M] as [number, number]), { segs: 20 })
  const flask = lathe([[0, 0], [0.06, 0], [0.064, 0.008], [0.02, 0.15], [0.02, 0.2], [0, 0.2]].map(([a, b]) => [a * M, b * M] as [number, number]), { segs: 20 })
  const put = (g: THREE.BufferGeometry, x: number, y: number, z: number, s: number, c: string) => {
    const k = g.clone(); k.scale(s, s, s); k.translate(x, y, z); col.set(c)
    const n = k.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([col.r, col.g, col.b], i * 3)
    k.setAttribute('color', new THREE.BufferAttribute(a, 3)); gs.push(k)
  }
  const COLORS = ['#5a3518', '#6a3c16', '#b9b6ac', '#a9a69c', '#4b2a14', '#9fb0ae']
  for (const [y, z] of [[SHELF.y0 + 0.04, SHELF.z], [SHELF.y1 + 0.04, SHELF.z], [CAB.y0 + 0.2, -17.3], [CAB.y0 + 2.2, -17.3]] as const)
    for (let x = HALL.x0 + 4; x < HALL.x1 - 4; x += 0.42 + r() * 0.5) {
      if (Object.values(ST).some(s => Math.abs(x - s) < 2.6) && y < TOP + 3) continue   // 各课器材正后方空出来，画面才干净
      if (r() < 0.2) continue
      r() < 0.18 ? put(flask, x, y, z + (r() - 0.5) * 0.3, 0.8 + r() * 0.4, '#a9bab8') : put(bottle, x, y, z + (r() - 0.5) * 0.3, 0.7 + r() * 0.5, COLORS[Math.floor(r() * COLORS.length)])
    }
  return mergeGeometries(gs.map(g => g.toNonIndexed()))
}
/** 室内的工作灯：跟着当前这一课从前上方打下来；去了放大的世界就熄掉 */
function Key({ x, kind }: { x: number; kind: Kind }) {
  const light = useRef<THREE.SpotLight>(null), cur = useRef(x)
  const aim = useMemo(() => new THREE.Object3D(), [])
  useFrame((_, d) => {
    const l = light.current; if (!l) return
    const dt = Math.min(d, 1 / 30)
    if (kind === 'lab') cur.current += (x - cur.current) * (1 - Math.exp(-dt / 0.45))
    l.position.set(cur.current - 5, HALL.h - 2, BZ + 15); aim.position.set(cur.current, TOP + 1, BZ); aim.updateMatrixWorld()
    l.intensity += ((kind === 'lab' ? 190 : 0) - l.intensity) * (1 - Math.exp(-dt / 0.3))
  })
  return <>
    <primitive object={aim} />
    <spotLight ref={light} target={aim} angle={0.5} penumbra={0.9} intensity={0} distance={60} decay={1.6} color="#fff4e4" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.02} />
  </>
}
function Hall() {
  const H = HALL, B = BENCH
  const parts = useLazy('mb-hall', () => mergeParts(hallParts())), bottles = useLazy('mb-bottles', bottlesGeo)
  const floorT = useLazy('mb-tex-floor', floorTex), benchT = useLazy('mb-tex-bench', benchTex), tileT = useLazy('mb-tex-tile', tileTex)
  const floor = useMemo(() => slab(H.x0 - 20, H.x1 + 20, -0.4, 0, -40, H.z1 + 40, 7.2), [H])
  const top = useMemo(() => slab(H.x0 + 1.6, H.x1 - 1.6, TOP - 0.24, TOP, B.z0, B.z1 + 0.25, 3), [H, B])
  const wall = useMemo(() => slab(H.x0, H.x1, 0, CAB.y1, H.z0 - 0.5, H.z0, 1.6), [H])
  return <group>
    <mesh geometry={floor} receiveShadow><meshStandardMaterial key={floorT ? 1 : 0} map={floorT} color={floorT ? '#ffffff' : '#b4b9b9'} roughness={0.38} metalness={0.05} /></mesh>
    {parts && <mesh geometry={parts} castShadow receiveShadow><Painted rough={0.55} metal={0.1} /></mesh>}
    <mesh geometry={top} receiveShadow castShadow><meshStandardMaterial key={benchT ? 1 : 0} map={benchT} color={benchT ? '#ffffff' : '#353c40'} roughness={0.42} /></mesh>
    <mesh geometry={wall} receiveShadow><meshStandardMaterial key={tileT ? 1 : 0} map={tileT} color={tileT ? '#ffffff' : '#d8dad6'} roughness={0.25} /></mesh>
    {bottles && <mesh geometry={bottles} castShadow><meshPhysicalMaterial vertexColors roughness={0.15} clearcoat={0.8} transparent opacity={0.85} /></mesh>}
    {/* 吊柜的玻璃门 */}
    <mesh position={[(H.x0 + H.x1) / 2, (CAB.y0 + CAB.y1) / 2, CAB.z + 0.18]}><planeGeometry args={[H.x1 - H.x0 - 6, CAB.y1 - CAB.y0 - 0.2]} /><meshPhysicalMaterial color="#b4cdd0" transparent opacity={0.16} roughness={0.03} clearcoat={1} envMapIntensity={1.6} depthWrite={false} /></mesh>
    {/* 天花板上的一排灯带（只当远处的亮点） */}
    {[-40, -20, 0, 20, 40].map(x => <mesh key={x} position={[x, H.h - 0.1, -4]} rotation-x={Math.PI / 2}><planeGeometry args={[9, 0.7]} /><meshBasicMaterial color="#fffaf0" toneMapped={false} /></mesh>)}
  </group>
}

function WorldInner({ want }: { want?: Want }) {
  const kind = want?.kind ?? 'lab'
  return <group>
    <Hall />
    <Key x={want?.x ?? 0} kind={kind} />
    <MemWorld />
    <hemisphereLight args={['#dfe8e6', '#151b1c', 0.35]} />
  </group>
}
export const World = memo(WorldInner)
