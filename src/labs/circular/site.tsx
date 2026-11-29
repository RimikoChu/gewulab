// 赛车场里不会动的东西：路面和路肩、护栏、砂石缓冲区、倾斜弯道的护墙和防护网、两座拱桥、维修区大楼、看台、竖直环道、铁路和站台、圆形试车场。
// 位置都按 world.tsx 里的总布局摆；这里的每个函数返回合并好的模型，world.tsx 负责上材质。
import { useMemo } from 'react'
import * as THREE from 'three'
import { Painted, mergeParts, type Part } from '@/lab-kit'
import { beam, box, canvas, cyl, fuse, makeSeats, once, rep, tex, rng, type V3 } from './mats'
import { HUMP_AT, HUMP_LEN, LOOP, humpAt } from './physics'
import { S, W, onTrack, ribbon, trackAt } from './track'

const H = W / 2
/** 两座桥的桥洞各有多宽（沿路面，从桥顶往两边各算这么多） */
const GAP = 6.5
const inGap = (s: number) => { const l = s - S.hump0; return Math.abs(l - HUMP_AT.crest1) < GAP || Math.abs(l - HUMP_AT.crest2) < GAP }

/** 整条赛道的路面和路边的东西 */
export function trackGeo() {
  const both = (f: (k: number) => THREE.BufferGeometry) => fuse([f(1), f(-1)])
  const asphalt = ribbon(0, S.total, H, -H, { step: 1.5, vLen: 12 })
  const lines = both(k => ribbon(0, S.total, k * (H - 0.25), k * (H - 0.45), { step: 1.5, lift: 0.015 }))
  // 两处水平弯道：内外都有红白路肩，外侧是砂石缓冲区
  const flat: [number, number][] = [[S.C1 - 8, S.D1 + 8], [S.E1 - 8, S.total + 8]]
  const kerb = fuse(flat.flatMap(([a, b]) => [ribbon(a, b, H + 1.3, H, { lift: 0.035, step: 1.5 }), ribbon(a, b, -H, -H - 1.3, { lift: 0.035, step: 1.5 })]))
  const gravel = fuse([ribbon(S.C1 - 30, S.D1 + 26, -H - 1.3, -40, { lift: 0.008, step: 2, vLen: 6 }), ribbon(S.E1 - 24, S.total + 22, -H - 1.3, -30, { lift: 0.008, step: 2, vLen: 6 })])
  const tires = fuse([ribbon(S.C1 - 30, S.D1 + 26, -40.4, -40.4, { ya: () => 0, yb: () => 1.15, vLen: 1.2 }), ribbon(S.E1 - 24, S.total + 22, -30.4, -30.4, { ya: () => 0, yb: () => 1.15, vLen: 1.2 })])
  const tireTop = fuse([ribbon(S.C1 - 30, S.D1 + 26, -40.4, -41.3, { lift: 1.15 }), ribbon(S.E1 - 24, S.total + 22, -30.4, -31.3, { lift: 1.15 })])
  // 波形护栏：哪一段、离中线多远
  const rails: [number, number, number][] = [[-6, S.B0 - 46, -9.5], [S.B1 + 44, S.hump0 - 2, -9.5], [S.B1 + 44, S.hump0 - 2, 9.5], [S.hump0 + HUMP_LEN + 2, S.C1 - 30, -9.5], [S.hump0 + HUMP_LEN + 2, S.C1 - 8, 9.5], [S.C1 - 8, S.D1 + 8, 10.2], [S.D1 + 26, S.E1 - 24, -9.5], [S.D1 + 8, S.E1 - 8, 9.5], [S.E1 - 8, S.total + 8, 10.2]]
  const armco = fuse(rails.map(([a, b, q]) => ribbon(a, b, q, q, { ya: y => y + 0.4, yb: y => y + 0.78, vLen: 4 })))
  const posts: Part[] = [], v = new THREE.Vector3()
  for (const [a, b, q] of rails) for (let s = a; s <= b; s += 4) { onTrack(s, q + Math.sign(q) * 0.07, 0, v); posts.push(box(v.x, v.y, v.z, 0.1, 0.8, 0.1, '#7d8388')) }
  // 倾斜弯道：外沿一道护墙（从地面砌到路面以上 1 m），上面是防护网；内侧一圈平的缓冲带
  const b0 = S.B0 - 46, b1 = S.B1 + 46
  const wall = fuse([ribbon(b0, b1, -H - 0.3, -H - 0.3, { ya: () => 0, yb: y => y + 1.0 - 0.3 * 0, vLen: 3 }), ribbon(b0, b1, -H - 0.3, -H - 0.75, { lift: 1.0 }), ribbon(b0, b1, -H - 0.75, -H - 0.75, { ya: () => 0, yb: y => y + 1.0, vLen: 3 })])
  const fence = ribbon(b0, b1, -H - 0.5, -H - 0.5, { ya: y => y + 1.0, yb: y => y + 3.8, vLen: 1.4 })
  const fposts: Part[] = [], t = new THREE.Vector3()
  for (let s = b0; s <= b1; s += 4) { onTrack(s, -H - 0.55, 0, v); onTrack(s, -H + 0.1, 0, t); fposts.push(beam([v.x, v.y + 1, v.z], [v.x, v.y + 3.6, v.z], 0.09, '#8b9197'), beam([v.x, v.y + 3.6, v.z], [(v.x + t.x) / 2 + (t.x - v.x) * 0.3, v.y + 4.1, (v.z + t.z) / 2 + (t.z - v.z) * 0.3], 0.07, '#8b9197')) }
  const apron = ribbon(b0, b1, H + 4, H, { ya: () => 0.012, yb: () => 0.012, step: 2 })
  // 立交：两侧的挡墙（桥洞处只留桥面板那么厚）、栏杆、桥洞里的桥面底板、桥台
  const h0 = S.hump0 - 1, h1 = S.hump0 + HUMP_LEN + 1
  const side = (q: number) => ribbon(h0, h1, q, q, { step: 0.5, vLen: 3, ya: (y, s) => inGap(s) ? Math.max(0, y - 0.95) : 0, yb: y => y + 0.32 })
  const bridge = fuse([side(H + 0.35), side(-H - 0.35), ribbon(h0, h1, H + 0.35, H + 0.05, { step: 0.5, lift: 0.32 }), ribbon(h0, h1, -H - 0.35, -H - 0.05, { step: 0.5, lift: 0.32 }), ribbon(h0, h1, H + 0.05, H + 0.05, { step: 0.5, ya: y => y, yb: y => y + 0.32 }), ribbon(h0, h1, -H - 0.05, -H - 0.05, { step: 0.5, ya: y => y, yb: y => y + 0.32 }),
    ...[HUMP_AT.crest1, HUMP_AT.crest2].map(c => ribbon(S.hump0 + c - GAP, S.hump0 + c + GAP, H + 0.35, -H - 0.35, { step: 0.5, lift: -0.95 }))])
  const abut: Part[] = [], hv = new THREE.Vector3(), hw = new THREE.Vector3()
  // 桥上的钢栏杆：立柱加两道横杆
  for (const q of [H + 0.2, -H - 0.2]) for (let s = h0; s < h1; s += 2) { onTrack(s, q, 0.32, hv); onTrack(s + 2, q, 0.32, hw); abut.push(box(hv.x, hv.y, hv.z, 0.06, 0.8, 0.06, '#e9e7e0'), beam([hv.x, hv.y + 0.78, hv.z], [hw.x, hw.y + 0.78, hw.z], 0.06, '#e9e7e0'), beam([hv.x, hv.y + 0.42, hv.z], [hw.x, hw.y + 0.42, hw.z], 0.04, '#e9e7e0')) }
  for (const c of [HUMP_AT.crest1, HUMP_AT.crest2]) for (const k of [-1, 1]) {
    const p = trackAt(S.hump0 + c + k * GAP)
    abut.push(box(p.x - k * 0.5, 0, p.z, 1.0, p.y - 0.9, W + 0.7, '#a9a69c'))
    for (const z of [-H - 0.6, H + 0.6]) abut.push(box(p.x - k * 0.4, 0, p.z + z, 1.6, p.y + 0.32, 0.5, '#9d9a90'))       // 桥台两角的墩柱
    // 拱肋：从桥台脚到桥顶下面的一道弧形梁，分几段拼
    for (const z of [-H - 0.1, H + 0.1]) for (let i = 0; i < 6; i++) {
      const u0 = i / 6, u1 = (i + 1) / 6, top = trackAt(S.hump0 + c), x0 = p.x + (top.x - p.x) * u0, x1 = p.x + (top.x - p.x) * u1
      const y = (u: number) => 1.2 + (top.y - 1.2 - 1.15) * (1 - (1 - u) * (1 - u))
      abut.push(beam([x0, y(u0), p.z + z], [x1, y(u1), p.z + z], 0.42, '#b5b2a8'))
    }
  }
  // 起跑线、发车格
  const grid: Part[] = []
  for (let i = 0; i < 10; i++) { const x = -18 - i * 8, z = i % 2 ? 2.6 : -2.6; grid.push(box(x, 0.016, z, 0.14, 0.004, 2.4, '#ecebe4'), box(x - 0.7, 0.016, z - 1.2, 1.4, 0.004, 0.12, '#ecebe4'), box(x - 0.7, 0.016, z + 1.2, 1.4, 0.004, 0.12, '#ecebe4')) }
  return { asphalt, lines, kerb, gravel, tires, tireTop, armco, posts: mergeParts(posts), wall, fence, fposts: mergeParts(fposts), apron, bridge, abut: mergeParts(abut), grid: mergeParts(grid) }
}
/** 轮胎墙的贴图：一摞摞旧轮胎，隔几摞刷成白色 */
export function makeTires() {
  return once('tires', () => {
    const { c, g } = canvas(128, 128)
    g.fillStyle = '#101112'; g.fillRect(0, 0, 128, 128)
    for (let col = 0; col < 2; col++) for (let row = 0; row < 5; row++) {
      const x = col * 64 + 3, y = row * 25.6 + 2
      g.fillStyle = col === 0 && row % 2 === 0 ? '#d9d6cc' : '#232527'; g.beginPath(); g.roundRect(x, y, 58, 21.6, 10); g.fill()
      g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(x + 8, y + 3, 42, 2.5); g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(x + 6, y + 17, 46, 3)
    }
    return tex(c, true)
  })
}

// ---------- 维修区大楼 ----------
export const PIT = { x0: -54, bay: 9, bays: 12, front: -21, back: -33, h1: 4.6, h2: 8.4 }
export function pitParts() {
  const B: Part[] = [], M: Part[] = [], lights: Part[] = [], { x0, bay, bays, front, back, h1, h2 } = PIT, x1 = x0 + bay * bays, cx = (x0 + x1) / 2, len = x1 - x0, wallC = '#d9d7cf', trim = '#c8322b', dk = '#2b3036'
  // 一层：后墙、两端山墙、车库之间的隔墙和门垛、门楣；地面是浅灰的环氧地坪
  B.push(box(cx, 0, back + 0.15, len + 0.6, h1, 0.3, wallC), box(x0 - 0.15, 0, (front + back) / 2, 0.3, h1, back - front, wallC), box(x1 + 0.15, 0, (front + back) / 2, 0.3, h1, back - front, wallC))
  B.push(box(cx, 0.005, (front + back) / 2, len, 0.02, back - front, '#aeb2b3'), box(cx, 3.9, front + 0.2, len + 0.6, h1 - 3.9, 0.4, '#eceae3'), box(cx, 3.82, front + 0.02, len + 0.6, 0.12, 0.05, trim))
  for (let i = 0; i <= bays; i++) { const x = x0 + i * bay; B.push(box(x, 0, front + 0.3, 0.7, 3.9, 0.6, '#eceae3'), box(x, 0, front - 0.02, 0.72, 1.1, 0.04, i % 2 ? '#e2b534' : dk)); if (i > 0 && i < bays) B.push(box(x, 0, (front + back) / 2 - 0.4, 0.14, h1, back - front - 1.2, '#cfcdc5')) }
  for (let i = 0; i < bays; i++) {
    const x = x0 + (i + 0.5) * bay
    M.push(box(x, 3.5, front + 0.42, bay - 0.8, 0.42, 0.34, '#8f959a'))                                         // 卷起来的卷帘门
    lights.push(box(x - 1.8, h1 - 0.1, (front + back) / 2, 0.22, 0.05, 6, '#fff6de'), box(x + 1.8, h1 - 0.1, (front + back) / 2, 0.22, 0.05, 6, '#fff6de'))
    // 后墙：工具挂板、一条工作台、红色工具柜、轮胎架
    B.push(box(x - 1.6, 1.25, back + 0.33, 3.4, 1.5, 0.05, '#6f7479'), box(x - 1.6, 0, back + 0.75, 3.4, 0.9, 0.7, '#b98a52'), box(x - 1.6, 0.9, back + 0.75, 3.5, 0.05, 0.76, '#3a3d41'))
    for (let k = 0; k < 7; k++) M.push(box(x - 3 + k * 0.45, 1.55 + (k % 3) * 0.28, back + 0.37, 0.07, 0.32 + (k % 2) * 0.16, 0.03, k % 2 ? '#c9ccd0' : '#d6402f'))
    M.push(box(x + 1.5, 0.12, back + 0.8, 1.3, 1.0, 0.62, '#c0302a'), box(x + 1.5, 1.12, back + 0.8, 1.34, 0.04, 0.66, '#1c1e21'))
    for (let k = 0; k < 4; k++) M.push(box(x + 1.5, 0.2 + k * 0.23, back + 1.115, 1.2, 0.012, 0.01, '#1c1e21'), box(x + 1.5, 0.27 + k * 0.23, back + 1.125, 0.5, 0.03, 0.02, '#c9ccd0'))
    for (const sx of [-0.45, 0.45]) M.push(cyl(x + 1.5 + sx, 0, back + 0.8, 0.045, 0.12, '#1c1e21'))
    M.push(box(x + 3.3, 0, back + 0.7, 0.06, 2.3, 0.06, dk), box(x + 4.0, 0, back + 0.7, 0.06, 2.3, 0.06, dk))
    for (let k = 0; k < 4; k++) for (const y of [0.42, 1.14, 1.86]) M.push({ p: [x + 3.65, y, back + 0.55 + k * 0.29], s: [0.33, 0.25, 0], c: '#141516', cyl: true, r: [Math.PI / 2, 0, 0] }, { p: [x + 3.65, y, back + 0.55 + k * 0.29], s: [0.2, 0.26, 0], c: '#b9bcc0', cyl: true, r: [Math.PI / 2, 0, 0] })
  }
  // 二层：楼板、阳台和栏杆、屋顶出檐和细柱；玻璃幕墙另外贴
  B.push(box(cx, h1, (front + back) / 2 - 0.9, len + 0.6, 0.3, back - front + 1.8 + 1.8, '#e3e1da'), box(cx, h2, (front + back) / 2 - 1.3, len + 2.4, 0.36, back - front + 5, '#f0eee8'), box(cx, h2 + 0.36, (front + back) / 2 - 1.3, len + 2.6, 0.1, back - front + 5.2, trim))
  B.push(box(cx, h1 + 0.3, back + 0.15, len + 0.6, h2 - h1 - 0.3, 0.3, wallC), box(x0 - 0.15, h1 + 0.3, (front + back) / 2 - 0.5, 0.3, h2 - h1 - 0.3, back - front - 1, wallC), box(x1 + 0.15, h1 + 0.3, (front + back) / 2 - 0.5, 0.3, h2 - h1 - 0.3, back - front - 1, wallC))
  for (let x = x0; x <= x1 + 0.01; x += bay) { M.push(box(x, h1 + 0.3, front + 1.7, 0.16, h2 - h1 - 0.3, 0.16, '#eceae3'), box(x, h1 + 0.3, front + 1.72, 0.05, 1.05, 0.05, dk)) }
  M.push(box(cx, h1 + 1.33, front + 1.72, len, 0.05, 0.07, dk), box(cx, h1 + 0.36, front + 1.72, len, 0.04, 0.05, dk))
  // 屋顶上的空调机、天线
  const r = rng(8)
  for (let i = 0; i < 9; i++) { const x = x0 + 6 + i * 12 + r() * 3; M.push(box(x, h2 + 0.46, back + 3 + r() * 3, 1.8, 0.9, 1.1, '#b9bec2'), cyl(x, h2 + 1.36, back + 3.3, 0.36, 0.06, '#6f7479')) }
  M.push(cyl(x0 + 8, h2 + 0.46, back + 6, 0.05, 5, '#8b9197'), cyl(x1 - 8, h2 + 0.46, back + 6, 0.05, 3.4, '#8b9197'))
  // 东头的赛事控制塔：四层，顶层一圈玻璃
  const tx = x1 + 6.2
  B.push(box(tx, 0, (front + back) / 2, 11, 13, back - front, wallC), box(tx, 13, (front + back) / 2 + 0.6, 13, 0.3, back - front + 2.6, '#e3e1da'), box(tx, 16.2, (front + back) / 2 + 0.6, 13.6, 0.4, back - front + 3.2, '#f0eee8'), box(tx, 16.6, (front + back) / 2 + 0.6, 13.8, 0.1, back - front + 3.4, trim))
  for (const y of [1.3, 5.2, 9.1]) B.push(box(tx, y, front - 0.03, 9.4, 2.3, 0.06, '#27404f'))
  for (let k = 0; k < 5; k++) for (const y of [1.3, 5.2, 9.1]) M.push(box(tx - 4.7 + k * 2.35, y, front - 0.07, 0.07, 2.3, 0.04, '#d5d8da'))
  // 维修通道和主直道之间的隔墙：矮混凝土墙，上面一道防护网的立柱；信号台
  for (let x = -70; x <= 70; x += 5) M.push(box(x, 1.0, -7.4, 0.07, 2.2, 0.07, '#8b9197'))
  B.push(box(0, 0, -7.4, 140.4, 1.0, 0.36, '#c9c7bf'), box(0, 0.0, -7.2, 140.4, 0.24, 0.05, trim))
  return { B: mergeParts(B), M: mergeParts(M), lights: mergeParts(lights) }
}

// ---------- 看台 ----------
/** 一座阶梯看台：长 len、rows 排；原点在第一排前沿的中点，观众朝 +z 看。返回结构、座椅斜面的尺寸 */
export function standParts(len: number, rows: number) {
  const P: Part[] = [], S2: Part[] = [], dp = 0.85, rise = 0.46, base = 1.6, depth = rows * dp, top = base + rows * rise, c = '#c4c1b8'
  for (let i = 0; i < rows; i++) P.push(box(0, 0, -(i + 0.5) * dp, len, base + (i + 1) * rise - 0.3, dp, i % 2 ? c : '#bab7ae'))
  P.push(box(0, 0, 0.12, len, base + 0.9, 0.24, '#d9d7cf'), box(0, 0, -depth - 0.2, len + 0.6, top + 2.4, 0.4, '#31566f'), box(0, top + 1.0, -depth - 0.42, len + 0.6, 0.9, 0.06, '#e9e7e0'))
  for (let x = -len / 2 + 3; x < len / 2 - 1; x += 6) P.push(box(x, 0, -depth - 0.43, 2.2, 2.6, 0.06, '#1b2a34'), box(x + 3, 0, -depth - 0.46, 0.22, top + 2.4, 0.12, '#e9e7e0'))
  for (const k of [-1, 1]) P.push(box(k * (len / 2 + 0.15), 0, -depth / 2, 0.3, top + 1.2, depth + 0.4, '#b3b0a7'))
  for (let x = -len / 2 + len / 8; x < len / 2; x += len / 4) P.push(box(x, 0, -depth / 2 + 0.1, 1.3, top, depth, '#a7a49b'))            // 上下的走道
  // 顶棚：后排立柱、向前挑出的钢梁、一层屋面板
  for (let x = -len / 2; x <= len / 2 + 0.01; x += len / Math.round(len / 9)) {
    S2.push(box(x, 0, -depth - 0.6, 0.36, top + 5.2, 0.36, '#e9e7e0'), beam([x, top + 5.2, -depth - 0.6], [x, top + 3.6, 0.6], 0.3, '#e9e7e0'), beam([x, top + 2.2, -depth - 0.6], [x, top + 4.5, -depth * 0.45], 0.16, '#e9e7e0'))
  }
  P.push({ p: [0, top + 4.5, -depth / 2], s: [len + 1.6, 0.14, depth + 2.6], c: '#f1efe9', r: [Math.atan2(1.6, depth + 1.2), 0, 0] })
  return { P: mergeParts(P), S: mergeParts(S2), depth, base, rise: rows * rise, len, rows }
}
/** 看台：结构加座椅。座椅是一张铺在阶梯上的斜面，一排排椅背，零星坐着人 */
export function Stand({ len, rows, color = '#2f6f9f', position, rotation = 0 }: { len: number; rows: number; color?: string; position: V3; rotation?: number }) {
  const g = useMemo(() => standParts(len, rows), [len, rows]), seats = useMemo(() => rep(makeSeats(color), len / 8, rows), [color, len, rows])
  const tilt = Math.atan2(g.rise, g.depth), L = Math.hypot(g.rise, g.depth)
  return <group position={position} rotation-y={rotation}>
    <mesh geometry={g.P} castShadow receiveShadow><Painted rough={0.85} metal={0.05} /></mesh>
    <mesh geometry={g.S} castShadow><Painted rough={0.5} metal={0.4} /></mesh>
    <mesh position={[0, g.base + g.rise / 2 + 0.22, -g.depth / 2]} rotation-x={-Math.PI / 2 + tilt}><planeGeometry args={[len - 0.4, L]} /><meshStandardMaterial map={seats} roughness={0.8} /></mesh>
  </group>
}

// ---------- 竖直环道 ----------
/** 环道的位置：圆心下方的地面点、路面的半径（车的重心在半径 LOOP.r 的圆上）、路面宽、进出两条直道错开多少 */
export const RING = { x: 122, z: -108, R: LOOP.r + 0.55, w: 3.4, shift: 3.8, lead: 46 }
const TAU = Math.PI * 2
/** 沿环道走了 d 米（从最低点算起，负的是进环以前的直道）：路面中线的位置和转过的角度 */
export function ringAt(d: number, lift = 0, out = new THREE.Vector3()) {
  const { x, z, R, shift } = RING, L = TAU * R
  if (d <= 0) return { p: out.set(x + d, lift, z + shift / 2), phi: 0 }
  if (d >= L) return { p: out.set(x + d - L, lift, z - shift / 2), phi: TAU }
  const phi = d / R, k = phi / TAU, zs = shift / 2 - shift * (k * k * (3 - 2 * k))
  return { p: out.set(x + (R - lift) * Math.sin(phi), R - (R - lift) * Math.cos(phi), z + zs), phi }
}
export function ringGeo() {
  const { R, w, lead } = RING, L = TAU * R, N = 120, pos: number[] = [], idx: number[] = [], a = new THREE.Vector3()
  // 路面：一圈钢板，有厚度（内外两层加两条边）
  for (let i = 0; i <= N; i++) {
    const d = L * i / N
    for (const [q, lift] of [[-w / 2, 0], [w / 2, 0], [w / 2, -0.14], [-w / 2, -0.14]] as const) { ringAt(d, lift, a); pos.push(a.x, a.y, a.z + q) }
    if (i < N) { const k = i * 4; for (let j = 0; j < 4; j++) { const p = k + j, q2 = k + (j + 1) % 4; idx.push(p, q2, p + 4, q2, q2 + 4, p + 4) } }
  }
  const plate = new THREE.BufferGeometry(); plate.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); plate.setIndex(idx); plate.computeVertexNormals()
  // 钢架：环外面一道道箍，两侧各一根沿环的圆管；落地的斜撑和两座塔架
  const F: Part[] = [], c = '#c8322b', st = '#d9dcdf', b = new THREE.Vector3(), tube = (lift: number, q: number, t: number, col: string) => { for (let i = 0; i < N; i++) { ringAt(L * i / N, lift, a); ringAt(L * (i + 1) / N, lift, b); F.push(beam([a.x, a.y, a.z + q], [b.x, b.y, b.z + q], t, col)) } }
  tube(-0.32, -w / 2 - 0.12, 0.2, c); tube(-0.32, w / 2 + 0.12, 0.2, c); tube(0.16, -w / 2 - 0.06, 0.07, st); tube(0.16, w / 2 + 0.06, 0.07, st)
  for (let i = 0; i < 36; i++) { ringAt(L * (i + 0.5) / 36, -0.24, a); F.push(box(a.x, a.y - 0.07, a.z, 0.14, 0.14, w + 0.5, c, [0, 0, (i + 0.5) / 36 * TAU])) }
  // 支撑：环的左右各两座格构塔（前后各一座，站在环外，不挡车走的那一圈），塔顶两道桁架梁跨过环顶，吊杆吊住环顶；
  // 塔腰伸出水平撑杆顶住环的左右两侧；环下半圈几根斜腿落地
  const top = 2 * R + 2.4, tx = R + 2.6, tz = w / 2 + RING.shift / 2 + 2.6, half = 0.7
  const lattice = (cx: number, cz: number, h: number) => {
    const cs: [number, number][] = [[-half, -half], [half, -half], [half, half], [-half, half]], n = Math.round(h / 1.8)
    for (const [ox, oz] of cs) { F.push(beam([cx + ox, 0, cz + oz], [cx + ox, h, cz + oz], 0.16, st)); F.push(box(cx + ox, 0, cz + oz, 0.5, 0.12, 0.5, '#8d8a82')) }
    for (let i = 0; i <= n; i++) {
      const y0 = h * i / n, y1 = h * (i + 1) / n
      for (let j = 0; j < 4; j++) {
        const [ax, az] = cs[j], [bx, bz] = cs[(j + 1) % 4]
        F.push(beam([cx + ax, y0, cz + az], [cx + bx, y0, cz + bz], 0.07, st))
        if (i < n) F.push(beam([cx + ax, y0, cz + az], [cx + bx, y1, cz + bz], 0.05, st))
      }
    }
  }
  for (const q of [-1, 1]) for (const k of [-1, 1]) lattice(RING.x + k * tx, RING.z + q * tz, top)
  // 塔顶的桁架梁：上下两根弦杆，中间斜腹杆；前后两道之间几根横梁
  for (const q of [-1, 1]) {
    const z = RING.z + q * tz, n = 12
    for (const y of [top, top + 1.4]) F.push(beam([RING.x - tx - half, y, z], [RING.x + tx + half, y, z], 0.2, c))
    for (let i = 0; i < n; i++) { const x0 = RING.x - tx + 2 * tx * i / n, x1 = RING.x - tx + 2 * tx * (i + 1) / n; F.push(beam([x0, i % 2 ? top : top + 1.4, z], [x1, i % 2 ? top + 1.4 : top, z], 0.08, c), beam([x0, top, z], [x0, top + 1.4, z], 0.06, c)) }
  }
  for (const x of [-tx, -tx / 2, 0, tx / 2, tx]) F.push(beam([RING.x + x, top + 1.4, RING.z - tz], [RING.x + x, top + 1.4, RING.z + tz], 0.12, c))
  // 吊杆：从桁架梁吊住环顶一段
  for (const f of [0.44, 0.5, 0.56]) { ringAt(L * f, -0.32, a); for (const q of [-1, 1]) F.push(beam([a.x, a.y, a.z + q * (w / 2 + 0.12)], [a.x, top, RING.z + q * tz], 0.06, '#5d6166')) }
  // 塔腰的水平撑杆，顶住环的左右两侧
  for (const k of [-1, 1]) { ringAt(L * (k > 0 ? 0.25 : 0.75), -0.32, a); for (const q of [-1, 1]) F.push(beam([RING.x + k * (tx - half), a.y, RING.z + q * (tz - half)], [a.x, a.y, a.z + q * (w / 2 + 0.12)], 0.18, st)) }
  // 下半圈的斜腿：只落在没有进出直道的那一侧
  for (const f of [0.1, 0.17, 0.83, 0.9]) { ringAt(L * f, -0.32, a); for (const q of [a.x > RING.x ? 1 : -1]) { const fx = a.x + (a.x - RING.x) * 0.25; F.push(beam([a.x, a.y, a.z + q * (w / 2 + 0.12)], [fx, 0, a.z + q * (w / 2 + 1.6)], 0.14, st), box(fx, 0, a.z + q * (w / 2 + 1.6), 0.5, 0.12, 0.5, '#8d8a82')) } }
  for (const [px, pz] of [[-1, 1], [1, -1]]) F.push(box(RING.x + px * lead / 2, 0.01, RING.z + pz * RING.shift / 2, lead, 0.02, w + 1.0, '#44474b'))
  // 进出直道两边的矮护栏和一排锥桶
  for (const [px, pz] of [[-1, 1], [1, -1]]) for (const q of [-1, 1]) F.push(box(RING.x + px * (lead / 2 + 4), 0.3, RING.z + pz * RING.shift / 2 + q * (w / 2 + 0.4), lead - 10, 0.1, 0.06, st))
  return { plate, frame: mergeParts(F) }
}
/** 带夹轨轮的车用的一对夹轨：贴在环道路面两侧、比路面高一点的两根方管 */
export function clampRails() {
  const { R, w } = RING, L = TAU * R, F: Part[] = [], a = new THREE.Vector3(), b = new THREE.Vector3()
  for (const q of [-1, 1]) for (let i = -6; i < 126; i++) { ringAt(L * i / 120, 0.2, a); ringAt(L * (i + 1) / 120, 0.2, b); F.push(beam([a.x, a.y, a.z + q * (w / 2 - 0.25)], [b.x, b.y, b.z + q * (w / 2 - 0.25)], 0.1, '#e2b534')) }
  return mergeParts(F)
}

// ---------- 铁路、站台、试车场上的零碎 ----------
export const RAIL = { x: 40, z0: -640, z1: -184, tiltZ: -300 }
export function railParts(tilt: number) {
  const Sl: Part[] = [], R: Part[] = [], len = RAIL.z1 - RAIL.z0, zc = (RAIL.z0 + RAIL.z1) / 2
  for (let z = RAIL.z1 - 0.3; z > -440; z -= 0.62) Sl.push(box(0, 0.36, z, 2.6, 0.2, 0.26, '#8d8a82'))
  // 钢轨：轨底、轨腰、轨头
  for (const k of [-1, 1]) { const x = k * 0.7675; R.push(box(x, 0.56, zc, 0.15, 0.025, len, '#5b4a3e'), box(x, 0.585, zc, 0.03, 0.1, len, '#5b4a3e'), box(x, 0.685, zc, 0.075, 0.05, len, '#9aa0a6')) }
  for (let z = RAIL.z1 - 0.3; z > -440; z -= 0.62) for (const k of [-1, 1]) for (const d of [-0.11, 0.11]) R.push(box(k * 0.7675 + d, 0.56, z, 0.05, 0.05, 0.1, '#3d3f42'))
  // 站台、雨棚、车挡
  const St: Part[] = [], px = 4.3, pz = -356
  St.push(box(px, 0, pz, 5, 1.1, 40, '#bdbab0'), box(px - 2.35, 1.1, pz, 0.3, 0.02, 40, '#e2b534'), box(px + 2.3, 1.1, pz, 0.08, 1.1, 40, '#8b9197'))
  for (let z = pz - 16; z <= pz + 16; z += 8) St.push(box(px + 1, 1.1, z, 0.24, 3.4, 0.24, '#e9e7e0'), beam([px + 1, 4.5, z], [px - 2.2, 4.9, z], 0.16, '#e9e7e0'), beam([px + 1, 4.5, z], [px + 2.6, 4.75, z], 0.16, '#e9e7e0'))
  St.push({ p: [px - 0.6, 5.0, pz], s: [3.6, 0.1, 38], c: '#3f6b85', r: [0, 0, -0.12] }, { p: [px + 1.9, 4.82, pz], s: [1.7, 0.1, 38], c: '#3f6b85', r: [0, 0, 0.16] })
  St.push(box(0, 0.5, RAIL.z1 + 1.4, 2.6, 1.3, 0.5, '#c8322b'), box(0, 0.5, RAIL.z1 + 1.9, 2.2, 0.9, 1.2, '#8d8a82'))
  for (let z = pz - 12; z <= pz + 12; z += 12) St.push(box(px + 1.2, 1.1, z + 3, 0.5, 0.45, 1.6, '#8a5a34'))
  void tilt
  return { sleepers: mergeParts(Sl), rails: mergeParts(R), station: mergeParts(St) }
}
/** 圆形试车场上的白线、圆心的标志杆、锥桶；起跑灯架；内场的零碎 */
export function padParts(cx: number, cz: number) {
  const P: Part[] = []
  P.push(cyl(cx, 0, cz, 0.06, 5.2, '#e9e7e0'), cyl(cx, 0, cz, 0.35, 0.12, '#55585c'), box(cx + 0.62, 4.3, cz, 1.2, 0.8, 0.02, '#e2b534'))
  for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; for (const r of [37.5]) { const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; P.push(box(x, 0, z, 0.34, 0.03, 0.34, '#1c1e21')); for (let k = 0; k < 5; k++) P.push(cyl(x, 0.03 + k * 0.1, z, 0.13 - k * 0.022, 0.1, k === 2 ? '#f4efe2' : '#e2702a')) } }
  // 起跑灯架：横跨主直道的门架，五组红灯
  P.push(box(0, 0, -7.9, 0.4, 8, 0.4, '#3a3d41'), box(0, 0, 7.9, 0.4, 8, 0.4, '#3a3d41'), box(0, 7.6, 0, 0.5, 0.7, 16.2, '#3a3d41'))
  for (let i = -2; i <= 2; i++) P.push(box(-0.3, 6.6, i * 1.5, 0.12, 0.95, 0.7, '#17191c'))
  return mergeParts(P)
}
void humpAt
