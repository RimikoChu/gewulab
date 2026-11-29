// 疾控中心：河对岸小山上的一栋三层楼。南面一层是通高的玻璃大厅（第 3 课的水柜在里面），东边二层是数据室（第 7 课），
// 楼顶是一块带栏杆的平台（第 4 课的大屏立在南沿）。旁边山的西肩上是观景台（第 2 课）。
import { useMemo } from 'react'
import * as THREE from 'three'
import { CDC, DATA, HALL, OVERLOOK, OVERLOOK_Y, ROOF_Y } from './layout'
import { Kit, canvasTex, rng, speckle } from './parts'

const PANEL = '#e9ebe8', DARK = '#3e464c', ALU = '#c3c8cb'
function makeStoneFloor() {
  return canvasTex(512, 512, g => {
    speckle(g, 512, 512, '#cfcac0', '120,114,104', '240,236,228', 9000, 21)
    g.strokeStyle = 'rgba(90,86,80,0.35)'; g.lineWidth = 2
    for (let i = 0; i <= 512; i += 128) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 512); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(512, i); g.stroke() }
  })
}
function makeSign() {
  return canvasTex(1024, 128, g => {
    g.fillStyle = '#1f5f8f'; g.fillRect(0, 0, 1024, 128)
    g.fillStyle = '#ffffff'; g.font = '700 72px "PingFang SC","Microsoft YaHei",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('疾病预防控制中心', 512, 68)
  })
}

export function Cdc() {
  const { geo, glass } = useMemo(() => {
    const K = new Kit(), G = new Kit(), { x, z, w, d, y } = CDC, x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, top = ROOF_Y
    // 台基、地坪
    K.box(w + 8, 0.6, d + 10, x, y - 0.6, z + 2, '#a9a499')
    // 北墙、东墙、西墙（内外一样的白色铝板），屋顶板
    K.box(w, top - y, 0.4, x, y, z0 + 0.2, PANEL)
    K.box(0.4, top - y, d, x0 + 0.2, y, z, PANEL); K.box(0.4, top - y, d, x1 - 0.2, y, z, PANEL)
    K.box(w + 0.6, 0.6, d + 0.6, x, top - 0.6, z, '#d8dbd8')
    K.box(w + 0.8, 1.1, 0.25, x, top, z1 + 0.18, '#d0d4d2'); K.box(w + 0.8, 1.1, 0.25, x, top, z0 - 0.18, '#d0d4d2')
    // 外墙的分缝：每 1.2 m 一道
    for (let k = x0 + 1.2; k < x1; k += 1.2) K.box(0.03, top - y, 0.02, k, y, z0 - 0.01, '#c2c6c4')
    // 南面：西边大厅整面玻璃幕墙（竖梃、横梃），东边两层带窗的墙
    const hx1 = HALL.x1
    for (let k = x0 + 0.4; k <= hx1 + 0.01; k += 1.6) K.box(0.1, top - y - 0.6, 0.22, k, y, z1 - 0.1, ALU)
    for (const hy of [0.05, 2.8, 5.6]) K.box(hx1 - x0, 0.1, 0.24, (x0 + hx1) / 2, y + hy, z1 - 0.1, ALU)
    G.box(hx1 - x0 - 0.4, top - y - 0.7, 0.04, (x0 + hx1) / 2, y + 0.05, z1 - 0.12, '#a8c1cc')
    K.box(x1 - hx1, top - y, 0.4, (hx1 + x1) / 2, y, z1 - 0.2, PANEL)
    for (const fy of [1.1, 5.5]) for (let k = hx1 + 2; k < x1 - 1; k += 3.2) { K.box(2.4, 2, 0.14, k, y + fy, z1 + 0.02, DARK); G.box(2.3, 1.9, 0.04, k, y + fy + 0.05, z1 + 0.1, '#7f97a3') }
    K.box(x1 - hx1, 0.3, d - 0.4, (hx1 + x1) / 2, DATA.y - 0.3, z, '#d8d6d0')               // 东边二层的楼板
    // 入口雨棚
    K.box(10, 0.3, 4, x - 8, y + 4, z1 + 2, '#d8dbd8'); for (const px of [-12.5, -3.5]) K.cyl(0.12, 4, x + px, y, z1 + 3.8, ALU, 12)
    // 大厅里：天花板上的条形灯槽，北墙下的服务台，墙裙
    for (let k = HALL.z0 + 3; k < HALL.z1 - 1; k += 4) K.box(HALL.x1 - HALL.x0 - 4, 0.12, 0.3, (HALL.x0 + HALL.x1) / 2, top - 0.75, k, '#f7f7f2')
    K.box(HALL.x1 - HALL.x0, 1.1, 0.06, (HALL.x0 + HALL.x1) / 2, y, z0 + 0.42, '#8a8d8f')
    K.box(7, 1.1, 1, x - 8, y, z0 + 3, '#ece9e2'); K.box(7.2, 0.06, 1.2, x - 8, y + 1.1, z0 + 3, '#3f4a52')
    K.box(0.3, top - y, HALL.z1 - HALL.z0 - 6, HALL.x1 + 0.15, y, z - 3, PANEL)               // 大厅和东翼之间的隔墙
    // 数据室：南面隔墙、门
    K.box(DATA.x1 - DATA.x0, DATA.h, 0.2, (DATA.x0 + DATA.x1) / 2, DATA.y, DATA.z1 + 0.1, '#e4e2dc')
    K.box(DATA.x1 - DATA.x0, 0.12, DATA.z1 - DATA.z0, (DATA.x0 + DATA.x1) / 2, DATA.y + DATA.h - 0.12, (DATA.z0 + DATA.z1) / 2, '#f2f1ec')
    for (let k = DATA.x0 + 2; k < DATA.x1 - 1; k += 3) K.box(1.6, 0.05, 0.3, k, DATA.y + DATA.h - 0.18, (DATA.z0 + DATA.z1) / 2, '#ffffff')
    // 楼顶：设备、栏杆
    const r = rng(4)
    for (let i = 0; i < 4; i++) { const ux = x0 + 6 + i * 10 + r() * 3; K.box(3.6, 1.8, 2.4, ux, top, z0 + 4, '#c9ccc9'); K.cyl(0.8, 0.14, ux, top + 1.8, z0 + 4, '#44494c', 18) }
    for (let k = x0 + 0.5; k <= x1 - 0.4; k += 1.5) { K.box(0.06, 1.1, 0.06, k, top + 1.1, z1 - 0.3, '#8e9396'); K.box(0.06, 1.1, 0.06, k, top + 1.1, z0 + 0.3, '#8e9396') }
    for (let k = z0 + 0.5; k <= z1 - 0.3; k += 1.5) { K.box(0.06, 1.1, 0.06, x0 + 0.3, top + 1.1, k, '#8e9396'); K.box(0.06, 1.1, 0.06, x1 - 0.3, top + 1.1, k, '#8e9396') }
    K.box(w - 0.4, 0.07, 0.08, x, top + 2.15, z1 - 0.3, '#8e9396'); K.box(w - 0.4, 0.07, 0.08, x, top + 2.15, z0 + 0.3, '#8e9396')
    K.box(0.08, 0.07, d - 0.4, x0 + 0.3, top + 2.15, z, '#8e9396'); K.box(0.08, 0.07, d - 0.4, x1 - 0.3, top + 2.15, z, '#8e9396')
    // 观景台：石板铺地的平台，南沿是挡土墙和栏杆，台上两把长椅、一架投币望远镜
    const ox = OVERLOOK.x, oz = OVERLOOK.z, oy = OVERLOOK_Y
    K.box(26, 6, 16, ox, oy - 6, oz, '#9b9486')
    for (let k = ox - 12.8; k <= ox + 12.8; k += 1.6) K.box(0.08, 1.05, 0.08, k, oy, oz + 7.7, '#4f5457')
    K.box(25.8, 0.08, 0.12, ox, oy + 1.02, oz + 7.7, '#6b4f37'); K.box(25.8, 0.05, 0.05, ox, oy + 0.5, oz + 7.7, '#4f5457')
    for (const bx of [ox + 3, ox + 8]) { K.box(1.8, 0.08, 0.5, bx, oy + 0.45, oz + 5.4, '#8a5f3d'); K.box(1.8, 0.45, 0.08, bx, oy + 0.5, oz + 5.15, '#8a5f3d'); for (const e of [-1, 1]) K.box(0.08, 0.45, 0.45, bx + e * 0.8, oy, oz + 5.4, '#333') }
    K.cyl(0.07, 1.1, ox + 11, oy, oz + 6.6, '#3d4246', 10); K.geo(new THREE.CylinderGeometry(0.12, 0.16, 0.5, 14), '#2c6b8f', [ox + 11, oy + 1.25, oz + 6.6], [1.2, 0, 0])
    return { geo: K.build(), glass: G.build() }
  }, [])
  const floor = useMemo(() => { const t = makeStoneFloor(); t.repeat.set(12, 7); return t }, [])
  const sign = useMemo(makeSign, [])
  const paving = useMemo(() => { const t = makeStoneFloor(); t.repeat.set(6, 4); return t }, [])
  return (
    <group>
      <mesh geometry={geo} castShadow receiveShadow><meshStandardMaterial vertexColors roughness={0.55} metalness={0.08} envMapIntensity={0.8} /></mesh>
      <mesh geometry={glass} renderOrder={5}><meshStandardMaterial vertexColors transparent opacity={0.22} roughness={0.04} metalness={0.3} depthWrite={false} envMapIntensity={1.6} side={THREE.DoubleSide} /></mesh>
      {/* 大厅的磨光石材地面 */}
      <mesh rotation-x={-Math.PI / 2} position={[(HALL.x0 + HALL.x1 + 16) / 2, CDC.y + 0.01, CDC.z]} receiveShadow><planeGeometry args={[CDC.w - 0.8, CDC.d - 0.6]} /><meshStandardMaterial map={floor} roughness={0.22} envMapIntensity={0.9} /></mesh>
      {/* 观景台的石板 */}
      <mesh rotation-x={-Math.PI / 2} position={[OVERLOOK.x, OVERLOOK_Y + 0.01, OVERLOOK.z]} receiveShadow><planeGeometry args={[25.8, 15.8]} /><meshStandardMaterial map={paving} roughness={0.85} /></mesh>
      {/* 数据室的地面（浅灰塑胶） */}
      <mesh rotation-x={-Math.PI / 2} position={[(DATA.x0 + DATA.x1) / 2, DATA.y + 0.005, (DATA.z0 + DATA.z1) / 2]} receiveShadow><planeGeometry args={[DATA.x1 - DATA.x0, DATA.z1 - DATA.z0]} /><meshStandardMaterial color="#a9adae" roughness={0.7} /></mesh>
      {/* 楼顶平台的防腐木地板 */}
      <mesh rotation-x={-Math.PI / 2} position={[CDC.x, ROOF_Y + 0.02, CDC.z]} receiveShadow><planeGeometry args={[CDC.w - 0.8, CDC.d - 0.8]} /><meshStandardMaterial color="#8c7a62" roughness={0.85} /></mesh>
      <mesh position={[CDC.x + 12, ROOF_Y - 0.45, CDC.z + CDC.d / 2 + 0.32]}><planeGeometry args={[18, 2.1]} /><meshStandardMaterial map={sign} roughness={0.5} /></mesh>
    </group>
  )
}
