// 内燃动车的头车：车体是横截面拉伸出来的（圆肩的车顶），司机室正面有风挡、车灯、排障器；两台转向架，车轮带轮缘。
// 车头朝 +z；原点在两条钢轨顶面连线的中点（轨顶高度）。长约 20 m、宽 3 m。
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Metal, Painted, lathe, mergeParts, type Part } from '@/lab-kit'
import { box } from './mats'
import { TRAIN } from './physics'

const LEN = 20, HALF = TRAIN.gauge / 2 + 0.035
function build() {
  const s = new THREE.Shape(), w = 1.5, y0 = 1.05, y1 = 3.85, r = 0.55
  s.moveTo(-w + 0.12, y0); s.lineTo(w - 0.12, y0); s.quadraticCurveTo(w, y0, w, y0 + 0.14); s.lineTo(w, y1 - r); s.quadraticCurveTo(w, y1 - 0.08, w - r, y1); s.lineTo(-w + r, y1); s.quadraticCurveTo(-w, y1 - 0.08, -w, y1 - r); s.lineTo(-w, y0 + 0.14); s.quadraticCurveTo(-w, y0, -w + 0.12, y0)
  const body = new THREE.ExtrudeGeometry(s, { depth: LEN - 0.5, bevelEnabled: true, bevelThickness: 0.25, bevelSize: 0.16, bevelSegments: 4, curveSegments: 10 }); body.translate(0, 0, -LEN / 2 + 0.25)
  const P: Part[] = [], glass: Part[] = [], zf = LEN / 2 + 0.01, dk = '#1d2125', blue = '#27506e'
  // 两侧：窗带、车门、腰线
  for (const k of [-1, 1]) {
    glass.push(box(k * 1.505, 2.25, -0.6, 0.02, 0.85, LEN - 5.4, '#0f171d'))
    P.push(box(k * 1.507, 1.75, 0, 0.02, 0.22, LEN - 0.6, blue), box(k * 1.507, 1.62, 0, 0.02, 0.07, LEN - 0.6, '#c8322b'))
    for (const z of [LEN / 2 - 3.1, -LEN / 2 + 1.6, 0.2]) P.push(box(k * 1.508, 1.2, z, 0.02, 2.15, 1.0, '#e9e7e0'), box(k * 1.512, 2.3, z, 0.02, 0.7, 0.55, '#0f171d'), box(k * 1.512, 1.2, z - 0.5, 0.02, 2.15, 0.03, dk), box(k * 1.512, 1.2, z + 0.5, 0.02, 2.15, 0.03, dk))
    for (let z = -LEN / 2 + 2.6; z < LEN / 2 - 4; z += 1.5) P.push(box(k * 1.514, 2.25, z, 0.02, 0.85, 0.09, '#e9e7e0'))
    glass.push(box(k * 1.506, 2.45, LEN / 2 - 1.3, 0.02, 0.7, 1.3, '#0f171d'))                                    // 司机室侧窗
  }
  // 正面：风挡、头灯、黄色警示面、车钩、排障器
  for (const k of [-1, 1]) glass.push(box(k * 0.62, 2.35, zf + 0.165, 1.12, 0.95, 0.02, '#0f171d'))
  P.push(box(0, 2.3, zf + 0.17, 0.1, 1.05, 0.03, '#e9e7e0'), box(0, 2.24, zf + 0.168, 2.5, 0.08, 0.025, dk))                              // 风挡中柱和下沿胶条
  for (const k of [-1, 1]) P.push({ p: [k * 0.45, 2.62, zf + 0.19], s: [0.02, 0.6, 0.02], c: dk, r: [0, 0, k * 0.5] })                       // 雨刮
  P.push(box(0, 1.2, zf + 0.17, 2.5, 0.72, 0.02, '#e2b534'), box(0, 1.94, zf + 0.17, 2.7, 0.22, 0.02, blue), box(0, 1.92, zf + 0.175, 2.7, 0.05, 0.02, '#c8322b'))
  P.push(box(0, 3.4, zf + 0.165, 1.2, 0.26, 0.02, dk), box(0, 3.45, zf + 0.18, 1.0, 0.16, 0.01, '#e8a23a'))                                  // 车次显示
  P.push(box(0, 1.0, zf + 0.12, 2.8, 0.2, 0.14, '#4a5057'), box(0, 0.5, zf + 0.05, 0.34, 0.3, 0.5, dk), box(0, 0.48, zf + 0.34, 0.5, 0.34, 0.12, '#6f7479'), box(0, 0.14, zf - 0.15, 2.5, 0.42, 0.1, dk, [0.35, 0, 0]))
  for (const k of [-1, 1]) P.push(box(k * 1.32, 1.3, zf + 0.2, 0.04, 1.0, 0.04, '#c9ccd0'), box(k * 0.9, 0.72, zf + 0.2, 0.12, 0.3, 0.1, dk))   // 扶手、风管接头
  const lamps: Part[] = []
  for (const k of [-1, 1]) lamps.push(box(k * 1.02, 1.45, zf + 0.18, 0.34, 0.16, 0.03, '#fff6de'), box(k * 1.02, 1.28, zf + 0.18, 0.2, 0.09, 0.03, '#d6261f'))
  lamps.push(box(0, 3.62, zf + 0.165, 0.3, 0.12, 0.03, '#fff6de'))
  // 车底：设备箱、转向架的构架、轴箱、弹簧
  P.push(box(0, 0.5, 0, 2.5, 0.55, 5.2, '#2a2e33'), box(0, 0.95, 0, 2.7, 0.12, LEN - 0.8, dk))
  for (const zb of [-6.6, 6.6]) {
    P.push(box(0, 0.42, zb, 2.0, 0.22, 0.4, '#33383e'))
    for (const k of [-1, 1]) { P.push(box(k * 1.02, 0.38, zb, 0.14, 0.26, 3.3, '#33383e')); for (const dz of [-1.2, 1.2]) P.push(box(k * 1.05, 0.3, zb + dz, 0.2, 0.34, 0.36, '#4a5057'), { p: [k * 1.02, 0.78, zb + dz * 0.45], s: [0.09, 0.3, 0], c: '#c8322b', cyl: true }) }
  }
  // 车顶：空调机组、排气口
  P.push(box(0, 3.85, -3, 1.9, 0.28, 3.4, '#b9bec2'), box(0, 3.85, 4.5, 1.6, 0.22, 2.2, '#b9bec2'))
  // 车轮：踏面略带锥度，内侧一道轮缘
  const wheel = lathe([[0.07, -0.07], [0.455, -0.07], [0.462, 0.045], [0.5, 0.05], [0.5, 0.075], [0.462, 0.085], [0.07, 0.085]], { segs: 40, closed: true })
  wheel.rotateZ(-Math.PI / 2)
  return { body, P: mergeParts(P), glass: mergeParts(glass), lamps: mergeParts(lamps), wheel }
}
let cache: ReturnType<typeof build> | null = null
/** 轮对的位置（沿车长）：两台转向架各两根轴 */
export const AXLES = [-7.8, -5.4, 5.4, 7.8]
/** spin：{ a } 车轮转过的角度；glow：哪一侧的轮缘在挤钢轨（1 是 +x 一侧，−1 是 −x 一侧，0 没有） */
export function TrainCar({ spin }: { spin?: { a: number } }) {
  const g = (cache ??= build()), sets = useRef<(THREE.Group | null)[]>([])
  useFrame(() => { if (spin) for (const w of sets.current) if (w) w.rotation.x = spin.a })
  const mats = useMemo(() => ({ white: <meshPhysicalMaterial color="#cfcdc5" roughness={0.42} metalness={0} clearcoat={0.4} clearcoatRoughness={0.3} envMapIntensity={0.6} /> }), [])
  return <group>
    <mesh geometry={g.body} castShadow receiveShadow>{mats.white}</mesh>
    <mesh geometry={g.P} castShadow><Painted rough={0.55} metal={0.3} /></mesh>
    <mesh geometry={g.glass}><meshPhysicalMaterial color="#0f171d" roughness={0.08} metalness={0.5} clearcoat={1} envMapIntensity={1.5} /></mesh>
    <mesh geometry={g.lamps}><meshStandardMaterial vertexColors emissive="#ffffff" emissiveIntensity={0.25} roughness={0.3} /></mesh>
    {AXLES.map((z, i) => <group key={i} position={[0, 0.46, z]} ref={e => { sets.current[i] = e }}>
      <mesh rotation-z={Math.PI / 2} castShadow><cylinderGeometry args={[0.08, 0.08, 2.1, 16]} /><Metal kind="steel" rough={0.5} /></mesh>
      {[-1, 1].map(k => <mesh key={k} geometry={g.wheel} position={[k * HALF, 0, 0]} scale={[-k, 1, 1]} castShadow><Metal kind="steel" grain="turned" rough={0.4} /></mesh>)}
    </group>)}
  </group>
}
