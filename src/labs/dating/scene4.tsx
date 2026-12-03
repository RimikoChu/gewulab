// 第 4 课的器材：洞口的野外桌、四只取样瓶、连着实验室质谱仪的屏幕（衰减曲线），和取样的动作。洞穴里的坐标，按米。
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Metal } from '@/lab-kit'
import { Bone, Table, Vial } from './cave'
import type { V3 } from './geo'
import { FONT } from './mats'
import { C14, C14_FLOOR, T_C14, ageFromRemain, remain, tens, type CKey } from './physics'
import { Screen } from './rooms'

export const CK = Object.keys(C14) as CKey[]
export const CCOL: Record<CKey, string> = { twig: '#7f9a3c', log: '#a9855a', coal: '#1e1d1e', bone: '#8a6446' }
/** 四件样品从哪里取 */
export const SRC: Record<CKey, V3> = { twig: [-1.4, 1.2, -4.2], log: [-0.35, 0.46, -2.05], coal: [-0.75, 0.1, -0.55], bone: [0.5, 0.3, 0.3] }
const TB: V3 = [0.82, 0.02, -0.75], TRY = -0.16, slot = (k: CKey): V3 => [TB[0] - 0.5 + CK.indexOf(k) * 0.16, 0.775, TB[2] + 0.13]
export const SC = { w: 1.2, h: 0.806, at: [0.8, 1.33, -0.88] as V3, ry: TRY }
const MAXT = 60000
export interface Data4 { k: CKey; measured: CKey[]; aged: CKey[]; end: boolean; cursor: number | null }
function Curve({ d, onRead }: { d: Data4; onRead: (t: number) => void }) {
  const L = 0.115, RR = 0.965
  return <group position={SC.at} rotation-y={TRY}><Screen w={SC.w} h={SC.h} px={860} deps={[JSON.stringify(d)]} onTap={u => onRead(Math.min(MAXT, Math.max(0, (u - L) / (RR - L) * MAXT)))} draw={(g, W, H) => {
    g.fillStyle = '#0f181e'; g.fillRect(0, 0, W, H); const l = W * L, r = W * RR, T = 130, B = H - 112, X = (t: number) => l + t / MAXT * (r - l), Y = (f: number) => B - f * (B - T); g.textBaseline = 'middle'
    g.fillStyle = '#eef4f6'; g.font = `600 46px ${FONT}`; g.textAlign = 'left'; g.fillText('碳-14 还剩现代水平的多少', 40, 58)
    g.fillStyle = 'rgba(160,170,178,0.2)'; g.fillRect(X(50000), T - 10, r - X(50000), B - T + 10)
    for (const f of [1, 0.5, 0.25]) { g.strokeStyle = 'rgba(150,175,190,0.26)'; g.lineWidth = 2; g.beginPath(); g.moveTo(l, Y(f)); g.lineTo(r, Y(f)); g.stroke(); g.fillStyle = '#c3d1d9'; g.font = `500 34px ${FONT}`; g.textAlign = 'right'; g.fillText(`${f * 100}%`, l - 12, Y(f)) }
    for (let t = 0; t <= 6; t++) { g.fillStyle = '#c3d1d9'; g.font = `500 34px ${FONT}`; g.textAlign = 'center'; g.fillText(t ? `${t}万` : '0', X(t * 1e4), B + 34) }
    g.fillStyle = '#8fe3d3'; g.textAlign = 'right'; g.font = `500 32px ${FONT}`; g.fillText('死后过了多少年', r, B + 80)
    g.strokeStyle = '#7f939f'; g.lineWidth = 3; g.beginPath(); g.moveTo(l, T - 20); g.lineTo(l, B); g.lineTo(r, B); g.stroke()
    g.strokeStyle = '#ffb84a'; g.lineWidth = 6; g.beginPath(); for (let i = 0; i <= 200; i++) { const t = MAXT * i / 200; g[i ? 'lineTo' : 'moveTo'](X(t), Y(remain(t, T_C14))) } g.stroke()
    g.fillStyle = '#aab6bd'; g.font = `500 31px ${FONT}`; g.textAlign = 'center'; g.fillText('量不准', X(55000), T + 26)
    const dot = (t: number, f: number, c: string, R = 13) => { g.beginPath(); g.arc(X(t), Y(f), R, 0, 7); g.fillStyle = c; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 3; g.stroke() }
    for (const k of d.measured) {
      const f = C14[k].f, cur = k === d.k, done = d.aged.includes(k), t = f ? ageFromRemain(f, T_C14) : MAXT * 0.97
      if (!f) { if (cur) { g.fillStyle = '#ff9a7a'; g.font = `700 40px ${FONT}`; g.textAlign = 'right'; g.fillText('恐龙骨：测不出', r - 10, B - 66) } dot(t, 0, '#ff8a6a'); continue }
      if (cur) { g.setLineDash([12, 9]); g.strokeStyle = '#7fe3d4'; g.lineWidth = 4; g.beginPath(); g.moveTo(l, Y(f)); g.lineTo(X(t), Y(f)); if (done) g.lineTo(X(t), B); g.stroke(); g.setLineDash([]); g.fillStyle = '#fff'; g.font = `700 44px ${FONT}`; g.textAlign = 'left'; g.fillText(`${f * 100}%${done && t ? `，${k === 'log' ? '约 ' : ''}${tens(t)} 年` : ''}`, X(t) + 26, Y(f) - (f === 1 ? -44 : 30)) }
      if (cur || done) dot(t, f, cur ? '#7fe3d4' : '#c7d3da', cur ? 15 : 10)
    }
    if (d.end) { const t = ageFromRemain(C14_FLOOR, T_C14); g.strokeStyle = '#ffe27a'; g.lineWidth = 5; g.beginPath(); g.moveTo(X(t), T + 60); g.lineTo(X(t), B); g.stroke(); dot(t, C14_FLOOR, '#ffe27a'); g.fillStyle = '#ffe27a'; g.font = `700 40px ${FONT}`; g.textAlign = 'right'; g.fillText('剩 0.1%：约 5.7 万年', X(t) - 16, T + 96) }
    if (d.cursor !== null) { const f = remain(d.cursor, T_C14); dot(d.cursor, f, '#ffffff', 11); g.fillStyle = '#fff'; g.font = `600 38px ${FONT}`; g.textAlign = d.cursor > 30000 ? 'right' : 'left'; g.fillText(`${tens(d.cursor)} 年，剩 ${(f * 100).toFixed(f < 0.01 ? 2 : 1)}%`, X(d.cursor) + (d.cursor > 30000 ? -18 : 18), Y(f) - 58) }
  }} /></group>
}
/** 正在取样的那只瓶：从瓶架飞到取样的地方，停一下，再回来插进读样口 */
function Taking({ k, run, onDone }: { k: CKey; run: number; onDone: () => void }) {
  const g = useRef<THREE.Group>(null), t = useRef(9), cb = useRef(onDone); cb.current = onDone; const last = useRef(0)
  const path = (u: number, o: THREE.Vector3) => { const a = slot(k), b = SRC[k], q = u < 0.35 ? u / 0.35 : u < 0.6 ? 1 : 1 - (u - 0.6) / 0.4, s = q * q * (3 - 2 * q); o.set(a[0] + (b[0] - a[0]) * s, a[1] + (b[1] + 0.06 - a[1]) * s + Math.sin(s * Math.PI) * 0.35, a[2] + (b[2] + 0.14 - a[2]) * s) }
  const o = useRef(new THREE.Vector3())
  useFrame((_, dt) => { if (run !== last.current) { last.current = run; t.current = 0 } if (t.current > 3) return; const was = t.current; t.current += Math.min(dt, 1 / 20) / 2.2; path(Math.min(1, t.current), o.current); g.current?.position.copy(o.current); if (was < 1 && t.current >= 1) { t.current = 9; cb.current() } })
  return <group ref={g} position={slot(k)}><Vial color={CCOL[k]} /></group>
}
export default function Scene4({ d, run, busy, onDone, onPick, onRead }: { d: Data4; run: number; busy: boolean; onDone: () => void; onPick: (k: CKey) => void; onRead: (t: number) => void }) {
  return <group>
    <group position={TB} rotation-y={TRY * 0.4}><Table /></group>
    <mesh position={[SC.at[0], 0.86, SC.at[2] - 0.05]} castShadow><cylinderGeometry args={[0.025, 0.03, 0.22, 20]} /><Metal kind="aluminum" grain="brushed" /></mesh><mesh position={[SC.at[0], 0.765, SC.at[2] - 0.04]} castShadow><cylinderGeometry args={[0.16, 0.17, 0.02, 40]} /><Metal kind="aluminum" grain="brushed" /></mesh>
    <Curve d={d} onRead={onRead} />
    <group position={[0.45, -0.02, 0.3]} rotation-y={0.1}><Bone /></group>
    {CK.map(k => busy && k === d.k ? <Taking key={k} k={k} run={run} onDone={onDone} /> : <group key={k} position={slot(k)}><Vial color={CCOL[k]} fill={d.measured.includes(k) ? 0.75 : 0.05} /></group>)}
    {CK.map(k => <mesh key={k} position={SRC[k]} onClick={e => { e.stopPropagation(); onPick(k) }}><sphereGeometry args={[k === 'log' ? 0.6 : 0.5, 12, 8]} /><meshBasicMaterial colorWrite={false} depthWrite={false} /></mesh>)}
  </group>
}
