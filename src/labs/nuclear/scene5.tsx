// 第 5 课的器材：质谱仪（离子源、弯成直角的真空管、大磁铁、探测器、真空泵）；实验台上方悬着放大了的原子核，
// 拆开后质子摆在左边、中子摆在右边（放大的示意，个数按真实的）；后墙的屏上只有比结合能曲线。房间坐标，按米。
import { useMemo, useRef } from 'react'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Led, Metal, Painted, bolts, disc, lathe, mergeParts, useSlide, type Part } from '@/lab-kit'
import { Screen } from './fx'
import { clamp01, ease, merge, pipe, type V3 } from './geo'
import { FONT } from './mats'
import { Nucleons, pack, protons } from './nucleus'
import { NUCS, REFS, bindingEnergy, massDefect, partsMass, type NucKey } from './physics'
import { Bench } from './rooms'
import { Pad } from './scene4'

export const SC = { x: 0.34, y: 2.49, z: 0.3, w: 2.5, h: 1.06 }
const PX = 470, W = Math.round(SC.w * PX), HH = Math.round(SC.h * PX)
/** 曲线图的四条边（画布像素） */
const L = 112, R = W - 40, T = 62, B = HH - 78
const X = (a: number) => L + a / 250 * (R - L), Y = (e: number) => B - e / 9.5 * (B - T)
const toScene = (px: number, py: number, z = 0.03): V3 => [SC.x - SC.w / 2 + px / PX, SC.y + SC.h / 2 - py / PX, SC.z + z]
/** 曲线上的一个点在房间里的位置 */
export const pointAt = (a: number, per: number, z = 0.03) => toScene(X(a), Y(per), z)
/** 原子核悬着的地方；拆开后质子、中子两片的中心离它多远 */
const TOP = 0.85
export const SPLIT_AT: V3 = [0.34, 1.37, 1.55]
export const SIDE = 0.56
export const coreR = (k: NucKey) => { const p = pack(NUCS[k].a); return p.R * Math.min(0.34, 0.88 / (2 * p.R)) }

/** 拆开后那两片有多高 */
export const sheetH = (k: NucKey) => { const big = Math.max(NUCS[k].z, NUCS[k].a - NUCS[k].z), c = Math.ceil(Math.sqrt(big * 1.25)), r = Math.ceil(big / c); return r * Math.min(0.34, 0.98 / c, 0.8 / r) }

/** 核子：挤成一团 ⇄ 一个个摆开，质子一片、中子一片，两片都朝中间转过来一点 */
function Split({ k, open }: { k: NucKey; open: boolean }) {
  const n = NUCS[k], s = useSlide(open ? 1 : 0, 0.75), cur = useRef(s); cur.current = s
  const { isP, grid, dc, dg, pts } = useMemo(() => {
    const isP = protons(n.a, n.z), p = pack(n.a), big = Math.max(n.z, n.a - n.z), cols = Math.ceil(Math.sqrt(big * 1.25)), rows = Math.ceil(big / cols), pitch = Math.min(0.34, 0.98 / cols, 0.8 / rows), grid: THREE.Vector3[] = []
    for (const side of [-1, 1]) {
      const list = [...isP.keys()].filter(i => isP[i] === (side < 0)), c = Math.min(cols, list.length), r = Math.ceil(list.length / c)
      list.forEach((i, j) => { const v = new THREE.Vector3((j % c - (c - 1) / 2) * pitch, ((r - 1) / 2 - Math.floor(j / c)) * pitch, 0).applyAxisAngle(UP, -side * 0.34); v.x += side * SIDE; grid[i] = v })
    }
    return { isP, grid, dc: Math.min(0.34, 0.88 / (2 * p.R)), dg: pitch * 0.9, pts: p.pts }
  }, [n])
  return <group position={SPLIT_AT}><Nucleons key={k} isP={isP} glow={0.2} shadow place={(i, v, t) => {
    const q = ease(clamp01(cur.current * 1.5 - (i % 17) / 34)), j = (1 - q) * 0.012
    v.copy(pts[i]).multiplyScalar(dc); v.x += Math.sin(t * 22 + i * 5) * j * dc * 6; v.applyAxisAngle(UP, t * 0.25 * (1 - q)); v.lerp(grid[i], q); v.z += Math.sin(q * Math.PI) * 0.25 * Math.sin(i * 2.4); return dc + (dg - dc) * q
  }} /></group>
}
const UP = new THREE.Vector3(0, 1, 0)

export interface Board5 { k: NucKey; open: boolean; calc: boolean; marks: NucKey[]; all: boolean; sel: string | null }
function Panel({ b }: { b: Board5 }) {
  return <group position={[SC.x, SC.y, SC.z]}><Screen w={SC.w} h={SC.h} px={PX} deps={[JSON.stringify(b)]} draw={g => {
    const q = g.createLinearGradient(0, 0, 0, HH); q.addColorStop(0, '#16283a'); q.addColorStop(1, '#0a131b'); g.fillStyle = q; g.fillRect(0, 0, W, HH); g.textBaseline = 'middle'
    g.textAlign = 'center'; g.font = `600 36px ${FONT}`; g.fillStyle = '#dce8ed'; g.fillText('比结合能曲线', X(205), 32)
    g.strokeStyle = '#7f939f'; g.lineWidth = 3; g.beginPath(); g.moveTo(L, T - 14); g.lineTo(L, B); g.lineTo(R, B); g.stroke()
    g.font = `500 30px ${FONT}`; g.fillStyle = '#a9bac4'
    for (let e = 2; e <= 8; e += 2) { g.strokeStyle = 'rgba(150,175,190,0.18)'; g.lineWidth = 2; g.beginPath(); g.moveTo(L, Y(e)); g.lineTo(R, Y(e)); g.stroke(); g.textAlign = 'right'; g.fillText(String(e), L - 14, Y(e)) }
    g.textAlign = 'center'; for (let a = 0; a <= 250; a += 50) g.fillText(String(a), X(a), B + 24)
    g.fillStyle = '#8fe3d3'; g.font = `600 30px ${FONT}`; g.textAlign = 'right'; g.fillText('质量数 A', R, B + 58); g.save(); g.translate(34, (T + B) / 2); g.rotate(-Math.PI / 2); g.textAlign = 'center'; g.fillText('比结合能 / MeV', 0, 0); g.restore()
    const all = [...(Object.keys(NUCS) as NucKey[]).map(k => ({ ...NUCS[k], k: k as string })), ...REFS.map(r => ({ ...r, k: r.name }))].map(p => ({ ...p, per: bindingEnergy(p).per })).sort((a, c) => a.a - c.a)
    if (b.all) { g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 4; g.setLineDash([14, 10]); g.beginPath(); all.forEach((p, i) => { if (!i) { g.moveTo(X(p.a), Y(p.per)); return } const a = all[i - 1], mx = (X(a.a) + X(p.a)) / 2; g.bezierCurveTo(mx, Y(a.per) + (Y(p.per) - Y(a.per)) * (p.a < 60 ? 0.7 : 0.3), mx, Y(p.per), X(p.a), Y(p.per)) }); g.stroke(); g.setLineDash([]) }
    const name: Record<string, [number, number]> = { d: [64, 6], he: [84, 26], fe: [0, -40], u: [-34, 46], '碳-12': [74, 8], '氧-16': [8, -36], '氪-89': [0, 44], '钡-144': [0, -38] }
    for (const p of all) {
      const ref = !(p.k in NUCS), on = ref || b.marks.includes(p.k as NucKey); if (!on) continue
      const x = X(p.a), y = Y(p.per); g.beginPath(); g.arc(x, y, ref ? 9 : 15, 0, 7); g.fillStyle = ref ? '#8fa2ad' : '#ffe27a'; g.fill()
      if (b.sel === p.k) { g.strokeStyle = '#ffffff'; g.lineWidth = 5; g.beginPath(); g.arc(x, y, 25, 0, 7); g.stroke() }
      const [dx, dy] = name[p.k]; g.textAlign = 'center'; g.fillStyle = ref ? '#93a6b1' : '#ffffff'; g.font = `${ref ? 500 : 700} ${ref ? 30 : 34}px ${FONT}`; g.fillText(ref ? p.name : `${p.name}  ${p.per.toFixed(2)}`, x + dx + (ref || p.a > 5 ? 0 : 54), y + dy)
    }
    if (b.all) {
      const tip = (x0: number, y0: number, x1: number, y1: number, c: string, txt: string, tx: number, ty: number) => { const a = Math.atan2(y1 - y0, x1 - x0); g.strokeStyle = g.fillStyle = c; g.lineWidth = 8; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1 - 20 * Math.cos(a), y1 - 20 * Math.sin(a)); g.stroke(); g.beginPath(); g.moveTo(x1, y1); g.lineTo(x1 - 34 * Math.cos(a - 0.42), y1 - 34 * Math.sin(a - 0.42)); g.lineTo(x1 - 34 * Math.cos(a + 0.42), y1 - 34 * Math.sin(a + 0.42)); g.fill(); g.font = `700 36px ${FONT}`; g.textAlign = 'center'; g.fillText(txt, tx, ty) }
      const pu = bindingEnergy(NUCS.u).per
      tip(X(226), Y(pu) + 92, X(120), Y(pu) + 92, '#ff9a5c', '重核裂开：比结合能变大', X(172), Y(pu) + 140)
      tip(X(13), Y(1.3), X(13), Y(6.2), '#7fd0ff', '轻核合并：比结合能变大', X(66), Y(4.5))
    }
  }} /></group>
}

/** 一只带螺栓的真空法兰，轴沿 x */
function Flange({ at, axis = 'x', r = 0.075 }: { at: V3; axis?: 'x' | 'y'; r?: number }) {
  const g = useMemo(() => { const a = disc(r, 0.018), c = disc(r, 0.018), b = bolts(8, r * 0.82, 0.014, 0.008), b2 = b.clone(); c.translate(0, 0.02, 0); b.translate(0, 0.038, 0); b2.scale(1, -1, 1); return merge([a, c, b]) }, [r])
  return <mesh geometry={g} position={at} rotation-z={axis === 'x' ? -Math.PI / 2 : 0} castShadow><Metal kind="stainless" grain="turned" /></mesh>
}
/** 质谱仪：离子从左边的离子源出来，穿过磁铁时转 90° 向上，进到上面的探测器 */
export const MS: V3 = [-1.5, 0.12, 1.3]
function MassSpec({ reading }: { reading: string }) {
  const y = 1.02, cx = 0.22, g = useMemo(() => {
    const p: Part[] = [], c = '#4c585f'
    for (const x of [-0.42, 0.42]) for (const z of [-0.2, 0.2]) p.push({ p: [x, 0.38, z], s: [0.05, 0.76, 0.05], c })
    p.push({ p: [0, 0.76, 0], s: [0.98, 0.04, 0.54], c: '#69767d' }, { p: [0, 0.12, 0], s: [0.9, 0.03, 0.46], c })
    p.push({ p: [-0.28, 0.9, 0], s: [0.05, 0.24, 0.05], c }, { p: [cx, 0.8, 0], s: [0.34, 0.06, 0.4], c })
    const tube = pipe([[-0.3, y, 0], [cx, y, 0], [cx, 1.5, 0]], 0.036, 0.17, 24)
    // 磁铁：前后两块扇形的极面，外面一只 C 形铁轭
    const s = new THREE.Shape(); s.moveTo(cx - 0.2, y - 0.055); s.lineTo(cx + 0.06, y - 0.055); s.lineTo(cx + 0.06, y + 0.2); s.lineTo(cx - 0.055, y + 0.2); s.quadraticCurveTo(cx - 0.055, y + 0.055, cx - 0.2, y + 0.055); s.closePath()
    const pole = (z: number) => { const q = new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2 }); q.translate(0, 0, z); return q }
    const yoke: Part[] = [{ p: [cx + 0.17, y + 0.06, 0], s: [0.1, 0.46, 0.42], c: '#2c6a9a' }, { p: [cx + 0.02, y + 0.06, -0.18], s: [0.3, 0.46, 0.07], c: '#2c6a9a' }]
    return { frame: mergeParts(p), tube, poles: merge([pole(-0.12), pole(0.052)]), yoke: mergeParts(yoke) }
  }, [])
  const src = useMemo(() => lathe([[0, 0], [0.085, 0], [0.09, 0.006], [0.09, 0.2], [0.085, 0.206], [0.04, 0.206], [0.04, 0.24], [0, 0.24]]), []), pump = useMemo(() => lathe([[0, 0], [0.07, 0], [0.085, 0.015], [0.085, 0.16], [0.1, 0.17], [0.1, 0.2], [0, 0.2]]), []), coil = useMemo(() => lathe([[0.085, 0], [0.13, 0.005], [0.135, 0.05], [0.13, 0.055], [0.085, 0.06]], { closed: true }), [])
  return <group position={MS}>
    <RoundedBox args={[1.2, 0.12, 0.72]} radius={0.015} position-y={-0.06} receiveShadow><meshStandardMaterial color="#2b343a" roughness={0.6} /></RoundedBox>
    <mesh geometry={g.frame} castShadow receiveShadow><Painted rough={0.45} metal={0.4} /></mesh>
    <mesh geometry={g.tube} castShadow><Metal kind="stainless" grain="brushed" /></mesh>
    <mesh geometry={g.poles} castShadow><Metal kind="steel" grain="cast" /></mesh><mesh geometry={g.yoke} castShadow><Painted rough={0.4} metal={0.15} /></mesh>
    <mesh geometry={coil} position={[cx + 0.0, y + 0.05, 0.12]} rotation-x={Math.PI / 2} castShadow><Metal kind="copper" grain="turned" /></mesh>
    <mesh geometry={src} position={[-0.54, y, 0]} rotation-z={-Math.PI / 2} castShadow><Metal kind="stainless" grain="turned" /></mesh>
    <Flange at={[-0.31, y, 0]} /><Flange at={[-0.06, y, 0]} r={0.062} /><Flange at={[cx, 1.36, 0]} axis="y" r={0.062} />
    <RoundedBox args={[0.24, 0.2, 0.2]} radius={0.015} position={[cx, 1.52, 0]} castShadow><meshPhysicalMaterial color="#dfe4e5" roughness={0.4} clearcoat={0.4} /></RoundedBox>
    <Led text={reading} w={0.2} h={0.075} position={[cx, 1.53, 0.1015]} />
    <mesh geometry={pump} position={[-0.18, 0.78, 0]} castShadow><Metal kind="aluminum" grain="turned" /></mesh><mesh position={[-0.18, 0.99, 0]}><cylinderGeometry args={[0.03, 0.03, 0.06, 20]} /><Metal kind="stainless" /></mesh>
    <RoundedBox args={[0.5, 0.34, 0.36]} radius={0.015} position={[-0.1, 0.32, 0]} castShadow><meshPhysicalMaterial color="#39464e" roughness={0.45} clearcoat={0.3} /></RoundedBox>
    {Array.from({ length: 6 }, (_, i) => <mesh key={i} position={[-0.1, 0.22 + i * 0.035, 0.1815]}><planeGeometry args={[0.36, 0.012]} /><meshBasicMaterial color="#141a1e" /></mesh>)}
  </group>
}

export default function Scene5({ b, onPoint }: { b: Board5; onPoint: (k: string) => void }) {
  const hot = [...(Object.keys(NUCS) as NucKey[]).filter(k => b.marks.includes(k)).map(k => ({ ...NUCS[k], id: k as string })), ...REFS.map(r => ({ ...r, id: r.name }))]
  return <group>
    <MassSpec reading={NUCS[b.k].m.toFixed(4)} /><Panel b={b} />
    <mesh position={[SC.x, SC.y, SC.z / 2 - 0.02]}><boxGeometry args={[0.3, 0.3, SC.z - 0.04]} /><Metal kind="aluminum" grain="brushed" /></mesh>
    <Bench x={SPLIT_AT[0]} z={SPLIT_AT[2]} w={2.6} d={0.95} top={TOP} door="#2f5cb8" />
    <Pad at={[SPLIT_AT[0], TOP, SPLIT_AT[2]]} r={0.3} color="#5ff0d4" /><Pad at={[SPLIT_AT[0] - SIDE - 0.2, TOP, SPLIT_AT[2]]} r={0.2} color="#ff8a68" /><Pad at={[SPLIT_AT[0] + SIDE + 0.2, TOP, SPLIT_AT[2]]} r={0.2} color="#c3d6ea" />
    <Split key={b.k} k={b.k} open={b.open} />
    {hot.map(p => <mesh key={p.id} position={pointAt(p.a, bindingEnergy(p).per, 0.04)} onClick={e => { e.stopPropagation(); onPoint(p.id) }}><circleGeometry args={[0.06, 16]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>)}
  </group>
}
