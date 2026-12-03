// 会动的东西和立在沙盘上的账单柱：车队、小人、暴雨和泥水、一块模型抬起来平移再放下。
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { Kit, Many, blob, mat, rng, useKit, type Inst, type MatKey, type V3 } from './kit'
import { PLOT_AT, floorY, ground, hwZ, riverZ, riverW, roadZ, siteZ } from './layout'
import { hwY, roadY } from './sites'
import { truck, type Haul } from './plants'
import { Bob } from './farm'

// ---------- 车队 ----------
/** 沿路的一段：从 x0 开到 x1，靠右行驶 */
export type Way = 'road' | 'hw'
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0)
export function Fleet({ kind, color, n, x0, x1, way = 'road', gap = 0.68, speed = 1.35, size = 1.75, lead = 0, loop = 0, flat }: { flat?: [number, number]; kind: Haul; color: string; n: number; x0: number; x1: number; way?: Way; gap?: number; speed?: number; size?: number; lead?: number; loop?: number }) {
  const parts = useKit(`truck:${kind}:${color}`, k => { truck(k, 0, 0, 0, 0, kind, color) }, 4), refs = useRef<Record<string, THREE.InstancedMesh | null>>({}), t = useRef(n * gap + 1.5)
  const L = Math.abs(x1 - x0), dir = Math.sign(x1 - x0) || 1, span = Math.max(L + 0.5, n * gap, loop)
  useFrame((_, dt) => {
    t.current += Math.min(dt, 1 / 30) * speed
    for (let i = 0; i < n; i++) {
      const s = ((t.current - lead - i * gap) % span + span) % span, k = Math.min(1, s / 0.5, Math.max(0, (L - s) / 0.5)), x = x0 + dir * Math.min(L, s)
      const z0 = flat ? () => flat[0] : way === 'hw' ? hwZ : roadZ, y = flat ? flat[1] : way === 'hw' ? hwY(x) + 0.005 : roadY(x), dz = (z0(x + 0.05) - z0(x - 0.05)) / 0.1, a = Math.atan2(-dz * dir, dir), off = (way === 'hw' ? 0.13 : 0.075) * dir
      P.set(x, y, z0(x) + off); Q.setFromAxisAngle(UP, a); S.setScalar(size * (way === 'hw' ? 0.95 : 0.85) * Math.max(0.0001, k)); M.compose(P, Q, S)
      for (const m of Object.values(refs.current)) m?.setMatrixAt(i, M)
    }
    for (const m of Object.values(refs.current)) if (m) { m.instanceMatrix.needsUpdate = true }
  })
  if (!parts || n < 1 || L < 0.6) return null
  return <>{(Object.keys(parts) as MatKey[]).map(k => <instancedMesh key={`${k}${n}`} ref={m => { refs.current[k] = m }} args={[parts[k], mat(k), n]} castShadow frustumCulled={false} />)}</>
}

// ---------- 小人 ----------
const person = (() => { let g: THREE.BufferGeometry | null = null; return () => g ??= (() => { const k = new Kit(), w = '#ffffff'; k.turn([[0.12, 0], [0.16, 0.12], [0.19, 0.5], [0.22, 0.66], [0.16, 0.76], [0.06, 0.78]], 0, 0.22, 0, w, 'paint', 10).box(0.11, 0.3, 0.12, -0.07, 0, 0, '#565a60').box(0.11, 0.3, 0.12, 0.07, 0, 0, '#565a60'); const h = new THREE.SphereGeometry(0.125, 12, 10); h.translate(0, 1.12, 0); k.add('paint', h, '#f0c8a4'); const q = new THREE.SphereGeometry(0.132, 12, 6, 0, 6.3, 0, 1.45); q.translate(0, 1.135, -0.012); k.add('paint', q, '#3a2c22'); return k.done().paint! })() })()
const COAT = ['#d95a4a', '#4a86c0', '#e8b84a', '#5aa37a', '#f0eee8', '#8a6ab0', '#e88a5a']
/** 一群小人：at 给每个人站的位置 */
export function People({ at, h = 0.14 }: { at: V3[]; h?: number }) { const list = useMemo<Inst[]>(() => at.map((p, i) => ({ p, s: h * (0.92 + 0.16 * ((i * 7) % 5) / 5), ry: i * 2.4, c: COAT[(i * 3) % 7] })), [at, h]); return <Many geo={person()} list={list} material={mat('paint')} /> }
/** 圆里均匀散开的 n 个位置 */
export const scatter = (x: number, z: number, r: number, n: number, y: (x: number, z: number) => number, r0 = 0): V3[] => Array.from({ length: n }, (_, i) => { const q = Math.sqrt(r0 * r0 + (r * r - r0 * r0) * (i + 0.5) / n), a = i * 2.39996, px = x + q * Math.cos(a), pz = z + q * Math.sin(a); return [px, y(px, pz), pz] })

// ---------- 账单柱 ----------
/** 立在沙盘上的账单柱：一段一种花费，越高花得越多；从地面长起来。neg：负数时往下画不出来，改成一块贴地的红片 */
export interface Seg { v: number; c: string }
export function Bill({ x, z, y = ground(x, z), segs, per, w = 0.34, show = true, dim = false }: { x: number; z: number; y?: number; segs: Seg[]; per: number; w?: number; show?: boolean; dim?: boolean }) {
  const refs = useRef<(THREE.Mesh | null)[]>([]), cur = useRef(segs.map(() => 0))
  useFrame((_, dt) => {
    let b = 0; const k = 1 - Math.exp(-Math.min(dt, 1 / 30) * 5)
    segs.forEach((s, i) => { cur.current[i] = (cur.current[i] ?? 0) + ((show ? Math.abs(s.v) * per : 0) - (cur.current[i] ?? 0)) * k; const h = cur.current[i], m = refs.current[i]; if (!m) return; m.visible = h > 0.004; m.scale.y = Math.max(h, 0.001); m.position.y = b + h / 2; b += h })
  })
  return <group position={[x, y, z]}>
    <mesh position-y={0.015}><cylinderGeometry args={[w * 0.95, w * 1.02, 0.03, 32]} /><meshStandardMaterial color="#eceae4" roughness={0.4} /></mesh>
    {segs.map((s, i) => <mesh key={i} ref={m => { refs.current[i] = m }} castShadow><boxGeometry args={[w, 1, w]} /><meshPhysicalMaterial color={s.c} emissive={s.c} emissiveIntensity={dim ? 0.08 : 0.28} roughness={0.25} clearcoat={0.6} transparent={dim} opacity={dim ? 0.5 : 1} /></mesh>)}
  </group>
}

// ---------- 抬起、平移、放下 ----------
/** 拖动时在抓住的那一点的高度上取鼠标指着的位置，再扣掉抓偏了多少，模型就跟着手走；gx、gz 是鼠标指着的地面。
 *  沿江的一件模型：x 变了就先抬起来，平移过去，再放下。held 为真时悬在空中等着放 */
export function Mover({ x, z, y, zAt = siteZ, held = false, children, onDragKm, onEnd }: { x: number; z?: number; y?: number; held?: boolean; zAt?: (x: number) => number; children: ReactNode; onDragKm?: (x: number, gx: number, gz: number) => void; onEnd?: () => void }) {
  const ref = useRef<THREE.Group>(null), cur = useRef({ x, z: z ?? zAt(x), y: held ? 1.1 : 0 }), drag = useRef(false), grab = useRef({ y: 0.5, x: 0 })
  const { camera, gl } = useThree(), controls = useThree(s => s.controls) as { enabled: boolean } | null, ray = useMemo(() => new THREE.Raycaster(), [])
  useFrame((_, dt) => {
    const g = ref.current; if (!g) return; const t = Math.min(dt, 1 / 30), c = cur.current, tz = z ?? zAt(x), far = Math.hypot(x - c.x, tz - c.z)
    const up = held || far > 0.12 ? 1.1 : 0; c.y += Math.sign(up - c.y) * Math.min(Math.abs(up - c.y), t * (up ? 3.2 : 2.4))
    if (far > 0.001 && (c.y > 0.5 || drag.current)) { const v = drag.current ? 60 : Math.min(26, 5 + far * 3.2), k = Math.min(1, v * t / far); c.x += (x - c.x) * k; c.z = z === undefined ? zAt(c.x) : c.z + (tz - c.z) * k }
    const gy = y !== undefined ? y : floorY(c.x) + 0.04
    g.position.set(c.x, gy + c.y * c.y * (3 - 2 * Math.min(1, c.y)) * 0.75, c.z)
  })
  const pick = (e: PointerEvent, h: number) => { const r = gl.domElement.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera); const o = ray.ray, k = (h - o.origin.y) / o.direction.y; return { x: o.origin.x + o.direction.x * k, z: o.origin.z + o.direction.z * k } }
  // 松手、移动都听整个窗口的：模型落下时会换一层包装，只靠画布里的指针捕获，拖出第一步就断了
  const cb = useRef({ onDragKm, onEnd }), off = useRef<(() => void) | null>(null); cb.current = { onDragKm, onEnd }
  useEffect(() => () => off.current?.(), [])
  const start = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation(); off.current?.(); drag.current = true; grab.current = { y: e.point.y, x: cur.current.x - e.point.x }; if (controls) controls.enabled = false; gl.domElement.style.cursor = 'grabbing'
    const id = e.pointerId, x0 = e.nativeEvent.clientX, y0 = e.nativeEvent.clientY; let far = false
    const move = (n: PointerEvent) => { if (n.pointerId !== id) return; far ||= Math.hypot(n.clientX - x0, n.clientY - y0) > 5; if (!far) return; const g = grab.current, p = pick(n, g.y), q = pick(n, 0.3); cb.current.onDragKm?.(p.x + g.x, q.x, q.z) }
    const end = (n: PointerEvent) => { if (n.pointerId !== id) return; off.current?.(); cb.current.onEnd?.() }
    off.current = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end); drag.current = false; if (controls) controls.enabled = true; gl.domElement.style.cursor = ''; off.current = null }
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end)
  }
  const ev = onDragKm ? {
    onPointerDown: start,
    onPointerOver: () => { if (!drag.current) gl.domElement.style.cursor = 'grab' }, onPointerOut: () => { if (!drag.current) gl.domElement.style.cursor = '' },
  } : {}
  return <group ref={ref} position={[x, 1, z ?? zAt(x)]} {...ev}>{held ? <Bob>{children}</Bob> : children}</group>
}
/** 等待一段时间：开始后 sec 秒变真 */
export function useAfter(key: unknown, sec: number, on = true) { const [k, set] = useState<unknown>(null); useEffect(() => { if (!on) return; const t = setTimeout(() => set(key), sec * 1000); return () => clearTimeout(t) }, [key, sec, on]); return on && k === key }

// ---------- 烟 ----------
const puffMat = new THREE.MeshStandardMaterial({ color: '#e9ebec', transparent: true, opacity: 0.32, roughness: 1, depthWrite: false })
/** 烟囱口冒出来的烟，顺着风飘。at 是烟囱口 */
export function Smoke({ at, wind = [0.5, 0.1], n = 12, size = 0.1, tone = '#e9ebec' }: { at: V3; wind?: [number, number]; n?: number; size?: number; tone?: string }) {
  const ref = useRef<THREE.InstancedMesh>(null), t = useRef(0), m = useMemo(() => { const x = puffMat.clone(); x.color.set(tone); return x }, [tone])
  useFrame((_, dt) => { const g = ref.current; if (!g) return; t.current += Math.min(dt, 1 / 30) * 0.22; for (let i = 0; i < n; i++) { const a = (t.current + i / n) % 1, s = size * (0.5 + 2.6 * a) * Math.min(1, a * 9, (1 - a) * 3); P.set(at[0] + wind[0] * a * 2 + 0.05 * Math.sin(i * 3 + a * 5), at[1] + 0.85 * a - 0.2 * a * a, at[2] + wind[1] * a * 2); Q.setFromAxisAngle(UP, i + a); S.setScalar(Math.max(0.001, s)); M.compose(P, Q, S); g.setMatrixAt(i, M) } g.instanceMatrix.needsUpdate = true })
  return <instancedMesh ref={ref} args={[blob(1), m, n]} frustumCulled={false} renderOrder={4} />
}

// ---------- 第 1 课：暴雨 ----------
/** 一块地上空的乌云和雨；mud 为真时坡面上冲出一道道泥水，流进江里 */
export function Storm({ on, mud }: { on: boolean; mud: boolean }) {
  const A = PLOT_AT.steep, N = 620, ref = useRef<THREE.LineSegments>(null), cl = useRef<THREE.Group>(null), k = useRef(0), t = useRef(0), mk = useRef(0)
  const { geo, seeds } = useMemo(() => { const r = rng(12), s = Array.from({ length: N }, () => [A.x + (r() * 2 - 1) * (A.hw + 0.6), A.z + (r() * 2 - 1) * (A.hd + 0.9) + 0.4, r()] as V3); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3)); return { geo: g, seeds: s } }, [A])
  const floor = useMemo(() => seeds.map(s => ground(s[0], s[1])), [seeds])
  const cloud = useMemo<Inst[]>(() => { const r = rng(6); return Array.from({ length: 34 }, () => { const s = 0.5 + 0.45 * r(); return { p: [(r() * 2 - 1) * 2.9, (r() - 0.4) * 0.5, (r() * 2 - 1) * 1.7] as V3, s: [s * 1.3, s * 0.72, s] as V3, ry: r() * 6, c: r() < 0.5 ? '#8b929a' : '#a9b0b7' } }) }, [])
  // 泥水沟：从地里往江边，顺着坡走
  const streaks = useMemo(() => [-1.9, -1.0, -0.1, 0.8, 1.7].map((dx, i) => { const pos: number[] = [], uv: number[] = [], idx: number[] = []; const n = 46, z0 = A.z - 0.9 + 0.3 * (i % 3), z1 = riverZ(A.x + dx) - riverW(A.x) + 0.1; for (let j = 0; j <= n; j++) { const v = j / n, z = z0 + (z1 - z0) * v, x = A.x + dx + 0.16 * Math.sin(z * 2.1 + i * 2) + 0.1 * v * (i - 2), w = 0.05 + 0.1 * v; for (const s of [-1, 1]) { const px = x + s * w; pos.push(px, ground(px, z) + 0.035, z); uv.push((s + 1) / 2, v * 5) } if (j) { const q = j * 2; idx.push(q - 2, q, q - 1, q - 1, q, q + 1) } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g }), [A])
  const tex = useMemo(() => { const c = document.createElement('canvas'); c.width = 64; c.height = 256; const g = c.getContext('2d')!; g.fillStyle = '#7a4a1e'; g.fillRect(0, 0, 64, 256); const r = rng(3); for (let i = 0; i < 120; i++) { g.fillStyle = r() < 0.5 ? 'rgba(180,120,60,0.45)' : 'rgba(70,38,14,0.5)'; g.fillRect(r() * 64, r() * 256, 2 + r() * 6, 14 + r() * 50) } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapT = THREE.RepeatWrapping; return t }, [])
  const mm = useMemo(() => new THREE.MeshStandardMaterial({ map: tex, roughness: 0.62, envMapIntensity: 0.4, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), [tex])
  useFrame((_, dt) => {
    const d = Math.min(dt, 1 / 30); t.current += d; k.current += ((on ? 1 : 0) - k.current) * (1 - Math.exp(-d * 3)); mk.current += ((mud ? 1 : 0) - mk.current) * (1 - Math.exp(-d * 1.6))
    mm.opacity = 0.95 * mk.current; tex.offset.y = -t.current * 0.9 * -1
    if (cl.current) { cl.current.visible = k.current > 0.02; cl.current.position.set(A.x - 5 * (1 - k.current), 8.4, A.z + 0.4); cl.current.scale.setScalar(0.3 + 0.7 * k.current) }
    const L = ref.current; if (!L) return; L.visible = k.current > 0.3; if (!L.visible) return
    const p = geo.attributes.position as THREE.BufferAttribute, top = 8.1
    for (let i = 0; i < N; i++) { const s = seeds[i], f = floor[i], h = top - f, v = (s[2] + t.current * 1.5) % 1, y = top - h * v, l = 0.26; p.setXYZ(i * 2, s[0] + 0.1 * v, y, s[1]); p.setXYZ(i * 2 + 1, s[0] + 0.1 * v - 0.012, Math.min(top, y + l), s[1]) } p.needsUpdate = true
  })
  return <group>
    <lineSegments ref={ref} geometry={geo} frustumCulled={false}><lineBasicMaterial color="#cfe2f0" transparent opacity={0.55} /></lineSegments>
    <group ref={cl}><Many geo={blob(2)} list={cloud} material={cloudMat} shadow={false} /></group>
    {streaks.map((g, i) => <mesh key={i} geometry={g} material={mm} renderOrder={2} />)}
  </group>
}
const cloudMat = new THREE.MeshStandardMaterial({ roughness: 1, envMapIntensity: 0.6 })
