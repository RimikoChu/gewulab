// 拓展课用的东西：沙盘边上的小机场和一架货机、到货的一箱花、市中心的奶茶街。
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Kit, Model, blob, rng, shadeY, useKit } from './kit'
import { AIR, ground } from './layout'
import { SLOT } from './city'

function airport(k: Kit) {
  const y = ground(AIR.x, AIR.z) + 0.01
  k.at(AIR.x, y, AIR.z, 0, q => {
    q.box(7.4, 0.012, 0.34, -0.9, 0, 3.75, '#4b4e51'); for (let i = 0; i < 18; i++) q.box(0.2, 0.002, 0.014, -4.4 + i * 0.41, 0.012, 3.75, '#e9e6dc')
    q.box(8.6, 0.014, 0.52, 0, 0, 0.5, '#55585b'); for (let i = 0; i < 20; i++) q.box(0.22, 0.002, 0.024, -3.9 + i * 0.41, 0.014, 0.5, '#f2efe6'); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) q.box(0.3, 0.002, 0.034, s * 4.1, 0.014, 0.31 + i * 0.076, '#f2efe6')
    q.box(3.0, 0.014, 0.95, 1.0, 0, -0.35, '#a9a69d').box(0.3, 0.012, 0.5, -0.2, 0, 0.1, '#6a6d70').box(0.3, 0.012, 0.5, 2.2, 0, 0.1, '#6a6d70')
    q.shed(1.2, 0.3, 0.5, 1.7, 0.014, -0.78, { wall: '#eef1f2', roof: '#4d7f9a', door: 4 }).bld('office', 0.9, 0.22, 0.34, 0.4, 0.014, -0.8, { floors: 3, bay: 0.08, wall: '#eaf3f5' })
    q.turn([[0.06, 0], [0.045, 0.5], [0.12, 0.6], [0.14, 0.7], [0.15, 0.71], [0.09, 0.78], [0, 0.79]], -0.28, 0.014, -0.8, '#f1efe9'); q.cyl(0.138, 0.07, -0.28, 0.62, -0.8, '#3a5362', 'paint', 0.146)
  })
}
export function Airport() { const p = useKit('airport', airport, 4); return <Model parts={p} /> }

/** 货机：机头朝 +x */
function plane(k: Kit) {
  const g = new THREE.CapsuleGeometry(0.1, 1.0, 10, 24); g.rotateZ(Math.PI / 2); g.translate(0, 0.17, 0); k.add('paint', g, '#f4f5f4')
  k.box(1.05, 0.02, 0.202, 0, 0.165, 0, '#2f8fa8').box(0.05, 0.03, 0.12, 0.54, 0.2, 0, '#25343f')
  const wing = (s: number, L: number, c0: number, c1: number, x: number, y: number, sw: number, t: number) => { const h = new THREE.Shape(); h.moveTo(x + c0 / 2, 0); h.lineTo(x + c0 / 2 - sw, L); h.lineTo(x + c0 / 2 - sw - c1, L); h.lineTo(x - c0 / 2, 0); const e = new THREE.ExtrudeGeometry(h, { depth: t, bevelEnabled: false }); e.rotateX(Math.PI / 2); if (s < 0) e.scale(1, 1, -1); e.computeVertexNormals(); e.translate(0, y, 0); return e }
  for (const s of [1, -1]) { k.add('paint', wing(s, 0.74, 0.3, 0.1, 0.06, 0.15, 0.34, 0.022), '#dfe3e4').add('paint', wing(s, 0.27, 0.16, 0.07, -0.5, 0.22, 0.13, 0.014), '#dfe3e4'); for (const z of [0.24, 0.46]) { const e = new THREE.CylinderGeometry(0.038, 0.034, 0.15, 16); e.rotateZ(Math.PI / 2); e.translate(0.14 - z * 0.45, 0.1, s * z); k.add('metal', e, '#b9c2c6') } }
  const f = new THREE.Shape(); f.moveTo(-0.38, 0); f.lineTo(-0.62, 0.3); f.lineTo(-0.72, 0.3); f.lineTo(-0.62, 0); const e = new THREE.ExtrudeGeometry(f, { depth: 0.02, bevelEnabled: false }); e.translate(0, 0.23, -0.01); k.add('paint', e, '#2f8fa8')
  for (const [x, z] of [[0.42, 0], [-0.06, 0.09], [-0.06, -0.09]]) k.cyl(0.012, 0.1, x, 0.01, z, '#5b6265').box(0.04, 0.03, 0.03, x, 0, z, '#1d1f21')
}
/** fly：滑跑、起飞、绕出去再回来；不飞时停在机坪上装花 */
export function Plane({ fly }: { fly: boolean }) {
  const p = useKit('plane', plane, 4), ref = useRef<THREE.Group>(null), t = useRef(0), y0 = ground(AIR.x, AIR.z) + 0.03
  useFrame((_, dt) => {
    const g = ref.current; if (!g) return; if (!fly) { t.current = 0; g.position.set(AIR.x + 0.6, y0, AIR.z - 0.25); g.rotation.set(0, 0.35, 0); return }
    t.current += Math.min(dt, 1 / 30); const q = t.current % 11, s = Math.min(q, 9), x = -3.9 + 0.42 * s * s, up = Math.max(0, s - 3)
    g.position.set(AIR.x + x, y0 + 0.16 * up * up, AIR.z + 0.5 - 0.02 * up * up); g.rotation.set(0, 0, Math.min(0.3, up * 0.14)); g.visible = q < 9
  })
  return <group ref={ref}><Model parts={p} scale={1.25} /></group>
}
/** 到货的一箱花：wilt 越大越蔫 */
function crate(k: Kit, wilt: number) {
  const r = rng(6), C = ['#e84a6a', '#f2c230', '#f7f2ec', '#b85ad0', '#f08038', '#f29ac0'], q = new THREE.Color(), b = new THREE.Color('#7a5a30')
  k.box(1.5, 0.06, 1.0, 0, 0, 0, '#e8e3d8')
  k.box(1.26, 0.3, 0.03, 0, 0.06, 0.4, '#c79a62').box(1.26, 0.3, 0.03, 0, 0.06, -0.4, '#c79a62').box(0.03, 0.3, 0.8, 0.62, 0.06, 0, '#b98a52').box(0.03, 0.3, 0.8, -0.62, 0.06, 0, '#b98a52').box(1.2, 0.04, 0.76, 0, 0.06, 0, '#8a6a40')
  for (let i = 0; i < 12; i++) for (let j = 0; j < 8; j++) {
    const x = -0.53 + i * 0.096 + (r() - 0.5) * 0.03, z = -0.33 + j * 0.094 + (r() - 0.5) * 0.03, h = 0.36 + 0.07 * r() - 0.14 * wilt * r(), tx = x + (r() - 0.5) * 0.36 * wilt, tz = z + (r() - 0.5) * 0.36 * wilt
    k.rod([x, 0.1, z], [tx, 0.1 + h, tz], 0.006, wilt > 0.6 ? '#8a7a3a' : '#5c8a3c', 'paint', 5)
    q.set(C[(i + Math.floor(j / 2) * 2) % 6]).lerp(b, wilt * (0.55 + 0.45 * r())); const g = blob(3).clone(), s = 0.05 * (1 - 0.35 * wilt); g.scale(s, s * (0.8 - 0.3 * wilt), s); g.translate(tx, 0.12 + h, tz); k.add('paint', shadeY(g, `#${q.getHexString()}`, h + 0.04, h + 0.17))
    if (j % 2 === i % 2) { const l = blob(2).clone(); l.scale(0.034, 0.012, 0.02); l.rotateZ(wilt ? -0.7 : 0.5); l.translate(tx + 0.03, 0.02 + h, tz); k.add('paint', l, wilt > 0.6 ? '#8f7f3c' : '#4f8a3a') }
  }
}
export function Crate({ wilt, ...rest }: { wilt: number } & React.JSX.IntrinsicElements['group']) { const p = useKit(`crate${wilt}`, k => crate(k, wilt), 3); return <Model parts={p} {...(rest as object)} /> }

/** 奶茶街：一条步行街，一溜六间铺面；n 间是奶茶店，别的是关着门的空铺 */
function street(k: Kit, n: number) {
  k.box(2.15, 0.03, 2.15, 0, -0.005, 0, '#c9bfae'); for (let i = 0; i < 14; i++) k.box(0.006, 0.002, 1.1, -1.0 + i * 0.154, 0.025, 0.42, '#a89e8d'); for (let j = 0; j < 7; j++) k.box(2.1, 0.002, 0.006, 0, 0.025, -0.08 + j * 0.16, '#a89e8d')
  const S = ['#e8739a', '#3fa38a', '#e8a23a', '#7a6ad0', '#4a9ad0', '#d05a48'], ord = [2, 3, 1, 4, 0, 5]
  for (let i = 0; i < 6; i++) {
    const x = -0.85 + i * 0.34, on = ord.indexOf(i) < n, c = S[i]
    k.box(0.33, 0.62 + (i % 3) * 0.07, 0.5, x, 0.025, -0.55, ['#f0e6d6', '#e6d2bd', '#efe9dd'][i % 3]); for (let f = 0; f < 1 + (i % 2); f++) for (const s of [-0.075, 0.075]) k.box(0.085, 0.11, 0.01, x + s, 0.39 + f * 0.17, -0.298, '#56707e')
    if (on) {
      k.box(0.28, 0.2, 0.012, x, 0.04, -0.297, '#ffe6b0', 'glow').box(0.31, 0.07, 0.04, x, 0.255, -0.285, c).box(0.3, 0.018, 0.16, x, 0.235, -0.22, c); for (let q = 0; q < 4; q++) k.box(0.036, 0.0185, 0.161, x - 0.11 + q * 0.074, 0.2355, -0.22, '#ffffff')
      k.box(0.26, 0.08, 0.05, x, 0.025, -0.25, '#8a5a3a').box(0.27, 0.01, 0.06, x, 0.105, -0.25, '#e8dcc6')
      // 门头上一只大奶茶杯
      k.turn([[0.028, 0], [0.042, 0.1], [0.046, 0.102], [0.046, 0.112], [0.02, 0.126], [0, 0.128]], x, 0.325, -0.26, '#f2dcb8'); k.cyl(0.034, 0.045, x, 0.34, -0.26, '#b87a48', 'paint', 0.0395, 20).rod([x, 0.44, -0.26], [x + 0.02, 0.52, -0.26], 0.005, c); for (let q = 0; q < 3; q++) k.cyl(0.011, 0.04, x - 0.07 + q * 0.06, 0.115, -0.25, ['#e8b27a', '#f29ac0', '#8fc07a'][q], 'paint', 0.014, 10)
    } else { k.box(0.28, 0.2, 0.012, x, 0.04, -0.297, '#8f969a'); for (let q = 0; q < 9; q++) k.box(0.28, 0.004, 0.004, x, 0.05 + q * 0.021, -0.289, '#757c80'); k.box(0.31, 0.07, 0.03, x, 0.255, -0.287, '#b4b0a6') }
  }
  for (const x of [-0.95, 0.95]) k.tree(x, 0.025, 0.85, 0.75); for (const x of [-0.4, 0.4]) { k.box(0.2, 0.02, 0.07, x, 0.06, 0.8, '#9a6a40').box(0.02, 0.04, 0.06, x - 0.07, 0.025, 0.8, '#55595c').box(0.02, 0.04, 0.06, x + 0.07, 0.025, 0.8, '#55595c') }
}
export function TeaStreet({ n }: { n: number }) { const p = useKit(`street${n}`, k => street(k, n), 3); return <Model parts={p} position={[SLOT.core.x, ground(SLOT.core.x, SLOT.core.z) + 0.02, SLOT.core.z]} /> }
/** 街上的人站在哪：多半在开着的店前排队，其余的在街上走 */
export function crowd(n: number, people: number): [number, number, number][] {
  const r = rng(17), y = ground(SLOT.core.x, SLOT.core.z) + 0.046, ord = [2, 3, 1, 4, 0, 5]
  return Array.from({ length: people }, (_, i) => { const q = i < people * 0.62, s = ord[i % n], x = q ? -0.85 + s * 0.34 + (r() - 0.5) * 0.1 : -0.95 + 1.9 * r(), z = q ? -0.13 + Math.floor(i / n) * 0.1 : 0.15 + 0.6 * r(); return [SLOT.core.x + x, y, SLOT.core.z + Math.min(0.75, z)] })
}
