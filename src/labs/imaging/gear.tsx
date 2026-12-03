// 影像中心里共用的器材：显示屏、X 射线管和悬吊架、平板探测器和立柱、检查床、射线束。1 个单位 = 10 cm。
import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Metal, Painted, Rod, disc, lathe, mergeParts, type Part, type RY } from '@/lab-kit'
import type { V3 } from './kit'
import { FONT, beamMat, canvasTex, shellPaint } from './mats'

// ---------- 显示屏 ----------
/** 一块画布当屏幕：deps 变了就重画 */
export function useScreen(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, deps: unknown[]) {
  const t = useMemo(() => { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t }, [w, h])
  useEffect(() => { const g = (t.image as HTMLCanvasElement).getContext('2d')!; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#071015'; g.fillRect(0, 0, w, h); draw(g, w, h); t.needsUpdate = true }, deps)   // eslint-disable-line react-hooks/exhaustive-deps
  return t
}
export const txt = (g: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, color = '#cfe6ea', align: CanvasTextAlign = 'left', weight = 600) => { g.font = `${weight} ${size}px ${FONT}`; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y) }
/** 显示器：黑边框、略厚的机身。children 画在屏幕平面上（原点在屏幕中心） */
export function Monitor({ w, h, map, mat, position, rotation = 0, tilt = 0, back = true, children }: { w: number; h: number; map?: THREE.Texture; mat?: THREE.Material; position: V3; rotation?: number; tilt?: number; back?: boolean; children?: ReactNode }) {
  return <group position={position} rotation={[tilt, rotation, 0]}>
    <RoundedBox args={[w + 0.42, h + 0.42, 0.32]} radius={0.12} smoothness={4} position-z={-0.17} castShadow><meshPhysicalMaterial color="#15191c" roughness={0.35} clearcoat={0.5} /></RoundedBox>
    {back && <RoundedBox args={[w * 0.6, h * 0.6, 0.4]} radius={0.15} position-z={-0.45}><meshStandardMaterial color="#22282c" roughness={0.6} /></RoundedBox>}
    {mat ? <mesh material={mat} position-z={0.006}><planeGeometry args={[w, h]} /></mesh> : <mesh position-z={0.006}><planeGeometry args={[w, h]} /><meshBasicMaterial map={map} toneMapped={false} /></mesh>}
    {children}
  </group>
}
/** 落地的屏幕支架：圆底座、立杆 */
export function Pole({ x, z = -1, h, r = 0.22 }: { x: number; z?: number; h: number; r?: number }) {
  const g = useMemo(() => lathe([[0, 0], [1.9, 0], [2.0, 0.08], [1.9, 0.26], [0.5, 0.42], [0.42, 0.7], [0, 0.7]] as RY[]), [])
  return <group position={[x, 0, z]}><mesh geometry={g} castShadow receiveShadow><meshStandardMaterial color="#3a444a" roughness={0.45} metalness={0.5} /></mesh><mesh position-y={h / 2} castShadow><cylinderGeometry args={[r, r, h, 24]} /><Metal kind="aluminum" rough={0.5} env={0.7} /></mesh></group>
}

// ---------- 射线束 ----------
/** 沿 +x 的四棱台：从 x0 处 [半高, 半宽] 到 x1 处。fade：从头到尾的亮度 */
export function Beam({ x0, x1, a, b, y = 0, z = 0, fade = [1, 1], opacity = 0.3, color = '#5fe3f0', y1 = y, z1 = z }: { x0: number; x1: number; a: [number, number]; b: [number, number]; y?: number; z?: number; y1?: number; z1?: number; fade?: [number, number]; opacity?: number; color?: string }) {
  const g = useMemo(() => {
    const c = (x: number, yy: number, zz: number, [h, w]: [number, number]): V3[] => [[x, yy - h, zz - w], [x, yy + h, zz - w], [x, yy + h, zz + w], [x, yy - h, zz + w]]
    const A = c(x0, y, z, a), B = c(x1, y1, z1, b), pos: number[] = [], col: number[] = []
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; for (const [p, f] of [[A[i], 0], [B[i], 1], [A[j], 0], [A[j], 0], [B[i], 1], [B[j], 1]] as [V3, number][]) { pos.push(...p); const k = fade[f]; col.push(k, k, k) } }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return q
  }, [x0, x1, y, z, y1, z1, a[0], a[1], b[0], b[1], fade[0], fade[1]])   // eslint-disable-line react-hooks/exhaustive-deps
  const m = useMemo(() => { const k = beamMat(color, opacity); k.vertexColors = true; return k }, [color, opacity])
  return <mesh geometry={g} material={m} renderOrder={12} />
}

// ---------- X 射线管、悬吊架 ----------
/** 朝 +x 照。原点在焦点；hang 是焦点到天花板导轨的高度（不吊就写 0） */
export function XTube({ position, hang = 0, on = 0, scale = 1, column = true }: { position: V3; hang?: number; on?: number; scale?: number; column?: boolean }) {
  const m = useMemo(() => {
    const p: RY[] = [[0, -1.75], [0.5, -1.72], [0.66, -1.6], [0.7, -1.4], [0.7, -0.62], [0.78, -0.56], [0.78, 0.56], [0.7, 0.62], [0.7, 1.4], [0.66, 1.6], [0.5, 1.72], [0, 1.75]]
    const cable = (s: number) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-0.1, 0.1, s * 1.7), new THREE.Vector3(-0.5, 0.3, s * 2.15), new THREE.Vector3(-1.2, 1.2, s * 1.9), new THREE.Vector3(-1.0, 3.4, s * 1.0), new THREE.Vector3(-0.75, 5.2, s * 0.55)]), 40, 0.12, 10)
    const cross = canvasTex(256, 256, g => { g.fillStyle = '#d9f6ff'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#274650'; g.lineWidth = 6; g.beginPath(); g.moveTo(128, 0); g.lineTo(128, 256); g.moveTo(0, 128); g.lineTo(256, 128); g.stroke() })
    const face = canvasTex(256, 160, g => { g.fillStyle = '#0d1a20'; g.fillRect(0, 0, 256, 160); g.font = `700 40px ${FONT}`; g.fillStyle = '#7fe8ff'; g.textAlign = 'center'; g.fillText('100 cm', 128, 62); g.font = `500 30px ${FONT}`; g.fillStyle = '#a7c0c8'; g.fillText('焦点到探测器', 128, 118) })
    return { body: lathe(p, { segs: 64 }).rotateX(Math.PI / 2), cables: mergeGeometries([cable(1), cable(-1)]), cross, face, paint: shellPaint('#e6e8e4'), grey: shellPaint('#8d999e', 0.45) }
  }, [])
  return <group position={position} scale={scale}>
    <mesh geometry={m.body} material={m.paint} castShadow receiveShadow />
    {[-0.6, 0.6].map(z => <mesh key={z} position-z={z} rotation-x={Math.PI / 2}><torusGeometry args={[0.775, 0.035, 10, 60]} /><Metal kind="steel" /></mesh>)}
    <mesh geometry={m.cables} castShadow><meshStandardMaterial color="#1d2226" roughness={0.7} /></mesh>
    {/* 束光器：方盒，前面是带十字线的窗，侧面两个旋钮 */}
    <group position={[1.35, 0, 0]}>
      <RoundedBox args={[1.25, 1.5, 1.6]} radius={0.12} smoothness={4} material={m.paint} castShadow receiveShadow />
      <RoundedBox args={[0.14, 1.28, 1.36]} radius={0.04} position-x={0.66} material={m.grey} />
      <mesh position-x={0.735} rotation-y={Math.PI / 2}><planeGeometry args={[0.95, 0.95]} /><meshBasicMaterial map={m.cross} color={on > 0 ? '#ffffff' : '#7d9097'} toneMapped={false} /></mesh>
      {[-0.3, 0.3].map(x => <mesh key={x} position={[x, -0.35, 0.86]} rotation-x={Math.PI / 2} castShadow><cylinderGeometry args={[0.17, 0.19, 0.16, 24]} /><meshStandardMaterial color="#2a3136" roughness={0.5} /></mesh>)}
      <mesh position={[0, 0.3, 0.806]}><planeGeometry args={[0.8, 0.5]} /><meshBasicMaterial map={m.face} toneMapped={false} /></mesh>
    </group>
    <mesh position={[-0.2, 0, 0]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.36, 0.36, 1.5, 32]} /><primitive object={m.grey} attach="material" /></mesh>
    {/* 把手 */}
    {[-1, 1].map(s => <Rod key={s} from={[-0.5, -0.55, s * 1.15]} to={[1.2, -1.15, s * 1.15]} r={0.07}><Metal kind="stainless" /></Rod>)}
    <Rod from={[1.2, -1.15, -1.15]} to={[1.2, -1.15, 1.15]} r={0.08}><meshStandardMaterial color="#23292d" roughness={0.6} /></Rod>
    {/* 悬吊：转轴座、四节套筒 */}
    {column && <RoundedBox args={[1.1, 1.0, 1.1]} radius={0.12} position={[-0.75, 1.15, 0]} material={m.paint} castShadow />}
    {column && [[0.36, 0], [0.44, 0.3], [0.52, 0.56], [0.6, 0.8]].map(([r, f]) => { const a = 1.6 + (hang - 1.6) * f; return <mesh key={r} position={[-0.75, (a + hang) / 2, 0]} castShadow><boxGeometry args={[r * 2, hang - a, r * 2]} /><Metal kind="aluminum" rough={0.5} env={0.7} /></mesh> })}
  </group>
}

// ---------- 平板探测器 ----------
const plateFace = () => canvasTex(512, 512, g => {
  g.fillStyle = '#20282d'; g.fillRect(0, 0, 512, 512); g.strokeStyle = '#8fa5ad'; g.lineWidth = 4; g.strokeRect(26, 26, 460, 460); g.globalAlpha = 0.8
  g.beginPath(); g.moveTo(256, 26); g.lineTo(256, 486); g.moveTo(26, 256); g.lineTo(486, 256); g.stroke()
  for (const [x, y] of [[120, 130], [332, 130], [226, 300]]) g.strokeRect(x, y, 62, 96)
})
/** 平板探测器：正面朝 −x，边长 size。spot：受照的亮度（0–1）和范围 */
export function Detector({ position, size = 4.3, children, column, floor = 0 }: { position: V3; size?: number; children?: ReactNode; column?: number; floor?: number }) {
  const m = useMemo(() => ({ face: plateFace(), paint: shellPaint('#e6e8e4') }), [])
  return <group position={position}>
    <RoundedBox args={[0.42, size + 0.5, size + 0.5]} radius={0.12} smoothness={4} position-x={0.24} material={m.paint} castShadow receiveShadow />
    <mesh position-x={0.024} rotation-y={-Math.PI / 2}><planeGeometry args={[size, size]} /><meshStandardMaterial map={m.face} roughness={0.35} /></mesh>
    {children}
    {column !== undefined && <>
      <RoundedBox args={[0.7, 1.7, 1.5]} radius={0.1} position={[0.75, 0, 0]}><meshStandardMaterial color="#5c686e" roughness={0.5} metalness={0.3} /></RoundedBox>
      <group position={[1.35, floor - position[1], 0]}>
        <mesh position-y={column / 2} castShadow receiveShadow><boxGeometry args={[0.75, column, 1.2]} /><Metal kind="aluminum" rough={0.5} env={0.7} /></mesh>
        {[-0.36, 0.36].map(z => <mesh key={z} position={[-0.39, column / 2, z]}><boxGeometry args={[0.06, column - 0.6, 0.12]} /><meshStandardMaterial color="#39434a" roughness={0.4} metalness={0.6} /></mesh>)}
        <RoundedBox args={[2.6, 0.35, 2.8]} radius={0.1} position={[0.1, 0.18, 0]} castShadow><meshStandardMaterial color="#4a565c" roughness={0.5} /></RoundedBox>
      </group>
    </>}
  </group>
}

// ---------- 检查床 ----------
/** 床面沿 x，长 l 宽 w，床面高 top；cradle：床面两边翘起来（CT、核医学的窄床） */
export function Bed({ position = [0, 0, 0], l, w, top, base = true, sheet = true, color = '#31505f' }: { position?: V3; l: number; w: number; top: number; base?: boolean; sheet?: boolean; color?: string }) {
  const g = useMemo(() => {
    const s = new THREE.Shape(), h = w / 2; s.moveTo(-h, 0.32); s.quadraticCurveTo(0, -0.3, h, 0.32); s.lineTo(h, 0.5); s.lineTo(h - 0.12, 0.5); s.quadraticCurveTo(0, -0.08, -h + 0.12, 0.5); s.lineTo(-h, 0.5); s.closePath()
    const pad = new THREE.Shape(); pad.moveTo(-h + 0.25, 0.36); pad.quadraticCurveTo(0, -0.06, h - 0.25, 0.36); pad.lineTo(h - 0.4, 0.5); pad.quadraticCurveTo(0, 0.16, -h + 0.4, 0.5); pad.closePath()
    const e = (q: THREE.Shape, len: number, b: number) => new THREE.ExtrudeGeometry(q, { depth: len, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 3, curveSegments: 24 }).translate(0, 0, -len / 2).rotateY(Math.PI / 2)
    return { tray: e(s, l, 0.05), pad: e(pad, l - 0.7, 0.06) }
  }, [l, w])
  return <group position={position}>
    <mesh geometry={g.tray} position-y={top - 0.3} castShadow receiveShadow><meshPhysicalMaterial color="#d9ddda" roughness={0.35} clearcoat={0.4} /></mesh>
    {sheet && <mesh geometry={g.pad} position-y={top - 0.3} receiveShadow><meshStandardMaterial color={color} roughness={0.75} /></mesh>}
    {base && <>
      <RoundedBox args={[l * 0.62, 1.0, w * 0.62]} radius={0.15} position-y={top - 1.0} castShadow><meshPhysicalMaterial color="#e6e8e4" roughness={0.36} clearcoat={0.5} /></RoundedBox>
      <RoundedBox args={[l * 0.3, top - 1.6, w * 0.5]} radius={0.2} position-y={(top - 1.2) / 2} castShadow><meshStandardMaterial color="#a9b4b7" roughness={0.45} /></RoundedBox>
      <RoundedBox args={[l * 0.5, 0.5, w * 0.8]} radius={0.15} position-y={0.25} castShadow receiveShadow><meshStandardMaterial color="#47535a" roughness={0.5} /></RoundedBox>
    </>}
  </group>
}
/** 一批方块圆柱拼的静物 */
export function Parts({ list, rough = 0.5, metal = 0.1 }: { list: Part[]; rough?: number; metal?: number }) { const g = useMemo(() => mergeParts(list), [list]); return <mesh geometry={g} castShadow receiveShadow><Painted rough={rough} metal={metal} /></mesh> }
/** 玻璃的透过率量筒一样的光柱：高度按比例，旁边有刻度 */
export function LightColumn({ position, h = 3.4, v, color = '#5fe3f0', label }: { position: V3; h?: number; v: number; color?: string; label?: string }) {
  const m = useMemo(() => ({ base: disc(0.5, 0.2), scale: canvasTex(160, 1024, g => { g.fillStyle = '#10191e'; g.fillRect(0, 0, 160, 1024); g.fillStyle = '#dfeef2'; for (let i = 0; i <= 20; i++) { const y = 1024 - 12 - i * 50; g.fillRect(0, y - 2, i % 5 ? 26 : 50, 4); if (i % 5 === 0) { g.font = `700 44px ${FONT}`; g.textBaseline = 'middle'; g.fillText(String(i * 5), 60, y) } } }) }), [])
  const r = useRef<THREE.Mesh>(null), cur = useRef(0)
  useFrame((_, dt) => { cur.current += (v - cur.current) * (1 - Math.exp(-Math.min(dt, 1 / 30) / 0.16)); if (r.current) { r.current.scale.y = Math.max(0.002, cur.current); r.current.position.y = 0.2 + h * cur.current / 2 } })
  return <group position={position}>
    <mesh geometry={m.base} castShadow><meshStandardMaterial color="#39434a" roughness={0.4} metalness={0.5} /></mesh>
    <mesh ref={r}><cylinderGeometry args={[0.26, 0.26, h, 28]} /><meshBasicMaterial color={color} toneMapped={false} /></mesh>
    <mesh position-y={0.2 + h / 2} renderOrder={6}><cylinderGeometry args={[0.33, 0.33, h, 32, 1, true]} /><meshPhysicalMaterial color="#cfe6ea" transparent opacity={0.22} roughness={0.04} clearcoat={1} depthWrite={false} envMapIntensity={1.8} side={THREE.DoubleSide} /></mesh>
    <mesh position={[0.72, 0.2 + h / 2, -0.05]}><planeGeometry args={[0.56, h * 1.024]} /><meshBasicMaterial map={m.scale} /></mesh>
    {label ? null : null}
  </group>
}
