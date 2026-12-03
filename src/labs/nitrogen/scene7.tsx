// 氮的旅程 · 第 7 课的画面：人工湿地的剖面（水、根区、黑色的淤泥、曝气管），和淤泥里反硝化细菌的放大窗。
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Led, Painted, mergeParts, type Label } from '@/lab-kit'
import { lerp, rng, seg, type V3 } from './kit'
import { C, Dots, Germ, Lens, Mol } from './lens'
import { Country, Scatter, SoilFace, Turf, Water, soilFace, type Band } from './land'
import { CATTAILS, REEDS, TUFTS, fibrousRoot } from './crops'
import { useLazy } from './job'
import { box, cyl, pipeGeo } from './steel'
import { warnSign } from './mats'
import { At, Spot } from './stage'
import { INFLOW, wetland } from './physics'

const MUD = -1.0, DEEP = -4.3, XI = -5.6, XO = 5.7                  // 泥面、淤泥底、进水堰、出水井
const CLAY: Band[] = [{ to: 0.5, c: '#6b5a40', a: '52,42,28', b: '136,116,84', stones: 0.6 }, { to: 1.3, c: '#7d684a', a: '64,52,34', b: '152,130,94', stones: 1 }]
const PEAT: Band[] = [{ to: 0.2, c: '#6a6356', a: '40,36,30', b: '150,140,118', stones: 0 }, { to: 1.3, c: '#7a7264', a: '48,44,36', b: '160,150,128', stones: 0.25 }]
export function WetGround() {
  const reeds = useLazy('reeds', () => REEDS(), 2), cat = useLazy('cattails', () => CATTAILS(), 2), tufts = useLazy('tufts', () => TUFTS(), 3)
  const { rs, cs, ts } = useMemo(() => {
    const r = rng(77), rs: [number, number, number, number, number][] = [], cs: typeof rs = [], ts: typeof rs = []
    for (let i = 0; i < 620; i++) { const x = XI + 1.0 + r() * (XO - XI - 2.1), z = -0.25 - Math.pow(r(), 0.8) * 11; (z < -1.2 && Math.sin(x * 0.9 + z) > 0.45 ? cs : rs).push([x, MUD, z, 2.7 + r() * 1.1 + (z < -3 ? 0.3 : 0), r() * 6]) }
    for (let i = 0; i < 260; i++) { const s = i % 2 ? 1 : -1; rs.push([s * (9 + r() * 30), -0.1, -9 - r() * 9, 2.6 + r() * 1.3, r() * 6]) }
    for (let i = 0; i < 420; i++) { const left = r() < 0.5; ts.push([left ? XI - 1.6 - r() * 14 : XO + 1.2 + r() * 14, 0.3, -0.3 - r() * 12, 0.6 + r() * 0.8, r() * 6]) }
    return { rs, cs, ts }
  }, [])
  const roots = useLazy('reedroots', () => Array.from({ length: 10 }, (_, i) => ({ x: XI + 1.35 + i * 1.02, g: fibrousRoot(140 + i, 1.5 + (i % 3) * 0.2, 11, 2.3) })), 2)
  const civil = useMemo(() => mergeParts([
    box(XI - 0.25, DEEP, -6, 0.3, -DEEP + 0.15, 12, '#b9b4a8'), box(XI - 0.25, 0.15, -3.5, 0.3, 0.5, 1.9, '#b9b4a8'), box(XI - 0.25, 0.15, -0.35, 0.3, 0.5, 0.75, '#b9b4a8'), box(XI - 2.1, 0.1, -1.65, 3.5, 0.2, 2.6, '#a8a396'),
    box(XO + 0.2, DEEP, -6, 0.28, -DEEP + 0.62, 12, '#b9b4a8'), box(XO + 1.5, DEEP, -0.95, 0.24, -DEEP + 0.62, 1.9, '#b9b4a8'), box(XO + 0.85, DEEP - 0.2, -0.95, 1.56, 0.22, 1.9, '#a8a396'), box(XO + 0.85, 0.62, -0.95, 1.8, 0.1, 2.0, '#77838a'),
  ]), [])
  const clay = useMemo(() => [[XI - 13.4, 26], [XO + 14.62, 26]] as const, [])
  return <>
    <SoilFace id="marsh" bands={CLAY} w={60} d={12} y={DEEP} />
    {clay.map(([x, w], i) => <SoilFace key={i} id="marsh" bands={CLAY} w={w} d={DEEP * -1 + 0.3} x={x} y={0.3} />)}
    <Turf w={26} d={12} x={XI - 13.4} y={0.3} /><Turf w={26} d={12} x={XO + 14.6} y={0.3} /><Turf w={240} d={60} z={-12} y={0.2} tile={6} /><Country s={2.2} seed={9} z0={-60} y={0.1} trees={1} />
    <mesh geometry={civil} castShadow receiveShadow><Painted rough={0.9} metal={0} /></mesh>
    {reeds && [0, 1, 2, 3].map(k => <Scatter key={k} geo={reeds[k]} spots={rs.filter((_, i) => i % 4 === k)} shadow={k < 2} />)}{cat && [0, 1].map(k => <Scatter key={k} geo={cat[k]} spots={cs.filter((_, i) => i % 2 === k)} shadow={false} />)}{tufts && [0, 1, 2].map(k => <Scatter key={k} geo={tufts[k]} spots={ts.filter((_, i) => i % 3 === k)} shadow={false} />)}
    {roots?.map((q, i) => <mesh key={i} geometry={q.g} position={[q.x, MUD, 0.04]}><meshStandardMaterial vertexColors roughness={0.7} color="#d8c8a4" /></mesh>)}
  </>
}
/** 淤泥：缺氧是黑的，通了气慢慢变成褐色 */
function Mud({ air }: { air: number }) {
  const w = XO - XI + 0.15, d = MUD - DEEP, map = useMemo(() => { const t = soilFace('peat', PEAT, w / d, 1.2).clone(); t.needsUpdate = true; return t }, [w, d]), col = `#${new THREE.Color('#57534c').lerp(new THREE.Color('#d7a871'), air).getHexString()}`
  return <><mesh position={[(XI + XO) / 2, MUD - d / 2, 0.012]} receiveShadow><planeGeometry args={[w, d]} /><meshStandardMaterial map={map} bumpMap={map} bumpScale={1.4} color={col} roughness={0.75} envMapIntensity={0.6} /></mesh>
    <mesh rotation-x={-Math.PI / 2} position={[(XI + XO) / 2, MUD, -6]} receiveShadow><planeGeometry args={[w, 12]} /><meshStandardMaterial map={map} color={col} roughness={1} /></mesh></>
}
function Aerator({ air }: { air: number }) {
  const g = useMemo(() => ({ pipe: pipeGeo([[XI + 0.35, DEEP + 0.42, 0.16], [XO - 0.35, DEEP + 0.42, 0.16]], 0.075), up: pipeGeo([[XI + 0.35, 1.35, 0.16], [XI + 0.35, DEEP + 0.42, 0.16]], 0.06), caps: mergeParts(Array.from({ length: 9 }, (_, i) => cyl(XI + 1.2 + i * 1.12, DEEP + 0.47, 0.16, 0.12, 0.1, '#2b3338'))), pump: mergeParts([box(XI + 0.35, 1.3, 0.1, 0.62, 0.42, 0.5, '#2f6fb3'), cyl(XI + 0.35, 1.72, 0.1, 0.16, 0.14, '#22282b')]) }), [])
  return <><mesh geometry={g.pipe} castShadow><meshStandardMaterial color="#c3cbce" roughness={0.4} metalness={0.4} /></mesh><mesh geometry={g.up}><meshStandardMaterial color="#c3cbce" roughness={0.4} metalness={0.4} /></mesh><mesh geometry={g.caps}><Painted rough={0.6} metal={0.1} /></mesh><mesh geometry={g.pump} castShadow><Painted rough={0.45} metal={0.2} /></mesh>
    <Dots n={150} size={0.052} speed={() => 0.42} color={() => '#eef8ff'} order={9} path={(i, u, o) => { const x = XI + 1.2 + (i % 9) * 1.12; o.set(x + Math.sin(u * 9 + i) * 0.1 + ((i * 0.618) % 1 - 0.5) * 0.3 * u, DEEP + 0.6 + u * (-DEEP - 0.6), 0.14); return air > 0.1 && i < 150 * air ? 0.6 + u * 0.8 : 0.0001 }} /></>
}
/** 进水口、出水口各一台硝态氮测定仪 */
function Meter({ x, v, name }: { x: number; v: string; name: string }) {
  const g = useMemo(() => mergeParts([cyl(0, -0.5, 0, 0.05, 2.0, '#b7bec1'), box(0, 1.5, 0, 1.2, 0.74, 0.24, '#e4e7e6'), cyl(0.3, -0.75, 0.12, 0.05, 0.5, '#2b3338')]), []), tag = useMemo(() => warnSign(name), [name]); void tag
  return <group position={[x, 0.2, 0.35]}><mesh geometry={g} castShadow><Painted rough={0.5} metal={0.2} /></mesh><Led text={v} w={0.96} h={0.42} position={[0, 1.88, 0.14]} /></group>
}
/** 水流进来：一道从堰口漫下来的水 */
const Fall = () => { const r = useRef<THREE.Mesh>(null), t = useMemo(() => { const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d')!, q = rng(4); g.fillStyle = 'rgba(180,215,220,0.55)'; g.fillRect(0, 0, 128, 64); for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(255,255,255,${q() * 0.4})`; g.fillRect(q() * 128, q() * 64, 1 + q() * 2, 10 + q() * 26) } const x = new THREE.CanvasTexture(c); x.wrapS = x.wrapT = THREE.RepeatWrapping; return x }, []); useFrame((_, d) => { t.offset.y += d * 1.4 }); return <mesh ref={r} position={[XI - 0.02, 0.1, -1.65]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[1.9, 0.3]} /><meshStandardMaterial map={t} transparent roughness={0.1} side={THREE.DoubleSide} /></mesh> }

/** 放大窗：缺氧时反硝化细菌把硝酸根变成氮气；有氧时它们不干这个活 */
function Germs({ air }: { air: number }) {
  const g = useRef<THREE.Group>(null), bg = useMemo(() => { const t = soilFace('peat', PEAT, 2).clone(); t.repeat.set(0.16, 0.32); t.offset.set(0.3, 0.2); t.needsUpdate = true; return t }, [])
  useFrame(({ clock }) => { const t = clock.elapsedTime * 0.2; g.current?.children.forEach((c, i) => { const u = (t + (i % 3) / 3 + (i > 2 ? 0.5 : 0)) % 1; if (i < 3) { c.position.set(lerp(-0.86, -0.16, air > 0.5 ? u * 2.2 : u), 0.42 - (i % 3) * 0.42 + Math.sin(u * 6) * 0.03, 0.2); c.scale.setScalar(air > 0.5 ? 1 : u > 0.94 ? 0.001 : 1) } else { c.position.set(0.24 + u * 0.12 + (i % 3) * 0.06, lerp(-0.45 + (i % 3) * 0.2, 0.8, u), 0.2); c.scale.setScalar(air > 0.5 ? 0.001 : Math.min(1, u * 9) * (u > 0.95 ? 0.001 : 1)) } }) })
  const on = air > 0.5 ? 0.15 : 1
  return <><mesh position-z={-0.3}><circleGeometry args={[1, 64]} /><meshBasicMaterial map={bg} color={air > 0.5 ? '#c79a66' : '#6b655b'} toneMapped={false} /></mesh>
    {([[0, 0.44, 1.3], [0.06, 0.0, 1.9], [-0.04, -0.46, 1.4], [0.62, -0.5, 0.5], [0.66, 0.1, 2.4]] as const).map((p, i) => <Germ key={i} at={[p[0], p[1], 0.05]} rot={p[2]} s={0.8} color="#7f9fe0" on={on} tail={i % 2 === 0} />)}
    <group ref={g}>{[0, 1, 2].map(i => <group key={i}><Mol kind="NO3" s={0.55} tumble={1} rot={i} halo={C.NO3} /></group>)}{[0, 1, 2].map(i => <group key={`n${i}`}><Mol kind="N2" s={0.64} tumble={1} rot={i} halo={C.N2} /></group>)}</group>
    {air > 0.5 && ([[0.3, 0.5, 0], [-0.4, 0.2, 1], [0.4, -0.14, 2], [-0.3, -0.64, 3]] as const).map((p, i) => <Mol key={i} kind="O2" s={0.62} at={[p[0], p[1], 0.22]} tumble={1.3} rot={p[2]} />)}</>
}

export interface S7 { anoxic: boolean; k: number; air: number; test: boolean }
const LL: V3 = [0.5, -2.5, 2.2]
export default function Scene7({ anoxic, k, air, test }: S7) {
  const out = wetland(INFLOW, anoxic), go = k > 0.02, gone = anoxic ? 0.7 : 0.05, op = (v: boolean) => ({ opacity: v ? 1 : 0 }), cls = 'scene-tag -translate-y-1/2 transition-opacity', len = XO - XI
  const labels: Label[] = [
    { id: 'i', at: [XI + 1.2, 2.8, 0.4], ax: 0.5, className: `${cls} key`, style: op(test), children: <><small>进水</small>{INFLOW.toFixed(0)} mg/L</> },
    { id: 'o', at: [XO - 1.0, 2.8, 0.4], ax: 0.5, className: `${cls} key`, style: op(test), children: <><small>出水</small>{out.toFixed(1)} mg/L</> },
    { id: 'in', at: [XI + 0.2, 0.75, 0.6], ax: 0.5, className: 'scene-name', name: true, children: '进水口' },
    { id: 'm', at: [XI + 1.75, MUD - 1.75, 0.3], ax: 0.5, className: `${cls} ${k > 0.05 ? 'max-lg:!hidden' : ''}`, children: air > 0.5 ? '通了气，淤泥变褐' : '淤泥发黑：没有氧气' },
    { id: 'n', at: [XO - 1.6, 0.55, 0.4], ax: 0.5, className: cls, style: op(go && k > 0.4 && anoxic), children: '氮气冒出来' },
    { id: 'l', at: [LL[0], LL[1] - 1.95, LL[2]], ax: 0.5, className: `${cls} key`, style: op(k > 0.5), children: anoxic ? '硝酸根 → 氮气' : '有氧气，它们不动硝酸根' },
  ]
  return <Spot at="wet" labels={labels}><At place="wet">
    <Mud air={air} /><Aerator air={air} />
    <mesh position={[(XI + XO) / 2, MUD / 2, -8]}><planeGeometry args={[len + 0.2, -MUD]} /><meshBasicMaterial color="#39594a" /></mesh>
    <mesh position={[(XI + XO) / 2, MUD / 2, -0.02]} renderOrder={6}><planeGeometry args={[len + 0.2, -MUD]} /><meshBasicMaterial color="#3f8a8f" transparent opacity={0.34} depthWrite={false} /></mesh>
    <Water w={len + 0.1} d={12} x={(XI + XO) / 2} color="#5d8c86" opacity={0.8} tile={5} ripple={0.25} /><Water w={3.4} d={1.9} x={XI - 1.85} z={-0.7} y={0.36} color="#5d8c86" tile={4} /><Fall />
    <Meter x={XI + 1.2} v={test ? INFLOW.toFixed(1) : '--'} name="进水" /><Meter x={XO - 1.0} v={test ? out.toFixed(1) : '--'} name="出水" />
    {/* 硝酸根：从进水口漫过去；缺氧时一大半钻进淤泥，不见了 */}
    <Dots n={170} size={0.07} speed={i => 0.1 + (i % 5) * 0.008} color={() => C.NO3} order={9} path={(i, u, o) => { const q = (i * 0.618) % 1, y0 = -0.14 - ((i * 0.37) % 1) * 0.7, dive = (i % 20) / 20 < gone, at = 0.1 + q * 0.6, d = Math.max(0, (u - at) / 0.2), x = XI + 0.1 + Math.min(u, at + 0.02 + (u - at) * 0.3 * (dive ? 1 : 0) + (dive ? 0 : 9)) * len; o.set(dive ? x : XI + 0.1 + u * len, dive && d > 0 ? lerp(y0, MUD - 0.4 - ((i * 0.71) % 1) * 1.3, Math.min(1, d)) : y0 + Math.sin(u * 14 + i) * 0.04, 0.1); return !go || u > k * 1.6 ? 0.0001 : dive && d > 1 ? 0.0001 : 1 }} />
    {/* 氮气泡：从淤泥里冒出来，穿过水面 */}
    <Dots n={90} size={0.085} speed={i => 0.16 + (i % 4) * 0.03} color={() => '#b9cde2'} order={9} path={(i, u, o) => { const pr = i >> 1, x = XI + 1.4 + ((pr * 0.618) % 1) * (len - 2.6), y0 = MUD - 0.5 - ((pr * 0.37) % 1) * 1.1; o.set(x + (i % 2 ? 0.1 : 0) + Math.sin(u * 8 + pr) * 0.07, lerp(y0, 2.5, u), 0.15); return anoxic && k > 0.3 ? Math.min(1, u * 6) * Math.min(1, (1 - u) * 3) : 0.0001 }} />
    <Lens at={LL} r={1.8} from={[2.9, MUD - 0.8, 0.2]} k={seg(k, 0.35, 0.5)}><Germs air={air} /></Lens>
  </At></Spot>
}
