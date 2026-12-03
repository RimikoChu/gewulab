// 氮的旅程 · 拓展的画面：检测站里的一辆车和它的催化转化器；连种小麦和先种一季大豆的两块田。
import { useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Led, Metal, Painted, lathe, mergeParts, type Label } from '@/lab-kit'
import { lerp, rng, seg, type V3 } from './kit'
import { C, Dots, Lens, Mol, React2, pair, spread } from './lens'
import { Country, Scatter, SoilFace, Tilth, Turf, type Band } from './land'
import { Crop, SOY, TUFTS, WHEAT_LITE, fibrousRoot, rows, tapRoot, type Look } from './crops'
import { Nodules } from './fields'
import { Sedan } from './car'
import { Hall } from './factory'
import { Mist } from './flow'
import { useLazy } from './job'
import { box, cyl, pipeGeo } from './steel'
import { makeSign, slabTex } from './mats'
import { At, Spot } from './stage'

// ---------- 检测站 ----------
const CAR: V3 = [-0.75, 0.04, -0.35], TAIL: V3 = [1.65, 0.3, 0.1]
export function RoadGround() {
  const slab = useMemo(() => { const t = slabTex().clone(); t.repeat.set(14, 9); t.needsUpdate = true; return t }, []), sign = useMemo(() => makeSign(['机动车尾气检测'], '#1f5f8f', '#ffffff', 768, 128), [])
  const g = useMemo(() => mergeParts([box(-0.75, -0.02, 0.58, 4.1, 0.05, 0.62, '#5c666b'), box(-0.75, -0.02, -1.22, 4.1, 0.05, 0.62, '#5c666b'), ...[-9.4, 9.4].map(x => cyl(x, 0, -4.4, 0.1, 3.5, '#e8e6dd')), box(0, 3.5, -5.6, 19.6, 0.22, 3.2, '#d9dcd9'), box(0, 0, 1.95, 30, 0.012, 0.1, '#e9c23a'), box(0, 0, -2.45, 30, 0.012, 0.1, '#e9c23a'), box(0, -0.03, -0.25, 30, 0.036, 4.3, '#4d8a6c')]), [])
  const tufts = useLazy('tufts', () => TUFTS(), 3), ts = useMemo(() => { const r = rng(6); return Array.from({ length: 160 }, () => [(r() - 0.5) * 60, 0, -14 - r() * 4, 0.4 + r() * 0.4, r() * 6] as [number, number, number, number, number]) }, [])
  return <><mesh rotation-x={-Math.PI / 2} position={[0, 0, -2]} receiveShadow><planeGeometry args={[42, 26]} /><meshStandardMaterial map={slab} roughness={0.9} color="#d6d4cc" /></mesh><Turf w={160} d={80} z={30} y={-0.03} />
    <Hall at={[0, 0, -11]} w={26} d={7} h={4.6} color="#cfd6d8" doors={[-7, 7]} /><mesh position={[0, 3.95, -3.96]}><planeGeometry args={[6.4, 0.9]} /><meshStandardMaterial map={sign} color="#9aa4aa" roughness={0.8} /></mesh>
    <mesh geometry={g} castShadow receiveShadow><Painted rough={0.6} metal={0.2} /></mesh>{tufts && <Scatter geo={tufts[0]} spots={ts} shadow={false} />}<Country s={1.3} seed={15} z0={-22} trees={1} /></>
}
/** 车轮底下的滚筒：车不动，轮子带着滚筒转 */
function Rollers({ go }: { go: boolean }) {
  const r = useRef<THREE.Group>(null), v = useRef(0), g = useMemo(() => { const a = new THREE.CylinderGeometry(0.12, 0.12, 0.5, 28); a.rotateX(Math.PI / 2); return a }, [])
  useFrame((_, d) => { v.current += ((go ? 14 : 0) - v.current) * Math.min(1, d * 2); r.current?.children.forEach(c => { c.rotation.z += v.current * Math.min(d, 0.03) }) })
  return <group ref={r}>{[-2.15, 0.65].flatMap(x => [-0.28, 0.28].flatMap(q => [0.58, -1.22].map(z => <mesh key={`${x}${q}${z}`} geometry={g} position={[x + q, 0.02, z]} castShadow><Metal kind="steel" /></mesh>)))}</group>
}
/** 催化转化器：中间鼓起的不锈钢筒，侧面开了一个窗，能看到里面蜂窝状的陶瓷芯 */
const comb = (() => { let t: THREE.CanvasTexture | undefined; return () => { if (t) return t; const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d')!; g.fillStyle = '#b9ab92'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#3a3026'; for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) g.fillRect(x * 16 + 2.5, y * 16 + 2.5, 11, 11); t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 4); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t } })()
const SX = -0.1                                                   // 小推车停在两个车轮中间
function Converter({ k }: { k: number }) {
  const g = useMemo(() => ({ shell: lathe([[0.07, -0.72], [0.085, -0.72], [0.085, -0.5], [0.24, -0.34], [0.24, 0.06], [0.22, 0.06], [0.22, -0.33], [0.07, -0.49]], { segs: 44 }), tail: lathe([[0.07, 0.72], [0.085, 0.72], [0.085, 0.5], [0.24, 0.34], [0.24, 0.28], [0.22, 0.28], [0.22, 0.33], [0.07, 0.49]].reverse() as [number, number][], { segs: 44 }), flange: mergeParts([{ p: [0, -0.74, 0], s: [0.14, 0.04, 0.14], c: '#8f979b', cyl: true }, { p: [0, 0.74, 0], s: [0.14, 0.04, 0.14], c: '#8f979b', cyl: true }]) }), [])
  const p: V3 = [lerp(SX, 0.2, k), lerp(0.98, 0.3, k), lerp(2.05, 0.1, k)]
  const stand = useMemo(() => mergeParts([box(SX, 0.66, 2.05, 1.5, 0.05, 0.7, '#3d6f9c'), ...[SX - 0.68, SX + 0.68].flatMap(x => [1.76, 2.34].map(z => box(x, 0.06, z, 0.05, 0.62, 0.05, '#31404a'))), ...[SX - 0.68, SX + 0.68].flatMap(x => [1.76, 2.34].map(z => cyl(x, 0, z, 0.05, 0.06, '#1b2023'))), box(SX - 0.35, 0.71, 2.05, 0.06, 0.06, 0.4, '#31404a'), box(SX + 0.35, 0.71, 2.05, 0.06, 0.06, 0.4, '#31404a'), box(SX, 0.22, 2.05, 1.4, 0.03, 0.62, '#3d6f9c')]), [])
  return <><mesh geometry={stand} castShadow receiveShadow><Painted rough={0.5} metal={0.2} /></mesh><group position={p} rotation-z={-Math.PI / 2} scale={lerp(1, 0.8, k)}><mesh geometry={g.shell} castShadow><Metal kind="stainless" /></mesh><mesh geometry={g.tail} castShadow><Metal kind="stainless" /></mesh><mesh geometry={g.flange} castShadow><Painted rough={0.35} metal={0.6} /></mesh>
    <mesh position-y={0.17}><cylinderGeometry args={[0.21, 0.21, 0.26, 44]} /><meshStandardMaterial map={comb()} roughness={0.9} /></mesh></group></>
}
/** 尾气检测仪：推车上的机箱，一根取样管插进排气管 */
function Tester({ text }: { text: string }) {
  const g = useMemo(() => ({ b: mergeParts([box(0, 0.1, 0, 0.78, 0.05, 0.56, '#31404a'), box(0, 0.15, 0, 0.7, 1.05, 0.48, '#e6e9e8'), box(0, 1.2, -0.04, 0.8, 0.5, 0.2, '#2b363c'), box(0, 0.8, 0.245, 0.5, 0.14, 0.01, '#b9c2c4'), ...[0, 1, 2, 3].map(i => box(0, 0.3 + i * 0.08, 0.245, 0.52, 0.02, 0.01, '#8d979a')), ...[-0.3, 0.3].flatMap(x => [-0.2, 0.2].map(z => cyl(x, 0, z, 0.05, 0.1, '#1b2023')))]), h: pipeGeo([[-0.36, 0.95, 0.1], [-0.7, 0.9, 0.16], [-0.9, 0.36, 0.14], [TAIL[0] - 2.75 - 0.1, 0.3, 0]], 0.022, 0.16) }), [])
  return <group position={[2.75, 0, 0.1]} rotation-y={0}><mesh geometry={g.b} castShadow><Painted rough={0.45} metal={0.2} /></mesh><mesh geometry={g.h} castShadow><meshStandardMaterial color="#20262a" roughness={0.6} /></mesh><Led text={text} w={0.66} h={0.34} position={[0, 1.45, 0.075]} /></group>
}
const IN = spread([{ kind: 'NO', at: [-0.34, 0.24, 0], rot: 0.3 }, { kind: 'NO', at: [-0.3, -0.26, 0], rot: -0.4 }, { kind: 'CO', at: [0.22, 0.28, 0], rot: 0.9 }, { kind: 'CO', at: [0.26, -0.22, 0], rot: -0.2 }]), OUT = spread([{ kind: 'N2', at: [-0.3, 0.02, 0], rot: 0.2 }, { kind: 'CO2', at: [0.26, 0.3, 0], rot: 0.1 }, { kind: 'CO2', at: [0.26, -0.28, 0], rot: -0.2 }]), RX = pair(IN, OUT)
function Channel({ cat }: { cat: boolean }) {
  const [t, setT] = useState(0), g = useRef<THREE.Group>(null)
  useFrame(({ clock }) => { const u = (clock.elapsedTime * 0.26) % 1; if (cat) setT(Math.min(1, u * 1.25)); if (g.current) { g.current.position.x = cat ? (u < 0.12 ? -0.7 * (1 - u / 0.12) : u > 0.88 ? 0.7 * (u - 0.88) / 0.12 : 0) : 0; g.current.scale.setScalar(u < 0.06 || u > 0.94 ? 0.5 : 1); if (!cat) g.current.children.forEach((c, i) => { const q = (clock.elapsedTime * 0.2 + i / 4) % 1; c.position.set(-0.9 + q * 1.8, [0.32, -0.1, 0.1, -0.34][i], 0.1) }) } })
  const bg = useMemo(() => { const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d')!, r = rng(5); g.fillStyle = cat ? '#453a2e' : '#3a4146'; g.fillRect(0, 0, 512, 512); if (cat) for (const y of [0, 432]) { g.fillStyle = '#cbbc9f'; g.fillRect(0, y, 512, 80); for (let i = 0; i < 260; i++) { g.fillStyle = r() < 0.6 ? 'rgba(90,76,56,0.4)' : 'rgba(255,250,235,0.35)'; g.beginPath(); g.arc(r() * 512, y + r() * 80, 2 + r() * 7, 0, 7); g.fill() } g.fillStyle = '#eef2f4'; for (let i = 0; i < 40; i++) { g.beginPath(); g.arc(r() * 512, y ? y + 4 + r() * 8 : 76 - r() * 8, 4 + r() * 4, 0, 7); g.fill() } } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t }, [cat])
  return <><mesh position-z={-0.3}><circleGeometry args={[1, 64]} /><meshBasicMaterial map={bg} toneMapped={false} /></mesh><group ref={g} position-z={0.1}>{cat ? <React2 t={t} atoms={RX.atoms} from={RX.from} to={RX.to} /> : (['NO', 'CO', 'NO', 'CO'] as const).map((m, i) => <group key={i}><Mol kind={m} s={0.9} tumble={0.8} rot={i} /></group>)}</group></>
}
export interface Road { cat: boolean; k: number; go: boolean; fit: number; test: boolean }
export function RoadScene({ cat, k, go, fit, test }: Road) {
  const cls = 'scene-tag -translate-y-1/2 transition-opacity', op = (v: boolean) => ({ opacity: v ? 1 : 0 }), L: V3 = [-1.15, 2.2, 1.5], open = seg(k, 0.15, 0.4)
  const labels: Label[] = [
    { id: 'c', at: [SX, 0.45, 2.45], ax: 0.5, className: cls, style: op(fit < 0.1 && k < 0.1), children: '催化转化器，里面是蜂窝' },
    { id: 't', at: [2.75, 2.1, 0.2], ax: 0.5, className: `${cls} key`, style: op(test), children: <><small>一氧化氮</small>{cat ? '低' : '高'}</> },
    { id: 'l', at: [L[0], L[1] - 0.98, L[2]], ax: 0.5, className: `${cls} key`, style: op(open > 0.5), children: cat ? '一氧化氮变成氮气' : '一氧化氮照原样排出去' },
    { id: 'p', at: [1.9, 0.02, 0.5], ax: 0.5, className: 'scene-name', name: true, children: '排气管' },
  ]
  return <Spot at="road" labels={labels}><At place="road"><group position={CAR}><Sedan at={[0, 0, 0]} yaw={Math.PI} color="#8e2a1e" /></group><Rollers go={go} /><Converter k={fit} /><Tester text={test ? (cat ? '低' : '高') : '--'} />
    <Mist at={[TAIL[0] + 0.5, 0.45, TAIL[2]]} size={[0.5, 0.35, 0.3]} n={12} on={go ? 1 : 0} r={0.22} opacity={0.12} rise={0.35} />
    <Dots n={40} size={0.034} speed={i => 0.45 + (i % 5) * 0.06} color={i => (cat ? (i % 3 ? '#9dbbe0' : '#8a949a') : i % 2 ? '#ffffff' : '#8a949a')} order={8} path={(i, u, o) => { o.set(TAIL[0] + 0.05 + u * 1.0, 0.3 + u * u * 0.7 + Math.sin(i * 2.4) * 0.22 * u, TAIL[2] + Math.cos(i * 2.4) * 0.22 * u); return go ? Math.min(1, (1 - u) * 3) : 0.0001 }} />
    <Lens at={L} r={0.9} from={[0.2, 0.34, 0.62]} k={open}><Channel key={cat ? 1 : 0} cat={cat} /></Lens>
  </At></Spot>
}

// ---------- 两块田 ----------
const X0 = 120, PW = 5.2, DEP = 7, PX = [-3.0, 3.0]
const SOIL: Band[] = [{ to: 0.14, c: '#4d3826', a: '30,20,12', b: '128,96,64', stones: 0.5 }, { to: 0.2, c: '#6a4f35', a: '50,36,24', b: '146,114,80', stones: 0.3 }, { to: 0.5, c: '#86623a', a: '84,60,34', b: '172,134,86', stones: 0.9 }, { to: 1.3, c: '#6d5238', a: '58,42,28', b: '146,114,80', stones: 1 }]
export function RotGround() {
  const tufts = useLazy('tufts', () => TUFTS(), 3), back = useLazy('wheatlite', () => WHEAT_LITE(), 2), far = useMemo(() => rows(-30, 30, -10.5, -22, 0.9, 0.62, 1.9, 33), []), look = useMemo<Look>(() => ({ h: 0.62, ear: 0, tone: '#e6efd2' }), [])
  const ts = useMemo(() => { const r = rng(44), o: [number, number, number, number, number][] = []; for (let i = 0; i < 420; i++) { const x = (r() - 0.5) * 60, z = -r() * 20; if (z < -DEP - 0.2 || !PX.some(p => Math.abs(x - p) < PW / 2 + 0.25)) o.push([x, 0, z, 0.22 + r() * 0.3, r() * 6]) } return o }, [])
  return <group position-x={X0}><SoilFace id="plots5" bands={SOIL} w={46} d={14} /><Turf w={110} d={60} tile={5} color="#e6e2c0" />{PX.map(x => <Tilth key={x} w={PW} d={DEP} x={x} y={0.012} tile={3} />)}{tufts && [0, 1, 2].map(k => <Scatter key={k} geo={tufts[k]} spots={ts.filter((_, i) => i % 3 === k)} shadow={false} />)}{back && <Crop geos={back} spots={far} look={look} shadow={false} />}</group>
}
export interface Rot { a: number; b: number; c: number }                // 第一季、翻地、第二季，各 0–1
function Wheat({ x, look, seed }: { x: number; look: Look; seed: number }) {
  const geos = useLazy('wheatlite', () => WHEAT_LITE(), 2), z = useMemo<[number, number]>(() => [0, -DEP], []), spots = useMemo(() => rows(-PW / 2 + 0.2, PW / 2 - 0.2, -0.12, -DEP + 0.2, 0.44, 0.31, 1.95, seed), [seed])
  return geos && <group position-x={x}><Crop geos={geos} spots={spots} look={look} z={z} /></group>
}
export function RotScene({ a, b, c }: Rot) {
  const soy = useLazy('soy', () => SOY(), 1), soySpots = useMemo(() => rows(-PW / 2 + 0.3, PW / 2 - 0.3, -0.2, -DEP + 0.3, 0.75, 0.46, 1.5, 12, 3).map(([x, z, s, y]) => [x, 0, z, s, y] as [number, number, number, number, number]), [])
  const roots = useLazy('rotroots', () => ({ tap: [0, 1, 2, 3, 4].map(i => tapRoot(31 + i, 1.7)), fib: [0, 1, 2, 3, 4, 5].map(i => fibrousRoot(90 + i, 1.8, 10)) }), 2)
  const sp = Math.max(0.02, seg(a, 0, 0.8)) * (1 - seg(b, 0.1, 0.7)), g2 = seg(c, 0.1, 0.75), ear = seg(c, 0.6, 0.85), tilled = b > 0.5, ka = seg(a, 0, 0.8)
  const first: Look = { h: lerp(0.25, 0.86, ka), ear: seg(a, 0.6, 0.9), ripe: 0.75 * seg(a, 0.8, 1), tone: '#f5efcf', cut: seg(b, 0, 0.5) }, L2: Look = { h: lerp(0.2, 0.58, g2), ear, tone: '#f0dd8c', ripe: 0.1 * ear }, R2: Look = { h: lerp(0.2, 1.06, g2), ear, tone: '#e4f2c8' }
  const cls = 'scene-tag -translate-y-1/2 transition-opacity', op = (v: boolean) => ({ opacity: v ? 1 : 0 })
  const labels: Label[] = [
    { id: 'a', at: [X0 + PX[0], 2.95, -0.4], ax: 0.5, className: `${cls} ${c >= 1 ? 'key' : ''}`, children: c >= 1 ? '矮，发黄' : tilled ? '这一季种小麦' : '连着种小麦' },
    { id: 'b', at: [X0 + PX[1], 2.95, -0.4], ax: 0.5, className: `${cls} ${c >= 1 ? 'key' : ''}`, children: c >= 1 ? '高，叶色深' : tilled ? '这一季也种小麦' : '先种一季大豆' },
    { id: 'n', at: [X0 + PX[1] + 0.2, -2.15, 0.2], ax: 0.5, className: cls, style: op(a > 0.7 && !tilled), children: '根瘤菌在固氮' },
    { id: 'm', at: [X0 + PX[1] + 0.2, -2.15, 0.2], ax: 0.5, className: cls, style: op(tilled), children: '残茬里的氮变成铵根' },
  ]
  return <Spot at="rot" labels={labels}><At place="plots"><group position-x={X0}>
    {b < 0.95 && <Wheat x={PX[0]} look={first} seed={3} />}
    {soy && sp > 0.01 && <group position={[PX[1], 0, 0]} scale={[lerp(0.6, 1, ka), sp, 1]}>{soy.map((g, k) => <Scatter key={k} geo={g} spots={soySpots.filter((_, i) => i % 3 === k)} />)}</group>}
    {roots && !tilled && ka > 0.15 && roots.tap.map((r, i) => <group key={i} position={[PX[1] - 2 + i, 0, 0]} scale={[ka, ka, 1]}><mesh geometry={r.geo} castShadow><meshStandardMaterial vertexColors roughness={0.8} /></mesh><Nodules list={r.nod.map(n => ({ p: n.p, s: n.s * 1.5 }))} /></group>)}
    {roots && roots.fib.map((g, i) => <mesh key={i} geometry={g} position={[PX[0] - 2.1 + i * 0.84, 0, 0]} scale={[1, tilled ? Math.max(0.02, g2) * 0.8 : Math.max(0.02, ka), 1]}><meshStandardMaterial vertexColors roughness={0.8} /></mesh>)}
    {roots && tilled && g2 > 0.02 && roots.fib.map((g, i) => <mesh key={`r${i}`} geometry={g} position={[PX[1] - 2.1 + i * 0.84, 0, 0]} scale={[1, g2, 1]}><meshStandardMaterial vertexColors roughness={0.8} /></mesh>)}
    {tilled && g2 > 0 && <><Wheat x={PX[0]} look={L2} seed={21} /><Wheat x={PX[1]} look={R2} seed={22} /></>}
    {/* 翻进土里的残茬，慢慢放出铵根 */}
    {tilled && <Straw k={seg(b, 0.5, 1)} fade={g2} />}
    <Dots n={80} size={0.055} speed={i => 0.1 + (i % 4) * 0.02} color={() => C.NH} order={6} path={(i, u, o) => { const r = i % 8 === 0, x = (r ? PX[0] : PX[1]) - 2.4 + ((i * 0.618) % 1) * 4.8; o.set(x + Math.sin(u * 6 + i) * 0.1, -0.25 - ((i * 0.37) % 1) * 1.1 + u * 0.3, 0.1); return b > 0.6 ? Math.sin(u * Math.PI) * (1 - 0.6 * g2) : 0.0001 }} />
  </group></At></Spot>
}
function Straw({ k, fade }: { k: number; fade: number }) {
  const g = useMemo(() => { const r = rng(9); return mergeParts(Array.from({ length: 150 }, (_, i) => { const left = i % 5 === 0; return { p: [(left ? PX[0] : PX[1]) - 2.5 + r() * 5, -0.12 - r() * 1.15, 0.03] as V3, s: [0.12 + r() * 0.16, 0.025, 0.03] as V3, c: left ? '#b79a5c' : r() < 0.5 ? '#7f8f45' : '#9a8448', r: [0, 0, (r() - 0.5) * 2.4] as V3 } })) }, [])
  return <mesh geometry={g} visible={k > 0}><meshStandardMaterial vertexColors roughness={0.9} transparent opacity={k * (1 - 0.7 * fade)} /></mesh>
}
