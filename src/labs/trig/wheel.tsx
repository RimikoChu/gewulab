// 摩天轮：A 形钢管支架、轴心轮毂、两侧的轮辋桁架、拉索辐条、24 只吊着的座舱、套在外面不随轮子转的刻度环。
// 原点在轮毂中心，轮面在 x–y 平面里，正对南边（+z）的镜头。angle 是轮子转过的角（度，从镜头这边看逆时针为正）。
// 尺寸按半径 R 等比缩放：大轮 R = 50 m，小轮 R = 25 m。
import { memo, useMemo, useRef } from 'react'
import { RoundedBox } from '@react-three/drei'
import { useThree, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Metal, bolts, disc } from '@/lab-kit'
import { makeNumber, makePlate } from './mats'

type V3 = [number, number, number]
const D = Math.PI / 180

/** 两点之间的一根圆管 */
function tube(a: V3, b: V3, r: number, seg = 10) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r, r, d.length(), seg, 1)
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()))
  g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2)
  return g
}
function ring(R: number, r: number, z: number, seg = 160) { const g = new THREE.TorusGeometry(R, r, 10, seg); g.translate(0, 0, z); return g }
const P = (r: number, a: number, z: number): V3 => [r * Math.cos(a), r * Math.sin(a), z]

/** 会转的钢结构：两侧轮辋（外圈主管、内圈副管、之字形腹杆）、每只舱位的横轴、拉索辐条、轮毂的筒体 */
function frameGeo(R: number) {
  const s = R / 50, zr = 2.6 * s, ri = R - 2.8 * s, hubZ = 5.5 * s, hubR = 2.2 * s
  const white: THREE.BufferGeometry[] = [], cable: THREE.BufferGeometry[] = []
  for (const z of [zr, -zr]) {
    white.push(ring(R, 0.5 * s, z), ring(ri, 0.32 * s, z))
    for (let i = 0; i < 48; i++) {
      const a0 = i / 48 * Math.PI * 2, a1 = (i + 1) / 48 * Math.PI * 2
      white.push(tube(P(R, a0, z), P(ri, (a0 + a1) / 2, z), 0.18 * s, 6), tube(P(ri, (a0 + a1) / 2, z), P(R, a1, z), 0.18 * s, 6))
    }
  }
  for (let i = 0; i < 24; i++) {
    const a = i * 15 * D
    white.push(tube(P(R, a, zr), P(R, a, -zr), 0.3 * s, 8))                                   // 座舱的横轴
    white.push(tube(P(ri, a + 7.5 * D, zr), P(ri, a + 7.5 * D, -zr), 0.2 * s, 6))
    white.push(tube(P(R, a, zr), P(ri, a + 7.5 * D, -zr), 0.12 * s, 6))                       // 两侧之间的斜撑
    // 拉索辐条：从轮毂两端的法兰拉到内圈，两侧错开半格，交叉着拉
    for (const [z, off] of [[hubZ, 0], [-hubZ, 7.5 * D]] as const) cable.push(tube(P(hubR * 1.35, a + off + 18 * D, z), P(ri, a + off, Math.sign(z) * zr), 0.13 * s, 5))
  }
  const hub = new THREE.CylinderGeometry(hubR, hubR, hubZ * 2, 40); hub.rotateX(Math.PI / 2); white.push(hub)
  return { white: mergeGeometries(white), cable: mergeGeometries(cable) }
}

/** 不转的 A 形支架：每侧两条斜腿、横撑，顶上的轴承座；地脚是混凝土墩加一圈螺栓。hub 是轴心离地高 */
function standGeo(R: number, hub: number) {
  const s = R / 50, zt = 7.4 * s, spread = hub * 0.42, zf = zt + hub * 0.16
  const steel: THREE.BufferGeometry[] = [], conc: THREE.BufferGeometry[] = []
  for (const sz of [1, -1]) {
    const top: V3 = [0, 0, sz * zt]
    for (const sx of [1, -1]) {
      steel.push(tube(top, [sx * spread, -hub + 1.2, sz * zf], 0.95 * s, 16))
      const f = new THREE.BoxGeometry(5 * s, 2.4, 5 * s); f.translate(sx * spread, -hub + 1.2 - 1.2 + 1.2 / 2 + 0.6, sz * zf); conc.push(f)
      const b = bolts(8, 1.6 * s, 0.28 * s, 0.25); b.translate(sx * spread, -hub + 2.4, sz * zf); steel.push(b)
      const pl = disc(2.1 * s, 0.25, { segs: 24 }); pl.translate(sx * spread, -hub + 2.4, sz * zf); steel.push(pl)
    }
    for (const k of [0.38, 0.72]) { const y = -hub * k, x = spread * k, z = sz * (zt + (zf - zt) * k); steel.push(tube([-x, y, z], [x, y, z], 0.5 * s, 10)) }
    steel.push(tube([-spread * 0.72, -hub * 0.72, sz * (zt + (zf - zt) * 0.72)], [spread * 0.38, -hub * 0.38, sz * (zt + (zf - zt) * 0.38)], 0.34 * s, 8))
    const brg = new THREE.BoxGeometry(4.2 * s, 4.6 * s, 2.4 * s); brg.translate(0, 0, sz * zt); steel.push(brg)
  }
  // 两侧之间的横撑（离地低处，挡不住轮子）
  for (const sx of [1, -1]) steel.push(tube([sx * spread * 0.9, -hub * 0.9, zf * 0.98], [sx * spread * 0.9, -hub * 0.9, -zf * 0.98], 0.45 * s, 10))
  const axle = new THREE.CylinderGeometry(0.9 * s, 0.9 * s, zt * 2 + 2.4 * s, 24); axle.rotateX(Math.PI / 2); steel.push(axle)
  return { steel: mergeGeometries(steel), conc: mergeGeometries(conc) }
}

/** 刻度环：每 15° 一道刻线，0°、90°、180°、270° 处长一些；环和刻线合成一个模型 */
function scaleGeo(R: number) {
  const s = R / 50, rr = R + 6 * s, z = 3.4 * s, list: THREE.BufferGeometry[] = [ring(rr, 0.22 * s, z, 200)]
  for (let i = 0; i < 24; i++) { const a = i * 15 * D, big = i % 6 === 0; list.push(tube(P(rr, a, z), P(rr + (big ? 3.2 : 1.8) * s, a, z), (big ? 0.24 : 0.16) * s, 6)) }
  return mergeGeometries(list)
}

/** 一只座舱：吊架上的轴承套在横轴上，舱体靠重力始终竖直。原点在横轴（量位置的那一点） */
function Cabin({ s, n, color, glow, num }: { s: number; n: number; color: string; glow?: string; num: string }) {
  const k = Math.max(0.62, s), w = 5 * k, h = 3.3 * k, d = 3.1 * k, hang = 1.4 * k, cy = -hang - h / 2
  const map = makeNumber(n, color === '#f2f2ee' ? '#24303a' : '#ffffff', color === '#f2f2ee' ? '#ffffff' : color)
  return (
    <group>
      {/* 吊架：两根斜杆从轴承拉到舱顶 */}
      <mesh position={[0, 0, 0]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.42 * k, 0.42 * k, d * 0.9, 16]} /><Metal kind="steel" grain="turned" /></mesh>
      {[-1, 1].map(sx => <mesh key={sx} position={[sx * w * 0.2, -hang / 2, 0]} rotation-z={sx * 0.5}><boxGeometry args={[0.22 * k, hang * 1.12, 0.22 * k]} /><meshStandardMaterial color="#d8dadb" metalness={0.4} roughness={0.45} /></mesh>)}
      {/* 舱顶、舱体、一圈玻璃窗、舱底 */}
      <RoundedBox args={[w * 0.96, 0.36 * k, d * 0.96]} radius={0.12 * k} position={[0, -hang - 0.1 * k, 0]}><meshStandardMaterial color={color} roughness={0.4} metalness={0.1} emissive={glow ?? '#000000'} emissiveIntensity={glow ? 0.9 : 0} /></RoundedBox>
      <RoundedBox args={[w, h, d]} radius={0.5 * k} smoothness={3} position={[0, cy, 0]} castShadow><meshStandardMaterial color={color} roughness={0.38} metalness={0.1} emissive={glow ?? '#000000'} emissiveIntensity={glow ? 0.7 : 0} /></RoundedBox>
      <RoundedBox args={[w + 0.06, h * 0.46, d + 0.06]} radius={0.3 * k} smoothness={3} position={[0, cy + h * 0.1, 0]}><meshStandardMaterial color="#1b2b38" roughness={0.08} metalness={0.6} envMapIntensity={1.4} /></RoundedBox>
      {/* 窗框的竖梃 */}
      {[-0.25, 0.25].map(fx => <mesh key={fx} position={[fx * w, cy + h * 0.1, d / 2 + 0.05]}><boxGeometry args={[0.14 * k, h * 0.46, 0.04]} /><meshStandardMaterial color={color} roughness={0.4} /></mesh>)}
      <mesh position={[0, cy - h / 2 + 0.12 * k, 0]}><boxGeometry args={[w * 0.86, 0.28 * k, d * 0.86]} /><meshStandardMaterial color="#3a3f45" roughness={0.7} /></mesh>
      {/* 舱门上的号码 */}
      <mesh position={[w * 0.28, cy - h * 0.27, d / 2 + 0.04]}><planeGeometry args={[1.25 * k, 1.25 * k]} /><meshBasicMaterial map={map} toneMapped={false} color={num} /></mesh>
    </group>
  )
}

export interface WheelProps {
  R: number; hub: number; angle: number; accent: string
  /** 要亮起来的座舱：舱号 → 颜色 */
  glow?: Record<number, string>
  /** 点一只座舱 */
  onCabin?: (n: number) => void
  /** 拖 1 号舱：参数是轮子要转到的角（度，连续，不折回 0–360） */
  onDrag?: (deg: number) => void
  onDragEnd?: () => void
  /** 世界坐标里的轮毂中心（拖动时算角度用） */
  center: V3
}

const Static = memo(function Static({ R, hub }: { R: number; hub: number }) {
  const st = useMemo(() => standGeo(R, hub), [R, hub]), sc = useMemo(() => scaleGeo(R), [R])
  const s = R / 50
  return (
    <group>
      <mesh geometry={st.steel} castShadow receiveShadow><meshStandardMaterial color="#c9cfd4" roughness={0.3} metalness={0.6} envMapIntensity={1.1} /></mesh>
      <mesh geometry={st.conc} receiveShadow castShadow><meshStandardMaterial color="#a9a69d" roughness={0.92} /></mesh>
      <mesh geometry={sc}><meshStandardMaterial color="#545b63" roughness={0.45} metalness={0.6} /></mesh>
      {[0, 90, 180, 270].map(d => { const p = P(R + 11 * s, d * D, 3.4 * s); return <mesh key={d} position={p}><planeGeometry args={[9 * s, 4.5 * s]} /><meshStandardMaterial map={makePlate(`${d}°`)} roughness={0.6} /></mesh> })}
    </group>
  )
})

const Frame = memo(function Frame({ R }: { R: number }) {
  const g = useMemo(() => frameGeo(R), [R]), s = R / 50
  const fl = useMemo(() => { const d = disc(3.2 * s, 0.5 * s, { segs: 40 }); d.rotateX(Math.PI / 2); return d }, [s])
  const bl = useMemo(() => { const b = bolts(16, 2.6 * s, 0.34 * s, 0.3 * s); b.rotateX(Math.PI / 2); return b }, [s])
  return (
    <group>
      <mesh geometry={g.white} castShadow><meshStandardMaterial color="#d3d8dc" roughness={0.32} metalness={0.55} envMapIntensity={1.1} /></mesh>
      <mesh geometry={g.cable}><meshStandardMaterial color="#8d969d" roughness={0.3} metalness={0.85} /></mesh>
      {[1, -1].map(z => <group key={z} position={[0, 0, z * 5.5 * s]} rotation-y={z < 0 ? Math.PI : 0}>
        <mesh geometry={fl} position={[0, 0, 0.5 * s]}><Metal kind="steel" grain="turned" /></mesh>
        <mesh geometry={bl} position={[0, 0, 0.5 * s]}><Metal kind="steel" /></mesh>
      </group>)}
    </group>
  )
})

export function Wheel({ R, hub, angle, accent, glow, onCabin, onDrag, onDragEnd, center }: WheelProps) {
  const s = R / 50, rot = angle * D
  const { gl } = useThree()
  const controls = useThree(st => st.controls) as { enabled: boolean } | null
  const drag = useRef<{ base: number; a0: number } | null>(null)
  const plane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), [])
  const at = (e: ThreeEvent<PointerEvent>) => { const p = new THREE.Vector3(); e.ray.intersectPlane(plane, p); return Math.atan2(p.y - center[1], p.x - center[0]) / D }
  const dragH = onDrag ? {
    onPointerDown: (e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); (e.target as Element).setPointerCapture(e.pointerId); drag.current = { base: angle, a0: at(e) }; if (controls) controls.enabled = false; gl.domElement.style.cursor = 'grabbing' },
    onPointerMove: (e: ThreeEvent<PointerEvent>) => {
      const d = drag.current; if (!d) return
      let delta = at(e) - d.a0; delta -= Math.round(delta / 360) * 360
      // 一点一点累加，可以连续转好几圈
      d.base += delta; d.a0 = at(e); onDrag(d.base)
    },
    onPointerUp: (e: ThreeEvent<PointerEvent>) => { drag.current = null; (e.target as Element).releasePointerCapture?.(e.pointerId); if (controls) controls.enabled = true; gl.domElement.style.cursor = ''; onDragEnd?.() },
    onPointerOver: () => { if (!drag.current) gl.domElement.style.cursor = 'grab' },
    onPointerOut: () => { if (!drag.current) gl.domElement.style.cursor = '' },
  } : null
  return (
    <group>
      <Static R={R} hub={hub} />
      <group rotation-z={rot}>
        <Frame R={R} />
        {Array.from({ length: 24 }, (_, i) => {
          const n = i + 1, a = i * 15 * D, color = n === 1 ? accent : '#f2f2ee'
          const click = onCabin ? { onClick: (e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); onCabin(n) }, onPointerOver: () => { gl.domElement.style.cursor = 'pointer' }, onPointerOut: () => { gl.domElement.style.cursor = '' } } : null
          return (
            <group key={n} position={P(R, a, 0)} rotation-z={-rot}>
              <group {...(n === 1 && dragH ? dragH : click ?? {})}>
                <Cabin s={s} n={n} color={color} glow={glow?.[n]} num={'#ffffff'} />
              </group>
            </group>
          )
        })}
      </group>
    </group>
  )
}
