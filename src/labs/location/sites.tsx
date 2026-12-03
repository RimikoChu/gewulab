// 沿江的几处大件：上游的拱坝和厂房、出线铁塔，丘陵里的煤矿和露天铁矿，河口的港口；还有公路、高速公路和桥。
import { useMemo } from 'react'
import * as THREE from 'three'
import { Kit, Model, blob, rng, useKit, type V3 } from './kit'
import { CITY, COAL, COUNTY, DAMX, IRON, PARK, QUAY, TB, floorY, ground, hwZ, riverW, riverZ, roadZ, ss, waterY } from './layout'
import { RES_Y } from './terrain'
import { useJob } from './job'

// ---------- 水电站 ----------
const CREST = RES_Y + 0.2
/** 拱坝：朝上游弯的一道混凝土墙，下厚上薄；坝顶有路、闸门和启闭机房；坝后是厂房、主变和开关站 */
function dam(k: Kit) {
  const R = 3.6, half = 0.82, cx = DAMX + R * 0.92, seg = 46, rows = 12, pos: number[] = [], idx: number[] = []
  const pt = (t: number, v: number, back: boolean): V3 => { const a = (t - 0.5) * 2 * half, th = 0.1 + 0.34 * (1 - v) ** 1.3, r = R + (back ? 0 : -th) - 0.3 * Math.sin(v * Math.PI) * 0.4, y = 0.2 + (CREST - 0.2) * v; return [cx - Math.cos(a) * r, y, Math.sin(a) * r * 0.98] }
  for (const back of [false, true]) { const b = pos.length / 3; for (let j = 0; j <= rows; j++) for (let i = 0; i <= seg; i++) pos.push(...pt(i / seg, j / rows, back)); for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) { const a = b + j * (seg + 1) + i, c = a + seg + 1; if (back) idx.push(a, a + 1, c, a + 1, c + 1, c); else idx.push(a, c, a + 1, a + 1, c, c + 1) } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); k.add('paint', g, '#c9c5bb')
  // 坝顶的路和栏杆、坝面上一道道浇筑缝
  for (let i = 0; i < seg; i++) { const a = pt(i / seg, 1, false), b = pt((i + 1) / seg, 1, false); k.beam([a[0] - 0.07, CREST + 0.02, a[2]], [b[0] - 0.07, CREST + 0.02, b[2]], 0.24, 0.05, '#d9d6cd'); k.beam([a[0] + 0.05, CREST + 0.075, a[2]], [b[0] + 0.05, CREST + 0.075, b[2]], 0.015, 0.06, '#eceae4') }
  for (let j = 2; j < rows; j += 2) for (let i = 0; i < seg; i++) { const a = pt(i / seg, j / rows, false), b = pt((i + 1) / seg, j / rows, false); k.beam([a[0] + 0.003, a[1], a[2]], [b[0] + 0.003, b[1], b[2]], 0.01, 0.012, '#a8a499') }
  for (let i = 4; i < seg; i += 6) for (let j = 0; j < rows; j++) { const a = pt(i / seg, j / rows, false), b = pt(i / seg, (j + 1) / rows, false); k.rod([a[0] + 0.002, a[1], a[2]], [b[0] + 0.002, b[1], b[2]], 0.008, '#a8a499') }
  // 三孔泄洪闸
  for (const q of [0.42, 0.5, 0.58]) { const a = pt(q, 0.9, false); k.box(0.07, 0.34, 0.26, a[0] + 0.01, a[1] - 0.14, a[2], '#39566b').box(0.16, 0.5, 0.05, a[0] + 0.03, a[1] - 0.2, a[2] - 0.17, '#d5d2c8').box(0.16, 0.5, 0.05, a[0] + 0.03, a[1] - 0.2, a[2] + 0.17, '#d5d2c8').box(0.2, 0.2, 0.24, a[0] - 0.04, CREST + 0.05, a[2], '#e8e2d2').box(0.24, 0.03, 0.28, a[0] - 0.04, CREST + 0.25, a[2], '#a5553f') }
  // 厂房：长条，竖窗，拱顶；前面是尾水平台
  const px = DAMX + 1.75, y = 0.86
  k.at(px, y, 0.5, 0, q => {
    q.box(0.66, 0.4, 1.9, 0, -0.3, -0.35, '#b7b3a8').bld('office', 0.5, 0.46, 1.7, 0, 0.1, -0.35, { floors: 3, bay: 0.12, wall: '#f3efe4', roof: '#c4c8c8' })
    const roof = new THREE.CylinderGeometry(0.33, 0.33, 1.76, 24, 1, false, -0.86, 1.72); roof.rotateX(Math.PI / 2); roof.rotateZ(Math.PI); roof.scale(1, -1, 1); roof.rotateZ(0); roof.translate(0, 0.34, -0.35); q.add('clad', roof, '#7f97a6')
    for (let i = 0; i < 5; i++) q.box(0.16, 0.34, 0.16, 0.4, -0.3, -1.05 + i * 0.35, '#a9a59a')
    // 坝面上的压力钢管
    for (let i = 0; i < 4; i++) q.pipe([[-1.2, 0.95, -0.95 + i * 0.4], [-1.02, 0.5, -0.95 + i * 0.4], [-0.7, 0.12, -0.95 + i * 0.4], [-0.2, 0.04, -0.95 + i * 0.4]], 0.05, '#a9b4b8', 'paint')
  })
  // 开关站
  k.at(DAMX + 2.5, ground(DAMX + 2.9, 2.1), 2.2, 0, q => {
    q.box(1.5, 0.03, 1.1, 0.4, 0, 0, '#b9b5aa')
    for (let i = 0; i < 3; i++) { const x = -0.1 + i * 0.5; q.box(0.2, 0.2, 0.26, x, 0.03, 0.2, '#7d8b8c').box(0.1, 0.06, 0.3, x, 0.23, 0.2, '#69777a').cyl(0.016, 0.16, x - 0.05, 0.23, 0.3, '#8c4a32', 'paint', 0.01, 8).cyl(0.016, 0.16, x + 0.05, 0.23, 0.3, '#8c4a32', 'paint', 0.01, 8); for (const s of [1, -1]) q.rod([x + s * 0.18, 0.03, -0.3], [x + s * 0.18, 0.5, -0.3], 0.012, '#c4c9cc', 'metal'); q.rod([x - 0.2, 0.5, -0.3], [x + 0.2, 0.5, -0.3], 0.012, '#c4c9cc', 'metal') }
  })
}
/** 输电铁塔：四条腿、斜材、三层横担 */
export function pylon(k: Kit, x: number, y: number, z: number, ry: number, h = 1.15) {
  k.at(x, y, z, ry, q => {
    const a = 0.13, b = 0.03, t = 0.66, c = '#c3c8cb'
    for (const i of [1, -1]) for (const j of [1, -1]) { q.rod([i * a, 0, j * a], [i * b, h * t, j * b], 0.009, c, 'paint', 4); q.rod([i * b, h * t, j * b], [0, h, 0], 0.007, c, 'paint', 4) }
    for (let m = 0; m < 4; m++) { const u = m / 4, v = (m + 1) / 4, ra = a + (b - a) * u, rb = a + (b - a) * v; for (const [i, j, p, w] of [[1, 1, -1, 1], [1, -1, -1, -1], [1, 1, 1, -1], [-1, 1, -1, -1]]) { q.rod([i * ra, h * t * u, j * ra], [p * rb, h * t * v, w * rb], 0.005, c, 'paint', 4); q.rod([p * ra, h * t * u, w * ra], [i * rb, h * t * v, j * rb], 0.005, c, 'paint', 4) } }
    for (const [v, w] of [[0.66, 0.3], [0.8, 0.24], [0.92, 0.17]]) { q.rod([0, h * v + 0.03, -w], [0, h * v, 0], 0.007, c, 'paint', 4).rod([0, h * v + 0.03, w], [0, h * v, 0], 0.007, c, 'paint', 4).rod([0, h * v + 0.03, -w], [0, h * v + 0.03, w], 0.008, c, 'paint', 4); for (const s of [1, -1]) q.rod([0, h * v + 0.03, s * w], [0, h * v - 0.05, s * w], 0.008, '#7d4b38', 'paint', 4) }
  })
}
const LINE: [number, number][] = Array.from({ length: 15 }, (_, i) => { const x = DAMX + 2.9 + i * 2.75; return [x, i === 0 ? 2.1 : riverZ(x) - riverW(x) - 0.72] })
function lines() { const p: number[] = []; LINE.slice(1).forEach(([x, z], i) => { const [x0, z0] = LINE[i], y0 = ground(x0, z0), y1 = ground(x, z), a = Math.atan2(-(z - z0), x - x0); for (const [v, w] of [[0.66, 0.3], [0.8, 0.24], [0.92, 0.17]]) for (const s of [1, -1]) { const dx = Math.sin(a) * w * s, dz = Math.cos(a) * w * s, q = 12; for (let m = 0; m < q; m++) for (const t of [m / q, (m + 1) / q]) p.push(x0 + (x - x0) * t + dx, y0 + (y1 - y0) * t + 1.15 * v - 0.05 - 0.6 * t * (1 - t), z0 + (z - z0) * t + dz) } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); return g }

// ---------- 煤矿 ----------
const heap = (k: Kit, x: number, y: number, z: number, r: number, h: number, c: string, sx = 1) => { const g = new THREE.ConeGeometry(r, h, 40, 8), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), q = 1 + 0.09 * Math.sin(a * 5 + p.getY(i) * 9) + 0.06 * Math.sin(a * 11 + x), yy = p.getY(i) + h / 2, top = yy > h * 0.86 ? h * 0.86 + (yy - h * 0.86) * 0.3 : yy; p.setXYZ(i, p.getX(i) * q * sx, top, p.getZ(i) * q) } g.computeVertexNormals(); g.translate(x, y, z); return k.add('leaf', g, c) }
function coal(k: Kit) {
  k.at(COAL.x, 0.745, COAL.z, 0, q => {
    // 井架：两条直腿、两条斜撑、天轮平台
    const red = '#b24a35'
    for (const z of [0.1, -0.1]) { q.rod([-0.5, 0, z], [-0.46, 1.25, z], 0.024, red).rod([-0.32, 0, z], [-0.36, 1.25, z], 0.024, red).rod([0.28, 0, z * 1.7], [-0.36, 1.2, z], 0.03, red); for (let i = 0; i < 6; i++) q.rod([-0.5, i * 0.2, z], [-0.33, i * 0.2 + 0.2, z], 0.009, red, 'paint', 4).rod([-0.5, i * 0.2 + 0.2, z], [-0.33, i * 0.2 + 0.2, z], 0.009, red, 'paint', 4) }
    q.box(0.4, 0.03, 0.34, -0.41, 1.2, 0, '#6b7176')
    for (const z of [0.07, -0.07]) { const w = new THREE.TorusGeometry(0.13, 0.014, 8, 28); w.translate(-0.36, 1.38, z); q.add('metal', w, '#8d9296'); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4; q.rod([-0.36 + Math.cos(a) * 0.13, 1.38 + Math.sin(a) * 0.13, z], [-0.36 - Math.cos(a) * 0.13, 1.38 - Math.sin(a) * 0.13, z], 0.005, '#8d9296', 'metal', 4) } q.rod([-0.25, 1.45, z], [0.75, 0.2, z], 0.005, '#4a4d50') }
    q.shed(0.5, 0.26, 0.46, 0.95, 0, 0, { wall: '#d9c3a8', roof: '#7a4a3a', door: 1 }).box(0.34, 0.3, 0.34, -0.41, 0, 0, '#cbb99f')
    // 洗煤厂：高厂房和两条皮带廊，圆形煤仓
    q.shed(0.66, 0.62, 0.5, -1.2, 0, -0.7, { wall: '#b9c6cc', roof: '#54697a', rise: 0.08, door: 1 })
    q.beam([-0.45, 0.35, -0.14], [-0.95, 0.66, -0.6], 0.09, 0.1, '#8fa0a9', 'clad').beam([-1.5, 0.5, -0.5], [-1.45, 0.86, 0.52], 0.09, 0.1, '#8fa0a9', 'clad')
    for (const x of [-1.6, -1.22]) q.cyl(0.17, 0.72, x, 0, 0.62, '#d2cec4', 'paint', 0.17, 28).cyl(0.18, 0.04, x, 0.72, 0.62, '#9da4a7', 'paint', 0.15, 28)
    heap(q, 0.1, 0, 0.85, 0.5, 0.3, '#1d1c1c', 1.5); heap(q, 1.15, 0, 0.82, 0.34, 0.22, '#232221'); heap(q, 1.35, 0, -0.85, 0.72, 0.82, '#4a4340')
    // 运煤的小火车
    q.box(3.4, 0.012, 0.11, -0.1, 0, 1.38, '#7d756a'); for (const z of [1.355, 1.405]) q.box(3.4, 0.012, 0.006, -0.1, 0.012, z, '#b9bcbe', 'metal')
    q.box(0.26, 0.11, 0.075, 1.2, 0.03, 1.38, '#2f5d7c').box(0.1, 0.05, 0.07, 1.26, 0.14, 1.38, '#2f5d7c'); for (let i = 0; i < 7; i++) q.box(0.2, 0.06, 0.07, 0.94 - i * 0.23, 0.035, 1.38, '#7c3a2c').box(0.17, 0.02, 0.055, 0.94 - i * 0.23, 0.09, 1.38, '#1c1b1b')
  })
}
// ---------- 铁矿 ----------
function digger(k: Kit, x: number, y: number, z: number, ry: number, s = 1) { k.at(x, y, z, ry, q => { for (const t of [0.055, -0.055]) q.box(0.17, 0.04, 0.04, 0, 0, t, '#2b2d2f'); q.box(0.15, 0.07, 0.12, -0.01, 0.045, 0, '#e2a51f').box(0.05, 0.06, 0.045, 0.045, 0.1, 0.035, '#39434a').rod([0.05, 0.08, -0.02], [0.2, 0.2, -0.02], 0.014, '#e2a51f').rod([0.2, 0.2, -0.02], [0.28, 0.06, -0.02], 0.011, '#e2a51f').box(0.06, 0.05, 0.07, 0.27, 0.02, -0.02, '#55585a') }, s) }
export function dumper(k: Kit, x: number, y: number, z: number, ry: number, load = '#8c3f26', s = 1) { k.at(x, y, z, ry, q => { for (const a of [0.07, -0.05]) for (const t of [0.05, -0.05]) { const w = new THREE.CylinderGeometry(0.028, 0.028, 0.025, 14); w.rotateX(Math.PI / 2); w.translate(a, 0.028, t); q.add('paint', w, '#1f2123') } q.box(0.2, 0.025, 0.09, 0, 0.035, 0, '#c98f1d').box(0.05, 0.055, 0.06, 0.085, 0.06, 0.012, '#e2a51f').box(0.13, 0.045, 0.11, -0.035, 0.06, 0, '#e2a51f').box(0.11, 0.025, 0.09, -0.035, 0.1, 0, load) }, s) }
function iron(k: Kit) {
  const spots: [number, number, number][] = [[2.15, 0.5, 2.2], [1.7, 2.2, 0.4], [1.25, 3.7, 1.9], [0.5, 1, 4], [1.95, 4.6, 1.2]]
  spots.forEach(([r, a, ry], i) => { const x = IRON.x + Math.cos(a) * r * 1.25, z = IRON.z + Math.sin(a) * r; (i % 2 ? dumper : digger)(k, x, ground(x, z) + 0.01, z, ry, undefined as never, 1.25) })
  const y = ground(IRON.x + 3.0, IRON.z + 2.0)
  k.at(IRON.x + 2.9, y, IRON.z + 2.45, 0.3, q => { q.shed(0.6, 0.4, 0.4, 0, 0, 0, { wall: '#c9cfd2', roof: '#54697a', door: 1 }).beam([-0.3, 0.3, 0], [-1.1, 0.05, -0.2], 0.08, 0.08, '#8fa0a9', 'clad'); heap(q, 0.75, 0, 0.05, 0.4, 0.28, '#8a4229'); heap(q, 1.3, 0, 0.15, 0.3, 0.2, '#95492e') })
}
// ---------- 港口 ----------
/** 岸边集装箱起重机：四条腿、伸到海上的大梁、机房 */
function gantry(k: Kit, z: number, c: string) {
  k.at(QUAY.x - 0.42, 0.2, z, 0, q => {
    for (const x of [-0.34, 0.28]) for (const s of [0.24, -0.24]) q.box(0.05, 1.05, 0.05, x, 0.03, s, c).box(0.1, 0.04, 0.08, x, 0, s, '#33373a')
    for (const x of [-0.34, 0.28]) q.box(0.04, 0.05, 0.5, x, 0.35, 0, c).box(0.04, 0.06, 0.5, x, 1.04, 0, c)
    for (const s of [0.24, -0.24]) q.box(0.62, 0.05, 0.04, -0.03, 1.04, s, c).rod([-0.34, 0.4, s], [0.28, 1.02, s], 0.014, c)
    for (const s of [0.09, -0.09]) q.box(2.5, 0.06, 0.035, 0.42, 1.1, s, c); for (let i = 0; i < 9; i++) q.box(0.02, 0.03, 0.18, -0.75 + i * 0.29, 1.11, 0, c)
    q.box(0.05, 0.62, 0.05, 0.28, 1.1, 0.12, c).box(0.05, 0.62, 0.05, 0.28, 1.1, -0.12, c).box(0.05, 0.04, 0.28, 0.28, 1.7, 0, c)
    for (const s of [0.09, -0.09]) q.rod([0.28, 1.7, s], [1.5, 1.16, s], 0.009, '#d9dcdd').rod([0.28, 1.7, s], [0.9, 1.16, s], 0.009, '#d9dcdd').rod([0.28, 1.7, s], [-0.7, 1.16, s], 0.009, '#d9dcdd')
    q.box(0.3, 0.16, 0.22, -0.5, 1.16, 0, '#e8e8e4').box(0.12, 0.07, 0.14, 0.92, 1.02, 0, '#e8e8e4').rod([0.92, 1.02, 0.04], [0.92, 0.62, 0.04], 0.004, '#33373a').rod([0.92, 1.02, -0.04], [0.92, 0.62, -0.04], 0.004, '#33373a').box(0.1, 0.02, 0.24, 0.92, 0.6, 0, '#d6a52c')
  })
}
export function* port(k: Kit) {
  const { x, z0, z1 } = QUAY, y = 0.17, r = rng(33), L = z1 - z0, cz = (z0 + z1) / 2
  k.box(0.2, 1.2, L, x + 0.02, y - 1.15, cz, '#b9b5ab').box(3.3, 0.03, L, x - 1.6, y - 0.01, cz, '#aeaba3').box(0.1, 0.035, L, x - 0.02, y + 0.02, cz, '#d6b23a')
  for (let i = 0; i < 26; i++) k.box(0.05, 0.12, 0.06, x + 0.13, y - 0.15, z0 + 0.2 + i * (L - 0.4) / 25, '#1d1f21')
  for (const a of [-0.76, -0.14]) k.box(0.012, 0.012, L - 0.2, x + a, y + 0.02, cz, '#7d8286', 'metal')
  gantry(k, z0 + 1.1, '#c9402f'); yield; gantry(k, z0 + 2.6, '#c9402f'); yield
  const C = ['#b8442f', '#2f6a9a', '#3f8a5c', '#d08f2c', '#8c8f92', '#7a3550']
  for (let i = 0; i < 4; i++) for (let j = 0; j < 7; j++) { const n = 1 + Math.floor(r() * 4); for (let q = 0; q < n; q++) { const c = C[Math.floor(r() * 6)]; k.box(0.1, 0.1, 0.25, x - 1.35 - i * 0.14 - (i > 1 ? 0.12 : 0), y + 0.02 + q * 0.102, z0 + 0.45 + j * 0.285, c) } } yield
  // 散货泊位：抓斗卸船机、皮带廊、矿石和煤的堆场、堆取料机
  for (const z of [z0 + 4.2, z0 + 5.5]) k.at(x - 0.35, y, z, 0, q => { for (const a of [-0.28, 0.22]) for (const s of [0.2, -0.2]) q.box(0.05, 0.8, 0.05, a, 0, s, '#2f6a9a'); q.box(0.62, 0.06, 0.5, -0.03, 0.78, 0, '#2f6a9a').box(1.7, 0.07, 0.1, 0.45, 0.86, 0, '#2f6a9a').box(0.05, 0.5, 0.05, 0.2, 0.84, 0, '#2f6a9a').rod([0.2, 1.33, 0], [1.28, 0.92, 0], 0.01, '#d9dcdd').rod([0.2, 1.33, 0], [-0.4, 0.92, 0], 0.01, '#d9dcdd').rod([0.95, 0.86, 0], [0.95, 0.42, 0], 0.006, '#33373a').box(0.1, 0.1, 0.12, 0.95, 0.32, 0, '#55585a').box(0.2, 0.14, 0.2, -0.1, 0.64, 0, '#e8e8e4') })
  yield
  heap(k, x - 1.55, y + 0.02, z0 + 3.9, 0.5, 0.42, '#8a4229', 1.25); heap(k, x - 1.55, y + 0.02, z0 + 5.0, 0.5, 0.4, '#95492e', 1.25); heap(k, x - 1.55, y + 0.02, z0 + 6.1, 0.46, 0.36, '#201f1f', 1.25)
  k.beam([x - 0.75, y + 0.2, z0 + 3.6], [x - 0.75, y + 0.2, z0 + 6.5], 0.08, 0.08, '#8fa0a9', 'clad')
  // 防波堤和灯塔
  for (let i = 0; i < 120; i++) { const t = r(), bx = 35.6 + 0.6 * Math.sin(t * 2) + (r() - 0.5) * 0.4, bz = 12.4 - t * 6.5, g = blob(1 + (i % 5)).clone(), q = 0.1 + 0.09 * r(); g.scale(q * 1.2, q * 0.8, q); g.rotateY(r() * 6); g.translate(bx, 0.0 + 0.08 * r() - 0.35 * Math.abs(bx - 35.6 - 0.6 * Math.sin(t * 2)), bz); k.add('leaf', g, ['#a5a097', '#8f8b83', '#b7b1a6'][i % 3]) }
  for (let i = 0; i < 20; i++) { const t = i / 20, u = (i + 1) / 20; k.beam([35.6 + 0.6 * Math.sin(t * 2), 0.13, 12.4 - t * 6.4], [35.6 + 0.6 * Math.sin(u * 2), 0.13, 12.4 - u * 6.4], 0.16, 0.06, '#c4bfb4') }
  k.turn([[0.1, 0], [0.07, 0.6], [0.1, 0.62], [0.1, 0.64], [0.05, 0.64], [0.05, 0.74], [0, 0.82]], 36.13, 0.14, 6.0, '#f0eee8'); k.cyl(0.088, 0.16, 36.13, 0.34, 6.0, '#c43f30', 'paint', 0.082)
}
/** 散货船：船体有首尾线型，货舱口盖一排，尾部是驾驶楼 */
export function bulker(k: Kit, L = 5, load: string | null = null) {
  const s = new THREE.Shape(), b = 0.42
  s.moveTo(-L / 2, -b * 0.86); s.lineTo(L * 0.34, -b); s.quadraticCurveTo(L * 0.46, -b * 0.9, L / 2, 0); s.quadraticCurveTo(L * 0.46, b * 0.9, L * 0.34, b); s.lineTo(-L / 2, b * 0.86); s.closePath()
  const hull = (h: number, y: number, c: string, sc = 1) => { const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 20 }); g.rotateX(-Math.PI / 2); g.scale(sc, 1, sc); g.translate(0, y, 0); k.add('paint', g, c) }
  hull(0.22, -0.12, '#8e2f26', 0.99); hull(0.3, 0.1, '#23364a'); hull(0.02, 0.4, '#8c5a43', 0.985)
  for (let i = 0; i < 5; i++) { const x = -L * 0.2 + i * L * 0.135; k.box(L * 0.1, 0.07, b * 1.2, x, 0.42, 0, load ? '#5b6a72' : '#6f7f86'); if (load) k.box(L * 0.088, 0.03, b * 1.05, x, 0.47, 0, load); else for (let q = 0; q < 4; q++) k.box(0.012, 0.012, b * 1.2, x + (q - 1.5) * L * 0.022, 0.49, 0, '#56646b') }
  const x = -L * 0.4; k.box(L * 0.1, 0.36, b * 1.5, x, 0.42, 0, '#f1efe9').box(L * 0.075, 0.12, b * 1.9, x + 0.02, 0.78, 0, '#f6f5f0'); for (let i = 0; i < 4; i++) k.box(0.012, 0.035, b * 1.36, x + L * 0.05, 0.48 + i * 0.085, 0, '#3a4750'); k.box(0.012, 0.05, b * 1.7, x + L * 0.0385 + 0.02, 0.82, 0, '#2c3a44')
  k.box(0.16, 0.22, 0.18, x - 0.28, 0.42, 0, '#d98f2c').cyl(0.05, 0.1, x - 0.28, 0.64, 0, '#2a2c2e').rod([x + 0.05, 0.9, 0], [x + 0.05, 1.16, 0], 0.01, '#d8dbdc').rod([L * 0.44, 0.42, 0], [L * 0.44, 0.7, 0], 0.01, '#d8dbdc')
}

// ---------- 路 ----------
/** 贴着地面的一条带子：中线、宽、离地多高 */
function ribbon(pts: [number, number][], w: number, lift: number, y?: (x: number, z: number) => number) {
  const pos: number[] = [], uv: number[] = [], idx: number[] = []; let u = 0
  pts.forEach(([x, z], i) => { const [ax, az] = pts[Math.max(0, i - 1)], [bx, bz] = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / l, nz = (bx - ax) / l; if (i) u += Math.hypot(x - pts[i - 1][0], z - pts[i - 1][1]); for (const s of [-1, 1]) { const px = x + nx * w / 2 * s, pz = z + nz * w / 2 * s; pos.push(px, (y ? y(x, z) : ground(px, pz)) + lift, pz); uv.push(s * 0.5 + 0.5, u / w) } if (i) { const k = i * 2; idx.push(k - 2, k, k - 1, k - 1, k, k + 1) } })
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g
}
const along = (x0: number, x1: number, fz: (x: number) => number, n = Math.ceil(Math.abs(x1 - x0) / 0.14)): [number, number][] => Array.from({ length: n + 1 }, (_, i) => { const x = x0 + (x1 - x0) * i / n; return [x, fz(x)] })
export const roadY = (x: number) => floorY(x) + 0.03
const HW0 = COUNTY.x - 2, HW1 = 29.4
export const hwY = (x: number) => floorY(x) + 0.2
/** 城市西边南北向的快速路，和它在郊区的出入口 */
export const EXP = { x: 7.2 }
function* roads() {
  const main = ribbon(along(DAMX + 2.2, QUAY.x - 0.6, roadZ), 0.3, 0.02, x => floorY(x)); yield
  const spur: THREE.BufferGeometry[] = []
  // 过江的桥和通到两座矿、县城、园区的支路
  spur.push(ribbon(along(0, 1, () => 0, 20).map(([t]) => [COAL.x + 0.6, roadZ(COAL.x) + (COAL.z + 1.5 - roadZ(COAL.x)) * t]), 0.22, 0.02, (_, z) => Math.abs(z - riverZ(COAL.x)) < 0.7 ? floorY(COAL.x) + 0.04 : Math.max(floorY(COAL.x), ground(COAL.x + 0.6, z))))
  spur.push(ribbon(along(0, 1, () => 0, 20).map(([t]) => [IRON.x + 2.2, roadZ(IRON.x) + (IRON.z + 2.9 - roadZ(IRON.x)) * t]), 0.22, 0.02, (_, z) => Math.abs(z - riverZ(IRON.x + 2.2)) < 0.8 ? floorY(IRON.x) + 0.04 : Math.max(floorY(IRON.x), ground(IRON.x + 2.2, z))))
  spur.push(ribbon(along(0, 1, () => 0, 26).map(([t]) => [COUNTY.x, roadZ(COUNTY.x) + (COUNTY.z - 0.9 - roadZ(COUNTY.x)) * t]), 0.22, 0.025, (_, z) => Math.max(floorY(COUNTY.x), ground(COUNTY.x, z)))); yield
  // 城市的几条大道和跨江大桥
  const br = (x: number, zn: number) => ribbon(along(0, 1, () => 0, 40).map(([t]) => [x, roadZ(x) + (zn - roadZ(x)) * t]), 0.26, 0.03, (_, z) => floorY(x) + 0.16 * ss(1.5, 0.7, Math.abs(z - riverZ(x))))
  spur.push(br(CITY.x - 0.43, CITY.z - 4.6), br(CITY.x + 3.87, CITY.z - 4))
  spur.push(ribbon(along(EXP.x, CITY.x + 5, () => CITY.z - 0.43), 0.26, 0.022), ribbon(along(CITY.x + 4.5, PARK.x - PARK.w / 2 + 0.2, x => CITY.z - 0.43 + (PARK.z + 0.6 - CITY.z) * ss(CITY.x + 4.5, PARK.x - PARK.w / 2, x)), 0.26, 0.022)); yield
  const exp = ribbon(Array.from({ length: 170 }, (_, i): [number, number] => [EXP.x, TB.z0 + 0.02 + i * (TB.z1 - TB.z0 - 0.04) / 169]), 0.44, 0.03, (x, z) => floorY(x) + 0.02 + 0.22 * ss(2.0, 0.9, Math.abs(z - riverZ(x))) + 0.16 * ss(1.4, 0.5, Math.abs(z - (CITY.z - 0.43))) + 0.0 * x)
  const k = new Kit()
  // 桥墩
  for (const [x, w] of [[CITY.x - 0.43, 0.26], [CITY.x + 3.87, 0.26]] as const) for (let i = -2; i <= 2; i++) { const z = riverZ(x) + i * 0.36; k.box(w * 0.7, 0.62, 0.06, x, -0.34, z, '#c9c5bb') }
  for (const [x, w] of [[COAL.x + 0.6, 0.22], [IRON.x + 2.2, 0.22]] as const) for (let i = -1; i <= 1; i++) k.box(w * 0.7, 0.5, 0.05, x, floorY(x) - 0.5, riverZ(x) + i * 0.24, '#c9c5bb')
  for (let i = -3; i <= 3; i++) { const z = riverZ(EXP.x) + i * 0.4; k.box(0.34, 0.66, 0.07, EXP.x, -0.38, z, '#c9c5bb') }
  // 出入口的四个匝道
  const c = { x: EXP.x, z: CITY.z - 0.43 }
  for (const sx of [1, -1]) for (const sz of [1, -1]) { const a: [number, number][] = Array.from({ length: 30 }, (_, i) => { const t = i / 29 * Math.PI / 2; return [c.x + sx * (1.5 - Math.cos(t) * 1.32), c.z + sz * (1.5 - Math.sin(t) * 1.4)] }); spur.push(ribbon(a, 0.14, 0.026)) }
  yield
  return { main, spur, exp, piers: k.done() }
}
function* highway() {
  const deck = ribbon(along(HW0, HW1, hwZ), 0.52, 0, hwY); yield
  const k = new Kit(); for (let x = HW0 + 0.3; x < HW1; x += 0.85) { const g = ground(x, hwZ(x)); k.box(0.07, hwY(x) - g + 0.05, 0.34, x, g - 0.06, hwZ(x), '#c6c2b8') }
  for (let x = HW0; x < HW1 - 0.2; x += 0.2) for (const s of [0.262, -0.262]) k.beam([x, hwY(x) + 0.0, hwZ(x) + s], [x + 0.2, hwY(x + 0.2) + 0.0, hwZ(x + 0.2) + s], 0.018, 0.07, '#e4e1d9')
  return { deck, k: k.done() }
}
const laneTex = (wide: boolean) => { const c = document.createElement('canvas'); c.width = 128; c.height = 256; const g = c.getContext('2d')!; g.fillStyle = '#4b4e51'; g.fillRect(0, 0, 128, 256); let s = 5; for (let i = 0; i < 900; i++) { s = (s * 16807) % 2147483647; g.fillStyle = s % 2 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.08)'; g.fillRect(s % 128, (s >> 8) % 256, 2, 2) } g.fillStyle = '#e9e6dc'; g.fillRect(5, 0, 4, 256); g.fillRect(119, 0, 4, 256); if (wide) { g.fillStyle = '#e0b63d'; g.fillRect(61, 0, 6, 256); g.fillStyle = '#e9e6dc'; g.fillRect(33, 20, 4, 110); g.fillRect(91, 20, 4, 110) } else { g.fillRect(62, 20, 4, 110) } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t }
export function Roads({ hw = false }: { hw?: boolean }) {
  const r = useJob('roads', roads, 2), h = useJob('highway', highway, 5)
  const [a, b] = useMemo(() => [laneTex(false), laneTex(true)], [])
  const m1 = useMemo(() => new THREE.MeshStandardMaterial({ map: a, roughness: 0.9, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }), [a]), m2 = useMemo(() => new THREE.MeshStandardMaterial({ map: b, roughness: 0.85, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3 }), [b])
  return <>
    {r && <><mesh geometry={r.main} material={m1} receiveShadow />{r.spur.map((g, i) => <mesh key={i} geometry={g} material={m1} receiveShadow castShadow />)}<mesh geometry={r.exp} material={m2} receiveShadow castShadow /><Model parts={r.piers} /></>}
    {hw && h && <><mesh geometry={h.deck} material={m2} receiveShadow castShadow /><Model parts={h.k} /></>}
  </>
}

export function Sites({ ship = true }: { ship?: boolean }) {
  const d = useKit('dam', dam, 3), t = useKit('pylons', k => { LINE.forEach(([x, z], i) => { const [nx, nz] = LINE[Math.min(LINE.length - 1, i + 1)], [px, pz] = LINE[Math.max(0, i - 1)]; pylon(k, x, ground(x, z), z, Math.atan2(-(nz - pz), nx - px)) }) }, 4)
  const c = useKit('coal', coal, 3), ir = useKit('iron', iron, 3), p = useKit('port', port, 3), s = useKit('bulker', k => bulker(k, 5, '#8a4229'), 4), wire = useJob('wires', function* () { yield; return lines() }, 5)
  return <>
    <Model parts={d} /><Model parts={t} /><Model parts={c} /><Model parts={ir} /><Model parts={p} />
    {wire && <lineSegments geometry={wire}><lineBasicMaterial color="#3b3f42" transparent opacity={0.75} /></lineSegments>}
    {ship && <Model parts={s} position={[QUAY.x + 0.62, waterY(34), QUAY.z0 + 4.4]} rotation-y={Math.PI / 2} />}
  </>
}
