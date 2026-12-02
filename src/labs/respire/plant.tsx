// 发酵车间东段和东头的固定设施：三只不锈钢锥底发酵罐（中间一只朝镜头剖开）、罐旁的仪表屏立柱、冷库、两只酸奶发酵罐、厂房东门和门外的跑道。
// 会动的东西（罐里的气泡、屏上的读数、冷库的气体表、跑步的人）由各课自己画，摆在这里导出的位置上。
import { memo, useMemo } from 'react'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { mergeGeometries as mergeG } from 'three/addons/utils/BufferGeometryUtils.js'
import { Metal, bolts, disc, lathe, makeGround, type RY } from '@/lab-kit'
import { cutShell } from './cut'
import { rng, useLazy } from './kit'
import { HALL, M, ST, TANKS } from './layout'

/** 发酵罐的尺寸（m）：筒体半径、锥底、筒体上下沿的高度 */
export const TANK = { r: 0.8, legH: 0.55, coneTop: 1.1, top: 2.85, dome: 0.18, wall: 0.012 }
/** 罐的外壁截面线（画面单位），从锥底出料口往上到顶上的封头 */
export function tankOuter(): RY[] {
  const { r, legH, coneTop, top, dome } = TANK, p: RY[] = [[0.06, legH], [r - 0.03, coneTop - 0.02], [r, coneTop + 0.02], [r, top]]
  for (let i = 1; i <= 8; i++) { const a = i / 8 * Math.PI / 2; p.push([r * Math.cos(a) * (i === 8 ? 0 : 1) + (i === 8 ? 0.09 : 0), top + dome * Math.sin(a)]) }
  return p.map(([a, b]) => [a * M, b * M])
}
/** 仪表屏立在中间那只罐的右前方 */
export const SCREEN = { x: ST.tank + 4.9, z: TANKS.z + 3.4, y: 6.4, w: 3.2, h: 2.2 }
/** 冷库、酸奶罐、跑道 */
export const COLD = { x: ST.cold, z: -8, w: 9, d: 8, h: 7.2 }
export const YOG = { xs: [ST.yog - 2.4, ST.yog + 2.4], z: -9, r: 0.32 * M, h: 1.05 * M }
export const RUN = { x0: HALL.x1 + 3, x1: HALL.x1 + 40, z: 2, w: 15 }

// ---------- 发酵罐 ----------
function tankSolid() {
  const g = lathe(tankOuter(), { segs: 64 }); g.computeVertexNormals(); return g
}
/** 一只完整的罐：筒体拉丝不锈钢，两道冷却夹套带，环焊缝，人孔，四条腿，顶上排气管和压力表，底部出料阀 */
function Tank({ cut = false }: { cut?: boolean }) {
  const { r, legH, coneTop, top, dome } = TANK
  const solid = useLazy('rs-tank', tankSolid)
  const half = useLazy('rs-tank-cut', () => cutShell(tankOuter(), TANK.wall * M * 2.2, 64))
  const seamY = [coneTop + 0.02, 1.7, 2.3, top]
  const jacket = useMemo(() => [[1.35, 1.6], [2.0, 2.45]].map(([a, b]) => { const g = new THREE.CylinderGeometry((r + 0.018) * M, (r + 0.018) * M, (b - a) * M, 64, 1, true, cut ? Math.PI / 2 : 0, cut ? Math.PI : Math.PI * 2); g.translate(0, (a + b) / 2 * M, 0); return g }), [cut, r])
  return <group>
    {!cut && solid && <mesh geometry={solid} castShadow receiveShadow><Metal kind="stainless" grain="brushed" repeat={[6, 3]} rough={0.42} env={1.7} /></mesh>}
    {cut && half && <>
      <mesh geometry={half.shell} castShadow receiveShadow><meshStandardMaterial color="#c9ccce" metalness={0.55} roughness={0.38} side={THREE.DoubleSide} /></mesh>
      <mesh geometry={half.cap} position-z={0.004}><meshStandardMaterial color="#8d9497" metalness={0.6} roughness={0.4} side={THREE.DoubleSide} /></mesh>
    </>}
    {/* 冷却夹套带：鼓出一点的一圈 */}
    {jacket.map((g, i) => <mesh key={i} geometry={g} castShadow><meshStandardMaterial color="#a9adb0" metalness={0.9} roughness={0.42} side={THREE.DoubleSide} /></mesh>)}
    {/* 环焊缝 */}
    {seamY.map(y => <mesh key={y} position-y={y * M} rotation-x={-Math.PI / 2}><torusGeometry args={[(r + 0.003) * M, 0.006 * M, 6, 64, cut ? Math.PI : Math.PI * 2]} /><meshStandardMaterial color="#8e8f8c" metalness={0.8} roughness={0.5} /></mesh>)}
    {/* 四条腿和地脚板 */}
    {[0.25, 1.25, 2.25, 3.25].map(k => { const a = k * Math.PI / 2, x = Math.cos(a) * (r - 0.06) * M, z = Math.sin(a) * (r - 0.06) * M
      return <group key={k} position={[x, 0, z]}>
        <mesh position-y={coneTop * M / 2} castShadow><cylinderGeometry args={[0.045 * M, 0.045 * M, coneTop * M, 16]} /><Metal kind="stainless" grain="brushed" /></mesh>
        <mesh geometry={disc(0.09 * M, 0.02 * M)} receiveShadow><Metal kind="steel" grain="cast" /></mesh>
      </group> })}
    {/* 底部出料阀：一段短管、法兰、手柄 */}
    <group position-y={(legH - 0.16) * M}>
      <mesh position-y={0.08 * M}><cylinderGeometry args={[0.035 * M, 0.035 * M, 0.16 * M, 16]} /><Metal kind="stainless" grain="turned" /></mesh>
      <mesh geometry={disc(0.06 * M, 0.02 * M)}><Metal kind="stainless" grain="turned" /></mesh>
      <mesh position={[0.06 * M, 0.02 * M, 0]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.01 * M, 0.01 * M, 0.14 * M, 8]} /><meshStandardMaterial color="#c0392b" roughness={0.5} /></mesh>
    </group>
    {/* 顶上：排气管、压力表 */}
    {!cut && <group position-y={(top + dome) * M}>
      <mesh position-y={0.18 * M}><cylinderGeometry args={[0.04 * M, 0.04 * M, 0.36 * M, 16]} /><Metal kind="stainless" grain="turned" /></mesh>
      <mesh geometry={bolts(6, 0.075 * M, 0.018 * M)} position-y={0.06 * M}><Metal kind="steel" /></mesh>
    </group>}
    {/* 人孔：筒体侧面一只椭圆的门 */}
    {!cut && <group position={[0, 1.45 * M, r * M]} >
      <mesh rotation-x={Math.PI / 2} scale={[1, 1, 1.35]}><cylinderGeometry args={[0.2 * M, 0.2 * M, 0.05 * M, 40]} /><Metal kind="stainless" grain="turned" /></mesh>
      <mesh position-z={0.03 * M} rotation-x={Math.PI / 2} scale={[1, 1, 1.35]}><torusGeometry args={[0.2 * M, 0.012 * M, 8, 40]} /><Metal kind="steel" /></mesh>
      <mesh position={[0.14 * M, 0, 0.05 * M]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.012 * M, 0.012 * M, 0.06 * M, 8]} /><Metal kind="steel" /></mesh>
    </group>}
  </group>
}
/** 中间那只罐剖开后，顶上的排气管弯向右边，接一只气体流量计；罐壁上一支温度计 */
function CutTankFittings() {
  const { r, top, dome } = TANK, y0 = (top + dome) * M
  const pipe = useMemo(() => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, y0 - 0.05 * M, -0.3 * M], [0, y0 + 0.35 * M, -0.3 * M], [0.15 * M, y0 + 0.55 * M, -0.3 * M], [0.6 * M, y0 + 0.55 * M, -0.3 * M], [0.95 * M, y0 + 0.55 * M, -0.3 * M]].map(p => new THREE.Vector3(...p)), false, 'catmullrom', 0.2), 40, 0.035 * M, 12), [y0])
  return <group>
    <mesh geometry={pipe} castShadow><Metal kind="stainless" grain="turned" /></mesh>
    {/* 流量计：一段带刻度的玻璃管夹在两块法兰之间 */}
    <group position={[1.1 * M, y0 + 0.55 * M, -0.3 * M]} rotation-z={Math.PI / 2}>
      {[-0.16, 0.16].map(y => <mesh key={y} geometry={disc(0.07 * M, 0.025 * M)} position-y={y * M - 0.0125 * M}><Metal kind="stainless" grain="turned" /></mesh>)}
      <mesh><cylinderGeometry args={[0.045 * M, 0.045 * M, 0.3 * M, 24]} /><meshPhysicalMaterial color="#cfe0e4" transparent opacity={0.3} roughness={0.05} clearcoat={1} depthWrite={false} /></mesh>
      {[-1, 1].map(s => <mesh key={s} position={[s * 0.06 * M, 0, 0]}><cylinderGeometry args={[0.008 * M, 0.008 * M, 0.34 * M, 8]} /><Metal kind="steel" /></mesh>)}
    </group>
    {/* 温度计：从罐壁斜插进去 */}
    <group position={[-(r - 0.02) * M, 1.9 * M, -0.2 * M]} rotation-z={-1.2}>
      <mesh position-y={0.2 * M}><cylinderGeometry args={[0.008 * M, 0.008 * M, 0.5 * M, 10]} /><Metal kind="stainless" grain="turned" /></mesh>
      <mesh position-y={-0.08 * M} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.06 * M, 0.06 * M, 0.03 * M, 28]} /><Metal kind="chrome" /></mesh>
    </group>
  </group>
}
/** 罐旁的工业显示屏：不锈钢立柱、铝框；屏面由第 7 课画 */
function ScreenStand() {
  const { x, z, y, w, h } = SCREEN
  return <group position={[x, 0, z]}>
    <mesh geometry={disc(0.28 * M, 0.04 * M)} receiveShadow castShadow><Metal kind="steel" grain="cast" /></mesh>
    <mesh position-y={(y - h / 2) / 2} castShadow><cylinderGeometry args={[0.05 * M, 0.05 * M, y - h / 2, 20]} /><Metal kind="stainless" grain="brushed" /></mesh>
    <RoundedBox args={[w + 0.3, h + 0.3, 0.28]} radius={0.08} position-y={y} castShadow><meshStandardMaterial color="#2a3034" metalness={0.5} roughness={0.45} /></RoundedBox>
    <mesh position={[0, y, 0.145]}><planeGeometry args={[w, h]} /><meshStandardMaterial color="#0b1216" roughness={0.3} /></mesh>
  </group>
}

// ---------- 发酵车间的试验台 ----------
/** 不锈钢试验台：台面四边下折、四条方管腿、下面一层搁板，搁板上几箱试剂 */
export const TABLE = { x: ST.l5, z: -10.4, w: 1.9 * M, d: 0.8 * M, h: 0.9 * M }
function TestTable() {
  const { x, z, w, d, h } = TABLE
  return <group position={[x, 0, z]}>
    <RoundedBox args={[w, 0.05 * M, d]} radius={0.02} position-y={h - 0.025 * M} castShadow receiveShadow><Metal kind="stainless" grain="brushed" repeat={[4, 2]} rough={0.45} /></RoundedBox>
    <mesh position={[0, h - 0.06 * M, d / 2 - 0.01]}><boxGeometry args={[w, 0.07 * M, 0.03]} /><Metal kind="stainless" grain="brushed" /></mesh>
    {[-1, 1].map(sx => [-1, 1].map(sz => <mesh key={`${sx}${sz}`} position={[sx * (w / 2 - 0.15), (h - 0.05 * M) / 2, sz * (d / 2 - 0.15)]} castShadow><boxGeometry args={[0.16, h - 0.05 * M, 0.16]} /><Metal kind="stainless" grain="brushed" /></mesh>))}
    <mesh position-y={0.2 * M} castShadow receiveShadow><boxGeometry args={[w - 0.2, 0.025 * M, d - 0.2]} /><Metal kind="stainless" grain="brushed" rough={0.5} /></mesh>
    {[-0.55, -0.15, 0.4].map((bx, i) => <RoundedBox key={i} args={[0.36 * M, 0.22 * M, 0.3 * M]} radius={0.04} position={[bx * M, 0.2 * M + 0.11 * M + 0.01, 0]} castShadow><meshStandardMaterial color={['#c9b48a', '#d7d2c4', '#b9c4c8'][i]} roughness={0.85} /></RoundedBox>)}
  </group>
}

// ---------- 冷库 ----------
/** 冷库：白色夹芯板拼的小屋，朝镜头的墙剖开；保温门、门边的气体浓度表，里面几摞苹果箱 */
function ColdStore() {
  const { x, z, w, d, h } = COLD
  const apples = useLazy('rs-apples', () => {
    const r = rng(41), gs: THREE.BufferGeometry[] = []
    for (let s = 0; s < 3; s++) for (let lv = 0; lv < 3; lv++) for (let i = 0; i < 12; i++) { const g = new THREE.SphereGeometry(0.17 + r() * 0.03, 12, 10); g.scale(1, 0.9, 1); g.translate(-2.6 + s * 2.6 + (i % 4 - 1.5) * 0.36, 0.62 + lv * 0.95 + 0.12, -1.0 + Math.floor(i / 4) * 0.36 + (r() - 0.5) * 0.05); gs.push(g) }
    return gs.length ? mergeG(gs) : null
  })
  return <group position={[x, 0, z]}>
    {/* 地台、后墙、两侧墙（有厚度）、顶板 */}
    <mesh position={[0, 0.1, 0]} receiveShadow><boxGeometry args={[w, 0.2, d]} /><meshStandardMaterial color="#a6aaa7" roughness={0.6} /></mesh>
    <mesh position={[0, h / 2, -d / 2]} receiveShadow castShadow><boxGeometry args={[w, h, 0.5]} /><meshStandardMaterial color="#eef0ec" roughness={0.5} /></mesh>
    {[-1, 1].map(s => <mesh key={s} position={[s * w / 2, h / 2, 0]} castShadow receiveShadow><boxGeometry args={[0.5, h, d]} /><meshStandardMaterial color="#eceee9" roughness={0.5} /></mesh>)}
    <mesh position={[0, h, 0]} castShadow><boxGeometry args={[w + 0.5, 0.5, d + 0.2]} /><meshStandardMaterial color="#e4e6e1" roughness={0.5} /></mesh>
    {/* 夹芯板的竖缝 */}
    {Array.from({ length: 7 }, (_, i) => -w / 2 + (i + 1) * w / 8).map(sx => <mesh key={sx} position={[sx, h / 2, -d / 2 + 0.26]}><boxGeometry args={[0.04, h, 0.02]} /><meshStandardMaterial color="#c2c5c1" /></mesh>)}
    {/* 剖面：墙的保温层（黄色聚氨酯夹在两层钢板中间） */}
    {[-1, 1].map(s => <mesh key={s} position={[s * w / 2, h / 2, d / 2 + 0.002]}><planeGeometry args={[0.4, h]} /><meshStandardMaterial color="#e7c25a" roughness={0.9} /></mesh>)}
    {/* 苹果箱：三摞木箱，每层一箱苹果 */}
    {[-2.6, 0, 2.6].map(sx => [0, 1, 2].map(lv => <group key={`${sx}${lv}`} position={[sx, 0.2 + lv * 0.95, -1.0 + 0.55]}>
      <mesh position-y={0.3} castShadow receiveShadow><boxGeometry args={[1.6, 0.6, 1.6]} /><meshStandardMaterial color="#b98a54" roughness={0.85} /></mesh>
      <mesh position-y={0.33}><boxGeometry args={[1.62, 0.08, 1.62]} /><meshStandardMaterial color="#8f6638" roughness={0.9} /></mesh>
    </group>))}
    {apples && <mesh geometry={apples} position-z={0.55} castShadow><meshPhysicalMaterial color="#b52a25" roughness={0.38} clearcoat={0.6} /></mesh>}
    {/* 后墙上的冷风机 */}
    <RoundedBox args={[3.4, 1.0, 0.9]} radius={0.12} position={[0, h - 1.2, -d / 2 + 0.75]} castShadow><meshStandardMaterial color="#d7dbd8" roughness={0.45} /></RoundedBox>
    {[-1, 0, 1].map(k => <mesh key={k} position={[k * 1.05, h - 1.2, -d / 2 + 1.21]}><circleGeometry args={[0.36, 28]} /><meshStandardMaterial color="#2b3135" roughness={0.6} /></mesh>)}
    {/* 气体浓度表：墙上的一只白色仪表盒 */}
    <RoundedBox args={[1.3, 0.9, 0.25]} radius={0.06} position={[w / 2 - 1.3, 4.9, -d / 2 + 0.38]} castShadow><meshStandardMaterial color="#f4f4f0" roughness={0.4} /></RoundedBox>
  </group>
}

// ---------- 酸奶罐 ----------
/** 小型不锈钢发酵罐：拉丝筒体、碟形封头、三条腿、顶上的压力表（指针由拓展课画） */
export function YogurtTank() {
  const { r, h } = YOG
  const body = useMemo(() => lathe([[0, 0.9], [r * 0.5, 0.95], [r * 0.92, 1.15], [r, 1.45], [r, 0.9 + h], [r * 0.92, 1.15 + h], [r * 0.5, 1.33 + h], [0.2, 1.36 + h], [0.2, 1.5 + h], [0, 1.5 + h]], { segs: 48 }), [r, h])
  return <group>
    <mesh geometry={body} castShadow receiveShadow><Metal kind="stainless" grain="brushed" repeat={[4, 2]} /></mesh>
    {[0, 1, 2].map(k => { const a = k * Math.PI * 2 / 3 + 0.5; return <mesh key={k} position={[Math.cos(a) * r * 0.8, 0.6, Math.sin(a) * r * 0.8]} castShadow><cylinderGeometry args={[0.06, 0.06, 1.2, 12]} /><Metal kind="stainless" grain="brushed" /></mesh> })}
    <group position-y={h + 1.62}>
      <mesh rotation-x={Math.PI / 2}><cylinderGeometry args={[0.36, 0.36, 0.14, 32]} /><Metal kind="chrome" /></mesh>
      <mesh position-z={0.071}><circleGeometry args={[0.32, 32]} /><meshStandardMaterial color="#f6f5ef" roughness={0.4} /></mesh>
    </group>
  </group>
}

// ---------- 东门和跑道 ----------
const grassTex = () => { const t = makeGround('#6f8a4a', '96,120,60', '70,92,46', 9); t.repeat.set(16, 16); return t }
const trackTex = () => {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d')!, r = rng(7)
  g.fillStyle = '#a5463a'; g.fillRect(0, 0, 512, 128)
  for (let i = 0; i < 6000; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '70,26,20' : '200,110,96'},${0.2 + r() * 0.2})`; g.fillRect(r() * 512, r() * 128, 1, 1) }
  g.fillStyle = '#f2eee6'; for (const y of [3, 43, 84, 124]) g.fillRect(0, y - 2, 512, 3)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.repeat.set(4, 1); t.anisotropy = 8; return t
}
function Yard() {
  const grass = useLazy('rs-grass', grassTex), track = useLazy('rs-track', trackTex)
  const fence = useMemo(() => { const gs: THREE.BufferGeometry[] = []; for (let x = RUN.x0 - 2; x < RUN.x1 + 14; x += 2.4) { const p = new THREE.BoxGeometry(0.12, 4.4, 0.12); p.translate(x, 2.2, -16); gs.push(p) } for (const y of [1.2, 3.0, 4.2]) { const b = new THREE.BoxGeometry(RUN.x1 - RUN.x0 + 16, 0.08, 0.06); b.translate((RUN.x0 + RUN.x1) / 2 + 6, y, -16); gs.push(b) } return mergeG(gs) }, [])
  return <group>
    <mesh position={[HALL.x1 + 60, -0.02, 0]} rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[120, 160]} /><meshStandardMaterial key={grass ? 1 : 0} map={grass} color={grass ? '#ffffff' : '#6f8a4a'} roughness={0.95} /></mesh>
    <mesh position={[(RUN.x0 + RUN.x1) / 2 + 6, 0.02, RUN.z]} rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[RUN.x1 - RUN.x0 + 16, RUN.w]} /><meshStandardMaterial key={track ? 1 : 0} map={track} color={track ? '#ffffff' : '#a5463a'} roughness={0.85} /></mesh>
    <mesh geometry={fence} castShadow><meshStandardMaterial color="#5b6a5e" metalness={0.4} roughness={0.5} /></mesh>
    {/* 远处一排厂房，挡住地平线 */}
    {[[RUN.x0 + 4, 14, 9], [RUN.x0 + 22, 18, 12], [RUN.x0 + 42, 12, 8]].map(([bx, w, hh]) => <group key={bx} position={[bx, 0, -34]}>
      <mesh position-y={hh / 2} castShadow receiveShadow><boxGeometry args={[w, hh, 10]} /><meshStandardMaterial color="#b9b5aa" roughness={0.8} /></mesh>
      <mesh position={[0, hh + 0.3, 0]}><boxGeometry args={[w + 0.6, 0.6, 10.6]} /><meshStandardMaterial color="#7b7f80" roughness={0.6} /></mesh>
      {Array.from({ length: Math.floor(w / 3) }, (_, i) => <mesh key={i} position={[-w / 2 + 1.8 + i * 3, hh * 0.6, 5.01]}><planeGeometry args={[1.8, 1.4]} /><meshStandardMaterial color="#5d7480" roughness={0.2} metalness={0.4} /></mesh>)}
    </group>)}
    {/* 东墙：大门洞两侧的墙垛和门楣 */}
    {[[-11, 6], [9, 6]].map(([z0, w]) => <mesh key={z0} position={[HALL.x1 + 0.2, HALL.h / 2, z0 + w / 2 - 2]} castShadow receiveShadow><boxGeometry args={[0.4, HALL.h, w * 1.6]} /><meshStandardMaterial color="#cfd3d0" roughness={0.75} /></mesh>)}
    <mesh position={[HALL.x1 + 0.2, HALL.h - 4, 0]}><boxGeometry args={[0.4, 8, 12]} /><meshStandardMaterial color="#cfd3d0" roughness={0.75} /></mesh>
  </group>
}
function PlantInner() {
  return <group>
    {TANKS.xs.map(x => <group key={x} position={[x, 0, TANKS.z]}>{x === ST.tank ? <><Tank cut /><CutTankFittings /></> : <Tank />}</group>)}
    <ScreenStand />
    <TestTable />
    <ColdStore />
    {YOG.xs.map(x => <group key={x} position={[x, 0, YOG.z]}><YogurtTank /></group>)}
    <Yard />
  </group>
}
export const Plant = memo(PlantInner)
