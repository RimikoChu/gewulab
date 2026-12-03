// 画面里的示意件：圆形放大镜、会流动的径迹、一次性动作的时钟、场景里的大屏。
import { useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Metal } from '@/lab-kit'
import type { V3 } from './geo'
import { canvas, tex } from './mats'

/** 一次性动作的时钟：run 每变一次从 0 开始走，每帧把时间交给 f；走到 end 时叫一次 done。返回的 ref 里是当前时间（没开始是 −1） */
export function useRun(run: number, end: number, f?: (t: number, dt: number) => void, done?: () => void) {
  const t = useRef(-1), fin = useRef(true), cb = useRef({ f, done }); cb.current = { f, done }
  useLayoutEffect(() => { if (run) { t.current = 0; fin.current = false } else { t.current = -1; fin.current = true } }, [run])
  useFrame((_, dt) => { if (t.current < 0) return; const d = Math.min(dt, 1 / 20); t.current += d; cb.current.f?.(t.current, d); if (!fin.current && t.current >= end) { fin.current = true; cb.current.done?.() } })
  return t
}

/** 圆形放大镜：一块深色圆屏，外面一圈金属框，始终正对镜头。里面的东西画在屏前面。from 是它放大的那个地方（同一组坐标），画一道细线连过去 */
export function Lens({ at, r, from, children, color = '#0c151d' }: { at: V3; r: number; from?: V3; children: ReactNode; color?: string }) {
  const g = useRef<THREE.Group>(null), cam = useThree(s => s.camera), q = useMemo(() => new THREE.Quaternion(), [])
  useFrame(() => { const o = g.current; if (!o) return; o.parent!.getWorldQuaternion(q).invert(); o.quaternion.copy(cam.quaternion).premultiply(q) })
  const back = useMemo(() => { const [c, x] = canvas(256, 256), k = x.createRadialGradient(128, 100, 10, 128, 128, 128); k.addColorStop(0, '#24384a'); k.addColorStop(0.7, color); k.addColorStop(1, '#070c10'); x.fillStyle = k; x.fillRect(0, 0, 256, 256); return tex(c) }, [color])
  const cone = useMemo(() => {
    if (!from) return null
    const a = new THREE.Vector3(...from), b = new THREE.Vector3(...at), d = b.clone().sub(a), l = d.length() - r * 1.0, g = new THREE.CylinderGeometry(r * 0.012, r * 0.012, l, 8); g.translate(0, l / 2, 0)
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate(...from); return g
  }, [from?.[0], from?.[1], from?.[2], at[0], at[1], at[2], r])   // eslint-disable-line react-hooks/exhaustive-deps
  return <>
    {cone && <mesh geometry={cone}><meshBasicMaterial color="#dfeaf0" /></mesh>}
    {from && <mesh position={from}><sphereGeometry args={[r * 0.035, 16, 12]} /><meshBasicMaterial color="#dfeaf0" /></mesh>}
    <group position={at}><group ref={g}>
      <mesh position-z={-r * 0.35}><circleGeometry args={[r, 72]} /><meshBasicMaterial map={back} toneMapped={false} /></mesh>
      <mesh position-z={-r * 0.33}><torusGeometry args={[r, r * 0.032, 20, 96]} /><Metal kind="aluminum" rough={0.32} /></mesh>
      {children}
    </group></group>
  </>
}

/** 沿一条曲线流动的径迹：一段段亮的在往前跑 */
let dash: THREE.Texture | null = null
export function dashTex() {
  if (dash) return dash
  const [c, g] = canvas(128, 4), q = g.createLinearGradient(0, 0, 128, 0); q.addColorStop(0, 'rgba(255,255,255,0.42)'); q.addColorStop(0.55, 'rgba(255,255,255,0.5)'); q.addColorStop(0.92, 'rgba(255,255,255,1)'); q.addColorStop(1, 'rgba(255,255,255,0.42)')
  g.fillStyle = q; g.fillRect(0, 0, 128, 4); dash = tex(c); dash.wrapS = dash.wrapT = THREE.RepeatWrapping; return dash
}
export function Track({ pts, r, color, opacity = 1, speed = 1, per = 0.16, onClick }: { pts: V3[]; r: number; color: string; opacity?: number; speed?: number; per?: number; onClick?: () => void }) {
  const { geo, len } = useMemo(() => { const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'centripetal'); return { geo: new THREE.TubeGeometry(c, Math.max(8, pts.length * 4), r, 10), len: c.getLength() } }, [pts, r])
  useEffect(() => () => geo.dispose(), [geo])
  const map = useMemo(() => { const t = dashTex().clone(); t.needsUpdate = true; return t }, [])
  map.repeat.x = Math.max(1, len / per)
  useFrame((_, dt) => { map.offset.x -= Math.min(dt, 1 / 30) * speed })
  return <mesh geometry={geo} renderOrder={6} visible={opacity > 0.01} onClick={onClick && (e => { e.stopPropagation(); onClick() })}><meshBasicMaterial map={map} color={color} transparent opacity={opacity} depthWrite={false} toneMapped={false} /></mesh>
}

/** 场景里的大屏：黑边框、里面一张每次重画的画布。draw 的依赖写在 deps 里；live 为真时每帧重画 */
export function Screen({ w, h, px = 512, draw, deps, frame = '#1a2024', glow = 1, stand = false }: { w: number; h: number; px?: number; draw: (g: CanvasRenderingContext2D, W: number, H: number) => void; deps: unknown[]; frame?: string; glow?: number; stand?: boolean }) {
  const W = Math.round(w * px), HH = Math.round(h * px)
  const { t, g } = useMemo(() => { const [c, g] = canvas(W, HH); const t = tex(c); return { t, g } }, [W, HH])
  useLayoutEffect(() => { g.save(); g.clearRect(0, 0, W, HH); draw(g, W, HH); g.restore(); t.needsUpdate = true }, [...deps, t])   // eslint-disable-line react-hooks/exhaustive-deps
  const b = 0.035
  return <group>
    <RoundedBox args={[w + b * 2, h + b * 2, 0.05]} radius={0.014} smoothness={3} position-z={-0.028} castShadow><meshPhysicalMaterial color={frame} roughness={0.7} /></RoundedBox>
    <mesh position-z={0.001}><planeGeometry args={[w, h]} /><meshBasicMaterial map={t} toneMapped={false} color={new THREE.Color(glow, glow, glow)} /></mesh>
    {stand && <><mesh position={[0, -h / 2 - 0.16, -0.06]}><boxGeometry args={[0.07, 0.3, 0.03]} /><Metal kind="aluminum" grain="brushed" /></mesh><mesh position={[0, -h / 2 - 0.3, -0.02]}><boxGeometry args={[0.46, 0.016, 0.24]} /><Metal kind="aluminum" grain="brushed" /></mesh></>}
  </group>
}
