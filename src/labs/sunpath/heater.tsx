// 后楼楼顶的太阳能热水器：16 根真空集热管装在铝框里，上端一只保温水箱；
// 支架是可调的三角架：前脚是铰轴，后撑杆可以伸缩，板子绕铰轴转到任意倾角。侧面一只半圆的刻度盘，圆心就在铰轴上。
import { useMemo } from 'react'
import * as THREE from 'three'
import { Metal, Rod, disc, lathe } from '@/lab-kit'

const RAD = Math.PI / 180
/** 集热板沿斜面的长度、东西宽；铰轴离屋面多高；刻度盘半径 */
export const PANEL = { L: 2.0, W: 1.84, hinge: 0.38, dial: 0.8 }

function useDialTex() {
  return useMemo(() => {
    const S = 1024, c = document.createElement('canvas'); c.width = c.height = S
    const g = c.getContext('2d')!, cx = S / 2, cy = S / 2, R = S / 2 - 6
    g.clearRect(0, 0, S, S)
    g.fillStyle = 'rgba(235,240,245,0.28)'; g.beginPath(); g.arc(cx, cy, R, Math.PI, 2 * Math.PI); g.fill()
    g.strokeStyle = 'rgba(25,30,36,0.95)'; g.fillStyle = 'rgba(25,30,36,0.95)'
    for (let a = 0; a <= 180; a++) {
      const t = Math.PI + a * RAD, L = a % 10 === 0 ? 64 : a % 5 === 0 ? 40 : 20
      g.lineWidth = a % 10 === 0 ? 5 : 2.4; g.beginPath(); g.moveTo(cx + Math.cos(t) * R, cy + Math.sin(t) * R); g.lineTo(cx + Math.cos(t) * (R - L), cy + Math.sin(t) * (R - L)); g.stroke()
    }
    g.lineWidth = 4; g.beginPath(); g.arc(cx, cy, R - 2, Math.PI, 2 * Math.PI); g.stroke()
    g.beginPath(); g.moveTo(cx - R, cy - 2); g.lineTo(cx + R, cy - 2); g.stroke()
    // 从两边的水平线起各标 0、30、60，正上方 90
    g.font = '600 44px ui-monospace, Menlo, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'
    for (const a of [30, 60, 90, 120, 150]) { const t = Math.PI + a * RAD, rr = R - 104; g.fillText(String(a > 90 ? 180 - a : a), cx + Math.cos(t) * rr, cy + Math.sin(t) * rr) }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
    return t
  }, [])
}

/** tilt：集热板和屋面的夹角（度） */
export function Heater({ tilt }: { tilt: number }) {
  const a = tilt * RAD, { L, W, hinge } = PANEL
  const dial = useDialTex()
  const parts = useMemo(() => ({
    tank: lathe([[0, -0.97], [0.17, -0.97], [0.22, -0.95], [0.245, -0.9], [0.25, -0.84], [0.25, 0.84], [0.245, 0.9], [0.22, 0.95], [0.17, 0.97], [0, 0.97]], { segs: 48 }),
    cap: disc(0.034, 0.05, { segs: 20 }),
    foot: disc(0.13, 0.05, { segs: 24 }),
  }), [])
  const tubes = Array.from({ length: 16 }, (_, i) => -W / 2 + 0.12 + i * (W - 0.24) / 15)
  const topY = hinge + L * Math.sin(a), backZ = -L * Math.cos(a)
  return (
    <group>
      {/* 两侧的三角支架：前脚、底梁、可伸缩的后撑杆、斜拉杆 */}
      {[-1, 1].map(s => { const x = s * (W / 2 + 0.06); return <group key={s}>
        <mesh position={[x, 0.025, (0.25 + backZ - 0.25) / 2]} castShadow receiveShadow><boxGeometry args={[0.05, 0.05, 0.5 - backZ + 0.25]} /><Metal kind="aluminum" grain="brushed" rough={0.45} /></mesh>
        <Rod from={[x, 0.05, 0]} to={[x, hinge, 0]} r={0.022}><Metal kind="aluminum" grain="brushed" rough={0.45} /></Rod>
        <Rod from={[x, 0.05, backZ - 0.02]} to={[x, topY - 0.05, backZ - 0.02]} r={0.024}><Metal kind="aluminum" grain="brushed" rough={0.45} /></Rod>
        {topY > 0.7 && <Rod from={[x, 0.05, backZ - 0.02]} to={[x, topY * 0.45, backZ - 0.02]} r={0.032}><Metal kind="steel" grain="brushed" /></Rod>}
        <Rod from={[x, 0.06, -0.02]} to={[x, Math.max(0.1, topY * 0.55), backZ * 0.55]} r={0.012}><Metal kind="aluminum" /></Rod>
        {[0.2, backZ - 0.1].map((z, i) => <mesh key={i} geometry={parts.foot} position={[x, -0.02, z]} receiveShadow><meshStandardMaterial color="#8d877c" roughness={0.9} /></mesh>)}
      </group> })}
      {/* 绕铰轴转的集热板 */}
      <group position={[0, hinge, 0]} rotation-x={a}>
        <mesh rotation-z={Math.PI / 2}><cylinderGeometry args={[0.03, 0.03, W + 0.24, 16]} /><Metal kind="steel" grain="turned" /></mesh>
        {[-1, 1].map(s => <mesh key={s} position={[s * (W / 2 + 0.02), 0.04, -L / 2]} castShadow><boxGeometry args={[0.05, 0.07, L + 0.1]} /><Metal kind="aluminum" grain="brushed" rough={0.42} /></mesh>)}
        {/* 下端的托架（一排管托）和背面的横撑 */}
        <mesh position={[0, 0.05, -0.04]} castShadow><boxGeometry args={[W, 0.06, 0.08]} /><Metal kind="aluminum" grain="brushed" rough={0.42} /></mesh>
        <mesh position={[0, -0.01, -L * 0.55]}><boxGeometry args={[W, 0.03, 0.05]} /><Metal kind="aluminum" /></mesh>
        {tubes.map((x, i) => <group key={i} position={[x, 0.09, -L / 2 + 0.02]}>
          {/* 真空管：外层透明玻璃，里面一根深蓝色的吸热管 */}
          <mesh rotation-x={Math.PI / 2} castShadow><cylinderGeometry args={[0.029, 0.029, L - 0.22, 18]} /><meshPhysicalMaterial color="#e8f2f6" transparent opacity={0.3} roughness={0.04} envMapIntensity={1.6} depthWrite={false} /></mesh>
          <mesh rotation-x={Math.PI / 2}><cylinderGeometry args={[0.021, 0.021, L - 0.26, 14]} /><meshStandardMaterial color="#1a2433" roughness={0.32} metalness={0.55} /></mesh>
          <mesh geometry={parts.cap} position={[0, 0, (L - 0.22) / 2]} rotation-x={Math.PI / 2}><meshStandardMaterial color="#2c2f33" roughness={0.6} /></mesh>
        </group>)}
        {/* 上端的保温水箱：不锈钢外壳，两头封头 */}
        <mesh geometry={parts.tank} position={[0, 0.2, -L - 0.12]} rotation-z={Math.PI / 2} castShadow receiveShadow><Metal kind="stainless" grain="brushed" rough={0.3} /></mesh>
        {[-0.6, 0, 0.6].map(x => <mesh key={x} position={[x, 0.2, -L - 0.12]} rotation-z={Math.PI / 2}><torusGeometry args={[0.252, 0.008, 6, 40]} /><Metal kind="steel" /></mesh>)}
        <mesh position={[W / 2 + 0.05, 0.3, -L - 0.12]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.02, 0.02, 0.18, 10]} /><Metal kind="copper" /></mesh>
      </group>
      {/* 刻度盘：圆心在铰轴上，朝东 */}
      <group position={[W / 2 + 0.17, hinge, 0]} rotation-y={Math.PI / 2}>
        <mesh><circleGeometry args={[PANEL.dial, 96, 0, Math.PI]} /><meshBasicMaterial map={dial} transparent toneMapped={false} side={THREE.DoubleSide} depthWrite={false} /></mesh>
        <mesh position-z={-0.01}><circleGeometry args={[PANEL.dial, 96, 0, Math.PI]} /><meshPhysicalMaterial color="#dfe8ee" transparent opacity={0.12} roughness={0.1} side={THREE.DoubleSide} depthWrite={false} /></mesh>
      </group>
      <mesh position={[W / 2 + 0.12, hinge, 0]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.04, 0.04, 0.1, 16]} /><Metal kind="brass" grain="turned" /></mesh>
    </group>
  )
}
