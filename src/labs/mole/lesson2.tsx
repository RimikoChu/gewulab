// 物质的量和溶液配制 · 第 2 课 一摩尔有多重：称量间的层流称量罩下。
// 天平右边的托盘上摆着四只称量瓶：铝粒、水、氯化钠、葡萄糖。依次把每样称出 1 mol（27、18、58.5、180 g），瓶里的量差得很多；
// 再在称量纸上称 5.85 g 氯化钠、9.00 g 葡萄糖，算出物质的量；最后四样都称 27 g，比谁的粒子多。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useEffect, useState } from 'react'
import { Control, Glass as Panel, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { Balance, Granules, LOOK, LiquidMat, PAN_Y, Pile, WeighBottle } from './gear'
import { LESSONS, goLesson } from './lessons'
import { Fin, Table, ease, lerp, seg, useRun } from './parts'
import { SUBS, SUBST, WEIGH, fix, molarMass, molarMassExpr, sci, weigh, type Sub } from './physics'
import { ST, TOP, W, Place, type V3 } from './world'

const BX = ST.weigh.x, Y = TOP, Z = ST.weigh.z
const BAL: V3 = [BX - 0.12, Y, Z - 0.02], PAN: V3 = [BAL[0], Y + PAN_Y, BAL[2] - 0.03]
/** 四只称量瓶在托盘上的位置和大小（葡萄糖那只大） */
const BOT: Record<Sub, { x: number; r: number; h: number }> = { al: { x: 0.08, r: 0.026, h: 0.05 }, water: { x: 0.155, r: 0.026, h: 0.05 }, nacl: { x: 0.235, r: 0.03, h: 0.055 }, glucose: { x: 0.33, r: 0.045, h: 0.09 } }
const TRAY_Z = Z + 0.0
const TASKS: Task[] = [
  { id: 'one', text: '把铝、水、氯化钠、葡萄糖各称出 1 mol，记下四个质量', note: '1 mol 的质量各不相同，数值等于相对原子（分子）质量' },
  { id: 'nacl', text: '称 5.85 g 氯化钠，算出它是多少摩尔', note: 'n = m / M = 5.85 ÷ 58.5 = 0.100 mol' },
  { id: 'glu', text: '称 9.00 g 葡萄糖，算出它是多少摩尔', note: 'n = 9.00 ÷ 180 = 0.0500 mol' },
  { id: 'same', text: '让四样都是 27.00 g：比一比谁的粒子最多', note: '一样重时，摩尔质量最小的水粒子最多：1.50 mol' },
]
/** 瓶里装着 m 克某物质时画多高（m）：按大致的堆积密度画，只是样子 */
const BULK: Record<Sub, number> = { al: 1.4, water: 1.0, nacl: 1.15, glucose: 0.75 }
const fillH = (s: Sub, m: number) => m / BULK[s] / 1e6 / (Math.PI * (BOT[s].r - 0.002) ** 2)

export default function Lesson2() {
  const T = useTasks('gewu:mole:2', TASKS)
  // 场景状态不存，进页面时把本课进度一起清掉，任务勾和画面才对得上
  useEffect(() => { T.reset() }, [])   // eslint-disable-line react-hooks/exhaustive-deps
  const [sub, setSub] = useState<Sub>('al')
  const [got, setGot] = useState<Sub[]>([])                 // 称过 1 mol 的
  const ONE = () => ({ al: molarMass(SUBST.al.f), water: molarMass(SUBST.water.f), nacl: molarMass(SUBST.nacl.f), glucose: molarMass(SUBST.glucose.f) })
  const [mass, setMass] = useState<Record<Sub, number>>(ONE)
  const [onPan, setOnPan] = useState<Sub | 'paper' | null>(null)
  const [paper, setPaper] = useState<{ s: Sub; m: number } | null>(null)
  const [same, setSame] = useState(false)
  const [act, setAct] = useState<'one' | 'set' | 'same' | null>(null)
  const run = useRun(3, () => {
    if (act === 'one') { const g = got.includes(sub) ? got : [...got, sub]; setGot(g); setMass(m => ({ ...m, [sub]: molarMass(SUBST[sub].f) })); T.check(id => id === 'one' && g.length === 4) }
    if (act === 'set') { T.check(id => (id === 'nacl' && sub === 'nacl') || (id === 'glu' && sub === 'glucose')) }
    if (act === 'same') { setMass({ al: 27, water: 27, nacl: 27, glucose: 27 }); T.check(id => id === 'same') }
    setAct(null)
  })
  const resetAll = () => { setSub('al'); setGot([]); setMass(ONE()); setOnPan(null); setPaper(null); setSame(false); setAct(null); run.snap(0); T.reset() }
  const busy = run.busy, k = busy ? run.k : 1
  const task = T.current
  const setMassOf = task?.id === 'glu' ? WEIGH.glucose : WEIGH.nacl
  const setSub0: Sub = task?.id === 'glu' ? 'glucose' : 'nacl'
  const want: Sub | null = task?.id === 'one' ? (SUBS.find(s => !got.includes(s)) ?? null) : task?.id === 'nacl' ? 'nacl' : task?.id === 'glu' ? 'glucose' : null

  const weighOne = () => { setAct('one'); setOnPan(sub); setPaper(null); setSame(false); run.run(3) }
  const weighSet = () => { setAct('set'); setOnPan('paper'); setPaper({ s: sub, m: setMassOf }); setSame(false); run.run(3) }
  const weighSame = () => { setAct('same'); setOnPan(null); setPaper(null); setSame(true); run.run(3.4) }

  type Next = 'one' | 'set' | 'same' | 'sub' | null
  const { hint, next }: { hint: string; next: Next } = (() => {
    if (!task) return { hint: '质量除以摩尔质量，就是物质的量。', next: null }
    if (busy) return { hint: act === 'same' ? '四样都称成 27.00 g…' : '天平示数在走…', next: null }
    if (want && sub !== want) return { hint: task.id === 'one' ? `换一样：选${SUBST[want].name}` : `选${SUBST[want].name}`, next: 'sub' }
    if (task.id === 'one') return { hint: `称出 1 mol ${SUBST[sub].name}`, next: 'one' }
    if (task.id === 'nacl') return { hint: '在称量纸上称 5.85 g 氯化钠', next: 'set' }
    if (task.id === 'glu') return { hint: '在称量纸上称 9.00 g 葡萄糖', next: 'set' }
    return { hint: '四样都称 27.00 g，比一比谁的粒子多', next: 'same' }
  })()

  // 天平上此刻的质量（画面用，数取自 physics）
  const M = molarMass(SUBST[sub].f)
  const panMass = onPan === 'paper' && paper ? paper.m * (act === 'set' ? ease(seg(k, 0.25, 0.9)) : 1) : onPan && onPan !== 'paper' ? (act === 'one' ? M * ease(seg(k, 0.3, 0.9)) : mass[onPan]) : 0
  const shownMass = (s: Sub) => act === 'same' ? lerp(mass[s], 27, ease(seg(k, 0.1, 0.9))) : mass[s]
  const bottleAt = (s: Sub): V3 => {
    const home: V3 = [BX + BOT[s].x, Y, TRAY_Z], pan: V3 = [PAN[0], PAN[1], PAN[2]]
    if (onPan !== s) return home
    const q = act === 'one' ? ease(seg(k, 0, 0.25)) : 1, up = Math.sin(q * Math.PI) * 0.05
    return [lerp(home[0], pan[0], q), lerp(home[1], pan[1], q) + up, lerp(home[2], pan[2], q)]
  }
  const W2 = paper ? weigh(paper.s, paper.m) : null
  const cur = onPan === 'paper' && paper ? weigh(paper.s, paper.m) : same ? weigh(sub, 27) : weigh(sub, got.includes(sub) || (act === 'one') ? M : 0)

  const labels: Label[] = [
    { id: 'reading', at: W(BAL[0], Y + 0.13, BAL[2]), ax: 0.5, className: 'scene-tag key -translate-y-full', children: <><small>天平</small>{panMass.toFixed(2)} g</> },
    ...(act === 'one' || (onPan && onPan !== 'paper' && !same) ? [{ id: 'expr', at: W(PAN[0], Y + 0.2, PAN[2]), ax: 0.5, className: 'scene-tag -translate-y-full', children: <><small>M({SUBST[onPan && onPan !== 'paper' ? onPan : sub].formula})</small>{molarMassExpr(SUBST[onPan && onPan !== 'paper' ? onPan : sub].f)} g/mol</> }] : []),
    ...(onPan === 'paper' && paper && !busy ? [{ id: 'pn', at: W(PAN[0], Y + 0.2, PAN[2]), ax: 0.5, className: 'scene-tag -translate-y-full', children: <><small>{paper.m.toFixed(2)} g ÷ {molarMass(SUBST[paper.s].f)} g/mol</small>{fix(W2!.n)} mol</> }] : []),
    ...SUBS.map(s => ({ id: `bottle-${s}`, at: W(BX + BOT[s].x, Y + BOT[s].h + 0.012, TRAY_Z), ax: 0.5, className: `scene-tag -translate-y-full ${same && !busy ? 'key' : ''}`, style: { opacity: onPan === s ? 0 : 1 }, children: same && !busy ? <><small>{SUBST[s].name}</small>{fix(weigh(s, 27).n)} mol</> : got.includes(s) ? <><small>{SUBST[s].name}</small>{mass[s].toFixed(2)} g</> : <><small>{SUBST[s].formula}</small>{SUBST[s].name}</> })),
    { id: 'n-tray', at: W(BX + 0.2, Y - 0.004, TRAY_Z + 0.06), ax: 0.5, name: true, className: 'scene-name', children: '称量瓶' },
  ]
  return (
    <LabShell title="物质的量和溶液配制" lessons={LESSONS} current="2" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['2'], VOICE)} actionsLabel="电子天平（0.01 g）"
      stage={<Place at="l2" labels={labels}>
        <group position={BAL}><Balance reading={panMass.toFixed(2)}>
          {onPan === 'paper' && paper && <group>
            <mesh position-y={0.0006} rotation-x={-Math.PI / 2}><planeGeometry args={[0.08, 0.08]} /><meshStandardMaterial color="#f6f5f0" roughness={0.9} /></mesh>
            <Pile r={0.0105 * Math.cbrt(panMass / 5.85)} />
          </group>}
        </Balance></group>
        {/* 托盘 */}
        <mesh position={[BX + 0.2, Y + 0.004, TRAY_Z]} castShadow receiveShadow><boxGeometry args={[0.36, 0.008, 0.13]} /><meshStandardMaterial color="#e9ebe9" roughness={0.5} /></mesh>
        {SUBS.map(s => {
          const m = shownMass(s), h = fillH(s, m), b = BOT[s]
          return <group key={s} position={bottleAt(s)}>
            <WeighBottle r={b.r} h={b.h} lid={false}>
              {s === 'al' && m > 0.5 && <group position-y={0.002}><Granules n={Math.round(60 * m / 27)} spread={b.r - 0.007} size={0.0062} /></group>}
              {s === 'water' && h > 0.001 && <mesh position-y={0.002 + h / 2} renderOrder={5}><cylinderGeometry args={[b.r - 0.002, b.r - 0.002, h, 32]} /><LiquidMat look={LOOK.water} /></mesh>}
              {(s === 'nacl' || s === 'glucose') && h > 0.001 && <group position-y={0.002}>
                <mesh position-y={h / 2}><cylinderGeometry args={[b.r - 0.0022, b.r - 0.0022, h, 32]} /><meshStandardMaterial color={s === 'nacl' ? '#f2f2ee' : '#f4f1e6'} roughness={0.95} /></mesh>
                <group position-y={h}><Pile r={(b.r - 0.003) * 0.9} color={s === 'nacl' ? '#f2f2ee' : '#f4f1e6'} /></group>
              </group>}
            </WeighBottle>
          </group>
        })}
      </Place>}
      lesson={<LessonBlock no="2" title="一摩尔有多重" concept="称出质量，就知道有多少摩尔" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>单位物质的量的物质所具有的质量叫做摩尔质量，符号 M，常用单位 g/mol。以 g/mol 为单位时，摩尔质量在数值上等于该粒子的相对原子质量或相对分子质量。</p>
          <p className="mt-2 font-formula text-[16px]">n = m / M</p>
          <p className="mt-2">M(Al) = 27 g/mol，M(H₂O) = 18 g/mol，M(NaCl) = 58.5 g/mol，M(C₆H₁₂O₆) = 180 g/mol。</p>
          <p className="mt-3 text-[13.5px] text-white/65">称量瓶里的量按大致的堆积情况画，只表示多少，不按比例。</p>
        </>} />}
      finale={T.finale && <Fin tag="四件事都做完了" big="质量除以摩尔质量就是物质的量">一样都是 27 g：铝 1.00 mol、水 1.50 mol、氯化钠 0.462 mol、葡萄糖 0.150 mol。摩尔质量小的，粒子多。</Fin>}
      panel={
        <Panel className="px-4 py-4">
          <div className="text-center">
            <div className="font-formula text-[18px] italic text-white/65">n = m / M</div>
            <div className="mt-1 text-[44px] leading-none font-bold tracking-tight tabular-nums">{cur.m > 0 && !busy ? fix(cur.n) : '—'}<span className="ml-1 text-[15px] font-medium text-white/55">mol</span></div>
            <div className="mt-1 text-[13px] text-white/55">{cur.m > 0 && !busy ? `${sci(cur.N)} 个 ${SUBST[onPan === 'paper' && paper ? paper.s : sub].unit}` : ' '}</div>
          </div>
          <h2 className="mt-4 text-[12.5px] text-white/55">关键参数</h2>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <ParamTile symbol="m" value={cur.m > 0 ? cur.m.toFixed(2) : '—'} unit="g · 天平示数" />
            <ParamTile symbol="M" value={String(molarMass(SUBST[onPan === 'paper' && paper ? paper.s : sub].f))} unit={`g/mol · ${SUBST[onPan === 'paper' && paper ? paper.s : sub].formula}`} />
          </div>
          <h2 className="mt-4 text-[12.5px] text-white/55">数据表</h2>
          <Table head={['物质', 'M', '1 mol 的质量', '27 g 是']} hi={same ? [[1, 3]] : []}
            rows={SUBS.map(s => [SUBST[s].name, `${molarMass(SUBST[s].f)}`, got.includes(s) ? `${molarMass(SUBST[s].f).toFixed(2)} g` : '—', same ? `${fix(weigh(s, 27).n)} mol` : '—'])} />
        </Panel>
      }
      actions={<>
        <LabButton primary={next === 'one'} pulse={next === 'one'} onClick={weighOne} disabled={busy || !!(task && task.id !== 'one') || got.includes(sub)}>称出 1 mol</LabButton>
        <LabButton primary={next === 'set'} pulse={next === 'set'} onClick={weighSet} disabled={busy || !(task && (task.id === 'nacl' || task.id === 'glu')) || sub !== setSub0}>称 {setMassOf.toFixed(2)} g</LabButton>
        <LabButton primary={next === 'same'} pulse={next === 'same'} onClick={weighSame} disabled={busy || task?.id !== 'same'}>都称 27 g</LabButton>
      </>}
      extras={
        <Control label="物质">
          <Segmented label="物质" pulse={next === 'sub'} want={want} value={sub} disabled={busy} onChange={k => { setSub(k); if (onPan && onPan !== 'paper') setOnPan(null) }} options={SUBS.map(s => ({ value: s, label: SUBST[s].name }))} />
        </Control>
      }
    />
  )
}
