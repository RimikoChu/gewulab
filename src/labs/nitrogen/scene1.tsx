// 氮的旅程 · 第 1 课的画面：雷雨云里的一道闪电；剖开的大豆根，切开一粒根瘤；合成氨厂开出一辆槽车；旁边麦田的根。
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { Label } from '@/lab-kit'
import { HERO, Nodules, SOY_D, heroRoot } from './fields'
import { AmmoniaWorks } from './factory'
import { clamp01, rng, seg, type V3 } from './kit'
import { Storm } from './land'
import { Arrow, C, Germ, Lens, Mol, React2, pair, spread } from './lens'
import { At, Spot, type ViewKey } from './stage'
import type { RouteKey } from './physics'

// ---------- 闪电 ----------
const FOOT: V3 = [-24, 1, -150], HEAD: V3 = [-14, 31, -186]
function boltGeo() {
  const r = rng(77), paths: { p: THREE.Vector3[]; w: number }[] = []
  const walk = (a: THREE.Vector3, b: THREE.Vector3, w: number, jig: number, depth: number) => {
    let pts = [a, b]
    for (let k = 0; k < 5; k++) { const n: THREE.Vector3[] = []; for (let i = 0; i < pts.length - 1; i++) { const m = pts[i].clone().lerp(pts[i + 1], 0.4 + r() * 0.2), L = pts[i].distanceTo(pts[i + 1]); m.x += (r() - 0.5) * L * jig; m.y += (r() - 0.5) * L * jig * 0.3; n.push(pts[i], m) } n.push(pts[pts.length - 1]); pts = n }
    paths.push({ p: pts, w })
    if (depth) for (let k = 0; k < 3 + depth * 2; k++) { const i = 3 + Math.floor(r() * (pts.length - 12)), o = pts[i], s = r() < 0.5 ? -1 : 1, L = (7 + r() * 13) * (depth / 2 + 0.3); walk(o, new THREE.Vector3(o.x + s * L * (0.6 + r() * 0.5), o.y - L * (0.5 + r() * 0.7), o.z), w * 0.4, 0.5, depth - 1) }
  }
  walk(new THREE.Vector3(...HEAD), new THREE.Vector3(...FOOT), 0.42, 0.42, 2)
  return paths.map(q => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(q.p, false, 'catmullrom', 0.02), q.p.length * 2, q.w, 5))
}
function Bolt({ k, flash }: { k: number; flash: React.RefObject<number> }) {
  const geo = useMemo(boltGeo, []), mat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#dfe6ff', toneMapped: false, transparent: true, fog: false }), []), light = useRef<THREE.PointLight>(null)
  useFrame(() => { const t = k * 5.2, pulse = (a: number) => (t > a ? Math.exp(-(t - a) * 4.5) : 0), f = k > 0 && k < 1 ? Math.min(1, pulse(0.1) + pulse(0.42) * 0.8 + pulse(0.7) * 0.9) : 0; flash.current = f; mat.opacity = Math.max(f, k > 0.05 && k <= 1 ? 0.5 : 0); mat.color.setRGB(0.8 + f * 2, 0.86 + f * 2, 1.1 + f * 2.4); if (light.current) light.current.intensity = f * 9000 })
  return <group visible={k > 0.02}>{geo.map((g, i) => <mesh key={i} geometry={g} material={mat} renderOrder={4} />)}<pointLight ref={light} position={[-18, 26, -150]} color="#cfdcff" distance={320} decay={1.6} intensity={0} /></group>
}
const NOx = (() => { const A = spread([{ kind: 'N2', at: [0, 0.3, 0] }, { kind: 'O2', at: [0, -0.3, 0] }]), B = spread([{ kind: 'NO', at: [-0.4, 0, 0], rot: 1.57 }, { kind: 'NO', at: [0.4, 0, 0], rot: 1.57 }]); return pair(A, B) })()
const AMM = (() => { const A = spread([{ kind: 'N2', at: [0, 0.34, 0] }, { kind: 'H2', at: [-0.45, -0.12, 0], rot: 0.4 }, { kind: 'H2', at: [0, -0.2, 0] }, { kind: 'H2', at: [0.45, -0.12, 0], rot: -0.4 }]), B = spread([{ kind: 'NH3', at: [-0.36, 0.08, 0] }, { kind: 'NH3', at: [0.36, 0.08, 0] }]); return pair(A, B) })()

// ---------- 根瘤 ----------
const PICK = 9                                                   // 切开的是主株根上的第几粒
export const nodAt = (): V3 => { const n = heroRoot().nod[PICK]; return [HERO[0] + n.p[0], n.p[1], n.p[2]] }
const LENS_S: V3 = [4.1, 1.3, 5]
/** 放大窗里的根瘤：先是一整粒，再切成两半、露出粉红色的里面，然后细菌一点点把氮气变成氨 */
function NoduleCut({ k }: { k: number }) {
  const g = useMemo(() => {
    const rough = (geo: THREE.BufferGeometry) => { const p = geo.attributes.position, r = 1; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), q = r + 0.018 * Math.sin(x * 21 + y * 13) * Math.cos(y * 17 - z * 9) + 0.012 * Math.sin(z * 33 + x * 11); p.setXYZ(i, x * q, y * q, z * q) } geo.computeVertexNormals(); return geo }
    return { half: rough(new THREE.SphereGeometry(1, 48, 40, 0, Math.PI)), whole: rough(new THREE.SphereGeometry(1, 48, 40)) }
  }, [])
  const tex = useMemo(() => {
    const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d')!, r = rng(9)
    x.fillStyle = '#d9b48c'; x.fillRect(0, 0, S, S); const q = x.createRadialGradient(S / 2, S / 2, 40, S / 2, S / 2, S * 0.43); q.addColorStop(0, '#d2545f'); q.addColorStop(0.75, '#e07a7c'); q.addColorStop(0.9, '#eaa694'); q.addColorStop(1, '#ecd2b0'); x.fillStyle = q; x.beginPath(); x.arc(S / 2, S / 2, S * 0.43, 0, 7); x.fill()
    for (let i = 0; i < 1500; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * S * 0.39, R = 5 + r() * 8; x.strokeStyle = `rgba(120,24,40,${0.15 + r() * 0.25})`; x.fillStyle = `rgba(${r() < 0.5 ? '255,190,186' : '190,50,66'},0.2)`; x.lineWidth = 1.2; x.beginPath(); x.arc(S / 2 + Math.cos(a) * d, S / 2 + Math.sin(a) * d, R, 0, 7); x.fill(); x.stroke() }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
  }, [])
  const cut = seg(k, 0.05, 0.3), inn = seg(k, 0.34, 0.46), work = clamp01((k - 0.46) / 0.54), cyc = (work * 2) % 1, skin = <meshStandardMaterial color="#c08d62" roughness={0.8} />
  if (inn > 0.99) return (
    <group>
      <mesh position-z={-0.28}><circleGeometry args={[0.97, 64]} /><meshBasicMaterial color="#8f3440" toneMapped={false} /></mesh>
      <mesh position-z={-0.27}><circleGeometry args={[0.97, 64]} /><meshBasicMaterial map={tex} transparent opacity={0.35} toneMapped={false} /></mesh>
      {([[-0.28, 0.2, 0.3], [0.3, 0.34, -0.4], [0.04, -0.16, 0.1], [-0.5, -0.3, 1.2], [0.5, -0.22, 0.8]] as V3[]).map((p, i) => <Germ key={i} at={[p[0], p[1], 0]} rot={p[2]} s={0.9} color="#f0d48a" />)}
      <Mol kind="N2" at={[-0.95 + 0.9 * seg(cyc, 0, 0.42), 0.62 - 0.72 * seg(cyc, 0, 0.42), 0.22]} s={0.75 * (cyc < 0.46 ? 1 : 0.001)} tumble={1.4} />
      {[0, 1].map(i => <Mol key={i} kind="NH3" at={[0.08 + (0.62 + i * 0.12) * seg(cyc, 0.5, 1), -0.14 + (i ? -0.5 : 0.2) * seg(cyc, 0.5, 1), 0.24]} s={0.72 * (cyc > 0.46 ? 1 : 0.001)} tumble={1.2} rot={i} halo={C.NH} />)}
      <Arrow a={[0.35, 0.3, 0.45]} b={[0.86, 0.5, 0.45]} color={C.NH} w={0.03} k={seg(work, 0.1, 0.3)} />
      <Arrow a={[-0.9, -0.35, 0.45]} b={[-0.3, -0.62, 0.45]} color={C.ORG} w={0.03} k={seg(work, 0.1, 0.3)} />
    </group>
  )
  return (
    <group scale={1 + inn * 0.6} rotation={[0.12, 0.1, 0]}>
      {cut <= 0.01 ? <mesh geometry={g.whole} scale={0.62}>{skin}</mesh> : [-1, 1].map(s => (
        <group key={s} position={[s * 0.49 * cut, 0, 0]} rotation-y={s * (Math.PI / 2 - 1.3 * cut)}>
          <mesh geometry={g.half} scale={0.46} rotation-y={Math.PI}>{skin}</mesh>
          <mesh scale={0.465}><circleGeometry args={[1, 56]} /><meshBasicMaterial map={tex} toneMapped={false} side={THREE.DoubleSide} /></mesh>
        </group>))}
    </group>
  )
}

export interface S1 { route: RouteKey; k: number; done: boolean; wheat: boolean; onNodule: () => void; onWheat: () => void }
export default function Scene1({ route, k, done, wheat, onNodule }: S1) {
  const flash = useRef(0), view: ViewKey = wheat ? 'soil' : route === 'bolt' ? 'sky' : route === 'nodule' ? 'soy' : 'plant'
  const nod = useMemo(nodAt, []), open = seg(k, 0, 0.12), tag = (on: boolean) => ({ opacity: on ? 1 : 0 }), cls = 'scene-tag -translate-y-1/2 transition-opacity'
  const labels: Label[] = wheat ? [
    { id: 'w', at: [0, -2.4, 1], ax: 0.5, className: `${cls} key`, children: '小麦的根上没有根瘤' },
  ] : route === 'bolt' ? [
    { id: 'c', at: [0, 54, -185], ax: 0.5, className: 'scene-name', name: true, children: '雷雨云' },
    { id: 'p', at: [7.6, 5.2, 6], ax: 0.5, className: `${cls} key`, style: tag(k > 0.8), children: <><small>产物</small>NO</> },
    { id: 'a', at: [7.6, 5.2, 6], ax: 0.5, className: cls, style: tag(k > 0.1 && k <= 0.8), children: '氮氮三键被劈开' },
  ] : route === 'nodule' ? [
    { id: 'n', at: [nod[0] - 0.6, nod[1], nod[2]], ax: 1, className: 'scene-tag -translate-y-1/2 transition-opacity', style: tag(k < 0.02), children: '根瘤：点一粒，切开看看' },
    { id: 's', at: [HERO[0], 6.6, 0], ax: 0.5, className: 'scene-name', name: true, children: '大豆（剖开了土）' },
    { id: 'nh', at: [LENS_S[0] + 1.9, LENS_S[1] + 1.75, LENS_S[2]], ax: 1, className: `${cls} key`, style: tag(k > 0.62), children: '氨 → 大豆' },
    { id: 'og', at: [LENS_S[0] - 0.9, LENS_S[1] - 2.0, LENS_S[2]], ax: 0.5, className: cls, style: tag(k > 0.62), children: '有机物 → 根瘤菌' },
    { id: 'pk', at: [LENS_S[0], LENS_S[1] - 2.8, LENS_S[2]], ax: 0.5, className: cls, style: tag(k > 0.16 && k < 0.5), children: '里面是粉红色的' },
  ] : [
    { id: 'r', at: [-2.6, 19.5, 0], ax: 1, className: 'scene-name', name: true, children: '合成塔' }, { id: 'q', at: [21, 13.8, -7], ax: 0.5, className: 'scene-name', name: true, children: '液氨球罐' }, { id: 'h', at: [-19, 12, -9], ax: 0.5, className: 'scene-name', name: true, children: '压缩机厂房' },
    { id: 'c', at: [-3.2, 14.5, 3], ax: 1, className: `${cls} key`, style: tag(k > 0.1), children: '400–500 ℃，10–30 MPa，铁催化剂' },
    { id: 'p', at: [14.5, 14.2, 8], ax: 0.5, className: `${cls}`, style: tag(k > 0.8), children: <><small>产物</small>NH₃</> },
  ]
  void done
  return (
    <Spot at={view} labels={labels}>
      <At place="soy"><Storm c={[0, 27, -190]} w={104} h={34} n={300} heavy flash={flash} /><Bolt k={route === 'bolt' ? k : 0} flash={flash} /><Lens at={[7.8, 9.6, 6]} r={3.4} from={[-16, 20, -165]} k={route === 'bolt' ? open : 0}><React2 t={seg(k, 0.15, 0.85)} {...NOx} s={1.55} /></Lens></At>
      <At place="soy">{route === 'nodule' && !wheat && <><group onClick={e => { e.stopPropagation(); onNodule() }}><mesh position={[HERO[0], -1.9, 0.3]} visible={false}><planeGeometry args={[5, 4]} /></mesh></group><Lens at={LENS_S} r={2.3} from={nod} k={Math.max(open, 0.001) > 0.01 ? open : 0}><NoduleCut k={k} /></Lens></>}</At>
      <At place="plant">{(route === 'plant' || view === 'plant') && <><AmmoniaWorks go={seg(k, 0.3, 1)} /><Lens at={[14.5, 21.5, 8]} r={6.2} from={[0, 12, 1.4]} k={open}><React2 t={seg(k, 0.15, 0.85)} {...AMM} s={1.3} /></Lens></>}</At>
    </Spot>
  )
}
void Nodules; void SOY_D
