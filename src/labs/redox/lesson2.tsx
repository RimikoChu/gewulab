// 氧化还原反应 · 第 2 课 电子去哪儿了：回收站置换槽前的取样台。台上一只 250 mL 烧杯盛着 100 mL 1.0 mol/L 硫酸铜溶液，
// 一只盛铁粉的称量皿、一支玻璃棒、一台电子天平；烧杯右边一个放大窗：铁表面在左、溶液在右，看电子从铁原子交到铜离子手里。
// 再换成钠和氯气（电子整个跳过去）、氢气和氯气（共用电子对偏向氯）。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useState, type ReactElement } from 'react'
import * as THREE from 'three'
import { Control, Glass as Panel, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { Rod, useTasks, type Label } from '@/lab-kit'
import { Balance, Beaker, Glove, Spatula, WatchGlass } from './gear'
import { Powder, Puffs } from './fx'
import { LESSONS, goLesson } from './lessons'
import { ease, lerp, liftPath, mixHex, seg, useRun, SOL, type P3 } from './parts'
import { L2, fix, ironCopper, sci } from './physics'
import { SAMPLE, TANK } from './plant'
import { Place } from './world'
import { u, type V3 } from './units'

type Pair = 'fe' | 'na' | 'h'
const PAIRS: { value: Pair; label: string }[] = [{ value: 'fe', label: 'Fe + Cu²⁺' }, { value: 'na', label: 'Na + Cl₂' }, { value: 'h', label: 'H₂ + Cl₂' }]
const RES = ironCopper()
const TASKS: Task[] = [
  { id: 'add', text: '往硫酸铜溶液里加足量铁粉，等蓝色褪去', note: '蓝色褪成浅绿色，杯底的铁粉变成红色的铜' },
  { id: 'zoom', text: '放大看铁的表面：一个铁原子交出几个电子，谁拿走了', note: '每个铁原子交出 2 个电子，变成 Fe²⁺；Cu²⁺ 拿走这 2 个电子，变成铜原子' },
  { id: 'rec', text: '记录：溶解的铁、析出的铜、转移的电子', note: `溶解铁 ${fix(RES.mFe, 1)} g、析出铜 ${fix(RES.mCu, 1)} g、转移电子 ${fix(RES.eMol, 3)} mol` },
  { id: 'pair', text: '换成钠和氯气、氢气和氯气，看电子怎么走', note: '钠把电子整个交给氯；氢和氯共用一对电子，电子对偏向氯' },
]
const X0 = SAMPLE.x, Y = SAMPLE.top, Z = SAMPLE.z + u(0.14)
const BK: V3 = [X0 - u(0.06), Y, Z + u(0.02)]
const BOAT: V3 = [X0 - u(0.26), Y, Z + u(0.06)]
const LENS = { at: [X0 + u(0.15), Y + u(0.12), Z + u(0.03)] as V3, r: u(0.09), rot: 0.16 }
const AR = LENS.r * 0.09         // 放大窗里原子的半径
const LEVEL = L2.v * 1e-3 / (Math.PI * 0.0332 ** 2)    // 100 mL 在 250 mL 烧杯里的液面高度（m）

/** 放大窗里的一点（局部坐标，相对窗心，单位是窗半径）换成世界坐标 */
const lensAt = (x: number, y: number, z = 0.02): V3 => {
  const c = Math.cos(LENS.rot), s = Math.sin(LENS.rot), lx = x * LENS.r, lz = z
  return [LENS.at[0] + lx * c + lz * s, LENS.at[1] + y * LENS.r, LENS.at[2] - lx * s + lz * c]
}
/** 金属里的铁原子：左边三列，圈在窗里的才画 */
const LATTICE = (() => { const out: [number, number][] = []; for (const x of [-0.82, -0.62, -0.42]) for (let j = -5; j <= 5; j++) { const y = j * 0.19 + (x === -0.62 ? 0.095 : 0); if (x * x + y * y < 0.78) out.push([x, y]) } return out })()
/** 溶液里本来就有的几个 Cu²⁺（示意） */
const IONS: [number, number][] = [[0.15, 0.55], [0.55, 0.3], [0.32, -0.12], [0.62, -0.42], [0.1, -0.6]]
/** 窗里金属那一块：圆被 x = -0.31 竖着切下的左边一片 */
const metalGeo = (() => { const R = 1, xm = -0.31, a = Math.acos(xm / R), s = new THREE.Shape(); s.absarc(0, 0, R, a, Math.PI * 2 - a, false); s.lineTo(xm, R * Math.sin(a)); return new THREE.ShapeGeometry(s, 48) })()
const SITES = [0.19, -0.38]          // 两个要离开的铁原子（表面那一列上的高度）

function Atom({ at, r, color, glow = 0, opacity = 1 }: { at: P3; r: number; color: string; glow?: number; opacity?: number }) {
  return <mesh position={at} renderOrder={12}><sphereGeometry args={[r, 24, 16]} /><meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.25 + glow} roughness={0.35} metalness={0.1} transparent={opacity < 1} opacity={opacity} /></mesh>
}
function Electron({ at, opacity = 1 }: { at: P3; opacity?: number }) {
  return <mesh position={at} renderOrder={13}><sphereGeometry args={[LENS.r * 0.038, 14, 10]} /><meshBasicMaterial color="#ffd84a" toneMapped={false} transparent opacity={opacity} /></mesh>
}
function Ring({ at, r, opacity = 0.7 }: { at: P3; r: number; opacity?: number }) {
  return <mesh position={at} rotation-y={LENS.rot} renderOrder={11}><torusGeometry args={[r, u(0.0012), 6, 64]} /><meshBasicMaterial color="#9fb6c8" transparent opacity={opacity} depthWrite={false} /></mesh>
}

export default function Lesson2() {
  const [pair, setPair] = useState<Pair>('fe')
  const [added, setAdded] = useState(false)
  const [seen, setSeen] = useState<Record<Pair, boolean>>({ fe: false, na: false, h: false })
  const [rec, setRec] = useState(false)
  const T = useTasks('gewu:redox:2', TASKS)
  const add = useRun(6.5, () => { setAdded(true); T.check(id => id === 'add') })
  const zoom = useRun(pair === 'fe' ? 6.4 : 4.6, () => { const s = { ...seen, [pair]: true }; setSeen(s); T.check(id => (id === 'zoom' && s.fe) || (id === 'pair' && s.na && s.h)) })
  const record = () => { setRec(true); T.check(id => id === 'rec') }
  const resetAll = () => { add.snap(0); zoom.snap(0); setPair('fe'); setAdded(false); setSeen({ fe: false, na: false, h: false }); setRec(false); T.reset() }
  const busy = add.busy || zoom.busy

  const task = T.current
  const want: Pair | null = task?.id === 'pair' ? (seen.na ? 'h' : 'na') : task && ['add', 'zoom', 'rec'].includes(task.id) ? 'fe' : null
  const { hint, next }: { hint: string; next: 'add' | 'zoom' | 'rec' | 'pair' | null } = !task ? { hint: '化合价变，是因为电子转移了：有的是整个得失，有的是共用电子对偏向一方。', next: null }
    : add.busy ? { hint: '用药匙把铁粉加进烧杯，用玻璃棒搅一搅…', next: null }
    : zoom.busy ? { hint: pair === 'fe' ? '看铁原子的电子去了哪里…' : pair === 'na' ? '看钠原子最外层的那个电子…' : '看氢和氯之间的那一对电子…', next: null }
    : want && pair !== want ? { hint: want === 'fe' ? '换回铁和铜离子' : want === 'na' ? '换成钠和氯气' : '换成氢气和氯气', next: 'pair' }
    : task.id === 'add' ? { hint: '往硫酸铜溶液里加入足量铁粉', next: 'add' }
    : task.id === 'zoom' ? { hint: '蓝色褪去了。放大看铁的表面', next: 'zoom' }
    : task.id === 'rec' ? { hint: '记下溶解的铁、析出的铜和转移的电子', next: 'rec' }
    : { hint: pair === 'na' ? '放大看钠和氯气的电子' : '放大看氢和氯之间的电子', next: 'zoom' }

  // 加铁粉：手拿药匙从称量皿舀一勺，移到杯口，倾斜倒下；溶液由蓝变浅绿，杯底铁粉变红
  const at = add.t, a1 = seg(at, 0, 1.4), a2 = seg(at, 1.4, 2.4)
  const spoon: V3 = add.busy ? (at < 1.4 ? liftPath([BOAT[0], BOAT[1] + u(0.012), BOAT[2]], [BK[0] + u(0.03), BK[1] + u(0.13), BK[2]], BK[1] + u(0.16), a1) : at < 2.6 ? [BK[0] + u(0.03), BK[1] + u(0.13), BK[2]] : liftPath([BK[0] + u(0.03), BK[1] + u(0.13), BK[2]], [BOAT[0], BOAT[1] + u(0.012), BOAT[2]], BK[1] + u(0.16), seg(at, 2.6, 3.6))) : [BOAT[0] + u(0.05), BOAT[1] + u(0.006), BOAT[2] + u(0.05)]
  const tilt = add.busy ? ease(a2) - ease(seg(at, 2.4, 2.8)) : 0
  const pile = added ? 1 : add.busy ? seg(at, 1.6, 2.4) : 0
  const react = added ? 1 : add.busy ? seg(at, 2.6, 6.5) : 0
  const look = { color: mixHex(SOL.cuso4, '#a9cfae', react), opacity: 0.66 - react * 0.2 }

  // 放大窗里的动画
  const zt = zoom.busy ? zoom.t : seen[pair] ? 99 : 0
  const atoms: ReactElement[] = [], labels: Label[] = []
  let eCount = 0
  if (pair === 'fe') {
    LATTICE.forEach(([x, y], i) => {
      const site = SITES.findIndex(s => Math.abs(x + 0.42) < 1e-6 && Math.abs(y - s) < 0.05)
      if (site < 0) { atoms.push(<Atom key={`f${i}`} at={lensAt(x, y)} r={AR} color="#8d9296" />); return }
      const tau = zt - site * 3.0
      // 这一处：铁原子留下 2 个电子，成 Fe²⁺ 游走；一个 Cu²⁺ 游过来拿走电子，变成铜原子
      const go = ease(seg(tau, 0.6, 2.2)), fe: P3 = lensAt(lerp(x, 0.45, go), lerp(y, y + 0.32, go)), eOut = seg(tau, 0, 0.6)
      if (tau < 2.4) atoms.push(<Atom key={`f${i}`} at={fe} r={tau > 0.6 ? AR * 0.9 : AR} color={tau > 0.6 ? '#9ed69a' : '#8d9296'} glow={tau > 0 && tau < 0.7 ? 0.5 : 0} opacity={1 - seg(tau, 1.8, 2.4)} />)
      if (tau > 0.6 && tau < 2.3) labels.push({ id: `fe${site}`, at: fe, ax: 0, className: 'scene-tag translate-x-3 -translate-y-1/2', children: 'Fe²⁺' })
      const come = ease(seg(tau, 0.8, 1.9)), cu: P3 = lensAt(lerp(0.5, x, come), lerp(y - 0.3, y, come)), got = seg(tau, 1.9, 2.5)
      if (tau > 0 || zt > 50) atoms.push(<Atom key={`c${i}`} at={zt > 50 ? lensAt(x, y) : cu} r={AR} color={got > 0.5 || zt > 50 ? '#c46a3c' : '#3f7fd6'} glow={got > 0 && got < 1 ? 0.6 : 0} />)
      if (tau > 0 && tau < 1.95 && zt < 50) labels.push({ id: `cu${site}`, at: cu, ax: 0, className: 'scene-tag translate-x-3 -translate-y-1/2', children: 'Cu²⁺' })
      if (tau > 0 && tau < 2.5 && zt < 50) for (const d of [-1, 1]) {
        const eP: P3 = lensAt(x + 0.07, y + d * 0.06, 0.04)
        const p = got > 0 ? lensAt(lerp(x + 0.07, x, got), lerp(y + d * 0.06, y + d * 0.03, got), 0.04) : eOut < 1 ? lensAt(lerp(x, x + 0.07, eOut), lerp(y, y + d * 0.06, eOut), 0.04) : eP
        atoms.push(<Electron key={`e${i}${d}`} at={p} opacity={got > 0.9 ? 1 - (got - 0.9) * 10 : 1} />)
      }
      if (tau > 0.3 && tau < 1.9 && zt < 50) labels.push({ id: `e${site}`, at: lensAt(x + 0.09, y + 0.08, 0.04), ax: 0, className: 'scene-name !text-[#ffd84a]', children: '2e⁻' })
      if (tau >= 2.4 || zt > 50) eCount += 2
    })
    labels.push({ id: 'ms', at: lensAt(-0.62, -0.92), ax: 0.5, className: 'scene-name', children: '铁的表面' }, { id: 'sl', at: lensAt(0.45, -0.92), ax: 0.5, className: 'scene-name', children: '溶液' })
    IONS.forEach(([x, y], i) => { const w = Math.sin(zt * 1.3 + i * 2) * 0.03; atoms.push(<Atom key={`i${i}`} at={lensAt(x + w, y + w * 0.6)} r={AR} color="#3f7fd6" />) })
    if (zt < 0.05) labels.push({ id: 'ion', at: lensAt(IONS[1][0], IONS[1][1]), ax: 0, className: 'scene-tag translate-x-3 -translate-y-1/2', children: 'Cu²⁺' })
  } else {
    // 两个原子：只画最外层（示意）。钠：最外层 1 个电子；氯：7 个；氢：1 个
    const left = pair === 'na' ? { name: 'Na', r: 0.11, ring: 0.34, n: 1, color: '#b9c0c6' } : { name: 'H', r: 0.07, ring: 0.26, n: 1, color: '#e8ecef' }
    const right = { name: 'Cl', r: 0.12, ring: 0.36, n: 7, color: '#c6d64a' }
    const move = pair === 'h' ? ease(seg(zt, 0.4, 1.6)) : 0
    const lx = pair === 'na' ? -0.5 : lerp(-0.62, -0.32, move), rx = pair === 'na' ? 0.42 : 0.3
    const jump = pair === 'na' ? ease(seg(zt, 1.0, 2.6)) : 0
    atoms.push(<Atom key="L" at={lensAt(lx, 0)} r={AR * left.r * 10} color={left.color} />, <Atom key="R" at={lensAt(rx, 0)} r={AR * right.r * 10} color={right.color} />)
    atoms.push(<Ring key="rl" at={lensAt(lx, 0)} r={left.ring * LENS.r} opacity={pair === 'na' ? 0.7 * (1 - jump) + 0.1 : 0.7} />, <Ring key="rr" at={lensAt(rx, 0)} r={right.ring * LENS.r} />)
    // 氯的 7 个电子：在外层圆上均匀排 8 个位置，空着朝左的那一个
    for (let i = 0; i < 8; i++) {
      const a = Math.PI + (i + 0.5) / 8 * Math.PI * 2 - Math.PI / 8
      if (i === 0) continue
      atoms.push(<Electron key={`c${i}`} at={lensAt(rx + Math.cos(a) * right.ring, Math.sin(a) * right.ring, 0.03)} />)
    }
    const gap = (() => { const a = Math.PI + 0.5 / 8 * Math.PI * 2 - Math.PI / 8; return [rx + Math.cos(a) * right.ring, Math.sin(a) * right.ring] })()
    if (pair === 'na') {
      // 钠的电子沿一条弧跳到氯的空位上
      const s: [number, number] = [lx + left.ring, 0], p: [number, number] = [lerp(s[0], gap[0], jump), lerp(s[1], gap[1], jump) + Math.sin(jump * Math.PI) * 0.25]
      atoms.push(<Electron key="j" at={lensAt(p[0], p[1], 0.03)} />)
      labels.push({ id: 'l', at: lensAt(lx, -0.55), ax: 0.5, className: 'scene-tag', children: jump > 0.99 ? 'Na⁺' : 'Na' }, { id: 'r', at: lensAt(rx, -0.6), ax: 0.5, className: 'scene-tag', children: jump > 0.99 ? 'Cl⁻' : 'Cl' })
      if (jump > 0.99) labels.push({ id: 'k', at: lensAt(0, 0.86), ax: 0.5, className: 'scene-tag key -translate-y-full', children: <><small>钠</small>失去 1 个电子<small className="ml-2">氯</small>得到 1 个</> })
    } else {
      // 氢、氯各出一个电子，凑成一对共用；这一对偏向氯一侧
      const share = ease(seg(zt, 1.6, 2.8)), bias = ease(seg(zt, 2.8, 4.0))
      const mid = lerp((lx + rx) / 2, rx - right.ring * 0.62, bias)
      const hE: [number, number] = [lerp(lx + left.ring, mid, share), lerp(0, 0.05, share)], cE: [number, number] = [lerp(gap[0] + 0.0, mid, share), lerp(gap[1], -0.05, share)]
      atoms.push(<Electron key="h1" at={lensAt(hE[0], hE[1], 0.03)} />, <Electron key="h2" at={lensAt(cE[0], cE[1], 0.03)} />)
      labels.push({ id: 'l', at: lensAt(lx, -0.5), ax: 0.5, className: 'scene-tag', children: bias > 0.99 ? <>H<small className="ml-1.5">+1</small></> : 'H' }, { id: 'r', at: lensAt(rx, -0.6), ax: 0.5, className: 'scene-tag', children: bias > 0.99 ? <>Cl<small className="ml-1.5">−1</small></> : 'Cl' })
      if (bias > 0.99) labels.push({ id: 'k', at: lensAt(0, 0.86), ax: 0.5, className: 'scene-tag key -translate-y-full', children: '共用电子对偏向氯' })
    }
  }
  const lensOn = true

  labels.push(
    { id: 'n1', at: [BK[0] - u(0.045), BK[1] + u(0.03), BK[2]], ax: 1, name: true, className: 'scene-name -translate-y-1/2', children: '硫酸铜溶液 100 mL' },
    { id: 'n2', at: [BOAT[0], BOAT[1] - u(0.004), BOAT[2] + u(0.045)], ax: 0.5, name: true, className: 'scene-name', children: '铁粉' },
    { id: 'n3', at: [TANK.x, TANK.base + TANK.h + u(0.6), TANK.z], ax: 0.5, name: true, className: 'scene-name', children: '置换槽：同一个反应' },
  )

  return (
    <LabShell title="氧化还原反应" lessons={LESSONS} current="2" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['2'], VOICE)} actionsLabel="铁和硫酸铜"
      stage={<Place at="l2" labels={labels} want={WANT}>
        <group position={BK}>
          <Beaker vol={250} level={LEVEL} look={look}>
            {pile > 0 && <group scale={[1, Math.max(0.05, pile), 1]}><Powder r={u(0.024)} h={u(0.006)} n={140} color={mixHex('#3b3d40', '#a2522f', react)} sizeK={0.07} /></group>}
          </Beaker>
        </group>
        <group position={BOAT}><WatchGlass r={0.035}>{(!added || add.busy && at < 1.4) && <group position-y={u(0.004)}><Powder r={u(0.018)} h={u(0.008)} n={120} sizeK={0.08} seed={5} /></group>}</WatchGlass></group>
        <group position={[X0 - u(0.4), Y, Z - u(0.08)]} rotation-y={0.25}><Balance text="0.00" /></group>
        {/* 玻璃棒斜靠在杯里 */}
        <mesh position={[BK[0] - u(0.008), BK[1] + u(0.075), BK[2] - u(0.008)]} rotation={[0.12, 0, 0.2]} renderOrder={8}><cylinderGeometry args={[u(0.003), u(0.003), u(0.16), 12]} /><meshPhysicalMaterial color="#eef7f8" transparent opacity={0.5} roughness={0.03} clearcoat={1} depthWrite={false} /></mesh>
        {/* 药匙和手 */}
        <group position={spoon} rotation-z={-tilt * 1.1}><Spatula full={add.busy && at < 2.4} />{add.busy && <group position={[u(0.1), u(0.03), 0]} rotation={[0.2, 0.4, -1.2]}><Glove s={u(0.0045)} /></group>}</group>
        <Puffs at={[BK[0] + u(0.02), BK[1] + u(0.11), BK[2]]} on={add.busy && at > 1.6 && at < 2.4} opt={{ rate: 30, life: 0.5, size: [0.03, 0.08], speed: 0.6, dir: [0, -1, 0], spread: 0.1, color: '#2d2f31', opacity: 0.9, accel: [0, -2, 0] }} />
        {/* 放大窗：深色圆盘，一圈金属框，两条引线连到烧杯底 */}
        {lensOn && <group>
          <group position={LENS.at} rotation-y={LENS.rot}>
            <mesh renderOrder={10}><circleGeometry args={[LENS.r, 64]} /><meshBasicMaterial color="#0e1a26" /></mesh>
            {pair === 'fe' && <mesh geometry={metalGeo} scale={LENS.r} position-z={0.001} renderOrder={10}><meshBasicMaterial color="#3a434b" transparent opacity={0.95} /></mesh>}
            <mesh><torusGeometry args={[LENS.r, u(0.004), 12, 72]} /><meshStandardMaterial color="#c9ced2" metalness={0.9} roughness={0.25} /></mesh>
          </group>
          {pair === 'fe' && [[0.55, 0.85], [0.55, -0.85]].map(([lx, ly], i) => <Rod key={i} from={[BK[0] + u(0.012), BK[1] + u(0.006), BK[2] + u(0.01)]} to={lensAt(-lx, ly, 0)} r={u(0.0008)}><meshBasicMaterial color="#cfd8de" transparent opacity={0.5} /></Rod>)}
          {atoms}
        </group>}
      </Place>}
      lesson={<LessonBlock no="2" title="电子去哪儿了" concept="化合价升降，是因为电子转移" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>氧化还原反应的本质是电子的转移（得失或偏移）。失去电子（或电子对偏离）的元素化合价升高，被氧化；得到电子（或电子对偏向）的元素化合价降低，被还原。</p>
          <ul className="mt-3 flex flex-col gap-1.5 text-[14px] text-white/80">
            <li>Fe + Cu²⁺ = Fe²⁺ + Cu：每个铁原子失去 2 个电子，每个 Cu²⁺ 得到 2 个电子</li>
            <li>2Na + Cl₂ = 2NaCl：钠原子最外层的 1 个电子转移到氯原子上</li>
            <li>H₂ + Cl₂ = 2HCl：氢、氯共用一对电子，电子对偏向氯，氢显 +1 价、氯显 −1 价</li>
            <li>转移电子的物质的量 = 变价原子的物质的量 × 每个原子变了几价</li>
          </ul>
          <p className="mt-3 text-[13.5px] text-white/65">放大窗里的原子、离子、电子都是示意，大小和个数不按比例；溶液里的硫酸根和水分子没有画。</p>
        </>} />}
      finale={T.finale && <div>
        <p className="text-[17px] leading-snug font-bold">化合价变，是因为电子转移了</p>
        <p className="mt-1 text-[14px] leading-relaxed text-white/70">铁和铜离子、钠和氯是电子整个得失；氢和氯是共用电子对偏向氯。0.100 mol 铁溶解，转移 0.200 mol 电子。</p>
      </div>}
      panel={
        <Panel className="px-4 py-4">
          <div className="text-center">
            <div className="text-[13px] text-white/60">转移的电子</div>
            <div className="mt-1 text-[40px] leading-none font-bold tracking-tight tabular-nums">{rec ? fix(RES.eMol, 3) : '—'}<span className="ml-1 text-[15px] font-medium text-white/55">mol</span></div>
            <div className="mt-1 text-[13px] text-white/60 tabular-nums">{rec ? `${sci(RES.eCount)} 个` : pair === 'fe' && (zoom.busy || seen.fe) ? `放大窗里已经转移 ${eCount} 个` : '记录后显示'}</div>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <ParamTile symbol="Fe" value={rec ? fix(RES.mFe, 1) : '—'} unit={`g · 溶解 ${rec ? fix(RES.nFe, 3) + ' mol' : ''}`} />
            <ParamTile symbol="Cu" value={rec ? fix(RES.mCu, 1) : '—'} unit={`g · 析出 ${rec ? fix(RES.nCu, 3) + ' mol' : ''}`} />
            <ParamTile symbol="Δm" value={rec ? `+${fix(RES.dm, 1)}` : '—'} unit="g · 固体质量" />
            <ParamTile symbol="c" value={fix(L2.c, 1)} unit="mol/L · 硫酸铜" />
          </div>
          <div className="mt-4 rounded-xl bg-white/8 px-3 py-2.5 text-center font-formula text-[16px] text-white/85">n(Fe) × 2 = n(e⁻) = n(Cu) × 2</div>
          {pair !== 'fe' && seen[pair] && <p className="mt-3 text-[14px] leading-relaxed text-white/80">{pair === 'na' ? '2Na + Cl₂ = 2NaCl：每个钠原子失去 1 个电子成为 Na⁺，每个氯原子得到 1 个电子成为 Cl⁻。' : 'H₂ + Cl₂ = 2HCl：电子没有整个转移，共用电子对偏向氯，所以氢显 +1 价、氯显 −1 价。'}</p>}
        </Panel>
      }
      actions={<>
        <LabButton primary={next === 'add'} pulse={next === 'add'} onClick={() => add.run()} disabled={busy || added || pair !== 'fe'}>加入铁粉</LabButton>
        <LabButton primary={next === 'zoom'} pulse={next === 'zoom'} onClick={() => zoom.run()} disabled={busy || (pair === 'fe' && !added)}>放大看电子</LabButton>
        <LabButton primary={next === 'rec'} pulse={next === 'rec'} onClick={record} disabled={busy || !seen.fe || rec}>记录</LabButton>
      </>}
      extras={
        <Control label="反应">
          <Segmented label="反应" pulse={next === 'pair'} want={want} value={pair} disabled={busy} onChange={k => { setPair(k as Pair); zoom.snap(0) }} options={PAIRS} />
        </Control>
      }
    />
  )
}
const WANT = { tank: { liquid: SOL.waste, copper: 0.6, stir: true, feed: false, basket: 0.5 } }
