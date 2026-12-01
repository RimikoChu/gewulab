// 小区里的东西：18 层的板式住宅（南面阳台和落地窗、每层腰线、楼顶女儿墙和电梯机房）、树、绿篱、路灯、地面。
// 立面的窗和墙用程序画的贴图（一层一户一张，按层数、户数重复），阳台、女儿墙、机房是真的模型。
import { useMemo } from 'react'
import * as THREE from 'three'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { Metal, Painted, makeGround, mergeParts, useConcrete, type Part } from '@/lab-kit'
import { FLOOR, STOREYS } from './physics'

type V3 = [number, number, number]
/** 住宅楼：东西长 60 m、南北进深 12 m、18 层高 54 m；一层四户，每户 15 m 宽 */
export const BLD = { len: 60, dep: 12, h: STOREYS * FLOOR, unit: 15 }

// ---------- 立面贴图 ----------
const tex = new Map<string, THREE.Texture>()
function facade(kind: 'south' | 'north' | 'end'): HTMLCanvasElement {
  const W = kind === 'end' ? 400 : 500, H = 100, c = document.createElement('canvas'); c.width = W; c.height = H
  const g = c.getContext('2d')!, m = W / (kind === 'end' ? BLD.dep : BLD.unit)   // 每米多少像素
  g.fillStyle = '#e2ddd2'; g.fillRect(0, 0, W, H)
  // 墙面的细微杂色
  let s = kind.length * 97; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '120,112,100' : '255,255,255'},${0.04 + rnd() * 0.05})`; g.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 3, 1 + rnd() * 2) }
  // 腰线：每层楼板处一道深一点的线脚
  g.fillStyle = '#b9b1a3'; g.fillRect(0, H - 9, W, 9); g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(0, H - 9, W, 1.5)
  const win = (x: number, y0: number, w: number, h: number, mull = 2) => {
    const X = x * m, Y = H - y0 * m - h * m, Wd = w * m, Hd = h * m
    g.fillStyle = '#8f877a'; g.fillRect(X - 3, Y - 3, Wd + 6, Hd + 6)
    const gr = g.createLinearGradient(0, Y, 0, Y + Hd); gr.addColorStop(0, '#5f7488'); gr.addColorStop(0.55, '#2e3d4b'); gr.addColorStop(1, '#3a4b5a')
    g.fillStyle = gr; g.fillRect(X, Y, Wd, Hd)
    g.fillStyle = 'rgba(255,255,255,0.13)'; g.beginPath(); g.moveTo(X, Y + Hd * 0.7); g.lineTo(X + Wd * 0.45, Y); g.lineTo(X + Wd * 0.62, Y); g.lineTo(X, Y + Hd); g.fill()
    g.fillStyle = '#d8d4cc'; for (let k = 1; k < mull; k++) g.fillRect(X + Wd * k / mull - 1.5, Y, 3, Hd)
    g.fillRect(X, Y + Hd * 0.18, Wd, 2.5)
  }
  if (kind === 'south') { win(1.2, 0.35, 6.6, 2.35, 4); win(9.2, 0.9, 2.0, 1.5); win(12.0, 0.9, 2.0, 1.5) }
  else if (kind === 'north') { win(1.5, 0.9, 1.6, 1.5); win(4.4, 1.2, 1.0, 1.1, 1); win(7.6, 0.9, 1.6, 1.5); win(11.2, 0.9, 1.8, 1.5) }
  else { win(2.2, 0.9, 1.2, 1.5, 1); win(8.6, 0.9, 1.2, 1.5, 1) }
  return c
}
function facadeTex(kind: 'south' | 'north' | 'end', rx: number, ry: number) {
  const k = `${kind}:${rx}:${ry}`, hit = tex.get(k); if (hit) return hit
  const t = new THREE.CanvasTexture(facade(kind)); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8
  tex.set(k, t); return t
}
/** 一段楼身的六面材质：东、西、顶、底、南、北 */
function useBodyMats(len: number, floors: number) {
  return useMemo(() => {
    const wall = (t: THREE.Texture) => new THREE.MeshStandardMaterial({ map: t, roughness: 0.82, metalness: 0 })
    const plain = new THREE.MeshStandardMaterial({ color: '#cfc8bb', roughness: 0.9 })
    const roof = new THREE.MeshStandardMaterial({ color: '#7d7f7a', roughness: 0.95 })   // 屋面：深灰色的防水层
    return [wall(facadeTex('end', 1, floors)), wall(facadeTex('end', 1, floors)), roof, plain, wall(facadeTex('south', len / BLD.unit, floors)), wall(facadeTex('north', len / BLD.unit, floors))]
  }, [len, floors])
}

/** 阳台、女儿墙、机房、单元门：拼成一个带顶点颜色的模型。skip：不做阳台的那一户（一层东头剖开的客厅） */
const shellCache = new Map<boolean, { solid: THREE.BufferGeometry; glass: THREE.BufferGeometry }>()
function useShellGeo(cut: boolean) {
  return useMemo(() => shellCache.get(cut) ?? (() => { const v = makeShell(cut); shellCache.set(cut, v); return v })(), [cut])
}
function makeShell(cut: boolean) {
  {
    const P: Part[] = [], G: THREE.BufferGeometry[] = []
    const { len, dep, h, unit } = BLD
    for (let f = 1; f < STOREYS; f++) for (let u = 0; u < 4; u++) {
      const x = -len / 2 + u * unit + 1.2 + 3.3, y = f * FLOOR
      P.push({ p: [x, y + 0.04, dep / 2 + 0.55], s: [7.0, 0.16, 1.1], c: '#d6d0c4' })          // 阳台板
      P.push({ p: [x, y + 1.08, dep / 2 + 1.08], s: [7.0, 0.05, 0.06], c: '#7d8288' })          // 扶手
      for (const sx of [-3.48, 3.48]) P.push({ p: [x + sx, y + 0.6, dep / 2 + 0.55], s: [0.05, 1.0, 1.1], c: '#7d8288' })
      const gl = new THREE.BoxGeometry(6.9, 0.92, 0.02); gl.translate(x, y + 0.6, dep / 2 + 1.08); G.push(gl)
    }
    // 楼顶：女儿墙、两座电梯机房、水箱
    for (const [x, z, w, d] of [[0, dep / 2 - 0.15, len, 0.3], [0, -dep / 2 + 0.15, len, 0.3], [len / 2 - 0.15, 0, 0.3, dep], [-len / 2 + 0.15, 0, 0.3, dep]]) P.push({ p: [x, h + 0.6, z], s: [w, 1.2, d], c: '#b3ac9f' })
    for (const x of [-12, 4]) P.push({ p: [x - 6, h + 2.2, -1.5], s: [5, 4.4, 4.6], c: '#bdb6a9' }, { p: [x - 6, h + 4.5, -1.5], s: [5.4, 0.25, 5.0], c: '#a39b8d' })
    P.push({ p: [-28, h + 1.5, -3.5], s: [2.2, 3.0, 2.2], c: '#9aa3a8' })
    // 北面两个单元门的雨棚
    for (const x of [-15, 15]) P.push({ p: [x, 3.1, -dep / 2 - 1.0], s: [4, 0.18, 2], c: '#b8b0a2' }, { p: [x, 1.3, -dep / 2 - 0.02], s: [2.2, 2.6, 0.06], c: '#4b4f54' })
    const solid = mergeParts(P)
    const glass = mergeGeometries(G)
    void cut
    return { solid, glass }
  }
}

/** 一层东头剖开的客厅：朝东敞开，南墙一樘 1.5 m 高的窗，窗顶外侧一块伸出 0.6 m 的混凝土遮阳板 */
export const ROOM = { w: 7, d: 6, sill: 0.9, win: 1.5, winW: 3.2, over: 0.6 }
function Room() {
  const { len, dep } = BLD, x0 = len / 2 - ROOM.w, zs = dep / 2, zn = zs - ROOM.d, top = ROOM.sill + ROOM.win
  const wood = useMemo(() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 512; const g = c.getContext('2d')!
    let s = 5; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647
    for (let i = 0; i < 8; i++) { g.fillStyle = `hsl(30, ${38 + rnd() * 10}%, ${50 + rnd() * 8}%)`; g.fillRect(0, i * 64, 512, 64); g.fillStyle = 'rgba(60,35,15,0.5)'; g.fillRect(0, i * 64, 512, 2); g.fillRect(rnd() * 512, i * 64, 2, 64)
      for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(90,55,25,${0.05 + rnd() * 0.08})`; g.fillRect(0, i * 64 + rnd() * 64, 512, 1) } }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 3); t.anisotropy = 8; return t
  }, [])
  const wx = x0 + ROOM.w / 2
  const plaster = <meshStandardMaterial color="#ddd6c9" roughness={0.9} />
  return <group>
    <mesh position={[wx, 0.05, (zs + zn) / 2]} receiveShadow><boxGeometry args={[ROOM.w, 0.1, ROOM.d]} /><meshStandardMaterial map={wood} roughness={0.55} /></mesh>
    <mesh position={[wx, FLOOR - 0.1, (zs + zn) / 2]} castShadow receiveShadow><boxGeometry args={[ROOM.w, 0.2, ROOM.d]} />{plaster}</mesh>
    <mesh position={[x0 + 0.1, FLOOR / 2, (zs + zn) / 2]} castShadow receiveShadow><boxGeometry args={[0.2, FLOOR, ROOM.d]} />{plaster}</mesh>
    <mesh position={[wx, FLOOR / 2, zn + 0.1]} castShadow receiveShadow><boxGeometry args={[ROOM.w, FLOOR, 0.2]} />{plaster}</mesh>
    {/* 南墙：窗洞上下左右四块 */}
    {[[wx, ROOM.sill / 2, ROOM.w, ROOM.sill], [wx, (top + FLOOR) / 2, ROOM.w, FLOOR - top]].map(([x, y, w, hh], i) => <mesh key={i} position={[x, y, zs - 0.12]} castShadow receiveShadow><boxGeometry args={[w, hh, 0.24]} /><meshStandardMaterial color="#e2ddd2" roughness={0.85} /></mesh>)}
    {[[x0 + (ROOM.w - ROOM.winW) / 4, (ROOM.w - ROOM.winW) / 2], [x0 + ROOM.w - (ROOM.w - ROOM.winW) / 4, (ROOM.w - ROOM.winW) / 2]].map(([x, w], i) => <mesh key={i} position={[x, (ROOM.sill + top) / 2, zs - 0.12]} castShadow receiveShadow><boxGeometry args={[w, ROOM.win, 0.24]} /><meshStandardMaterial color="#e2ddd2" roughness={0.85} /></mesh>)}
    {/* 窗框和玻璃 */}
    <group position={[wx, (ROOM.sill + top) / 2, zs - 0.12]}>
      {[[0, ROOM.win / 2 - 0.03, ROOM.winW, 0.06], [0, -ROOM.win / 2 + 0.03, ROOM.winW, 0.06], [-ROOM.winW / 2 + 0.03, 0, 0.06, ROOM.win], [ROOM.winW / 2 - 0.03, 0, 0.06, ROOM.win], [0, 0, 0.05, ROOM.win]].map(([x, y, w, hh], i) =>
        <mesh key={i} position={[x, y, 0]}><boxGeometry args={[w, hh, 0.1]} /><Metal kind="aluminum" grain="brushed" rough={0.45} /></mesh>)}
      <mesh><boxGeometry args={[ROOM.winW - 0.1, ROOM.win - 0.1, 0.012]} /><meshPhysicalMaterial color="#cfe3ee" transparent opacity={0.16} roughness={0.05} metalness={0} envMapIntensity={1.4} depthWrite={false} /></mesh>
    </group>
    {/* 遮阳板 */}
    <mesh position={[wx, top + 0.06, zs + ROOM.over / 2]} castShadow receiveShadow><boxGeometry args={[ROOM.winW + 0.4, 0.12, ROOM.over]} /><meshStandardMaterial color="#c9c3b7" roughness={0.88} /></mesh>
    {/* 剖切面：朝东剖开的地方，楼板、墙的断面涂成深灰色，一看就知道是切开的 */}
    {[[0.05, (zs + zn) / 2, 0.1, ROOM.d], [FLOOR - 0.1, (zs + zn) / 2, 0.2, ROOM.d], [ROOM.sill / 2, zs - 0.12, ROOM.sill, 0.24], [(top + FLOOR) / 2, zs - 0.12, FLOOR - top, 0.24], [FLOOR / 2, zn + 0.1, FLOOR, 0.2]].map(([y, z, hh, d], i) =>
      <mesh key={i} position={[x0 + ROOM.w + 0.006, y, z]}><boxGeometry args={[0.012, hh, d]} /><meshStandardMaterial color="#5e5850" roughness={0.9} /></mesh>)}
    <mesh position={[x0 + ROOM.w + 0.006, top + 0.06, zs + ROOM.over / 2]}><boxGeometry args={[0.012, 0.12, ROOM.over]} /><meshStandardMaterial color="#5e5850" roughness={0.9} /></mesh>
    {/* 屋里：靠西墙一张沙发、一张茶几、一块地毯 */}
    <group position={[x0 + 0.75, 0.1, zn + 2.6]}>
      <mesh position={[0, 0.22, 0]} castShadow receiveShadow><boxGeometry args={[0.9, 0.44, 2.4]} /><meshStandardMaterial color="#5d6b78" roughness={0.95} /></mesh>
      <mesh position={[-0.32, 0.6, 0]} castShadow><boxGeometry args={[0.26, 0.5, 2.4]} /><meshStandardMaterial color="#56636f" roughness={0.95} /></mesh>
    </group>
    {/* 靠北墙一排书架：竖板、隔板、几排书 */}
    <group position={[x0 + 3.6, 0.1, zn + 0.38]}>
      <mesh position={[0, 0.95, 0]} castShadow receiveShadow><boxGeometry args={[2.2, 1.9, 0.36]} /><meshStandardMaterial color="#8a6544" roughness={0.6} /></mesh>
      {[0.25, 0.7, 1.15, 1.6].map((y, i) => <group key={i}>
        <mesh position={[0, y + 0.18, 0.02]}><boxGeometry args={[2.05, 0.34, 0.33]} /><meshStandardMaterial color="#3e2c1e" roughness={0.8} /></mesh>
        {Array.from({ length: 11 }, (_, k) => <mesh key={k} position={[-0.92 + k * 0.17, y + 0.15 - (k % 3) * 0.02, 0.1]} castShadow><boxGeometry args={[0.13, 0.28 - (k % 3) * 0.04, 0.22]} /><meshStandardMaterial color={['#a33b2f', '#2f5d7c', '#d8c9a3', '#4d6b3c', '#c9883a'][(k + i) % 5]} roughness={0.7} /></mesh>)}
      </group>)}
    </group>
    {/* 单人沙发、落地灯、一盆绿植 */}
    <group position={[x0 + 4.9, 0.1, zn + 3.6]} rotation-y={-0.5}>
      <mesh position={[0, 0.22, 0]} castShadow receiveShadow><boxGeometry args={[0.85, 0.44, 0.85]} /><meshStandardMaterial color="#b7643f" roughness={0.9} /></mesh>
      <mesh position={[0.33, 0.6, 0]} castShadow><boxGeometry args={[0.2, 0.45, 0.85]} /><meshStandardMaterial color="#a85a38" roughness={0.9} /></mesh>
    </group>
    <group position={[x0 + 0.5, 0.1, zn + 0.5]}>
      <mesh position-y={0.02}><cylinderGeometry args={[0.16, 0.18, 0.04, 20]} /><Metal kind="iron" /></mesh>
      <mesh position-y={0.8}><cylinderGeometry args={[0.012, 0.012, 1.6, 8]} /><Metal kind="brass" /></mesh>
      <mesh position-y={1.62}><cylinderGeometry args={[0.12, 0.2, 0.24, 24, 1, true]} /><meshStandardMaterial color="#efe6d2" side={THREE.DoubleSide} roughness={0.8} /></mesh>
    </group>
    <group position={[x0 + 6.3, 0.1, zn + 0.7]}>
      <mesh position-y={0.18} castShadow><cylinderGeometry args={[0.18, 0.14, 0.36, 20]} /><meshStandardMaterial color="#c9c2b4" roughness={0.7} /></mesh>
      {Array.from({ length: 9 }, (_, k) => <mesh key={k} position={[Math.cos(k * 2.4) * 0.12, 0.55 + (k % 3) * 0.12, Math.sin(k * 2.4) * 0.12]} rotation={[Math.cos(k) * 0.5, k, Math.sin(k) * 0.5]} castShadow><sphereGeometry args={[0.17, 10, 8]} /><meshStandardMaterial color={k % 2 ? '#3f6b35' : '#4f7d3f'} roughness={0.8} /></mesh>)}
    </group>
    <mesh position={[x0 + 2.3, 0.11, zn + 2.6]} rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[2.6, 3.0]} /><meshStandardMaterial color="#9c6b55" roughness={1} /></mesh>
    <mesh position={[x0 + 2.2, 0.32, zn + 2.6]} castShadow receiveShadow><boxGeometry args={[0.9, 0.06, 1.3]} /><meshStandardMaterial color="#6b4a30" roughness={0.5} /></mesh>
  </group>
}

/** 一栋住宅楼。位置是楼的中心（地面）；cut 为真时一层东头那一户朝东剖开 */
export function Building({ at, cut = false }: { at: V3; cut?: boolean }) {
  const { len, dep, h } = BLD
  const upper = useBodyMats(len, STOREYS - (cut ? 1 : 0)), low = useBodyMats(len - ROOM.w, 1)
  const shell = useShellGeo(cut)
  return (
    <group position={at}>
      {cut ? <>
        <mesh position-y={FLOOR + (h - FLOOR) / 2} material={upper} castShadow receiveShadow><boxGeometry args={[len, h - FLOOR, dep]} /></mesh>
        <mesh position={[-ROOM.w / 2, FLOOR / 2, 0]} material={low} castShadow receiveShadow><boxGeometry args={[len - ROOM.w, FLOOR, dep]} /></mesh>
        {/* 剖开那一户的北半边是楼梯间，墙面照常 */}
        <mesh position={[len / 2 - ROOM.w / 2, FLOOR / 2, -ROOM.d / 2]} castShadow receiveShadow><boxGeometry args={[ROOM.w, FLOOR, dep - ROOM.d]} /><meshStandardMaterial color="#d9d3c7" roughness={0.9} /></mesh>
        <Room />
      </> : <mesh position-y={h / 2} material={upper} castShadow receiveShadow><boxGeometry args={[len, h, dep]} /></mesh>}
      <mesh geometry={shell.solid} castShadow receiveShadow><Painted rough={0.75} metal={0.05} /></mesh>
      <mesh geometry={shell.glass}><meshPhysicalMaterial color="#bcd3df" transparent opacity={0.28} roughness={0.08} envMapIntensity={1.2} depthWrite={false} /></mesh>
      {/* 勒脚：一圈深色的石材 */}
      <mesh position={[cut ? -ROOM.w / 2 : 0, 0.3, 0]} receiveShadow><boxGeometry args={[len + 0.12 - (cut ? ROOM.w : 0), 0.6, dep + 0.12]} /><meshStandardMaterial color="#8e877c" roughness={0.9} /></mesh>
    </group>
  )
}

// ---------- 树 ----------
function makeTree(seed: number) {
  let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647
  const P: THREE.BufferGeometry[] = []
  const paint = (g: THREE.BufferGeometry, f: (i: number, p: THREE.Vector3) => [number, number, number]) => {
    const n = g.attributes.position.count, a = new Float32Array(n * 3), p = new THREE.Vector3()
    for (let i = 0; i < n; i++) { p.fromBufferAttribute(g.attributes.position as THREE.BufferAttribute, i); a.set(f(i, p), i * 3) }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g
  }
  const H = 4.2 + rnd() * 1.6
  const trunk = new THREE.CylinderGeometry(0.12, 0.24, H, 10, 4); trunk.translate(0, H / 2, 0)
  P.push(paint(trunk, () => [0.27, 0.21, 0.16]))
  // 三四根斜伸出去的枝
  for (let i = 0; i < 4; i++) {
    const a = rnd() * Math.PI * 2, b = new THREE.CylinderGeometry(0.05, 0.09, 2.2, 6); b.translate(0, 1.1, 0); b.rotateZ(0.7 + rnd() * 0.3); b.rotateY(a); b.translate(0, H * (0.55 + rnd() * 0.3), 0)
    P.push(paint(b, () => [0.27, 0.21, 0.16]))
  }
  // 树冠：几十团起伏的叶团，颜色深浅不一，靠上的更亮
  const cy = H + 1.4, R = 2.4 + rnd() * 0.6
  for (let i = 0; i < 34; i++) {
    const u = rnd() * Math.PI * 2, v = Math.acos(2 * rnd() - 1), k = Math.cbrt(rnd())
    const c = new THREE.Vector3(Math.sin(v) * Math.cos(u) * R * k, Math.cos(v) * R * 0.8 * k, Math.sin(v) * Math.sin(u) * R * k)
    const r = 0.75 + rnd() * 0.6, g = mergeVertices(new THREE.IcosahedronGeometry(r, 3).deleteAttribute('normal').deleteAttribute('uv')), pos = g.attributes.position as THREE.BufferAttribute, p = new THREE.Vector3()
    for (let j = 0; j < pos.count; j++) { p.fromBufferAttribute(pos, j); const n = 1 + 0.16 * Math.sin(p.x * 5.1 + i) * Math.sin(p.y * 4.3 + i * 2) * Math.sin(p.z * 6.2) + 0.07 * Math.sin(p.x * 17 + p.z * 13 + i); p.multiplyScalar(n); pos.setXYZ(j, p.x, p.y, p.z) }
    g.computeVertexNormals(); g.translate(c.x, cy + c.y, c.z)
    const tone = 0.75 + rnd() * 0.35
    P.push(paint(g, (_, q) => { const up = Math.min(1, Math.max(0, (q.y - cy + R) / (2 * R))); return [0.16 * tone * (0.7 + up * 0.6), 0.3 * tone * (0.7 + up * 0.5), 0.11 * tone] }))
  }
  return mergeGeometries(P.map(g => { const n = g.index ? g.toNonIndexed() : g; if (n.attributes.uv) n.deleteAttribute('uv'); return n }))
}
const TREES = [0, 1, 2].map(i => ({ g: null as THREE.BufferGeometry | null, seed: 11 + i * 37 }))
const treeGeo = (k: number) => TREES[k % 3].g ?? (TREES[k % 3].g = makeTree(TREES[k % 3].seed))
export function Tree({ at, k = 0, s = 1 }: { at: V3; k?: number; s?: number }) {
  const g = useMemo(() => treeGeo(k), [k])
  return <mesh geometry={g} position={at} scale={s} rotation-y={k * 1.7} castShadow receiveShadow><meshStandardMaterial vertexColors roughness={0.85} /></mesh>
}

/** 路灯 */
export function StreetLamp({ at }: { at: V3 }) {
  return <group position={at}>
    <mesh position-y={2.2} castShadow><cylinderGeometry args={[0.05, 0.08, 4.4, 12]} /><Metal kind="steel" grain="brushed" /></mesh>
    <mesh position={[0.3, 4.35, 0]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.035, 0.035, 0.6, 8]} /><Metal kind="steel" /></mesh>
    <mesh position={[0.62, 4.3, 0]}><boxGeometry args={[0.5, 0.1, 0.22]} /><meshStandardMaterial color="#2f3438" roughness={0.5} /></mesh>
  </group>
}

/** 地面：草地、广场和小路的铺地、柏油路 */
export function Ground() {
  const grass = useMemo(() => { const t = makeGround('#5d7440', '74,96,52', '104,122,64', 9); t.repeat.set(160, 160); return t }, [])
  const [d, n, r] = useConcrete(14, 14)
  const [d2, n2, r2] = useConcrete(4, 40)
  const lines = useMemo(() => {
    const P: Part[] = []
    // 小区里的路：一条东西向、两条南北向，路中间一条白色虚线
    const road = (x: number, z: number, w: number, l: number, alongX: boolean) => {
      P.push({ p: [x, 0.02, z], s: alongX ? [l, 0.04, w] : [w, 0.04, l], c: '#3c3f42' })
      for (let k = -l / 2 + 3; k < l / 2 - 3; k += 9) P.push({ p: alongX ? [x + k, 0.045, z] : [x, 0.045, z + k], s: alongX ? [4, 0.01, 0.15] : [0.15, 0.01, 4], c: '#e8e6df' })
      P.push({ p: [x, 0.07, z + (alongX ? w / 2 + 0.15 : 0)], s: alongX ? [l, 0.14, 0.3] : [0.3, 0.14, l], c: '#b5afa3' }, { p: [x + (alongX ? 0 : w / 2 + 0.15), 0.07, z - (alongX ? w / 2 + 0.15 : 0)], s: alongX ? [l, 0.14, 0.3] : [0.3, 0.14, l], c: '#b5afa3' })
    }
    road(40, 95, 7, 420, true); road(60, -60, 7, 300, false); road(185, -40, 7, 260, false); road(40, -150, 7, 420, true)
    return mergeParts(P)
  }, [])
  return <group>
    <mesh rotation-x={-Math.PI / 2} position-y={-0.02} receiveShadow><planeGeometry args={[1600, 1600]} /><meshStandardMaterial map={grass} roughness={1} color="#a7b49a" /></mesh>
    <mesh geometry={lines} receiveShadow><Painted rough={0.92} metal={0} /></mesh>
    {/* 中心广场和立杆那块空地的铺地，中间一条连着的小路 */}
    <mesh rotation-x={-Math.PI / 2} position-y={0.01} receiveShadow><circleGeometry args={[14, 96]} /><meshStandardMaterial map={d} normalMap={n} roughnessMap={r} color="#ece4d4" /></mesh>
    <mesh rotation-x={-Math.PI / 2} position={[0, 0.012, 42]} receiveShadow><circleGeometry args={[15, 96]} /><meshStandardMaterial map={d} normalMap={n} roughnessMap={r} color="#ece4d4" /></mesh>
    <mesh rotation-x={-Math.PI / 2} position={[0, 0.008, 22]} receiveShadow><planeGeometry args={[4, 20]} /><meshStandardMaterial map={d2} normalMap={n2} roughnessMap={r2} color="#c8c0b0" /></mesh>
    <mesh rotation-x={-Math.PI / 2} position={[30, 0.008, 0]} receiveShadow><planeGeometry args={[36, 4]} /><meshStandardMaterial map={d2} normalMap={n2} roughnessMap={r2} color="#c8c0b0" /></mesh>
    {/* 广场边上一圈矮石沿 */}
    <mesh position={[0, 0.1, 0]} rotation-x={-Math.PI / 2}><ringGeometry args={[13.8, 14.3, 96]} /><meshStandardMaterial color="#9d968a" roughness={0.9} /></mesh>
  </group>
}

/** 绿篱：一排修剪整齐的灌木 */
export function Hedge({ at, len, rot = 0 }: { at: V3; len: number; rot?: number }) {
  const g = useMemo(() => {
    let s = Math.round(len * 13); const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647
    const P: THREE.BufferGeometry[] = []
    for (let x = -len / 2; x < len / 2; x += 0.7) {
      const b = mergeVertices(new THREE.IcosahedronGeometry(0.62 + rnd() * 0.15, 2).deleteAttribute('normal').deleteAttribute('uv')); b.computeVertexNormals(); b.scale(1, 0.85, 0.9); b.translate(x, 0.6 + rnd() * 0.1, (rnd() - 0.5) * 0.2)
      const n = b.attributes.position.count, c = new Float32Array(n * 3), t = 0.8 + rnd() * 0.3
      for (let i = 0; i < n; i++) c.set([0.17 * t, 0.3 * t, 0.12 * t], i * 3)
      b.setAttribute("color", new THREE.BufferAttribute(c, 3)); P.push(b.toNonIndexed())
    }
    return mergeGeometries(P)
  }, [len])
  return <mesh geometry={g} position={at} rotation-y={rot} castShadow receiveShadow><meshStandardMaterial vertexColors roughness={0.9} flatShading={false} /></mesh>
}
