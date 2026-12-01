// 各课共用的小东西：运动的时钟、力和速度的箭头、戴工作手套的手、纸箱、贴在器材上的牌子。
// 尺寸按实物，单位是米。
import { forwardRef, useImperativeHandle, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import type { V3 } from './layout'
import { cartonTex, sign } from './mats'

/**
 * 一次运动的时钟：id 是 0 时停在起点（t = 0）；id 一变就从 0 秒开始走，每帧把现在的时刻交给 tick。
 * marks 是几个要报告的时刻，走到第 i 个就调一次 onMark(i)。每帧的间隔封顶 1/30 秒：切走再切回来不会跳。
 */
export function useRun(id: number, tick: (t: number, dt: number) => void, marks: number[] = [], onMark?: (i: number) => void) {
  const s = useRef({ id: -1, t: 0, n: 0 }), cb = useRef({ tick, onMark, marks }); cb.current = { tick, onMark, marks }
  useFrame((_, d) => {
    const q = s.current, dt = Math.min(d, 1 / 30)
    if (q.id !== id) { q.id = id; q.t = 0; q.n = 0 }
    if (id !== 0) q.t = Math.min(600, q.t + dt)
    cb.current.tick(id === 0 ? 0 : q.t, dt)
    while (id !== 0 && q.n < cb.current.marks.length && q.t >= cb.current.marks[q.n]) cb.current.onMark?.(q.n++)
  })
}

/** 箭头：从 from 出发，沿 vec 画（vec 的长度就是箭头的长度）。不受遮挡，随时看得见。可以每帧用 set 改 */
export interface VecHandle { set: (from: V3, vec: V3) => void }
export const Vec = forwardRef<VecHandle, { color: string; thick?: number; from?: V3; vec?: V3; dash?: boolean; opacity?: number }>(function Vec({ color, thick = 0.03, from, vec, dash = false, opacity = 1 }, ref) {
  const g = useRef<THREE.Group>(null), shaft = useRef<THREE.Group>(null), head = useRef<THREE.Mesh>(null)
  const api = useMemo(() => {
    const up = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3()
    return {
      set(f: V3, v: V3) {
        const G = g.current, S = shaft.current, H = head.current; if (!G || !S || !H) return
        const len = Math.hypot(v[0], v[1], v[2])
        if (len < thick * 2) { G.visible = false; return }
        G.visible = true; G.position.set(f[0], f[1], f[2]); G.quaternion.setFromUnitVectors(up, d.set(v[0], v[1], v[2]).divideScalar(len))
        const h = Math.min(thick * 6.5, len * 0.5)
        S.scale.set(1, len - h, 1); H.scale.set(1, h, 1); H.position.y = len - h / 2
      },
    }
  }, [thick])
  useImperativeHandle(ref, () => api, [api])
  useLayoutEffect(() => { if (from && vec) api.set(from, vec) })
  const mat = <meshBasicMaterial color={color} depthTest={false} transparent opacity={opacity} toneMapped={false} />
  // 虚线箭头：杆子是一串短段
  const segs = dash ? Array.from({ length: 9 }, (_, i) => i) : [0]
  return (
    <group ref={g} visible={false}>
      <group ref={shaft}>{segs.map(i => <mesh key={i} renderOrder={10} position-y={dash ? (i + 0.5) / 9 : 0.5} scale-y={dash ? 0.55 / 9 : 1}><cylinderGeometry args={[thick * (dash ? 0.7 : 1), thick * (dash ? 0.7 : 1), 1, 10]} />{mat}</mesh>)}</group>
      <mesh ref={head} renderOrder={10}><coneGeometry args={[thick * 2.6, 1, 16]} />{mat}</mesh>
      {!dash && <mesh renderOrder={11}><sphereGeometry args={[thick * 1.5, 10, 8]} />{mat}</mesh>}
    </group>
  )
})

const FINGER = new THREE.CapsuleGeometry(1, 3.0, 6, 12)
/**
 * 戴灰色针织工作手套的手（掌心浸了一层深色胶），接一截藏青色工装的袖子。按真手的大小：手掌宽约 9 cm。
 * 摆放约定：手心朝下，手指朝 -z，袖子朝 +z，原点在手掌靠手指的一端。pinch：手指弯曲（0 伸直，1 握住）；arm：袖子露出多长（m）
 */
export function Glove({ pinch = 0, arm = 0.34 }: { pinch?: number; arm?: number }) {
  const knit = <meshStandardMaterial color="#9a9c98" roughness={0.95} />
  const dip = <meshStandardMaterial color="#2c3034" roughness={0.55} />
  const cloth = <meshStandardMaterial color="#2b3a52" roughness={0.9} />
  const grip = 0.15 + pinch * 0.75, sl = Math.max(10, arm * 100)
  return <group rotation-z={Math.PI}><group rotation-x={Math.PI / 2}><group scale={0.0105}>
    <RoundedBox args={[8.6, 8.8, 3.5]} radius={1.5} smoothness={4} position={[0, 4.4, 0]} castShadow>{knit}</RoundedBox>
    <RoundedBox args={[8.7, 7.2, 1.2]} radius={0.55} smoothness={3} position={[0, 3.8, 1.25]}>{dip}</RoundedBox>
    {[-3.0, -1.0, 1.0, 3.0].map((x, i) => <group key={x} position={[x, 0.2, 0]} rotation-x={-grip * 1.1}>
      <mesh geometry={FINGER} position={[0, -2.2 + Math.abs(i - 1.5) * 0.4, 0]} scale={[1.0, 0.95 - Math.abs(i - 1.5) * 0.08, 1.0]} castShadow>{knit}</mesh>
      <mesh geometry={FINGER} position={[0, -2.4 + Math.abs(i - 1.5) * 0.4, 0.35]} scale={[1.03, 0.82 - Math.abs(i - 1.5) * 0.08, 0.8]}>{dip}</mesh>
    </group>)}
    <group position={[4.6, 3.4, -0.6]} rotation={[-grip * 0.6, 0, 0.75]}><mesh geometry={FINGER} position-y={-2.4} scale={[1.1, 0.84, 1.1]} castShadow>{knit}</mesh></group>
    {/* 罗纹袖口 */}
    <mesh position={[0, 10.6, 0]} castShadow><cylinderGeometry args={[3.9, 4.4, 4.0, 28]} /><meshStandardMaterial color="#83857f" roughness={1} /></mesh>
    <mesh position={[0, 12.6 + sl / 2, 0]} castShadow><cylinderGeometry args={[5.8, 5.2, sl, 28]} />{cloth}</mesh>
    <mesh position={[0, 13.2, 0]} castShadow><cylinderGeometry args={[5.35, 5.35, 1.6, 28]} /><meshStandardMaterial color="#223047" roughness={0.9} /></mesh>
  </group></group></group>
}
/** 把手摆成：手指朝 fingers、手背朝 back */
export function gloveQuat(fingers: V3, back: V3) {
  const z = new THREE.Vector3(...fingers).normalize().negate(), y = new THREE.Vector3(...back)
  y.addScaledVector(z, -y.dot(z)).normalize()
  const x = new THREE.Vector3().crossVectors(y, z)
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z))
}

/** 纸箱：圆角很小的牛皮纸箱，原点在底面中心。seed 换一种面单 */
export function Carton({ size, seed = 0, color, castShadow = true }: { size: V3; seed?: number; color?: string; castShadow?: boolean }) {
  const t = cartonTex()[seed % 4]
  return <RoundedBox args={size} radius={Math.min(...size) * 0.04} smoothness={2} position-y={size[1] / 2} castShadow={castShadow} receiveShadow>
    <meshStandardMaterial map={t} color={color ?? '#ffffff'} roughness={0.88} />
  </RoundedBox>
}

/** 一块贴在器材上的牌子（正面朝 +z） */
export function Plate({ lines, w, h, bg = '#f1efe8', fg = '#1d2125', ...rest }: { lines: string[]; w: number; h: number; bg?: string; fg?: string } & Record<string, unknown>) {
  const t = sign(lines, bg, fg, Math.round(512 * Math.min(1, w / h / 3.2) + 128), 160)
  return <mesh {...rest}><planeGeometry args={[w, h]} /><meshStandardMaterial map={t} roughness={0.6} polygonOffset polygonOffsetFactor={-2} /></mesh>
}
