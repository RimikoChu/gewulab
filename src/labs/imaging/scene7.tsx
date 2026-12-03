// 医学影像 · 第 7 课的三维场景：一面剂量墙（台前沿斜着一把对数尺，四项检查各用一个小模型，一个个放上去），和一处铅门口（同一块板在 1 m、2 m、4 m 处接到几条射线，铅门再挡掉多少）。
import { useMemo, useRef, useState } from 'react'
import { createPortal, useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Metal, Rod, lathe, useSlide, type Label, type RY } from '@/lab-kit'
import { GEN } from './anat'
import { Beam, XTube, txt, useScreen } from './gear'
import { useJob } from './job'
import { lerp, rng, smooth, type V3 } from './kit'
import { FONT, canvasTex, clearGlass, glowMat, shellPaint, trefoil, wood } from './mats'
import { BACKGROUND, EXAMS, rulerAt, type Exam } from './physics'
import { ProbeBody } from './scene4'
import { BACK, Room, X } from './world'

// ---------- 剂量墙 ----------
// 靠墙一座两级的台：上面一级前沿斜着一把对数尺，展品（字牌座加小模型）对着尺上的数站；没挂上去的先摆在前面的矮台上
const RL = 18.6, RY0 = 10.2, Z1 = BACK + 4.2, ruleX = (mSv: number) => mSv ? -RL / 2 + 0.5 + RL * rulerAt(mSv) : -RL / 2 - 1.35
const PW = 2.78, PH = 1.95, PD = 1.9, LOW: V3 = [-0.8, 4.3, BACK + 9.4], STEP = 4.5
const plateTex = (name: string, big: string, ion: boolean) => canvasTex(570, 400, g => {
  g.fillStyle = ion ? '#f0bf2e' : '#8d9ba1'; g.fillRect(0, 0, 570, 400); g.fillStyle = '#f7f9f7'; g.beginPath(); g.roundRect(20, 20, 530, 360, 20); g.fill()
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#14252d'; g.font = `700 124px ${FONT}`; g.fillText(name, 285, 124); g.fillStyle = '#17616e'; g.font = `700 ${big.length > 8 ? 100 : 112}px ${FONT}`; g.fillText(big, 285, 280)
})
/** 四个小模型：胸片机、人头模型、CT 机、B 超探头 */
function Mini({ id }: { id: Exam }) {
  const head = useJob('head', GEN.head), m = useMemo(() => ({ white: shellPaint('#eef0ec'), dark: new THREE.MeshStandardMaterial({ color: '#39444a', roughness: 0.5, metalness: 0.3 }), skin: new THREE.MeshPhysicalMaterial({ color: '#e7b48f', roughness: 0.5, clearcoat: 0.4 }), teal: new THREE.MeshPhysicalMaterial({ color: '#2f8fa0', roughness: 0.4, clearcoat: 0.4 }) }), [])
  const ring = useMemo(() => { const q = new THREE.Shape(); q.absarc(0, 0, 1.34, 0, Math.PI * 2); const h = new THREE.Path(); h.absarc(0, 0, 0.72, 0, Math.PI * 2, true); q.holes.push(h); return new THREE.ExtrudeGeometry(q, { depth: 0.55, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.1, bevelSegments: 4, curveSegments: 48 }).translate(0, 0, -0.28) }, [])
  if (id === 'chest') return <group rotation-y={-0.5}>
    <mesh position={[0.95, 1.35, -0.1]} material={m.dark} castShadow><boxGeometry args={[0.2, 2.7, 0.3]} /></mesh><RoundedBox args={[0.16, 1.35, 1.35]} radius={0.05} position={[0.74, 1.7, 0]} material={m.white} castShadow /><mesh position={[0.65, 1.7, 0]} rotation-y={-Math.PI / 2}><planeGeometry args={[1.12, 1.12]} /><meshStandardMaterial color="#25333a" roughness={0.4} /></mesh>
    <mesh position={[-1.05, 1.35, 0]} material={m.dark} castShadow><cylinderGeometry args={[0.09, 0.12, 2.7, 20]} /></mesh><mesh position={[-0.85, 1.7, 0]} rotation-x={Math.PI / 2} material={m.white} castShadow><cylinderGeometry args={[0.3, 0.3, 1.1, 32]} /></mesh><RoundedBox args={[0.42, 0.5, 0.54]} radius={0.06} position={[-0.42, 1.7, 0]} material={m.white} castShadow />
    <Beam x0={-0.2} x1={0.64} y={1.7} a={[0.16, 0.16]} b={[0.5, 0.5]} opacity={0.55} />
  </group>
  if (id === 'headct') return <group>{head && <mesh geometry={head} material={m.skin} scale={0.92} position={[0, -5.1, 0]} rotation-y={0.5} castShadow />}<mesh position-y={1.72} rotation-x={Math.PI / 2} castShadow><torusGeometry args={[1.22, 0.1, 14, 64]} /><meshStandardMaterial color="#35c7b3" emissive="#1c7d70" roughness={0.4} /></mesh></group>
  if (id === 'chestct') return <group rotation-y={0.55}>
    <mesh geometry={ring} material={m.white} position={[0, 1.48, -0.3]} castShadow /><mesh position={[0, 1.48, 0.1]}><torusGeometry args={[0.84, 0.05, 12, 56]} /><meshStandardMaterial color="#35c7b3" emissive="#1c7d70" /></mesh>
    <RoundedBox args={[0.62, 0.12, 2.9]} radius={0.05} position={[0, 1.02, 0.5]} material={m.white} castShadow /><mesh position={[0, 0.5, 1.35]} material={m.dark} castShadow><boxGeometry args={[0.4, 1, 0.5]} /></mesh>
    <mesh position={[0, 1.3, 0.2]} rotation-x={Math.PI / 2} scale={[1.25, 1, 0.8]} material={m.skin} castShadow><capsuleGeometry args={[0.23, 1.1, 8, 20]} /></mesh><mesh position={[0, 1.32, 1.28]} material={m.skin} castShadow><sphereGeometry args={[0.2, 24, 18]} /></mesh>
  </group>
  return <group><mesh position-y={0.2} material={m.teal} castShadow><cylinderGeometry args={[0.72, 0.85, 0.4, 40]} /></mesh><group position-y={0.36} rotation-z={0.1}><ProbeHead /></group></group>
}
/** 探头头朝上立着，后面一段线 */
function ProbeHead() { return <group position-y={2.6} rotation-x={Math.PI}><ProbeBody kind="convex" s={0.21} tail={false} /></group> }
function Plate({ id, i, hung, sel, onSel }: { id: Exam; i: number; hung: boolean; sel: boolean; onSel: () => void }) {
  const e = EXAMS[i], k = useSlide(hung ? 1 : 0, 0.75), r = useRef<THREE.Group>(null)
  const t = useMemo(() => plateTex(e.name, e.dose ? `约 ${e.dose} mSv` : '0 mSv', e.dose > 0), [e])
  const A: V3 = [LOW[0] + (i - 1.5) * STEP, LOW[1], LOW[2]], B: V3 = [ruleX(e.dose), RY0, Z1 - 1.25]
  useFrame(() => { const g = r.current; if (!g) return; const q = smooth(0, 1, k), u = Math.sin(q * Math.PI); g.position.set(lerp(A[0], B[0], q), lerp(A[1], B[1], smooth(0, 0.8, q)) + u * 1.6, lerp(A[2], B[2], smooth(0.35, 1, q))) })
  return <group ref={r} onClick={ev => { ev.stopPropagation(); onSel() }} onPointerOver={() => { document.body.style.cursor = 'pointer' }} onPointerOut={() => { document.body.style.cursor = '' }}>
    <RoundedBox args={[PW, PH, PD]} radius={0.08} position-y={PH / 2} castShadow receiveShadow><meshStandardMaterial color={sel ? '#35c7b3' : e.dose ? '#e0ad22' : '#8796a0'} roughness={0.45} emissive={sel ? '#1c7d70' : '#000000'} /></RoundedBox>
    <mesh position={[0, PH / 2, PD / 2 + 0.01]}><planeGeometry args={[PW - 0.12, PH - 0.12]} /><meshStandardMaterial map={t} roughness={0.55} /></mesh>
    <mesh position={[0, 0.02, PD / 2 + 0.2]} rotation-x={Math.PI / 2} visible={k > 0.97}><coneGeometry args={[0.22, 0.5, 3]} /><meshStandardMaterial color="#d9402f" /></mesh>
    <group position-y={PH}><Mini id={id} /></group>
  </group>
}
function DoseWall({ hung, sel, onSel }: { hung: number; sel: Exam | null; onSel: (e: Exam) => void }) {
  const m = useMemo(() => {
    const W = 2560, H = 190, L = RL + 1, k = W / L
    const scale = canvasTex(W, H, g => {
      const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#f3f5f3'); q.addColorStop(1, '#cfd6d5'); g.fillStyle = q; g.fillRect(0, 0, W, H); g.fillStyle = '#1b2c34'
      for (let d = 0; d < 3; d++) for (let j = 1; j < 10; j++) { const v = 0.01 * 10 ** d * j, x = (0.5 + RL * rulerAt(v)) * k; g.fillRect(x - (j === 1 ? 5 : 2), 0, j === 1 ? 10 : 4, j === 1 ? 76 : j === 5 ? 50 : 34) }
      g.fillRect((0.5 + RL) * k - 5, 0, 10, 76); g.fillStyle = '#2f7a56'; g.fillRect((0.5 + RL * rulerAt(BACKGROUND)) * k - 7, 0, 14, 190); g.fillStyle = '#1b2c34'; g.font = `700 106px ${FONT}`; g.textBaseline = 'middle'
      for (const [v, s, a] of [[0.01, '0.01', 'left'], [0.1, '0.1', 'center'], [1, '1', 'center'], [10, '10 mSv', 'right']] as [number, string, CanvasTextAlign][]) { g.textAlign = a; g.fillText(s, (0.5 + RL * rulerAt(v)) * k + (a === 'left' ? -18 : a === 'right' ? 20 : 0), 134) }
    })
    const zero = canvasTex(256, 190, g => { g.fillStyle = '#e6eae8'; g.fillRect(0, 0, 256, 190); g.strokeStyle = '#5d6d74'; g.lineWidth = 10; g.strokeRect(5, 5, 246, 180); g.fillStyle = '#1b2c34'; g.font = `700 124px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('0', 128, 102) })
    const head = canvasTex(1800, 260, g => { g.fillStyle = '#17414d'; g.fillRect(0, 0, 1800, 260); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = '#ffffff'; g.font = `700 112px ${FONT}`; g.fillText('一次检查，大约受多少照射', 60, 92); g.fillStyle = '#9fd4d2'; g.font = `500 74px ${FONT}`; g.fillText('对数尺：往右一大格，多 10 倍', 62, 200) })
    const bg = canvasTex(760, 300, g => { g.fillStyle = '#2f7a56'; g.fillRect(0, 0, 760, 300); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffffff'; g.font = `700 104px ${FONT}`; g.fillText('天然本底 1 年', 380, 100); g.font = `700 90px ${FONT}`; g.fillStyle = '#c9f0d8'; g.fillText(`约 ${BACKGROUND} mSv`, 380, 216) })
    return { scale, zero, head, bg, L, oak: wood([4, 1], '#b98d5f') }
  }, [])
  const gap = hung >= 3, a = ruleX(0.05), b = ruleX(6), y = RY0 + PH + 3.35, cx = -0.85, W = 23.4, TILT = -0.62
  return <group>
    {/* 墙上的标题牌 */}
    <group position={[-5.2, 18.3, BACK + 0.35]}><RoundedBox args={[11.8, 1.9, 0.3]} radius={0.1} castShadow><meshStandardMaterial color="#17414d" roughness={0.6} /></RoundedBox><mesh position-z={0.16}><planeGeometry args={[11.4, 1.65]} /><meshStandardMaterial map={m.head} roughness={0.6} /></mesh></group>
    {/* 上面一级：木台，前沿斜着尺 */}
    <RoundedBox args={[W, RY0, 3.9]} radius={0.12} position={[cx, RY0 / 2, BACK + 2.2]} castShadow receiveShadow><meshStandardMaterial map={m.oak} color="#e2d3bf" roughness={0.6} /></RoundedBox>
    <group position={[0, RY0 - 0.5, Z1 + 0.32]} rotation-x={TILT}>
      <RoundedBox args={[m.L + 0.12, 1.5, 0.2]} radius={0.05} castShadow><Metal kind="aluminum" rough={0.45} env={0.8} /></RoundedBox><mesh position-z={0.11}><planeGeometry args={[m.L, 1.42]} /><meshStandardMaterial map={m.scale} roughness={0.45} /></mesh>
      <RoundedBox args={[1.9, 1.5, 0.2]} radius={0.05} position-x={ruleX(0)} castShadow><Metal kind="aluminum" rough={0.45} env={0.8} /></RoundedBox><mesh position={[ruleX(0), 0, 0.11]}><planeGeometry args={[1.8, 1.4]} /><meshStandardMaterial map={m.zero} roughness={0.45} /></mesh>
    </group>
    {/* 天然本底：固定在 2.4 处，一根绿杆从尺上立起来，牌子在最高处 */}
    <group position={[ruleX(BACKGROUND), RY0, BACK + 0.9]}><Rod from={[0, 0, 0]} to={[0, 6.3, 0]} r={0.12}><meshStandardMaterial color="#2f7a56" roughness={0.5} /></Rod><RoundedBox args={[4.9, 2.0, 0.22]} radius={0.06} position={[0, 7.2, 0.1]} castShadow><meshStandardMaterial color="#1f5a3e" roughness={0.5} /></RoundedBox><mesh position={[0, 7.2, 0.22]}><planeGeometry args={[4.7, 1.86]} /><meshStandardMaterial map={m.bg} roughness={0.5} /></mesh></group>
    {EXAMS.map((e, i) => <Plate key={e.id} id={e.id} i={i} hung={hung > i} sel={sel === e.id} onSel={() => onSel(e.id)} />)}
    {/* 差多少倍 */}
    {gap && <group position={[0, y, Z1 - 1.2]}><mesh position-x={(a + b) / 2}><boxGeometry args={[b - a, 0.12, 0.12]} /><meshBasicMaterial color="#ffb02e" toneMapped={false} /></mesh>{[a, b].map((x, i) => <group key={x} position-x={x}><mesh position-y={-0.3}><boxGeometry args={[0.1, 0.7, 0.1]} /><meshBasicMaterial color="#ffb02e" toneMapped={false} /></mesh><mesh position-x={i ? -0.25 : 0.25} rotation-z={i ? -Math.PI / 2 : Math.PI / 2}><coneGeometry args={[0.24, 0.5, 18]} /><meshBasicMaterial color="#ffb02e" toneMapped={false} /></mesh></group>)}</group>}
    {/* 前面的矮台：四个圆垫是展品原来的位置 */}
    <RoundedBox args={[STEP * 4 + 0.8, LOW[1], 3.4]} radius={0.12} position={[LOW[0], LOW[1] / 2, LOW[2]]} castShadow receiveShadow><meshStandardMaterial map={m.oak} color="#d8c4ab" roughness={0.6} /></RoundedBox>
    {EXAMS.map((e, i) => <mesh key={e.id} position={[LOW[0] + (i - 1.5) * STEP, LOW[1] + 0.02, LOW[2]]} receiveShadow><cylinderGeometry args={[1.5, 1.5, 0.04, 48]} /><meshStandardMaterial color={e.dose ? '#e0ad22' : '#8796a0'} roughness={0.6} /></mesh>)}
  </group>
}

// ---------- 铅门口 ----------
const M1 = 4.3, SRC: V3 = [-8.2, 8, 0], DX = -1.6, DT = 1.0, A = 2.4, NR = 8
const atM = (r: number) => SRC[0] + r * M1
/** 一束均匀张开的射线：同样大的一块板，1 m 处接到 4×4 条，2 m 处 2×2 条，4 m 处 1 条；铅门每个半值层挡掉剩下的一半 */
function Rays({ shut, x, board }: { shut: number; x: number; board: THREE.Group | null }) {
  const ref = useRef<THREE.InstancedMesh>(null), dots = useRef<THREE.InstancedMesh>(null)
  const k = useMemo(() => {
    const list: { d: THREE.Vector3; die: number; i: number; j: number }[] = []
    for (let j = 0; j < NR; j++) for (let i = 0; i < NR; i++) { const s = A / 4, y = (j - NR / 2 + 0.5) * s, z = (i - NR / 2 + 0.5) * s; list.push({ d: new THREE.Vector3(M1, y, z), die: (i % 2 === 0 && j % 2 === 0) ? 0 : (i % 2 === 1 && j % 2 === 1) ? 2 : 1, i, j }) }
    const g = new THREE.CylinderGeometry(0.022, 0.022, 1, 6).translate(0, 0.5, 0)
    return { list, g, mat: new THREE.MeshBasicMaterial({ color: '#59dcea', transparent: true, opacity: 0.42, toneMapped: false, depthWrite: false }), dot: glowMat('#ffe27a', 1.7), o: new THREE.Object3D(), up: new THREE.Vector3(0, 1, 0), c: new THREE.Vector3() }
  }, [])
  useFrame(() => {
    const r = ref.current, h = dots.current; if (!r) return
    k.list.forEach((q, i) => {
      const fl = q.d.y < 0 ? SRC[0] - SRC[1] / q.d.y * M1 : 99, end = Math.min(fl, (q.die && shut > 0.5) ? (q.die === 1 ? DX - DT / 4 : DX + DT / 4) : 13), l = (end - SRC[0]) / M1
      k.c.copy(q.d).normalize(); k.o.position.set(...SRC); k.o.quaternion.setFromUnitVectors(k.up, k.c); k.o.scale.set(1, q.d.length() * l, 1); k.o.updateMatrix(); r.setMatrixAt(i, k.o.matrix)
      const m = (x - SRC[0]) / M1, f = m > 3 ? A / 8 * m : 0, y = q.d.y * m - f, z = q.d.z * m - f, on = Math.abs(y) < A / 2 && Math.abs(z) < A / 2 && x < end
      k.o.position.set(-0.07, y, z); k.o.quaternion.identity(); k.o.scale.setScalar(on ? 1 : 0); k.o.updateMatrix(); h?.setMatrixAt(i, k.o.matrix)
    })
    r.instanceMatrix.needsUpdate = true; if (h) h.instanceMatrix.needsUpdate = true
  })
  return <><instancedMesh ref={ref} args={[k.g, k.mat, NR * NR]} frustumCulled={false} renderOrder={11} />{board && createPortal(<instancedMesh ref={dots} args={[undefined, undefined, NR * NR]} material={k.dot} frustumCulled={false} renderOrder={13}><sphereGeometry args={[0.14, 16, 12]} /></instancedMesh>, board)}</>
}
/** 剂量率仪：手提方盒、指针表头、提手，装在三脚架上；上面夹着一块接收板 */
function Meter({ x, rate, dist, turn, setBoard }: { x: number; rate: number; dist: number; turn: number; setBoard: (g: THREE.Group | null) => void }) {
  const n = useSlide(rate / 100, 0.7), off = dist > 3 ? A / 8 * 4 : 0, offS = useSlide(off, 1.2)
  const m = useMemo(() => ({ glass: clearGlass(0.14, 0.5, '#cfe9c9'), paint: shellPaint('#e3b12f'), dial: canvasTex(512, 320, g => {
    g.fillStyle = '#f7f8f4'; g.fillRect(0, 0, 512, 320); g.translate(256, 280); g.strokeStyle = '#1c2a30'; g.lineWidth = 5; g.beginPath(); g.arc(0, 0, 205, Math.PI * 1.17, Math.PI * 1.83); g.stroke()
    for (let i = 0; i <= 20; i++) { const a = Math.PI * (1.17 + 0.66 * i / 20), b = i % 5 === 0; g.lineWidth = b ? 6 : 3; g.beginPath(); g.moveTo(Math.cos(a) * 205, Math.sin(a) * 205); g.lineTo(Math.cos(a) * (b ? 172 : 188), Math.sin(a) * (b ? 172 : 188)); g.stroke(); if (b) txt(g, String(i * 5), Math.cos(a) * 144, Math.sin(a) * 144, 36, '#1c2a30', 'center', 700) }
    txt(g, '% · 剂量率', 0, -52, 32, '#5a6a70', 'center') }) }), [])
  const ang = Math.PI * (0.5 - (1.17 + 0.66 * n - 1)) 
  return <group position={[x, 0, 0]}>
    {/* 板正对射线接；停稳以后举高、放大，转过来对着镜头，看得清接到几条 */}
    <group ref={setBoard} position={[0.05 + 0.6 * turn, SRC[1] + offS + 2.1 * turn, offS + 1.6 * turn]} rotation-y={turn * 1.9} scale={1 + 0.75 * turn}><mesh rotation-y={Math.PI / 2} material={m.glass} renderOrder={12}><boxGeometry args={[A, A, 0.1]} /></mesh>
      {[-1, 1].map(s => <group key={s}><mesh position-y={s * A / 2}><boxGeometry args={[0.18, 0.12, A + 0.12]} /><Metal kind="aluminum" rough={0.5} env={0.7} /></mesh><mesh position-z={s * A / 2}><boxGeometry args={[0.18, A, 0.12]} /><Metal kind="aluminum" rough={0.5} env={0.7} /></mesh></group>)}</group>
    <Rod from={[0.05, 5.4, 0]} to={[0.05, SRC[1] - A / 2 + offS, offS]} r={0.09}><Metal kind="stainless" /></Rod>
    <group position={[0.1, 4.55, 0.35]}>
      <RoundedBox args={[2.7, 1.75, 1.5]} radius={0.16} smoothness={4} material={m.paint} castShadow />
      <mesh position={[0, 0.06, 0.76]}><planeGeometry args={[2.2, 1.37]} /><meshStandardMaterial map={m.dial} roughness={0.5} /></mesh>
      <group position={[0, 0.06 - 0.685 + 0.17, 0.79]} rotation-z={ang}><mesh position-y={0.42}><boxGeometry args={[0.04, 0.84, 0.02]} /><meshStandardMaterial color="#d8392f" /></mesh></group>
      <Rod from={[-0.95, 0.85, -0.2]} to={[-0.95, 1.3, -0.2]} r={0.07}><Metal kind="stainless" /></Rod><Rod from={[0.95, 0.85, -0.2]} to={[0.95, 1.3, -0.2]} r={0.07}><Metal kind="stainless" /></Rod><Rod from={[-1.05, 1.3, -0.2]} to={[1.05, 1.3, -0.2]} r={0.12}><meshStandardMaterial color="#23292d" roughness={0.7} /></Rod>
    </group>
    <Rod from={[0.05, 3.7, 0]} to={[0.05, 1.6, 0]} r={0.14}><Metal kind="aluminum" rough={0.5} env={0.7} /></Rod>
    {[0, 1, 2].map(i => { const a = i * 2.094 + 0.5; return <Rod key={i} from={[0.05, 3.0, 0]} to={[0.05 + Math.cos(a) * 1.5, 0.05, Math.sin(a) * 1.5]} r={0.08}><meshStandardMaterial color="#39434a" roughness={0.5} metalness={0.4} /></Rod> })}
  </group>
}
function Door({ shut }: { shut: number }) {
  const z = lerp(-8.6, -0.2, smooth(0, 1, shut)), m = useMemo(() => {
    const r = rng(3)
    return { tri: trefoil(), lead: canvasTex(128, 512, g => { g.fillStyle = '#58626a'; g.fillRect(0, 0, 128, 512); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${r() > 0.5 ? '160,172,180' : '30,36,40'},0.16)`; g.fillRect(r() * 128, r() * 512, 3, 8) } g.fillStyle = '#ffe27a'; g.fillRect(62, 0, 4, 512) }),
      steel: new THREE.MeshPhysicalMaterial({ color: '#c3cdd0', roughness: 0.38, metalness: 0.25, clearcoat: 0.4 }) }
  }, [])
  const lamp = useScreen(700, 200, (g, w, h) => { g.fillStyle = '#c81f24'; g.fillRect(0, 0, w, h); txt(g, '射线有害', w / 2, 62, 66, '#fff3e6', 'center', 700); txt(g, '灯亮勿入', w / 2, 142, 66, '#fff3e6', 'center', 700) }, [])
  return <group>
    {/* 门洞所在的墙：朝镜头的一边切开 */}
    <mesh position={[DX + 1.0, 10, -8.7]} castShadow receiveShadow><boxGeometry args={[0.9, 20, 8.6]} /><meshStandardMaterial color="#9db0b4" roughness={0.8} /></mesh>
    <mesh position={[DX + 1.0, 17.4, -0.6]} castShadow><boxGeometry args={[0.9, 5.2, 7.6]} /><meshStandardMaterial color="#9db0b4" roughness={0.8} /></mesh>
    <mesh position={[DX + 1.0, 17.4, 3.22]}><planeGeometry args={[0.9, 5.2]} /><meshStandardMaterial color="#c8bfae" roughness={0.9} /></mesh>
    <mesh position={[DX + 1.0, 14.75, -0.6]}><boxGeometry args={[1.1, 0.3, 7.8]} /><meshStandardMaterial color="#59666c" metalness={0.4} roughness={0.45} /></mesh><mesh position={[DX + 1.0, 7.4, -4.45]}><boxGeometry args={[1.1, 14.8, 0.3]} /><meshStandardMaterial color="#59666c" metalness={0.4} roughness={0.45} /></mesh>
    {/* 推拉的铅门：两面钢板夹着铅，铅分成两个半值层画 */}
    <group position={[DX, 7.35, z]}>
      {[-1, 1].map(s => <mesh key={s} position-x={s * (DT / 2 + 0.06)} material={m.steel} castShadow receiveShadow><boxGeometry args={[0.12, 14.2, 7.6]} /></mesh>)}
      <mesh castShadow><boxGeometry args={[DT, 14.1, 7.5]} /><meshStandardMaterial color="#58626a" roughness={0.6} metalness={0.3} /></mesh><mesh position-z={3.76}><planeGeometry args={[DT, 14.1]} /><meshStandardMaterial map={m.lead} roughness={0.6} /></mesh>
      <mesh position={[DT / 2 + 0.14, 3.6, 0.4]} rotation-y={Math.PI / 2}><planeGeometry args={[2.4, 2.8]} /><meshStandardMaterial map={m.tri} roughness={0.6} /></mesh>
      <Rod from={[DT / 2 + 0.5, -1.6, 2.7]} to={[DT / 2 + 0.5, 0.8, 2.7]} r={0.12}><Metal kind="stainless" /></Rod>{[-1.4, 0.6].map(y => <Rod key={y} from={[DT / 2, y, 2.7]} to={[DT / 2 + 0.5, y, 2.7]} r={0.08}><Metal kind="stainless" /></Rod>)}
    </group>
    <mesh position={[DX, 14.75, -4]}><boxGeometry args={[0.7, 0.4, 17]} /><Metal kind="aluminum" rough={0.5} env={0.7} /></mesh>
    {/* 门上方的红灯箱 */}
    <group position={[DX + 1.6, 16.4, -0.6]} rotation-y={Math.PI / 2}><RoundedBox args={[5.2, 1.65, 0.4]} radius={0.12} castShadow><meshStandardMaterial color="#2a1416" roughness={0.5} /></RoundedBox><mesh position-z={0.21}><planeGeometry args={[4.9, 1.4]} /><meshBasicMaterial map={lamp} toneMapped={false} /></mesh></group>
  </group>
}
function Marks() {
  const t = useMemo(() => [1, 2, 4].map(n => canvasTex(256, 128, g => { g.clearRect(0, 0, 256, 128); txt(g, `${n} m`, 128, 66, 92, '#f7d24a', 'center', 700) })), [])
  return <>{[1, 2, 4].map((n, i) => <group key={n} position={[atM(n), 0.03, 0]}><mesh rotation-x={-Math.PI / 2}><planeGeometry args={[0.28, 12]} /><meshStandardMaterial color="#f2c230" roughness={0.6} /></mesh><mesh rotation-x={-Math.PI / 2} position={[1.35, 0.01, 2.7]}><planeGeometry args={[2.4, 1.2]} /><meshStandardMaterial map={t[i]} transparent roughness={0.6} /></mesh></group>)}
    <mesh rotation-x={-Math.PI / 2} position={[(atM(0) + atM(4)) / 2, 0.025, 3.4]}><planeGeometry args={[4 * M1, 0.14]} /><meshStandardMaterial color="#f2c230" roughness={0.6} /></mesh></>
}

export interface Look7 { place: 'wall' | 'door'; hung: number; sel: Exam | null; onSel: (e: Exam) => void; dist: number; shut: boolean; rate: number; onDist: (d: number) => void }
export default function Scene7({ place, hung, sel, onSel, dist, shut, rate, onDist }: Look7) {
  const x = useSlide(atM(dist), 4.2), s = useSlide(shut ? 1 : 0, 0.55), x0 = X.seven, xd = X.door, [board, setBoard] = useState<THREE.Group | null>(null), still = Math.abs(x - atM(dist)) < 0.01, turn = useSlide(still ? 1 : 0, still ? 1.5 : 6)
  const stand = useMemo(() => lathe([[0, 0], [1.8, 0], [1.9, 0.1], [0.5, 0.5], [0.36, 0.8], [0.36, 6.6], [0, 6.6]] as RY[]), [])
  const n = dist === 1 ? 16 : dist === 2 ? (shut ? 1 : 4) : shut ? 0 : 1
  const L = (id: string, at: V3, children: Label['children'], o: Partial<Label> = {}): Label => ({ id, at, ax: 0.5, className: 'scene-tag -translate-y-1/2', children, ...o })
  const labels: Label[] = place === 'wall' ? [...(hung >= 3 ? [L('gap', [x0 + (ruleX(0.05) + ruleX(6)) / 2 - 1.5, RY0 + PH + 4.0, Z1 - 1.2], '约 120 倍')] : [])] : [
    L('plate', [xd + atM(dist), SRC[1] + (dist > 3 ? 1.2 : 0) + 4.5, 1.6 + (dist > 3 ? 1.2 : 0)], dist > 3 && shut ? <><small>同样大的板，接到</small>很少</> : <><small>同样大的板，接到</small>{n} 条</>, { className: 'scene-tag -translate-y-full' }),
    L('src', [xd + SRC[0] - 0.6, SRC[1] - 1.9, 0.8], '射线源', { className: 'scene-name', style: { opacity: 1 } }),
    ...(s > 0.9 ? [L('lead', [xd + DX, 4.0, 3.7], <><small>铅门</small>两个半值层</>, { ax: 0.5 })] : []),
  ]
  return <Room at={place === 'wall' ? 'seven' : dist > 3 ? 'door4' : 'door'} labels={labels}>
    <group position={[x0, 0, 0]}><DoseWall hung={hung} sel={sel} onSel={onSel} /></group>
    <group position={[xd, 0, 0]}>
      <mesh geometry={stand} position={[SRC[0] - 0.2, 0, 0]} castShadow><meshStandardMaterial color="#59666c" roughness={0.45} metalness={0.4} /></mesh>
      <XTube position={SRC} on={1} column={false} />
      <Rays shut={s} x={x} board={board} /><Door shut={s} /><Meter x={x} rate={rate} dist={dist} turn={smooth(0, 1, turn)} setBoard={setBoard} /><Marks />
      {[1, 2, 4].map(d => <mesh key={d} position={[atM(d), 0.1, -0.5]} onClick={e => { e.stopPropagation(); onDist(d) }} onPointerOver={() => { document.body.style.cursor = 'pointer' }} onPointerOut={() => { document.body.style.cursor = '' }}><boxGeometry args={[2.6, 0.1, 12.5]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>)}
    </group>
  </Room>
}
