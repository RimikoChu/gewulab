// 第 3 课的器材：北墙边的两台数控车床（A 新、C 旧），各带一只首件检验台：
// 花岗岩平板、带表架的千分表、V 形块、一条刻度尺（单位 μm，0 是标称值 10.000 mm）。
// 五只零件按读数立在刻度尺上，橙色竖线是平均数，紫色是中位数；每只到平均数一段粉色线，线上立一块边长等于偏差的方板。
import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Metal, Painted, disc, lathe, mergeParts, type Part } from '@/lab-kit'
import { makeGranite, NUM } from './mats'
import { Pin, PIN_L } from './pin'
import { INSPECT, POS } from './spots'

export type McKey = 'A' | 'C'
export const PLATE = { w: 1.25, d: 0.72, top: 0.9 }
/** 刻度尺：每 1 μm 4 mm；0 点在平板中心偏左 0.3 m，右边留出 +200 μm 的位置 */
export const UM = 0.004
export const zeroX = (m: McKey) => INSPECT[m].x - 0.3
export const umX = (m: McKey, u: number) => zeroX(m) + u * UM
/** 第 k 只零件站的那一道（z），从后往前 */
export const laneZ = (m: McKey, k: number) => INSPECT[m].z - 0.14 + k * 0.058
const RULER_Z = (m: McKey) => INSPECT[m].z + 0.25

// ---------- 数控车床 ----------
function latheParts(old: boolean) {
  const P: Part[] = [], body = old ? '#a9ada6' : '#d9dcd8', dark = old ? '#3b4043' : '#2c3236', accent = old ? '#4f6b58' : '#2f6a8f'
  // 底座、床身外壳、顶罩、右侧的控制柜
  P.push({ p: [0, 0.35, 0], s: [2.5, 0.7, 1.35], c: dark })
  P.push({ p: [-0.05, 1.25, 0], s: [2.3, 1.1, 1.3], c: body })
  P.push({ p: [-0.05, 1.86, -0.1], s: [2.3, 0.12, 1.1], c: body })
  P.push({ p: [1.45, 1.05, 0.05], s: [0.55, 1.6, 1.0], c: body })
  // 推拉门的框：门开在正面，门上的观察窗另画玻璃
  P.push({ p: [-0.35, 1.25, 0.655], s: [1.3, 0.92, 0.02], c: accent })
  P.push({ p: [-0.35, 1.25, 0.67], s: [0.03, 0.5, 0.04], c: '#c9ced2' })
  // 正面下方的排屑口、调平脚
  P.push({ p: [-0.3, 0.55, 0.68], s: [1.6, 0.16, 0.04], c: '#22272a' })
  for (const sx of [-1.15, 1.15]) for (const sz of [-0.6, 0.6]) P.push({ p: [sx, 0.02, sz], s: [0.12, 0.04, 0.12], c: '#2b2e31' })
  // 控制面板（斜挂在控制柜正面）的框
  P.push({ p: [1.45, 1.35, 0.57], s: [0.5, 0.62, 0.06], c: '#2a2f33' })
  // 机床顶上的三色灯柱
  P.push({ p: [1.6, 1.98, -0.2], s: [0.03, 0.18, 0], c: '#c9ced2', cyl: true })
  return P
}

function Lathe({ m }: { m: McKey }) {
  const p = m === 'A' ? POS.latheA : POS.latheC, old = m === 'C'
  const geo = useMemo(() => mergeParts(latheParts(old)), [old])
  const stains = useMemo(() => {
    if (!old) return null
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d')!
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, 256, 256)
    let sd = 5; const r = () => (sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296
    for (let i = 0; i < 40; i++) { const x = r() * 256, y = 100 + r() * 156, R = 6 + r() * 30, q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, 'rgba(70,60,40,0.45)'); q.addColorStop(1, 'rgba(70,60,40,0)'); g.fillStyle = q; g.fillRect(x - R, y - R, 2 * R, 2 * R) }
    for (let i = 0; i < 26; i++) { g.strokeStyle = `rgba(60,50,35,${0.15 + r() * 0.2})`; g.lineWidth = 1 + r() * 2; const x = r() * 256; g.beginPath(); g.moveTo(x, 60 + r() * 60); g.lineTo(x + (r() - 0.5) * 6, 256); g.stroke() }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
  }, [old])
  const screen = useMemo(() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 192; const g = c.getContext('2d')!
    g.fillStyle = '#0d2233'; g.fillRect(0, 0, 256, 192); g.fillStyle = '#7fd4ff'; g.font = `600 22px ${NUM}`
    ;['X  20.000', 'Z -35.200', 'S  2400', 'F  0.08'].forEach((t, i) => g.fillText(t, 18, 40 + i * 38))
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
  }, [])
  const name = useMemo(() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d')!
    g.fillStyle = old ? '#4f6b58' : '#2f6a8f'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#fff'; g.font = `700 76px ${NUM}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(m, 128, 68)
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
  }, [m, old])
  return <group position={[p.x, 0, p.z]}>
    <mesh geometry={geo} castShadow receiveShadow><Painted rough={old ? 0.7 : 0.42} metal={0.2} /></mesh>
    {old && stains && <mesh position={[-0.05, 1.0, 0.651]}><planeGeometry args={[2.3, 0.6]} /><meshStandardMaterial map={stains} transparent opacity={0.85} blending={THREE.MultiplyBlending} premultipliedAlpha /></mesh>}
    {/* 观察窗：里面隐约看得见卡盘 */}
    <mesh position={[-0.35, 1.3, 0.667]}><planeGeometry args={[1.12, 0.6]} /><meshPhysicalMaterial color="#9fb3bb" transparent opacity={0.35} roughness={0.08} metalness={0.2} /></mesh>
    <mesh position={[-0.85, 1.25, 0.2]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.16, 0.16, 0.14, 24]} /><Metal kind="steel" grain="turned" /></mesh>
    <mesh position={[1.45, 1.38, 0.605]}><planeGeometry args={[0.3, 0.22]} /><meshBasicMaterial map={screen} toneMapped={false} /></mesh>
    {[0, 1, 2].map(k => <mesh key={k} position={[1.6, 2.1 + k * 0.06, -0.2]}><cylinderGeometry args={[0.035, 0.035, 0.055, 16]} /><meshStandardMaterial color={['#2fbf5a', '#e7b62a', '#d9452f'][k]} emissive={['#2fbf5a', '#e7b62a', '#d9452f'][k]} emissiveIntensity={k === 0 ? 0.9 : 0.05} /></mesh>)}
    <mesh position={[0.95, 1.6, 0.662]}><planeGeometry args={[0.2, 0.1]} /><meshStandardMaterial map={name} roughness={0.6} /></mesh>
  </group>
}

// ---------- 首件检验台 ----------
/** 千分表的表盘：一圈 100 格，每格 1 μm */
function useDial() {
  return useMemo(() => {
    const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d')!
    g.fillStyle = '#f6f5ef'; g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 4, 0, Math.PI * 2); g.fill()
    g.strokeStyle = '#1d2124'
    for (let k = 0; k < 100; k++) { const a = k / 100 * Math.PI * 2, big = k % 10 === 0, r0 = S / 2 - 16, r1 = r0 - (big ? 36 : k % 5 === 0 ? 26 : 16); g.lineWidth = big ? 4 : 2; g.beginPath(); g.moveTo(S / 2 + Math.sin(a) * r0, S / 2 - Math.cos(a) * r0); g.lineTo(S / 2 + Math.sin(a) * r1, S / 2 - Math.cos(a) * r1); g.stroke() }
    g.fillStyle = '#1d2124'; g.font = `600 34px ${NUM}`; g.textAlign = 'center'; g.textBaseline = 'middle'
    for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2, r = S / 2 - 84, v = k <= 5 ? k * 10 : (10 - k) * 10; g.fillText(String(v), S / 2 + Math.sin(a) * r, S / 2 - Math.cos(a) * r) }
    g.font = `500 26px ${NUM}`; g.fillText('0.001 mm', S / 2, S / 2 + 70)
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t
  }, [])
}

/** 刻度尺的面：−40 到 +200 μm，每 10 μm 一条刻线 */
function useRuler() {
  return useMemo(() => {
    const W = 2400, H = 120, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!
    const len = (250 + 40) * UM + 0.04, sx = W / len, x0 = (0.02 + 40 * UM) * sx
    g.fillStyle = '#d9dcd8'; g.fillRect(0, 0, W, H)
    g.fillStyle = '#1d2124'; g.font = `600 30px ${NUM}`; g.textAlign = 'center'
    for (let u = -40; u <= 250; u += 5) { const x = x0 + u * UM * sx, big = u % 10 === 0; g.fillRect(x - 1.5, 0, 3, big ? 40 : 22); if (big && (Math.abs(u) <= 40 || u % 50 === 0)) g.fillText(u > 0 ? `+${u}` : String(u), x, 78) }
    g.font = `500 24px ${NUM}`; g.textAlign = 'left'; g.fillText('μm', x0 + 252 * UM * sx, 78)
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t
  }, [])
}

/** 千分表：铸铁表座、立柱、横臂，表盘和指针；needle 是读数（μm） */
function DialIndicator({ at, needle }: { at: [number, number, number]; needle: number }) {
  const dial = useDial(), hand = useRef<THREE.Mesh>(null), cur = useRef(needle)
  const body = useMemo(() => lathe([[0, 0], [0.045, 0], [0.048, 0.004], [0.048, 0.024], [0.045, 0.028], [0, 0.028]], { segs: 40 }), [])
  useFrame((_, dt) => { cur.current += (needle - cur.current) * (1 - Math.exp(-Math.min(dt, 1 / 30) / 0.12)); if (hand.current) hand.current.rotation.z = -cur.current / 100 * Math.PI * 2 })
  return <group position={at}>
    <RoundedBox args={[0.14, 0.05, 0.1]} radius={0.008} smoothness={2} position={[0, 0.025, 0]} castShadow receiveShadow><Metal kind="iron" grain="cast" /></RoundedBox>
    <mesh position={[0, 0.2, -0.02]} castShadow><cylinderGeometry args={[0.009, 0.009, 0.34, 16]} /><Metal kind="chrome" /></mesh>
    <mesh position={[0.07, 0.3, -0.02]} rotation-z={Math.PI / 2} castShadow><cylinderGeometry args={[0.007, 0.007, 0.16, 16]} /><Metal kind="chrome" /></mesh>
    <RoundedBox args={[0.03, 0.03, 0.03]} radius={0.004} position={[0, 0.3, -0.02]}><Metal kind="steel" grain="brushed" /></RoundedBox>
    <group position={[0.15, 0.24, -0.005]}>
      <mesh geometry={body} rotation-x={Math.PI / 2} position={[0, 0, -0.014]} castShadow><Metal kind="chrome" /></mesh>
      <mesh position={[0, 0, 0.0145]}><circleGeometry args={[0.043, 40]} /><meshStandardMaterial map={dial} roughness={0.4} /></mesh>
      <mesh ref={hand} position={[0, 0, 0.0155]}><planeGeometry args={[0.003, 0.074]} /><meshBasicMaterial color="#c4251c" /></mesh>
      <mesh position={[0, 0, 0.0165]}><circleGeometry args={[0.004, 16]} /><meshBasicMaterial color="#1d2124" /></mesh>
      {/* 测杆和测头：朝下压在零件上 */}
      <mesh position={[0, -0.075, 0]} castShadow><cylinderGeometry args={[0.003, 0.003, 0.06, 10]} /><Metal kind="chrome" /></mesh>
      <mesh position={[0, -0.058, 0]} castShadow><cylinderGeometry args={[0.006, 0.006, 0.03, 16]} /><Metal kind="chrome" /></mesh>
    </group>
  </group>
}

export interface InspectState {
  /** 每只零件的偏差（μm），null 表示还没测到这一只 */
  devs: (number | null)[]
  /** 正在千分表下的那一只（编号），它的位置在 V 形块上 */
  under: number | null
  mean: number | null; median: number | null
  /** 方板显出来的程度（0–1）；平均方板（边长 = 标准差） */
  sq: number; sd: number | null
  /** 第 6 只是毛坯 */
  blank: boolean
  sel?: number | null
  onDrag?: (k: number, u: number) => void
}
const IDLE: InspectState = { devs: [null, null, null, null, null], under: null, mean: null, median: null, sq: 0, sd: null, blank: false }

/** 一只首件检验台，m 是哪台机床的 */
export function InspectSet({ m, s = IDLE }: { m: McKey; s?: InspectState }) {
  const I = INSPECT[m], top = PLATE.top
  const granite = useMemo(() => { const t = makeGranite().clone(); t.repeat.set(2, 1.2); t.needsUpdate = true; return t }, [])
  const ruler = useRuler()
  const vb = useMemo(() => {
    const sh = new THREE.Shape(); sh.moveTo(-0.04, 0); sh.lineTo(0.04, 0); sh.lineTo(0.04, 0.05); sh.lineTo(0.016, 0.05); sh.lineTo(0, 0.034); sh.lineTo(-0.016, 0.05); sh.lineTo(-0.04, 0.05); sh.closePath()
    return new THREE.ExtrudeGeometry(sh, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 1 }).translate(0, 0, -0.03)
  }, [])
  const feet = useMemo(() => disc(0.03, 0.02), [])
  const dialAt: [number, number, number] = [I.x - 0.52, top, I.z - 0.22]
  const vx = dialAt[0] + 0.15, vz = dialAt[2] - 0.005
  const under = s.under !== null && s.devs[s.under] !== null ? s.devs[s.under]! : 0
  const rulerLen = 290 * UM + 0.04
  return <group>
    {/* 钢支架和花岗岩平板 */}
    {[-1, 1].flatMap(sx => [-1, 1].map(sz => <mesh key={`${sx}${sz}`} position={[I.x + sx * (PLATE.w / 2 - 0.08), (top - 0.12) / 2, I.z + sz * (PLATE.d / 2 - 0.08)]} castShadow><boxGeometry args={[0.06, top - 0.12, 0.06]} /><meshStandardMaterial color="#3c4a55" roughness={0.5} metalness={0.35} /></mesh>))}
    {[-1, 1].map(sz => <mesh key={sz} position={[I.x, 0.25, I.z + sz * (PLATE.d / 2 - 0.08)]}><boxGeometry args={[PLATE.w - 0.12, 0.05, 0.05]} /><meshStandardMaterial color="#3c4a55" roughness={0.5} metalness={0.35} /></mesh>)}
    {[-1, 1].flatMap(sx => [-1, 1].map(sz => <mesh key={`f${sx}${sz}`} geometry={feet} position={[I.x + sx * (PLATE.w / 2 - 0.08), 0, I.z + sz * (PLATE.d / 2 - 0.08)]}><Metal kind="steel" grain="turned" /></mesh>))}
    <RoundedBox args={[PLATE.w, 0.12, PLATE.d]} radius={0.01} smoothness={2} position={[I.x, top - 0.06, I.z]} castShadow receiveShadow><meshStandardMaterial map={granite} roughness={0.35} metalness={0.05} /></RoundedBox>
    {/* 刻度尺：平放在平板前沿 */}
    <mesh position={[zeroX(m) - 40 * UM - 0.02 + rulerLen / 2, top + 0.002, RULER_Z(m)]} rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[rulerLen, 0.05]} /><meshStandardMaterial map={ruler} roughness={0.35} metalness={0.6} /></mesh>
    {/* 每一道零件的细线：从刻度尺往后 */}
    {s.devs.map((_, k) => <mesh key={k} position={[zeroX(m) + 105 * UM, top + 0.0015, laneZ(m, k)]} rotation-x={-Math.PI / 2}><planeGeometry args={[290 * UM, 0.002]} /><meshBasicMaterial color="#5c6268" /></mesh>)}
    <DialIndicator at={dialAt} needle={under} />
    <mesh geometry={vb} position={[vx, top, vz]} rotation-y={Math.PI / 2} castShadow receiveShadow><Metal kind="steel" grain="brushed" /></mesh>
    {[1, 2, 3, 4, 5].map(k => <mesh key={k} geometry={vb} position={[vx + 0.03 + k * 0.1, top, I.z - 0.3]} rotation-y={Math.PI / 2} castShadow receiveShadow><Metal kind="steel" grain="brushed" /></mesh>)}
    {/* 校零用的标准棒 */}
    <mesh position={[I.x + 0.42, top + 0.012, I.z - 0.3]} rotation-z={Math.PI / 2} castShadow><cylinderGeometry args={[0.012, 0.012, 0.16, 20]} /><Metal kind="chrome" /></mesh>
    <Readings m={m} s={s} vx={vx} vz={vz} />
  </group>
}

/** 零件、平均数线、中位数线、偏差线段和方板 */
function Readings({ m, s, vx, vz }: { m: McKey; s: InspectState; vx: number; vz: number }) {
  const top = PLATE.top
  const { gl } = useThree(), controls = useThree(st => st.controls) as { enabled: boolean } | null
  const drag = useRef<number | null>(null)
  const z0 = laneZ(m, 0) - 0.04, z1 = laneZ(m, Math.max(5, s.devs.length)) - 0.02
  const end = () => { drag.current = null; if (controls) controls.enabled = true; gl.domElement.style.cursor = '' }
  return <group>
    {s.devs.map((u, k) => {
      if (u === null && k > 4) return null
      // 还没测的放在后面一排 V 形块上；正在测的在千分表下的 V 形块上；测过的按读数立在刻度尺上
      const lying = u === null || s.under === k
      const at: [number, number, number] = u === null ? [vx + 0.13 + k * 0.1, top + 0.05, INSPECT[m].z - 0.3] : s.under === k ? [vx, top + 0.05, vz] : [umX(m, u), top + PIN_L / 2, laneZ(m, k)]
      const blank = s.blank && k === 5
      return <group key={k}>
        <group position={at} rotation-z={lying ? Math.PI / 2 : 0}
          onPointerDown={e => { if (!s.onDrag || s.under !== null) return; e.stopPropagation(); drag.current = k; if (controls) controls.enabled = false; gl.domElement.style.cursor = 'grabbing' }}
          onPointerOver={() => { if (s.onDrag && drag.current === null) gl.domElement.style.cursor = 'grab' }} onPointerOut={() => { if (drag.current === null) gl.domElement.style.cursor = '' }}>
          {blank ? <mesh castShadow><cylinderGeometry args={[0.0135, 0.0135, PIN_L, 14]} /><meshStandardMaterial color="#59544c" roughness={0.85} metalness={0.4} /></mesh> : <Pin amber={s.sel === k} />}
        </group>
        {/* 偏差：粉色线段和立起来的方板 */}
        {u !== null && s.mean !== null && s.sq > 0 && s.under === null && Math.abs(u - s.mean) > 0.05 && (() => {
          const a = umX(m, s.mean), b = umX(m, u), side = Math.abs(b - a) * s.sq, x = Math.min(a, b)
          return <group>
            <mesh position={[(a + b) / 2, top + 0.003, laneZ(m, k)]}><boxGeometry args={[Math.abs(b - a), 0.004, 0.006]} /><meshBasicMaterial color="#ff5fa2" toneMapped={false} /></mesh>
            <mesh position={[x + Math.abs(b - a) / 2, top + side / 2, laneZ(m, k)]} renderOrder={5}><boxGeometry args={[Math.abs(b - a), side, 0.003]} /><meshStandardMaterial color="#ff6fae" transparent opacity={0.36} roughness={0.4} depthWrite={false} side={THREE.DoubleSide} /></mesh>
          </group>
        })()}
      </group>
    })}
    {/* 平均数、中位数：画在台面上的一条线，后头立一根小旗杆 */}
    {s.mean !== null && <group position={[umX(m, s.mean), top, 0]}>
      <mesh position={[0, 0.0025, (z0 + z1) / 2]}><boxGeometry args={[0.005, 0.003, z1 - z0]} /><meshBasicMaterial color="#ff9a2a" toneMapped={false} /></mesh>
      <mesh position={[0, 0.05, z0 - 0.02]}><cylinderGeometry args={[0.0025, 0.0025, 0.1, 8]} /><meshBasicMaterial color="#ff9a2a" toneMapped={false} /></mesh>
    </group>}
    {s.median !== null && <group position={[umX(m, s.median), top, 0]}>
      <mesh position={[0, 0.003, (z0 + z1) / 2 + 0.01]}><boxGeometry args={[0.0035, 0.003, z1 - z0]} /><meshBasicMaterial color="#b26bff" toneMapped={false} /></mesh>
      <mesh position={[0, 0.035, z1 + 0.01]}><cylinderGeometry args={[0.002, 0.002, 0.07, 8]} /><meshBasicMaterial color="#b26bff" toneMapped={false} /></mesh>
    </group>}
    {/* 平均大小的方板：边长是标准差，立在平均数线上，靠后一道 */}
    {s.sd !== null && s.mean !== null && s.sq > 0.99 && <mesh position={[umX(m, s.mean) + s.sd * UM / 2, top + s.sd * UM / 2, laneZ(m, -1)]}><boxGeometry args={[s.sd * UM, s.sd * UM, 0.004]} /><meshStandardMaterial color="#ffb547" transparent opacity={0.7} roughness={0.4} emissive="#ff9a2a" emissiveIntensity={0.25} /></mesh>}
    {/* 拖零件时接住鼠标的一块看不见的板 */}
    {s.onDrag && <mesh position={[zeroX(m) + 100 * UM, top + 0.03, (z0 + z1) / 2]} rotation-x={-Math.PI / 2}
      onPointerMove={e => { if (drag.current === null) return; e.stopPropagation(); s.onDrag!(drag.current, Math.round((e.point.x - zeroX(m)) / UM)) }} onPointerUp={end} onPointerLeave={() => drag.current !== null && end()}>
      <planeGeometry args={[1.6, 0.8]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} />
    </mesh>}
  </group>
}

/** 两台车床加各自的检验台。live 为真时不画检验台上会动的东西（由第 3 课自己画） */
export function LatheSet({ live, sA, sC }: { live?: boolean; sA?: InspectState; sC?: InspectState }) {
  return <group>
    <Lathe m="A" /><Lathe m="C" />
    <InspectSet m="A" s={live ? sA : undefined} />
    <InspectSet m="C" s={live ? sC : undefined} />
  </group>
}
