// 栈桥、潮位站、航道里的货轮和远处的港口。
// 潮位站：栈桥尽头的平台；平台南沿外插着验潮井（钢筒，朝镜头剖开一半），井里的铜浮筒用钢丝绳挂在井口上方的滑轮上，绳子另一头是平衡锤；
// 井旁的桩上钉着红白相间的水尺；平台上是验潮仪小屋和一块潮位记录屏。水深按“海图基准面以上”算：基准面在 y = DATUM。
import { memo, useMemo } from 'react'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Metal, shell } from '@/lab-kit'
import { Screen } from './plot'
import { makeSign, makeStaff, rng } from './mats'

export const DATUM = -6                  // 海图基准面（水深 0 m）的高度
export const DECK = 1.5                  // 栈桥和平台面的高度
export const PIER_X = 170
export const WELL: [number, number] = [190, -133.6]   // 验潮井的中心 (x, z)
export const WELL_R = 1.1
const WELL_BOT = -12, WELL_TOP = DECK + 1.1
export const PULLEY_Y = 7.2
const PR = 0.75                          // 滑轮半径
/** 潮位记录屏：原点在屏下方的平台面上 */
export const TSCREEN = { x: 197.8, z: -140, w: 13, h: 6.5, lift: 1.8 }
/** 货轮：等在航道外的位置和进港后的位置 */
export const SHIP0: [number, number] = [232, -262], SHIP1: [number, number] = [292, -246]

type V3 = [number, number, number]
function box(w: number, h: number, d: number, x: number, y: number, z: number) { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g }
function cyl(r: number, h: number, x: number, y: number, z: number, seg = 14) { const g = new THREE.CylinderGeometry(r, r, h, seg); g.translate(x, y, z); return g }

/** 栈桥和平台：混凝土面板、桩、木扶手、灯柱 */
const Pier = memo(function Pier() {
  const g = useMemo(() => {
    const conc: THREE.BufferGeometry[] = [], pile: THREE.BufferGeometry[] = [], wood: THREE.BufferGeometry[] = [], steel: THREE.BufferGeometry[] = []
    const z0 = -20, z1 = -135, W = 7
    conc.push(box(W, 0.8, z0 - z1, PIER_X, DECK - 0.4, (z0 + z1) / 2))
    conc.push(box(56, 0.9, 22, 187, DECK - 0.45, -146))                                  // 平台
    for (let z = z0 - 6; z > z1; z -= 10) for (const dx of [-2.6, 2.6]) { pile.push(cyl(0.45, DECK - 0.8 + 14, PIER_X + dx, (DECK - 0.8 - 14) / 2, z)); }
    for (let x = 162; x <= 212; x += 8) for (const z of [-137, -146, -155]) pile.push(cyl(0.5, DECK - 0.9 + 14, x, (DECK - 0.9 - 14) / 2, z))
    for (let z = z0 - 6; z > z1; z -= 10) conc.push(box(W + 0.6, 0.7, 1, PIER_X, DECK - 1.15, z))   // 桩帽横梁
    // 扶手：栈桥两边、平台三边（南沿留出验潮井那一段）
    const rail = (a: [number, number], b: [number, number]) => {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(len / 2.4))
      for (let i = 0; i <= n; i++) { const x = a[0] + (b[0] - a[0]) * i / n, z = a[1] + (b[1] - a[1]) * i / n; wood.push(box(0.14, 1.1, 0.14, x, DECK + 0.55, z)) }
      for (const y of [DECK + 1.05, DECK + 0.55]) { const r = box(len, y > DECK + 1 ? 0.12 : 0.07, y > DECK + 1 ? 0.18 : 0.08, (a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2); r.rotateY(0); if (Math.abs(b[0] - a[0]) < 1e-6) { const t = box(y > DECK + 1 ? 0.18 : 0.08, y > DECK + 1 ? 0.12 : 0.07, len, a[0], y, (a[1] + b[1]) / 2); wood.push(t) } else wood.push(r) }
    }
    rail([PIER_X - W / 2 + 0.2, z0], [PIER_X - W / 2 + 0.2, -135]); rail([PIER_X + W / 2 - 0.2, z0], [PIER_X + W / 2 - 0.2, -135])
    rail([159.2, -157], [214.8, -157]); rail([159.2, -135.2], [PIER_X - W / 2, -135.2]); rail([PIER_X + W / 2, -135.2], [186.4, -135.2]); rail([194.2, -135.2], [214.8, -135.2])
    rail([159.2, -157], [159.2, -135.2]); rail([214.8, -157], [214.8, -135.2])
    for (let z = z0 - 12; z > z1; z -= 24) for (const dx of [-W / 2 + 0.3, W / 2 - 0.3]) { steel.push(cyl(0.09, 5, PIER_X + dx, DECK + 2.5, z, 10)); steel.push(box(0.9, 0.18, 0.3, PIER_X + dx * 0.8, DECK + 5, z)) }
    return { conc: mergeGeometries(conc), pile: mergeGeometries(pile), wood: mergeGeometries(wood), steel: mergeGeometries(steel) }
  }, [])
  return (
    <group>
      <mesh geometry={g.conc} receiveShadow castShadow><meshStandardMaterial color="#b2aea4" roughness={0.9} /></mesh>
      <mesh geometry={g.pile} castShadow><meshStandardMaterial color="#8d8a82" roughness={0.95} /></mesh>
      <mesh geometry={g.wood} castShadow><meshStandardMaterial color="#7a5a3c" roughness={0.8} /></mesh>
      <mesh geometry={g.steel} castShadow><meshStandardMaterial color="#3d4449" roughness={0.5} metalness={0.6} /></mesh>
    </group>
  )
})

/** 验潮井：外壁、内壁、剖开的两条截面；外壁上一圈藤壶和水渍线；底部侧面的进水小孔 */
const Well = memo(function Well() {
  const g = useMemo(() => {
    const t = 0.05, h = WELL_TOP - WELL_BOT
    const half = (r: number) => { const c = new THREE.CylinderGeometry(r, r, h, 40, 1, true, Math.PI / 2, Math.PI); c.translate(0, (WELL_TOP + WELL_BOT) / 2, 0); return c }
    const cut = [box(t, h, 0.02, WELL_R - t / 2, (WELL_TOP + WELL_BOT) / 2, 0), box(t, h, 0.02, -WELL_R + t / 2, (WELL_TOP + WELL_BOT) / 2, 0)]
    const lip = new THREE.TorusGeometry(WELL_R, 0.06, 8, 40, Math.PI); lip.rotateX(Math.PI / 2); lip.rotateY(0); lip.translate(0, WELL_TOP, 0)
    // 藤壶：低潮线到高潮线之间的一圈小疙瘩
    const r = rng(17), barn: THREE.BufferGeometry[] = []
    for (let i = 0; i < 160; i++) { const a = Math.PI / 2 + r() * Math.PI, y = DATUM + 1.6 + r() * 2.6, s = 0.03 + r() * 0.04; const b = new THREE.SphereGeometry(s, 5, 4); b.scale(1, 0.7, 1); b.translate(Math.sin(a) * (WELL_R + 0.01), y, Math.cos(a) * (WELL_R + 0.01)); barn.push(b) }
    return { outer: half(WELL_R), inner: half(WELL_R - t), cut: mergeGeometries(cut), lip, barn: mergeGeometries(barn) }
  }, [])
  return (
    <group position={[WELL[0], 0, WELL[1]]}>
      <mesh geometry={g.outer} castShadow><meshStandardMaterial color="#5d646a" roughness={0.6} metalness={0.5} side={THREE.FrontSide} /></mesh>
      <mesh geometry={g.inner}><meshStandardMaterial color="#7a8187" roughness={0.55} metalness={0.4} side={THREE.BackSide} /></mesh>
      <mesh geometry={g.cut}><meshStandardMaterial color="#c9ccc8" roughness={0.5} metalness={0.3} /></mesh>
      <mesh geometry={g.lip}><Metal kind="steel" /></mesh>
      <mesh geometry={g.barn}><meshStandardMaterial color="#cfc6b2" roughness={0.95} /></mesh>
      {/* 水渍线：高潮线以下颜色深一些 */}
      <mesh position={[0, DATUM + 3.2, 0]}><cylinderGeometry args={[WELL_R + 0.004, WELL_R + 0.004, 4.6, 40, 1, true, Math.PI / 2, Math.PI]} /><meshStandardMaterial color="#3d4a3f" roughness={0.9} transparent opacity={0.55} /></mesh>
      {/* 进水小孔 */}
      <mesh position={[0, WELL_BOT + 1.2, -WELL_R - 0.01]}><circleGeometry args={[0.12, 20]} /><meshBasicMaterial color="#050607" /></mesh>
      {/* 井底 */}
      <mesh position={[0, WELL_BOT, 0]} rotation-x={-Math.PI / 2}><circleGeometry args={[WELL_R, 32, 0, Math.PI]} /><meshStandardMaterial color="#4a4f52" roughness={0.8} side={THREE.DoubleSide} /></mesh>
    </group>
  )
})

/** 井里的水（剖面上看是一段水柱）、浮子、钢丝绳、滑轮、平衡锤：随水深 h 升降 */
export function TideGauge({ h }: { h: number }) {
  const y = DATUM + h, fy = y + 0.06, cw = 2.0 - fy   // 绳长不变：浮子降多少，平衡锤就升多少
  const px = WELL[0] + PR
  return (
    <group>
      <group position={[WELL[0], 0, WELL[1]]}>
        {/* 井里的水柱：剖面朝镜头 */}
        <mesh position={[0, (y + WELL_BOT) / 2, 0]}><cylinderGeometry args={[WELL_R - 0.05, WELL_R - 0.05, y - WELL_BOT, 40, 1, false, Math.PI / 2, Math.PI]} /><meshStandardMaterial color="#2f7d8f" roughness={0.15} transparent opacity={0.72} side={THREE.DoubleSide} /></mesh>
        <mesh position={[0, (y + WELL_BOT) / 2, 0.001]}><planeGeometry args={[(WELL_R - 0.05) * 2, y - WELL_BOT]} /><meshStandardMaterial color="#3a90a3" roughness={0.2} transparent opacity={0.55} /></mesh>
        {/* 铜浮筒：扁圆的 */}
        <mesh position={[0, fy, 0]}><cylinderGeometry args={[0.7, 0.7, 0.3, 32]} /><Metal kind="copper" grain="turned" /></mesh>
        <mesh position={[0, fy + 0.11, 0]}><sphereGeometry args={[0.7, 32, 8, 0, Math.PI * 2, 0, 0.5]} /><Metal kind="copper" grain="turned" /></mesh>
      </group>
      {/* 钢丝绳：浮筒上去，绕过滑轮，另一头下来挂平衡锤 */}
      <mesh position={[px - PR, (fy + PULLEY_Y) / 2, WELL[1]]}><cylinderGeometry args={[0.025, 0.025, PULLEY_Y - fy, 6]} /><Metal kind="stainless" /></mesh>
      <mesh position={[px + PR, (cw + 0.6 + PULLEY_Y) / 2, WELL[1]]}><cylinderGeometry args={[0.025, 0.025, PULLEY_Y - cw - 0.6, 6]} /><Metal kind="stainless" /></mesh>
      <mesh position={[px + PR, cw + 0.3, WELL[1]]}><cylinderGeometry args={[0.15, 0.15, 0.6, 20]} /><Metal kind="iron" grain="cast" /></mesh>
    </group>
  )
}

/** 井口上方的龙门架、滑轮；平台上的验潮仪小屋；水尺 */
const Station = memo(function Station() {
  const steel = useMemo(() => {
    const L: THREE.BufferGeometry[] = []
    for (const dx of [-1.3, 1.9]) { L.push(box(0.2, PULLEY_Y - DECK + 0.4, 0.2, WELL[0] + dx, (PULLEY_Y + DECK + 0.4) / 2, WELL[1] - 2.6)) }
    L.push(box(3.6, 0.22, 0.22, WELL[0] + 0.3, PULLEY_Y + 0.5, WELL[1] - 2.6))
    L.push(box(0.2, 0.22, 2.8, WELL[0] + PR, PULLEY_Y + 0.5, WELL[1] - 1.3))
    L.push(box(1.4, 0.14, 1.2, WELL[0], DECK - 0.07, WELL[1] - 1.1))             // 井和平台之间的托架
    return mergeGeometries(L)
  }, [])
  const staff = makeStaff(7), sign = makeSign('验潮站', 512, 128, '#2b5c86', '#ffffff')
  return (
    <group>
      <mesh geometry={steel} castShadow><meshStandardMaterial color="#e2e4e3" metalness={0.4} roughness={0.45} /></mesh>
      <mesh position={[WELL[0] + PR, PULLEY_Y, WELL[1]]} rotation-x={Math.PI / 2}><cylinderGeometry args={[PR, PR, 0.12, 32]} /><Metal kind="steel" grain="turned" /></mesh>
      <mesh position={[WELL[0] + PR, PULLEY_Y, WELL[1]]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.08, 0.08, 0.3, 16]} /><Metal kind="brass" /></mesh>
      {/* 水尺：钉在一根桩上，0 m 在基准面 */}
      <mesh position={[WELL[0] - 2.1, (DATUM - 8 + DECK) / 2, WELL[1] + 0.1]} castShadow><cylinderGeometry args={[0.32, 0.32, DECK - DATUM + 8, 18]} /><meshStandardMaterial color="#8d8a82" roughness={0.95} /></mesh>
      <mesh position={[WELL[0] - 2.1, DATUM + 3.5, WELL[1] + 0.44]}><boxGeometry args={[0.5, 7, 0.03]} /><meshStandardMaterial map={staff} roughness={0.35} /></mesh>
      {/* 验潮仪小屋 */}
      <group position={[WELL[0] - 4.6, DECK, WELL[1] - 6.6]}>
        <RoundedBox args={[4.4, 2.9, 3.6]} radius={0.08} position={[0, 1.45, 0]} castShadow receiveShadow><meshStandardMaterial color="#eeeeea" roughness={0.7} /></RoundedBox>
        <mesh position={[0, 3.0, 0]} castShadow><boxGeometry args={[4.9, 0.2, 4.1]} /><meshStandardMaterial color="#4a5258" roughness={0.6} /></mesh>
        <mesh position={[-0.9, 1.05, 1.81]}><boxGeometry args={[0.95, 2.0, 0.04]} /><meshStandardMaterial color="#506574" roughness={0.5} /></mesh>
        <mesh position={[0.9, 1.6, 1.81]}><boxGeometry args={[1.2, 0.9, 0.04]} /><meshStandardMaterial color="#20323e" roughness={0.1} metalness={0.5} /></mesh>
        <mesh position={[0, 2.55, 1.82]}><planeGeometry args={[2.2, 0.55]} /><meshStandardMaterial map={sign} roughness={0.6} /></mesh>
        <mesh position={[1.4, 3.4, -0.6]} rotation-x={-0.5} castShadow><boxGeometry args={[1.6, 0.05, 1.0]} /><meshStandardMaterial color="#1d2c4a" roughness={0.25} metalness={0.5} /></mesh>
        <mesh position={[-1.6, 4.4, -1.2]}><cylinderGeometry args={[0.04, 0.05, 2.8, 8]} /><Metal kind="aluminum" /></mesh>
      </group>
      <group position={[TSCREEN.x, DECK, TSCREEN.z]}><Screen w={TSCREEN.w} h={TSCREEN.h} lift={TSCREEN.lift} legs={2} /></group>
    </group>
  )
})

/** 散货船：黑色船体、红色水线以下、白色上层建筑、五个货舱盖、四台甲板吊；原点在水线处的船中，船头朝 +x */
export const Ship = memo(function Ship() {
  const g = useMemo(() => {
    const L = 96, B = 15, s = new THREE.Shape()
    s.moveTo(-L / 2, -B / 2); s.lineTo(L / 2 - 16, -B / 2); s.quadraticCurveTo(L / 2, -B / 2 + 1, L / 2 + 1, 0); s.quadraticCurveTo(L / 2, B / 2 - 1, L / 2 - 16, B / 2); s.lineTo(-L / 2, B / 2); s.lineTo(-L / 2, -B / 2)
    const ex = (h: number) => { const e = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelSize: 0.4, bevelThickness: 0.4, bevelSegments: 2, curveSegments: 16 }); e.rotateX(-Math.PI / 2); return e }
    const red = ex(4.6); red.translate(0, -4.6, 0)
    const black = ex(5.4)
    const hatch: THREE.BufferGeometry[] = []
    for (let i = 0; i < 5; i++) hatch.push(box(10, 1.0, 11, -22 + i * 13.5, 6.0, 0))
    const post: THREE.BufferGeometry[] = []
    for (let i = 0; i < 4; i++) { post.push(cyl(0.55, 7, -15.2 + i * 13.5, 9, 0, 12)); const j = box(0.5, 0.5, 13, -15.2 + i * 13.5, 11.8, -4); j.rotateX(0); post.push(j) }
    return { red, black, hatch: mergeGeometries(hatch), post: mergeGeometries(post) }
  }, [])
  return (
    <group>
      <mesh geometry={g.red} castShadow><meshStandardMaterial color="#9a2a22" roughness={0.6} /></mesh>
      <mesh geometry={g.black} castShadow><meshStandardMaterial color="#1d2125" roughness={0.45} metalness={0.2} /></mesh>
      <mesh geometry={g.hatch} castShadow><meshStandardMaterial color="#4e6b52" roughness={0.6} /></mesh>
      <mesh geometry={g.post} castShadow><meshStandardMaterial color="#d8c23a" roughness={0.5} metalness={0.2} /></mesh>
      {/* 船尾的上层建筑和烟囱 */}
      <group position={[-40, 5.4, 0]}>
        <RoundedBox args={[9, 12, 13.5]} radius={0.3} position={[0, 6, 0]} castShadow><meshStandardMaterial color="#f1f1ec" roughness={0.6} /></RoundedBox>
        {[3, 6, 9, 11.2].map(y => <mesh key={y} position={[4.52, y, 0]}><boxGeometry args={[0.05, 0.9, 12]} /><meshStandardMaterial color="#1b2a36" roughness={0.1} metalness={0.5} /></mesh>)}
        <mesh position={[0.5, 12.2, 0]} castShadow><boxGeometry args={[7, 0.4, 17]} /><meshStandardMaterial color="#f1f1ec" roughness={0.6} /></mesh>
        <mesh position={[-2.6, 15.5, 0]} castShadow><boxGeometry args={[3.6, 6, 3.2]} /><meshStandardMaterial color="#c63a2c" roughness={0.5} /></mesh>
        <mesh position={[-2.6, 18.7, 0]}><boxGeometry args={[3.7, 0.6, 3.3]} /><meshStandardMaterial color="#151718" roughness={0.6} /></mesh>
      </group>
    </group>
  )
})

/** 航标：红、绿两色的浮筒，顶上一盏灯 */
export function Buoy({ at, color, y }: { at: [number, number]; color: string; y: number }) {
  return (
    <group position={[at[0], y - 0.4, at[1]]}>
      <mesh position={[0, 0.6, 0]} castShadow><cylinderGeometry args={[1.0, 1.4, 2.4, 20]} /><meshStandardMaterial color={color} roughness={0.5} /></mesh>
      <mesh position={[0, 2.8, 0]} castShadow><cylinderGeometry args={[0.18, 0.5, 2.6, 10]} /><meshStandardMaterial color={color} roughness={0.5} /></mesh>
      <mesh position={[0, 4.3, 0]}><sphereGeometry args={[0.28, 12, 10]} /><meshBasicMaterial color="#fff6c8" toneMapped={false} /></mesh>
    </group>
  )
}

/** 远处的港口：码头岸壁、三台岸桥、几排集装箱 */
export const Port = memo(function Port() {
  const g = useMemo(() => {
    const conc = [box(180, 5, 70, 500, -2.5 + 2, -300)], crane: THREE.BufferGeometry[] = [], cont: THREE.BufferGeometry[] = []
    for (const x of [450, 495, 540]) {
      for (const dx of [-7, 7]) for (const dz of [-11, 7]) crane.push(box(1.2, 40, 1.2, x + dx, 2 + 20, -265 + dz))
      crane.push(box(16, 2.2, 2.4, x, 42, -258), box(2.4, 2.6, 80, x, 45, -275))
      crane.push(box(5, 4, 5, x, 45, -245))
    }
    const r = rng(41), cols = ['#b6372d', '#2f5f8f', '#c98d28', '#3f7a4a', '#d7d6cf', '#6c3f8a']
    const list: { g: THREE.BufferGeometry; c: string }[] = []
    for (let i = 0; i < 70; i++) { const x = 430 + Math.floor(r() * 12) * 12.5, z = -290 - Math.floor(r() * 5) * 3, n = 1 + Math.floor(r() * 3); for (let k = 0; k < n; k++) list.push({ g: box(12, 2.5, 2.4, x, 2 + 1.3 + k * 2.6, z), c: cols[Math.floor(r() * cols.length)] }) }
    for (const it of list) {
      const col = new THREE.Color(it.c), n = it.g.attributes.position.count, a = new Float32Array(n * 3)
      for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b }
      it.g.setAttribute('color', new THREE.BufferAttribute(a, 3)); cont.push(it.g)
    }
    return { conc: mergeGeometries(conc), crane: mergeGeometries(crane), cont: mergeGeometries(cont) }
  }, [])
  return (
    <group>
      <mesh geometry={g.conc} receiveShadow><meshStandardMaterial color="#a8a59d" roughness={0.9} /></mesh>
      <mesh geometry={g.crane} castShadow><meshStandardMaterial color="#c9472f" roughness={0.6} metalness={0.3} /></mesh>
      <mesh geometry={g.cont} castShadow><meshStandardMaterial vertexColors roughness={0.7} /></mesh>
    </group>
  )
})

export const TideStatic = memo(function TideStatic() {
  return <group><Pier /><Well /><Station /><Port /></group>
})

export type { V3 }
