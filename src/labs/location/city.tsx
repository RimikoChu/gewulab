// 沙盘上的城市、县城和村子。城市分三圈：中心区是一簇高楼，城区是成片的多层住宅、一所大学，郊区是厂房、仓库和村庄。
// 第 7 课要摆店的三块空地（SLOT）平时是街心广场和空地。
import { useMemo } from 'react'
import * as THREE from 'three'
import { blob, Kit, Many, mat, Model, rng, shadeY, useKit, type Inst } from './kit'
import { CITY, COUNTY, PARK, PLOT_AT, QUAY, AIR, ground, hwZ, noise, riverW, riverZ, roadZ } from './layout'
import { useJob } from './job'
import type { Zone } from './physics'

/** 第 7 课三圈里摆店的空地 */
export const SLOT: Record<Zone, { x: number; z: number }> = { core: { x: 17.57, z: -1.87 }, town: { x: 14.13, z: -1.44 }, edge: { x: 9.3, z: -1.2 } }
/** 大学校园；平时城区西北角的一块 */
export const UNI = { x: 14.2, z: -4.0 }
const near = (x: number, z: number, p: { x: number; z: number }, r: number) => Math.abs(x - p.x) < r && Math.abs(z - p.z) < r

const TOWER = ['#dfe8ee', '#cfe0e6', '#e8e2d6', '#bfd0dc', '#f0ece2', '#d2dcd2']
const WALL = ['#f4eee2', '#ecdcc6', '#e3d0bd', '#f2f0ec', '#dfe2e0', '#e9d3c2', '#f0e3cd']
/** 一栋高楼：裙房、塔楼、退台、楼顶的设备和天线 */
function tower(k: Kit, x: number, z: number, w: number, h: number, i: number, y: number) {
  const c = TOWER[i % TOWER.length], d = w * (0.85 + 0.3 * ((i * 7) % 5) / 5), fl = Math.round(h / 0.045)
  k.bld('office', w * 1.25, 0.16, d * 1.2, x, y, z, { floors: 3, bay: 0.06, wall: '#e9e4d8', roof: '#b9b4aa' })
  if (i % 3 === 0) { k.bld('office', w, h * 0.66, d, x, y + 0.16, z, { floors: Math.round(fl * 0.66), bay: 0.045, wall: c }); k.bld('office', w * 0.74, h * 0.34, d * 0.74, x, y + 0.16 + h * 0.66, z, { floors: Math.round(fl * 0.34), bay: 0.045, wall: c }); k.cyl(0.012, 0.34, x, y + 0.16 + h, z, '#c9ced2', 'metal', 0.004, 8) }
  else if (i % 3 === 1) { const g = new THREE.CylinderGeometry(w * 0.5, w * 0.54, h, 28, 1, true), uv = g.attributes.uv; for (let q = 0; q < uv.count; q++) uv.setXY(q, uv.getX(q) * 4, uv.getY(q) * fl / 8); g.translate(x, y + 0.16 + h / 2, z); k.add('office', g, c); k.cyl(w * 0.5, 0.03, x, y + 0.16 + h, z, '#d9dcdc', 'paint', w * 0.46, 28) }
  else { k.bld('office', w, h, d, x, y + 0.16, z, { floors: fl, bay: 0.045, wall: c }); k.box(w * 0.5, 0.07, d * 0.4, x, y + 0.16 + h, z, '#bfc2c2').cyl(w * 0.12, 0.05, x + w * 0.25, y + 0.16 + h, z + d * 0.25, '#e4e6e6'); for (const s of [1, -1]) k.box(0.018, h, 0.018, x + s * w * 0.5, y + 0.16, z + d * 0.5, '#f4f4f0').box(0.018, h, 0.018, x + s * w * 0.5, y + 0.16, z - d * 0.5, '#f4f4f0') }
}
/** 一栋多层住宅：板楼，单元门，楼顶水箱 */
function flats(k: Kit, x: number, z: number, w: number, d: number, fl: number, i: number, ry: number, y: number) {
  const h = fl * 0.052
  k.at(x, y, z, ry, q => {
    q.bld('resi', w, h, d, 0, 0, 0, { floors: fl, bay: 0.065, wall: WALL[i % WALL.length], roof: i % 4 === 0 ? '#a8604a' : '#b1aca3' })
    for (let s = 0; s < 2; s++) q.box(0.07, 0.05, 0.05, (s - 0.5) * w * 0.5, h, 0, '#d9d3c7').box(0.05, 0.035, 0.03, (s - 0.5) * w * 0.5, 0, d / 2, '#5a6066')
  })
}

/** 整座城：一块块街区。树另外用成片的画法 */
function* buildCity() {
  const k = new Kit(), trees: Inst[] = [], r = rng(41), tree = (x: number, z: number, y: number, s = 1) => { const a = (0.05 + 0.035 * r()) * s; trees.push({ p: [x, y + a * 0.9, z], s: [a, a * 1.25, a], ry: r() * 6, c: new THREE.Color('#5f8a3c').lerp(new THREE.Color('#3b6630'), r()) }) }
  const P = 0.86, B = 0.68
  let n = 0
  for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) {
    const x = CITY.x + i * P, z = CITY.z + j * P, rc = Math.hypot(i, j) * P
    if (rc > 5.1 || z > riverZ(x) - riverW(x) - 0.62) continue
    const y = ground(x, z) + 0.004
    if (++n % 8 === 0) yield
    if (near(x, z, SLOT.core, 1.05) || near(x, z, SLOT.town, 1.05) || near(x, z, UNI, 0.95)) continue
    k.box(B, 0.016, B, x, y, z, rc < 1.95 ? '#c9c4ba' : '#b9b7a6')
    const t = y + 0.016
    const front = z > SLOT.core.z + 0.9 && z < SLOT.core.z + 2.0 && Math.abs(x - SLOT.core.x + 0.2) < 1.35          // 广场正前面一排是绿地，好看得见广场
    if (front || ((i + j * 3 + 40) % 11 === 0 && rc > 1)) {           // 街心公园
      k.box(B * 0.92, 0.008, B * 0.92, x, t, z, '#7d9a52').cyl(0.12, 0.01, x, t + 0.008, z, '#5d9db0', 'paint', 0.12, 24)
      for (let q = 0; q < (front ? 7 : 12); q++) tree(x + (r() - 0.5) * B * 0.85, z + (r() - 0.5) * B * 0.85, t, front ? 0.85 : 1.2); continue
    }
    if (rc < 1.95) {
      let h = (2.3 - rc * 0.62) * (0.62 + 0.5 * r()); if ((z > SLOT.core.z + 0.9 || x < SLOT.core.x - 0.9) && near(x, z, SLOT.core, 2.4)) h = Math.min(h, 0.42)   // 广场南面、西面的楼矮一些，看得见广场
      if (r() < 0.45) tower(k, x, z, 0.34, h, n, t)
      else { tower(k, x - 0.16, z - 0.12, 0.23, h * 0.95, n + 1, t); tower(k, x + 0.17, z + 0.13, 0.22, h * 0.7, n + 3, t) }
      for (const [a, b] of [[-1, 1], [1, -1]]) tree(x + a * 0.3, z + b * 0.3, t)
    } else {
      const hi = rc < 3 ? 9 : 6, ew = r() < 0.75, m = 3
      if ((n * 7) % 5 === 0) { k.bld('shop', B * 0.86, 0.2, 0.2, x, t, z + 0.2, { floors: 3, bay: 0.1 }); flats(k, x - 0.14, z - 0.12, 0.26, 0.16, hi + 4, n, 0, t); flats(k, x + 0.17, z - 0.12, 0.22, 0.16, hi + 2, n + 2, 0, t) }
      else for (let q = 0; q < m; q++) { const o = (q - 1) * 0.215; flats(k, x + (ew ? 0 : o), z + (ew ? o : 0), 0.54, 0.105, Math.round(hi * (0.7 + 0.5 * r())), n + q, ew ? 0 : Math.PI / 2, t) }
      for (let q = 0; q < 5; q++) tree(x + (r() - 0.5) * B, z + (r() < 0.5 ? -1 : 1) * B * 0.47, t)
    }
  }
  yield
  // 江边的步道和护岸
  for (let i = 0; i < 46; i++) { const x = CITY.x - 4.4 + i * 0.2, z = riverZ(x) - riverW(x) - 0.22, z2 = riverZ(x + 0.2) - riverW(x + 0.2) - 0.22; k.beam([x, 0.19, z], [x + 0.2, 0.19, z2], 0.14, 0.05, '#cfcabf'); if (i % 2 === 0) tree(x, z - 0.16, 0.2, 1.1) }
  return { parts: k.done(), trees }
}
/** 三块空地平时的样子：中心区是带喷泉的广场，城区是一块运动场和绿地，郊区是草地 */
const PLAZA: Record<'core' | 'town', (k: Kit) => void> = { core: k => plaza(k, 'core'), town: k => plaza(k, 'town') }
function plaza(k: Kit, w: 'core' | 'town') {
  const gy = (p: { x: number; z: number }) => ground(p.x, p.z) + 0.006
  if (w === 'core') k.at(SLOT.core.x, gy(SLOT.core), SLOT.core.z, 0, q => { q.box(2.1, 0.02, 2.1, 0, 0, 0, '#cfc8ba'); for (const a of [1, -1]) for (const b of [1, -1]) q.box(0.7, 0.012, 0.7, a * 0.62, 0.02, b * 0.62, '#7d9a52'); q.turn([[0.34, 0], [0.34, 0.05], [0.3, 0.05], [0.3, 0.02], [0, 0.02]], 0, 0.02, 0, '#e6e1d6', 'paint', 36).cyl(0.3, 0.008, 0, 0.045, 0, '#5d9db0', 'paint', 0.3, 32).turn([[0.05, 0], [0.04, 0.1], [0.12, 0.13], [0, 0.14]], 0, 0.04, 0, '#e6e1d6'); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2 + 0.2; q.tree(Math.cos(a) * 0.86, 0.02, Math.sin(a) * 0.86, 0.62) } })
  else k.at(SLOT.town.x, gy(SLOT.town), SLOT.town.z, 0, q => { q.box(2.1, 0.02, 2.1, 0, 0, 0, '#c4c4b2').box(1.96, 0.01, 1.96, 0, 0.02, 0, '#8aa45c'); for (let i = 0; i < 3; i++) { q.box(0.5, 0.008, 0.28, -0.6 + i * 0.6, 0.03, 0.62, i % 2 ? '#3f7aa0' : '#b1553f'); q.box(0.46, 0.002, 0.006, -0.6 + i * 0.6, 0.038, 0.62, '#ffffff') } for (let i = 0; i < 18; i++) q.tree(-0.85 + (i % 6) * 0.34, 0.03, -0.8 + Math.floor(i / 6) * 0.42, 0.6 + (i % 3) * 0.12) })
}
/** hide：这一圈的空地让给这一课摆上来的模型 */
export function Plaza({ hide = '' }: { hide?: string }) { const a = useKit('plaza1', PLAZA.core, 4), b = useKit('plaza2', PLAZA.town, 4); return <>{hide !== 'core' && <Model parts={a} />}{hide !== 'town' && <Model parts={b} />}</> }
/** 大学：主楼、图书馆、教学楼、操场、林荫道 */
function campus(k: Kit) {
  const y = ground(UNI.x, UNI.z) + 0.004
  k.at(UNI.x, y, UNI.z, 0, q => {
    q.box(1.62, 0.016, 1.62, 0, 0, 0, '#93a869').box(0.16, 0.006, 1.5, -0.3, 0.016, 0, '#d8d2c4').box(1.5, 0.006, 0.12, 0, 0.016, 0.12, '#d8d2c4')
    q.bld('resi', 0.5, 0.3, 0.16, -0.3, 0.02, -0.5, { floors: 5, bay: 0.06, wall: '#c98a6a', roof: '#8b4a38' }).bld('resi', 0.16, 0.46, 0.18, -0.3, 0.02, -0.48, { floors: 8, bay: 0.06, wall: '#d09474', roof: '#8b4a38' })
    q.bld('office', 0.34, 0.2, 0.34, -0.3, 0.02, 0.48, { floors: 4, bay: 0.05, wall: '#f2efe6' })
    for (const z of [-0.16, 0.3]) q.bld('resi', 0.14, 0.2, 0.34, -0.66, 0.02, z, { floors: 4, bay: 0.06, wall: '#c98a6a', roof: '#8b4a38' })
    for (const z of [-0.62, -0.4]) q.bld('resi', 0.5, 0.24, 0.1, 0.46, 0.02, z, { floors: 5, bay: 0.06, wall: '#d9a184', roof: '#8b4a38' })
    const g = new THREE.Shape(), a = 0.17, L = 0.3; g.absarc(L / 2, 0, a, -Math.PI / 2, Math.PI / 2, false); g.absarc(-L / 2, 0, a, Math.PI / 2, Math.PI * 1.5, false)
    const track = new THREE.ShapeGeometry(g, 16); track.rotateX(-Math.PI / 2); track.translate(0.46, 0.024, 0.46); q.add('paint', track, '#b1553f')
    const lawn = new THREE.ShapeGeometry(g, 16); lawn.scale(0.72, 0.62, 1); lawn.rotateX(-Math.PI / 2); lawn.translate(0.46, 0.028, 0.46); q.add('paint', lawn, '#6f9a45')
  })
}
/** 县城：三到六层的楼，一条主街，一座钟楼 */
function* county(k: Kit) {
  const r = rng(19), y = ground(COUNTY.x, COUNTY.z) + 0.004
  for (let i = -3; i <= 3; i++) for (let j = -2; j <= 1; j++) {
    const x = COUNTY.x + i * 0.78, z = COUNTY.z + 0.35 + j * 0.74; if (Math.hypot(i / 3.4, (j + 0.5) / 2.2) > 1) continue
    k.box(0.62, 0.014, 0.58, x, y, z, '#bdb9a8')
    const m = 2 + Math.floor(r() * 2)
    for (let q = 0; q < m; q++) flats(k, x, z + (q - (m - 1) / 2) * 0.2, 0.5, 0.11, 3 + Math.floor(r() * 4), i * 3 + j + q + 20, 0, y + 0.014)
    yield
  }
}
/** 县城迁来工厂以后长出来的新楼 */
function newTown(k: Kit) {
  const y = ground(COUNTY.x, COUNTY.z) + 0.004
  ;[[-2.9, -0.4], [-2.2, -1.35], [2.4, -1.35], [3.0, -0.4], [0.8, -1.45], [-0.8, -1.45], [2.6, 1.2], [-2.6, 1.2]].forEach(([a, b], i) => { k.box(0.6, 0.014, 0.5, COUNTY.x + a, y, COUNTY.z + 0.3 + b, '#c9c4b4'); flats(k, COUNTY.x + a, COUNTY.z + 0.3 + b, 0.3, 0.2, 11 + (i % 3) * 2, i, 0, y + 0.014) })
}

/** 平原上的村子和农舍：白墙灰瓦的小屋，一簇一簇 */
function* villages() {
  const r = rng(5), wall: Inst[] = [], roof: Inst[] = []
  for (let v = 0; v < 64; v++) {
    const cx = -4 + r() * 33, cz = -12 + r() * 24
    for (let i = 0; i < 9; i++) {
      const x = cx + (r() - 0.5) * 1.3, z = cz + (r() - 0.5) * 0.9, gy = ground(x, z)
      if (gy > 0.75 || gy < 0.12 || Math.abs(z) > 12.6 || Math.abs(z - riverZ(x)) < riverW(x) + 0.4 || (z > roadZ(x) - 0.25 && z < hwZ(x) + 0.5) || Math.hypot(x - CITY.x, z - CITY.z) < 5.5) continue
      if (Math.abs(x - PARK.x) < PARK.w / 2 + 1.6 && Math.abs(z - PARK.z) < PARK.d / 2 + 0.8) continue
      if (x > QUAY.x - 4 || Math.abs(z - AIR.z - 1.2) < 3.2 && Math.abs(x - AIR.x) < 5 || (['plain', 'terrace'] as const).some(q => Math.abs(x - PLOT_AT[q].x) < PLOT_AT[q].hw + 0.3 && Math.abs(z - PLOT_AT[q].z) < PLOT_AT[q].hd + 0.3)) continue
      if (near(x, z, SLOT.edge, 1.9) || (z > -3.6 && z < -0.4 && x > 5.5 && x < 14) || noise(x, z) < 0.2) continue
      const s = 0.8 + 0.5 * r(), ry = (r() - 0.5) * 0.3 + (r() < 0.2 ? 1.57 : 0)
      wall.push({ p: [x, gy, z], s, ry, c: r() < 0.8 ? '#efe9dd' : '#dcc9ae' }); roof.push({ p: [x, gy, z], s, ry, c: r() < 0.6 ? '#6d7176' : '#93513f' })
    }
    if (v % 8 === 7) yield
  }
  return { wall, roof }
}
export function City({ grown = false }: { grown?: boolean }) {
  const city = useJob('city', buildCity, 2), uni = useKit('campus', campus, 3), cty = useKit('county', county, 3), more = useKit('newtown', newTown, 6), vil = useJob('villages', villages, 4)
  const leaf = useMemo(() => shadeY(blob(4).clone(), '#ffffff', -1, 0.7), [])
  const [wg, rg] = useMemo(() => {
    const w = new Kit().box(0.15, 0.07, 0.095, 0, 0, 0, '#ffffff').box(0.03, 0.04, 0.004, 0, 0, 0.0485, '#5b5048').box(0.025, 0.02, 0.004, 0.045, 0.03, 0.0485, '#4c5a66').box(0.025, 0.02, 0.004, -0.045, 0.03, 0.0485, '#4c5a66').done().paint!
    const s = new THREE.Shape(); s.moveTo(-0.062, 0); s.lineTo(0.062, 0); s.lineTo(0, 0.046); s.closePath()
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.17, bevelEnabled: false }); g.translate(0, 0.068, -0.085); g.rotateY(Math.PI / 2)
    return [w, new Kit().add('paint', g, '#ffffff').done().paint!]
  }, [])
  return <group>
    {city && <><Model parts={city.parts} /><Many geo={leaf} list={city.trees} material={mat('leaf')} /></>}
    <Model parts={uni} /><Model parts={cty} />{grown && <Model parts={more} />}
    {vil && <><Many geo={wg} list={vil.wall} material={mat('paint')} /><Many geo={rg} list={vil.roof} material={mat('paint')} /></>}
  </group>
}
