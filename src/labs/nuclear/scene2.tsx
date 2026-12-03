// 第 2 课的器材：一整面墙的核素图（横轴中子数，纵轴质子数，一格一种核），墙前的矿石展柜，和放大了的原子核模型。房间坐标，按米。
import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Metal } from '@/lab-kit'
import { useRun } from './fx'
import { clamp01, ease, merge, rng, type V3 } from './geo'
import { FONT, canvas, glowTex, makeSign, tex } from './mats'
import { Electron, Nucleons, pack, protons } from './nucleus'
import { CHAIN, URANIUM_CHAIN, symOf, type Nuc } from './physics'

export const CELL = 0.19
const N0 = 121, N1 = 150, Z0 = 80, Z1 = 93, Y0 = 0.76
/** 一种核在墙上哪一格（格子中心） */
export const cellAt = (n: Nuc, z = 0.06): V3 => [(n.a - n.z - (N0 + N1) / 2) * CELL, Y0 + (n.z - Z0 + 0.5) * CELL, z]
/** 图上画出来的格子：每种元素画到哪个中子数为止；稳定的核用深色 */
const MAXN: Record<number, number> = { 80: 134, 81: 134, 82: 136, 83: 138, 84: 140, 85: 142, 86: 143, 87: 144, 88: 145, 89: 146, 90: 147, 91: 147, 92: 149, 93: 150 }
const MINN: Record<number, number> = { 82: 122, 83: 123, 84: 123, 85: 125, 86: 128, 87: 130, 88: 132, 89: 134, 90: 136, 91: 137, 92: 138, 93: 141 }
const STABLE = new Set(['80:202', '80:204', '81:203', '81:205', '82:204', '82:206', '82:207', '82:208'])
const OLD = '#f0a63a'
export const A_COLOR = '#ffb02e', B_COLOR = '#5cb8ff'

/** 整面墙的格子：每格一块带厚度的小瓷片，面上印着元素符号和质量数 */
function Tiles() {
  const { geo, map } = useMemo(() => {
    const S = 96, W = (N1 - N0 + 1) * S, H = (Z1 - Z0 + 1) * S, [c, g] = canvas(W, H), gs: THREE.BufferGeometry[] = []
    g.fillStyle = '#1b2227'; g.fillRect(0, 0, W, H); g.textAlign = 'center'
    for (let z = Z0; z <= Z1; z++) for (let n = Math.max(N0, MINN[z] ?? N0); n <= MAXN[z]; n++) {
      const st = STABLE.has(`${z}:${z + n}`), px = (n - N0) * S, py = (Z1 - z) * S, even = z % 2 === 0
      const q = g.createLinearGradient(px, py, px, py + S); q.addColorStop(0, st ? '#0c1013' : even ? '#526675' : '#485b69'); q.addColorStop(1, st ? '#080b0d' : even ? '#465967' : '#3e505d'); g.fillStyle = q; g.fillRect(px, py, S, S)
      g.fillStyle = st ? '#ffffff' : '#dfe9ee'; g.font = `600 36px Georgia, serif`; g.fillText(symOf(z), px + S / 2, py + 48); g.font = `500 24px ${FONT}`; g.fillStyle = st ? '#b9c6cc' : '#a9bac4'; g.fillText(String(z + n), px + S / 2, py + 78)
      if (st) { g.strokeStyle = '#c9d4d9'; g.lineWidth = 3; g.strokeRect(px + 5, py + 5, S - 10, S - 10) }
      const b = new THREE.BoxGeometry(CELL - 0.012, CELL - 0.012, 0.03), p = cellAt({ z, a: z + n }, 0.045), uv = b.attributes.uv
      for (let i = 0; i < uv.count; i++) { const f = Math.floor(i / 4) === 4, u = f ? uv.getX(i) : 0.06, v = f ? uv.getY(i) : 0.06; uv.setXY(i, (n - N0 + u) / (N1 - N0 + 1), (z - Z0 + v) / (Z1 - Z0 + 1)) }
      b.translate(...p); gs.push(b)
    }
    return { geo: merge(gs), map: tex(c) }
  }, [])
  return <mesh geometry={geo} castShadow receiveShadow><meshStandardMaterial map={map} roughness={0.5} emissive="#ffffff" emissiveMap={map} emissiveIntensity={0.55} /></mesh>
}
/** 墙的底板：深色板，左边和下边写刻度和轴名 */
function Board() {
  const w = (N1 - N0 + 1) * CELL + 0.5, h = (Z1 - Z0 + 1) * CELL + 0.42
  const t = useMemo(() => {
    const k = 260, [c, g] = canvas(Math.round(w * k), Math.round(h * k)); g.fillStyle = '#11161a'; g.fillRect(0, 0, c.width, c.height)
    const X = (x: number) => (x + w / 2) * k, Y = (y: number) => c.height - (y - Y0 + 0.28) * k
    g.strokeStyle = 'rgba(160,185,200,0.08)'; g.lineWidth = 1; for (let n = N0; n <= N1 + 1; n++) { const x = X((n - 0.5 - (N0 + N1) / 2) * CELL); g.beginPath(); g.moveTo(x, Y(Y0)); g.lineTo(x, Y(Y0 + (Z1 - Z0 + 1) * CELL)); g.stroke() } for (let z = Z0; z <= Z1 + 1; z++) { const y = Y(Y0 + (z - Z0) * CELL); g.beginPath(); g.moveTo(X(-w / 2 + 0.25), y); g.lineTo(X(w / 2 - 0.25), y); g.stroke() }
    g.fillStyle = '#c3d0d7'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `500 21px ${FONT}`
    for (let n = 125; n <= N1; n += 5) g.fillText(String(n), X((n - (N0 + N1) / 2) * CELL), Y(Y0 - 0.06)); for (let z = Z0; z <= Z1; z += 2) g.fillText(String(z), X(-w / 2 + 0.17), Y(Y0 + (z - Z0 + 0.5) * CELL))
    g.font = `600 27px ${FONT}`; g.fillStyle = '#8fe3d3'; g.fillText('中子数 →', X(0.1), Y(Y0 - 0.18)); g.save(); g.translate(X(-w / 2 + 0.07), Y(Y0 + 1.33)); g.rotate(-Math.PI / 2); g.fillText('质子数（电荷数） →', 0, 0); g.restore()
    g.font = `500 22px ${FONT}`; g.fillStyle = '#8fa2ad'; g.textAlign = 'left'; g.fillText('只画出铀-238 衰变链附近的核', X(-w / 2 + 0.4), Y(Y0 + 0.04 + (Z1 - Z0 + 1) * CELL)); return tex(c)
  }, [w, h])
  const cy = Y0 - 0.28 + h / 2
  return <group position-y={cy}>
    <RoundedBox args={[w + 0.12, h + 0.12, 0.06]} radius={0.02} position-z={-0.005} castShadow receiveShadow><meshPhysicalMaterial color="#2c353b" roughness={0.35} metalness={0.5} /></RoundedBox>
    <mesh position-z={0.027}><planeGeometry args={[w, h]} /><meshStandardMaterial map={t} emissive="#ffffff" emissiveMap={t} emissiveIntensity={0.6} roughness={0.6} /></mesh>
  </group>
}
/** 走过的路：一段段箭头，α 橙色、β 蓝色 */
function Path({ step, onPick }: { step: number; onPick: (i: number) => void }) {
  const segs = useMemo(() => URANIUM_CHAIN.map((k, i) => {
    const a = new THREE.Vector3(...cellAt(CHAIN[i], 0.12)), b = new THREE.Vector3(...cellAt(CHAIN[i + 1], 0.12)), d = b.clone().sub(a), L = d.length(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())
    return { k, q, mid: a.clone().add(b).multiplyScalar(0.5), tip: b.clone().addScaledVector(d, -0.05), L }
  }), [])
  return <>
    {segs.slice(0, step).map((s, i) => <group key={i}>
      <mesh position={s.mid} quaternion={s.q}><cylinderGeometry args={[0.011, 0.011, s.L - 0.1, 10]} /><meshBasicMaterial color={s.k === 'alpha' ? A_COLOR : B_COLOR} toneMapped={false} /></mesh>
      <mesh position={s.tip} quaternion={s.q}><coneGeometry args={[0.032, 0.07, 16]} /><meshBasicMaterial color={s.k === 'alpha' ? A_COLOR : B_COLOR} toneMapped={false} /></mesh>
    </group>)}
    {CHAIN.slice(0, step + 1).map((n, i) => <mesh key={i} position={cellAt(n, 0.07)} onClick={e => { e.stopPropagation(); onPick(i) }}><boxGeometry args={[CELL, CELL, 0.05]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>)}
  </>
}
/** 亮着的那一格：往前凸出来的一块，跟着衰变跳到下一格 */
function Lit({ n, color }: { n: Nuc; color: string }) {
  const ref = useRef<THREE.Group>(null), to = useMemo(() => new THREE.Vector3(...cellAt(n, 0.085)), [n]), gl = useMemo(glowTex, [])
  const t = useMemo(() => { const [c, g] = canvas(192, 192); g.fillStyle = color; g.fillRect(0, 0, 192, 192); g.fillStyle = '#10151a'; g.textAlign = 'center'; g.font = '700 84px Georgia, serif'; g.fillText(symOf(n.z), 96, 100); g.font = `700 50px ${FONT}`; g.fillText(String(n.a), 96, 164); return tex(c) }, [n, color])
  useFrame((_, dt) => { ref.current?.position.lerp(to, 1 - Math.exp(-Math.min(dt, 1 / 30) / 0.12)) })
  return <group ref={ref} position={to}>
    <RoundedBox args={[CELL + 0.02, CELL + 0.02, 0.05]} radius={0.01} castShadow><meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.4} roughness={0.5} /></RoundedBox>
    <mesh position-z={0.0262}><planeGeometry args={[CELL, CELL]} /><meshBasicMaterial map={t} toneMapped={false} /></mesh>
    <mesh position-z={-0.02}><planeGeometry args={[CELL * 3, CELL * 3]} /><meshBasicMaterial map={gl} color={color} transparent opacity={0.5} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh>
  </group>
}

/** 每一步里哪些核子还在、谁是质子、放出来的是哪几个：放出的总挑朝镜头这一侧靠外的 */
const HIST = (() => {
  let memo: { alive: boolean[]; isP: boolean[]; out: number[] }[] | null = null
  return () => {
    if (memo) return memo
    const { pts } = pack(238), isP = protons(238, 92), alive = pts.map(() => true), order = pts.map((p, i) => ({ i, k: p.length() + p.z * 0.5 - p.x * 0.4 })).sort((a, b) => b.k - a.k).map(o => o.i), h: { alive: boolean[]; isP: boolean[]; out: number[] }[] = []
    for (const k of [...URANIUM_CHAIN, null]) {
      const take = (p: boolean, m: number) => order.filter(i => alive[i] && isP[i] === p).slice(0, m), out = k === 'alpha' ? [...take(true, 2), ...take(false, 2)] : k === 'beta' ? take(false, 1) : []
      h.push({ alive: [...alive], isP: [...isP], out }); if (k === 'alpha') out.forEach(i => { alive[i] = false }); if (k === 'beta') isP[out[0]] = true
    }
    return (memo = h)
  }
})()
export const NUC_AT: V3 = [2.42, 1.86, 0.7]
const D = 0.123, QUAD = [[-0.5, 0.5, 0.2], [0.5, -0.5, 0.2], [-0.5, -0.5, -0.2], [0.5, 0.5, -0.2]].map(v => new THREE.Vector3(...v as V3))
/** 放大了的原子核：衰变时放出一个 α 粒子（四个核子一起走）或一个电子（一个中子变成质子） */
function Model({ step, run, dur, onDone }: { step: number; run: number; dur: number; onDone: () => void }) {
  const t = useRun(run, dur, undefined, onDone), h = HIST()[step], kind = URANIUM_CHAIN[step], { pts } = pack(238), e = useRef<THREE.Group>(null), ring = useRef<THREE.Mesh>(null), spin = useRef<THREE.Group>(null)
  const dir = useMemo(() => new THREE.Vector3(-0.86, -0.12, 0.5).normalize(), []), c0 = useMemo(() => { const v = new THREE.Vector3(); if (h.out.length) { h.out.forEach(i => v.add(pts[i])); v.multiplyScalar(1 / h.out.length) } return v }, [h, pts])
  const flipped = useRef(false)
  const isP = h.isP
  useFrame(s => {
    const u = clamp01(t.current / dur), k = clamp01((u - 0.3) / 0.7)
    if (spin.current) spin.current.rotation.set(0.1 * Math.sin(s.clock.elapsedTime * 0.4), 0.16 * Math.sin(s.clock.elapsedTime * 0.31), 0)
    if (e.current) { e.current.visible = kind === 'beta' && t.current >= 0 && k > 0; e.current.position.copy(c0).addScaledVector(dir, 1 + k * 17) }
    if (ring.current) { ring.current.visible = kind === 'beta' && t.current >= 0; ring.current.position.copy(c0).multiplyScalar(1.02); ring.current.scale.setScalar(0.8 + 0.4 * Math.sin(u * 12)); ring.current.lookAt(0, 2, 40) }
    flipped.current = u > 0.3
  })
  return <group position={NUC_AT}>
    <group scale={D} ref={spin}>
      <Nucleons isP={isP} shadow place={(i, v, time) => {
        const u = t.current < 0 ? 0 : clamp01(t.current / dur), shake = u > 0 && u < 0.32 ? 0.05 : 0.012
        v.copy(pts[i]); v.x += Math.sin(time * 31 + i * 7) * shake; v.y += Math.cos(time * 27 + i * 3) * shake
        if (!h.alive[i]) return 0.0001
        const q = kind === 'alpha' ? h.out.indexOf(i) : -1
        if (q >= 0) { const a = ease(u / 0.3), k = ease((u - 0.3) / 0.7); v.lerp(QUAD[q].clone().multiplyScalar(0.95).add(c0).addScaledVector(dir, 1.6), a).addScaledVector(dir, k * 15); return 1 + 0.25 * a }
      }} />
      <group ref={e} visible={false}><Electron d={1.5} /></group>
      <mesh ref={ring} visible={false}><torusGeometry args={[0.75, 0.09, 12, 32]} /><meshBasicMaterial color="#ffe9a8" toneMapped={false} /></mesh>
    </group>
  </group>
}
/** 铀矿石标本：黑褐色的沥青铀矿，表面有黄色的次生矿物；玻璃展柜、金属底座 */
function Ore() {
  const g = useMemo(() => {
    const q = new THREE.IcosahedronGeometry(0.13, 24), p = q.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color(), v = new THREE.Vector3(), r = rng(3), cuts = Array.from({ length: 13 }, () => ({ n: new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), d: 0.085 + r() * 0.035 }))
    const f = (x: number, y: number, z: number) => Math.sin(x * 41 + 1) * Math.sin(y * 37 + z * 23) + 0.5 * Math.sin(x * 97 + z * 71) * Math.sin(y * 89 + 2) + 0.3 * Math.sin(x * 211 + y * 173) * Math.sin(z * 199)
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); for (const k of cuts) { const o = v.dot(k.n) - k.d; if (o > 0) v.addScaledVector(k.n, -o * 0.92) }
      const n = f(v.x, v.y, v.z); v.multiplyScalar(1 + n * 0.03); v.y *= 0.86; p.setXYZ(i, v.x * 1.15, v.y, v.z)
      const yel = clamp01((f(v.x * 0.6 + 3, v.y * 0.6, v.z * 0.6) - 0.35) * 3); c.set('#2a2522').lerp(new THREE.Color('#5d5247'), clamp01(n * 0.5 + 0.4)).lerp(new THREE.Color('#d6b92e'), yel); col.set([c.r, c.g, c.b], i * 3)
    }
    q.setAttribute('color', new THREE.BufferAttribute(col, 3)); q.computeVertexNormals(); return q
  }, [])
  const sign = useMemo(() => makeSign(['铀矿石', '里面总伴生着镭、氡和铅'], '#e8ecee', '#1c262d', 512, 170), [])
  return <group position={[2.42, 0, 1.0]}>
    <RoundedBox args={[0.62, 0.78, 0.5]} radius={0.015} position-y={0.39} castShadow receiveShadow><meshPhysicalMaterial color="#39444b" roughness={0.45} clearcoat={0.4} /></RoundedBox>
    <mesh position={[0, 0.62, 0.252]}><planeGeometry args={[0.46, 0.153]} /><meshStandardMaterial map={sign} roughness={0.5} /></mesh>
    <mesh position-y={0.8} receiveShadow><boxGeometry args={[0.56, 0.04, 0.44]} /><meshStandardMaterial color="#c9ccc8" roughness={0.8} /></mesh>
    <mesh geometry={g} position={[0, 0.925, 0]} rotation={[0.2, 0.7, 0]} castShadow><meshStandardMaterial vertexColors roughness={0.75} metalness={0.15} /></mesh>
    <RoundedBox args={[0.58, 0.36, 0.46]} radius={0.008} position-y={1.0} renderOrder={9}><meshPhysicalMaterial color="#d5e6ea" transparent opacity={0.12} roughness={0.03} clearcoat={1} envMapIntensity={2.2} depthWrite={false} /></RoundedBox>
    {[-1, 1].flatMap(x => [-1, 1].map(z => <mesh key={`${x}${z}`} position={[x * 0.286, 1.0, z * 0.226]}><boxGeometry args={[0.012, 0.36, 0.012]} /><Metal kind="aluminum" /></mesh>))}
    {/* 从矿石引到上面的放大模型 */}
    <mesh position={[0, 1.36, -0.2]} rotation-x={-0.62}><cylinderGeometry args={[0.003, 0.003, 0.5, 6]} /><meshBasicMaterial color="#cfe0e8" transparent opacity={0.7} /></mesh>
  </group>
}

export default function Scene2({ step, run, dur, onDone, onPick }: { step: number; run: number; dur: number; onDone: () => void; onPick: (i: number) => void }) {
  const dim = useRef<THREE.Group>(null)
  useLayoutEffect(() => { dim.current?.updateMatrixWorld() }, [])
  return <group ref={dim}>
    <Board /><Tiles /><Path step={step} onPick={onPick} />
    {CHAIN.slice(0, step).map((n, i) => <mesh key={i} position={cellAt(n, 0.063)}><ringGeometry args={[CELL * 0.6, CELL * 0.66, 4, 1, Math.PI / 4]} /><meshBasicMaterial color={OLD} toneMapped={false} /></mesh>)}
    <Lit n={CHAIN[step]} color={step === CHAIN.length - 1 ? '#7dffb0' : '#ffe27a'} />
    <Model step={step} run={run} dur={dur} onDone={onDone} /><Ore />
  </group>
}
