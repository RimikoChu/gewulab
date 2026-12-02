// 机房东头的器材：驱动气泵的一台小型发动机（机体、缸盖、飞轮、排气管、冷却水管），机旁立着一块示功图显示屏（p–V 图）；
// 屏前一张台子上是一只和第 6 课同样的气缸模型，左边是高温热库（燃烧器），右边是低温热库（冷却水箱），哪一边在传热哪一边亮。
// 只画样子：状态点在哪、走过了哪几段、冷却水开没开，都由这一课传进来。屏上的图是用画布画的。
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { ForceArrow, Metal, disc, shell } from '@/lab-kit'
import { BAY, COL, HALL, TOP } from './layout'
import { CORNERS, type Corner } from './physics'
import { Bolts, Hose, glass, once, paint, plastic, rubber } from './gear'
import { signTex } from './mats'
import { LabTable } from './station3'

/** 屏、台子、气缸模型的位置 */
export const BAYE = { x: BAY.engine.x, screenY: 2.0, screenZ: -10.3, sw: 1.9, sh: 1.2, tableZ: -9.55, k: 1.7, cyl: { r: 0.06, x0: -0.16 } }
const perL = 0.05                                     // 气缸模型上每升画多长（示意）
const ORDER: Corner[] = ['A', 'B', 'C', 'D']

/** 示功图屏上的画：坐标、矩形的四条边（走过的实线、没走的虚线）、状态点、净功的面积 */
function useScreen({ walked, at, fill, stuck }: { walked: number; at: { p: number; V: number }; fill: boolean; stuck: boolean }) {
  const { tex, ctx, c } = useMemo(() => {
    const c = document.createElement('canvas'); c.width = 1280; c.height = 800
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
    return { tex: t, ctx: c.getContext('2d')!, c }
  }, [])
  useEffect(() => {
    const g = ctx, W = c.width, H = c.height, l = 150, r = 70, t = 70, b = 120
    const X = (V: number) => l + V / 6 * (W - l - r), Y = (p: number) => H - b - p / 2.5 * (H - b - t)
    g.fillStyle = '#0b1419'; g.fillRect(0, 0, W, H)
    g.strokeStyle = 'rgba(255,255,255,0.08)'; g.lineWidth = 2
    for (let v = 1; v <= 6; v++) { g.beginPath(); g.moveTo(X(v), t); g.lineTo(X(v), H - b); g.stroke() }
    for (let p = 0.5; p <= 2.5; p += 0.5) { g.beginPath(); g.moveTo(l, Y(p)); g.lineTo(W - r, Y(p)); g.stroke() }
    g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineWidth = 3; g.beginPath(); g.moveTo(l, t - 20); g.lineTo(l, H - b); g.lineTo(W - r + 20, H - b); g.stroke()
    g.fillStyle = 'rgba(255,255,255,0.7)'; g.font = '600 34px ui-sans-serif, Arial'; g.textAlign = 'center'
    for (let v = 0; v <= 6; v++) g.fillText(String(v), X(v), H - b + 44)
    g.textAlign = 'right'; for (let p = 0; p <= 2.5; p += 0.5) g.fillText(p.toFixed(1), l - 16, Y(p) + 12)
    g.textAlign = 'left'; g.font = '600 32px "PingFang SC", sans-serif'; g.fillText('p / 10⁵ Pa', 20, 44); g.textAlign = 'right'; g.fillText('V / L', W - 20, H - 24)
    const P = ORDER.map(k => [X(CORNERS[k].V), Y(CORNERS[k].p / 1e5)] as [number, number])
    if (fill) { g.fillStyle = 'rgba(255,210,74,0.22)'; g.beginPath(); P.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); g.fillStyle = '#ffd24a'; g.font = '700 48px ui-sans-serif, Arial'; g.textAlign = 'center'; g.fillText('240 J', (P[0][0] + P[2][0]) / 2, (P[0][1] + P[2][1]) / 2 + 16) }
    const cols = [COL.Qin, COL.Qin, COL.Qout, COL.Qout]
    for (let i = 0; i < 4; i++) {
      const [a, b2] = [P[i], P[(i + 1) % 4]], done = i < walked
      g.strokeStyle = done ? cols[i] : 'rgba(255,255,255,0.25)'; g.lineWidth = done ? 8 : 3; g.setLineDash(done ? [] : [14, 12])
      if (stuck && i === 2) { g.strokeStyle = '#ff5a4a'; g.lineWidth = 4; g.setLineDash([10, 10]) }
      g.beginPath(); g.moveTo(...a); g.lineTo(...b2); g.stroke(); g.setLineDash([])
    }
    if (stuck) { const [x, y] = [(P[2][0] + P[3][0]) / 2, (P[2][1] + P[3][1]) / 2]; g.strokeStyle = '#ff5a4a'; g.lineWidth = 8; g.beginPath(); g.moveTo(x - 26, y - 26); g.lineTo(x + 26, y + 26); g.moveTo(x + 26, y - 26); g.lineTo(x - 26, y + 26); g.stroke() }
    g.font = '700 46px ui-sans-serif, Arial'; g.fillStyle = '#ffffff'
    ORDER.forEach((k, i) => { const [x, y] = P[i]; g.textAlign = i === 0 || i === 1 ? 'right' : 'left'; g.fillText(k, x + (i < 2 ? -18 : 18), y + (i === 1 || i === 2 ? -14 : 44)) })
    g.fillStyle = '#7fe3d4'; g.beginPath(); g.arc(X(at.V), Y(at.p / 1e5), 16, 0, Math.PI * 2); g.fill()
    g.strokeStyle = '#ffffff'; g.lineWidth = 4; g.stroke()
    tex.needsUpdate = true
  }, [walked, at.p, at.V, fill, stuck, ctx, c, tex])
  return tex
}

const ENG = once(() => ({ fly: disc(0.32, 0.08, { hole: 0.04, chamfer: 0.01 }), barrel: shell([[0.068, 0], [0.068, 0.42]], 0.006, { segs: 48 }) }))

/** 驱动气泵的发动机：机体、缸盖和气门罩、飞轮、排气管伸到墙外、冷却水管 */
function Engine() {
  const fly = useRef<THREE.Mesh>(null)
  useFrame((_, d) => { if (fly.current) fly.current.rotation.y += Math.min(d, 0.05) * 2.2 })
  const g = ENG()
  return <group position={[BAYE.x - 1.65, 0, -10.3]} rotation-y={0.35}>
    <mesh position-y={0.12} receiveShadow castShadow><boxGeometry args={[1.8, 0.24, 0.9]} />{paint('#3c464f', 0.6)}</mesh>
    <RoundedBox args={[1.0, 0.62, 0.6]} radius={0.05} smoothness={3} position={[-0.1, 0.55, 0]} castShadow>{paint('#2f5f8c', 0.4)}</RoundedBox>
    <RoundedBox args={[0.9, 0.26, 0.5]} radius={0.04} smoothness={3} position={[-0.1, 0.99, 0]} castShadow><Metal kind="aluminum" grain="cast" /></RoundedBox>
    <RoundedBox args={[0.8, 0.1, 0.36]} radius={0.04} smoothness={3} position={[-0.1, 1.16, 0]} castShadow>{paint('#c8372d', 0.35)}</RoundedBox>
    {[-0.4, -0.1, 0.2].map(x => <group key={x} position={[x, 1.21, 0]}><Bolts n={2} R={0.12} size={0.02} h={0.015} /></group>)}
    <mesh ref={fly} geometry={g.fly} position={[0.62, 0.55, 0]} rotation-z={Math.PI / 2} castShadow><Metal kind="iron" grain="cast" /></mesh>
    <mesh position={[0.52, 0.55, 0]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.05, 0.05, 0.16, 20]} /><Metal kind="steel" grain="turned" /></mesh>
    {/* 排气管：从缸盖出来，往上拐，伸到墙外 */}
    <Hose pts={[[-0.55, 0.95, -0.1], [-0.85, 1.05, -0.3], [-0.95, 1.7, -0.6], [-0.95, 2.8, -1.4]]} r={0.045} color="#6b5a4a" />
    <Hose pts={[[0.25, 0.9, 0.3], [0.5, 0.7, 0.6], [1.2, 0.45, 0.9]]} r={0.025} color="#1d2124" />
    <Hose pts={[[0.25, 0.6, 0.3], [0.6, 0.35, 0.7], [1.25, 0.25, 0.95]]} r={0.025} color="#1d2124" />
  </group>
}

/**
 * 机房东头。walked：这一圈走过了几段；at：状态点；fill：画出净功的面积；stuck：冷却水关了、C→D 走不下去；
 * V：气缸模型里气体的体积（L）；T：温度（K）；hot、cold：正在从高温热库吸热、向低温热库放热（0–1 表示热流粗细）；water：冷却水开着
 */
export function EngineBay({ walked = 0, at = CORNERS.A, fill = false, stuck = false, V = 2.4, T = 300, hot = 0, cold = 0, water = true }: { walked?: number; at?: { p: number; V: number }; fill?: boolean; stuck?: boolean; V?: number; T?: number; hot?: number; cold?: number; water?: boolean }) {
  const screen = useScreen({ walked, at, fill, stuck })
  const g = ENG(), R = BAYE.cyl.r, px = BAYE.cyl.x0 + V * perL
  const gasCol = useMemo(() => new THREE.Color(), [])
  gasCol.set('#e9f4ff').lerp(new THREE.Color(COL.hot), Math.min(1, Math.max(0, (T - 300) / 600)))
  const ty = TOP + 0.16
  return <group>
    <Engine />
    {/* 示功图屏：立在地上的大屏 */}
    <group position={[BAYE.x, BAYE.screenY, BAYE.screenZ]}>
      <RoundedBox args={[BAYE.sw + 0.12, BAYE.sh + 0.12, 0.08]} radius={0.03} smoothness={2} castShadow>{plastic('#171c20', 0.45)}</RoundedBox>
      <mesh position-z={0.041}><planeGeometry args={[BAYE.sw, BAYE.sh]} /><meshBasicMaterial map={screen} toneMapped={false} /></mesh>
      <mesh position={[0, BAYE.sh / 2 + 0.14, 0]}><planeGeometry args={[0.8, 0.13]} /><meshStandardMaterial map={signTex(['示功图'], '#171c20', '#cfe3ee', 384, 64)} roughness={0.6} /></mesh>
      {[-0.6, 0.6].map(x => <mesh key={x} position={[x, -BAYE.screenY / 2 - 0.05, -0.06]}><boxGeometry args={[0.07, BAYE.screenY - 0.5, 0.07]} /><Metal kind="steel" grain="brushed" /></mesh>)}
      <mesh position={[0, -BAYE.screenY + 0.02, -0.06]}><boxGeometry args={[1.6, 0.04, 0.5]} /><Metal kind="steel" grain="brushed" /></mesh>
    </group>
    {/* 屏前的台子：燃烧器、气缸模型、冷却水箱 */}
    <group position={[BAYE.x, 0, BAYE.tableZ]}><LabTable w={2.3} d={0.7} drawers={false} /></group>
    <group position={[BAYE.x, TOP, BAYE.tableZ]} scale={BAYE.k}><group position-y={ty - TOP}>
      {/* 气缸：玻璃缸筒、缸盖、活塞 */}
      <mesh geometry={g.barrel} rotation-z={-Math.PI / 2} position-x={BAYE.cyl.x0} renderOrder={4}>{glass(0.2)}</mesh>
      <mesh position-x={BAYE.cyl.x0 - 0.012} rotation-z={Math.PI / 2}><cylinderGeometry args={[R + 0.02, R + 0.02, 0.024, 32]} /><Metal kind="aluminum" grain="turned" /></mesh>
      <mesh position-x={(BAYE.cyl.x0 + px) / 2} rotation-z={Math.PI / 2} renderOrder={3}><cylinderGeometry args={[R - 0.003, R - 0.003, Math.max(0.002, px - BAYE.cyl.x0), 32]} /><meshStandardMaterial color={gasCol} emissive={gasCol} emissiveIntensity={0.25} transparent opacity={0.55} depthWrite={false} /></mesh>
      <mesh position-x={px + 0.012} rotation-z={Math.PI / 2} castShadow><cylinderGeometry args={[R - 0.004, R - 0.004, 0.024, 32]} /><Metal kind="steel" grain="turned" /></mesh>
      <mesh position-x={px + 0.15} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.008, 0.008, 0.26, 12]} /><Metal kind="chrome" /></mesh>
      {[-0.08, 0.2].map(x => <mesh key={x} position={[x, -R - 0.05, 0]}><boxGeometry args={[0.03, 0.1, 0.12]} />{paint('#3b4a55', 0.5)}</mesh>)}
      {/* 高温热库：燃烧器，传热时发红 */}
      <group position={[-0.55, -0.12, 0]}>
        <RoundedBox args={[0.3, 0.2, 0.26]} radius={0.02} smoothness={2} position-y={0.1} castShadow>{paint('#4a3a32', 0.5)}</RoundedBox>
        {[0, 1, 2, 3].map(i => <mesh key={i} position={[-0.09 + i * 0.06, 0.205, 0]}><boxGeometry args={[0.04, 0.012, 0.2]} /><meshStandardMaterial color="#5a2a1a" emissive="#ff5a1a" emissiveIntensity={0.3 + hot * 2.6} /></mesh>)}
        <mesh position-y={0.23}><boxGeometry args={[0.3, 0.02, 0.26]} /><Metal kind="iron" grain="cast" /></mesh>
      </group>
      {/* 低温热库：冷却水箱，玻璃前脸看得见水位 */}
      <group position={[0.62, -0.12, 0]}>
        <mesh position-y={0.14} renderOrder={4}><boxGeometry args={[0.32, 0.28, 0.26]} />{glass(0.14)}</mesh>
        {water && <mesh position-y={0.12} renderOrder={3}><boxGeometry args={[0.31, 0.22, 0.25]} /><meshStandardMaterial color="#4aa3c8" transparent opacity={0.45 + cold * 0.3} emissive="#2a7fb0" emissiveIntensity={cold * 0.8} depthWrite={false} /></mesh>}
        {[-1, 1].flatMap(a => [-1, 1].map(b => <mesh key={`${a}${b}`} position={[a * 0.16, 0.14, b * 0.13]}><boxGeometry args={[0.012, 0.28, 0.012]} /><Metal kind="aluminum" /></mesh>))}
        <mesh position={[0.17, 0.24, 0]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.012, 0.012, 0.06, 12]} /><Metal kind="brass" /></mesh>
        <group position={[0.2, 0.24, 0]} rotation-x={water ? 0 : Math.PI / 2}><mesh position-y={0.04}><boxGeometry args={[0.014, 0.08, 0.01]} />{rubber('#2b5f93')}</mesh></group>
      </group>
      {/* 热流：燃烧器到气缸（橙），气缸到水箱（蓝），粗细按热量 */}
      {hot > 0.01 && <ForceArrow tip={[BAYE.cyl.x0 - 0.04, 0, 0.05]} dir={[1, 0.35, 0]} len={0.32} color={COL.Qin} thick={0.08 + hot * 0.16} opacity={0.9} />}
      {cold > 0.01 && <ForceArrow tip={[0.48, 0.02, 0.05]} dir={[1, -0.3, 0]} len={0.2} color={COL.Qout} thick={0.08 + cold * 0.16} opacity={0.9} />}
    </group></group>
    {/* 后墙边：散热水箱和几只油桶 */}
    <group position={[BAYE.x + 3.6, 0, HALL.z0 + 0.5]} scale={0.7}>
      <RoundedBox args={[1.2, 1.4, 0.4]} radius={0.03} smoothness={2} position-y={0.7} castShadow>{paint('#5b646c', 0.5)}</RoundedBox>
      {Array.from({ length: 14 }, (_, i) => <mesh key={i} position={[-0.5 + i * 0.077, 0.75, 0.205]}><boxGeometry args={[0.02, 1.1, 0.01]} /><Metal kind="aluminum" /></mesh>)}
    </group>
    {[0, 1].map(i => <mesh key={i} position={[BAYE.x - 4.2 + i * 0.65, 0.45, HALL.z0 + 0.6]} castShadow><cylinderGeometry args={[0.29, 0.29, 0.9, 32]} />{paint(['#2f6db2', '#c8372d'][i], 0.4)}</mesh>)}
  </group>
}
