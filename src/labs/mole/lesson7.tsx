// 物质的量和溶液配制 · 第 7 课 浓的配成稀的：先在化验台上用 1.00 mol/L 的溶液配 100 mL 0.50 mol/L，
// 再到配液间，把浓配罐里 100 L 1.54 mol/L 的浓配液打进稀配罐，加注射用水到 1000 L，正好是一罐生理盐水。
// 稀配罐朝镜头剖开，液位计上读体积；罐上的“溶质 154 mol”始终不变，浓度随液位下降。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useEffect, useState } from 'react'
import { Control, Glass as Panel, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { FLASK, LOOK, MeasCyl, PROFILES, ReagentBottle, VolFlask, WashBottle, cylAt, levelFor } from './gear'
import { CONC, DIL, TANK_DEFAULT, tankLevel } from './plant'
import { LESSONS, goLesson } from './lessons'
import { Fin, ease, lerp, seg, useRun } from './parts'
import { BENCH_DIL, TANK, bottles, diluteVolume, fix, tankState } from './physics'
import { BENCH_Z, ST, TOP, W, Place, type V3 } from './world'

const X = ST.prep.x + 1.15, Y = TOP, Z = BENCH_Z
const BOT: V3 = [X - 0.2, Y, Z - 0.03], CYL: V3 = [X - 0.06, Y, Z + 0.03], FL: V3 = [X + 0.09, Y, Z], WASH: V3 = [X + 0.22, Y, Z - 0.1]
const V1 = diluteVolume(BENCH_DIL.c1, BENCH_DIL.c2, BENCH_DIL.V2)
type Ans = 'add' | 'to'
const TASKS: Task[] = [
  { id: 'bench', text: '算出配 100 mL 0.50 mol/L 要取 1.00 mol/L 的溶液多少毫升（50.0 mL），量取、定容', note: '1.00 mol/L × 50.0 mL = 0.50 mol/L × 100 mL' },
  { id: 'pump', text: '到配液间：把 100 L 浓配液打进稀配罐', note: '浓配液 1.54 mol/L × 100 L：溶质 154 mol' },
  { id: 'water', text: '加水到 1000 L，读出浓度 0.154 mol/L；溶质还是 154 mol', note: '溶质没变，体积变成 10 倍，浓度变成十分之一' },
  { id: 'ask', text: '回答：是“加 900 L 水”还是“加水到 1000 L”', note: '稀释看的是稀释后溶液的体积：加水到 1000 L' },
]

export default function Lesson7() {
  const T = useTasks('gewu:mole:7', TASKS)
  // 场景状态不存，进页面时把本课进度一起清掉，任务勾和画面才对得上
  useEffect(() => { T.reset() }, [])   // eslint-disable-line react-hooks/exhaustive-deps
  const [stage, setStage] = useState(0)            // 0 化验台；1 量取定容完；2 打完料；3 加完水
  const [ans, setAns] = useState<Ans | null>(null)
  const [act, setAct] = useState(0)
  const run = useRun(4, () => { setStage(act); if (act === 1) T.check(id => id === 'bench'); if (act === 2) T.check(id => id === 'pump'); if (act === 3) T.check(id => id === 'water') })
  const resetAll = () => { setStage(0); setAns(null); setAct(0); run.snap(0); T.reset() }
  const busy = run.busy, k = busy ? run.k : 1
  const task = T.current
  const go = (a: number) => { setAct(a); run.run(a === 1 ? 5.4 : a === 2 ? 4.6 : 6) }
  const pick = (v: Ans) => { setAns(v); if (v === 'to') T.check(id => id === 'ask') }

  type Next = 'bench' | 'pump' | 'water' | 'ans' | null
  const { hint, next }: { hint: string; next: Next } = (() => {
    if (!task) return { hint: '稀释前后，溶质的物质的量不变。', next: null }
    if (busy) return { hint: act === 1 ? '量取 50.0 mL，转移，加水定容…' : act === 2 ? '泵把浓配液打进稀配罐…' : '注射用水流进稀配罐…', next: null }
    if (task.id === 'bench') return { hint: '量取 50.0 mL 的 1.00 mol/L 溶液，转进容量瓶定容到 100 mL', next: 'bench' }
    if (task.id === 'pump') return { hint: '到配液间：把浓配罐里的 100 L 浓配液打进稀配罐', next: 'pump' }
    if (task.id === 'water') return { hint: '开注射用水，加水到 1000 L', next: 'water' }
    if (ans === 'add') return { hint: '再想想：水和溶液混合后的体积不一定正好相加。选“加水到 1000 L”', next: 'ans' }
    return { hint: '稀释是“加 900 L 水”还是“加水到 1000 L”？选一个', next: 'ans' }
  })()

  // ---------- 化验台 ----------
  const a1 = act === 1 && busy
  const cylV = a1 ? (k < 0.35 ? V1 * ease(seg(k, 0.05, 0.3)) : V1 * (1 - ease(seg(k, 0.42, 0.6)))) : 0
  const cl = a1 ? ease(seg(k, 0.33, 0.4)) * (1 - ease(seg(k, 0.6, 0.66))) : 0, ctilt = a1 ? -1.95 * ease(seg(k, 0.36, 0.44)) * (1 - ease(seg(k, 0.58, 0.64))) : 0
  const cMouth: V3 = [FL[0] - 0.012, Y + FLASK.top + 0.025, FL[2]]
  const CT = 0.216, cylPos: V3 = [lerp(CYL[0], cMouth[0], cl), lerp(CYL[1] + CT, cMouth[1], cl), lerp(CYL[2], cMouth[2], cl)]
  const fLevel = a1 ? (k < 0.42 ? 0 : k < 0.62 ? levelFor(PROFILES.flask, FLASK.mark, 0.5 * ease(seg(k, 0.42, 0.6))) : lerp(levelFor(PROFILES.flask, FLASK.mark, 0.5), FLASK.mark, ease(seg(k, 0.68, 0.95)))) : stage >= 1 ? FLASK.mark : 0
  const pourBot = a1 && k < 0.33, bl = pourBot ? ease(seg(k, 0, 0.06)) * (1 - ease(seg(k, 0.28, 0.33))) : 0
  const bMouth: V3 = [CYL[0] - 0.02, Y + 0.3, CYL[2]]
  const botPos: V3 = [lerp(BOT[0], bMouth[0], bl), lerp(BOT[1] + 0.17, bMouth[1], bl), lerp(BOT[2], bMouth[2], bl)]
  const wl = a1 ? ease(seg(k, 0.64, 0.7)) * (1 - ease(seg(k, 0.94, 1))) : 0
  const washPos: V3 = [lerp(WASH[0], FL[0] + 0.19, wl), lerp(WASH[1], Y + FLASK.top + 0.025 - 0.056, wl), lerp(WASH[2], FL[2], wl)]

  // ---------- 配液间 ----------
  const a2 = act === 2 && busy, a3 = act === 3 && busy
  const conc = a2 ? TANK.V1 * (1 - ease(seg(k, 0.1, 0.9))) : stage >= 2 ? 0 : TANK.V1
  const dil = a2 ? TANK.V1 * ease(seg(k, 0.1, 0.9)) : a3 ? lerp(TANK.V1, TANK.V2, ease(seg(k, 0.08, 0.92))) : stage >= 3 ? TANK.V2 : stage >= 2 ? TANK.V1 : 0
  const tank = { ...TANK_DEFAULT, conc, dil, spin: a3 || stage >= 3 ? 1 : 0, flow: a2 ? 1 : 0, water: a3 && k < 0.93 ? 1 : 0 }
  const S = tankState(Math.max(dil, 0.0001))
  const inTank = stage >= 1
  const dTop = DIL.leg + 0.05 + tankLevel(DIL, dil)

  const labels: Label[] = inTank ? [
    { id: 'conc', at: W(ST.conc.x, CONC.leg + 0.05 + CONC.h + CONC.r * 0.42 + 0.55, ST.conc.z), ax: 0.5, className: 'scene-tag -translate-y-full', children: <><small>浓配罐</small>{Math.round(conc)} L · 1.54 mol/L</> },
    ...(dil > 1 ? [{ id: 'dil', at: W(ST.dil.x - 0.3, dTop, ST.dil.z + 0.4), ax: 1, className: 'scene-tag key -translate-y-1/2', children: <><small>稀配罐 {Math.round(dil)} L</small>{fix(S.c)} mol/L</> }] : []),
    ...(dil > 1 ? [{ id: 'sol', at: W(ST.dil.x - 0.3, DIL.leg + 0.2, ST.dil.z + 0.4), ax: 1, className: 'scene-tag', children: <><small>溶质</small>{Math.round(S.n)} mol</> }] : []),
    ...(stage >= 3 ? [{ id: 'bt', at: W(ST.dil.x, 0.12, ST.dil.z + 0.9), ax: 0.5, className: 'scene-tag', children: <><small>可灌装</small>{bottles(TANK.V2, TANK.per)} 瓶 × 500 mL</> }] : []),
    { id: 'gauge', at: W(ST.dil.x - DIL.r * 0.72 - 0.08, DIL.leg + 0.05 + DIL.h, ST.dil.z + DIL.r * 0.72), ax: 1, name: true, className: 'scene-name', children: '液位计' },
    { id: 'wfi', at: W(ST.dil.x + 0.35, 2.62, ST.dil.z - 0.15), name: true, className: 'scene-name', children: '注射用水阀' },
  ] : [
    { id: 'cyl', at: W(CYL[0] + 0.02, Y + cylAt(50, Math.max(cylV, 0.5)), CYL[2]), className: 'scene-tag -translate-y-1/2', style: { opacity: cl > 0.05 ? 0 : 1 }, children: <><small>量筒</small>{cylV.toFixed(1)} mL</> },
    { id: 'fl', at: W(FL[0] + 0.035, Y + 0.06, FL[2]), className: 'scene-tag -translate-y-1/2', children: <><small>容量瓶</small>{stage >= 1 ? '100 mL · 0.50 mol/L' : '100 mL'}</> },
    { id: 'rb', at: W(BOT[0], Y + 0.2, BOT[2]), ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '1.00 mol/L NaCl 溶液' },
  ]
  return (
    <LabShell title="物质的量和溶液配制" lessons={LESSONS} current="7" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['7'], VOICE)} actionsLabel={inTank ? '配液间' : '化验台'}
      stage={<Place at={inTank ? 'l7tank' : 'l7'} labels={labels} tank={tank}>
        <group position={botPos} rotation-z={pourBot ? -1.9 * ease(seg(k, 0.05, 0.1)) * (1 - ease(seg(k, 0.25, 0.3))) : 0}><group position-y={-0.17}><ReagentBottle text="NaCl" sub="1.00 mol/L" band="#0b8277" level={0.08} plug={!pourBot} /></group></group>
        {pourBot && k > 0.1 && k < 0.25 && <mesh position={[bMouth[0] + 0.004, (bMouth[1] + Y + cylAt(50, cylV)) / 2, CYL[2]]}><cylinderGeometry args={[0.0018, 0.0022, bMouth[1] - Y - cylAt(50, cylV), 8]} /><meshPhysicalMaterial color={LOOK.salt.color} transparent opacity={0.6} depthWrite={false} /></mesh>}
        <group position={cylPos} rotation-z={ctilt}><group position-y={-CT}><MeasCyl size={50} mL={ctilt < -0.4 ? 0 : cylV} /></group></group>
        {a1 && ctilt < -1.6 && <mesh position={[cMouth[0] + 0.006, (cMouth[1] + Y + fLevel) / 2, FL[2]]}><cylinderGeometry args={[0.0016, 0.002, cMouth[1] - Y - fLevel, 8]} /><meshPhysicalMaterial color={LOOK.salt.color} transparent opacity={0.6} depthWrite={false} /></mesh>}
        <group position={FL}><VolFlask level={fLevel} stopper={stage >= 1} /></group>
        <group position={washPos} rotation-z={0.9 * wl}><group scale-x={-1}><WashBottle /></group></group>
        {a1 && wl > 0.9 && <mesh position={[FL[0], (Y + FLASK.top + 0.025 + Y + fLevel) / 2, FL[2]]}><cylinderGeometry args={[0.0011, 0.0014, FLASK.top + 0.025 - fLevel, 6]} /><meshPhysicalMaterial color="#d8eef6" transparent opacity={0.6} depthWrite={false} /></mesh>}
      </Place>}
      lesson={<LessonBlock no="7" title="浓的配成稀的" concept="稀释前后，溶质的物质的量不变" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>溶液稀释时只加了水，溶质的物质的量不变：</p>
          <p className="mt-2 font-formula text-[16px]">c(浓) · V(浓) = c(稀) · V(稀)</p>
          <p className="mt-2">V(稀) 是稀释后溶液的体积，是“加水到”多少，不是“加了”多少水。</p>
          <p className="mt-3 text-[13.5px] text-white/65">浓配液 1.54 mol/L 是为了稀释 10 倍后正好是生理盐水而设的数，不代表真实的工艺参数。真实生产在浓配、稀配之间还有吸附、过滤、调 pH，灌装后还要灭菌，这里只留“稀释”这一件事。</p>
        </>} />}
      finale={T.finale && <Fin tag="四件事都做完了" big="稀释只加水，溶质的物质的量不变">1.54 mol/L × 100 L = 0.154 mol/L × 1000 L = 154 mol。一罐 1000 L 生理盐水含氯化钠 {tankState(TANK.V2).kg.toFixed(1)} kg，正好灌 {bottles(TANK.V2, TANK.per)} 瓶。</Fin>}
      panel={
        <Panel className="px-4 py-4">
          <div className="text-center">
            <div className="font-formula text-[17px] italic text-white/65">c(浓)·V(浓) = c(稀)·V(稀)</div>
            <div className="mt-2 text-[15px] tabular-nums text-white/85">{inTank ? <>1.54 × 100 L = {fix(S.c)} × {Math.round(Math.max(dil, TANK.V1))} L</> : <>1.00 × {V1.toFixed(1)} mL = 0.50 × 100 mL</>}</div>
            <div className="mt-2 text-[44px] leading-none font-bold tracking-tight tabular-nums">{inTank ? (dil > 1 ? fix(S.c) : '—') : stage >= 1 || (a1 && k > 0.95) ? BENCH_DIL.c2.toFixed(2) : '—'}<span className="ml-1 text-[15px] font-medium text-white/55">mol/L</span></div>
          </div>
          <h2 className="mt-4 text-[12.5px] text-white/55">关键参数</h2>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {inTank ? <>
              <ParamTile symbol={<>c(浓)</>} value="1.54" unit="mol/L · 浓配液" />
              <ParamTile symbol={<>V(稀)</>} value={String(Math.round(dil))} unit="L · 液位计" />
              <ParamTile symbol="n" value={dil > 1 ? String(Math.round(S.n)) : '—'} unit="mol · 溶质" />
              <ParamTile symbol="m" value={dil > 1 ? S.kg.toFixed(1) : '—'} unit="kg · 氯化钠" />
            </> : <>
              <ParamTile symbol={<>c(浓)</>} value={BENCH_DIL.c1.toFixed(2)} unit="mol/L" />
              <ParamTile symbol={<>V(浓)</>} value={V1.toFixed(1)} unit="mL · 要量取" />
              <ParamTile symbol={<>c(稀)</>} value={BENCH_DIL.c2.toFixed(2)} unit="mol/L" />
              <ParamTile symbol={<>V(稀)</>} value={String(BENCH_DIL.V2)} unit="mL · 容量瓶" />
            </>}
          </div>
        </Panel>
      }
      actions={<>
        <LabButton primary={next === 'bench'} pulse={next === 'bench'} onClick={() => go(1)} disabled={busy || stage >= 1}>量取并定容</LabButton>
        <LabButton primary={next === 'pump'} pulse={next === 'pump'} onClick={() => go(2)} disabled={busy || stage !== 1}>打入稀配罐</LabButton>
        <LabButton primary={next === 'water'} pulse={next === 'water'} onClick={() => go(3)} disabled={busy || stage !== 2}>加水到 1000 L</LabButton>
      </>}
      extras={
        <Control label="稀释怎么说">
          <Segmented<Ans | 'none'> label="稀释怎么说" pulse={next === 'ans'} want={next === 'ans' ? 'to' : null} value={ans ?? 'none'} disabled={busy || stage < 3} onChange={v => v !== 'none' && pick(v)} options={[{ value: 'add', label: '加 900 L 水' }, { value: 'to', label: '加水到 1000 L' }]} />
        </Control>
      }
    />
  )
}
