// 看得见的现象：白汽和水蒸气云、刺激性气体、气泡、一股倒下的液体。
// 白汽是软边贴片粒子；气泡是一批实例化的小球，每帧按时间重排。
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { V3 } from './layout'

let puffTex: THREE.CanvasTexture | null = null
/** 一团软边的“云”：几个错开的径向渐变叠起来，边缘不规则 */
function getPuff() {
  if (puffTex) return puffTex
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S
  const g = c.getContext('2d')!
  let s = 3; const r = () => (s = (s * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 16; i++) {
    const ox = (r() - 0.5) * 32, oy = (r() - 0.5) * 32, x = S / 2 + ox, y = S / 2 + oy, R = Math.min(62 - Math.max(Math.abs(ox), Math.abs(oy)), 18 + r() * 28)
    const q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, 'rgba(255,255,255,0.34)'); q.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = q; g.fillRect(0, 0, S, S)
  }
  puffTex = new THREE.CanvasTexture(c); puffTex.colorSpace = THREE.SRGBColorSpace
  return puffTex
}

export interface PuffOpt { rate: number; life: number; size: [number, number]; speed: number; dir?: V3; spread?: number; color: string; opacity: number; accel?: V3; drag?: number; jitter?: number; max?: number }
/** 一个粒子喷口：on 为真（或 level 读数大于 0）时持续往外冒；level 是 0–1 的出汽量，每帧读一次 */
export function Puffs({ at, on = true, level, opt, seed = 1 }: { at: V3; on?: boolean; level?: () => number; opt: PuffOpt; seed?: number }) {
  const N = Math.min(opt.max ?? 90, Math.ceil(opt.rate * opt.life) + 2)
  const st = useMemo(() => {
    const tex = getPuff()
    const sprites = Array.from({ length: N }, () => { const m = new THREE.SpriteMaterial({ map: tex, color: opt.color, transparent: true, depthWrite: false, opacity: 0, fog: true }); const sp = new THREE.Sprite(m); sp.visible = false; sp.renderOrder = 15; return sp })
    let sd = seed * 977 + 13
    const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647
    return { sprites, p: sprites.map(() => ({ age: 1e9, pos: new THREE.Vector3(), vel: new THREE.Vector3(), rot: 0, spin: 0, k: 1 })), acc: 0, next: 0, rnd }
  }, [N, opt.color, seed])   // eslint-disable-line react-hooks/exhaustive-deps
  const dir = useMemo(() => new THREE.Vector3(...(opt.dir ?? [0, 1, 0])).normalize(), [opt.dir?.[0], opt.dir?.[1], opt.dir?.[2]])   // eslint-disable-line react-hooks/exhaustive-deps
  useFrame((_, d) => {
    const dt = Math.min(d, 1 / 30), { p, sprites, rnd } = st
    const lv = level ? level() : on ? 1 : 0
    st.acc += opt.rate * lv * dt
    while (st.acc >= 1) {
      st.acc -= 1
      const q = p[st.next], sp = opt.spread ?? 0.3, j = opt.jitter ?? 0
      st.next = (st.next + 1) % N
      q.age = 0; q.pos.set(at[0] + (rnd() - 0.5) * j * 2, at[1] + (rnd() - 0.5) * j, at[2] + (rnd() - 0.5) * j * 2)
      q.vel.set(dir.x + (rnd() - 0.5) * sp * 2, dir.y + (rnd() - 0.5) * sp * 2, dir.z + (rnd() - 0.5) * sp * 2).normalize().multiplyScalar(opt.speed * (0.7 + rnd() * 0.6))
      q.rot = rnd() * 6.28; q.spin = (rnd() - 0.5) * 0.8; q.k = 0.75 + rnd() * 0.5
    }
    const a = opt.accel ?? [0, 0, 0], drag = opt.drag ?? 0
    for (let i = 0; i < N; i++) {
      const q = p[i], s = sprites[i]
      q.age += dt
      if (q.age > opt.life) { s.visible = false; continue }
      q.vel.x += a[0] * dt; q.vel.y += a[1] * dt; q.vel.z += a[2] * dt
      q.vel.multiplyScalar(Math.max(0, 1 - drag * dt))
      q.pos.addScaledVector(q.vel, dt)
      const k = q.age / opt.life, size = (opt.size[0] + (opt.size[1] - opt.size[0]) * Math.sqrt(k)) * q.k
      s.visible = true; s.position.copy(q.pos); s.scale.set(size, size, 1)
      const m = s.material as THREE.SpriteMaterial
      m.opacity = opt.opacity * Math.min(1, k / 0.12) * (1 - k) ** 1.3
      m.rotation = q.rot + q.spin * q.age
    }
  })
  return <group>{st.sprites.map((s, i) => <primitive key={i} object={s} />)}</group>
}

const sph = new THREE.SphereGeometry(1, 10, 8)
const dummy = new THREE.Object3D()
/** 一串往上冒的气泡：从 at 附近冒出，升到 top（相对高度）消失 */
export function Bubbles({ at, top, on, rate = 30, r = 0.01, spread = 0.02, speed = 0.4, color = '#ffffff', seed = 1, opacity = 0.55 }: { at: V3; top: number; on: boolean; rate?: number; r?: number; spread?: number; speed?: number; color?: string; seed?: number; opacity?: number }) {
  const N = Math.min(140, Math.ceil(rate * top / speed * 1.3) + 4)
  const ref = useRef<THREE.InstancedMesh>(null)
  const st = useMemo(() => { let s = seed * 7919 + 3; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; return { p: Array.from({ length: N }, () => ({ age: 1e9, x: 0, z: 0, v: 0, s: 1, w: 0 })), acc: 0, next: 0, rnd } }, [N, seed])
  useFrame((_, d) => {
    const m = ref.current; if (!m) return
    const dt = Math.min(d, 1 / 30)
    if (on) st.acc += rate * dt
    while (st.acc >= 1) { st.acc -= 1; const q = st.p[st.next]; st.next = (st.next + 1) % N; const a = st.rnd() * 6.283, rr = Math.sqrt(st.rnd()); q.age = 0; q.x = Math.cos(a) * rr * spread; q.z = Math.sin(a) * rr * spread; q.v = speed * (0.7 + st.rnd() * 0.6); q.s = 0.5 + st.rnd() * 0.8; q.w = st.rnd() * 6 }
    for (let i = 0; i < N; i++) {
      const q = st.p[i], y = q.age * q.v
      q.age += dt
      if (y > top) dummy.scale.setScalar(0)
      else { dummy.position.set(at[0] + q.x + Math.sin(q.age * 9 + q.w) * r * 0.4, at[1] + y, at[2] + q.z); dummy.scale.setScalar(r * q.s * Math.min(1, q.age * 8)) }
      dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix)
    }
    m.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={ref} args={[sph, undefined, N]} renderOrder={9} frustumCulled={false}><meshPhysicalMaterial color={color} transparent opacity={opacity} roughness={0.05} clearcoat={1} envMapIntensity={2} depthWrite={false} /></instancedMesh>
}

/** 一股往下流的液体：从 top 到 bottom */
export function Stream({ top, bottom, r, on, color = '#e8eef0', opacity = 0.6 }: { top: V3; bottom: V3; r: number; on: boolean; color?: string; opacity?: number }) {
  const m = useRef<THREE.MeshPhysicalMaterial>(null)
  useFrame((_, d) => { if (m.current) m.current.opacity += ((on ? opacity : 0) - m.current.opacity) * Math.min(1, d * 6) })
  const len = Math.hypot(top[0] - bottom[0], top[1] - bottom[1], top[2] - bottom[2])
  const quat = useMemo(() => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(top[0] - bottom[0], top[1] - bottom[1], top[2] - bottom[2]).normalize()), [top[0], top[1], top[2], bottom[0], bottom[1], bottom[2]])   // eslint-disable-line react-hooks/exhaustive-deps
  return <mesh position={[(top[0] + bottom[0]) / 2, (top[1] + bottom[1]) / 2, (top[2] + bottom[2]) / 2]} quaternion={quat} renderOrder={9}>
    <cylinderGeometry args={[r * 0.7, r, len, 12, 1, true]} />
    <meshPhysicalMaterial ref={m} color={color} transparent opacity={0} roughness={0.05} clearcoat={1} envMapIntensity={2} depthWrite={false} />
  </mesh>
}
