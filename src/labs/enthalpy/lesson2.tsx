// 化学反应与热能 · 第 2 课 断键和成键：试车台上的发动机朝镜头剖开，看得见喷注器、燃烧室和喷管的壁厚；
// 燃烧室旁边开一个放大窗，里面是参加反应的分子。断开旧键：分子拆成原子，能量条升高；形成新键：原子结合成新分子，能量条落下；
// 结算：读出差值。三个反应各做一次。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useEffect, useMemo, useState } from 'react'
import * as THREE from 'three'
import { Control, Glass as Panel, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { Metal, useTasks, type Label } from '@/lab-kit'
import { LESSONS, goLesson } from './lessons'
import { ease, lerp, seg, useRun } from './parts'
import { ATOM, BOND, RXN, bondExpr, rxnBroken, rxnDH, rxnFormed, signed, type BondKey, type El, type RxnKey } from './physics'
import { STAND, u, type V3 } from './layout'
import { LIVE, resetLive } from './live'
import { Place } from './world'

const ORDER: RxnKey[] = ['hcl', 'h2o', 'no']
const TASKS: Task[] = [
  { id: 'hcl1', text: '氢气和氯气：断开旧键，读出吸收 679 kJ', note: '断开 1 mol H—H 和 1 mol Cl—Cl：436 + 243 = 679 kJ' },
  { id: 'hcl2', text: '形成新键，读出放出 862 kJ；结算：放热 183 kJ', note: '形成 2 mol H—Cl 放出 862 kJ，比吸收的多 183 kJ：ΔH = −183 kJ/mol' },
  { id: 'h2o', text: '换成氢气和氧气（发动机里的反应）：结算出每 2 mol 氢气放热 482 kJ', note: '吸收 1370 kJ，放出 1852 kJ：ΔH ≈ −482 kJ/mol，实测 −483.6 kJ/mol' },
  { id: 'no', text: '换成氮气和氧气：结算出吸热 180 kJ，说出为什么这个反应是吸热的', note: '断开 N≡N 和 O=O 要吸收 1444 kJ，形成新键只放出 1264 kJ：吸收的比放出的多，反应吸热' },
]

/** 放大窗里每个反应的原子：反应物里的位置、拆开后的位置、生成物里的位置（放大窗里的单位，半径约 5.5）；新旧化学键 */
type P2 = [number, number]
type B = [number, number, number, BondKey]
interface Scene { atoms: El[]; a: P2[]; b: P2[]; c: P2[]; old: B[]; neu: B[] }
const MOL: Record<RxnKey, Scene> = {
  hcl: { atoms: ['H', 'H', 'Cl', 'Cl'], a: [[-3.1, 1.4], [-2.1, 1.4], [1.1, -1.2], [3.0, -1.2]], b: [[-3.7, 2.6], [-0.9, 3.0], [0.4, -2.8], [3.6, -1.0]], c: [[-3.0, -1.5], [3.6, 1.5], [-1.5, -1.5], [2.1, 1.5]], old: [[0, 1, 1, 'H—H'], [2, 3, 1, 'Cl—Cl']], neu: [[0, 2, 1, 'H—Cl'], [1, 3, 1, 'H—Cl']] },
  h2o: { atoms: ['H', 'H', 'H', 'H', 'O', 'O'], a: [[-3.7, 1.9], [-2.7, 1.9], [-3.7, -1.7], [-2.7, -1.7], [1.5, 0], [2.9, 0]], b: [[-4.0, 3.0], [-1.5, 3.4], [-4.0, -2.8], [-1.3, -3.2], [0.8, 0.9], [3.4, -0.9]], c: [[-3.0, 1.6], [-0.6, 1.6], [0.8, -1.7], [3.2, -1.7], [-1.8, 0.9], [2.0, -0.9]], old: [[0, 1, 1, 'H—H'], [2, 3, 1, 'H—H'], [4, 5, 2, 'O=O']], neu: [[0, 4, 1, 'H—O'], [1, 4, 1, 'H—O'], [2, 5, 1, 'H—O'], [3, 5, 1, 'H—O']] },
  no: { atoms: ['N', 'N', 'O', 'O'], a: [[-3.1, 1.3], [-1.9, 1.3], [1.6, -1.3], [2.9, -1.3]], b: [[-3.6, 2.6], [-0.7, 3.1], [0.5, -2.9], [3.7, -1.0]], c: [[-2.7, -1.3], [1.5, 1.4], [-1.4, -1.3], [2.8, 1.4]], old: [[0, 1, 3, 'N≡N'], [2, 3, 2, 'O=O']], neu: [[0, 2, 2, 'N—O'], [1, 3, 2, 'N—O']] },
}
const ATOM_R = 0.62, BOND_R = 0.14
/** 标签上的键名 */
const BOND_NAME: Record<BondKey, string> = { 'H—H': 'H—H', 'Cl—Cl': 'Cl—Cl', 'H—Cl': 'H—Cl', 'O=O': 'O=O', 'H—O': 'H—O', 'N≡N': 'N≡N', 'N—O': 'NO 中的键' }

/** 两个原子之间的化学键：一根到三根平行的短棒 */
function Bond({ p, q, n, opacity }: { p: THREE.Vector3; q: THREE.Vector3; n: number; opacity: number }) {
  const d = q.clone().sub(p), len = d.length(), mid = p.clone().add(q).multiplyScalar(0.5)
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())
  const side = new THREE.Vector3(-d.y, d.x, 0).normalize()
  if (opacity < 0.02 || len < 0.01) return null
  return <>{Array.from({ length: n }, (_, i) => {
    const off = (i - (n - 1) / 2) * 0.32
    return <mesh key={i} position={mid.clone().addScaledVector(side, off)} quaternion={quat}><cylinderGeometry args={[BOND_R, BOND_R, len, 10]} /><meshStandardMaterial color="#d9dde0" roughness={0.35} transparent opacity={opacity} /></mesh>
  })}</>
}

/** 放大窗：一个圆框，深色的底，里面是分子。原点在窗的中心，朝 +z */
function Magnifier({ rx, k1, k2 }: { rx: RxnKey; k1: number; k2: number }) {
  const S = MOL[rx]
  const pos = S.atoms.map((_, i) => { const p = k2 > 0 ? [lerp(S.b[i][0], S.c[i][0], k2), lerp(S.b[i][1], S.c[i][1], k2)] : [lerp(S.a[i][0], S.b[i][0], k1), lerp(S.a[i][1], S.b[i][1], k1)]; return new THREE.Vector3(p[0], p[1], 0.6) })
  // 旧键：拉长到一半时断开、淡出；新键：原子靠拢到七成时出现
  const oldOp = k2 > 0 ? 0 : 1 - seg(k1, 0.45, 0.7), newOp = seg(k2, 0.6, 0.9)
  const wob = k1 > 0 && k1 < 0.5 ? Math.sin(k1 * 60) * 0.06 : 0
  return <group>
    <mesh><circleGeometry args={[6.2, 64]} /><meshStandardMaterial color="#0d1a22" roughness={0.6} transparent opacity={0.86} /></mesh>
    <mesh position-z={0.05}><ringGeometry args={[6.2, 6.9, 64]} /><Metal kind="stainless" grain="turned" /></mesh>
    <mesh position-z={0.05} rotation-x={Math.PI / 2}><cylinderGeometry args={[6.9, 6.9, 0.7, 64, 1, true]} /><Metal kind="stainless" grain="brushed" /></mesh>
    {pos.map((p, i) => <mesh key={i} position={[p.x + (i % 2 ? wob : -wob), p.y, p.z]} castShadow><sphereGeometry args={[ATOM_R * ATOM[S.atoms[i]].r * 1.35, 28, 18]} /><meshPhysicalMaterial color={ATOM[S.atoms[i]].color} roughness={0.32} clearcoat={0.6} /></mesh>)}
    {S.old.map(([a, b, n], i) => <Bond key={`o${i}`} p={pos[a]} q={pos[b]} n={n} opacity={oldOp} />)}
    {S.neu.map(([a, b, n], i) => <Bond key={`n${i}`} p={pos[a]} q={pos[b]} n={n} opacity={newOp} />)}
  </group>
}

export default function Lesson2() {
  const [rx, setRx] = useState<RxnKey>('hcl')
  const [stage, setStage] = useState<Record<RxnKey, number>>({ hcl: 0, h2o: 0, no: 0 })
  const T = useTasks('gewu:enthalpy:2', TASKS)
  const st = stage[rx]
  const brk = useRun(3.2, () => { setStage(s => ({ ...s, [rx]: 1 })); if (rx === 'hcl') T.check(id => id === 'hcl1') })
  const form = useRun(3.2, () => setStage(s => ({ ...s, [rx]: 2 })))
  const busy = brk.busy || form.busy
  useEffect(() => { resetLive({ cut: 1 }); return () => resetLive() }, [])
  useEffect(() => { LIVE.chamberGlow = form.busy ? 0.25 + 0.75 * Math.sin(Math.PI * form.k) : st >= 2 ? 0.25 : 0.12 }, [form.busy, form.k, st])
  const settle = () => { if (busy || st !== 2) return; setStage(s => ({ ...s, [rx]: 3 })); T.check(id => (id === 'hcl2' && rx === 'hcl') || id === rx) }
  const resetAll = () => { brk.snap(0); form.snap(0); setRx('hcl'); setStage({ hcl: 0, h2o: 0, no: 0 }); T.reset() }

  const k1 = brk.busy ? ease(brk.k) : st >= 1 ? 1 : 0
  const k2 = form.busy ? ease(form.k) : st >= 2 ? 1 : 0
  const task = T.current
  const want: RxnKey = ORDER.find(k => stage[k] < 3) ?? rx
  const R = RXN[rx]
  const { hint, next }: { hint: string; next: 'break' | 'form' | 'settle' | 'rx' | null } = !task ? { hint: '断开旧键吸收能量，形成新键放出能量；两者的差就是反应热。', next: null }
    : brk.busy ? { hint: '化学键被拉长、断开，分子拆成原子…', next: null }
    : form.busy ? { hint: '原子重新结合，形成新的化学键…', next: null }
    : rx !== want ? { hint: want === 'h2o' ? '换成发动机里的反应：2H₂ + O₂' : '换成氮气和氧气：N₂ + O₂', next: 'rx' }
    : st === 0 ? { hint: `断开 ${R.label} 里的旧化学键`, next: 'break' }
    : st === 1 ? { hint: '原子都分开了。让它们形成新的化学键', next: 'form' }
    : { hint: '新键形成了。结算：吸收的和放出的差多少', next: 'settle' }

  // 放大窗的位置：发动机燃烧室的右前方，引一根细线到燃烧室
  const X = STAND.x, Y = STAND.exit, Z = STAND.z
  const MAG: V3 = [X + 12.2, Y + 10.6, Z + 21]
  const CH: V3 = [X + u(0.1), Y + u(1.95), Z]
  const lead = useMemo(() => { const a = new THREE.Vector3(...CH), b = new THREE.Vector3(MAG[0] - 4.9, MAG[1] - 0.7, MAG[2]), d = b.clone().sub(a); return { mid: a.clone().add(b).multiplyScalar(0.5), len: d.length(), q: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()) } }, [MAG[0], MAG[1], MAG[2]])   // eslint-disable-line react-hooks/exhaustive-deps
  // 键的标签：断键时标旧键的键能，成键时标新键
  const S = MOL[rx], showOld = st === 0 ? brk.busy : st === 1, showNew = st >= 2 || form.busy
  const tagFor = (pairs: B[], pts: P2[]) => {
    const seen = new Set<string>()
    return pairs.flatMap(([a, b, , name], i) => {
      if (seen.has(name)) return []
      seen.add(name)
      return [{ id: `b${i}${name}`, at: [MAG[0] + 0.74 * (pts[a][0] + pts[b][0]) / 2, MAG[1] + 0.74 * ((pts[a][1] + pts[b][1]) / 2 + 1.2), MAG[2] + 1] as V3, ax: 0.5, className: 'scene-tag -translate-y-full', children: <><small>{BOND_NAME[name]}</small>{BOND[name]}</> }]
    })
  }
  const labels: Label[] = [
    ...(showOld && !form.busy ? tagFor(S.old, S.a) : []),
    ...(showNew && k2 > 0.85 ? tagFor(S.neu, S.c) : []),
    { id: 'eq', at: [MAG[0], MAG[1] - 5.6, MAG[2]], ax: 0.5, className: 'scene-tag key', children: <>{R.eq}</> },
    { id: 'n1', at: [X - u(0.75), Y + u(2.0), Z], ax: 1, name: true, className: 'scene-name -translate-y-1/2', children: '燃烧室' },
    { id: 'n2', at: [X - u(0.75), Y + u(0.6), Z], ax: 1, name: true, className: 'scene-name -translate-y-1/2', children: '喷管' },
    { id: 'n3', at: [X - u(0.4), Y + u(2.62), Z], ax: 1, name: true, className: 'scene-name -translate-y-1/2', children: '喷注器' },
    { id: 'n4', at: [X - u(0.24), Y + u(1.55), Z], ax: 1, name: true, className: 'scene-name -translate-y-1/2', children: '喉部' },
  ]
  const broken = rxnBroken(rx), formed = rxnFormed(rx), dh = rxnDH(rx)
  return (
    <LabShell title="化学反应与热能" lessons={LESSONS} current="2" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['2'], VOICE)} actionsLabel="放大窗"
      stage={<Place at="l2" labels={labels}>
        <group position={MAG} scale={0.74}><Magnifier rx={rx} k1={k1} k2={k2} /></group>
        <mesh position={lead.mid} quaternion={lead.q}><cylinderGeometry args={[0.09, 0.09, lead.len, 8]} /><meshBasicMaterial color="#ffe9a8" toneMapped={false} /></mesh>
        <mesh position={CH}><sphereGeometry args={[0.45, 16, 12]} /><meshBasicMaterial color="#ffe9a8" toneMapped={false} /></mesh>
      </Place>}
      lesson={<LessonBlock no="2" title="断键和成键" concept="断键吸热，成键放热" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>化学反应的本质是旧化学键断裂、新化学键形成。断开化学键要吸收能量，形成化学键会放出能量。</p>
          <ul className="mt-3 flex flex-col gap-1.5 text-[14px] text-white/80">
            <li>键能：断开 1 mol 某种化学键吸收的能量（kJ/mol）</li>
            <li>反应热的估算值 = 反应物的键能总和 − 生成物的键能总和</li>
            <li>吸收的总能量小于放出的总能量，反应放热，ΔH 为负；反之吸热，ΔH 为正</li>
          </ul>
          <p className="mt-3 text-[13.5px] text-white/65">真实的反应不是先把键全部断开再重新成键；放大窗里分两步，是为了算账。能量条只表示相对高低。</p>
        </>} />}
      finale={T.finale && (
        <Panel className="px-6 py-5">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">三个反应都结算完了</p>
          <p className="mt-2 text-[21px] leading-snug font-bold">断开旧键要吸收能量，形成新键会放出能量。放出的比吸收的多，反应就放热</p>
          <p className="mt-2 text-[14px] leading-relaxed text-white/70">H₂ + Cl₂：−183；2H₂ + O₂：−482；N₂ + O₂：+180（kJ/mol）</p>
        </Panel>
      )}
      panel={
        <Panel className="px-4 py-4">
          <div className="text-center">
            <div className="text-[13px] text-white/60">{R.eq}</div>
            <div className="mt-1 text-[40px] leading-none font-bold tracking-tight tabular-nums">{st >= 3 ? <>ΔH = {signed(dh)}<span className="ml-1 text-[15px] font-medium text-white/55">kJ/mol</span></> : 'ΔH = ？'}</div>
            <div className="mt-1 text-[13px] text-white/60">{st >= 3 ? (dh < 0 ? `放出的比吸收的多 ${-dh} kJ：放热` : `吸收的比放出的多 ${dh} kJ：吸热`) : '用键能估算'}</div>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <ParamTile symbol="断键吸收" value={st >= 1 ? `${broken} kJ` : '—'} unit={bondExpr(R.broken)} />
            <ParamTile symbol="成键放出" value={st >= 2 ? `${formed} kJ` : '—'} unit={bondExpr(R.formed)} />
          </div>
          <EnergyBar broken={broken} formed={formed} k1={k1} k2={k2} done={st >= 3} />
        </Panel>
      }
      actions={<>
        <LabButton primary={next === 'break'} pulse={next === 'break'} onClick={() => { if (!busy && st === 0) brk.run() }} disabled={busy || st !== 0}>断开旧键</LabButton>
        <LabButton primary={next === 'form'} pulse={next === 'form'} onClick={() => { if (!busy && st === 1) form.run() }} disabled={busy || st !== 1}>形成新键</LabButton>
        <LabButton primary={next === 'settle'} pulse={next === 'settle'} onClick={settle} disabled={busy || st !== 2}>结算</LabButton>
      </>}
      extras={
        <Control label="反应">
          <Segmented label="反应" pulse={next === 'rx'} want={want} value={rx} disabled={busy} onChange={v => setRx(v as RxnKey)} options={ORDER.map(k => ({ value: k, label: RXN[k].label }))} />
        </Control>
      }
    />
  )
}

/** 能量条：从起点（反应物）升高“断键吸收”那么多，再落下“成键放出”那么多；结算时起点和终点之间画一个带数的括号 */
function EnergyBar({ broken, formed, k1, k2, done }: { broken: number; formed: number; k1: number; k2: number; done: boolean }) {
  const W = 286, H = 210, top = 1900, y = (e: number) => 150 - e / top * 130, y0 = y(0)
  const up = broken * k1, down = formed * k2, cur = up - down, end = broken - formed
  return <div className="mt-4">
    <h2 className="text-[12.5px] text-white/55">能量条（kJ）</h2>
    <svg viewBox={`0 0 ${W} ${H}`} className="mt-1 w-full">
      <defs><marker id="m2" viewBox="0 0 8 8" refX="4" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8z" fill="rgb(255 255 255 / 0.6)" /></marker></defs>
      <line x1={20} x2={20} y1={H - 6} y2={10} stroke="rgb(255 255 255 / 0.45)" strokeWidth={1.4} markerEnd="url(#m2)" />
      <line x1={28} x2={84} y1={y0} y2={y0} stroke="#7fe3d4" strokeWidth={3} />
      <text x={56} y={y0 + 16} textAnchor="middle" fontSize="11.5" fill="rgb(255 255 255 / 0.8)">反应物</text>
      {k1 > 0 && <><rect x={98} y={y(up)} width={40} height={y0 - y(up)} fill="#ff8f6b" opacity={0.85} rx={3} />
        <text x={118} y={y(up) - 6} textAnchor="middle" fontSize="12" fill="#ffb59c">+{Math.round(up)}</text>
        <line x1={84} x2={190} y1={y(up)} y2={y(up)} stroke="rgb(255 255 255 / 0.35)" strokeDasharray="3 3" />
        <text x={196} y={y(up) + 4} fontSize="11" fill="rgb(255 255 255 / 0.65)">原子</text></>}
      {k2 > 0 && <><rect x={150} y={y(up)} width={40} height={y(cur) - y(up)} fill="#6bb8ff" opacity={0.85} rx={3} />
        <text x={170} y={y(cur) + 14} textAnchor="middle" fontSize="12" fill="#a9d4ff">−{Math.round(down)}</text></>}
      {k2 > 0.99 && <><line x1={196} x2={250} y1={y(end)} y2={y(end)} stroke="#ffb27a" strokeWidth={3} />
        <text x={223} y={y(end) + (end < 0 ? 16 : -8)} textAnchor="middle" fontSize="11.5" fill="rgb(255 255 255 / 0.8)">生成物</text></>}
      {done && <><line x1={262} x2={262} y1={y0} y2={y(end)} stroke="#ffe9a8" strokeWidth={2} />
        <line x1={256} x2={268} y1={y0} y2={y0} stroke="#ffe9a8" strokeWidth={2} /><line x1={256} x2={268} y1={y(end)} y2={y(end)} stroke="#ffe9a8" strokeWidth={2} />
        <line x1={84} x2={262} y1={y0} y2={y0} stroke="rgb(255 255 255 / 0.25)" strokeDasharray="3 3" />
        <text x={W - 4} y={18} textAnchor="end" fontSize="14" fontWeight="700" fill="#ffe9a8">ΔH ≈ {signed(end)}</text></>}
    </svg>
  </div>
}
