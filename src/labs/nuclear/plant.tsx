// 厂区：一座海边的压水堆核电站。安全壳、一台蒸汽发生器和汽轮机厂房朝镜头剖开。全部按米写，外面统一缩小。
// 自西向东：二号机组（不剖开）、一号机组的安全壳、汽轮机厂房、海边的取水口；北面是升压站、输电塔和山。
import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { RoundedBox } from '@react-three/drei'
import { Metal, Painted, makeGround, mergeParts, useRipple, type Part, type RY } from '@/lab-kit'
import { arc, clamp01, merge, pipe, revolve, rng, type V3 } from './geo'
import { P } from './layout'
import { concreteTex, makeSign } from './mats'
import { VESSEL, Vessel } from './reactor'
import { usePlant } from './plantstate'

export const PIT = 3.2                                   // 压力容器的底离地面多高
export const BOX = { r: 18.6, t: 1.1, h: 36 }            // 安全壳：内半径、壁厚、直段高
export const SG = { x: 10.6, z: -2.4, y: 8.6 }           // 蒸汽发生器
export const HALL = { x0: 37, x1: 97, z0: -22, z1: 11, h: 25, deck: 9.5, ax: 12.6, az: -4 }
export const SHORE = 107
const nozzle = PIT + VESSEL.nozzle

/** 三路水和汽走的路（m）：一回路、二回路（汽、水）、海水 */
export const LOOPS: Record<'one' | 'two' | 'sea', V3[][]> = {
  one: [[[2.5, nozzle, -0.6], [7.4, nozzle, -1.7], [9.5, 9.0, -2.2], [10.1, 9.9, -2.3]], [[11.1, 9.9, -2.4], [11.5, 7.2, -3.4], [8.6, 7.2, -7.2], [7.0, 7.2, -7.8], [7.0, 10.2, -7.8]], [[6.3, nozzle - 1.2, -7.0], [4.6, nozzle - 0.2, -4.8], [1.9, nozzle, -1.9]]],
  two: [[[10.6, 29.6, -2.4], [10.6, 32, -2.4], [26, 32, -2.4], [26, 17.6, -2.4], [41.5, 17.6, -2.4], [47.6, 17.6, -2.4], [47.6, 14.6, -3.2]], [[54, 15.6, -4], [54, 18, -4], [73, 18, -4], [73, 15.4, -4]], [[73, 11, -4], [73, 6, -4]], [[60, 1.6, 1.8], [52, 1.6, 4.4], [31, 1.6, 4.4], [31, 18, 2.6], [17, 18, 2.6], [13.2, 18, -0.6]]],
  sea: [[[SHORE + 5, -1.2, 8.2], [86, 1.3, 8.2], [79.5, 1.3, 8.2], [79.5, 2.9, 2]], [[79.5, 2.9, 1.2], [55, 2.9, 1.2]], [[54.6, 6.2, 1.2], [53, 6.2, 8.2], [60, 4.4, 9.4], [84, 4.4, 9.4], [SHORE + 5, -0.6, 14]]],
}
export const LOOP_COLOR = { one: '#ff7a4d', two: '#ffd34d', sea: '#3fd0ff' } as const

function Containment() {
  const g = useMemo(() => {
    const { r, t, h } = BOX, R = r + t, a0 = -18 * Math.PI / 180, a1 = 198 * Math.PI / 180
    const shell = revolve([[r + 0.06, 0], [R, 0], [R, h], ...arc(0, h, R, R * 0.96, 4, 90, 16), ...arc(0, h, r + 0.06, r * 0.96, 90, 0, 16)], a0, a1, 88)
    const liner = revolve([[r, 0], [r + 0.06, 0], [r + 0.06, h], ...arc(0, h, r + 0.06, r * 0.96 + 0.06, 4, 90, 16), ...arc(0, h, r, r * 0.96, 90, 0, 16)], a0, a1, 88)
    const ring = revolve([[R, h - 1.1], [R + 0.5, h - 0.9], [R + 0.5, h + 0.3], [R, h + 0.5]], a0, a1, 88)
    const crane = revolve([[r - 0.9, h - 3.2], [r, h - 3.9], [r, h - 2.9], [r - 0.9, h - 2.8]], a0, a1, 72)
    // 外墙的扶壁柱和竖向的模板缝
    const rib: THREE.BufferGeometry[] = []
    for (const d of [20, 90, 160]) { const a = d * Math.PI / 180, b = new THREE.BoxGeometry(0.9, h + 1, 3.2); b.translate(R + 0.3, (h + 1) / 2, 0); b.rotateY(a); rib.push(b) }
    // 环形吊车的桥架
    const p: Part[] = [], c = '#e2a51e'
    for (const z of [-7.4, -4.4]) p.push({ p: [0, h - 1.9, z], s: [(r - 1.4) * 2 * 0.95, 1.5, 0.7], c })
    p.push({ p: [3.4, h - 0.8, -5.9], s: [3.6, 0.9, 4.0], c: '#8a6a22' }, { p: [3.4, h - 4.6, -5.9], s: [0.05, 5.4, 0.05], c: '#22282c', cyl: true }, { p: [3.4, h - 7.4, -5.9], s: [0.9, 0.7, 0.7], c: '#c23b2c' })
    return { shell, liner, ring: merge([ring.body, ring.caps]), crane: merge([crane.body, crane.caps]), rib: merge(rib), bridge: mergeParts(p) }
  }, [])
  return <group>
    <mesh geometry={g.shell.body} castShadow receiveShadow><meshStandardMaterial map={concreteTex(16)} color="#e6e2d8" roughness={0.9} /></mesh>
    <mesh geometry={g.shell.caps} receiveShadow><meshStandardMaterial color="#b99a7e" roughness={0.95} side={THREE.DoubleSide} /></mesh>
    <mesh geometry={g.liner.body} receiveShadow><meshStandardMaterial color="#8fa1a5" roughness={0.7} metalness={0.1} /></mesh>
    <mesh geometry={g.liner.caps}><meshStandardMaterial color="#5d6a70" side={THREE.DoubleSide} /></mesh>
    <mesh geometry={g.ring} castShadow><meshStandardMaterial color="#c3beb2" roughness={0.9} /></mesh>
    <mesh geometry={g.rib} castShadow receiveShadow><meshStandardMaterial color="#cbc7bc" roughness={0.9} /></mesh>
    <mesh geometry={g.crane} castShadow><meshStandardMaterial color="#6f7a80" roughness={0.6} metalness={0.3} /></mesh>
    <mesh geometry={g.bridge} castShadow><Painted rough={0.5} metal={0.2} /></mesh>
  </group>
}

/** 安全壳里的混凝土结构：反应堆坑、两侧设备隔间的后墙、操作平台和栏杆 */
function Inner() {
  const g = useMemo(() => {
    const pit = revolve([[3.6, 0.4], [6.1, 0.4], [6.1, 11.2], [3.6, 11.2]], 0, Math.PI, 40), cut = new THREE.BoxGeometry(1, 1, 1); cut.dispose()
    const p: Part[] = [], con = '#92958f', con2 = '#858984', y = '#d9a520'
    p.push({ p: [0, 0.2, 0], s: [BOX.r, 0.4, 0], c: con })
    p.pop()
    for (const s of [-1, 1]) {
      p.push({ p: [s * 11, 8.6, -9.6], s: [9.5, 17.2, 0.9], c: con }, { p: [s * 15.9, 8.6, -6], s: [0.8, 17.2, 7.6], c: con2 }, { p: [s * 10.8, 3.4, -3.4], s: [6.4, 6.2, 8], c: con2 })
      p.push({ p: [s * 10.8, 17.4, -8.2], s: [12, 0.5, 4], c: con })
    }
    p.push({ p: [0, 17.4, -11.6], s: [27, 0.5, 8.5], c: con }, { p: [0, 12.4, -7.5], s: [8, 2, 5], c: con2 })
    for (let x = -13; x <= 13; x += 1.3) p.push({ p: [x, 18.2, -7.5], s: [0.04, 1.1, 0.04], c: y, cyl: true })
    for (const h of [18.15, 18.75]) p.push({ p: [0, h, -7.5], s: [0.04, 26, 0.04], c: y, cyl: true, r: [0, 0, Math.PI / 2] })
    // 爬梯
    for (const x of [-4.6, -4.0]) p.push({ p: [x, 9, -8.9], s: [0.05, 17, 0.05], c: y, cyl: true })
    for (let h = 1; h < 17; h += 0.6) p.push({ p: [-4.3, h, -8.9], s: [0.6, 0.04, 0.04], c: y })
    const floor = new THREE.CylinderGeometry(BOX.r + 0.1, BOX.r + 0.1, 0.5, 72); floor.translate(0, 0.2, 0)
    return { pit, parts: mergeParts(p), floor }
  }, [])
  return <group>
    <mesh geometry={g.floor} receiveShadow><meshStandardMaterial color="#8f9894" roughness={0.6} /></mesh>
    <mesh geometry={g.pit.body} castShadow receiveShadow><meshStandardMaterial color="#858a85" roughness={0.9} /></mesh>
    <mesh geometry={g.pit.caps} receiveShadow><meshStandardMaterial color="#b99a7e" roughness={0.95} side={THREE.DoubleSide} /></mesh>
    <mesh geometry={g.parts} castShadow receiveShadow><Painted rough={0.9} metal={0.02} /></mesh>
  </group>
}

/** 蒸汽发生器：上粗下细的立式圆筒。open 时剖开，看得见里面一束倒 U 形的传热管 */
function SteamGen({ open = false }: { open?: boolean }) {
  const g = useMemo(() => {
    const t = 0.22, o: RY[] = [...arc(0, 1.9, 1.85, 1.9, -90, 0, 10), [1.85, 11], [2.45, 13.2], [2.45, 18.4], ...arc(0, 18.4, 2.45, 1.9, 6, 78, 10), [0.5, 20.9], [0.5, 21.2]]
    const inner: RY[] = [[0.3, 21.2], [0.3, 20.4], ...arc(0, 18.4, 2.45 - t, 1.9 - t, 76, 0, 10), [2.45 - t, 13.3], [1.85 - t, 11.1], [1.85 - t, 1.9], ...arc(0, 1.9, 1.85 - t, 1.9 - t, 0, -90, 10)]
    const s = open ? revolve([...o, ...inner], -0.25, Math.PI + 0.25, 48) : revolve([...o, ...inner], 0, Math.PI * 2, 48)
    const tubes: THREE.BufferGeometry[] = []
    if (open) for (const z of [-0.1, -0.5, -0.9]) for (let i = 1; i <= 7; i++) {
      const r = i * 0.2; if (Math.hypot(r, z) > 1.58) continue
      const path = new THREE.CurvePath<THREE.Vector3>(); path.add(new THREE.LineCurve3(new THREE.Vector3(-r, 2.5, z), new THREE.Vector3(-r, 9.6, z)))
      path.add(new THREE.CubicBezierCurve3(new THREE.Vector3(-r, 9.6, z), new THREE.Vector3(-r, 9.6 + r * 1.33, z), new THREE.Vector3(r, 9.6 + r * 1.33, z), new THREE.Vector3(r, 9.6, z))); path.add(new THREE.LineCurve3(new THREE.Vector3(r, 9.6, z), new THREE.Vector3(r, 2.5, z)))
      tubes.push(new THREE.TubeGeometry(path, 60, 0.055, 8))
    }
    const sheet = revolve([[0, 2.2], [1.64, 2.2], [1.64, 2.5], [0, 2.5]], open ? 0 : 0.1, Math.PI, 36), plates = open ? merge([4.2, 5.9, 7.6, 9.3].map(y => { const q = revolve([[0, y], [1.62, y], [1.62, y + 0.06], [0, y + 0.06]], 0, Math.PI, 30); return merge([q.body, q.caps]) })) : null
    const band = merge([3.4, 10.4, 13.7, 17.6].map(y => { const r = y < 12 ? 1.88 : 2.48, q = revolve([[r - 0.05, y], [r + 0.06, y], [r + 0.06, y + 0.22], [r - 0.05, y + 0.22]], open ? -0.25 : 0, open ? Math.PI + 0.25 : Math.PI * 2, 40); return merge([q.body, q.caps]) }))
    const legs = merge([0.6, 2.2, 3.9, 5.4].map(a => { const c = new THREE.CylinderGeometry(0.22, 0.22, 3.2, 12); c.translate(1.7 * Math.cos(a), -0.2, -1.7 * Math.sin(a)); return c }))
    return { s, tubes: tubes.length ? merge(tubes) : null, sheet: merge([sheet.body, sheet.caps]), plates, band, legs }
  }, [open])
  return <group>
    <mesh geometry={g.s.body} castShadow receiveShadow><meshStandardMaterial color="#c9cfd0" roughness={0.5} metalness={0.25} /></mesh>
    {open && <mesh geometry={g.s.caps}><meshStandardMaterial color="#c9774a" roughness={0.6} side={THREE.DoubleSide} /></mesh>}
    <mesh geometry={g.band} castShadow><Metal kind="steel" grain="brushed" rough={0.45} /></mesh>
    <mesh geometry={g.legs} castShadow><meshStandardMaterial color="#6b757b" roughness={0.6} metalness={0.3} /></mesh>
    <mesh geometry={g.sheet}><Metal kind="steel" grain="turned" /></mesh>
    {g.tubes && <mesh geometry={g.tubes} castShadow><Metal kind="copper" rough={0.35} /></mesh>}
    {g.plates && <mesh geometry={g.plates}><Metal kind="stainless" grain="brushed" /></mesh>}
  </group>
}
/** 主泵：泵壳在下，大电机在上 */
function Pump() {
  const g = useMemo(() => ({
    casing: revolve([[0, 0], [0.6, 0], [1.1, 0.4], [1.25, 1.1], [1.0, 1.8], [0.7, 2.0], [0, 2.0]], 0, Math.PI * 2, 36).body,
    motor: revolve([[0, 2.9], [1.0, 2.9], [1.05, 3.0], [1.05, 6.4], [0.9, 6.7], [0.5, 6.8], [0.5, 7.1], [0, 7.1]], 0, Math.PI * 2, 36).body,
    stand: merge([0, 1, 2, 3, 4, 5].map(i => { const a = i * Math.PI / 3, c = new THREE.CylinderGeometry(0.07, 0.07, 1.1, 10); c.translate(0.8 * Math.cos(a), 2.4, 0.8 * Math.sin(a)); return c })),
    fins: merge(Array.from({ length: 28 }, (_, i) => { const b = new THREE.BoxGeometry(0.12, 2.8, 0.04); b.translate(1.09, 4.7, 0); b.rotateY(i / 28 * Math.PI * 2); return b })),
  }), [])
  return <group>
    <mesh geometry={g.casing} castShadow><Metal kind="steel" grain="cast" /></mesh><mesh geometry={g.stand}><Metal kind="steel" /></mesh>
    <mesh geometry={g.motor} castShadow><meshPhysicalMaterial color="#2f6fa3" roughness={0.4} clearcoat={0.5} /></mesh><mesh geometry={g.fins} castShadow><meshPhysicalMaterial color="#2a638f" roughness={0.45} clearcoat={0.4} /></mesh>
  </group>
}
/** 稳压器：立式圆罐 */
function Pressurizer() {
  const g = useMemo(() => revolve([...arc(0, 1.3, 1.3, 1.3, -90, 0, 8), [1.3, 10], ...arc(0, 10, 1.3, 1.3, 6, 90, 8)], 0, Math.PI * 2, 36).body, [])
  return <mesh geometry={g} castShadow><meshStandardMaterial color="#b7c0c3" roughness={0.45} metalness={0.3} /></mesh>
}

/** 汽轮机厂房：钢架、屋面、后墙；里面一长串汽轮机和发电机，下面是凝汽器。朝镜头的一面敞开 */
function TurbineHall() {
  const H = HALL, L = H.x1 - H.x0, cx = (H.x0 + H.x1) / 2
  const g = useMemo(() => {
    const p: Part[] = [], col = '#8c979d', W = H.z1 - H.z0, cz = (H.z0 + H.z1) / 2
    // 柱子和屋架
    for (let i = 0; i <= 6; i++) {
      const x = H.x0 + i * L / 6
      for (const z of [H.z0 + 0.6, H.z1 - 0.6]) p.push({ p: [x, H.h / 2, z], s: [0.9, H.h, 0.7], c: col })
      p.push({ p: [x, H.h + 0.4, cz], s: [0.5, 0.3, W], c: col }, { p: [x, H.h - 1.7, cz], s: [0.4, 0.3, W], c: col })
      for (let z = H.z0 + 2; z < H.z1 - 1; z += 4) p.push({ p: [x, H.h - 0.6, z], s: [0.25, 2.4, 0.25], c: col, r: [((z - H.z0) / 4) % 2 < 1 ? 0.7 : -0.7, 0, 0] })
    }
    // 后墙、东西山墙的下半截，行车梁
    p.push({ p: [cx, H.h / 2, H.z0], s: [L, H.h, 0.4], c: '#b7c3c8' }, { p: [cx, 19, H.z1 - 1.4], s: [L, 0.9, 0.6], c: '#7d888e' }, { p: [cx, 19, H.z0 + 1.6], s: [L, 0.9, 0.6], c: '#7d888e' })
    p.push({ p: [H.x0, H.h / 2, cz - 7], s: [0.4, H.h, W - 14], c: '#aebbc1' }, { p: [H.x1, H.h / 2, cz - 7], s: [0.4, H.h, W - 14], c: '#aebbc1' })
    for (let x = H.x0 + 1; x < H.x1; x += 1) p.push({ p: [x, H.h / 2, H.z0 + 0.24], s: [0.12, H.h, 0.1], c: '#a3b0b6' })
    for (let x = H.x0 + 2; x < H.x1 - 4; x += 10) p.push({ p: [x + 3.5, 20.8, H.z0 + 0.3], s: [6.4, 2.4, 0.1], c: '#dff0f7' })
    // 运转层平台、支撑柱、栏杆
    p.push({ p: [cx + 1, H.deck - 0.5, -4], s: [L - 6, 1, 16], c: '#8f9a96' })
    for (let x = H.x0 + 6; x < H.x1 - 2; x += 8.6) for (const z of [-11, 3.4]) p.push({ p: [x, H.deck / 2 - 0.5, z], s: [1.1, H.deck - 1, 1.1], c: '#a5a8a2' })
    for (let x = H.x0 + 4.4; x < H.x1 - 2; x += 1.5) p.push({ p: [x, H.deck + 0.55, 3.9], s: [0.04, 1.1, 0.04], c: '#e0a81f', cyl: true })
    for (const y of [0.55, 1.08]) p.push({ p: [cx + 1, H.deck + y, 3.9], s: [0.045, L - 6.4, 0.045], c: '#e0a81f', cyl: true, r: [0, 0, Math.PI / 2] })
    // 行车
    for (const x of [80.5, 83.5]) p.push({ p: [x, 20.3, cz], s: [0.9, 1.5, W - 4], c: '#e2a51e' })
    p.push({ p: [82, 21.3, 0], s: [4, 1, 3], c: '#8a6a22' })
    const lathe = (pr: RY[], x: number) => { const q = revolve(pr, 0, Math.PI * 2, 40).body; q.rotateZ(-Math.PI / 2); q.translate(x, H.ax, H.az); return q }
    // 汽缸：高压缸小、两只低压缸大（上下都带水平中分面法兰），再接发电机
    const hp = lathe([[0, 0], [0.9, 0], [1.5, 0.8], [1.75, 2.2], [1.75, 5.4], [1.5, 6.8], [0.9, 7.6], [0, 7.6]], 43.6)
    const lp = merge([54.5, 67.5].map(x => lathe([[0, 0], [1.1, 0], [1.3, 0.8], [3.3, 2.0], [3.5, 2.5], [3.5, 8.5], [3.3, 9.0], [1.3, 10.2], [1.1, 11], [0, 11]], x)))
    const gen = merge([lathe([[0, 0], [1.2, 0], [2.0, 0.5], [2.1, 0.8], [2.1, 10], [2.0, 10.3], [1.2, 10.8], [0, 10.8]], 81), lathe([[0, 0], [0.8, 0], [1.0, 0.3], [1.0, 3], [0.7, 3.4], [0, 3.4]], 92.4)])
    const shaft = lathe([[0, 0], [0.42, 0], [0.42, 50], [0, 50]], 43)
    const fl: Part[] = [{ p: [47.4, H.ax, H.az], s: [7.2, 0.35, 4.1], c: '#5f6b72' }]
    for (const x of [60, 73]) { fl.push({ p: [x, H.ax, H.az], s: [10.4, 0.4, 8], c: '#5f6b72' }, { p: [x, H.deck + 1.4, H.az], s: [8, 3, 7.4], c: '#9fb0a6' }); for (let k = -4; k <= 4; k++) fl.push({ p: [x + k * 1.1, H.ax + 0.3, H.az + 3.75], s: [0.13, 0.4, 0.13], c: '#2c3338', cyl: true }) }
    fl.push({ p: [86.4, H.deck + 1, H.az], s: [10, 2.4, 3.6], c: '#50616d' }, { p: [47.4, H.deck + 0.9, H.az], s: [5, 2, 2.6], c: '#70807a' }, { p: [94, H.deck + 1, H.az], s: [3, 2, 1.8], c: '#50616d' })
    for (const x of [53, 66.4, 79.7]) fl.push({ p: [x, H.deck + 1.6, H.az], s: [1.1, 3.2, 2.4], c: '#58656c' })
    // 凝汽器：低压缸正下方的大箱子，前面剖开，露出一排排横着的管子
    const cond: Part[] = [], tubes: THREE.BufferGeometry[] = []
    cond.push({ p: [67, 4.5, -7.6], s: [24, 7.6, 0.3], c: '#5f7f8c' }, { p: [67, 0.8, -3.2], s: [24, 0.3, 9], c: '#5f7f8c' }, { p: [67, 8.2, -3.2], s: [24, 0.3, 9], c: '#5f7f8c' })
    for (const x of [55, 79]) cond.push({ p: [x, 4.5, -3.2], s: [0.5, 7.6, 9], c: '#4f6f7c' }, { p: [x + (x < 60 ? -1 : 1), 4.5, -3.2], s: [1.6, 6.6, 8.4], c: '#547786' })
    for (let y = 2; y < 7.2; y += 0.55) for (let z = -6.6; z < 1; z += 1.1) { const c = new THREE.CylinderGeometry(0.13, 0.13, 23.6, 8); c.rotateZ(Math.PI / 2); c.translate(67, y, z); tubes.push(c) }
    return { parts: mergeParts(p), hp, lp, gen, shaft, fl: mergeParts(fl), cond: mergeParts(cond), tubes: merge(tubes) }
  }, [H, L, cx])
  const roof = useMemo(() => { const q: Part[] = []; const W = H.z1 - H.z0; q.push({ p: [cx, H.h + 0.75, H.z0 + W * 0.36], s: [L + 1.2, 0.3, W * 0.72], c: '#5f7d90' }); for (let x = H.x0; x <= H.x1; x += 1.1) q.push({ p: [x, H.h + 0.95, H.z0 + W * 0.36], s: [0.18, 0.16, W * 0.72], c: '#557286' }); for (let x = H.x0 + 8; x < H.x1; x += 14) q.push({ p: [x, H.h + 1.7, H.z0 + W * 0.36], s: [6, 1.4, 3.4], c: '#9fadb4' }); return mergeParts(q) }, [H, L, cx])
  return <group>
    <mesh geometry={g.parts} castShadow receiveShadow><Painted rough={0.7} metal={0.1} /></mesh>
    <mesh geometry={roof} castShadow receiveShadow><Painted rough={0.5} metal={0.2} /></mesh>
    <mesh geometry={g.hp} castShadow receiveShadow><meshPhysicalMaterial color="#c8b26a" roughness={0.42} clearcoat={0.4} /></mesh>
    <mesh geometry={g.lp} castShadow receiveShadow><meshPhysicalMaterial color="#7fa392" roughness={0.42} clearcoat={0.4} /></mesh>
    <mesh geometry={g.gen} castShadow receiveShadow><meshPhysicalMaterial color="#3e6f9b" roughness={0.4} clearcoat={0.5} /></mesh>
    <mesh geometry={g.shaft}><Metal kind="steel" grain="turned" /></mesh>
    <mesh geometry={g.fl} castShadow receiveShadow><Painted rough={0.5} metal={0.25} /></mesh>
    <mesh geometry={g.cond} receiveShadow><Painted rough={0.55} metal={0.25} /></mesh>
    <mesh geometry={g.tubes} castShadow><Metal kind="copper" rough={0.4} /></mesh>
  </group>
}

/** 三路的管子：平时是本色（保温层的银灰、海水管的绿），拓展课和第 6 课里一段段染上颜色 */
function Pipes() {
  const { flow } = usePlant()
  const geo = useMemo(() => {
    const rad = { one: 0.48, two: 0.55, sea: 0.95 }
    return (['one', 'two', 'sea'] as const).map(k => ({ k, parts: LOOPS[k].map((pts, i) => pipe(pts, k === 'two' && i === 3 ? 0.34 : k === 'sea' && i === 1 ? 0.22 : rad[k], k === 'one' ? 1.2 : 1.8, 18)) }))
  }, [])
  const left = useMemo(() => merge([
    pipe([[-2.5, nozzle, -0.6], [-7.4, nozzle, -1.7], [-9.5, 9, -2.2], [-10.1, 9.9, -2.3]], 0.48, 1.2, 18), pipe([[-11.1, 9.9, -2.4], [-11.5, 7.2, -3.4], [-8.6, 7.2, -7.2], [-7, 7.2, -7.8], [-7, 10.2, -7.8]], 0.48, 1.2, 18), pipe([[-6.3, nozzle - 1.2, -7], [-4.6, nozzle - 0.2, -4.8], [-1.9, nozzle, -1.9]], 0.48, 1.2, 18),
    pipe([[-10.6, 29.6, -2.4], [-10.6, 33.4, -2.4], [-10.6, 33.4, -10.5], [14, 33.4, -10.5], [27.4, 33.4, -10.5], [27.4, 19, -4], [41, 19, -4], [46.4, 19, -4], [46.4, 14.4, -4]], 0.5, 1.8, 16),
    pipe([[3.4, 13, -1.4], [3.4, 15.5, -10], [4.6, 15.5, -11.6], [4.6, 19, -12]], 0.2, 1, 12),
  ]), [])
  const base = { one: '#cfd4d4', two: '#d7dadb', sea: '#3f8a74' }
  return <group>
    <mesh geometry={left} castShadow receiveShadow><meshStandardMaterial color="#cfd4d4" roughness={0.45} metalness={0.4} /></mesh>
    {geo.map(({ k, parts }) => parts.map((q, i) => {
      const n = parts.length, lit = clamp01(flow[k] * n - i)
      return <group key={`${k}${i}`}>
        <mesh geometry={q} castShadow receiveShadow><meshStandardMaterial color={lit >= 1 ? LOOP_COLOR[k] : base[k]} emissive={LOOP_COLOR[k]} emissiveIntensity={lit >= 1 ? 0.55 : 0} roughness={0.42} metalness={lit >= 1 ? 0 : 0.35} /></mesh>
      </group>
    }))}
  </group>
}

/** 远处的二号机组、辅助厂房、烟囱、计量楼和展厅的外观、办公楼 */
function OtherBuildings() {
  const g = useMemo(() => {
    const dome = revolve([[0, 0], [19.7, 0], [19.7, 36], ...arc(0, 36, 19.7, 19, 4, 90, 14)], 0, Math.PI * 2, 64).body
    const p: Part[] = [], wall = '#c4c8c6', g1 = '#8fb0c2'
    const house = (x: number, z: number, w: number, h: number, d: number, c = wall, floors = 0) => {
      p.push({ p: [x, h / 2, z], s: [w, h, d], c }, { p: [x, h + 0.35, z], s: [w + 0.5, 0.7, d + 0.5], c: '#9aa09e' })
      for (let f = 0; f < floors; f++) for (let i = 0; i < Math.floor(w / 3); i++) p.push({ p: [x - w / 2 + 1.6 + i * 3, 2.2 + f * 3.8, z + d / 2 + 0.04], s: [2.0, 1.7, 0.1], c: '#39566a' })
    }
    // 燃料厂房和辅助厂房贴着安全壳背面
    house(-4, -33, 34, 22, 22, '#bfc3bf'); house(26, -36, 18, 15, 18, '#b4bab9'); house(-30, -28, 14, 17, 22, '#b9beba', 0)
    // 二号机组的厂房
    house(-92, -70, 40, 22, 20, '#bfc3bf'); house(-38, -92, 60, 25, 30, '#aebbc1')
    for (let x = -67; x < -8; x += 2) p.push({ p: [x, 12.5, -76.9], s: [0.2, 25, 0.12], c: '#9babb2' })
    // 计量楼（两层，带窗）、展厅（玻璃幕墙）、办公楼
    house(-58, 22, 30, 9.5, 12, '#d5d3ca', 2); house(-106, -14, 34, 19, 14, '#cfcfc8', 4)
    p.push({ p: [-96, 4.5, 30], s: [24, 9, 15], c: g1 }, { p: [-96, 9.5, 30], s: [28, 0.9, 19], c: '#e1e2de' })
    for (let x = -107.5; x <= -84; x += 2) p.push({ p: [x, 4.5, 37.6], s: [0.16, 9, 0.16], c: '#d9dddd' })
    // 排气筒、储罐
    p.push({ p: [-18, 27, -42], s: [1.5, 54, 1.5], c: '#d8d8d2', cyl: true }, { p: [-18, 49, -42], s: [1.54, 3, 1.54], c: '#c23b2c', cyl: true }, { p: [-18, 42, -42], s: [1.54, 3, 1.54], c: '#c23b2c', cyl: true })
    for (const [x, z] of [[-34, 2], [-34, 13]]) p.push({ p: [x, 4.5, z], s: [4.4, 9, 4.4], c: '#dfe2e0', cyl: true }, { p: [x, 9.2, z], s: [4.5, 0.4, 4.5], c: '#b9bebc', cyl: true })
    return { dome, parts: mergeParts(p) }
  }, [])
  return <group>
    <mesh geometry={g.dome} position={[-78, 0, -48]} castShadow receiveShadow><meshStandardMaterial map={concreteTex(16)} color="#e2ded4" roughness={0.9} /></mesh>
    <mesh geometry={g.parts} castShadow receiveShadow><Painted rough={0.75} metal={0.04} /></mesh>
  </group>
}

/** 升压站和输电塔：变压器、构架、四座格构塔、下垂的导线 */
function Grid() {
  const g = useMemo(() => {
    const p: Part[] = [], s = '#8e999f'
    for (const x of [66, 78, 90]) { p.push({ p: [x, 2.6, -33], s: [6, 4.2, 4], c: '#7b8b90' }, { p: [x, 2.6, -36.4], s: [5, 3.6, 1.6], c: '#6a7a80' }); for (const d of [-1.7, 0, 1.7]) p.push({ p: [x + d, 6, -33], s: [0.2, 3, 0.2], c: '#7a4a3a', cyl: true }) }
    const bar = (a: V3, b: V3, w = 0.16) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()), e = new THREE.Euler().setFromQuaternion(q), m = A.add(B).multiplyScalar(0.5); p.push({ p: [m.x, m.y, m.z], s: [w, d.length(), w], c: s, r: [e.x, e.y, e.z] }) }
    for (let x = 62; x <= 94; x += 8) { bar([x, 0, -48], [x, 13, -48], 0.5); bar([x, 0, -58], [x, 13, -58], 0.5) } bar([62, 13, -48], [94, 13, -48], 0.5); bar([62, 13, -58], [94, 13, -58], 0.5)
    const wires: THREE.BufferGeometry[] = [], T: [number, number][] = [[78, -84], [56, -170], [20, -262], [-30, -350]], H = 44
    T.forEach(([x, z]) => {
      const w = (y: number) => 4.4 * (1 - y / H) + 0.7
      for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) bar([x + sx * w(0), 0, z + sz * w(0)], [x + sx * w(H), H, z + sz * w(H)], 0.34)
      for (let y = 0; y < H - 5; y += 5.5) for (const sz of [1, -1]) { bar([x - w(y), y, z + sz * w(y)], [x + w(y + 5.5), y + 5.5, z + sz * w(y + 5.5)]); bar([x + w(y), y, z + sz * w(y)], [x - w(y + 5.5), y + 5.5, z + sz * w(y + 5.5)]) }
      for (const y of [30, 36, 42]) { bar([x - 8, y, z], [x + 8, y, z], 0.34); for (const d of [-7.6, 7.6]) bar([x + d, y, z], [x + d, y - 2.6, z], 0.22) }
    })
    const span = (a: V3, b: V3, sag: number) => wires.push(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(...a), new THREE.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - sag, (a[2] + b[2]) / 2), new THREE.Vector3(...b)), 20, 0.09, 5))
    for (let i = 0; i < 3; i++) for (const y of [27.4, 33.4, 39.4]) for (const d of [-7.6, 7.6]) span([T[i][0] + d, y, T[i][1]], [T[i + 1][0] + d, y, T[i + 1][1]], 9)
    for (const d of [-7.6, 0, 7.6]) span([78 + d, 13, -58], [78 + d, 27.4, -84], 2)
    return { parts: mergeParts(p), wires: merge(wires) }
  }, [])
  return <group><mesh geometry={g.parts} castShadow><Painted rough={0.55} metal={0.4} /></mesh><mesh geometry={g.wires}><meshStandardMaterial color="#4b555b" roughness={0.6} /></mesh></group>
}

/** 海岸线（俯视，x、z）：北段是直的码头岸壁，往南拐成一段弧形的护岸 */
const COAST: [number, number][] = [[SHORE, -900], [SHORE, -60], [SHORE, 24], [104, 40], [94, 54], [78, 64], [40, 70], [-40, 74], [-110, 84], [-190, 112], [-330, 130], [-520, 220], [-1400, 320]]
/** 地面：厂区硬化地坪、道路、外围草地；海；后面的山 */
function Land() {
  const grass = useMemo(() => { const t = makeGround('#6b7a48', '88,104,58', '132,138,84', 9); t.repeat.set(0.03, 0.03); return t }, [])
  const ripple = useRipple(1 / 46, 0.004)
  const g = useMemo(() => {
    const flat = (pts: [number, number][]) => { const s = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z))), q = new THREE.ShapeGeometry(s); q.rotateX(-Math.PI / 2); return q }
    const land = flat([...COAST, [-1400, -900]])
    const yard = flat([[SHORE - 0.5, -66], [SHORE - 0.5, 24], [103, 39], [93, 52], [77, 61], [40, 66], [-40, 70], [-118, 78], [-124, -96], [40, -100], [96, -66]])
    const road: Part[] = [{ p: [-10, 0.06, 31], s: [226, 0.06, 8], c: '#4a5054' }, { p: [100, 0.07, -14], s: [7, 0.06, 92], c: '#4a5054' }, { p: [-46, 0.07, -20], s: [7, 0.06, 104], c: '#4a5054' }]
    for (let x = -118; x < 98; x += 7) road.push({ p: [x, 0.11, 31], s: [3.2, 0.02, 0.22], c: '#e4e2d4' })
    for (const z of [27.2, 34.8]) road.push({ p: [-10, 0.11, z], s: [224, 0.02, 0.16], c: '#e4e2d4' })
    for (let x = -112; x < 98; x += 18) road.push({ p: [x, 4.2, 36.4], s: [0.12, 8.4, 0.12], c: '#9aa4a8', cyl: true }, { p: [x, 8.4, 35.5], s: [0.2, 0.14, 2.2], c: '#9aa4a8' })
    // 岸壁
    const quay: Part[] = [{ p: [SHORE, -2.4, -22], s: [1.6, 6.4, 92], c: '#b8b5aa' }, { p: [SHORE, 0.75, -22], s: [1.8, 0.5, 92], c: '#cfcbbf' }]
    // 取水口：一座带拦污栅的小泵房，伸出水面的导流堤
    quay.push({ p: [SHORE - 4, 3.6, 8], s: [9, 7.2, 12], c: '#c4c8c6' }, { p: [SHORE - 4, 7.5, 8], s: [9.9, 0.7, 12.8], c: '#5f7d90' }, { p: [SHORE + 1.4, -1, 8], s: [2, 5, 10], c: '#9aa09c' }); for (let z = 3.6; z < 12.6; z += 0.6) quay.push({ p: [SHORE + 2.5, -0.6, z], s: [0.12, 5, 0.12], c: '#39444a' })
    return { land, yard, road: mergeParts(road), quay: mergeParts(quay) }
  }, [])
  // 山：一条条起伏的山脊，越高越偏灰绿，陡的地方露出岩石
  const hills = useMemo(() => {
    const q = new THREE.PlaneGeometry(2600, 800, 220, 70); q.rotateX(-Math.PI / 2); q.translate(-300, 0, -640)
    const p = q.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color()
    const n = (x: number, z: number) => Math.sin(x * 0.0081 + 1.3) * Math.cos(z * 0.0093 + x * 0.003) + 0.5 * Math.sin(x * 0.021 + z * 0.013 + 2) + 0.25 * Math.sin(x * 0.047 - z * 0.041) + 0.12 * Math.sin(x * 0.11 + z * 0.09 + 1)
    const h = (x: number, z: number) => { const d = clamp01((-z - 270) / 260), e = clamp01((SHORE - 30 - x) / 160); return Math.max(-3, (48 + 46 * n(x, z)) * d * d * (3 - 2 * d) * e * e * (3 - 2 * e) - 1) }
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = h(x, z), sl = Math.hypot(h(x + 4, z) - y, h(x, z + 4) - y) / 4; p.setY(i, y); c.set('#4c6138').lerp(new THREE.Color('#6d7853'), clamp01(y / 110)).lerp(new THREE.Color('#8d8573'), clamp01((sl - 0.42) * 3)).multiplyScalar(0.86 + 0.2 * n(x * 5, z * 5)); col.set([c.r, c.g, c.b], i * 3) }
    q.setAttribute('color', new THREE.BufferAttribute(col, 3)); q.computeVertexNormals(); return q
  }, [])
  return <group>
    <mesh geometry={g.land} position-y={-0.1} receiveShadow><meshStandardMaterial map={grass} roughness={0.95} /></mesh>
    <mesh geometry={g.yard} position-y={0} receiveShadow><meshStandardMaterial map={concreteTex(24)} color="#b3b2aa" roughness={0.9} /></mesh>
    <mesh geometry={g.road} receiveShadow><Painted rough={0.9} metal={0} /></mesh>
    <mesh geometry={g.quay} castShadow receiveShadow><Painted rough={0.85} metal={0.02} /></mesh>
    <mesh geometry={hills}><meshStandardMaterial vertexColors roughness={0.95} /></mesh>
    <mesh rotation-x={-Math.PI / 2} position={[0, -2.6, 0]}><planeGeometry args={[6000, 6000]} /><meshPhysicalMaterial color="#1d5a6c" roughness={0.16} metalness={0.05} normalMap={ripple} normalScale={new THREE.Vector2(0.16, 0.16)} envMapIntensity={1} /></mesh>
    <Rocks />
    <Trees />
  </group>
}
/** 护岸的块石，和一道伸进海里的防波堤 */
function Rocks() {
  const ref = useRef<THREE.InstancedMesh>(null), N = 1500
  const geo = useMemo(() => { const q = new THREE.IcosahedronGeometry(1, 1), p = q.attributes.position, m = new Map<string, number>(), r = rng(4); for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(2)).join(); if (!m.has(k)) m.set(k, 0.78 + r() * 0.4); const s = m.get(k)!; p.setXYZ(i, p.getX(i) * s, p.getY(i) * s * 0.75, p.getZ(i) * s) } q.computeVertexNormals(); return q }, [])
  useLayoutEffect(() => {
    const r = rng(12), o = new THREE.Object3D(), c = new THREE.Color(), pts = COAST.slice(2, 10).map(([x, z]) => new THREE.Vector3(x, 0, z)), shore = new THREE.CatmullRomCurve3(pts), wall = new THREE.CatmullRomCurve3([[SHORE + 2, 30], [150, 34], [186, 20], [206, -16], [210, -60]].map(([x, z]) => new THREE.Vector3(x, 0, z)))
    for (let i = 0; i < N; i++) {
      const w = i < 760, q = (w ? wall : shore).getPointAt(r()), off = (r() - 0.5) * (w ? 13 : 9), s = 1.1 + r() * 1.5
      const a = r() * 6.28; o.position.set(q.x + Math.cos(a) * Math.abs(off) * (w ? 1 : 0.8), w ? 1.4 - Math.abs(off) * 0.62 : -1.6 + r() * 1.4, q.z + Math.sin(a) * Math.abs(off) * 0.8 + (w ? 0 : 1.5)); o.rotation.set(r() * 6, r() * 6, r() * 6); o.scale.set(s * (0.8 + r() * 0.6), s * 0.8, s); o.updateMatrix()
      ref.current!.setMatrixAt(i, o.matrix); ref.current!.setColorAt(i, c.set('#8f8c82').multiplyScalar(0.7 + r() * 0.5))
    }
    ref.current!.instanceMatrix.needsUpdate = true; if (ref.current!.instanceColor) ref.current!.instanceColor.needsUpdate = true
  }, [])
  return <instancedMesh ref={ref} args={[geo, undefined, N]} castShadow receiveShadow frustumCulled={false}><meshStandardMaterial roughness={0.95} flatShading /></instancedMesh>
}
/** 树：一棵由七八团叶子堆成，边缘不齐；沿路和厂界成排，山脚成片 */
function Trees() {
  const ref = useRef<THREE.InstancedMesh>(null), trunk = useRef<THREE.InstancedMesh>(null), N = 420
  const [leaf, stem] = useMemo(() => {
    const r = rng(31), gs = Array.from({ length: 9 }, (_, i) => { const q = new THREE.IcosahedronGeometry(1.5 + r() * 0.7, 3), p = q.attributes.position; for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k), n = 1 + 0.16 * Math.sin(x * 5.1 + i) * Math.sin(y * 4.3 + i * 2) + 0.1 * Math.sin(z * 8.7 + x * 6) + 0.06 * Math.sin(y * 15 + z * 13); p.setXYZ(k, x * n, y * n * 0.86, z * n) } q.computeVertexNormals(); const a = i / 8 * 6.28; q.translate(i ? Math.cos(a) * 1.6 : 0, i ? 4.4 + r() * 2 : 6.9, i ? Math.sin(a) * 1.6 : 0); return q })
    const s = new THREE.CylinderGeometry(0.16, 0.28, 4.4, 8); s.translate(0, 2.2, 0); return [merge(gs), s]
  }, [])
  useLayoutEffect(() => {
    const r = rng(8), o = new THREE.Object3D(), c = new THREE.Color()
    for (let i = 0; i < N; i++) {
      let x: number, z: number, s = 0.8 + r() * 0.5
      if (i < 26) { x = -116 + i * 8.2; z = 40.5 } else if (i < 60) { x = -128 - r() * 8; z = 70 - (i - 26) * 5 } else { x = -420 + r() * 480; z = -108 - r() * 190; s *= 1.25 }
      o.position.set(x + (r() - 0.5), 0, z + (r() - 0.5)); o.rotation.y = r() * 6; o.scale.set(s, s * (0.85 + r() * 0.3), s); o.updateMatrix(); ref.current!.setMatrixAt(i, o.matrix); trunk.current!.setMatrixAt(i, o.matrix)
      ref.current!.setColorAt(i, c.set('#3f5a2e').lerp(new THREE.Color('#5f7540'), r()).multiplyScalar(0.8 + r() * 0.3))
    }
    for (const m of [ref.current!, trunk.current!]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true }
  }, [])
  return <><instancedMesh ref={ref} args={[leaf, undefined, N]} castShadow frustumCulled={false}><meshStandardMaterial roughness={0.95} /></instancedMesh><instancedMesh ref={trunk} args={[stem, undefined, N]} frustumCulled={false}><meshStandardMaterial color="#5b4a38" roughness={0.95} /></instancedMesh></>
}

/** 汽轮机厂房外的功率屏 */
function PowerBoard() {
  const { power } = usePlant()
  const t = useMemo(() => makeSign(power ? ['热功率 3.0×10⁹ W', '电功率 1.0×10⁹ W'] : ['一号机组', '压水堆核电站'], '#0c1512', power ? '#8dffbd' : '#9fb4ac', 768, 260, power), [power])
  return <group position={[67, 30.4, HALL.z0 + 24.5]}>
    <RoundedBox args={[22, 7.6, 0.8]} radius={0.2} castShadow><meshStandardMaterial color="#2b3439" roughness={0.5} metalness={0.4} /></RoundedBox>
    <mesh position-z={0.42}><planeGeometry args={[21, 7.1]} /><meshBasicMaterial map={t} toneMapped={false} /></mesh>
    {[-8, 8].map(x => <mesh key={x} position={[x, -4.6, -0.2]}><cylinderGeometry args={[0.25, 0.25, 3, 10]} /><Metal kind="steel" /></mesh>)}
  </group>
}

export function Plant() {
  const { rods } = usePlant()
  return <group scale={P}>
    <Land />
    <Containment /><Inner />
    <group position-y={PIT}><Vessel rods={rods} /></group>
    <group position={[SG.x, SG.y, SG.z]}><SteamGen open /></group><group position={[-SG.x, SG.y, SG.z]}><SteamGen /></group>
    <group position={[7, 10, -7.8]}><Pump /></group><group position={[-7, 10, -7.8]}><Pump /></group>
    <group position={[4.6, 19, -12]}><Pressurizer /></group>
    <TurbineHall /><Pipes /><OtherBuildings /><Grid /><PowerBoard />
  </group>
}
