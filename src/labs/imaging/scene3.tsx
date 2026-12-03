// 医学影像 · 第 3 课的三维场景：CT 机的前罩是透明的，看得见射线管和对面一排弧形探测器绕着圆孔转。孔里放四格测试块，或者体模胸部的一层。
import { useMemo, useRef } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Metal, bolts, useSlide, type Label } from '@/lab-kit'
import { Bed, Monitor, Pole, txt, useScreen } from './gear'
import { clamp, type V3 } from './kit'
import { beamMat, canvasTex, shellPaint } from './mats'
import { BLOCK, N_PIX, PICKS, SIZE, VIEWS, backProject, ctGray, project, sinogram, sliceMat, type Dir, type Mat } from './physics'
import { Room, X } from './world'

export const CY = 10.6, CELL = 2.0, BORE = 3.55, TUBE_R = 6.35
/** 各方向时射线管在哪个角度（从 +x 起逆时针） */
export const ANG: Record<Dir, number> = { rows: Math.PI, cols: Math.PI / 2, diag: Math.PI * 0.75 }
const SL = 1.62                      // 体模那一层画大一点（示意）
const ring = (r0: number, r1: number, d: number, b = 0.06) => { const s = new THREE.Shape(); s.absarc(0, 0, r1, 0, Math.PI * 2, false); const h = new THREE.Path(); h.absarc(0, 0, r0, 0, Math.PI * 2, true); s.holes.push(h); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelSegments: 3, curveSegments: 96 }) }
const arc = (r0: number, r1: number, a: number, d: number) => { const s = new THREE.Shape(); s.absarc(0, 0, r1, -a, a, false); s.absarc(0, 0, r0, a, -a, true); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2, curveSegments: 40 }) }
/** 机架外壳：圆角方形，中间圆孔；前罩透明 */
function Housing() {
  const m = useMemo(() => {
    const W = 10.6, H = 9.7, R = 4.2, s = new THREE.Shape()
    s.moveTo(-W + R, -H); s.lineTo(W - R, -H); s.quadraticCurveTo(W, -H, W, -H + R); s.lineTo(W, H - R); s.quadraticCurveTo(W, H, W - R, H); s.lineTo(-W + R, H); s.quadraticCurveTo(-W, H, -W, H - R); s.lineTo(-W, -H + R); s.quadraticCurveTo(-W, -H, -W + R, -H)
    const hole = (r: number) => { const h = new THREE.Path(); h.absarc(0, 0, r, 0, Math.PI * 2, true); return h }
    const back = s.clone(); back.holes.push(hole(BORE)); const rim = s.clone(); rim.holes.push(hole(8.35))
    const ex = (q: THREE.Shape, depth: number, b: number) => new THREE.ExtrudeGeometry(q, { depth, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 5, curveSegments: 64 })
    return { back: ex(back, 1.4, 0.2), rim: ex(rim, 4.2, 0.35), cover: ring(BORE + 0.05, 8.5, 0.12, 0.03), lip: new THREE.TorusGeometry(BORE + 0.12, 0.2, 20, 120), paint: shellPaint('#e8eae6', 0.34), glass: new THREE.MeshPhysicalMaterial({ color: '#bfe0e6', transparent: true, opacity: 0.1, roughness: 0.05, clearcoat: 1, depthWrite: false, envMapIntensity: 1.2 }) }
  }, [])
  return <group>
    <mesh geometry={m.back} material={m.paint} position-z={-5.2} receiveShadow />
    <mesh geometry={m.rim} material={m.paint} position-z={-3.6} castShadow receiveShadow />
    <mesh geometry={m.cover} material={m.glass} position-z={0.7} renderOrder={7} />
    <mesh geometry={m.lip} position-z={0.8}><meshPhysicalMaterial color="#f1f2ee" roughness={0.3} clearcoat={0.6} /></mesh>
    <mesh position-z={-2.0} rotation-x={Math.PI / 2}><cylinderGeometry args={[BORE, BORE, 5.6, 96, 1, true]} /><meshPhysicalMaterial color="#dfeaec" transparent opacity={0.16} roughness={0.1} side={THREE.DoubleSide} depthWrite={false} /></mesh>
    <mesh position-z={0.9}><torusGeometry args={[8.42, 0.07, 10, 140]} /><meshBasicMaterial color="#4fd6e0" toneMapped={false} /></mesh>
    {/* 控制面板 */}
    {[-1, 1].map(s => <group key={s} position={[s * 9.35, 1.2, 1.0]}><RoundedBox args={[1.3, 3, 0.16]} radius={0.07}><meshStandardMaterial color="#26323a" roughness={0.4} /></RoundedBox>{[0.9, 0.3, -0.3, -0.9].map((y, i) => <mesh key={y} position={[0, y, 0.1]}><cylinderGeometry args={[0.2, 0.2, 0.06, 24]} /><meshStandardMaterial color={['#35c7b3', '#dfe6e6', '#dfe6e6', '#e8b04a'][i]} roughness={0.4} /></mesh>)}</group>)}
  </group>
}
/** 转动的部分：环架、射线管、弧形探测器、几只电源箱 */
function Rotor({ angle, spin, fan }: { angle: number; spin: boolean; fan: number }) {
  const g = useRef<THREE.Group>(null), a = useRef(angle)
  const m = useMemo(() => {
    const cells = canvasTex(1024, 64, c => { c.fillStyle = '#16222a'; c.fillRect(0, 0, 1024, 64); for (let i = 0; i < 64; i++) { c.fillStyle = i % 2 ? '#2f5b6c' : '#3c7389'; c.fillRect(i * 16 + 1, 6, 14, 52) } })
    const fanS = new THREE.Shape(); fanS.moveTo(-TUBE_R + 0.9, 0); const q = 0.43; fanS.lineTo(5.75 * Math.cos(q), -5.75 * Math.sin(q)); fanS.absarc(0, 0, 5.75, -q, q, false); fanS.closePath()
    return { plate: ring(BORE + 0.3, 8.1, 0.35), bolt: bolts(36, 7.75, 0.22).rotateX(Math.PI / 2), bolt2: bolts(24, 4.15, 0.18).rotateX(Math.PI / 2), det: arc(5.85, 6.7, 0.48, 1.2), face: arc(5.8, 5.86, 0.46, 1.0), cells, fan: new THREE.ShapeGeometry(fanS, 40), tube: new THREE.CapsuleGeometry(0.72, 1.3, 10, 32) }
  }, [])
  const fm = useMemo(() => beamMat('#63e6f2', 0.2), [])
  useFrame((_, dt) => {
    const d = Math.min(dt, 1 / 30)
    if (spin) a.current -= d * 3.4; else { let e = (angle - a.current) % (Math.PI * 2); if (e > Math.PI) e -= Math.PI * 2; if (e < -Math.PI) e += Math.PI * 2; a.current += Math.sign(e) * Math.min(Math.abs(e), d * 1.7) }
    if (g.current) g.current.rotation.z = a.current - Math.PI
    fm.opacity += ((spin ? 0.2 : 0.13) * fan - fm.opacity) * 0.15; fm.visible = fm.opacity > 0.004
  })
  return <group ref={g} position-z={-2.2}>
    <mesh geometry={m.plate} position-z={-1.0} receiveShadow><meshStandardMaterial color="#4a5a63" roughness={0.5} metalness={0.55} /></mesh>
    <mesh geometry={m.bolt} position-z={-0.6}><Metal kind="steel" /></mesh><mesh geometry={m.bolt2} position-z={-0.6}><Metal kind="steel" /></mesh>
    {/* 射线管在 −x 一侧，窗口朝圆心 */}
    <group position={[-TUBE_R, 0, 0.3]}>
      <mesh geometry={m.tube} castShadow><Metal kind="copper" rough={0.38} /></mesh>
      <RoundedBox args={[1.0, 2.7, 1.5]} radius={0.12} position-x={-0.75} castShadow><meshStandardMaterial color="#c7793c" roughness={0.45} metalness={0.3} /></RoundedBox>
      <RoundedBox args={[0.55, 1.1, 1.1]} radius={0.08} position-x={0.72} castShadow><meshStandardMaterial color="#26323a" roughness={0.5} /></RoundedBox>
      <mesh position-x={1.005} rotation-y={Math.PI / 2}><planeGeometry args={[0.7, 0.6]} /><meshBasicMaterial color="#aef4ff" toneMapped={false} /></mesh>
    </group>
    <mesh geometry={m.det} position-z={-0.3} castShadow><meshStandardMaterial color="#d7dcda" roughness={0.4} metalness={0.2} /></mesh>
    <mesh geometry={m.face} position-z={-0.2}><meshBasicMaterial color="#59c8dc" toneMapped={false} /></mesh>
    {Array.from({ length: 19 }, (_, i) => { const q = -0.45 + i * 0.05; return <mesh key={i} position={[6.28 * Math.cos(q), 6.28 * Math.sin(q), 0.96]} rotation-z={q}><boxGeometry args={[0.62, 0.22, 0.05]} /><meshStandardMaterial color={i % 2 ? '#3f6c7d' : '#2c4b58'} roughness={0.4} /></mesh> })}
    {[[1.6, '#33637a', 1.9], [-1.6, '#33637a', 1.9], [2.35, '#7d8a90', 1.3], [-2.35, '#7d8a90', 1.3]].map(([q, c, w]) => <group key={q as number} rotation-z={q as number}><RoundedBox args={[1.5, w as number, 1.3]} radius={0.12} position={[6.1, 0, 0.1]} castShadow><meshStandardMaterial color={c as string} roughness={0.45} metalness={0.25} /></RoundedBox><mesh position={[6.1, 0, 0.77]}><boxGeometry args={[0.9, (w as number) * 0.6, 0.02]} /><meshStandardMaterial color="#15212a" roughness={0.6} /></mesh></group>)}
    <mesh geometry={m.fan} material={fm} position-z={1.9} renderOrder={12} />
  </group>
}
const SHADE = ['', '#f3d9a6', '#dfa85a', '#b8743a', '#7a4323']
/** 有机玻璃圆盘里嵌四只方格 */
function Block({ lines, t }: { lines: Dir | null; t: number }) {
  const m = useMemo(() => ({ disc: new THREE.CylinderGeometry(3.1, 3.1, 1.3, 96).rotateX(Math.PI / 2), rim: new THREE.TorusGeometry(3.1, 0.05, 10, 100), acr: new THREE.MeshPhysicalMaterial({ color: '#cfe9ee', transparent: true, opacity: 0.22, roughness: 0.05, clearcoat: 1, depthWrite: false, envMapIntensity: 1.6 }) }), [])
  const paths = useMemo(() => lines === 'rows' ? [CELL / 2, -CELL / 2] : lines === 'cols' ? [-CELL / 2, CELL / 2] : [0], [lines])
  const bm = useMemo(() => { const b = beamMat('#7df1fb', 0.75); b.depthTest = false; return b }, [])
  return <group>
    {BLOCK.map((v, i) => <RoundedBox key={i} args={[CELL - 0.06, CELL - 0.06, 1.2]} radius={0.06} position={[(i % 2 - 0.5) * CELL, (0.5 - Math.floor(i / 2)) * CELL, 0]} castShadow><meshPhysicalMaterial color={SHADE[v]} roughness={0.4} clearcoat={0.4} /></RoundedBox>)}
    <mesh geometry={m.disc} material={m.acr} renderOrder={5} /><mesh geometry={m.rim} position-z={0.64}><meshStandardMaterial color="#dff4f7" roughness={0.1} /></mesh>
    {lines && t > 0.01 && <group rotation-z={ANG[lines] - Math.PI}>{paths.map(p => { const off = lines === 'cols' ? p : p, L = (TUBE_R - 0.9 + 5.7) * t; return <mesh key={p} position={[-TUBE_R + 0.9 + L / 2, lines === 'rows' ? off : lines === 'cols' ? off : 0, 0.68]} material={bm} renderOrder={15}><boxGeometry args={[L, 0.16, 0.02]} /></mesh> })}</group>}
  </group>
}
/** 体模胸部的一层：断面的颜色从 sliceMat 来 */
const MC: Record<Mat, string> = { soft: '#cf9c8e', bone: '#f4ecd6', lung: '#9fc6d8', air: '#000000' }
function Slab() {
  const m = useMemo(() => {
    const face = canvasTex(680, 400, g => {
      const img = g.createImageData(680, 400), c = new THREE.Color(); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647
      for (let j = 0; j < 400; j++) for (let i = 0; i < 680; i++) { const u = (i + 0.5) / 20 - 17, v = 10 - (j + 0.5) / 20, q = sliceMat(u, v), k = (j * 680 + i) * 4, e = 0.9 + 0.14 * r() * (q === 'lung' ? 1.6 : 1); c.set(MC[q === 'air' ? 'soft' : q]); const edge = (u / 17) ** 2 + (v / 10) ** 2 > 0.955 ? 0.82 : 1; img.data[k] = Math.min(255, c.r ** (1 / 2.2) * 255 * e * edge); img.data[k + 1] = Math.min(255, c.g ** (1 / 2.2) * 255 * e * edge); img.data[k + 2] = Math.min(255, c.b ** (1 / 2.2) * 255 * e * edge); img.data[k + 3] = 255 }
      g.putImageData(img, 0, 0)
    })
    const s = new THREE.Shape(); s.absellipse(0, 0, 1.7, 1.0, 0, Math.PI * 2, false, 0)
    const g = new THREE.ExtrudeGeometry(s, { depth: 1.1, bevelEnabled: false, curveSegments: 90 }), p = g.attributes.position, uv = g.attributes.uv
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 3.4 + 0.5, p.getY(i) / 2 + 0.5)
    return { g, face }
  }, [])
  return <mesh geometry={m.g} scale={SL} position-z={-0.5} castShadow><meshStandardMaterial attach="material-0" map={m.face} roughness={0.6} /><meshPhysicalMaterial attach="material-1" color="#f0cda8" roughness={0.4} clearcoat={0.4} /></mesh>
}

// ---------- 断层图 ----------
const cache = new Map<number, HTMLCanvasElement>()
export function ctImage(k: number) {
  let c = cache.get(k); if (c) return c
  const r = backProject(sinogram(k)); c = document.createElement('canvas'); c.width = c.height = N_PIX
  const g = c.getContext('2d')!, im = g.createImageData(N_PIX, N_PIX)
  for (let i = 0; i < r.length; i++) { const v = clamp(ctGray(r[i])) * 255; im.data[i * 4] = v * 0.95; im.data[i * 4 + 1] = v * 0.99; im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255 }
  g.putImageData(im, 0, 0); cache.set(k, c); return c
}
export function drawCT(g: CanvasRenderingContext2D, k: number, x: number, y: number, s: number) { g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(ctImage(k), x, y, s, s) }
export interface Pick3 { at: [number, number]; mat: Mat }
function Screen({ k, pick, onPick }: { k: number; pick: Pick3 | null; onPick: (p: [number, number]) => void }) {
  const t = useScreen(768, 768, (g, w, h) => {
    if (k > 0) drawCT(g, k, 0, 0, w); else txt(g, '正在转一圈…', w / 2, h / 2, 44, '#7fb9c2', 'center')
    if (k > 0) { txt(g, `${k} 个方向`, 24, 40, 40, '#7fe3d4', 'left', 700); txt(g, '体模胸部一层', w - 24, 40, 30, '#a9c3c9', 'right'); for (const p of PICKS) { const X0 = (p.at[0] / SIZE + 0.5) * w, Y0 = (0.5 - p.at[1] / SIZE) * h; g.strokeStyle = 'rgba(127,233,255,0.9)'; g.lineWidth = 4; g.beginPath(); g.arc(X0, Y0, 20, 0, 7); g.stroke() } }
    if (pick) { const X0 = (pick.at[0] / SIZE + 0.5) * w, Y0 = (0.5 - pick.at[1] / SIZE) * h; g.strokeStyle = '#ffe27a'; g.lineWidth = 6; g.beginPath(); g.arc(X0, Y0, 26, 0, 7); g.moveTo(X0 - 44, Y0); g.lineTo(X0 - 12, Y0); g.moveTo(X0 + 12, Y0); g.lineTo(X0 + 44, Y0); g.stroke() }
  }, [k, pick])
  return <Monitor w={6.3} h={6.3} map={t} position={[7.4, CY + 0.1, 3.4]} rotation={-0.1}>
    <mesh position-z={0.03} onClick={(e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); if (k > 0 && e.uv) onPick([(e.uv.x - 0.5) * SIZE, (e.uv.y - 0.5) * SIZE]) }} onPointerOver={() => { document.body.style.cursor = 'crosshair' }} onPointerOut={() => { document.body.style.cursor = '' }}><planeGeometry args={[6.3, 6.3]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
  </Monitor>
}

export interface Look3 { phantom: boolean; dir: Dir | null; firing: boolean; shown: boolean; solved: boolean; spin: boolean; k: number; pick: Pick3 | null; onPick: (p: [number, number]) => void }
export default function Scene3({ phantom, dir, firing, shown, solved, spin, k, pick, onPick }: Look3) {
  const t = useSlide(firing || shown ? 1 : 0, 1.9), x0 = X.three
  const sums = dir && shown ? project(BLOCK, dir) : []
  const at = (i: number): V3 => dir === 'rows' ? [x0 + 4.55, CY + (0.5 - i) * CELL, 0.9] : dir === 'cols' ? [x0 + (i - 0.5) * CELL, CY - 4.3, 0.9] : [x0 + 3.15, CY - 3.15, 0.9]
  const labels: Label[] = [
    ...(phantom ? [] : sums.map((v, i): Label => ({ id: `s${i}`, at: at(i), ax: 0.5, className: 'scene-tag key -translate-y-1/2', children: <><small>和</small>{v}</> }))),
    ...(phantom ? [] : BLOCK.map((v, i): Label => ({ id: `c${i}`, at: [x0 + (i % 2 - 0.5) * CELL, CY + (0.5 - Math.floor(i / 2)) * CELL, 0.7], ax: 0.5, className: 'scene-tag -translate-y-1/2', children: solved ? String(v) : '?' }))),
    { id: 'nT', at: phantom ? [x0 - 4.6, CY + 8.8, 1] : [x0 - 7, CY + 7.4, 1], ax: 0.5, name: true, className: 'scene-name max-lg:!hidden', children: 'CT 机（前罩透明）：射线管和探测器一起绕着转' },
  ]
  return <Room at={phantom ? 'threeB' : 'three'} labels={labels}>
    <group position={[x0, CY, 0]}>
      <Housing />
      <Rotor angle={dir ? ANG[dir] : ANG.rows} spin={spin} fan={phantom ? (spin ? 1 : 0.35) : firing || shown ? 0.6 : 0} />
      {phantom ? <Slab /> : <Block lines={dir} t={t} />}
    </group>
    <group position={[x0, 0, -6]} rotation-y={Math.PI / 2}><Bed l={13.5} w={3.4} top={phantom ? CY - 1.72 : CY - 3.16} /></group>
    <RoundedBox args={[17, 1.1, 6.4]} radius={0.2} position={[x0, 0.5, -2.4]} castShadow receiveShadow><meshStandardMaterial color="#56646b" roughness={0.5} /></RoundedBox>
    {phantom && <group position={[x0, 0, 0]}><Pole x={7.5} z={2.4} h={CY} /><Screen k={spin ? 0 : k} pick={pick} onPick={onPick} /></group>}
  </Room>
}
export const viewsAt = (i: number) => VIEWS[i]
