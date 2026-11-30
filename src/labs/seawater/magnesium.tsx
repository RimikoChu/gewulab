// 提镁工段：贝壳堆和输送带、竖式石灰窑、消化池（石灰乳）、沉淀池（带刮泥机，朝镜头剖开）、转鼓过滤机、盐酸溶解槽、
// 脱水炉、镁电解槽（剖开：熔融的氯化镁，一侧浮着银亮的液态镁，另一侧冒氯气）、镁锭、盐酸合成炉，以及氯气回去做盐酸的那根管。
// mg 是开车进到哪：0–1 投石灰乳，1–2 过滤并溶解，2–3 脱水并电解（最后一段氯气回到合成炉）。单位 m。
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Metal, Painted, disc, lathe, mergeParts, type Part } from '@/lab-kit'
import { Flame } from './fx'
import { MGL, RACK } from './layout'
import { brickTex, hatchTex, rep, shellTex } from './mats'
import { box, cyl, headPts, ladderParts, latheArc, rng, type RY, type V3 } from './parts'
import { FlowDots, LiquidLayer, Paint, Pipe, Tank, usePaint } from './plant'

const kk = (mg: number, i: number) => Math.max(0, Math.min(1, mg - i))
const mix = (a: string, b: string, k: number) => `#${new THREE.Color(a).lerp(new THREE.Color(b), Math.max(0, Math.min(1, k))).getHexString()}`
/** 提镁工段的管道和物流走向 */
export const MG_PIPE = {
  milk: [[MGL.slake.x + 2.5, 1.2, MGL.slake.z], [MGL.pond.x - MGL.pond.r - 0.6, 1.2, MGL.slake.z], [MGL.pond.x - MGL.pond.r - 0.6, MGL.pond.h + 0.3, MGL.slake.z], [MGL.pond.x - MGL.pond.r + 1.2, MGL.pond.h + 0.3, MGL.slake.z]] as V3[],
  sea: [[MGL.pond.x - 3, 0.6, -10], [MGL.pond.x - 3, MGL.pond.h + 0.5, -10], [MGL.pond.x - 3, MGL.pond.h + 0.5, -MGL.pond.r + 1.0]] as V3[],
  mud: [[MGL.pond.x + 0.4, 0.4, -1.0], [MGL.filter.x - 2.0, 0.4, -1.0], [MGL.filter.x - 2.0, 1.4, MGL.filter.z]] as V3[],
  sol: [[MGL.dis.x + MGL.dis.r + 0.1, 1.0, 0], [MGL.dry.x - MGL.dry.w / 2 - 0.1, 1.0, 0]] as V3[],
  melt: [[MGL.dry.x + MGL.dry.w / 2 + 0.1, 2.0, 0], [MGL.cell.x - MGL.cell.w / 2 - 0.1, 2.0, 0]] as V3[],
  /** 电解槽放出的氯气：沿管走到盐酸合成炉 */
  cl2: [[MGL.cell.x + 1.6, MGL.cell.h + 1.4, MGL.cell.z - 0.4], [MGL.cell.x + 1.6, 9.6, MGL.cell.z - 0.4], [MGL.cell.x + 1.6, 9.6, MGL.hcl.z], [MGL.hcl.x + 0.3, 9.6, MGL.hcl.z], [MGL.hcl.x + 0.3, MGL.hcl.h + 0.3, MGL.hcl.z]] as V3[],
  /** 合成炉出来的氯化氢：回到溶解槽 */
  hcl: [[MGL.hcl.x - 0.3, MGL.hcl.h + 0.3, MGL.hcl.z], [MGL.hcl.x - 0.3, 10.4, MGL.hcl.z], [MGL.dis.x, 10.4, MGL.hcl.z], [MGL.dis.x, 10.4, 0], [MGL.dis.x, MGL.dis.h + 0.9, 0]] as V3[],
  h2: [[MGL.hcl.x, RACK.y[0] + 0.3, RACK.z + 1], [MGL.hcl.x, 0.9, RACK.z + 1], [MGL.hcl.x, 0.9, MGL.hcl.z]] as V3[],
}

/** 贝壳堆：一座不规则的锥形堆，旁边一条斜的输送带把贝壳送上窑顶；on 时带上的料筐往上走 */
function ShellPile({ on }: { on: boolean }) {
  const P = MGL.pile, K = MGL.kiln
  const g = useMemo(() => {
    const r = rng(7), pts: RY[] = [[0, 0]]
    for (let i = 0; i <= 12; i++) { const q = i / 12; pts.push([3.6 * (1 - q) + 0.2, 2.4 * Math.sin(q * Math.PI / 2) ** 0.8]) }
    const pile = lathe(pts.reverse().concat([[0, 0]]).reverse(), { segs: 40, crease: 80 }), p = pile.attributes.position
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = p.getY(i), k = 1 + 0.12 * Math.sin(Math.atan2(z, x) * 5 + 1) * (1 - y / 2.6) + (r() - 0.5) * 0.03; p.setX(i, x * k); p.setZ(i, z * k * 0.8) }
    pile.computeVertexNormals()
    const a = new THREE.Vector3(P.x + 1.6, 0.6, P.z - 0.6), b = new THREE.Vector3(K.x - 1.0, K.h + 0.6, K.z + 0.4), len = a.distanceTo(b), ang = Math.atan2(b.y - a.y, b.x - a.x)
    const frame: Part[] = [{ p: [(a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2], s: [len, 0.25, 0.9], c: '#5c6670', r: [0, 0, ang] }]
    for (let i = 1; i < 5; i++) { const q = i / 5, x = a.x + (b.x - a.x) * q, y = a.y + (b.y - a.y) * q, z = a.z + (b.z - a.z) * q; frame.push(box(x, 0, z + 0.4, 0.16, y, 0.16, '#5c6670'), box(x, 0, z - 0.4, 0.16, y, 0.16, '#5c6670')) }
    return { pile, frame: mergeParts(frame), a, b, ang, len }
  }, [P, K])
  const tex = useMemo(() => rep(shellTex(), 3, 3), [])
  const baskets = useRef<THREE.InstancedMesh>(null), t = useRef(0), o = useMemo(() => new THREE.Object3D(), [])
  useFrame((_, d) => {
    const m = baskets.current; if (!m) return
    if (on) t.current += Math.min(d, 1 / 30) * 0.12
    for (let i = 0; i < 5; i++) { const q = (t.current + i / 5) % 1; o.position.lerpVectors(g.a, g.b, q); o.position.y += 0.35; o.rotation.set(0, 0, g.ang); o.updateMatrix(); m.setMatrixAt(i, o.matrix) }
    m.instanceMatrix.needsUpdate = true
  })
  return <group>
    <mesh geometry={g.pile} position={[P.x, 0, P.z]} castShadow receiveShadow><meshStandardMaterial map={tex} color="#d6d0c4" roughness={0.95} /></mesh>
    <mesh geometry={g.frame} castShadow receiveShadow><Painted rough={0.6} metal={0.3} /></mesh>
    <instancedMesh ref={baskets} args={[undefined, undefined, 5]} castShadow frustumCulled={false}><boxGeometry args={[0.6, 0.4, 0.6]} /><meshStandardMaterial map={tex} color="#e2dcd0" roughness={0.9} /></instancedMesh>
  </group>
}

/** 竖式石灰窑：砖砌的窑身外面箍着几道钢圈，窑顶加料口，窑底出灰口里亮着红光；hot 0–1 */
function Kiln({ hot }: { hot: number }) {
  const K = MGL.kiln
  const g = useMemo(() => ({
    body: lathe([[0, 0], [K.r + 0.4, 0], [K.r + 0.4, 1.4], [K.r, 1.6], [K.r * 0.92, K.h - 1.2], [K.r * 0.7, K.h], [0.9, K.h], [0.9, K.h + 1.2], [0.7, K.h + 1.2], [0, K.h + 1.2]], { segs: 48 }),
    bands: [2.6, 4.4, 6.2, 8.0].map(y => { const rr = K.r - (K.r - K.r * 0.92) * (y - 1.6) / (K.h - 2.8); return lathe([[rr + 0.01, y], [rr + 0.08, y], [rr + 0.08, y + 0.22], [rr + 0.01, y + 0.22]], { segs: 48, closed: true }) }),
    plat: mergeParts([...ladderParts(K.r * 0.9, Math.PI * 0.85, 0.2, K.h - 0.2)]),
  }), [K])
  const brick = useMemo(() => rep(brickTex(), 4, 3), [])
  return <group position={[K.x, 0, K.z]}>
    <mesh geometry={g.body} castShadow receiveShadow><meshStandardMaterial map={brick} color="#b99e86" roughness={0.92} /></mesh>
    {g.bands.map((b, i) => <mesh key={i} geometry={b} castShadow><Metal kind="iron" grain="cast" /></mesh>)}
    <mesh geometry={g.plat} castShadow><Painted rough={0.55} metal={0.2} /></mesh>
    {/* 出灰口：一个拱形的洞口，里面是烧红的石灰 */}
    <mesh position={[0, 0.8, K.r + 0.42]}><planeGeometry args={[1.3, 1.1]} /><meshStandardMaterial color="#2a1a12" emissive="#ff6a1e" emissiveIntensity={0.4 + 2.4 * hot} roughness={1} /></mesh>
    <mesh position={[0, 1.4, K.r + 0.44]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.1, 0.1, 1.6, 10]} /><Metal kind="iron" grain="cast" /></mesh>
    <pointLight position={[0, 1.0, K.r + 1.4]} color="#ff7a2a" intensity={4 + 30 * hot} distance={7} decay={1.6} />
  </group>
}

/** 消化池：一只矩形的混凝土池，盛着白色的石灰乳；一台搅拌机架在池上 */
function Slaker({ milk }: { milk: number }) {
  const S = MGL.slake
  const g = useMemo(() => mergeParts([
    box(S.x, 0, S.z - S.d / 2, S.w, S.h, 0.25, '#b3afa6'), box(S.x, 0, S.z + S.d / 2, S.w, S.h, 0.25, '#b3afa6'),
    box(S.x - S.w / 2, 0, S.z, 0.25, S.h, S.d, '#b3afa6'), box(S.x + S.w / 2, 0, S.z, 0.25, S.h, S.d, '#b3afa6'),
    box(S.x, S.h, S.z, 0.3, 0.3, S.d + 0.6, '#5c6670'), box(S.x, S.h + 0.3, S.z, 0.8, 0.7, 0.8, '#3e6b8c'),
  ]), [S])
  return <group>
    <mesh geometry={g} castShadow receiveShadow><Painted rough={0.85} metal={0.05} /></mesh>
    <mesh position={[S.x, S.h * (0.55 + 0.25 * milk), S.z]} rotation-x={-Math.PI / 2}><planeGeometry args={[S.w - 0.3, S.d - 0.3]} /><meshStandardMaterial color="#f1efe8" roughness={0.5} /></mesh>
  </group>
}

/** 沉淀池：圆形的混凝土浅池，朝镜头剖开；中间一根转轴带着刮泥耙。turb 0–1 池水浑到什么程度，mud 0–1 池底的白泥多厚 */
function Pond({ turb, mud }: { turb: number; mud: number }) {
  const P = MGL.pond, hatch = useMemo(() => rep(hatchTex(), 6, 2), [])
  const g = useMemo(() => {
    const wall: RY[] = [[P.r - 0.3, -0.2], [P.r + 0.1, -0.2], [P.r + 0.1, P.h], [P.r - 0.3, P.h]]
    const floor: RY[] = [[0, -0.6], [P.r - 0.3, -0.25], [P.r - 0.3, -0.05], [0, -0.4]]
    return { wall: latheArc(wall, 0, Math.PI, { segs: 64 }), floor: latheArc(floor, 0, Math.PI, { segs: 64 }), bridge: mergeParts([box(0, P.h + 0.4, -P.r / 2, 0.7, 0.3, P.r + 0.4, '#5c6670'), box(0, P.h + 0.7, -P.r / 2, 0.06, 1.1, P.r + 0.4, '#d9a51c')]) }
  }, [P])
  const arm = useRef<THREE.Group>(null)
  useFrame((_, d) => { if (arm.current) arm.current.rotation.y += Math.min(d, 1 / 30) * 0.08 })
  const water = mix('#5d8f9d', '#c9cfca', turb)
  const mudH = 0.06 + 0.45 * mud
  return <group position={[P.x, 0, P.z]}>
    <mesh geometry={g.wall} castShadow receiveShadow><meshStandardMaterial attach="material-0" color="#b8b4aa" roughness={0.9} /><meshStandardMaterial attach="material-1" map={hatch} color="#c8c4ba" side={THREE.DoubleSide} /></mesh>
    <mesh geometry={g.floor} receiveShadow><meshStandardMaterial attach="material-0" color="#a39f95" roughness={0.9} /><meshStandardMaterial attach="material-1" map={hatch} side={THREE.DoubleSide} /></mesh>
    <LiquidLayer r={P.r - 0.32} ya={-0.35 + mudH} yb={P.h - 0.35} color={water} opacity={0.55 + 0.3 * turb} />
    {mud > 0.01 && <LiquidLayer r={P.r - 0.32} ya={-0.38} yb={-0.35 + mudH} color="#f2f0ea" opacity={1} />}
    <mesh position-y={P.h * 0.5} castShadow><cylinderGeometry args={[0.18, 0.18, P.h + 0.8, 16]} /><Metal kind="steel" grain="turned" /></mesh>
    <group ref={arm}>
      <mesh position={[0, -0.05, -P.r / 2 + 0.2]} castShadow><boxGeometry args={[0.16, 0.2, P.r - 0.6]} /><Metal kind="steel" grain="brushed" /></mesh>
      {Array.from({ length: 8 }, (_, i) => <mesh key={i} position={[0.1, -0.25, -0.6 - i * 0.75]} rotation-y={0.5}><boxGeometry args={[0.05, 0.3, 0.5]} /><Metal kind="steel" /></mesh>)}
    </group>
    <mesh geometry={g.bridge} castShadow><Painted rough={0.6} metal={0.3} /></mesh>
    <mesh position={[0, P.h + 1.3, 0]} castShadow><boxGeometry args={[0.9, 0.8, 0.9]} /><Paint color="#3e6b8c" /></mesh>
  </group>
}

/** 转鼓真空过滤机：半浸在槽里的转鼓，表面挂一层白色滤饼，刮刀把滤饼刮到下面的输送带上；cake 0–1 */
function DrumFilter({ cake, run }: { cake: number; run: boolean }) {
  const F = MGL.filter, drum = useRef<THREE.Group>(null)
  useFrame((_, d) => { if (run && drum.current) drum.current.rotation.z -= Math.min(d, 1 / 30) * 0.5 })
  const g = useMemo(() => ({ trough: latheArc([[0, -0.1], [1.4, -0.1], [1.4, 0], [0, 0]], 0, Math.PI, { segs: 32 }), frame: mergeParts([box(0, 0, -1.4, 3.6, 2.3, 0.2, '#5c6670'), box(0, 0, 1.4, 3.6, 2.3, 0.2, '#5c6670'), box(1.9, 0, 0, 0.8, 0.9, 1.0, '#3e6b8c')]) }), [])
  return <group position={[F.x, 0, F.z]}>
    <mesh geometry={g.frame} castShadow receiveShadow><Painted rough={0.6} metal={0.3} /></mesh>
    {/* 料槽：半圆形 */}
    <mesh position={[0, 1.2, 0]} rotation-x={Math.PI / 2} castShadow><cylinderGeometry args={[1.35, 1.35, 2.6, 32, 1, true, Math.PI / 2, Math.PI]} /><meshStandardMaterial color="#8d989e" metalness={0.4} roughness={0.5} side={THREE.DoubleSide} /></mesh>
    <mesh position={[0, 0.85, 0]} rotation-x={-Math.PI / 2}><planeGeometry args={[2.4, 2.5]} /><meshStandardMaterial color={mix('#a9b4b4', '#ece9e1', cake)} roughness={0.6} /></mesh>
    <group ref={drum} position={[0, 1.4, 0]}>
      <mesh rotation-x={Math.PI / 2} castShadow><cylinderGeometry args={[1.1, 1.1, 2.4, 40]} /><meshStandardMaterial color={mix('#7d878d', '#f2f0ea', cake)} roughness={0.85} /></mesh>
      {Array.from({ length: 16 }, (_, i) => <mesh key={i} rotation-z={i / 16 * Math.PI * 2} position={[0, 0, 0]}><boxGeometry args={[2.25, 0.03, 2.42]} /><meshStandardMaterial color="#5d666c" roughness={0.6} /></mesh>)}
    </group>
    {[-1, 1].map(s => <mesh key={s} position={[0, 1.4, s * 1.25]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.2, 0.2, 0.2, 20]} /><Metal kind="steel" grain="turned" /></mesh>)}
  </group>
}

/** 一块镁锭：梯形截面的银白色金属块 */
const ingotGeo = (() => { const s = new THREE.Shape([new THREE.Vector2(-0.36, 0), new THREE.Vector2(0.36, 0), new THREE.Vector2(0.3, 0.12), new THREE.Vector2(-0.3, 0.12)]); const g = new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 2 }); g.translate(0, 0, -0.08); return g })()

/** 镁电解槽：钢壳、耐火砖内衬，上面有盖和集气罩；朝镜头剖开。熔融的氯化镁发着橙光，一侧浮起一层银亮的液态镁，另一侧冒出黄绿色的氯气 */
function MgCell({ k }: { k: number }) {
  const C = MGL.cell, brick = useMemo(() => rep(brickTex(), 3, 1), [])
  const bubbles = useRef<THREE.InstancedMesh>(null), o = useMemo(() => new THREE.Object3D(), []), seeds = useMemo(() => { const f = rng(5); return Array.from({ length: 30 }, () => ({ x: C.w * 0.12 + f() * C.w * 0.3, z: -f() * C.d * 0.4, u: f(), v: 0.4 + f() * 0.4 })) }, [C])
  useFrame((_, d) => {
    const m = bubbles.current; if (!m) return
    m.visible = k > 0.02 && k < 1; if (!m.visible) return
    seeds.forEach((p, i) => { p.u = (p.u + Math.min(d, 1 / 30) * p.v) % 1; o.position.set(p.x, 0.5 + p.u * (C.h - 0.8), p.z); o.scale.setScalar(0.06 + 0.06 * p.u); o.updateMatrix(); m.setMatrixAt(i, o.matrix) })
    m.instanceMatrix.needsUpdate = true
  })
  const T = 0.3, inner = { w: C.w - 2 * T, d: C.d - 2 * T }
  return <group position={[C.x, 0, C.z]}>
    {/* 底座、钢壳（后壁、两端、底），剖开的一面朝镜头 */}
    <mesh position={[0, 0.2, 0]} receiveShadow castShadow><boxGeometry args={[C.w + 0.6, 0.4, C.d + 0.6]} /><meshStandardMaterial color="#9c988f" roughness={0.9} /></mesh>
    <mesh position={[0, 0.4 + C.h / 2, -C.d / 2 + T / 2]} castShadow receiveShadow><boxGeometry args={[C.w, C.h, T]} /><meshStandardMaterial map={brick} color="#c2a688" roughness={0.9} /></mesh>
    {[-1, 1].map(s => <mesh key={s} position={[s * (C.w / 2 - T / 2), 0.4 + C.h / 2, 0]} castShadow receiveShadow><boxGeometry args={[T, C.h, C.d]} /><meshStandardMaterial map={brick} color="#c2a688" roughness={0.9} /></mesh>)}
    <mesh position={[0, 0.4 + T / 2, 0]} receiveShadow><boxGeometry args={[C.w, T, C.d]} /><meshStandardMaterial map={brick} color="#b49a7e" roughness={0.9} /></mesh>
    <mesh position={[0, 0.4 + C.h / 2, -C.d / 2 - 0.03]} castShadow><boxGeometry args={[C.w + 0.06, C.h + 0.06, 0.06]} /><Paint color="#5d666c" /></mesh>
    {/* 熔盐：发着暗橙色的光 */}
    <mesh position={[0, 0.4 + T + (C.h - 0.9) / 2, -T / 2]} renderOrder={3}><boxGeometry args={[inner.w, C.h - 0.9, inner.d - T]} /><meshStandardMaterial color="#c8541c" emissive="#ff6a1e" emissiveIntensity={0.25 + 0.9 * k} roughness={0.4} transparent opacity={0.88} /></mesh>
    {/* 液态镁：浮在阴极一侧的熔盐面上 */}
    {k > 0.05 && <mesh position={[-inner.w * 0.26, 0.4 + C.h - 0.62, -T / 2]}><boxGeometry args={[inner.w * 0.42, 0.06 + 0.12 * k, inner.d - T]} /><Metal kind="aluminum" rough={0.12} /></mesh>}
    {/* 阳极（石墨板）和阴极（钢板）、中间的隔板 */}
    {[0.18, 0.34].map(x => <mesh key={x} position={[C.w * x, 0.4 + C.h / 2 + 0.3, -C.d * 0.18]} castShadow><boxGeometry args={[0.16, C.h + 0.4, C.d * 0.5]} /><meshStandardMaterial color="#2c2e31" roughness={0.55} metalness={0.4} /></mesh>)}
    {[-0.36, -0.18].map(x => <mesh key={x} position={[C.w * x, 0.4 + C.h / 2, -C.d * 0.18]} castShadow><boxGeometry args={[0.08, C.h - 0.4, C.d * 0.5]} /><Metal kind="steel" grain="brushed" /></mesh>)}
    <mesh position={[C.w * 0.04, 0.4 + C.h * 0.7, -C.d * 0.18]}><boxGeometry args={[0.1, C.h * 0.6, C.d * 0.5]} /><meshStandardMaterial color="#d9c9b0" roughness={0.9} /></mesh>
    <instancedMesh ref={bubbles} args={[undefined, undefined, seeds.length]} frustumCulled={false} renderOrder={6}><sphereGeometry args={[1, 10, 8]} /><meshBasicMaterial color="#c4d33a" transparent opacity={0.85} toneMapped={false} depthWrite={false} /></instancedMesh>
    {/* 阳极一侧上面的集气罩 */}
    <mesh position={[C.w * 0.26, 0.4 + C.h + 0.4, -C.d * 0.18]} castShadow><boxGeometry args={[C.w * 0.42, 0.8, C.d * 0.62]} /><Paint color="#7c8388" /></mesh>
    <mesh position={[C.w * 0.26, 0.4 + C.h + 0.85, -C.d * 0.18]} castShadow><boxGeometry args={[C.w * 0.46, 0.1, C.d * 0.66]} /><Paint color="#6a7176" /></mesh>
    <pointLight position={[0, C.h + 0.4, 1.4]} color="#ff8a3c" intensity={3 + 16 * k} distance={6} decay={1.6} />
  </group>
}

/** 盐酸合成炉：立着的圆筒炉，底部一只灯头，炉身一只圆视镜；lit 时视镜里有一朵苍白色的火焰 */
function HclFurnace({ lit }: { lit: number }) {
  const H = MGL.hcl, skin = usePaint('#c7ccd0', 71)
  const g = useMemo(() => ({ body: lathe([[0, 0.5], ...headPts(H.r, 0.9, 0.4, -1).reverse().slice(1), ...headPts(H.r, H.h, 0.4, 1)]), legs: mergeParts([0, 1, 2, 3].map(i => { const a = (i + 0.5) / 4 * Math.PI * 2; return box(Math.cos(a) * (H.r - 0.1), 0, Math.sin(a) * (H.r - 0.1), 0.14, 1.0, 0.14, '#6f777c') })), ring: disc(0.34, 0.12, { hole: 0.2 }) }), [H])
  return <group position={[H.x, 0, H.z]}>
    <mesh geometry={g.legs} castShadow><Painted rough={0.6} metal={0.3} /></mesh>
    <mesh geometry={g.body} castShadow receiveShadow><meshStandardMaterial {...skin} /></mesh>
    <group position={[0, 2.2, H.r - 0.02]} rotation-x={Math.PI / 2}>
      <mesh geometry={g.ring} castShadow><Metal kind="stainless" grain="turned" /></mesh>
    </group>
    <mesh position={[0, 2.2, H.r + 0.1]}><circleGeometry args={[0.2, 32]} /><meshStandardMaterial color="#141a1e" roughness={0.1} metalness={0.2} /></mesh>
    <Flame at={[0, 2.02, H.r + 0.11]} w={0.14} h={0.34} kind="furnace" level={lit} light={lit > 0 ? 1.2 : 0} lightColor="#dfe6ff" />
    <mesh position={[0, 0.6, 0]} castShadow><cylinderGeometry args={[0.16, 0.2, 0.5, 16]} /><Metal kind="steel" grain="cast" /></mesh>
  </group>
}

/** 整个提镁工段 */
export function MagnesiumLine({ mg = 0, cut = false }: { mg?: number; cut?: boolean }) {
  const a = kk(mg, 0), b = kk(mg, 1), c = kk(mg, 2)
  const dryBrick = useMemo(() => rep(brickTex(), 2, 2), [])
  const D = MGL.dry, I = MGL.ingot
  const disCol = mg < 1 ? '#d9dfe0' : b < 0.45 ? mix('#d9dfe0', '#ece9e1', b / 0.45) : mix('#ece9e1', '#cfe3e6', (b - 0.45) / 0.55)
  const nIngot = mg >= 3 ? 12 : Math.floor(12 * Math.max(0, c - 0.4) / 0.6)
  return <group>
    <ShellPile on={a > 0 && a < 1} />
    <Kiln hot={mg > 0 ? 0.6 + 0.4 * Math.min(1, a * 3) : 0.35} />
    <Slaker milk={1} />
    <Pond turb={mg < 1 ? Math.min(1, a * 1.6) * (1 - Math.max(0, a - 0.6) * 1.6) : 0.15} mud={mg < 1 ? Math.max(0, (a - 0.35) / 0.65) : 1} />
    <DrumFilter cake={mg < 1 ? 0 : b < 0.6 ? 1 : 1 - (b - 0.6) / 0.4} run={b > 0 && b < 1} />
    {/* 溶解槽：剖开，里面的白色滤饼遇盐酸化成澄清的溶液 */}
    <Tank at={[MGL.dis.x, 0, MGL.dis.z]} r={MGL.dis.r} h={MGL.dis.h} cut={cut} color="#d6d9d4">
      <LiquidLayer r={MGL.dis.r - 0.06} ya={0.05} yb={MGL.dis.h * 0.7} color={disCol} opacity={0.82} />
    </Tank>
    {/* 脱水炉：砖砌的方炉，炉门里透出红光 */}
    <group position={[D.x, 0, D.z]}>
      <RoundedBox args={[D.w, D.h, D.d]} radius={0.08} position-y={D.h / 2} castShadow receiveShadow><meshStandardMaterial map={dryBrick} color="#b99e86" roughness={0.92} /></RoundedBox>
      {[-1, 0, 1].map(s => <mesh key={s} position={[s * D.w * 0.38, D.h / 2, D.d / 2 + 0.06]} castShadow><boxGeometry args={[0.16, D.h + 0.1, 0.12]} /><Metal kind="iron" grain="cast" /></mesh>)}
      <mesh position={[0, 1.1, D.d / 2 + 0.07]}><planeGeometry args={[1.2, 0.7]} /><meshStandardMaterial color="#2a1a12" emissive="#ff6a1e" emissiveIntensity={0.3 + 1.6 * c} roughness={1} /></mesh>
      <mesh position={[0, D.h + 1.5, -0.5]} castShadow><cylinderGeometry args={[0.35, 0.4, 3, 20]} /><meshStandardMaterial color="#8f8a80" roughness={0.9} /></mesh>
    </group>
    <MgCell k={mg < 2 ? 0 : c} />
    {/* 镁锭：一垛银白色的锭子，越出越多 */}
    <group position={[I.x, 0, I.z]}>
      <mesh position-y={0.1} receiveShadow castShadow><boxGeometry args={[2.2, 0.2, 1.4]} /><meshStandardMaterial color="#8a6a44" roughness={0.8} /></mesh>
      {Array.from({ length: nIngot }, (_, i) => { const L = Math.floor(i / 4), j = i % 4; return <mesh key={i} geometry={ingotGeo} position={[-0.6 + (j % 2) * 1.2 * (L % 2 ? 0.5 : 1) + (L % 2 ? 0.3 : 0), 0.2 + L * 0.14, -0.3 + Math.floor(j / 2) * 0.6]} rotation-y={L % 2 ? Math.PI / 2 : 0} castShadow><Metal kind="aluminum" grain="cast" rough={0.3} /></mesh> })}
    </group>
    <HclFurnace lit={c > 0.5 ? 1 : 0} />
    {/* 管道 */}
    <Pipe pts={MG_PIPE.milk} r={0.14} color="#d8d4c8" />
    <Pipe pts={MG_PIPE.sea} r={0.3} color="#5d8f9d" />
    <Pipe pts={MG_PIPE.mud} r={0.16} color="#b8b4aa" />
    <Pipe pts={MG_PIPE.sol} r={0.1} color="#8fb0b8" />
    <Pipe pts={MG_PIPE.melt} r={0.12} color="#8a6a50" />
    <Pipe pts={MG_PIPE.cl2} r={0.16} color="#b9b06a" />
    <Pipe pts={MG_PIPE.hcl} r={0.14} color="#c97a6a" />
    <Pipe pts={MG_PIPE.h2} r={0.1} color="#6f98bd" />
    {/* 物流：石灰乳进沉淀池、白泥去过滤、氯气回合成炉、氯化氢回溶解槽 */}
    <FlowDots pts={MG_PIPE.milk} on={a > 0.05 && a < 0.9} color="#ffffff" r={0.12} />
    <FlowDots pts={MG_PIPE.mud} on={b > 0.02 && b < 0.5} color="#f2f0ea" r={0.13} />
    <FlowDots pts={MG_PIPE.cl2} on={c > 0.45} color="#d8e64a" r={0.16} speed={4} />
    <FlowDots pts={MG_PIPE.hcl} on={c > 0.7} color="#ff9a8a" r={0.15} speed={4} />
  </group>
}
