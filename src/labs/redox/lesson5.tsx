// 氧化还原反应 · 第 5 课 中间价态两头走：化验室滴定台。铁架台上的蝴蝶夹夹着一支装高锰酸钾溶液的酸式滴定管，
// 下面白瓷板上一只锥形瓶（10.0 mL 0.10 mol/L 过氧化氢，已用稀硫酸酸化）；左边一支试管做另外三个反应，右边立着一根化合价轴（−2 到 +7），
// 每做一个反应，就在轴上记一笔：氧从 −1 往上到 0、往下到 −2；铁从 +2 往上到 +3、往下到 0。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useMemo, useState } from 'react'
import * as THREE from 'three'
import { Control, Glass as Panel, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { Metal, Rod, disc, useTasks, type Label } from '@/lab-kit'
import { BUR, Burette, ButterflyClamp, CLEAR, ConicalFlask, DropBottle, Dropper, Glove, IronStand, TestTube, Tile, WatchGlass, flaskR } from './gear'
import { Bubbles, Drop } from './fx'
import { LESSONS, goLesson } from './lessons'
import { canvas, richCenter, sansF, serifF, tex } from './mats'
import { ease, liftPath, mixHex, seg, useRun, SOL } from './parts'
import { IRON_STATES, L5, L5_REACT, fmtOx, sci, titrate, valenceMove } from './physics'
import { BZ, ST, Place } from './world'
import { TOP, u, type V3 } from './units'

type Rx = keyof typeof L5_REACT
const RXS: { value: Rx; label: string }[] = [{ value: 'mno4', label: 'H₂O₂ + KMnO₄' }, { value: 'ki', label: 'H₂O₂ + KI' }, { value: 'cl', label: 'Fe²⁺ + Cl₂' }, { value: 'zn', label: 'Fe²⁺ + Zn' }]
const TT = titrate(L5.vH2O2 / 1000 * L5.cH2O2, L5.cKMnO4)
const MOVE: Record<Rx, { el: 'O' | 'Fe'; from: number; to: number; role: string; who: string }> = {
  mno4: { el: 'O', ...valenceMove(L5_REACT.mno4, 'H2O2', 'O'), who: 'H₂O₂' },
  ki: { el: 'O', ...valenceMove(L5_REACT.ki, 'H2O2', 'O'), who: 'H₂O₂' },
  cl: { el: 'Fe', ...valenceMove(L5_REACT.cl, 'Fe2+', 'Fe'), who: 'Fe²⁺' },
  zn: { el: 'Fe', ...valenceMove(L5_REACT.zn, 'Fe2+', 'Fe'), who: 'Fe²⁺' },
}
const TASKS: Task[] = [
  { id: 'titr', text: `用高锰酸钾溶液滴定 10.0 mL 0.10 mol/L 过氧化氢，读出终点`, note: `滴到 ${TT.vEnd.toFixed(1)} mL，最后半滴不再褪色：到终点了` },
  { id: 'calc', text: '算一算：放出多少氧气，过氧化氢失去多少电子', note: `放出氧气 ${TT.vO2.toFixed(1)} mL，过氧化氢失去电子 2.0×10⁻³ mol：它在这里是还原剂` },
  { id: 'axis', text: '看化合价轴：氧这一次往哪走', note: '氧从 −1 升到 0：过氧化氢被氧化' },
  { id: 'ki', text: '换成碘化钾：这一次过氧化氢里的氧是升还是降', note: '氧从 −1 降到 −2：过氧化氢这一次是氧化剂' },
  { id: 'fe', text: '让 Fe²⁺ 遇氯水、遇锌各一次，在轴上各记一笔', note: 'Fe²⁺ 遇氯水升到 +3，遇锌降到 0：中间价态能升也能降' },
]
const X0 = ST.l5, Y = TOP, Z = BZ + 0.8
const TILE_H = 0.006
const FL: V3 = [X0, Y + u(TILE_H), Z]
const TIP: V3 = [X0 - u(0.004), Y + u(TILE_H + 0.15), Z]
const STAND: V3 = [X0 + u(0.03), Y, Z + u(0.0)]
const CLAMP_Y = TILE_H + 0.15 + 0.33
const TUBE: V3 = [X0 - u(0.17), Y + u(0.03), Z + u(0.03)]
const BOT = { h2o2: [X0 - u(0.26), Y, Z - u(0.02)] as V3, starch: [X0 - u(0.22), Y, Z + u(0.08)] as V3, cl: [X0 - u(0.31), Y, Z + u(0.07)] as V3 }
const ZN: V3 = [X0 - u(0.1), Y, Z + u(0.13)]
const AX = { x: X0 + u(0.21), z: Z - u(0.02), y0: Y + u(0.05), step: u(0.04) }
const axY = (v: number) => AX.y0 + (v + 2) * AX.step + u(0.02)

/** 化合价轴的刻度：−2 到 +7，一格一个整数 */
let rulerT: THREE.CanvasTexture | null = null
function rulerTex() {
  if (rulerT) return rulerT
  const W = 160, H = 1024, { c, g } = canvas(W, H)
  g.fillStyle = '#e9ebed'; g.fillRect(0, 0, W, H)
  const per = (H - 60) / 10
  for (let v = -2; v <= 7; v++) {
    const y = H - 30 - (v + 2 + 0.5) * per
    g.fillStyle = '#1e2a33'; g.fillRect(0, y - 2, 46, 4)
    g.font = sansF(46); g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText(fmtOx(v), W - 14, y)
  }
  rulerT = tex(c); rulerT.wrapS = rulerT.wrapT = THREE.ClampToEdgeWrapping
  return rulerT
}
const tabCache = new Map<string, THREE.CanvasTexture>()
function tabTex(el: string, color: string, ghost = false) {
  const k = el + color + ghost, hit = tabCache.get(k); if (hit) return hit
  const W = 160, H = 96, { c, g } = canvas(W, H)
  g.fillStyle = ghost ? '#ffffff' : color; g.fillRect(0, 0, W, H); g.strokeStyle = color; g.lineWidth = 10; g.strokeRect(5, 5, W - 10, H - 10)
  g.textBaseline = 'alphabetic'; richCenter(g, el, W / 2, 70, 60, serifF, ghost ? color : '#ffffff')
  const t = tex(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; tabCache.set(k, t)
  return t
}
const COL = { O: '#c0392b', Fe: '#2a6f9e' }

/** 试管里的溶液：每个反应前后的颜色 */
function tubeLook(rx: Rx, k: number) {
  if (rx === 'ki') { const a = Math.min(1, k * 2), b = Math.max(0, k * 2 - 1); return { color: b > 0 ? mixHex(SOL.iodine, SOL.starch, b) : mixHex(SOL.clear, SOL.iodine, a), opacity: 0.3 + 0.4 * Math.max(a, b) } }
  if (rx === 'cl') return { color: mixHex(SOL.fe2, SOL.fe3, k), opacity: 0.55 }
  return { color: mixHex(SOL.fe2, '#d6e6dc', k * 0.8), opacity: 0.55 - k * 0.15 }
}

export default function Lesson5() {
  const [rx, setRx] = useState<Rx>('mno4')
  const [done, setDone] = useState<Record<Rx, boolean>>({ mno4: false, ki: false, cl: false, zn: false })
  const [rec, setRec] = useState<Record<Rx, boolean>>({ mno4: false, ki: false, cl: false, zn: false })
  const [axis, setAxis] = useState(false)
  const T = useTasks('gewu:redox:5', TASKS)
  const work = useRun(rx === 'mno4' ? 6.2 : rx === 'ki' ? 6.0 : 4.6, () => { setDone(d => ({ ...d, [rx]: true })); if (rx === 'mno4') T.check(id => id === 'titr') })
  const record = () => { const r = { ...rec, [rx]: true }; setRec(r); T.check(id => (id === 'calc' && r.mno4) || (id === 'ki' && r.ki) || (id === 'fe' && r.cl && r.zn)) }
  const look = () => { setAxis(true); T.check(id => id === 'axis') }
  const resetAll = () => { work.snap(0); setRx('mno4'); setDone({ mno4: false, ki: false, cl: false, zn: false }); setRec({ mno4: false, ki: false, cl: false, zn: false }); setAxis(false); T.reset() }

  const task = T.current
  const want: Rx | null = !task ? null : task.id === 'ki' ? 'ki' : task.id === 'fe' ? (rec.cl ? 'zn' : 'cl') : 'mno4'
  const { hint, next }: { hint: string; next: 'do' | 'rec' | 'axis' | 'rx' | null } = !task ? { hint: '价态在中间，既能被氧化也能被还原；到了最高价只能降，到了最低价只能升。', next: null }
    : work.busy ? { hint: rx === 'mno4' ? '打开活塞，紫红色的高锰酸钾溶液一进瓶就褪色…' : rx === 'ki' ? '往碘化钾溶液里加过氧化氢，再滴淀粉溶液…' : rx === 'cl' ? '往氯化亚铁溶液里滴氯水…' : '往氯化亚铁溶液里放一粒锌…', next: null }
    : task.id === 'axis' ? { hint: '看化合价轴：氧这一次往哪走', next: 'axis' }
    : want && rx !== want ? { hint: want === 'ki' ? '换成过氧化氢和碘化钾' : want === 'cl' ? '换成亚铁离子和氯气' : want === 'zn' ? '换成亚铁离子和锌' : '换回高锰酸钾滴定', next: 'rx' }
    : !done[rx] ? { hint: rx === 'mno4' ? '用高锰酸钾溶液滴定过氧化氢，滴到终点' : rx === 'ki' ? '往碘化钾溶液里加过氧化氢，再滴淀粉溶液' : rx === 'cl' ? '往氯化亚铁溶液里滴氯水' : '往氯化亚铁溶液里放一粒锌', next: 'do' }
    : { hint: rx === 'mno4' ? `到终点了：${TT.vEnd.toFixed(1)} mL。记下氧气和电子` : rx === 'ki' ? '溶液变棕黄，遇淀粉变蓝。记下过氧化氢这次是什么剂' : rx === 'cl' ? '浅绿变棕黄。记下亚铁离子往哪走' : '锌粒表面出现黑色的铁。记下亚铁离子往哪走', next: 'rec' }

  // 滴定：活塞打开，液面从 0.00 往下走到 20.0 mL（每秒约 4 mL），瓶里滴进去的紫红色一下就褪
  const wt = work.t
  const titrV = rx === 'mno4' ? (work.busy ? TT.vEnd * ease(seg(wt, 0.5, 5.6)) : done.mno4 ? TT.vEnd : 0) : done.mno4 ? TT.vEnd : 0
  const flowing = rx === 'mno4' && work.busy && wt > 0.5 && wt < 5.6
  const endPink = done.mno4 || (rx === 'mno4' && work.busy && wt > 5.6)
  const flLevel = 0.012 + titrV * 0.00012
  const flLook = endPink ? { color: SOL.pink, opacity: 0.45 } : CLEAR
  // 试管：每个反应的进度
  const tk = rx !== 'mno4' ? (done[rx] ? 1 : work.busy ? seg(wt, 1.3, rx === 'ki' ? 5.6 : 4.2) : 0) : 0
  const tubeL = rx === 'mno4' ? { color: SOL.clear, opacity: 0.3, vivid: false } : tubeLook(rx, tk)
  const src: V3 = rx === 'ki' ? (wt < 3 ? BOT.h2o2 : BOT.starch) : rx === 'cl' ? BOT.cl : ZN
  const local = rx === 'ki' && wt >= 3 ? wt - 3 : wt, go = ease(seg(local, 0, 1.0)) - ease(seg(local, 1.8, 2.7))
  const mouth: V3 = [TUBE[0], TUBE[1] + u(0.17), TUBE[2]]
  const handAt: V3 = liftPath([src[0], Y + u(0.1), src[2]], mouth, mouth[1] + u(0.05), go)
  const hand = rx !== 'mno4' && work.busy && local < 2.8 && !(rx === 'zn' && local > 1.3)

  // 化合价轴上的记号：起点一个实心牌；做过的反应在终点一个空心牌，中间一条箭头
  const moves = (Object.keys(MOVE) as Rx[]).filter(k => rec[k] || (k === rx && done[k]))
  const showFe = rx === 'cl' || rx === 'zn' || rec.cl || rec.zn
  const ironDone = rec.cl && rec.zn
  const view = axis && task?.id === 'ki' && rx === 'mno4' ? 'l5ax' : 'l5'

  const labels: Label[] = [
    { id: 'bur', at: [TIP[0] - u(0.02), TIP[1] + u(BUR.cock + 0.05), TIP[2]], ax: 1, className: 'scene-tag key -translate-y-1/2', children: <><small>滴定管</small>{titrV.toFixed(2)} mL</> },
    { id: 'axO', at: [AX.x - u(0.06), axY(MOVE.mno4.from), AX.z], ax: 1, className: 'scene-tag -translate-y-1/2', children: <><small>H₂O₂ 里的</small>O −1</> },
    ...(showFe ? [{ id: 'axF', at: [AX.x + u(0.05), axY(2), AX.z] as V3, ax: 0, className: 'scene-tag -translate-y-1/2', children: <><small>Fe²⁺ 里的</small>Fe +2</> }] : []),
    ...(axis && (rx === 'mno4' || rx === 'ki') ? moves.filter(k => MOVE[k].el === 'O').map(k => ({ id: `m${k}`, at: [AX.x - u(0.035), axY(MOVE[k].to), AX.z] as V3, ax: 1, className: 'scene-tag -translate-y-1/2', children: <><small>{k === 'mno4' ? '遇高锰酸钾' : '遇碘化钾'}</small>{fmtOx(MOVE[k].to)} · {MOVE[k].role}</> })) : []),
    ...(ironDone ? IRON_STATES.map(s => ({ id: `fe${s.v}`, at: [AX.x + u(0.05), axY(s.v), AX.z] as V3, ax: 0, className: 'scene-tag -translate-y-1/2', children: <><small>Fe {fmtOx(s.v)}</small>{s.can}</> })) : (rx === 'cl' || rx === 'zn') ? moves.filter(k => MOVE[k].el === 'Fe').map(k => ({ id: `m${k}`, at: [AX.x + u(0.05), axY(MOVE[k].to), AX.z] as V3, ax: 0, className: 'scene-tag -translate-y-1/2', children: <><small>{k === 'cl' ? '遇氯水' : '遇锌'}</small>{fmtOx(MOVE[k].to)} · {MOVE[k].role}</> })) : []),
    { id: 'n1', at: [FL[0] - u(0.045), FL[1] + u(0.03), FL[2]], ax: 1, name: true, className: 'scene-name -translate-y-1/2', children: '过氧化氢 10.0 mL' },
    { id: 'n2', at: [TIP[0], TIP[1] + u(BUR.top + 0.01), TIP[2]], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '高锰酸钾溶液 0.020 mol/L' },
    { id: 'n3', at: [AX.x, axY(7) + u(0.03), AX.z], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '化合价轴' },
  ]
  const g = useMemo(() => ({ base: disc(u(0.04), u(0.012), { chamfer: u(0.003) }) }), [])

  return (
    <LabShell title="氧化还原反应" lessons={LESSONS} current="5" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['5'], VOICE)} actionsLabel="滴定和试管"
      stage={<Place at={view} labels={labels}>
        {/* 滴定台 */}
        <group position={STAND}><IronStand rodH={0.66} rodZ={-0.09} w={0.2} d={0.3}><group position={[0, u(CLAMP_Y), u(-0.09)]}><ButterflyClamp gap={-0.034} reach={0.09} /></group></IronStand></group>
        <group position={TIP}><Burette level={titrV} open={flowing ? 1 : 0} look={{ color: SOL.kmno4, opacity: 0.85 }} /></group>
        <group position={[X0, Y, Z]}><Tile w={0.16} d={0.16} /></group>
        <group position={FL}><ConicalFlask level={flLevel} look={flLook} /></group>
        {flowing && <Drop at={TIP} drop={TIP[1] - FL[1] - u(flLevel)} t={(wt * 3) % 1} r={u(0.0018)} color={SOL.kmno4} />}
        {flowing && <mesh position={[FL[0], FL[1] + u(flLevel + 0.002), FL[2]]} rotation-x={-Math.PI / 2} renderOrder={6}><circleGeometry args={[u(0.01), 20]} /><meshBasicMaterial color={SOL.kmno4} transparent opacity={0.55} depthWrite={false} /></mesh>}
        <Bubbles at={[FL[0], FL[1] + u(0.004), FL[2]]} top={u(flLevel)} on={flowing} rate={10} r={u(0.0012)} spread={u(flaskR(0.004) * 0.6)} speed={0.3} />
        {/* 试管、滴瓶、锌粒 */}
        <group position={[TUBE[0], Y, TUBE[2]]}>
          <mesh geometry={g.base} castShadow><meshPhysicalMaterial color="#1d2124" roughness={0.35} clearcoat={0.6} /></mesh>
          <mesh position={[0, u(0.05), -u(0.016)]}><cylinderGeometry args={[u(0.0035), u(0.0035), u(0.1), 10]} /><Metal kind="stainless" /></mesh>
          <mesh position={[0, u(0.09), -u(0.008)]} rotation-x={Math.PI / 2}><torusGeometry args={[u(0.011), u(0.0015), 8, 24]} /><Metal kind="stainless" /></mesh>
        </group>
        <group position={TUBE}><TestTube fill={0.32} look={tubeL}>{rx === 'zn' && (done.zn || (work.busy && wt > 1.3)) && <ZnGrain at={[0, u(0.007), 0]} k={tk} />}</TestTube></group>
        <group position={BOT.h2o2}><DropBottle label="H₂O₂" band="#2f6fb3" look={{ color: '#e8eef0', opacity: 0.3, vivid: false }} dropper={!(hand && rx === 'ki' && wt < 3)} /></group>
        <group position={BOT.starch}><DropBottle label="淀粉" band="#6a6d72" look={{ color: '#f0efe8', opacity: 0.5, vivid: false }} dropper={!(hand && rx === 'ki' && wt >= 3)} /></group>
        <group position={BOT.cl}><DropBottle label="氯水" band="#8fae2a" look={{ color: '#d9e08a', opacity: 0.5 }} brown dropper={!(hand && rx === 'cl')} /></group>
        <group position={ZN}><WatchGlass r={0.03}>{[[-0.006, 0.004], [0.008, -0.003], [0.002, 0.009]].map(([a, b], i) => !(i === 0 && (done.zn || (rx === 'zn' && work.busy))) && <ZnGrain key={i} at={[u(a), u(0.004), u(b)]} k={0} />)}</WatchGlass></group>
        {hand && <group position={handAt}>
          {rx === 'zn' ? <group position-y={-u(0.004)}><ZnGrain at={[0, 0, 0]} k={0} /></group> : <Dropper fill={0.4} look={rx === 'cl' ? { color: '#d9e08a', opacity: 0.6 } : { color: '#e8eef0', opacity: 0.4, vivid: false }} />}
          <group position={[0, u(0.1), 0]} rotation={[0.25, 0.3, 0.1]}><Glove s={u(0.0048)} /></group>
        </group>}
        {/* 化合价轴：铝合金标尺立在底座上，左边是氧的记号，右边是铁的记号 */}
        <group position={[AX.x, 0, AX.z]}>
          <mesh position-y={Y + u(0.006)} castShadow><boxGeometry args={[u(0.08), u(0.012), u(0.06)]} /><Metal kind="aluminum" grain="brushed" /></mesh>
          <mesh position-y={AX.y0 + u(0.21)} castShadow><boxGeometry args={[u(0.032), u(0.44), u(0.006)]} /><Metal kind="aluminum" grain="brushed" /></mesh>
          <mesh position={[0, AX.y0 + u(0.21), u(0.0031)]}><planeGeometry args={[u(0.03), u(0.43)]} /><meshStandardMaterial map={rulerTex()} roughness={0.5} /></mesh>
        </group>
        <ValenceTab el="O" v={MOVE.mno4.from} side={-1} />
        {showFe && <ValenceTab el="Fe" v={2} side={1} />}
        {moves.map(k => { const m = MOVE[k], s = m.el === 'O' ? -1 : 1; return <group key={k}>
          <ValenceTab el={m.el} v={m.to} side={s} ghost />
          <Rod from={[AX.x + s * u(0.03), axY(m.from) + Math.sign(m.to - m.from) * u(0.012), AX.z + u(0.006)]} to={[AX.x + s * u(0.03), axY(m.to) - Math.sign(m.to - m.from) * u(0.012), AX.z + u(0.006)]} r={u(0.0016)}><meshBasicMaterial color={COL[m.el]} /></Rod>
        </group> })}
      </Place>}
      lesson={<LessonBlock no="5" title="中间价态两头走" concept="中间价态，能升也能降" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>元素处于最高价时，只能降，只有氧化性；处于最低价时，只能升，只有还原性；处于中间价态时，既有氧化性又有还原性。一种物质当氧化剂还是还原剂，要看它和谁反应。</p>
          <ul className="mt-3 flex flex-col gap-1.5 text-[14px] text-white/80">
            <li>5H₂O₂ + 2MnO₄⁻ + 6H⁺ = 2Mn²⁺ + 5O₂↑ + 8H₂O：O 从 −1 升到 0，H₂O₂ 是还原剂</li>
            <li>H₂O₂ + 2I⁻ + 2H⁺ = I₂ + 2H₂O：O 从 −1 降到 −2，H₂O₂ 是氧化剂</li>
            <li>2Fe²⁺ + Cl₂ = 2Fe³⁺ + 2Cl⁻；Fe²⁺ + Zn = Fe + Zn²⁺</li>
            <li>2MnO₄⁻ ~ 5H₂O₂ ~ 5O₂：n(MnO₄⁻) = 1.0×10⁻³ × 2/5 = 4.0×10⁻⁴ mol，÷ 0.020 mol/L = 20.0 mL</li>
          </ul>
          <p className="mt-3 text-[13.5px] text-white/65">滴定只做一次，不做平行实验；滴加过程按每秒约 4 mL 画。开始时高锰酸钾褪色较慢、之后加快，这里画成一进瓶就褪色。</p>
        </>} />}
      finale={T.finale && <div>
        <p className="text-[17px] leading-snug font-bold">价态在中间，既能被氧化也能被还原</p>
        <p className="mt-1 text-[14px] leading-relaxed text-white/70">过氧化氢遇高锰酸钾当还原剂、遇碘化钾当氧化剂；Fe³⁺ 只有氧化性，Fe 只有还原性，Fe²⁺ 两样都有。</p>
      </div>}
      panel={
        <Panel className="px-4 py-4">
          <div className="text-[13px] text-white/60">{RXS.find(o => o.value === rx)!.label}</div>
          {rx === 'mno4' ? <>
            <div className="mt-1 text-[40px] leading-none font-bold tabular-nums">{titrV.toFixed(2)}<span className="ml-1 text-[15px] font-medium text-white/55">mL</span></div>
            <div className="mt-1 text-[13px] text-white/60">滴定管读数 · {endPink ? '浅红色半分钟不褪：终点' : '紫红色一进瓶就褪'}</div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <ParamTile symbol="V(O₂)" value={rec.mno4 ? TT.vO2.toFixed(1) : '—'} unit="mL · 标准状况" />
              <ParamTile symbol="n(H₂O₂)" value={sci(TT.nO2, 2)} unit="mol" />
              <ParamTile symbol="失 e⁻" value={rec.mno4 ? sci(TT.eLost, 2) : '—'} unit="mol · H₂O₂" />
              <ParamTile symbol="得 e⁻" value={rec.mno4 ? sci(TT.eGain, 2) : '—'} unit="mol · MnO₄⁻" />
            </div>
          </> : <p className="mt-1 text-[16px] leading-relaxed">{done[rx] ? (rx === 'ki' ? '溶液变成棕黄色，滴淀粉溶液变蓝：生成了碘。' : rx === 'cl' ? '浅绿色变成棕黄色：生成了 Fe³⁺。' : '锌粒表面出现黑色的铁，溶液的浅绿色变淡。') : '还没做'}</p>}
          <h2 className="mt-4 text-[12.5px] text-white/55">化合价轴上记下的</h2>
          <div className="mt-1.5 flex flex-col gap-1.5">
            {(Object.keys(MOVE) as Rx[]).filter(k => rec[k]).map(k => <div key={k} className="flex items-center justify-between rounded-lg bg-white/8 px-3 py-2 text-[14.5px]">
              <span>{MOVE[k].who} 里的 {MOVE[k].el}</span><span className="tabular-nums">{fmtOx(MOVE[k].from)} → {fmtOx(MOVE[k].to)}</span><span className={MOVE[k].to > MOVE[k].from ? 'text-[#ff8a7a]' : 'text-[#8fb4ff]'}>{MOVE[k].role}</span>
            </div>)}
            {!Object.values(rec).some(Boolean) && <div className="rounded-lg bg-white/8 px-3 py-2 text-[14px] text-white/55">还没有</div>}
          </div>
        </Panel>
      }
      actions={<>
        <LabButton primary={next === 'do'} pulse={next === 'do'} onClick={() => work.run()} disabled={work.busy || done[rx]}>{rx === 'mno4' ? '滴加' : '加入试剂'}</LabButton>
        <LabButton primary={next === 'rec'} pulse={next === 'rec'} onClick={record} disabled={work.busy || !done[rx] || rec[rx]}>记录</LabButton>
        <LabButton primary={next === 'axis'} pulse={next === 'axis'} onClick={look} disabled={work.busy || axis || !rec.mno4}>看化合价轴</LabButton>
      </>}
      extras={
        <Control label="反应">
          <Segmented label="反应" pulse={next === 'rx'} want={want} value={rx} disabled={work.busy} onChange={v => setRx(v as Rx)} options={RXS} />
        </Control>
      }
    />
  )
}

/** 轴上的一个小牌：实心的是起点，空心的是这次走到的地方 */
function ValenceTab({ el, v, side, ghost = false }: { el: 'O' | 'Fe'; v: number; side: 1 | -1; ghost?: boolean }) {
  return <mesh position={[AX.x + side * u(0.033), axY(v), AX.z + u(0.004)]}><planeGeometry args={[u(0.034), u(0.02)]} /><meshStandardMaterial map={tabTex(el, COL[el], ghost)} roughness={0.5} /></mesh>
}
/** 一粒锌：不规则的银灰色小块，k 表面长出黑色的铁 */
function ZnGrain({ at, k }: { at: V3; k: number }) {
  const geo = useMemo(() => { const g = new THREE.IcosahedronGeometry(u(0.005), 1); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const s = 0.75 + ((i * 37) % 11) / 22; p.setXYZ(i, p.getX(i) * s, p.getY(i) * s * 0.8, p.getZ(i) * s) } g.computeVertexNormals(); return g }, [])
  return <mesh geometry={geo} position={at} castShadow><meshStandardMaterial color={mixHex('#a9adb2', '#202122', k * 0.9)} metalness={0.8 - k * 0.5} roughness={0.4 + k * 0.4} /></mesh>
}
