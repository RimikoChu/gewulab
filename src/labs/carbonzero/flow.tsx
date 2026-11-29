// 看不见的东西画成会动的光点：沿折线走的一串发光小球（二氧化碳、烟气、溶液），一团慢慢翻动上飘的雾或烟。写法参照接触法制硫酸实验室。
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { V3 } from './kit'

/** 预先算好一条折线的累计长度，按 0–1 取点 */
export function polyline(pts: V3[]) {
  const L: number[] = [0]
  for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]))
  const total = L[L.length - 1] || 1
  return {
    total,
    at(u: number, out: THREE.Vector3) {
      const s = Math.max(0, Math.min(1, u)) * total
      let i = 1; while (i < L.length - 1 && L[i] < s) i++
      const k = (s - L[i - 1]) / ((L[i] - L[i - 1]) || 1), a = pts[i - 1], b = pts[i]
      return out.set(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k)
    },
  }
}
/** 全实验室统一的颜色：排放的二氧化碳橙、被吸收的青、太阳短波亮黄、长波暗红、水白、溶液深浅两种 */
export const GAS = { emit: '#ff8a3d', sink: '#3fd8d0', sun: '#ffe066', ir: '#c0392b', water: '#eef4fa', rich: '#7a5a2e', lean: '#cfe6f0', smoke: '#d9d6cf', h: '#ff5f6d' }
const cache = new Map<string, THREE.Color>()
const col = (c: string) => { let v = cache.get(c); if (!v) { v = new THREE.Color(c); cache.set(c, v) } return v }
const mixed = new THREE.Color()
/** 两种颜色按 k 混合（每帧复用同一个对象，拿到就用） */
export const mix = (a: string, b: string, k: number) => mixed.copy(col(a)).lerp(col(b), Math.max(0, Math.min(1, k)))

const ball = new THREE.SphereGeometry(1, 10, 8)
/**
 * paths：几条折线；density：每米几颗；speed：每秒走多少米；size：小球半径；
 * color(u, path, i)：走到 u 处的颜色；on：0–1，0 时全部隐去（淡出）；jitter：横向散开多少（m），让一股气看着有粗细
 */
export function Flow({ paths, density = 1.2, speed = 2, size = 0.08, color, on = 1, max = 700, jitter = 0 }: { paths: V3[][]; density?: number; speed?: number; size?: number; color: (u: number, path: number, i: number) => string | THREE.Color; on?: number; max?: number; jitter?: number }) {
  // 按内容比较：每次渲染新建的同样的折线不重新撒点，光点不会跳
  const key = JSON.stringify(paths)
  const lines = useMemo(() => paths.map(polyline), [key])   // eslint-disable-line react-hooks/exhaustive-deps
  const items = useMemo(() => {
    const out: { p: number; u: number; j: V3 }[] = []
    let s = 7; const r = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296
    lines.forEach((l, p) => { const n = Math.max(2, Math.round(l.total * density)); for (let i = 0; i < n && out.length < max; i++) out.push({ p, u: (i + r() * 0.6) / n, j: [(r() - 0.5) * 2 * jitter, (r() - 0.5) * 2 * jitter, (r() - 0.5) * 2 * jitter] }) })
    return out
  }, [lines, density, max, jitter])
  const mesh = useRef<THREE.InstancedMesh>(null)
  const k = useRef(on), tmp = useMemo(() => ({ o: new THREE.Object3D(), v: new THREE.Vector3() }), [])
  useFrame((_, d) => {
    const m = mesh.current; if (!m) return
    const dt = Math.min(d, 1 / 30)
    k.current += (on - k.current) * (1 - Math.exp(-dt / 0.4))
    const vis = k.current
    m.visible = vis > 0.02
    if (!m.visible) return
    items.forEach((it, i) => {
      const l = lines[it.p]
      it.u = (it.u + dt * speed / l.total) % 1
      l.at(it.u, tmp.v)
      const fade = Math.min(1, it.u / 0.05, (1 - it.u) / 0.05)
      tmp.o.position.set(tmp.v.x + it.j[0], tmp.v.y + it.j[1], tmp.v.z + it.j[2]); tmp.o.scale.setScalar(size * vis * fade); tmp.o.updateMatrix(); m.setMatrixAt(i, tmp.o.matrix)
      const c = color(it.u, it.p, i)
      m.setColorAt(i, typeof c === 'string' ? col(c) : c)
    })
    m.count = items.length; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true
  })
  return <instancedMesh ref={mesh} args={[ball, undefined, Math.max(1, items.length)]} frustumCulled={false} renderOrder={5}>
    <meshBasicMaterial toneMapped={false} transparent opacity={0.95} depthWrite={false} />
  </instancedMesh>
}

/** 柔和的圆斑贴图：中间实、边缘渐隐，给烟和雾用 */
let soft: THREE.CanvasTexture | null = null
function softTex() {
  if (soft) return soft
  const c = document.createElement('canvas'); c.width = c.height = 128
  const g = c.getContext('2d')!, q = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.4, 'rgba(255,255,255,0.55)'); q.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = q; g.fillRect(0, 0, 128, 128)
  soft = new THREE.CanvasTexture(c); return soft
}
/**
 * 一团雾或烟：若干柔和的圆斑在一个范围里慢慢上飘、长大、变淡。at 中心（底部），size 范围的宽高深，n 个，on 0–1 浓淡，rise 上飘的速度，r 圆斑大小（m）
 */
export function Mist({ at, size, n = 18, color = '#ffffff', on = 0, rise = 0.3, r = 0.5, opacity = 0.16 }: { at: V3; size: V3; n?: number; color?: string; on?: number; rise?: number; r?: number; opacity?: number }) {
  const pts = useRef<THREE.Points>(null), mat = useRef<THREE.PointsMaterial>(null)
  const seeds = useMemo(() => { let s = 31; const f = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; return Array.from({ length: n }, () => ({ x: f() - 0.5, y: f(), z: f() - 0.5, w: f() * 6 })) }, [n])
  const geo = useMemo(() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); return g }, [n])
  const k = useRef(on)
  useFrame(({ clock }, d) => {
    const m = pts.current; if (!m) return
    k.current += (on - k.current) * (1 - Math.exp(-Math.min(d, 1 / 30) / 0.8))
    m.visible = k.current > 0.02
    if (!m.visible) return
    if (mat.current) { mat.current.opacity = opacity * k.current * 2.2; mat.current.size = r * 3.2 }
    const t = clock.elapsedTime, p = geo.attributes.position as THREE.BufferAttribute
    seeds.forEach((sd, i) => {
      const y = (sd.y + t * rise / size[1]) % 1
      p.setXYZ(i, at[0] + (sd.x * (0.4 + y) + Math.sin(t * 0.4 + sd.w) * 0.08) * size[0], at[1] + (y - 0.5) * size[1], at[2] + (sd.z * (0.4 + y) + Math.cos(t * 0.33 + sd.w) * 0.08) * size[2])
    })
    p.needsUpdate = true
  })
  return <points ref={pts} geometry={geo} frustumCulled={false} renderOrder={6}>
    <pointsMaterial ref={mat} map={softTex()} color={color} transparent opacity={0} depthWrite={false} sizeAttenuation />
  </points>
}

/** 燃烧器上的火焰：几层半透明的锥，叠加发光、轻轻跳动。kind 决定颜色：煤粉橙黄、天然气蓝、氢气几乎看不见的淡蓝。on 0–1 */
export function Flame({ at, kind, on = 1, size = 1 }: { at: V3; kind: 'coal' | 'gas' | 'h2'; on?: number; size?: number }) {
  const g = useRef<THREE.Group>(null), k = useRef(0)
  const cols = kind === 'coal' ? ['#ff6a1a', '#ffb347', '#fff1b0'] : kind === 'gas' ? ['#2f6bff', '#5aa0ff', '#d8ecff'] : ['#9fc4ff', '#cfe2ff', '#ffffff']
  const op = kind === 'h2' ? [0.07, 0.06, 0.05] : [0.55, 0.6, 0.75]
  useFrame(({ clock }, d) => {
    k.current += (on - k.current) * (1 - Math.exp(-Math.min(d, 1 / 30) / 0.25))
    const m = g.current; if (!m) return
    m.visible = k.current > 0.02
    const t = clock.elapsedTime
    m.children.forEach((c, i) => { const f = 1 + Math.sin(t * (13 + i * 5) + i) * 0.08 + Math.sin(t * 29 + i * 2) * 0.05; c.scale.set(k.current * (1 - i * 0.22), k.current * f * (1 - i * 0.18), k.current * (1 - i * 0.22)) })
  })
  return <group ref={g} position={at} scale={size}>
    {cols.map((c, i) => <mesh key={i} position-y={0.11 * (1 - i * 0.18)} renderOrder={7}><coneGeometry args={[0.05, 0.22, 20, 1, true]} /><meshBasicMaterial color={c} transparent opacity={op[i]} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} side={THREE.DoubleSide} /></mesh>)}
  </group>
}
