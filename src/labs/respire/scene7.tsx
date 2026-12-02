// 酶和细胞呼吸 · 第 7 课画在发酵罐区的东西：中间那只剖开的罐里的酒醪（浅琥珀色、带泡沫层）、通气管和底部的环形分布器、
// 往上冒的气泡（通进去的空气、放出来的二氧化碳）、罐顶通气阀的手轮，以及罐旁仪表屏上的柱状图。
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Metal } from '@/lab-kit'
import { rng } from './kit'
import { M, ST, TANKS } from './layout'
import { SCREEN, TANK } from './plant'

const R = (TANK.r - 0.03) * M, Y0 = TANK.legH * M + 0.15, Y1 = TANK.coneTop * M, LEVEL = 2.45 * M
/** 剖开的罐里的酒醪：后半个圆柱加锥底，剖面上一块半透明的面 */
function Mash({ color }: { color: string }) {
  const g = useMemo(() => {
    const cyl = new THREE.CylinderGeometry(R, R, LEVEL - Y1, 48, 1, true, Math.PI / 2, Math.PI); cyl.translate(0, (LEVEL + Y1) / 2, 0)
    const cone = new THREE.CylinderGeometry(R, 0.1, Y1 - Y0, 48, 1, true, Math.PI / 2, Math.PI); cone.translate(0, (Y1 + Y0) / 2, 0)
    const s = new THREE.Shape([new THREE.Vector2(-0.1, Y0), new THREE.Vector2(0.1, Y0), new THREE.Vector2(R, Y1), new THREE.Vector2(R, LEVEL), new THREE.Vector2(-R, LEVEL), new THREE.Vector2(-R, Y1)])
    const face = new THREE.ShapeGeometry(s); face.translate(0, 0, 0.02)
    const top = new THREE.CircleGeometry(R, 48, 0, Math.PI); top.rotateX(Math.PI / 2); top.translate(0, LEVEL, 0)
    return { cyl, cone, face, top }
  }, [])
  return <group>
    <mesh geometry={g.cyl}><meshStandardMaterial color={color} roughness={0.5} side={THREE.BackSide} /></mesh>
    <mesh geometry={g.cone}><meshStandardMaterial color={color} roughness={0.5} side={THREE.BackSide} /></mesh>
    <mesh geometry={g.face} renderOrder={4}><meshPhysicalMaterial color={color} transparent opacity={0.55} roughness={0.25} clearcoat={0.5} depthWrite={false} side={THREE.DoubleSide} /></mesh>
    {/* 泡沫层 */}
    <mesh position-y={LEVEL + 0.08} geometry={g.top}><meshStandardMaterial color="#f3ead2" roughness={0.9} side={THREE.DoubleSide} /></mesh>
    <mesh position={[0, LEVEL + 0.04, 0.03]}><planeGeometry args={[R * 2, 0.16]} /><meshStandardMaterial color="#efe4c6" roughness={0.9} /></mesh>
  </group>
}
/** 气泡：air 是通进去的空气（从底部分布器出来），gas 是放出来的二氧化碳（从酒醪各处冒出来），都是 0–1 */
function TankBubbles({ air, gas }: { air: number; gas: number }) {
  const N = 420, mesh = useRef<THREE.InstancedMesh>(null), o = useMemo(() => new THREE.Object3D(), [])
  const seed = useMemo(() => { const r = rng(5); return Array.from({ length: N }, (_, i) => ({ a: Math.PI + r() * Math.PI, d: 0.15 + r() * 0.8, ph: r(), s: 0.6 + r() * 0.8, air: i < 160 })) }, [])
  const cur = useRef({ air, gas })
  useFrame((st, dt) => {
    const im = mesh.current; if (!im) return
    const k = 1 - Math.exp(-Math.min(dt, 1 / 30) / 0.8); cur.current.air += (air - cur.current.air) * k; cur.current.gas += (gas - cur.current.gas) * k
    const t = st.clock.elapsedTime
    for (let i = 0; i < N; i++) {
      const b = seed[i], on = b.air ? i < 160 * cur.current.air : (i - 160) < 260 * cur.current.gas
      const y0 = b.air ? Y1 - 0.2 : Y1 + (LEVEL - Y1) * b.ph * 0.6, sp = b.air ? 1.6 : 0.8, u = (t * sp * b.s / (LEVEL - y0) + b.ph) % 1
      const rr = (b.air ? 0.45 * R + Math.sin(u * 20 + i) * 0.08 : b.d * R * 0.95)
      o.position.set(Math.cos(b.a) * rr * 0.98, y0 + u * (LEVEL - y0), Math.max(-R, Math.sin(b.a) * rr) + 0.06)
      o.scale.setScalar(on ? (b.air ? 0.12 : 0.085) * b.s * (0.7 + u * 0.6) : 0.0001); o.updateMatrix(); im.setMatrixAt(i, o.matrix)
    }
    im.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={mesh} args={[undefined, undefined, N]} renderOrder={6}><sphereGeometry args={[1, 10, 8]} /><meshPhysicalMaterial color="#fffaf0" transparent opacity={0.8} roughness={0.05} clearcoat={1} envMapIntensity={2} depthWrite={false} /></instancedMesh>
}
/** 通气管：从罐顶直通到底，末端一圈环形分布器；罐顶一只通气阀，手轮的转角跟着开度 */
function AirLine({ open, onValve }: { open: number; onValve: () => void }) {
  const wheel = useRef<THREE.Group>(null), cur = useRef(open)
  useFrame((_, dt) => { cur.current += (open - cur.current) * (1 - Math.exp(-Math.min(dt, 1 / 30) / 0.4)); if (wheel.current) wheel.current.rotation.y = cur.current * Math.PI * 1.5 })
  const top = (TANK.top + TANK.dome) * M
  return <group position={[0, 0, -0.35 * M]}>
    <mesh position-y={(Y1 - 0.2 + top + 0.5) / 2}><cylinderGeometry args={[0.022 * M, 0.022 * M, top + 0.5 - (Y1 - 0.2), 16]} /><Metal kind="stainless" grain="turned" /></mesh>
    <mesh position-y={Y1 - 0.2} rotation-x={Math.PI / 2}><torusGeometry args={[0.45 * R, 0.018 * M, 8, 40, Math.PI]} /><Metal kind="stainless" grain="turned" /></mesh>
    <group position-y={top + 0.55} onClick={e => { e.stopPropagation(); onValve() }}>
      <mesh><boxGeometry args={[0.09 * M, 0.08 * M, 0.09 * M]} /><meshStandardMaterial color="#3a5a78" metalness={0.5} roughness={0.4} /></mesh>
      <mesh position-y={0.12 * M}><cylinderGeometry args={[0.01 * M, 0.01 * M, 0.12 * M, 8]} /><Metal kind="steel" /></mesh>
      <group ref={wheel} position-y={0.18 * M}>
        <mesh rotation-x={Math.PI / 2}><torusGeometry args={[0.075 * M, 0.009 * M, 10, 36]} /><meshStandardMaterial color="#c0392b" roughness={0.4} /></mesh>
        {[0, 1, 2].map(k => <mesh key={k} rotation-y={k * Math.PI / 3}><boxGeometry args={[0.15 * M, 0.01 * M, 0.012 * M]} /><meshStandardMaterial color="#c0392b" roughness={0.4} /></mesh>)}
      </group>
    </group>
  </group>
}
/** 仪表屏：两根柱子（氧气吸收量、二氧化碳释放量），多出来的那一截单独着色 */
function ScreenFace({ o2, co2, max = 14 }: { o2: number; co2: number; max?: number }) {
  const { tex, ctx } = useMemo(() => { const c = document.createElement('canvas'); c.width = 512; c.height = 352; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return { tex: t, ctx: c.getContext('2d')! } }, [])
  useEffect(() => {
    const g = ctx; g.fillStyle = '#0b1418'; g.fillRect(0, 0, 512, 352)
    g.strokeStyle = 'rgba(127,227,212,0.25)'; g.lineWidth = 2; for (let k = 0; k <= 4; k++) { const y = 300 - k * 62; g.beginPath(); g.moveTo(60, y); g.lineTo(480, y); g.stroke() }
    const bar = (x: number, v: number, c: string) => { const h = v / max * 248; g.fillStyle = c; g.fillRect(x, 300 - h, 120, h) }
    bar(110, o2, '#5aa9e6'); bar(290, Math.min(co2, o2), '#7fe3d4'); if (co2 > o2) { const h0 = o2 / max * 248, h = (co2 - o2) / max * 248; g.fillStyle = '#ffb347'; g.fillRect(290, 300 - h0 - h, 120, h) }
    g.fillStyle = '#d8f3ee'; g.font = '600 30px "PingFang SC", "Microsoft YaHei", sans-serif'; g.textAlign = 'center'
    g.fillText('O₂ 吸收', 170, 338); g.fillText('CO₂ 释放', 350, 338)
    g.font = '700 40px ui-monospace, Menlo, monospace'; g.fillText(String(o2), 170, 290 - o2 / max * 248); g.fillText(String(co2), 350, 290 - co2 / max * 248)
    tex.needsUpdate = true
  }, [o2, co2, max, ctx, tex])
  return <mesh position={[SCREEN.x, SCREEN.y, SCREEN.z + 0.15]}><planeGeometry args={[SCREEN.w, SCREEN.h]} /><meshBasicMaterial map={tex} toneMapped={false} /></mesh>
}

/** air：通气阀开度（0 密封、0.5 少量、1 充分）；gas：放气的多少（0–1）；lacto：换成了乳酸菌 */
export function Tank7({ air, gas, o2, co2, lacto, onValve }: { air: number; gas: number; o2: number; co2: number; lacto: boolean; onValve: () => void }) {
  return <group>
    <group position={[ST.tank, 0, TANKS.z]}>
      <Mash color={lacto ? '#efe6cf' : '#d7a34e'} />
      <TankBubbles air={air} gas={gas} />
      <AirLine open={air} onValve={onValve} />
    </group>
    <ScreenFace o2={o2} co2={co2} />
  </group>
}
