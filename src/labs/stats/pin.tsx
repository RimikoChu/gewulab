// 定位销：直径 10 mm、长 30 mm 的钢圆柱销，两端倒角。为了看得清，场景里画成直径 25 mm、长 75 mm。
// 一批销子用一个 InstancedMesh 画：每一件的位置、朝向、颜色、有没有红圈，由 pose(i, o) 每帧给出。次品中段涂一圈红漆。
import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { lathe, makeGrain } from '@/lab-kit'

/** 画面里的销子：直径、长度（m） */
export const PIN_D = 0.025, PIN_L = 0.075
const R = PIN_D / 2
export const pinGeo = () => lathe([[0, 0], [R - 0.0022, 0], [R, 0.0022], [R, PIN_L - 0.0022], [R - 0.0022, PIN_L], [0, PIN_L]], { segs: 14 }).translate(0, -PIN_L / 2, 0)
/** 红圈：比销子粗一点的一段短管 */
const bandGeo = () => new THREE.CylinderGeometry(R * 1.06, R * 1.06, PIN_L * 0.22, 14, 1, true)

/** 颜色：钢的本色、琥珀色（样本）、暗灰（没抽到）、青色 */
export const PIN_COLORS = [new THREE.Color(0.62, 0.63, 0.64), new THREE.Color(1.0, 0.55, 0.12), new THREE.Color(0.2, 0.21, 0.22), new THREE.Color(0.2, 0.75, 0.8), new THREE.Color(0.85, 0.3, 0.9)]
/** 一件销子的姿态：位置、轴向（0 = x，1 = y，2 = z）、颜色编号、是不是次品、缩放（0 不画） */
export interface PinPose { x: number; y: number; z: number; ax: 0 | 1 | 2; c: number; bad: boolean; s: number; spin?: number }

const Q = [new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -Math.PI / 2), new THREE.Quaternion(), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2)]
/**
 * 一批销子。n 是件数上限；pose 每帧调用一次，填好 o。live 为假时只在重新渲染时算一次（静止的大批零件省力）
 */
export function Pins({ n, pose, live = true }: { n: number; pose: (i: number, o: PinPose) => void; live?: boolean }) {
  const geo = useMemo(pinGeo, []), band = useMemo(bandGeo, [])
  const body = useRef<THREE.InstancedMesh>(null), glow = useRef<THREE.InstancedMesh>(null), ring = useRef<THREE.InstancedMesh>(null)
  const rough = useMemo(() => makeGrain('turned', [1, 3]), [])
  const tmp = useMemo(() => ({ o: { x: 0, y: 0, z: 0, ax: 1, c: 0, bad: false, s: 1 } as PinPose, m: new THREE.Matrix4(), p: new THREE.Vector3(), s: new THREE.Vector3(), q: new THREE.Quaternion(), sp: new THREE.Quaternion(), axis: [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)] }), [])
  const last = useRef<number[]>([])
  const update = () => {
    const b = body.current, gl = glow.current, rg = ring.current; if (!b || !gl || !rg) return
    const { o, m, p, s, q } = tmp
    let colorDirty = false
    for (let i = 0; i < n; i++) {
      o.x = 0; o.y = 0; o.z = 0; o.ax = 1; o.c = 0; o.bad = false; o.s = 1; o.spin = 0
      pose(i, o)
      p.set(o.x, o.y, o.z); q.copy(Q[o.ax]); if (o.spin) q.premultiply(tmp.sp.setFromAxisAngle(tmp.axis[1], o.spin))   // spin：绕竖直方向转
      const lit = o.c === 1
      s.setScalar(lit ? 0 : o.s); m.compose(p, q, s); b.setMatrixAt(i, m)
      s.setScalar(lit ? o.s : 0); m.compose(p, q, s); gl.setMatrixAt(i, m)
      s.setScalar(o.bad ? o.s : 0); m.compose(p, q, s); rg.setMatrixAt(i, m)
      if (last.current[i] !== o.c) { last.current[i] = o.c; b.setColorAt(i, PIN_COLORS[o.c]); colorDirty = true }
    }
    b.instanceMatrix.needsUpdate = true; gl.instanceMatrix.needsUpdate = true; rg.instanceMatrix.needsUpdate = true
    if (colorDirty && b.instanceColor) b.instanceColor.needsUpdate = true
  }
  useLayoutEffect(() => { last.current = []; update() })   // eslint-disable-line react-hooks/exhaustive-deps
  useFrame(() => { if (live) update() })
  return <group>
    <instancedMesh ref={body} args={[geo, undefined, n]} castShadow receiveShadow frustumCulled={false}><meshStandardMaterial color="#ffffff" metalness={0.92} roughness={0.36} roughnessMap={rough} envMapIntensity={1.1} /></instancedMesh>
    {/* 被抽到的样本：琥珀色，自己微微发光，远看也认得出 */}
    <instancedMesh ref={glow} args={[geo, undefined, n]} castShadow frustumCulled={false}><meshStandardMaterial color="#ffb043" metalness={0.35} roughness={0.32} emissive="#ff8a1f" emissiveIntensity={0.55} /></instancedMesh>
    <instancedMesh ref={ring} args={[band, undefined, n]} frustumCulled={false}><meshStandardMaterial color="#c4251c" roughness={0.45} /></instancedMesh>
  </group>
}

/** 单独一件销子（不用实例化）：千分表下、通止规里、手里拿着的那一件 */
export function Pin({ bad = false, amber = false, ...rest }: { bad?: boolean; amber?: boolean } & Record<string, unknown>) {
  const geo = useMemo(pinGeo, []), band = useMemo(bandGeo, [])
  const rough = useMemo(() => makeGrain('turned', [1, 3]), [])
  return <group {...rest}>
    <mesh geometry={geo} castShadow receiveShadow><meshStandardMaterial color={amber ? PIN_COLORS[1] : PIN_COLORS[0]} metalness={0.92} roughness={0.36} roughnessMap={rough} envMapIntensity={1.1} /></mesh>
    {bad && <mesh geometry={band}><meshStandardMaterial color="#c4251c" roughness={0.45} /></mesh>}
  </group>
}
