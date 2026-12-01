// 显微镜视野：悬在器材上方的一块圆玻片里，一层紫色洋葱鳞片叶外表皮的细胞，像砖墙那样排着。
// 每个细胞：淡黄色有厚度的细胞壁（全部细胞的壁合成一个网格）、半透明的原生质层、里面紫色的中央液泡、贴在一边的细胞核。
// 质壁分离时原生质层从四个角开始离开细胞壁、缩成一团，液泡颜色变深；死了的细胞发灰。可以把其中一个细胞剖开，看原生质层是哪几层。
import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { clamp, type V3 } from './kit'

export const CELL = { w: 1.62, h: 0.6, d: 0.46, wall: 0.07 }
/** 在半径 R 的圆里排 n 个细胞：离中心近的先排。返回每个细胞的中心（玻片平面 xy） */
export function layout(n: number, R: number, k = 1) {
  const w = CELL.w * k, h = CELL.h * k, out: [number, number][] = []
  for (let j = -12; j <= 12; j++) for (let i = -8; i <= 8; i++) {
    const x = i * w + (Math.abs(j) % 2) * w / 2, y = j * h
    const near = Math.hypot(Math.max(0, Math.abs(x) - w / 2), Math.max(0, Math.abs(y) - h / 2))
    if (near < R - 0.12) out.push([x, y])
  }
  return out.sort((a, b) => Math.hypot(a[0], a[1] * 1.6) - Math.hypot(b[0], b[1] * 1.6)).slice(0, n)
}

/** 只画圆玻片以内的部分：视野是圆的，边上的细胞被圆截掉 */
export function circleClip<T extends THREE.Material>(m: T, U: { uC: { value: THREE.Vector3 }; uN: { value: THREE.Vector3 }; uR: { value: number } }) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <project_vertex>', '#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;\nuniform vec3 uC; uniform vec3 uN; uniform float uR;').replace('void main() {', 'void main() {\n  if (length(cross(vWP - uC, uN)) > uR) discard;')
  }
  m.customProgramCacheKey = () => 'circleClip'
  return m
}

/** 原生质层的形状：球面按 p 范数推成“带圆角的方块”。p 大像方块（贴着细胞壁），p 小像一团（质壁分离） */
function protoGeo() {
  const g = new THREE.SphereGeometry(1, 40, 28), p = g.attributes.position, box: number[] = [], blob: number[] = []
  const norm = (x: number, y: number, z: number, q: number) => Math.pow(Math.abs(x) ** q + Math.abs(y) ** q + Math.abs(z) ** q, 1 / q)
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = norm(x, y, z, 9), b = norm(x, y, z, 2.3)
    box.push(x / a, y / a, z / a); blob.push(x / b, y / b, z / b)
  }
  (p as THREE.BufferAttribute).copyArray(box); g.morphAttributes.position = [new THREE.Float32BufferAttribute(blob.map((v, i) => v - box[i]), 3)]
  g.morphTargetsRelative = true; g.computeVertexNormals(); return g
}

const SAP_LIGHT = new THREE.Color('#6a1a88'), SAP_DARK = new THREE.Color('#36064f'), SAP_DEAD = new THREE.Color('#5e5560')
/** 剖开的那个细胞里依次点亮的五样：细胞壁、细胞膜、细胞质、液泡膜、细胞液 */
export const LAYERS = ['细胞壁', '细胞膜', '细胞质', '液泡膜', '细胞液'] as const

export interface FieldProps {
  n: number; R: number
  /** 每个细胞的液泡体积目标（占原来的比例） */
  ratios: number[]
  /** 哪些细胞死了（泡回清水不复原、发灰） */
  dead?: boolean[]
  /** 剖开第几个细胞；lit 是点亮到第几样（0–5） */
  cut?: { index: number; on: boolean; lit: number }
  /** 液泡缩小的速度（每秒走多少比例） */
  speed?: number
  /** 玻片底下那层液体的颜色 */
  liquid?: string
  onCell?: (i: number) => void
  /** 每一帧当前的平均液泡体积写到这里（读数用） */
  avg?: { current: number }
  /** 刚出现时各细胞的液泡体积（不写就从目标值开始） */
  from?: number[]
}
export function CellField({ n, R, ratios, dead = [], cut, speed = 0.18, liquid = '#bfe0e8', onCell, avg, from }: FieldProps) {
  const cells = useMemo(() => layout(n, R), [n, R])
  const gl = useThree(s => s.gl)
  useEffect(() => { gl.localClippingEnabled = true }, [gl])
  const walls = useMemo(() => {
    const gs: THREE.BufferGeometry[] = [], { w, h, d, wall: t } = CELL
    for (const [x, y] of cells) for (const [dx, dy, sx, sy] of [[0, h / 2, w + t, t], [0, -h / 2, w + t, t], [w / 2, 0, t, h], [-w / 2, 0, t, h]] as const) {
      const g = new THREE.BoxGeometry(sx, sy, d, 1, 1, 1); g.translate(x + dx, y + dy, 0); gs.push(g)
    }
    return mergeGeometries(gs)
  }, [cells])
  const proto = useMemo(protoGeo, [])
  const U = useMemo(() => ({ uC: { value: new THREE.Vector3() }, uN: { value: new THREE.Vector3(0, 0, 1) }, uR: { value: R - 0.04 } }), [R])
  const wallMat = useMemo(() => circleClip(new THREE.MeshPhysicalMaterial({ color: '#efe0a8', roughness: 0.4, transparent: true, opacity: 0.7, clearcoat: 0.5, emissive: '#5a4a18', emissiveIntensity: 0.25 }), U), [U])
  const nuMat = useMemo(() => circleClip(new THREE.MeshStandardMaterial({ color: '#9a8fb8', roughness: 0.5, emissive: '#20183a', emissiveIntensity: 0.3 }), U), [U])
  const nuDead = useMemo(() => circleClip(new THREE.MeshStandardMaterial({ color: '#6c6a70', roughness: 0.6 }), U), [U])
  const cur = useRef<number[]>([])
  const refs = useRef<{ pr: THREE.Mesh | null; va: THREE.Mesh | null; nu: THREE.Mesh | null }[]>([])
  const vaMats = useMemo(() => cells.map(() => circleClip(new THREE.MeshPhysicalMaterial({ color: SAP_LIGHT, roughness: 0.5, clearcoat: 0.3, transparent: true, opacity: 0.97, emissive: '#2a0424', emissiveIntensity: 0.16 }), U)), [cells, U])
  const prMat = useMemo(() => circleClip(new THREE.MeshPhysicalMaterial({ color: '#f6e6ee', roughness: 0.3, transparent: true, opacity: 0.07, depthWrite: false, clearcoat: 0.6 }), U), [U])
  // 剖开用：只留下靠里的一半
  const plane = useMemo(() => new THREE.Plane(), []), clip = useMemo(() => [plane], [plane])
  const cutMats = useMemo(() => ['#e8d9a0', '#62d1bd', '#f3dccb', '#e483c4', '#7a1d6a'].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.45, side: THREE.DoubleSide, clippingPlanes: clip, emissive: c, emissiveIntensity: 0.05 })), [clip])
  const cutRefs = useRef<(THREE.Mesh | null)[]>([])
  const root = useRef<THREE.Group>(null)
  useFrame(({ clock }, d) => {
    const dt = Math.min(d, 1 / 30)
    if (root.current) { root.current.updateMatrixWorld(); U.uC.value.setFromMatrixPosition(root.current.matrixWorld); U.uN.value.set(0, 0, 1).transformDirection(root.current.matrixWorld); U.uR.value = (R - 0.04) * root.current.matrixWorld.getMaxScaleOnAxis() }
    let sum = 0
    cells.forEach((c, i) => {
      const to = ratios[i] ?? 1, now = cur.current[i] ?? from?.[i] ?? to
      const v = Math.abs(to - now) < speed * dt ? to : now + Math.sign(to - now) * speed * dt
      cur.current[i] = v; sum += v
      const r = refs.current[i]; if (!r?.pr || !r.va || !r.nu) return
      if (!r.pr.morphTargetInfluences) r.pr.updateMorphTargets(); if (!r.va.morphTargetInfluences) r.va.updateMorphTargets()
      const s = 1 - v, kx = Math.pow(v, 0.62), ky = Math.pow(v, 0.16), kz = Math.pow(v, 0.1), morph = clamp(s * 1.7)
      const ax = (CELL.w / 2 - CELL.wall * 0.6) * kx, ay = (CELL.h / 2 - CELL.wall * 0.6) * ky, az = (CELL.d / 2 - 0.02) * kz
      r.pr.scale.set(ax, ay, az); r.pr.morphTargetInfluences![0] = morph
      r.va.scale.set(ax * 0.9, ay * 0.82, az * 0.86); r.va.morphTargetInfluences![0] = clamp(morph + 0.15)
      r.nu.position.set(c[0] + ax * 0.72, c[1] - ay * 0.25, az * 0.4)
      const m = vaMats[i]; m.color.copy(SAP_LIGHT).lerp(SAP_DARK, clamp((1 / v - 1) * 0.9)); if (dead[i]) m.color.lerp(SAP_DEAD, 0.75); m.emissive.copy(m.color)
    })
    if (avg) avg.current = sum / cells.length
    // 剖开的那个细胞
    if (cut && root.current) {
      root.current.updateMatrixWorld()
      const nrm = new THREE.Vector3(0, 0, -1).transformDirection(root.current.matrixWorld), pt = new THREE.Vector3(0, 0, 0.02).applyMatrix4(root.current.matrixWorld)
      plane.setFromNormalAndCoplanarPoint(nrm, pt)
      const c = cells[cut.index], v = cur.current[cut.index] ?? 1, s = 1 - v
      const ax = (CELL.w / 2 - CELL.wall * 0.6) * Math.pow(v, 0.62), ay = (CELL.h / 2 - CELL.wall * 0.6) * Math.pow(v, 0.16), az = (CELL.d / 2 - 0.02) * Math.pow(v, 0.1)
      const K = [1, 1, 0.95, 0.86, 0.84]
      cutRefs.current.forEach((m, k) => {
        if (!m) return
        if (!m.morphTargetInfluences) m.updateMorphTargets()
        m.visible = cut.on && k > 0; m.position.set(c[0], c[1], 0); m.scale.set(ax * K[k], ay * (k > 2 ? 0.82 : 1) * (k === 2 ? 0.97 : 1), az * K[k]); m.morphTargetInfluences![0] = clamp(s * 1.7 + (k > 2 ? 0.15 : 0))
        const on = cut.lit === k + 1, mat = cutMats[k]; mat.emissiveIntensity = on ? 0.35 + 0.25 * Math.sin(clock.elapsedTime * 5) : 0.05
      })
      cutMats[0].emissiveIntensity = cut.lit === 1 ? 0.5 + 0.3 * Math.sin(clock.elapsedTime * 5) : 0.05
    }
  })
  const cutIdx = cut?.on ? cut.index : -1
  return <group ref={root}>
    {/* 玻片下的液体：清水偏蓝，糖水偏黄 */}
    <mesh position-z={-CELL.d / 2 - 0.02}><circleGeometry args={[R, 96]} /><meshStandardMaterial color={liquid} roughness={0.5} emissive={liquid} emissiveIntensity={0.25} /></mesh>
    <mesh geometry={walls} onClick={e => { if (!onCell) return; e.stopPropagation(); const p = root.current!.worldToLocal(e.point.clone()); let best = 0, bd = 1e9; cells.forEach((c, i) => { const dd = Math.hypot(c[0] - p.x, c[1] - p.y); if (dd < bd) { bd = dd; best = i } }); onCell(best) }}>
      <primitive object={wallMat} attach="material" />
    </mesh>
    {cells.map((c, i) => <group key={i} onClick={onCell ? e => { e.stopPropagation(); onCell(i) } : undefined}>
      <mesh ref={m => { (refs.current[i] ??= { pr: null, va: null, nu: null }).pr = m }} geometry={proto} position={[c[0], c[1], 0]} material={prMat} visible={i !== cutIdx} renderOrder={3} />
      <mesh ref={m => { (refs.current[i] ??= { pr: null, va: null, nu: null }).va = m }} geometry={proto} position={[c[0], c[1], 0]} material={vaMats[i]} visible={i !== cutIdx} renderOrder={2} />
      <mesh ref={m => { (refs.current[i] ??= { pr: null, va: null, nu: null }).nu = m }} material={dead[i] ? nuDead : nuMat}><sphereGeometry args={[0.085, 16, 12]} /></mesh>
    </group>)}
    {cut && [0, 1, 2, 3, 4].map(k => <mesh key={k} ref={m => { cutRefs.current[k] = m }} geometry={proto} material={cutMats[k]} visible={false} />)}
  </group>
}
/** 玻片局部坐标 → 世界坐标：玻片放在 pos，绕 x 轴后仰 tilt */
export function fieldToWorld(pos: V3, tilt: number, local: V3): V3 {
  const v = new THREE.Vector3(...local).applyEuler(new THREE.Euler(tilt, 0, 0)).add(new THREE.Vector3(...pos))
  return [v.x, v.y, v.z]
}
