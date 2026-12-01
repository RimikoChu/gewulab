// 集控中心和储能：两层的集控楼（带状窗、门廊、屋顶天线），楼前广场上的户外大屏（钢架、台阶），楼东一排排白色预制舱
// （离镜头最近的一只开着门，里面一架架电池模组），舱与舱之间的储能变流器和升压变压器，以及拓展 2 的电解槽。
import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Metal, Painted, mergeParts, type Part } from '@/lab-kit'
import { BESS, CTRL, ELY, SCREEN } from './layout'
import { box, cyl, pipeGeo } from './kit'
import { cabinTex, rackTex, rep, slabTex } from './mats'

/** 集控楼和楼前的广场 */
export function ControlCenter() {
  const geo = useMemo(() => {
    const P: Part[] = [], { x, z } = CTRL, W = 34, D = 14
    P.push(box(x, 0, z, W, 8.4, D, '#eceae4'), box(x, 8.4, z, W + 0.6, 0.6, D + 0.6, '#d3d0c8'))
    for (const y of [1.2, 5.2]) P.push(box(x, y, z + D / 2 + 0.02, W - 3, 2.0, 0.1, '#5a7184'))        // 两道带状窗
    for (let k = -W / 2 + 2; k <= W / 2 - 2; k += 2.6) for (const y of [1.2, 5.2]) P.push(box(x + k, y, z + D / 2 + 0.08, 0.12, 2.0, 0.12, '#c9ccce'))
    P.push(box(x - 6, 0, z + D / 2 + 1.6, 6, 0.25, 3.2, '#d3d0c8'), box(x - 6, 3.4, z + D / 2 + 1.6, 7, 0.3, 3.6, '#d3d0c8'))   // 门廊
    for (const k of [-8.8, -3.2]) P.push(cyl(x + k, 0, z + D / 2 + 3.1, 0.15, 3.4, '#c9ccce'))
    P.push(cyl(x + 12, 9, z - 3, 0.08, 7, '#9aa0a4'), box(x + 12, 13, z - 3, 1.4, 0.06, 0.06, '#9aa0a4'), box(x - 10, 9, z - 2, 3, 1.4, 2, '#c4c7c9'))   // 天线、空调外机
    // 广场的台阶、花坛、旗杆
    P.push(box(SCREEN.x, 0, SCREEN.z + 3, SCREEN.w + 6, 0.35, 3, '#c9c5bb'), box(SCREEN.x, 0, SCREEN.z + 5.5, SCREEN.w + 10, 0.18, 2.4, '#c9c5bb'))
    for (const k of [-14, 14]) P.push(box(SCREEN.x + k, 0, SCREEN.z + 9, 5, 0.6, 2.2, '#9b9488'), box(SCREEN.x + k, 0.6, SCREEN.z + 9, 4.6, 0.25, 1.8, '#5e7a46'))
    for (const k of [-3, 0, 3]) P.push(cyl(x + 18 + k, 0, z + D / 2 + 8, 0.08, 12, '#c9ccce'))
    return mergeParts(P)
  }, [])
  const pave = useMemo(() => rep(slabTex(), 10, 8), [])
  return <group>
    <mesh rotation-x={-Math.PI / 2} position={[CTRL.x + 10, 0.03, CTRL.z + 32]} receiveShadow><planeGeometry args={[70, 60]} /><meshStandardMaterial map={pave} color="#b9b6ae" roughness={0.9} polygonOffset polygonOffsetFactor={-2} /></mesh>
    <mesh geometry={geo} castShadow receiveShadow><Painted rough={0.6} metal={0.1} /></mesh>
  </group>
}

/** 户外大屏：钢架托着一块 LED 屏，map 是屏上画的东西 */
export function BigScreen({ map }: { map?: THREE.Texture | null }) {
  const { x, z, w, h, y0 } = SCREEN
  const frame = useMemo(() => {
    const P: Part[] = []
    P.push(box(x, y0 - 0.4, z - 0.5, w + 0.8, h + 0.8, 0.6, '#3a3e42'))
    for (const k of [-w / 2 + 2, w / 2 - 2]) P.push(box(x + k, 0, z - 1.2, 0.8, y0, 0.8, '#5b6065'), box(x + k, 0, z - 1.2, 1.8, 0.4, 1.8, '#8d8a82'))
    P.push(box(x, y0 - 1.2, z - 1.2, w, 0.6, 0.6, '#5b6065'))
    return mergeParts(P)
  }, [x, z, w, y0, h])
  return <group>
    <mesh geometry={frame} castShadow receiveShadow><Painted rough={0.5} metal={0.5} /></mesh>
    <mesh position={[x, y0 + h / 2, z - 0.18]}><planeGeometry args={[w, h]} />{map ? <meshBasicMaterial map={map} toneMapped={false} /> : <meshStandardMaterial color="#10161c" roughness={0.3} metalness={0.4} />}</mesh>
  </group>
}

// ---------- 储能电站 ----------
const CW = 12.2, CD = 2.44, CH = 2.9
/** 预制舱的位置：东西向一排排，每排之间留通道放变流器 */
export const CABINS: { x: number; z: number }[] = (() => {
  const out: { x: number; z: number }[] = []
  for (let z = BESS.z0 + 4; z < BESS.z1; z += 13) for (let x = BESS.x0 + CW / 2; x + CW / 2 < BESS.x1; x += CW + 3.2) out.push({ x, z })
  return out
})()
/** 开着门的那只（离镜头最近的一排、最西边） */
export const OPEN = (() => { const zMax = Math.max(...CABINS.map(c => c.z)); return CABINS.filter(c => c.z === zMax).sort((a, b) => a.x - b.x)[0] })()

/** 储能电站。soc：电量（指示灯从绿到满）；mode 1 在充、−1 在放 */
export function Bess({ soc = 0.3, mode = 0 }: { soc?: number; mode?: number }) {
  const shells = useRef<THREE.InstancedMesh>(null), lights = useRef<THREE.InstancedMesh>(null)
  const list = useMemo(() => CABINS.filter(c => c !== OPEN), [])
  const geo = useMemo(() => new THREE.BoxGeometry(CW, CH, CD).translate(0, CH / 2 + 0.3, 0), [])
  const side = useMemo(() => cabinTex(), [])
  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    list.forEach((c, i) => { m.makeTranslation(c.x, 0, c.z); shells.current?.setMatrixAt(i, m); m.makeTranslation(c.x + CW / 2 - 0.9, CH - 0.2, c.z + CD / 2 + 0.03); lights.current?.setMatrixAt(i, m) })
    for (const im of [shells.current, lights.current]) if (im) { im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere() }
  }, [list])
  const lightCol = useMemo(() => new THREE.Color('#3fe07a').lerp(new THREE.Color('#b48cff'), Math.min(1, soc)), [soc])
  const pulse = useRef<THREE.MeshBasicMaterial>(null)
  useFrame(({ clock }) => { if (pulse.current) pulse.current.opacity = mode ? 0.55 + 0.45 * Math.sin(clock.elapsedTime * 5) : 0.9 })
  const yard = useMemo(() => {
    const P: Part[] = []
    // 每两排之间：储能变流器柜和升压变压器
    for (let z = BESS.z0 + 10.5; z < BESS.z1; z += 26) for (let x = BESS.x0 + 10; x < BESS.x1; x += 31) {
      P.push(box(x, 0, z, 6, 2.4, 1.6, '#d7dadc'), box(x + 8, 0, z, 3.2, 2.6, 2.4, '#5d7f5e'))
      for (let k = 0; k < 6; k++) P.push(box(x + 6.6 + k * 0.55, 0.4, z + 1.25, 0.08, 1.8, 0.1, '#4a6a4b'))
      for (const k of [-0.8, 0, 0.8]) P.push(cyl(x + 8 + k, 2.6, z, 0.12, 0.9, '#b8885a'))
    }
    // 舱下的条形基础
    for (const c of CABINS) for (const k of [-CW / 2 + 0.8, CW / 2 - 0.8]) P.push(box(c.x + k, 0, c.z, 0.8, 0.3, CD + 0.4, '#a3a097'))
    // 围墙
    P.push(box((BESS.x0 + BESS.x1) / 2, 0, BESS.z1 + 6, BESS.x1 - BESS.x0 + 12, 2.2, 0.25, '#bdbab2'), box(BESS.x1 + 6, 0, (BESS.z0 + BESS.z1) / 2, 0.25, 2.2, BESS.z1 - BESS.z0 + 12, '#bdbab2'))
    return mergeParts(P)
  }, [])
  const pave = useMemo(() => rep(slabTex(), 14, 12), [])
  return <group>
    <mesh rotation-x={-Math.PI / 2} position={[(BESS.x0 + BESS.x1) / 2, 0.03, (BESS.z0 + BESS.z1) / 2 + 2]} receiveShadow><planeGeometry args={[BESS.x1 - BESS.x0 + 14, BESS.z1 - BESS.z0 + 16]} /><meshStandardMaterial map={pave} color="#aeaba3" roughness={0.92} polygonOffset polygonOffsetFactor={-2} /></mesh>
    <instancedMesh ref={shells} args={[geo, undefined, list.length]} castShadow receiveShadow>
      <meshStandardMaterial attach="material-0" color="#e8eaea" roughness={0.55} /><meshStandardMaterial attach="material-1" color="#e8eaea" roughness={0.55} />
      <meshStandardMaterial attach="material-2" color="#dfe1e1" roughness={0.6} /><meshStandardMaterial attach="material-3" color="#cfd1d1" />
      <meshStandardMaterial attach="material-4" map={side} roughness={0.55} /><meshStandardMaterial attach="material-5" map={side} roughness={0.55} />
    </instancedMesh>
    <instancedMesh ref={lights} args={[undefined, undefined, list.length]}><boxGeometry args={[0.5, 0.18, 0.05]} /><meshBasicMaterial ref={pulse} color={lightCol} toneMapped={false} transparent /></instancedMesh>
    <mesh geometry={yard} castShadow receiveShadow><Painted rough={0.55} metal={0.35} /></mesh>
    <OpenCabin soc={soc} mode={mode} />
  </group>
}

/** 开着门的预制舱：三面壁、顶、两扇门打开，里面两排电池架 */
function OpenCabin({ soc, mode }: { soc: number; mode: number }) {
  const { x, z } = OPEN
  const rack = useMemo(() => rep(rackTex(), 1, 1), [])
  const side = useMemo(() => cabinTex(), [])
  const shell = useMemo(() => {
    const P: Part[] = [], t = 0.06, y = 0.3
    P.push(box(0, y, -CD / 2 + t / 2, CW, CH, t, '#e8eaea'), box(0, y + CH - t, 0, CW, t, CD, '#e3e5e5'), box(0, y, 0, CW, t, CD, '#6d7276'))
    for (const k of [-CW / 2 + t / 2, CW / 2 - t / 2]) P.push(box(k, y, 0, t, CH, CD, '#e8eaea'))
    // 南墙只留两头，中间开门
    P.push(box(-CW / 2 + 1.5, y, CD / 2 - t / 2, 3, CH, t, '#e8eaea'), box(CW / 2 - 1.5, y, CD / 2 - t / 2, 3, CH, t, '#e8eaea'), box(0, y + CH - 0.4, CD / 2 - t / 2, CW - 6, 0.4, t, '#e8eaea'))
    // 打开的两扇门
    P.push(box(-CW / 2 + 3 - 1.5 * 0.2, y + 0.05, CD / 2 + 1.45, 0.05, CH - 0.5, 2.9, '#e1e3e3'), box(CW / 2 - 3 + 0.3, y + 0.05, CD / 2 + 1.45, 0.05, CH - 0.5, 2.9, '#e1e3e3'))
    // 顶上的空调外机
    P.push(box(CW / 2 - 1.6, y + CH, 0, 1.6, 0.7, 1.2, '#cfd3d5'))
    return mergeParts(P)
  }, [])
  const glow = mode === 0 ? 0 : 0.4
  return <group position={[x, 0, z]}>
    <mesh geometry={shell} castShadow receiveShadow><Painted rough={0.55} metal={0.15} /></mesh>
    <mesh position={[0, 0.3 + CH / 2, -CD / 2 - 0.001]} rotation-y={Math.PI}><planeGeometry args={[CW, CH]} /><meshStandardMaterial map={side} roughness={0.55} /></mesh>
    {/* 电池架：沿北墙一排，正面朝门 */}
    {Array.from({ length: 6 }, (_, i) => (
      <group key={i} position={[-CW / 2 + 1.2 + i * 1.95, 0.36, -CD / 2 + 0.5]}>
        <mesh position-y={1.2} castShadow><boxGeometry args={[1.7, 2.4, 0.7]} /><meshStandardMaterial color="#2a2d31" roughness={0.5} metalness={0.3} /></mesh>
        <mesh position={[0, 1.2, 0.351]}><planeGeometry args={[1.62, 2.32]} /><meshStandardMaterial map={rack} roughness={0.5} emissive="#a67cff" emissiveIntensity={glow} emissiveMap={rack} /></mesh>
        {/* 电量条：从下往上亮到 soc */}
        <mesh position={[0.78, 0.1 + 2.2 * soc / 2, 0.36]}><boxGeometry args={[0.06, Math.max(0.02, 2.2 * soc), 0.02]} /><meshBasicMaterial color="#b48cff" toneMapped={false} /></mesh>
      </group>
    ))}
    <mesh position={[0, 0.3 + CH - 0.1, 0]}><boxGeometry args={[CW - 0.4, 0.04, 0.3]} /><meshBasicMaterial color="#f4f6f8" toneMapped={false} /></mesh>
  </group>
}

// ---------- 电解槽（拓展 2） ----------
/** 四台卧式碱性电解槽：一片片极板叠成的圆筒，两头厚端板和一圈拉杆；上面接氢、氧两只分离罐 */
export function Electrolyzers({ on = false }: { on?: boolean }) {
  const { x, z } = ELY
  const stack = useMemo(() => {
    const g = new THREE.CylinderGeometry(1.0, 1.0, 5.6, 40, 1); g.rotateZ(Math.PI / 2); return g
  }, [])
  const pipes = useMemo(() => [0, 1, 2, 3].flatMap(i => [pipeGeo([[x - 3, 2.6, z - 6 + i * 4], [x - 3, 5.2, z - 6 + i * 4], [x + 6, 5.2, z - 6 + i * 4], [x + 9, 5.2, z - 4]], 0.12, 0.5, 10), pipeGeo([[x + 3, 2.6, z - 6 + i * 4], [x + 3, 4.4, z - 6 + i * 4], [x + 6, 4.4, z - 6 + i * 4], [x + 9, 4.4, z + 5]], 0.12, 0.5, 10)]), [x, z])
  const skid = useMemo(() => {
    const P: Part[] = []
    for (let i = 0; i < 4; i++) { const zz = z - 6 + i * 4; P.push(box(x, 0, zz, 7.4, 0.4, 2.6, '#5b6166')); for (const k of [-2.4, 2.4]) P.push(box(x + k, 0.4, zz, 0.6, 1.0, 1.8, '#6a7075')) }
    P.push(box(x + 9, 0, z - 4, 3, 0.4, 3, '#5b6166'), box(x + 9, 0, z + 5, 3, 0.4, 3, '#5b6166'))
    P.push(box(x - 8, 0, z, 3.4, 2.6, 9, '#d8dadc'))   // 整流柜
    return mergeParts(P)
  }, [x, z])
  return <group>
    <mesh geometry={skid} castShadow receiveShadow><Painted rough={0.5} metal={0.5} /></mesh>
    {[0, 1, 2, 3].map(i => {
      const zz = z - 6 + i * 4
      return <group key={i} position={[x, 2.4, zz]}>
        <mesh geometry={stack} castShadow><meshStandardMaterial color="#3f6f9a" roughness={0.5} metalness={0.4} /></mesh>
        {Array.from({ length: 22 }, (_, k) => <mesh key={k} position-x={-2.6 + k * 0.248} rotation-z={Math.PI / 2}><cylinderGeometry args={[1.03, 1.03, 0.05, 40]} /><meshStandardMaterial color="#d8dde0" metalness={0.6} roughness={0.35} /></mesh>)}
        {[-3.0, 3.0].map(k => <mesh key={k} position-x={k} rotation-z={Math.PI / 2} castShadow><cylinderGeometry args={[1.2, 1.2, 0.4, 40]} /><Metal kind="steel" grain="cast" /></mesh>)}
        {Array.from({ length: 8 }, (_, k) => <mesh key={k} position={[0, Math.cos(k * 0.785) * 1.12, Math.sin(k * 0.785) * 1.12]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.04, 0.04, 6.8, 8]} /><Metal kind="steel" grain="turned" /></mesh>)}
      </group>
    })}
    {/* 氢气分离罐（白）、氧气分离罐（浅蓝） */}
    {([[x + 9, z - 4, '#f1f2f0'], [x + 9, z + 5, '#cfe0ec']] as const).map(([px, pz, c], i) => <group key={i} position={[px, 0.4, pz]}>
      <mesh position-y={3.4} castShadow><cylinderGeometry args={[1.1, 1.1, 5.6, 32]} /><meshStandardMaterial color={c} roughness={0.4} /></mesh>
      <mesh position-y={6.2}><sphereGeometry args={[1.1, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color={c} roughness={0.4} /></mesh>
    </group>)}
    {pipes.map((g, i) => <mesh key={i} geometry={g}><meshStandardMaterial color={i % 2 ? '#9fb7c8' : '#e9eae6'} roughness={0.4} metalness={0.5} emissive={on ? (i % 2 ? '#5aa8ff' : '#ffffff') : '#000'} emissiveIntensity={on ? 0.35 : 0} /></mesh>)}
  </group>
}
