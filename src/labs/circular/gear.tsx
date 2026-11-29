// 维修区停车坪上的器材：工作台、轮胎平衡机、卡丁车后桥台架、向心力演示器、圆锥摆、戴工作手套的手。
// 尺寸按实物；会动的部分由参数驱动（转角、露出的格数、摆角），这里不做计算。
import { useMemo, type ReactNode } from 'react'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Led, Metal, Painted, disc, lathe, mergeParts, shell, type Part } from '@/lab-kit'
import { Wheel } from './car'
import { FONT, box, canvas, cyl, makeGrid, makeSign, once, rep, tex } from './mats'
import { CONE, KART, WHEEL } from './physics'

/** 工作台：钢架、厚木台面、下层搁板。台面高 0.86 m */
export const BENCH_H = 0.86
export function Bench({ w = 1.8, d = 0.8 }: { w?: number; d?: number }) {
  const g = useMemo(() => {
    const P: Part[] = [], st = '#3d4349'
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.push(box(sx * (w / 2 - 0.06), 0, sz * (d / 2 - 0.06), 0.05, BENCH_H - 0.05, 0.05, st), cyl(sx * (w / 2 - 0.06), 0, sz * (d / 2 - 0.06), 0.035, 0.02, '#17191c'))
    for (const sz of [-1, 1]) P.push(box(0, BENCH_H - 0.11, sz * (d / 2 - 0.06), w - 0.12, 0.06, 0.04, st), box(0, 0.2, sz * (d / 2 - 0.06), w - 0.12, 0.04, 0.04, st))
    for (const sx of [-1, 1]) P.push(box(sx * (w / 2 - 0.06), BENCH_H - 0.11, 0, 0.04, 0.06, d - 0.12, st), box(sx * (w / 2 - 0.06), 0.2, 0, 0.04, 0.04, d - 0.12, st))
    P.push(box(0, 0.24, 0, w - 0.1, 0.02, d - 0.1, '#6f757b'))
    return mergeParts(P)
  }, [w, d])
  return <group>
    <mesh geometry={g} castShadow receiveShadow><Painted rough={0.5} metal={0.5} /></mesh>
    <RoundedBox args={[w, 0.05, d]} radius={0.012} position={[0, BENCH_H - 0.025, 0]} castShadow receiveShadow><meshStandardMaterial color="#a8763f" roughness={0.6} /></RoundedBox>
    <mesh position={[0, BENCH_H - 0.025, d / 2 + 0.0005]}><planeGeometry args={[w - 0.03, 0.012]} /><meshStandardMaterial color="#6d4a24" roughness={0.8} /></mesh>
  </group>
}

/** 戴着工作手套的手，带一截袖子：灰色针织手背，掌心和手指是深色的防滑胶面，腕口一圈收口。
 *  握着一根竖直小把手的姿势：把手沿 y 轴穿过原点，四指从 +x 一侧绕过去，小臂朝 +z 伸出 */
export function Glove() {
  const knit = <meshStandardMaterial color="#8a8f96" roughness={0.95} />, grip = <meshStandardMaterial color="#262b31" roughness={0.7} />
  const fingers = [-0.03, -0.01, 0.01, 0.03]
  return <group>
    {/* 手掌在把手的 +z 一侧，立着 */}
    <RoundedBox args={[0.03, 0.088, 0.085]} radius={0.012} position={[-0.022, 0, 0.05]} castShadow>{knit}</RoundedBox>
    <RoundedBox args={[0.012, 0.08, 0.075]} radius={0.005} position={[-0.006, 0, 0.048]}>{grip}</RoundedBox>
    {/* 四指：两节，绕着把手弯回来 */}
    {fingers.map((y, i) => <group key={i} position={[0, y, 0]}>
      <mesh position={[-0.004, 0, -0.012]} rotation-x={Math.PI / 2} castShadow><capsuleGeometry args={[0.0095, 0.03, 6, 10]} />{grip}</mesh>
      <mesh position={[0.016, 0, -0.014 + (i % 2) * 0.002]} rotation={[Math.PI / 2, 0, 1.0]} castShadow><capsuleGeometry args={[0.009, 0.022, 6, 10]} />{grip}</mesh>
      <mesh position={[0.024, 0, 0.006]} rotation-x={Math.PI / 2} castShadow><capsuleGeometry args={[0.0088, 0.016, 6, 10]} />{grip}</mesh>
    </group>)}
    {/* 拇指：从上面压住 */}
    <mesh position={[0.006, 0.05, 0.026]} rotation={[1.1, 0, -0.5]} castShadow><capsuleGeometry args={[0.011, 0.04, 6, 10]} />{grip}</mesh>
    {/* 腕口、袖子 */}
    <mesh position={[-0.022, 0, 0.112]} rotation-x={Math.PI / 2} castShadow><cylinderGeometry args={[0.04, 0.036, 0.05, 20]} /><meshStandardMaterial color="#5d6168" roughness={0.95} /></mesh>
    <mesh position={[-0.022, 0, 0.139]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.041, 0.041, 0.008, 20]} /><meshStandardMaterial color="#c8322b" roughness={0.9} /></mesh>
    <mesh position={[-0.022, -0.008, 0.33]} rotation-x={Math.PI / 2 - 0.04} castShadow><cylinderGeometry args={[0.052, 0.046, 0.4, 20]} /><meshStandardMaterial color="#22344d" roughness={0.92} /></mesh>
  </group>
}

// ---------- 轮胎平衡机 ----------
export const BAL = { axle: 0.92 }
/** 弧形的尾迹：圆心在轴上，半径 r，往转动的反方向拖 */
function Trail({ r, color, on, arc }: { r: number; color: string; on: boolean; arc: number }) {
  return <mesh position={[0, 0, 0.002]} visible={on} renderOrder={5}><ringGeometry args={[r - 0.012, r + 0.012, 40, 1, 0, Math.max(0.05, arc)]} /><meshBasicMaterial color={color} transparent opacity={0.55} depthWrite={false} toneMapped={false} side={THREE.DoubleSide} /></mesh>
}
/** 轮胎平衡机：机箱、伸出来的主轴、锥套和快速螺母、显示屏；装着一只赛车轮胎。angle：车轮转过的角度；spinning：转着（显示尾迹）；screen：屏上的字 */
export function Balancer({ angle, spinning, screen, arc = 1 }: { angle: number; spinning: boolean; screen: string; arc?: number }) {
  const g = useMemo(() => {
    const P: Part[] = [], c = '#8f1d19', dk = '#22262b', gy = '#3a3f45'
    // 机箱：底座、箱体、顶盘（放配重块的格子）、侧面的锥套挂钉
    P.push(box(-0.22, 0, -0.52, 0.86, 0.05, 0.62, dk), box(-0.22, 0.05, -0.52, 0.8, 0.86, 0.54, c), box(-0.22, 0.91, -0.52, 0.84, 0.035, 0.58, dk))
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) P.push(box(-0.5 + i * 0.19, 0.945, -0.64 + j * 0.24, 0.16, 0.03, 0.2, gy))
    P.push(box(-0.22, 0.975, -0.8, 0.84, 0.05, 0.03, dk))
    for (let i = 0; i < 3; i++) P.push({ p: [-0.63, 0.7 - i * 0.2, -0.5], s: [0.012, 0.1, 0], c: '#b9bcc0', cyl: true, r: [0, 0, Math.PI / 2] }, { p: [-0.66, 0.7 - i * 0.2, -0.5], s: [0.05 - i * 0.008, 0.035, 0], c: '#c9ccd0', cyl: true, r: [0, 0, Math.PI / 2] })
    // 机头：主轴从这里伸出来；上面是显示屏和按键面板
    P.push(box(0.3, 0.05, -0.52, 0.3, 1.0, 0.5, c), box(0.3, 1.05, -0.52, 0.32, 0.03, 0.52, dk), box(-0.1, 1.0, -0.76, 0.06, 0.5, 0.06, dk), box(-0.1, 1.42, -0.7, 0.62, 0.34, 0.1, dk), box(-0.1, 1.4, -0.647, 0.56, 0.3, 0.004, gy))
    for (let i = 0; i < 6; i++) P.push(box(-0.3 + (i % 3) * 0.07, 1.45 + Math.floor(i / 3) * 0.07, -0.643, 0.045, 0.045, 0.006, i === 0 ? '#3d8d6a' : i === 5 ? '#c8322b' : '#d5d8da'))
    P.push(box(-0.22, 0.35, -0.247, 0.7, 0.012, 0.004, '#e9e6dc'), box(-0.4, 0.62, -0.247, 0.2, 0.09, 0.004, '#e9e6dc'), box(0.3, 0.4, -0.267, 0.2, 0.012, 0.004, '#e9e6dc'))
    P.push(box(0.36, 0.12, -0.23, 0.12, 0.03, 0.2, '#e2b534'), box(0.36, 0.05, -0.3, 0.03, 0.09, 0.03, dk))                  // 脚踏刹车
    return mergeParts(P)
  }, [])
  const cone = useMemo(() => { const k = lathe([[0, 0], [0.085, 0], [0.085, 0.02], [0.035, 0.07], [0.035, 0.1], [0.06, 0.1], [0.06, 0.13], [0, 0.13]], { segs: 32 }); k.rotateX(Math.PI / 2); return k }, [])
  // 护罩：车轮上方后半圈的一片弧形罩子
  const hood = useMemo(() => { const k = new THREE.CylinderGeometry(0.44, 0.44, 0.34, 40, 1, true, Math.PI * 0.12, Math.PI * 0.62); k.rotateX(Math.PI / 2); return k }, [])
  return <group>
    <mesh geometry={g} castShadow receiveShadow><Painted rough={0.42} metal={0.25} /></mesh>
    <Led text={screen} w={0.26} h={0.14} position={[0.02, 1.6, -0.644]} />
    <mesh geometry={hood} position={[0, BAL.axle, -0.02]} rotation-z={Math.PI * 0.12} castShadow><meshStandardMaterial color="#2a2e33" roughness={0.5} metalness={0.3} side={THREE.DoubleSide} /></mesh>
    <mesh position={[0.3, BAL.axle + 0.3, -0.24]} rotation-z={-0.5} castShadow><boxGeometry args={[0.05, 0.36, 0.05]} /><meshStandardMaterial color="#2a2e33" roughness={0.5} metalness={0.3} /></mesh>
    {/* 主轴和法兰 */}
    <mesh position={[0, BAL.axle, -0.12]} rotation-x={Math.PI / 2} castShadow><cylinderGeometry args={[0.02, 0.02, 0.5, 20]} /><Metal kind="steel" grain="turned" /></mesh>
    <mesh position={[0, BAL.axle, -0.2]} rotation-x={Math.PI / 2} castShadow><cylinderGeometry args={[0.1, 0.1, 0.05, 32]} /><Metal kind="steel" grain="turned" /></mesh>
    <group position={[0, BAL.axle, 0]} rotation-z={-angle}>
      <group scale={[1, 1, 1.12]}><Wheel /></group>
      <mesh geometry={cone} position={[0, 0, 0.1]} castShadow><Metal kind="aluminum" grain="turned" /></mesh>
      {/* 两个标记：A 在轮胎外缘，B 在轮辐上 */}
      <mesh position={[WHEEL.rA, 0, 0.132]}><circleGeometry args={[0.022, 20]} /><meshBasicMaterial color="#ffd23f" toneMapped={false} /></mesh>
      <mesh position={[WHEEL.rB, 0, 0.132]}><circleGeometry args={[0.02, 20]} /><meshBasicMaterial color="#ff5a4d" toneMapped={false} /></mesh>
      <group position={[0, 0, 0.132]}><Trail r={WHEEL.rA} color="#ffd23f" on={spinning} arc={arc} /><Trail r={WHEEL.rB} color="#ff5a4d" on={spinning} arc={arc} /></group>
    </group>
  </group>
}

// ---------- 卡丁车后桥台架 ----------
export const AXLE_Y = 0.42
const SPAN = 0.42          // 两只链轮的轴距
/** 链轮：一圈齿的薄盘 */
function sprocket(r: number, teeth: number) {
  const s = new THREE.Shape()
  for (let i = 0; i < teeth; i++) { const a = i / teeth * Math.PI * 2, d = Math.PI / teeth; for (const [k, rr] of [[-0.55, r - 0.006], [-0.2, r + 0.004], [0.2, r + 0.004], [0.55, r - 0.006]] as const) { const x = Math.cos(a + k * d) * rr, y = Math.sin(a + k * d) * rr; if (i === 0 && k === -0.55) s.moveTo(x, y); else s.lineTo(x, y) } }
  s.closePath()
  const hole = new THREE.Path(); hole.absarc(0, 0, Math.max(0.008, r * 0.22), 0, Math.PI * 2, true); s.holes.push(hole)
  if (r > 0.08) for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, h = new THREE.Path(); h.absarc(Math.cos(a) * r * 0.6, Math.sin(a) * r * 0.6, r * 0.16, 0, Math.PI * 2, true); s.holes.push(h) }
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: false, curveSegments: 10 }); g.translate(0, 0, -0.003)
  return g
}
/** 链条走的一圈：两段切线加两段圆弧。返回按长度取点的函数和总长 */
function chainPath() {
  const { r1, r2 } = KART, be = Math.asin((r2 - r1) / SPAN), L = SPAN * Math.cos(be), a2 = (Math.PI + 2 * be) * r2, a1 = (Math.PI - 2 * be) * r1, total = 2 * L + a1 + a2
  // 大链轮在原点，小链轮在 −x 方向 SPAN 处
  const at = (d0: number): [number, number, number] => {
    let d = ((d0 % total) + total) % total
    const up = Math.PI / 2 + be                                         // 上面那条切线在两只轮上的切点方向
    if (d < L) { const k = d / L; return [-SPAN + r1 * Math.cos(up) + (SPAN + (r2 - r1) * Math.cos(up)) * k, r1 * Math.sin(up) + (r2 - r1) * Math.sin(up) * k, be] }
    d -= L
    if (d < a2) { const a = up - d / r2; return [r2 * Math.cos(a), r2 * Math.sin(a), a - Math.PI / 2] }
    d -= a2
    if (d < L) { const k = d / L; return [r2 * Math.cos(-up) + (-SPAN + (r1 - r2) * Math.cos(up)) * k, -r2 * Math.sin(up) + (r2 - r1) * Math.sin(up) * k, Math.PI - be] }
    d -= L
    const a = -up - d / r1 + 0; return [-SPAN + r1 * Math.cos(a), r1 * Math.sin(a), a - Math.PI / 2]
  }
  return { at, total }
}
/** 卡丁车后桥：钢管台架上横着一根后轴，两头是后轮，靠外是大链轮；旁边的电机带小链轮，滚子链连着。travel：链条走过的长度（m） */
export function KartAxle({ travel }: { travel: number }) {
  const path = useMemo(chainPath, []), g1 = useMemo(() => sprocket(KART.r1, 10), []), g2 = useMemo(() => sprocket(KART.r2, 30), [])
  const frame = useMemo(() => {
    const P: Part[] = [], c = '#2f6f9f'
    for (const z of [-0.78, 0.02]) { P.push(box(0, 0, z, 0.5, 0.04, 0.05, c), box(0, 0.04, z, 0.05, AXLE_Y - 0.085, 0.05, c), box(0, AXLE_Y - 0.05, z, 0.11, 0.1, 0.07, '#3a3d41')) }
    P.push(box(0, 0, -0.38, 0.05, 0.04, 0.85, c), box(-0.2, 0.0, 0.02, 0.05, 0.04, 0.5, c))
    P.push(box(-SPAN, 0, 0.04, 0.26, 0.03, 0.3, '#3a3d41'), box(-SPAN, 0.03, 0.02, 0.1, AXLE_Y - 0.11, 0.14, '#2f6f9f'), box(-SPAN, AXLE_Y - 0.09, 0.02, 0.16, 0.02, 0.18, '#3a3d41'))           // 电机座
    return mergeParts(P)
  }, [])
  const links = useMemo(() => Array.from({ length: 46 }, (_, i) => i), [])
  const a1 = travel / KART.r1, a2 = travel / KART.r2, zc = 0.2
  return <group>
    <mesh geometry={frame} castShadow receiveShadow><Painted rough={0.45} metal={0.4} /></mesh>
    {/* 电机：机壳、散热筋、出轴 */}
    <group position={[-SPAN, AXLE_Y, 0.02]}>
      <mesh rotation-x={Math.PI / 2} castShadow><cylinderGeometry args={[0.07, 0.07, 0.2, 28]} /><meshStandardMaterial color="#2f6f9f" roughness={0.4} metalness={0.3} /></mesh>
      {Array.from({ length: 7 }, (_, i) => <mesh key={i} position={[0, 0, -0.075 + i * 0.025]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.078, 0.078, 0.006, 28]} /><meshStandardMaterial color="#b9bec4" roughness={0.35} metalness={0.8} /></mesh>)}
      <mesh position={[0, 0, 0.14]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.01, 0.01, 0.1, 12]} /><Metal kind="steel" /></mesh>
    </group>
    <group position={[-SPAN, AXLE_Y, zc]} rotation-z={-a1}><mesh geometry={g1} castShadow><Metal kind="steel" rough={0.35} /></mesh><mesh position={[KART.r1 * 0.62, 0, 0.004]}><circleGeometry args={[0.006, 12]} /><meshBasicMaterial color="#ff5a4d" toneMapped={false} /></mesh></group>
    {/* 后轴：一根钢轴，两只后轮，大链轮和它的座 */}
    <mesh position={[0, AXLE_Y, -0.38]} rotation-x={Math.PI / 2} castShadow><cylinderGeometry args={[0.02, 0.02, 1.26, 20]} /><Metal kind="steel" grain="turned" /></mesh>
    <group position={[0, AXLE_Y, 0]} rotation-z={-a2}>
      <group position={[0, 0, zc]}><mesh geometry={g2} castShadow><Metal kind="aluminum" rough={0.3} /></mesh><mesh position={[KART.r2 * 0.8, 0, 0.004]}><circleGeometry args={[0.008, 12]} /><meshBasicMaterial color="#ff5a4d" toneMapped={false} /></mesh>
        <mesh rotation-x={Math.PI / 2} position={[0, 0, -0.02]}><cylinderGeometry args={[0.035, 0.035, 0.04, 20]} /><Metal kind="steel" /></mesh></group>
      {[0.07, -0.86].map((z, i) => <group key={i} position={[0, 0, z]} rotation-y={i ? Math.PI : 0}><group scale={[1, 1, 1.25]}><Wheel r={KART.r3} /></group><mesh position={[KART.r3 * 0.86, 0, 0.165]}><circleGeometry args={[0.009, 12]} /><meshBasicMaterial color="#ffd23f" toneMapped={false} /></mesh></group>)}
    </group>
    {/* 滚子链：一节一节的链节沿着链条的路线走，其中一节是黄色的 */}
    <group position={[0, AXLE_Y, zc]}>
      {links.map(i => { const [x, y, rot] = path.at(travel + i * path.total / links.length); return <mesh key={i} position={[x, y, 0]} rotation-z={rot} castShadow><boxGeometry args={[path.total / links.length * 0.82, 0.008, 0.012]} />{i === 0 ? <meshBasicMaterial color="#ffd23f" toneMapped={false} /> : <meshStandardMaterial color="#2b2d30" metalness={0.8} roughness={0.4} />}</mesh> })}
    </group>
  </group>
}

// ---------- 向心力演示器 ----------
export const DEMO_GEO = { dx: 0.17, armY: 0.235, stopA: 0.06, stopB: 0.12, cell: 0.0085, top: 0.4 }
const TIER_Y = [0.062, 0.092, 0.122], TIER_L = [0.045, 0.03, 0.0225], TIER_R = [0.045, 0.06, 0.0675]
/** 一边的转动部分：三层塔轮、竖轴、横着的槽和挡板、小球、测力套筒和红白标尺。grids：标尺露出几格；ballR：小球离轴多远；steel：钢球还是铝球 */
function Spinner({ tiers, grids, ballR, steel, long }: { tiers: number[]; grids: number; ballR: number; steel: boolean; long: boolean }) {
  const G = DEMO_GEO, scale = useMemo(() => makeGrid(10), [])
  const tower = useMemo(() => { const p: [number, number][] = [[0, 0.045]]; tiers.forEach((r, i) => { const y = 0.047 + i * 0.03; p.push([r + 0.004, y], [r + 0.004, y + 0.004], [r, y + 0.006], [r, y + 0.024], [r + 0.004, y + 0.026], [r + 0.004, y + 0.03]) }); p.push([0, 0.047 + tiers.length * 0.03]); return lathe(p, { segs: 40 }) }, [tiers])
  const len = long ? 0.3 : 0.2, sleeveTop = G.top - grids * G.cell
  return <group>
    <mesh geometry={tower} castShadow><Metal kind="aluminum" grain="turned" /></mesh>
    <mesh position={[0, 0.19, 0]} castShadow><cylinderGeometry args={[0.011, 0.011, 0.1, 20]} /><Metal kind="steel" grain="turned" /></mesh>
    {/* 槽：一根 U 形的铝槽，两头有挡板；小球压在挡板上 */}
    <group position={[0, G.armY, 0]}>
      <mesh position={[0, -0.008, 0]} castShadow><boxGeometry args={[len, 0.006, 0.044]} /><Metal kind="aluminum" grain="brushed" /></mesh>
      {[-1, 1].map(s => <mesh key={s} position={[0, 0.004, s * 0.02]} castShadow><boxGeometry args={[len, 0.024, 0.004]} /><Metal kind="aluminum" grain="brushed" /></mesh>)}
      {(long ? [G.stopA, G.stopB] : [G.stopA]).map(r => <mesh key={r} position={[r + 0.02, 0.01, 0]} castShadow><boxGeometry args={[0.005, 0.034, 0.04]} /><meshStandardMaterial color="#1f2226" roughness={0.5} metalness={0.5} /></mesh>)}
      <mesh position={[-len / 2 + 0.03, 0.006, 0]} castShadow><cylinderGeometry args={[0.017, 0.017, 0.022, 20]} /><Metal kind="brass" grain="turned" /></mesh>
      <mesh position={[ballR, 0.012, 0]} castShadow><sphereGeometry args={[0.0165, 32, 20]} />{steel ? <Metal kind="chrome" rough={0.12} /> : <meshStandardMaterial color="#c9ccce" roughness={0.55} metalness={0.6} />}</mesh>
    </group>
    {/* 测力套筒：里面是红白相间的标尺，外面的铝套筒被压下去多少，标尺就露出多少 */}
    <mesh position={[0, G.top - 5 * G.cell, 0]}><cylinderGeometry args={[0.0075, 0.0075, 10 * G.cell, 20]} /><meshStandardMaterial map={scale} roughness={0.5} /></mesh>
    <mesh position={[0, G.top + 0.004, 0]}><cylinderGeometry args={[0.011, 0.011, 0.008, 20]} /><Metal kind="brass" grain="turned" /></mesh>
    <mesh position={[0, (sleeveTop + G.armY + 0.02) / 2, 0]} castShadow><cylinderGeometry args={[0.0125, 0.0125, sleeveTop - G.armY - 0.02, 24]} /><Metal kind="aluminum" grain="brushed" /></mesh>
    <mesh position={[0, sleeveTop - 0.003, 0]}><cylinderGeometry args={[0.015, 0.015, 0.006, 24]} /><Metal kind="steel" grain="turned" /></mesh>
  </group>
}
/** 向心力演示器。tier：皮带挂在第几层（0、1、2）；aL、aR：左右两边转过的角度；crank：手柄转过的角度；gL、gR：左右标尺露出的格数；
 *  leftFar：左边小球放在外侧挡板（2r）；leftSteel、rightSteel：两边用钢球还是铝球；hand：握手柄的手 */
export function ForceDemo({ tier, aL, aR, crank, gL, gR, leftFar, rightSteel, hand }: { tier: number; aL: number; aR: number; crank: number; gL: number; gR: number; leftFar: boolean; rightSteel: boolean; hand?: ReactNode }) {
  const G = DEMO_GEO
  const base = useMemo(() => {
    const P: Part[] = []
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.push(cyl(sx * 0.27, 0, sz * 0.09, 0.016, 0.012, '#17191c'))
    for (const sx of [-1, 1]) P.push(cyl(sx * G.dx, 0.04, 0, 0.03, 0.008, '#8b9197'))
    P.push(box(0.03, 0.04, 0.125, 0.09, 0.07, 0.03, '#25503f'), box(-0.2, 0.012, 0.126, 0.09, 0.022, 0.002, '#e9e3cf'))
    return mergeParts(P)
  }, [G.dx])
  const wheel = useMemo(() => { const k = disc(0.05, 0.012, { hole: 0.006 }); k.rotateX(Math.PI / 2); return k }, [])
  // 皮带：两段直的，搭在这一层的两只轮上
  const rl = TIER_L[tier], rr = TIER_R[tier], y = TIER_Y[tier], be = Math.asin((rr - rl) / (2 * G.dx)), L = 2 * G.dx * Math.cos(be)
  return <group>
    <RoundedBox args={[0.62, 0.028, 0.24]} radius={0.008} position={[0, 0.026, 0]} castShadow receiveShadow><meshStandardMaterial color="#2c5c48" roughness={0.55} metalness={0.35} /></RoundedBox>
    <mesh geometry={base} castShadow><Painted rough={0.5} metal={0.4} /></mesh>
    <group position={[-G.dx, 0, 0]} rotation-y={aL}><Spinner tiers={TIER_L} grids={gL} ballR={leftFar ? G.stopB : G.stopA} steel long /></group>
    <group position={[G.dx, 0, 0]} rotation-y={aR + Math.PI}><Spinner tiers={TIER_R} grids={gR} ballR={G.stopA} steel={rightSteel} long={false} /></group>
    {[-1, 1].map(s => <mesh key={s} position={[0, y, s * (rl + rr) / 2]} rotation-y={-s * be}><boxGeometry args={[L, 0.014, 0.003]} /><meshStandardMaterial color="#1b1c1e" roughness={0.85} /></mesh>)}
    {/* 手柄：一只小手轮，轮缘上一个木把手 */}
    <group position={[0.03, 0.075, 0.142]}>
      <group rotation-z={-crank}>
        <mesh geometry={wheel} castShadow><Metal kind="steel" grain="turned" /></mesh>
        <mesh position={[0.038, 0, 0.03]} rotation-x={Math.PI / 2} castShadow><cylinderGeometry args={[0.008, 0.007, 0.045, 16]} /><meshStandardMaterial color="#7a4a24" roughness={0.6} /></mesh>
      </group>
      {hand && <group position={[0.038 * Math.cos(crank), -0.038 * Math.sin(crank), 0.032]}>{hand}</group>}
    </group>
  </group>
}

// ---------- 圆锥摆 ----------
export const CONE_GEO = { pivot: 0.78 }
/** 圆锥摆：铁架台上夹着一只小电机，出轴朝下，轴端系一根细线吊着小钢球。theta：摆角；angle：转过的角度 */
export function ConeRig({ theta, angle }: { theta: number; angle: number }) {
  const baseG = useMemo(() => shell([[0, 0], [0.11, 0], [0.11, 0.012], [0.1, 0.018], [0.03, 0.022], [0.02, 0.03]], 0.008), [])
  const dial = useMemo(() => makeSign(['0°  30°  60°'], '#f1eee4', '#1d2327', 256, 48), [])
  // 摆后面一块透明有机玻璃量角板：以悬点为圆心的下半圆，只有刻线、数字和一道边缘高光，板面几乎透明
  const board = useMemo(() => once('cone-board-clear', () => {
    const W = 1100, H = 600, { c, g } = canvas(W, H), ox = W / 2, oy = 10, R = 540
    g.clearRect(0, 0, W, H)
    g.fillStyle = 'rgba(210,228,236,0.07)'; g.beginPath(); g.moveTo(ox - R, oy); g.arc(ox, oy, R, 0, Math.PI); g.closePath(); g.fill()
    g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 4; g.beginPath(); g.arc(ox, oy, R - 3, 0, Math.PI); g.stroke()
    g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 2; g.beginPath(); g.moveTo(ox - R, oy + 2); g.lineTo(ox + R, oy + 2); g.stroke()
    g.fillStyle = 'rgba(255,255,255,0.9)'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 30px ${FONT}`
    for (let d = -80; d <= 80; d += 10) {
      const a = Math.PI / 2 + d * Math.PI / 180, big = d % 30 === 0, r0 = big ? R - 110 : R - 36
      g.strokeStyle = big ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.6)'; g.lineWidth = big ? 3 : 2
      g.beginPath(); g.moveTo(ox + Math.cos(a) * r0, oy + Math.sin(a) * r0); g.lineTo(ox + Math.cos(a) * (R - 6), oy + Math.sin(a) * (R - 6)); g.stroke()
      if (big) g.fillText(`${Math.abs(d)}°`, ox + Math.cos(a) * (R - 145), oy + Math.sin(a) * (R - 145))
    }
    return tex(c)
  }), [])
  const L = CONE.L, r = L * Math.sin(theta), drop = L * Math.cos(theta)
  return <group>
    <RoundedBox args={[0.3, 0.02, 0.2]} radius={0.006} position={[-0.26, 0.01, -0.02]} castShadow receiveShadow><meshStandardMaterial color="#26292d" roughness={0.6} metalness={0.6} /></RoundedBox>
    <mesh position={[-0.33, 0.47, -0.02]} castShadow><cylinderGeometry args={[0.007, 0.007, 0.92, 16]} /><Metal kind="chrome" /></mesh>
    <mesh position={[-0.33, CONE_GEO.pivot + 0.06, -0.02]} castShadow><boxGeometry args={[0.04, 0.035, 0.03]} /><Metal kind="iron" grain="cast" /></mesh>
    <mesh position={[-0.165, CONE_GEO.pivot + 0.06, -0.02]} rotation-z={Math.PI / 2} castShadow><cylinderGeometry args={[0.005, 0.005, 0.33, 12]} /><Metal kind="chrome" /></mesh>
    {/* 电机和出轴 */}
    <mesh position={[0, CONE_GEO.pivot + 0.055, 0]} castShadow><cylinderGeometry args={[0.028, 0.028, 0.07, 24]} /><meshStandardMaterial color="#3f464d" roughness={0.45} metalness={0.6} /></mesh>
    <mesh position={[0, CONE_GEO.pivot + 0.01, 0]}><cylinderGeometry args={[0.004, 0.004, 0.022, 12]} /><Metal kind="steel" /></mesh>
    <group position={[0, CONE_GEO.pivot, 0]} rotation-y={angle}>
      <mesh position={[r / 2, -drop / 2, 0]} rotation-z={theta}><cylinderGeometry args={[0.0018, 0.0018, L, 8]} /><meshStandardMaterial color="#c8322b" roughness={0.8} /></mesh>
      <mesh position={[r, -drop, 0]} castShadow><sphereGeometry args={[0.026, 32, 20]} /><Metal kind="chrome" rough={0.12} /></mesh>
    </group>
    {/* 小球划出的圆、圆心到摆线顶端的竖直虚线 */}
    <mesh position={[0, CONE_GEO.pivot - drop, 0]} rotation-x={-Math.PI / 2} visible={theta > 0.02}><ringGeometry args={[Math.max(0.001, r - 0.003), r + 0.003, 96]} /><meshBasicMaterial color="#ffe9a8" transparent opacity={0.9} toneMapped={false} side={THREE.DoubleSide} depthWrite={false} /></mesh>
    <mesh position={[0, CONE_GEO.pivot - drop, 0]} rotation-x={-Math.PI / 2} visible={theta > 0.02}><circleGeometry args={[Math.max(0.001, r), 96]} /><meshBasicMaterial color="#ffe9a8" transparent opacity={0.1} toneMapped={false} side={THREE.DoubleSide} depthWrite={false} /></mesh>
    {/* 摆线扫出的锥面：半透明 */}
    <mesh position={[0, CONE_GEO.pivot - drop / 2, 0]} rotation-x={Math.PI} visible={theta > 0.02}><coneGeometry args={[Math.max(0.001, r), drop, 64, 1, true]} /><meshBasicMaterial color="#ffe9a8" transparent opacity={0.09} toneMapped={false} side={THREE.DoubleSide} depthWrite={false} /></mesh>
    {Array.from({ length: 12 }, (_, i) => <mesh key={i} position={[0, CONE_GEO.pivot - 0.02 - i * 0.04, 0]}><cylinderGeometry args={[0.001, 0.001, 0.02, 4]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.6} /></mesh>)}
    <mesh position={[-0.26, 0.021, 0.07]} rotation-x={-Math.PI / 2}><planeGeometry args={[0.16, 0.03]} /><meshStandardMaterial map={dial} roughness={0.7} /></mesh>
    <mesh geometry={baseG} position={[0, 0, 0]} visible={false}><meshStandardMaterial /></mesh>
    <mesh position={[0, CONE_GEO.pivot - 0.3, -0.48]}><planeGeometry args={[1.1, 0.6]} /><meshBasicMaterial map={board} transparent toneMapped={false} side={THREE.DoubleSide} depthWrite={false} /></mesh>
    <mesh position={[0, CONE_GEO.pivot + 0.012, -0.48]} castShadow><boxGeometry args={[1.12, 0.024, 0.02]} /><Metal kind="aluminum" grain="brushed" /></mesh>
    <mesh position={[0, CONE_GEO.pivot + 0.03, -0.25]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.005, 0.005, 0.46, 10]} /><Metal kind="chrome" /></mesh>
  </group>
}
void rep
