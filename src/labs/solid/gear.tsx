// 几课共用的小件：带袖子的工作手套、方钢管、C 形钢。尺寸都按米给，用的时候外面再缩放。
import { useMemo } from 'react'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { lathe } from '@/lab-kit'
import type { V3 } from './physics'

const CUFF = lathe([[0.041, 0], [0.044, 0.004], [0.044, 0.056], [0.041, 0.06], [0.036, 0.06], [0.036, 0]], { segs: 28, closed: true })
const FINGER = (() => { const c = new THREE.CatmullRomCurve3([[0, 0, 0], [0, -0.014, 0.012], [0, -0.026, 0.006], [0, -0.029, -0.01], [0, -0.022, -0.021]].map(p => new THREE.Vector3(...p))); return new THREE.TubeGeometry(c, 20, 0.0095, 10) })()
/**
 * 一只握着东西的工作手套（土黄的帆布手套，蓝色袖口），连着一截工装袖子，袖子末端淡出。
 * 握着的东西从拳心穿过，拳心在原点；手腕朝 +y，手背朝 −z。尺寸是真手的大小（m）。
 */
export function Glove({ tint = '#c4ae86', arm = 0.28 }: { tint?: string; arm?: number }) {
  const knit = <meshStandardMaterial color={tint} roughness={0.95} />
  return <group position={[0, -0.002, -0.009]}>
    <RoundedBox args={[0.084, 0.074, 0.062]} radius={0.024} smoothness={3} position={[0, 0.046, -0.008]} castShadow>{knit}</RoundedBox>
    {[-0.029, -0.0095, 0.0095, 0.029].map((x, i) => <mesh key={x} geometry={FINGER} position={[x, 0.016, 0.014]} scale={[1, 0.95 - Math.abs(i - 1.5) * 0.06, 1]} castShadow>{knit}</mesh>)}
    <mesh position={[0.042, 0.018, 0.016]} rotation={[0.5, 0, 0.9]} castShadow><capsuleGeometry args={[0.0105, 0.032, 6, 12]} />{knit}</mesh>
    <mesh geometry={CUFF} position={[0, 0.076, -0.008]} castShadow>{knit}</mesh>
    <mesh position={[0, 0.122, -0.008]}><cylinderGeometry args={[0.0445, 0.0445, 0.014, 28]} /><meshStandardMaterial color="#2f5d8a" roughness={0.9} /></mesh>
    {arm > 0 && <>
      <mesh position={[0, 0.129 + arm / 2, -0.008]} castShadow><cylinderGeometry args={[0.056, 0.047, arm, 24]} /><meshStandardMaterial color="#3d5a73" roughness={0.9} /></mesh>
      {[0.25, 0.6].map(k => <mesh key={k} position={[0, 0.129 + arm * k, -0.008]} rotation-x={Math.PI / 2}><torusGeometry args={[0.0475 + 0.009 * k, 0.0018, 6, 28]} /><meshStandardMaterial color="#334c61" roughness={0.9} /></mesh>)}
      <mesh position={[0, 0.129 + arm + 0.06, -0.008]}><cylinderGeometry args={[0.061, 0.056, 0.12, 24]} /><meshStandardMaterial color="#3d5a73" roughness={0.9} transparent opacity={0.4} depthWrite={false} /></mesh>
    </>}
  </group>
}

/** 两点之间的一根方钢管（边长 s），带一点圆角感：用八边形的柱子近似 */
export function Tube({ a, b, s = 0.08, color = '#7d8a94', metal = 0.6, rough = 0.45 }: { a: V3; b: V3; s?: number; color?: string; metal?: number; rough?: number }) {
  const { pos, quat, l } = useMemo(() => {
    const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), d = q.clone().sub(p)
    const z = d.clone().normalize(), up = Math.abs(z.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)
    const x = up.clone().cross(z).normalize(), y = z.clone().cross(x)
    return { pos: p.clone().add(q).multiplyScalar(0.5), l: d.length(), quat: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)) }
  }, [a[0], a[1], a[2], b[0], b[1], b[2]])   // eslint-disable-line react-hooks/exhaustive-deps
  return <RoundedBox args={[s, s, l]} radius={s * 0.12} smoothness={2} position={pos} quaternion={quat} castShadow receiveShadow><meshStandardMaterial color={color} metalness={metal} roughness={rough} /></RoundedBox>
}

/** C 形钢的截面（宽 w、高 h、卷边 c、厚 t），开口朝 +x；拉伸方向是 z */
export function cShape(w = 0.06, h = 0.16, c = 0.018, t = 0.004) {
  const s = new THREE.Shape()
  const pts: [number, number][] = [[0, -h / 2], [w, -h / 2], [w, -h / 2 + c], [w - t, -h / 2 + c], [w - t, -h / 2 + t], [t, -h / 2 + t], [t, h / 2 - t], [w - t, h / 2 - t], [w - t, h / 2 - c], [w, h / 2 - c], [w, h / 2], [0, h / 2]]
  pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)))
  s.closePath()
  return s
}
/** 一根 C 形钢檩条：长 l，沿自己的 z 轴，截面中心在原点；tilt 是绕 z 轴转的角（顺着屋面坡） */
export function cPurlin(l: number) {
  const g = new THREE.ExtrudeGeometry(cShape(), { depth: l, bevelEnabled: false, steps: 1 })
  g.translate(-0.03, 0, -l / 2)
  return g
}
