// 化石标本：敲开的岩片上的三叶虫、蕨叶、三趾的脚印，都是按高低算出来的浮雕；还有地质锤，和把它们放大给人看的圆框。
import { useMemo, useRef, type ReactNode } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { Metal, lathe } from '@/lab-kit'
import { fbm, sm, vn, type V3 } from './geo'

export type Plate = 'trilobite' | 'fern' | 'track'
const COL: Record<Plate, { rock: string; dark: string; fossil: string }> = { trilobite: { rock: '#a8845a', dark: '#7c5e3a', fossil: '#4c3524' }, fern: { rock: '#77736a', dark: '#55524c', fossil: '#141415' }, track: { rock: '#a85a3c', dark: '#7c3b26', fossil: '#7a3a25' } }
/** 标本面上一点（u、v 从 −1 到 1）：凸起多高、有几分是化石 */
function relief(k: Plate, u: number, v: number): [number, number] {
  if (k === 'trilobite') {
    const y = v / 0.82, head = y > 0.3, tail = y < -0.55, wd = 0.5 * (head ? Math.sqrt(Math.max(0, 1 - ((y - 0.3) / 0.7) ** 2)) * 1.06 : tail ? 0.78 * Math.sqrt(Math.max(0, 1 - ((y + 0.55) / 0.45) ** 2)) : 0.78 + 0.28 * sm(-0.55, 0.3, y)), a = Math.abs(u) / Math.max(0.02, wd)
    if (wd < 0.02 || a >= 1) return [0, 0]
    const dome = Math.sqrt(1 - a * a) * 0.11, axis = head ? 0.36 + 0.06 * Math.sin(y * 9) : 0.3 + 0.06 * y, lobe = 0.055 * sm(axis + 0.03, axis - 0.12, a) - 0.035 * Math.exp(-(((a - axis) / 0.05) ** 2))
    const seg = !head && !tail ? 0.035 * (Math.abs(Math.sin((y * 13 + a * a * 1.1) * 1.9)) ** 0.5 - 0.8) : tail ? 0.016 * Math.sin((y * 20 + a * 4)) : 0
    const eye = head ? 0.05 * Math.exp(-(((a - 0.6) / 0.1) ** 2 + ((y - 0.5) / 0.1) ** 2)) : 0, rim = head ? 0.02 * sm(0.86, 0.94, a) : 0, gap = -0.05 * (Math.exp(-(((y - 0.3) / 0.018) ** 2)) + Math.exp(-(((y + 0.55) / 0.018) ** 2)))
    return [dome + lobe + seg + eye + rim + gap + 0.02, sm(1, 0.93, a)]
  }
  if (k === 'fern') {
    const x = u * 1.2 + 0.18 * v * v - 0.06, y = (v + 0.92) / 1.8; if (y < 0 || y > 1) return [0, 0]
    let m = sm(0.018, 0.008, Math.abs(x))
    const len = 0.78 * Math.sin(Math.PI * Math.min(1, y * 0.75 + 0.25)) ** 0.8 + 0.02
    for (const s of [-1, 1]) { const X = x * s; if (X < 0 || X > len + 0.1) continue; const t = (y - X * 0.34) * 11 + (s > 0 ? 0.5 : 0), i = Math.floor(t), d = (t - i - 0.5) / 11, along = X / (0.8 * Math.sin(Math.PI * Math.min(1, (i / 11) * 0.75 + 0.27)) ** 0.8 + 0.02); if (along > 1 || i < 0) continue; const p = X * 24, q = p - Math.floor(p) - 0.5, w = 0.043 * (1 - along * along * 0.8) * Math.sqrt(Math.max(0, 1 - (q * 2.15) ** 2)); m = Math.max(m, sm(w + 0.004, w - 0.004, Math.abs(d)), sm(0.006, 0.003, Math.abs(d))) }
    return [m * 0.012, m]
  }
  const cap = (ax: number, ay: number, bx: number, by: number, r0: number, r1: number) => { const dx = bx - ax, dy = by - ay, t = Math.min(1, Math.max(0, ((u - ax) * dx + (v - ay) * dy) / (dx * dx + dy * dy))), r = r0 + (r1 - r0) * t; return Math.hypot(u - ax - dx * t, v - ay - dy * t) - r }
  const d = Math.min(cap(0, -0.52, 0, -0.2, 0.17, 0.2), cap(0, -0.1, 0.02, 0.72, 0.16, 0.05), cap(-0.08, -0.16, -0.5, 0.42, 0.14, 0.045), cap(0.08, -0.16, 0.52, 0.4, 0.14, 0.045))
  return [-0.17 * sm(0.05, -0.09, d) + 0.05 * Math.exp(-(((d - 0.09) / 0.06) ** 2)), sm(0.02, -0.06, d)]
}
const edge = (a: number, s: number) => 0.93 + 0.2 * (fbm(Math.cos(a) * 1.4 + s, Math.sin(a) * 1.4 + s, 3) - 0.5) + 0.02 * Math.sin(a * 9 + s)
/** 一块不规则的石板：正面朝 +z，是标本面或者毛糙的断面。W、H 是半宽、半高，t 是厚 */
function makeSlab(k: Plate, seed: number, W: number, H: number, t: number, fossil: boolean) {
  const NR = 90, NA = 220, pos: number[] = [], col: number[] = [], idx: number[] = [], c = new THREE.Color(), rock = new THREE.Color(COL[k].rock), dark = new THREE.Color(COL[k].dark), fo = new THREE.Color(COL[k].fossil)
  const sq = (a: number) => 1 / Math.max(Math.abs(Math.cos(a)) ** 5 + Math.abs(Math.sin(a)) ** 5, 1e-6) ** 0.2
  for (let i = 0; i <= NR + 5; i++) for (let j = 0; j <= NA; j++) {
    const a = j / NA * Math.PI * 2, e = edge(a, seed) * sq(a), r = Math.min(1, i / NR) * e, u = Math.cos(a) * r, v = Math.sin(a) * r, [h, m] = fossil ? relief(k, u, v) : [0, 0], n = fbm(u * 4 + seed, v * 4, 4), fine = vn(u * 46 + seed, v * 46)
    const side = Math.max(0, i - NR) / 5, bev = i <= NR ? -0.05 * sm(0.9, 1, i / NR) : -0.05 - side * t
    pos.push(u * W * (1 + 0.03 * Math.sin(side * 9 + a * 5)), v * H * (1 + 0.03 * Math.sin(side * 11 + a * 4)), h + bev + (fossil ? 0.018 : 0.09) * (n - 0.5) + 0.008 * fine + (k === 'track' && !side ? 0.012 * Math.sin(v * 34 + 3 * n + u * 5) * (1 - m) : 0))
    c.copy(dark).lerp(rock, sm(0.25, 0.75, n) * 0.7 + 0.3 * fine).lerp(fo, m * (k === 'track' ? 0.5 : 0.88)); if (k === 'trilobite' && m) c.multiplyScalar(0.75 + 4 * Math.max(0, h - 0.04)); if (side && k === 'fern') c.multiplyScalar(0.8 + 0.3 * vn(side * 30, 2)); col.push(c.r, c.g, c.b)
  }
  const Wn = NA + 1; for (let i = 0; i < NR + 5; i++) for (let j = 0; j < NA; j++) { const a = i * Wn + j; idx.push(a, a + Wn, a + 1, a + 1, a + Wn, a + Wn + 1) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g
}
const slabs = new Map<string, THREE.BufferGeometry>()
const slab = (k: Plate, kind: 'in' | 'lid') => { const id = k + kind; let g = slabs.get(id); if (!g) { g = kind === 'in' ? makeSlab(k, 3, 1.05, 0.95, 0.5, true) : makeSlab(k, 3, 1.05, 0.95, 0.16, false); slabs.set(id, g) } return g }

/** 摆在外面看的标本：只要化石那一面 */
export const Plaque = ({ k }: { k: Plate }) => <mesh geometry={slab(k, 'in')} castShadow receiveShadow><meshStandardMaterial vertexColors roughness={0.86} /></mesh>
/** 地质锤：一头方、一头尖的钢锤头，木柄。锤头在原点，柄朝 −y */
export function Hammer() {
  const { head, grip } = useMemo(() => {
    const s = new THREE.Shape(); s.moveTo(-0.42, 0.1); s.lineTo(-0.42, -0.1); s.lineTo(-0.34, -0.12); s.lineTo(0.12, -0.11); s.quadraticCurveTo(0.42, -0.1, 0.66, -0.24); s.quadraticCurveTo(0.46, 0.06, 0.14, 0.12); s.lineTo(-0.34, 0.12); s.closePath()
    const h = new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3 }); h.translate(0, 0, -0.07)
    return { head: h, grip: lathe([[0, -1.75], [0.085, -1.75], [0.1, -1.7], [0.09, -1.2], [0.06, -0.7], [0.065, 0.1], [0.05, 0.16], [0, 0.16]], { segs: 28 }) }
  }, [])
  return <group><mesh geometry={head} castShadow><Metal kind="steel" grain="brushed" rough={0.42} /></mesh><mesh geometry={grip} scale={[1, 1, 0.75]} castShadow><meshPhysicalMaterial color="#9a6234" roughness={0.45} clearcoat={0.4} /></mesh><mesh position-y={-1.42} scale={[1, 1, 0.78]}><cylinderGeometry args={[0.1, 0.105, 0.5, 28]} /><meshStandardMaterial color="#23282b" roughness={0.8} /></mesh></group>
}
/** 一块岩石和锤子：run 变一次就敲一次；open 是掀开几分（0–1）的目标 */
export function Sample({ k, open, hit }: { k: Plate; open: boolean; hit: boolean }) {
  const all = useRef<THREE.Group>(null), lid = useRef<THREE.Group>(null), ham = useRef<THREE.Group>(null), q = useRef(open ? 1 : 0), tt = useRef(0)
  useFrame((_, dt) => {
    const d = Math.min(dt, 1 / 20); tt.current = hit ? tt.current + d : 0; q.current += (Number(open) - q.current) * (1 - Math.exp(-d / 0.28))
    if (all.current) all.current.position.x = q.current * 0.72
    if (lid.current) { lid.current.rotation.y = -q.current * 2.75; lid.current.position.x = -1.02 - q.current * 0.06; lid.current.position.z = 0.1 + q.current * 0.06 }
    if (ham.current) { const p = (tt.current % 0.62) / 0.62, sw = hit ? (p < 0.6 ? Math.sin(p / 0.6 * Math.PI / 2) : Math.cos((p - 0.6) / 0.4 * Math.PI / 2)) : 0.3; ham.current.rotation.z = -0.5 - sw * 0.8; ham.current.position.set(1.16 + q.current * 0.42, 0.62 + sw * 0.2, 0.35) }
  })
  return <group ref={all}>
    <mesh geometry={slab(k, 'in')} castShadow receiveShadow><meshStandardMaterial vertexColors roughness={k === 'fern' ? 0.62 : 0.86} /></mesh>
    <group ref={lid} position={[-1.02, 0, 0.1]}><mesh geometry={slab(k, 'lid')} position={[1.02, 0, 0.08]} castShadow receiveShadow><meshStandardMaterial vertexColors roughness={0.92} side={THREE.DoubleSide} /></mesh></group>
    <group ref={ham} scale={0.95}><Hammer /></group>
  </group>
}
/** 圆形放大镜：深色的底，金属框，始终正对镜头；细线连到它放大的地方 */
export function Lens({ at, r, from, children, color = '#1b242a' }: { at: V3; r: number; from?: V3; children: ReactNode; color?: string }) {
  const g = useRef<THREE.Group>(null), cam = useThree(s => s.camera), q = useMemo(() => new THREE.Quaternion(), [])
  useFrame(() => { const o = g.current; if (!o) return; o.parent!.getWorldQuaternion(q).invert(); o.quaternion.copy(cam.quaternion).premultiply(q) })
  const back = useMemo(() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d')!, k = x.createRadialGradient(128, 100, 10, 128, 128, 128); k.addColorStop(0, '#46545c'); k.addColorStop(0.75, color); k.addColorStop(1, '#0c1114'); x.fillStyle = k; x.fillRect(0, 0, 256, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t }, [color])
  const line = useMemo(() => { if (!from) return null; const a = new THREE.Vector3(...from), b = new THREE.Vector3(...at), d = b.clone().sub(a), l = d.length() - r, g = new THREE.CylinderGeometry(r * 0.012, r * 0.012, l, 8); g.translate(0, l / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate(...from); return g }, [from?.[0], from?.[1], from?.[2], at[0], at[1], at[2], r])   // eslint-disable-line react-hooks/exhaustive-deps
  return <>
    {line && <mesh geometry={line}><meshBasicMaterial color="#fff4cf" /></mesh>}
    <group position={at}><group ref={g}>
      <mesh position-z={-r * 0.4}><circleGeometry args={[r, 72]} /><meshBasicMaterial map={back} toneMapped={false} /></mesh>
      <mesh position-z={-r * 0.38}><torusGeometry args={[r, r * 0.035, 20, 96]} /><Metal kind="brass" rough={0.3} /></mesh>
      {children}
    </group></group>
  </>
}
