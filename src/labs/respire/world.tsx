// 酶和细胞呼吸实验室的大场景：一座酿酒厂。西头是化验室（靠后墙一条长实验台，分三格做酶的实验；窗边一根展柱立着 ATP 模型），
// 中段是发酵车间的试验台，东段是三只不锈钢发酵罐（中间一只朝镜头剖开），东头是冷库、酸奶罐和门外的跑道。
// 厂房外很远的地方是“放大出来的世界”：一个朝镜头剖开的酵母细胞（第 6 课）。整个实验室只有这一个世界，换课时画布不重建，镜头飞过去。
// 1 m 画成 M 个单位；靠镜头这一侧不砌墙，像剖开的建筑模型。
import { memo, useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { LabStage, Painted, lathe, mergeParts, type Label, type Part } from '@/lab-kit'
import { rng, useLazy, type V3 } from './kit'
import { CellWorld, type CellState } from './cell'
import { Plant } from './plant'

export { BENCH, BZ, CELL, HALL, M, ST, TANKS, TOP } from './layout'
import { BENCH, BZ, CELL, HALL, M, ST, TANKS, TOP } from './layout'

type Kind = 'lab' | 'hall' | 'yard' | 'cell'
const spot = (p: V3, w: number, h: number, view: [number, number], kind: Kind = 'lab', fog: [number, number] = [120, 900]) => ({ target: new THREE.Vector3(...p), span: [w, h] as [number, number], view, kind, fog })
/** 各课的机位：每一处的远近和角度都不一样 */
export const SPOT = {
  l1: spot([ST.l1 + 0.1, TOP + 0.62, BZ + 1.1], 1.75, 1.05, [-0.14, 0.13]),
  l2: spot([ST.l2 + 0.12, TOP + 0.8, BZ + 0.95], 1.9, 1.25, [0.12, 0.22]),
  l2m: spot([ST.l2 - 0.05, TOP + 1.2, BZ + 0.75], 1.9, 1.3, [0.1, 0.18]),
  l3: spot([ST.l3, TOP + 0.95, BZ + 0.9], 3.0, 1.3, [-0.06, 0.24]),
  atp: spot([ST.l4 + 0.25, 4.85, -10.4], 3.5, 1.75, [0.02, 0.06]),
  atpBox: spot([ST.l4 + 4.85, 3.55, -10.3], 1.5, 0.95, [-0.2, 0.14]),
  l5: spot([ST.l5 + 0.1, TOP + 0.72, -9.9], 4.0, 2.05, [-0.3, 0.34]),
  cell: spot([CELL[0] + 1.0, CELL[1] + 0.4, CELL[2]], 23, 16, [-0.06, 0.1], 'cell', [60, 260]),
  mito: spot([CELL[0] + 3.4, CELL[1] - 0.4, CELL[2]], 13.5, 8.4, [-0.04, 0.06], 'cell', [40, 200]),
  crista: spot([CELL[0] + 3.6, CELL[1] - 0.5, CELL[2]], 10.5, 6.2, [0.08, 0.14], 'cell', [30, 160]),
  tank: spot([ST.tank + 2.0, 6.6, TANKS.z + 0.5], 12.5, 12.5, [0.0, 0.1], 'hall', [120, 600]),
  cold: spot([ST.cold - 0.4, 4.4, -7.5], 9.0, 6.0, [-0.18, 0.2], 'hall'),
  yog: spot([ST.yog, 4.2, -8], 8.5, 5.4, [0.12, 0.18], 'hall'),
  run: spot([ST.run, 3.6, 2], 14, 7, [-0.1, 0.2], 'yard', [140, 700]),
  quiz: spot([ST.tank - 4, 6.2, -6], 32, 13, [0.38, 0.2], 'hall', [200, 900]),
}
export type SpotKey = keyof typeof SPOT

/** 每一课交给世界的要求：工作灯跟到哪；在室内、室外还是放大的世界里；发酵罐里是什么情形 */
export interface Want { x: number; z: number; kind: Kind; cell?: CellState }

/** 这一课的舞台：选一处机位 */
export function Place({ at, labels, children = null, bloom, cell }: { at: SpotKey; labels: Label[]; children?: ReactNode; bloom?: number; cell?: CellState }) {
  const v = SPOT[at]
  const want = useMemo<Want>(() => ({ x: v.target.x, z: v.target.z, kind: v.kind, cell }), [v, cell])
  const inCell = v.kind === 'cell', yard = v.kind === 'yard'
  return <LabStage<Want> labels={labels} target={v.target} span={v.span} view={v.view} studio={!yard} sky={yard} world={want} fog={v.fog} free={inCell}
    sun={yard ? 2.6 : inCell ? 0.9 : 1.1} env={yard ? 0.9 : inCell ? 0.55 : 0.6} bloom={bloom ?? (inCell ? 0.6 : 0.32)} backdrop={inCell ? '#0a1a1c' : '#121619'}>{children}</LabStage>
}

// ---------- 程序画的贴图 ----------
function canvasTex(S: number, draw: (g: CanvasRenderingContext2D, r: () => number) => void, seed = 5, h = S) {
  const c = document.createElement('canvas'); c.width = S; c.height = h; draw(c.getContext('2d')!, rng(seed))
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t
}
/** 化验室地面：浅灰水磨石砖 */
const labFloorTex = () => canvasTex(512, (g, r) => {
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const v = 176 + Math.floor(r() * 10); g.fillStyle = `rgb(${v},${v + 1},${v - 2})`; g.fillRect(i * 256, j * 256, 256, 256) }
  for (let i = 0; i < 7000; i++) { const k = r(); g.fillStyle = k < 0.4 ? `rgba(86,90,92,${0.2 + r() * 0.3})` : k < 0.8 ? `rgba(240,238,232,${0.2 + r() * 0.3})` : 'rgba(150,118,86,0.25)'; g.fillRect(r() * 512, r() * 512, 1 + r() * 3, 1 + r() * 3) }
  g.fillStyle = '#7c8082'; for (const k of [0, 256]) { g.fillRect(k, 0, 3, 512); g.fillRect(0, k, 512, 3) }
})
/** 车间地面：灰绿色环氧地坪，有些磨痕和水渍 */
const hallFloorTex = () => canvasTex(512, (g, r) => {
  g.fillStyle = '#7d8a83'; g.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 70; i++) { const x = r() * 512, y = r() * 512, R = 20 + r() * 90, q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, r() < 0.5 ? 'rgba(60,70,66,0.22)' : 'rgba(170,180,174,0.16)'); q.addColorStop(1, 'rgba(120,130,125,0)'); g.fillStyle = q; g.fillRect(x - R, y - R, R * 2, R * 2) }
  for (let i = 0; i < 260; i++) { g.strokeStyle = `rgba(${r() < 0.5 ? '200,206,200' : '50,58,54'},${0.08 + r() * 0.1})`; g.lineWidth = 0.6 + r(); g.beginPath(); const x = r() * 512, y = r() * 512; g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 60, y + (r() - 0.5) * 12); g.stroke() }
  for (let i = 0; i < 6000; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '40,46,44' : '190,196,190'},${0.08 + r() * 0.12})`; g.fillRect(r() * 512, r() * 512, 1, 1) }
}, 21)
/** 实验台台面：深灰的环氧树脂板，带一点云纹 */
const benchTex = () => canvasTex(256, (g, r) => {
  g.fillStyle = '#383f43'; g.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 50; i++) { const x = r() * 256, y = r() * 256, R = 10 + r() * 40, q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, r() < 0.5 ? 'rgba(24,30,34,0.25)' : 'rgba(110,120,124,0.18)'); q.addColorStop(1, 'rgba(90,100,104,0)'); g.fillStyle = q; g.fillRect(x - R, y - R, R * 2, R * 2) }
  for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '20,24,28' : '140,148,152'},${0.12 + r() * 0.15})`; g.fillRect(r() * 256, r() * 256, 1, 1) }
}, 9)
/** 化验室后墙下半截：白瓷砖 */
const tileTex = () => canvasTex(256, (g, r) => {
  g.fillStyle = '#b4b8b6'; g.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 4; i++) for (let j = 0; j < 8; j++) { const v = 220 + Math.floor(r() * 12), q = g.createLinearGradient(i * 64, j * 32, i * 64 + 64, j * 32 + 32); q.addColorStop(0, `rgb(${v},${v + 2},${v + 1})`); q.addColorStop(1, `rgb(${v - 10},${v - 8},${v - 9})`); g.fillStyle = q; g.fillRect(i * 64 + 1.5, j * 32 + 1.5, 61, 29) }
}, 13)
/** 车间墙：竖向压型钢板，带一点锈和灰 */
const panelTex = () => canvasTex(256, (g, r) => {
  for (let x = 0; x < 256; x++) { const k = x % 32, v = k < 3 ? 150 : k < 6 ? 205 : k < 16 ? 188 : k < 19 ? 160 : 182; g.fillStyle = `rgb(${v},${v + 4},${v + 6})`; g.fillRect(x, 0, 1, 256) }
  for (let i = 0; i < 40; i++) { const x = r() * 256, y = r() * 256, R = 8 + r() * 30, q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, 'rgba(90,96,98,0.15)'); q.addColorStop(1, 'rgba(90,96,98,0)'); g.fillStyle = q; g.fillRect(x - R, y - R, R * 2, R * 2) }
}, 31)
/** 一块板，贴图按它在世界里的位置铺，k 是贴图一格多大 */
function slab(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, k = 6) {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv
  for (let i = 0; i < p.count; i++) uv.setXY(i, Math.abs(n.getX(i)) > 0.5 ? p.getZ(i) / k : p.getX(i) / k, Math.abs(n.getY(i)) > 0.5 ? p.getZ(i) / k : p.getY(i) / k)
  return g
}

// ---------- 化验室 ----------
const SHELF = { z: -13.3, y0: TOP + 1.3, y1: TOP + 2.3 }          // 台面后沿的试剂架
const CAB = { y0: TOP + 4.2, y1: TOP + 7.6, z: -13.0 }           // 墙上的吊柜
const WIN = { x0: ST.l4 - 3.4, x1: ST.l4 + 3.4, y0: 3.2, y1: 12.5 } // 窗边的大窗
function labParts() {
  const P: Part[] = [], H = HALL, B = BENCH, x0 = H.x0 + 2, x1 = ST.l3 + 6, cx = (x0 + x1) / 2, L = x1 - x0
  // 实验台：一条长的柜体，柜门一扇扇，每扇一只拉手；踢脚深色
  for (let x = x0; x < x1 - 0.1; x += 3) {
    P.push({ p: [x + 1.5, (TOP - 0.3) / 2 + 0.35, B.z1 - 0.1], s: [2.9, TOP - 0.95, 0.16], c: '#8d9496' })
    P.push({ p: [x + 1.5, TOP - 0.75, B.z1 + 0.03], s: [0.9, 0.09, 0.09], c: '#8a9095' })
  }
  P.push({ p: [cx, 0.17, (B.z0 + B.z1) / 2 - 0.1], s: [L, 0.34, B.z1 - B.z0 - 0.3], c: '#3a3f44' })
  // 台面后沿的试剂架：立柱、两层搁板
  for (let x = x0 + 1; x <= x1 - 1; x += 6) P.push({ p: [x, (TOP + SHELF.y1 + 0.1) / 2, SHELF.z], s: [0.09, SHELF.y1 + 0.1 - TOP, 0.09], c: '#9ba2a6' })
  for (const y of [SHELF.y0, SHELF.y1]) P.push({ p: [cx, y, SHELF.z], s: [L - 1, 0.06, 0.7], c: '#c9ccc8' })
  // 吊柜：柜体、柜门的框、拉手
  P.push({ p: [cx, (CAB.y0 + CAB.y1) / 2, -13.5], s: [L, CAB.y1 - CAB.y0, 1.0], c: '#e0e2dd' })
  for (let x = x0; x < x1 - 0.1; x += 4) {
    for (const dx of [0.08, 3.92]) P.push({ p: [x + dx, (CAB.y0 + CAB.y1) / 2, CAB.z + 0.05], s: [0.12, CAB.y1 - CAB.y0 - 0.1, 0.08], c: '#c4c7c2' })
    P.push({ p: [x + 2, CAB.y0 + 0.1, CAB.z + 0.05], s: [3.9, 0.12, 0.08], c: '#c4c7c2' }, { p: [x + 2, CAB.y1 - 0.1, CAB.z + 0.05], s: [3.9, 0.12, 0.08], c: '#c4c7c2' })
    P.push({ p: [x + 3.6, CAB.y0 + 0.5, CAB.z + 0.12], s: [0.07, 0.5, 0.07], c: '#7d8388' })
  }
  // 设备带上的插座
  for (const x of [ST.l1, ST.l2, ST.l3]) for (const s of [-1, 1]) P.push({ p: [x + s * 4.6, TOP + 0.5, H.z0 + 0.6], s: [0.5, 0.34, 0.08], c: '#ecebe4' })
  // 窗边：窗台、窗框、中梃
  P.push({ p: [ST.l4, WIN.y0 - 0.15, H.z0 + 0.5], s: [WIN.x1 - WIN.x0 + 0.6, 0.3, 1.0], c: '#e4e4de' })
  for (const x of [WIN.x0, ST.l4, WIN.x1]) P.push({ p: [x, (WIN.y0 + WIN.y1) / 2, H.z0 + 0.15], s: [0.28, WIN.y1 - WIN.y0, 0.3], c: '#5d6468' })
  for (const y of [WIN.y0, (WIN.y0 + WIN.y1) * 0.5 + 1.2, WIN.y1]) P.push({ p: [ST.l4, y, H.z0 + 0.15], s: [WIN.x1 - WIN.x0, 0.22, 0.3], c: '#5d6468' })
  // 窗边的一张矮柜（放暗箱）
  P.push({ p: [ST.l4 + 4.9, 1.5, -10.6], s: [2.8, 3.0, 2.0], c: '#8d9496' }, { p: [ST.l4 + 4.9, 3.03, -10.6], s: [2.9, 0.08, 2.1], c: '#3b4246' })
  return P
}
/** 试剂架上、吊柜里一排排的瓶子：棕色、白色的试剂瓶和几只锥形瓶，合成一个模型 */
function bottlesGeo() {
  const r = rng(17), gs: THREE.BufferGeometry[] = [], col = new THREE.Color()
  const bottle = lathe([[0, 0], [0.045, 0], [0.05, 0.01], [0.05, 0.16], [0.036, 0.2], [0.02, 0.215], [0.02, 0.25], [0, 0.25]].map(([a, b]) => [a * M, b * M] as [number, number]), { segs: 18 })
  const flask = lathe([[0, 0], [0.06, 0], [0.064, 0.008], [0.02, 0.15], [0.02, 0.2], [0, 0.2]].map(([a, b]) => [a * M, b * M] as [number, number]), { segs: 18 })
  const put = (g: THREE.BufferGeometry, x: number, y: number, z: number, s: number, c: string) => {
    const k = g.clone(); k.scale(s, s, s); k.translate(x, y, z); col.set(c)
    const n = k.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([col.r, col.g, col.b], i * 3)
    k.setAttribute('color', new THREE.BufferAttribute(a, 3)); gs.push(k)
  }
  const COLORS = ['#5a3518', '#6a3c16', '#b9b6ac', '#a9a69c', '#4b2a14', '#9fb0ae']
  for (const [y, z] of [[SHELF.y0 + 0.03, SHELF.z], [SHELF.y1 + 0.03, SHELF.z], [CAB.y0 + 0.2, -13.4], [CAB.y0 + 1.9, -13.4]] as const)
    for (let x = HALL.x0 + 3; x < ST.l3 + 5; x += 0.36 + r() * 0.42) {
      if ([ST.l1, ST.l2, ST.l3].some(s => Math.abs(x - s) < 1.9) && y < TOP + 3) continue   // 各课器材正后方空出来，画面才干净
      if (r() < 0.2) continue
      r() < 0.18 ? put(flask, x, y, z + (r() - 0.5) * 0.2, 0.8 + r() * 0.4, '#a9bab8') : put(bottle, x, y, z + (r() - 0.5) * 0.2, 0.7 + r() * 0.5, COLORS[Math.floor(r() * COLORS.length)])
    }
  return mergeGeometries(gs.map(g => g.toNonIndexed()))
}

// ---------- 发酵车间的墙、柱、管廊 ----------
function hallParts() {
  const P: Part[] = [], H = HALL
  // 钢柱：工字钢，带柱脚
  for (const x of [H.mid, 16, 29.5, 42.5, 55, 66, 78]) {
    P.push({ p: [x, H.h / 2, H.z0 + 0.6], s: [0.55, H.h, 0.12], c: '#3e5a6e' }, { p: [x - 0.25, H.h / 2, H.z0 + 0.6], s: [0.1, H.h, 0.7], c: '#3e5a6e' }, { p: [x + 0.25, H.h / 2, H.z0 + 0.6], s: [0.1, H.h, 0.7], c: '#3e5a6e' })
    P.push({ p: [x, 0.12, H.z0 + 0.6], s: [1.0, 0.24, 1.0], c: '#5b6266' })
  }
  // 屋架下弦一道横梁
  P.push({ p: [(H.mid + H.x1) / 2, H.h - 0.4, H.z0 + 0.6], s: [H.x1 - H.mid, 0.6, 0.5], c: '#3e5a6e' })
  // 管廊：沿后墙三根管子（蒸汽、冷却水、压缩空气），管卡
  for (const [y, r, c] of [[15.2, 0.32, '#c8ccce'], [14.2, 0.24, '#3d7cc0'], [13.4, 0.16, '#d9b23a']] as const) {
    P.push({ p: [(H.mid + H.x1) / 2, y, H.z0 + 1.2], s: [r, H.x1 - H.mid, 0], c, r: [0, 0, Math.PI / 2], cyl: true })
    for (let x = H.mid + 3; x < H.x1; x += 6) P.push({ p: [x, y, H.z0 + 1.2], s: [0.08, r * 2.6, 0.5], c: '#4a5155' })
  }
  // 墙上高处一排窗（只当亮处）的窗框
  for (let x = H.mid + 6; x < H.x1 - 4; x += 12) P.push({ p: [x, 19.5, H.z0 + 0.22], s: [7.2, 3.4, 0.2], c: '#4c5458' })
  // 冷库和东头之间一道黄色的隔离栏
  for (let x = 54; x <= 80; x += 2) P.push({ p: [x, 1.6, 4.5], s: [0.08, 3.2, 0], c: '#d7a92a', cyl: true })
  P.push({ p: [67, 3.2, 4.5], s: [0.08, 26, 0], c: '#d7a92a', r: [0, 0, Math.PI / 2], cyl: true }, { p: [67, 1.7, 4.5], s: [0.06, 26, 0], c: '#d7a92a', r: [0, 0, Math.PI / 2], cyl: true })
  // 地面上的黄线：人行通道
  for (const z of [2.4, 3.0]) P.push({ p: [(H.mid + H.x1) / 2, 0.012, z], s: [H.x1 - H.mid, 0.02, 0.14], c: '#d6a51e' })
  return P
}

/** 室内的工作灯：跟着当前这一课从前上方打下来；去了放大的世界或室外就熄掉 */
function Key({ x, z, kind }: { x: number; z: number; kind: Kind }) {
  const light = useRef<THREE.SpotLight>(null), cur = useRef(x), curZ = useRef(z)
  const aim = useMemo(() => new THREE.Object3D(), [])
  useFrame((_, d) => {
    const l = light.current; if (!l) return
    const dt = Math.min(d, 1 / 30), k = 1 - Math.exp(-dt / 0.45)
    if (kind === 'lab' || kind === 'hall') { cur.current += (x - cur.current) * k; curZ.current += (z - curZ.current) * k }
    const big = kind === 'hall'
    l.position.set(cur.current - (big ? 10 : 5), big ? 30 : HALL.h - 4, curZ.current + (big ? 30 : 16)); aim.position.set(cur.current, big ? 4 : TOP + 0.6, curZ.current); aim.updateMatrixWorld()
    l.angle = big ? 0.42 : 0.34
    l.intensity += ((kind === 'lab' ? 170 : kind === 'hall' ? 420 : 0) - l.intensity) * (1 - Math.exp(-dt / 0.3))
  })
  return <>
    <primitive object={aim} />
    <spotLight ref={light} target={aim} angle={0.34} penumbra={0.85} intensity={0} distance={90} decay={1.5} color="#fff2e0" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.02} />
  </>
}

function Building() {
  const H = HALL, B = BENCH
  const lab = useLazy('rs-lab', () => mergeParts(labParts())), hall = useLazy('rs-hall', () => mergeParts(hallParts())), bottles = useLazy('rs-bottles', bottlesGeo)
  const lfT = useLazy('rs-tex-lf', labFloorTex), hfT = useLazy('rs-tex-hf', hallFloorTex), benchT = useLazy('rs-tex-bench', benchTex), tileT = useLazy('rs-tex-tile', tileTex), panT = useLazy('rs-tex-pan', panelTex)
  const g = useMemo(() => ({
    labFloor: slab(H.x0 - 10, H.mid, -0.4, 0, H.z0, H.z1 + 30, 6.4),
    hallFloor: slab(H.mid, H.x1 + 2, -0.4, 0, H.z0, H.z1 + 30, 9),
    top: slab(H.x0 + 2, ST.l3 + 6, TOP - 0.18, TOP, B.z0, B.z1 + 0.2, 2.4),
    tile: slab(H.x0, H.mid, 0, CAB.y1, H.z0 - 0.4, H.z0, 1.0),
    labUpper: slab(H.x0, H.mid, CAB.y1, H.h, H.z0 - 0.4, H.z0, 8),
    panel: slab(H.mid, H.x1, 0, H.h, H.z0 - 0.4, H.z0, 3),
    end: slab(H.x0 - 0.4, H.x0, 0, H.h, H.z0, H.z1, 6),
  }), [H, B])
  const mat = (t: THREE.Texture | null, c: string, rough: number) => <meshStandardMaterial key={t ? 1 : 0} map={t} color={t ? '#ffffff' : c} roughness={rough} />
  return <group>
    <mesh geometry={g.labFloor} receiveShadow>{mat(lfT, '#b4b7b4', 0.4)}</mesh>
    <mesh geometry={g.hallFloor} receiveShadow><meshStandardMaterial key={hfT ? 1 : 0} map={hfT} color={hfT ? '#ffffff' : '#7d8a83'} roughness={0.32} metalness={0.05} /></mesh>
    <mesh geometry={g.top} receiveShadow castShadow>{mat(benchT, '#383f43', 0.42)}</mesh>
    {/* 化验室后墙：下面瓷砖，窗洞那一段不砌 */}
    <mesh geometry={g.tile} receiveShadow><meshStandardMaterial key={tileT ? 1 : 0} map={tileT} color={tileT ? '#b9bdba' : '#b9bdba'} roughness={0.3} /></mesh>
    <mesh geometry={g.labUpper} receiveShadow><meshStandardMaterial color="#d3d5cf" roughness={0.8} /></mesh>
    <mesh geometry={g.panel} receiveShadow><meshStandardMaterial key={panT ? 1 : 0} map={panT} color={panT ? '#c9d2d6' : '#b8c0c3'} roughness={0.55} metalness={0.2} /></mesh>
    <mesh geometry={g.end} receiveShadow><meshStandardMaterial color="#cfd1cc" roughness={0.8} /></mesh>
    {lab && <mesh geometry={lab} castShadow receiveShadow><Painted rough={0.55} metal={0.1} /></mesh>}
    {hall && <mesh geometry={hall} castShadow receiveShadow><Painted rough={0.45} metal={0.35} /></mesh>}
    {bottles && <mesh geometry={bottles} castShadow><meshPhysicalMaterial vertexColors roughness={0.15} clearcoat={0.8} transparent opacity={0.88} /></mesh>}
    {/* 吊柜的玻璃门 */}
    <mesh position={[(H.x0 + 2 + ST.l3 + 6) / 2, (CAB.y0 + CAB.y1) / 2, CAB.z + 0.11]}><planeGeometry args={[ST.l3 + 6 - H.x0 - 2, CAB.y1 - CAB.y0 - 0.2]} /><meshPhysicalMaterial color="#b4cdd0" transparent opacity={0.16} roughness={0.03} clearcoat={1} envMapIntensity={1.6} depthWrite={false} /></mesh>
    {/* 窗外：亮的天光（只当亮处），窗玻璃 */}
    <mesh position={[ST.l4, (WIN.y0 + WIN.y1) / 2, H.z0 + 0.02]}><planeGeometry args={[WIN.x1 - WIN.x0, WIN.y1 - WIN.y0]} /><meshBasicMaterial color="#9fb5c3" toneMapped={false} /></mesh>
    <mesh position={[ST.l4, WIN.y0 + 1.4, H.z0 + 0.04]}><planeGeometry args={[WIN.x1 - WIN.x0, 2.8]} /><meshBasicMaterial color="#9fb3a2" toneMapped={false} transparent opacity={0.55} /></mesh>
    {/* 车间高处一排窗的亮面 */}
    {Array.from({ length: 6 }, (_, i) => H.mid + 6 + i * 12).filter(x => x < H.x1 - 4).map(x => <mesh key={x} position={[x, 19.5, H.z0 + 0.34]}><planeGeometry args={[6.8, 3.0]} /><meshBasicMaterial color="#e2ecf0" toneMapped={false} /></mesh>)}
    {/* 天花板下的一排灯带（只当远处的亮点） */}
    {[-56, -44, -32, -20, 0, 20, 40, 60].map(x => <mesh key={x} position={[x, H.h - 1.2, -4]} rotation-x={Math.PI / 2}><planeGeometry args={[6, 0.5]} /><meshBasicMaterial color="#fffaf0" toneMapped={false} side={THREE.DoubleSide} /></mesh>)}
  </group>
}

function WorldInner({ want }: { want?: Want }) {
  const kind = want?.kind ?? 'lab'
  return <group>
    <Building />
    <Plant />
    <Key x={want?.x ?? 0} z={want?.z ?? BZ} kind={kind} />
    <CellWorld state={want?.cell} />
    <hemisphereLight args={['#e4ebe8', '#161b1c', kind === 'cell' ? 0.25 : 0.4]} />
  </group>
}
export const World = memo(WorldInner)
