// 把看不见的东西画出来：沿一条路流动的光点（电子、回收的电能、冷却液）、仪器上的屏幕。颜色全间统一（layout.ts 的 COL）。
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { drawScreen, newScreen } from './mats'
import type { V3 } from './physics'

/**
 * 沿折线 pts 流动的一串光点。speed：每秒走多少米，负数往回走，0 时停在原地；on 为假时不画。
 * 两头渐显渐隐（closed 为真时首尾相接，不渐隐）。
 */
export function Flow({ pts, n = 10, speed, color, size = 0.012, on = true, closed = false }: { pts: V3[]; n?: number; speed: number; color: string; size?: number; on?: boolean; closed?: boolean }) {
  const inst = useRef<THREE.InstancedMesh>(null), off = useRef(0), sp = useRef(speed); sp.current = speed
  const path = useMemo(() => {
    const P = (closed ? [...pts, pts[0]] : pts).map(p => new THREE.Vector3(...p)), acc = [0]
    for (let i = 1; i < P.length; i++) acc.push(acc[i - 1] + P[i].distanceTo(P[i - 1]))
    return { P, acc, len: acc[acc.length - 1] }
  }, [JSON.stringify(pts), closed])   // eslint-disable-line react-hooks/exhaustive-deps
  const m = useMemo(() => new THREE.Matrix4(), []), v = useMemo(() => new THREE.Vector3(), [])
  useFrame((_, dt) => {
    const im = inst.current; if (!im) return
    off.current = (off.current + sp.current * Math.min(dt, 1 / 30)) % path.len
    for (let i = 0; i < n; i++) {
      let s = (off.current + i / n * path.len) % path.len; if (s < 0) s += path.len
      let k = 1; while (k < path.acc.length - 1 && path.acc[k] < s) k++
      const t = (s - path.acc[k - 1]) / Math.max(1e-6, path.acc[k] - path.acc[k - 1])
      v.lerpVectors(path.P[k - 1], path.P[k], t)
      const edge = closed ? 1 : Math.min(1, s / (size * 6), (path.len - s) / (size * 6)), q = size * Math.max(0, edge)
      m.makeScale(q, q, q).setPosition(v); im.setMatrixAt(i, m)
    }
    im.instanceMatrix.needsUpdate = true
  })
  if (!on) return null
  return <instancedMesh ref={inst} args={[undefined, undefined, n]} renderOrder={9} frustumCulled={false}>
    <sphereGeometry args={[1, 12, 10]} /><meshBasicMaterial color={color} toneMapped={false} />
  </instancedMesh>
}

/** 仪器上的屏幕：深色底上几行亮字，每一项是 [文字, 颜色] */
export function Screen({ lines, w = 0.3, h = 0.15, size = 56, ...rest }: { lines: [string, string?][]; w?: number; h?: number; size?: number } & Record<string, unknown>) {
  const tex = useMemo(() => newScreen(384, Math.round(384 * h / w)), [w, h])
  useEffect(() => { drawScreen(tex, lines, size) }, [tex, JSON.stringify(lines), size])   // eslint-disable-line react-hooks/exhaustive-deps
  return <mesh {...rest}><planeGeometry args={[w, h]} /><meshBasicMaterial map={tex} toneMapped={false} /></mesh>
}

/** 一根弯管（电缆、导线）：过 pts 的光滑曲线 */
export function Cable({ pts, r = 0.012, color, hot = 0, metal = false }: { pts: V3[]; r?: number; color: string; hot?: number; metal?: boolean }) {
  const geo = useMemo(() => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'centripetal'), Math.max(16, pts.length * 10), r, 10), [JSON.stringify(pts), r])   // eslint-disable-line react-hooks/exhaustive-deps
  return <mesh geometry={geo} castShadow><meshStandardMaterial color={color} roughness={metal ? 0.3 : 0.5} metalness={metal ? 1 : 0} emissive="#ff3a10" emissiveIntensity={hot} /></mesh>
}
