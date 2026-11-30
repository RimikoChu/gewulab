// 元素周期律 · 第 1 课的器材：墙前西头的原子模型台。
// 圆展台上一只直径约 1 m 的原子模型：中间一颗拳头大的磨砂球是原子核，外面四圈竖着的细金属环是 K、L、M、N 层，倾角略有不同，
// 环的下端都落在一根镀铬的立杆上；电子是亮黄色的小球，从台上的电子盘里一个个飞到环上。右边一台立式小屏，同步画出原子结构示意图。
import { useEffect, useMemo, useRef } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { RoundedBox } from '@react-three/drei'
import { Metal, disc, lathe, shell, type Label } from '@/lab-kit'
import { FONT } from './mats'
import { SHELL_NAMES, capacity } from './physics'
import { Place, ST, M, type V3 } from './world'

const u = (v: number) => v * M
export const C: V3 = [u(ST.l1[0]), u(1.55), u(ST.l1[1])]
export const RINGS = [0.2, 0.29, 0.38, 0.47]
const TILT = [0.06, -0.09, 0.12, -0.05]
const YAW = -0.38 + 0.12
const TRAY: V3 = [C[0] + u(0.3), u(0.84), C[2] + u(0.26)]
const ER = 0.026
const sph = new THREE.SphereGeometry(1, 20, 14)

/** 第 i 个电子在环上的位置：arr 是各层电子数，count 是已经装上去几个 */
function slot(i: number, arr: number[]): { layer: number; v: THREE.Vector3 } {
  let L = 0, k = i
  while (L < arr.length - 1 && k >= arr[L]) { k -= arr[L]; L++ }
  const n = arr[L], a = Math.PI / 2 + (k / n) * Math.PI * 2 + L * 0.18
  const v = new THREE.Vector3(Math.cos(a) * u(RINGS[L]), Math.sin(a) * u(RINGS[L]), 0)
  v.applyAxisAngle(new THREE.Vector3(1, 0, 0), TILT[L]).applyAxisAngle(new THREE.Vector3(0, 1, 0), YAW).add(new THREE.Vector3(...C))
  return { layer: L, v }
}
/** 电子盘里第 i 个小球的位置 */
const trayAt = (i: number) => { const a = i * 2.4, r = u(0.02 + 0.016 * Math.sqrt(i)); return new THREE.Vector3(TRAY[0] + Math.cos(a) * r, TRAY[1] + u(0.03), TRAY[2] + Math.sin(a) * r) }

/** 原子结构示意图：圆圈里写核电荷数，外面一道道弧线，弧上写这一层的电子数 */
function drawDiagram(g: CanvasRenderingContext2D, Z: number, arr: number[], bad: number) {
  const W = 640, H = 400
  g.fillStyle = '#0e1418'; g.fillRect(0, 0, W, H)
  g.fillStyle = '#7fe3d4'; g.font = `600 30px ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText('原子结构示意图', 28, 22)
  const cx = 150, cy = 230
  g.strokeStyle = '#e9eef0'; g.lineWidth = 5; g.beginPath(); g.arc(cx, cy, 52, 0, Math.PI * 2); g.stroke()
  g.fillStyle = '#ffffff'; g.font = `700 44px "Helvetica Neue", Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(`+${Z}`, cx, cy + 2)
  arr.forEach((n, i) => {
    const r = 92 + i * 62
    g.strokeStyle = i === bad ? '#ff6b6b' : '#e9eef0'; g.lineWidth = 5
    for (const [a0, a1] of [[-0.62, -0.17], [0.17, 0.62]]) { g.beginPath(); g.arc(cx, cy, r, a0, a1); g.stroke() }
    g.fillStyle = i === bad ? '#ff8a8a' : '#ffe9a8'; g.font = `700 38px "Helvetica Neue", Arial, sans-serif`; g.fillText(String(n), cx + r, cy + 2)
  })
}

type Props = { Z: number; arr: number[]; count: number; bad: number; info: number; onRing: (layer: number) => void }
export default function Scene1({ labels, ...rest }: Props & { labels: Label[] }) {
  return <Place at="l1" labels={labels}><Model {...rest} /></Place>
}
function Model({ Z, arr, count, bad, info, onRing }: Props) {
  const geo = useMemo(() => ({
    base: lathe([[0, 0], [u(0.2), 0], [u(0.2), u(0.022)], [u(0.17), u(0.04)], [u(0.03), u(0.05)], [0, u(0.05)]] as [number, number][], { segs: 48 }),
    tray: shell([[0, 0], [u(0.1), 0], [u(0.115), u(0.02)], [u(0.12), u(0.026)]], u(0.004), { segs: 40 }),
    kiosk: disc(u(0.16), u(0.02), { chamfer: u(0.006) }),
  }), [])
  // 电子：20 只小球，各自跟着自己的目标位置走
  const refs = useRef<(THREE.Mesh | null)[]>([])
  const cur = useMemo(() => Array.from({ length: 20 }, (_, i) => trayAt(i)), [])
  const live = useRef({ arr, count }); live.current = { arr, count }
  useFrame((_, d) => {
    const dt = Math.min(d, 1 / 30), { arr: a, count: n } = live.current
    for (let i = 0; i < 20; i++) {
      const m = refs.current[i]; if (!m) continue
      const placed = i < n && i < Z, t = placed ? slot(i, a).v : trayAt(i)
      const p = cur[i], far = p.distanceTo(t)
      // 换层（第 19 个电子被弹出去）放慢一点；从盘里飞上环时走一条往上拱的弧
      const k = 1 - Math.exp(-dt / (placed && far < u(0.3) ? 0.32 : 0.16))
      p.lerp(t, k)
      if (far > u(0.05)) p.y += Math.min(far, u(0.3)) * dt * 2.2
      m.position.copy(p)
      m.visible = i < Math.max(Z, 20)
    }
  })
  // 示意图小屏
  const scr = useMemo(() => { const c = document.createElement('canvas'); c.width = 640; c.height = 400; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return { c, t, g: c.getContext('2d')! } }, [])
  const shown = useMemo(() => { const out: number[] = []; let left = count; for (const n of arr) { if (left <= 0) break; out.push(Math.min(n, left)); left -= n } return out }, [arr, count])
  useEffect(() => { drawDiagram(scr.g, Z, shown, bad); scr.t.needsUpdate = true }, [scr, Z, shown, bad])
  const filled = (L: number) => { let left = count; for (let i = 0; i < L; i++) left -= arr[i] ?? 0; return Math.max(0, Math.min(arr[L] ?? 0, left)) }
  const click = (L: number) => (e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); onRing(L) }
  return (
    <>
      {/* 底座、立杆 */}
      <mesh geometry={geo.base} position={[C[0], u(0.84), C[2]]} castShadow receiveShadow><Metal kind="aluminum" grain="turned" /></mesh>
      <mesh position={[C[0], (u(0.89) + C[1] - u(0.05)) / 2, C[2]]} castShadow><cylinderGeometry args={[u(0.009), u(0.009), C[1] - u(0.05) - u(0.89), 16]} /><Metal kind="chrome" /></mesh>
      {/* 原子核：磨砂的球 */}
      <mesh position={C} castShadow><sphereGeometry args={[u(0.075), 40, 28]} /><meshPhysicalMaterial color="#d2584a" roughness={0.62} clearcoat={0.2} sheen={0.4} /></mesh>
      {/* 四圈环 */}
      {RINGS.map((r, L) => {
        const lit = L < arr.length && filled(L) > 0, full = lit && filled(L) === arr[L], red = L === bad && count >= (arr.slice(0, L + 1).reduce((s, v) => s + v, 0))
        const col = red ? '#ff6b6b' : '#5fe0cd'
        return <group key={L} position={C} rotation-y={YAW}><group rotation-x={TILT[L]}>
          <mesh onClick={click(L)} castShadow><torusGeometry args={[u(r), u(0.0045), 10, 120]} /><Metal kind="stainless" rough={0.18} /></mesh>
          {/* 亮起来的环：一圈半透明的光带；没装满时是一段段的虚线，装满了连成实线 */}
          {lit && (full || red
            ? <mesh renderOrder={4}><torusGeometry args={[u(r), u(0.012), 10, 120]} /><meshBasicMaterial color={col} transparent opacity={red ? 0.85 : 0.55} toneMapped={false} depthWrite={false} /></mesh>
            : Array.from({ length: 28 }, (_, s) => <mesh key={s} rotation-z={s / 28 * Math.PI * 2} renderOrder={4}><torusGeometry args={[u(r), u(0.01), 8, 6, Math.PI * 2 / 28 * 0.55]} /><meshBasicMaterial color={col} transparent opacity={0.5} toneMapped={false} depthWrite={false} /></mesh>))}
          {info === L && <mesh renderOrder={4}><torusGeometry args={[u(r), u(0.02), 10, 120]} /><meshBasicMaterial color="#ffe9a8" transparent opacity={0.45} toneMapped={false} depthWrite={false} /></mesh>}
          {/* 点环的热区：一圈粗一点的看不见的管子 */}
          <mesh onClick={click(L)} visible={false}><torusGeometry args={[u(r), u(0.035), 6, 60]} /></mesh>
        </group></group>
      })}
      {Array.from({ length: 20 }, (_, i) => <mesh key={i} ref={e => { refs.current[i] = e }} geometry={sph} scale={u(ER)} castShadow><meshStandardMaterial color="#ffd23f" emissive="#ffb400" emissiveIntensity={0.55} roughness={0.3} metalness={0.1} /></mesh>)}
      {/* 电子盘 */}
      <mesh geometry={geo.tray} position={TRAY} castShadow receiveShadow><meshPhysicalMaterial color="#1c2024" roughness={0.3} clearcoat={0.7} /></mesh>
      {/* 示意图小屏：落地的立柱，顶上一块带黑边框的屏 */}
      <group position={[C[0] + u(0.66), 0, C[2] - u(0.05)]} rotation-y={YAW + 0.1}>
        <mesh geometry={geo.kiosk} castShadow receiveShadow><Metal kind="steel" grain="turned" /></mesh>
        <mesh position-y={u(0.62)} castShadow><cylinderGeometry args={[u(0.018), u(0.018), u(1.2), 16]} /><Metal kind="steel" grain="brushed" /></mesh>
        <RoundedBox args={[u(0.5), u(0.33), u(0.03)]} radius={u(0.01)} position-y={u(1.36)} castShadow><meshPhysicalMaterial color="#15181b" roughness={0.35} clearcoat={0.6} /></RoundedBox>
        <mesh position={[0, u(1.36), u(0.016)]}><planeGeometry args={[u(0.46), u(0.29)]} /><meshBasicMaterial map={scr.t} toneMapped={false} /></mesh>
      </group>
    </>
  )
}
const LABEL_ANG = [Math.PI * 1.1, Math.PI * 1.19, Math.PI * 1.28, Math.PI * 1.37]
export const ringLabelAt = (L: number): V3 => { const v = new THREE.Vector3(Math.cos(LABEL_ANG[L]) * u(RINGS[L] + 0.015), Math.sin(LABEL_ANG[L]) * u(RINGS[L] + 0.015), 0).applyAxisAngle(new THREE.Vector3(1, 0, 0), TILT[L]).applyAxisAngle(new THREE.Vector3(0, 1, 0), YAW).add(new THREE.Vector3(...C)); return [v.x, v.y, v.z] }
export const NUCLEUS_TOP: V3 = [C[0], C[1] + u(0.11), C[2]]
export { SHELL_NAMES, capacity }
