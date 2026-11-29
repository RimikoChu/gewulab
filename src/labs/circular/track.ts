// 赛道的走向：一条逆时针的闭合赛道，按沿路走过的长度 s 给出中线的位置、朝向、横坡、纵坡。
// 主直道（朝东）→ 倾斜弯道（半径 100 m，转 180°）→ 北直道（朝西，上面是两座拱桥夹一段凹形路）→ 水平弯道（半径 50 m，90°）→ 西直道 → 水平弯道 → 回到主直道。
// 这里只管几何（东西摆在哪）；受力和读数在 physics.ts。1 单位 = 1 m，+x 朝东，+z 朝南。
import * as THREE from 'three'
import { BANK, FLAT, HUMP_LEN, HUMP_SPAN, bankAngle, humpAt } from './physics'

/** 路面宽（m） */
export const W = 12
const HALF = W / 2
const B_LEN = Math.PI * BANK.r, D_LEN = Math.PI / 2 * FLAT.r, C_FLAT = 240 - HUMP_SPAN
/** 各段的起点（沿路长度） */
export const S = (() => {
  const B0 = 240, B1 = B0 + B_LEN, hump0 = B1 + 47.5, C1 = B1 + C_FLAT + HUMP_LEN, D1 = C1 + D_LEN, E1 = D1 + 100, total = E1 + D_LEN
  return { B0, B1, hump0, C1, D1, E1, total }
})()
const RAMP = 40
const smooth = (u: number) => { const k = Math.min(1, Math.max(0, u)); return k * k * (3 - 2 * k) }

export interface Pose { x: number; y: number; z: number; th: number; bank: number; pitch: number }
/** 中线上沿路走了 s 米的地方。th 是朝向（0 朝东，负的朝北）；bank 是横坡（rad，内侧低）；pitch 是纵坡（上坡为正） */
export function trackAt(s0: number): Pose {
  const s = ((s0 % S.total) + S.total) % S.total
  let x = 0, z = 0, th = 0, y = 0, pitch = 0
  const arc = (cx: number, cz: number, R: number, th0: number, d: number) => { th = th0 - d / R; x = cx - R * Math.sin(th); z = cz + R * Math.cos(th) }   // 左转：圆心在左手边
  if (s < S.B0) { x = -120 + s; z = 0; th = 0 }
  else if (s < S.B1) arc(120, -BANK.r, BANK.r, 0, s - S.B0)
  else if (s < S.C1) { const c = s - S.B1, h = c < 47.5 ? { u: 0, y: 0, pitch: 0 } : humpAt(c - 47.5); x = 120 - Math.min(c, 47.5) - h.u; z = -2 * BANK.r; th = -Math.PI; y = h.y; pitch = h.pitch }
  else if (s < S.D1) arc(-120, -200 + FLAT.r, FLAT.r, -Math.PI, s - S.C1)
  else if (s < S.E1) { x = -120 - FLAT.r; z = -150 + (s - S.D1); th = -1.5 * Math.PI }
  else arc(-120, -FLAT.r, FLAT.r, -1.5 * Math.PI, s - S.E1)
  const bank = bankAngle() * smooth((s - (S.B0 - RAMP)) / RAMP) * (1 - smooth((s - S.B1) / RAMP))
  return { x, y: y + HALF * Math.sin(bank), z, th, bank, pitch }
}
/** 这一处的三个方向：车头朝哪、左手边（弯道内侧）、路面的法线 */
export function frame(p: Pose) {
  const c = Math.cos(p.th), sn = Math.sin(p.th)
  const fwd = new THREE.Vector3(c * Math.cos(p.pitch), Math.sin(p.pitch), sn * Math.cos(p.pitch))
  const left = new THREE.Vector3(sn * Math.cos(p.bank), -Math.sin(p.bank), -c * Math.cos(p.bank))
  const up = new THREE.Vector3().crossVectors(fwd, left)
  return { fwd, left, up }
}
/** 路面上的一点：中线往左 q 米（负的往右，也就是弯道外侧），再沿法线抬高 lift */
export function onTrack(s: number, q = 0, lift = 0, out = new THREE.Vector3()) {
  const p = trackAt(s), f = frame(p)
  return out.set(p.x, p.y, p.z).addScaledVector(f.left, q).addScaledVector(f.up, lift)
}
/** 把车摆到路面上要用的旋转：车的 +x 是车头，+y 是车顶，+z 是右手边。yaw：再绕车顶的方向多转一点（甩尾） */
export function poseQuat(p: Pose, yaw = 0, out = new THREE.Quaternion()) {
  const f = frame(p), m = new THREE.Matrix4().makeBasis(f.fwd, f.up, f.left.clone().negate())
  out.setFromRotationMatrix(m)
  return yaw ? out.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw)) : out
}

/** 沿路的一条带子：从 s0 到 s1，横向从 qa 到 qb（中线往左为正），整体沿法线抬高 lift。贴图坐标 u 横向 0–1，v 沿路每 vLen 米重复一次。
 *  ya、yb：给了就不贴着路面，改用这两个固定高度（做竖着的墙） */
export function ribbon(s0: number, s1: number, qa: number, qb: number, { lift = 0, step = 2, vLen = 4, ya, yb }: { lift?: number; step?: number; vLen?: number; ya?: (y: number, s: number) => number; yb?: (y: number, s: number) => number } = {}) {
  const n = Math.max(1, Math.ceil((s1 - s0) / step)), pos: number[] = [], uv: number[] = [], idx: number[] = [], a = new THREE.Vector3(), b = new THREE.Vector3()
  for (let i = 0; i <= n; i++) {
    const s = s0 + (s1 - s0) * i / n
    onTrack(s, qa, lift, a); onTrack(s, qb, lift, b)
    if (ya) a.y = ya(a.y, s); if (yb) b.y = yb(b.y, s)
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z); uv.push(0, s / vLen, 1, s / vLen)
    if (i < n) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2) }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals()
  return g
}
