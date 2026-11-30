// 氧化还原反应 · 第 6 课 得失电子要相等：废液回收站。左边是剖开的置换槽（铁粉料斗、螺旋加料器、搅拌），右边是剖开的再生塔和氯气钢瓶间，
// 一条管廊把蚀刻机、置换槽、再生塔连成一圈。先只按铜的量投 56.0 g 铁粉，看铜出不全；改投 67.2 g；再给再生塔通氯气，每一步对一次电子账。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useMemo, useState } from 'react'
import { Control, Glass as Panel, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { LESSONS, goLesson } from './lessons'
import { mixHex, seg, useRun, SOL } from './parts'
import { DOSES, WASTE, chlorineFor, fix, ironDose, type Dose } from './physics'
import { CYL, TANK, TOWER } from './plant'
import { Place, type SpotKey } from './world'
import { u, type V3 } from './units'

const CL = chlorineFor(ironDose(WASTE.fe3, WASTE.cu2, DOSES.b, WASTE.fe2).fe2)
const TASKS: Task[] = [
  { id: 'a', text: '读出废液的成分，先投 56.0 g 铁粉（只按铜算的量），对电子账', note: '铁粉先被 Fe³⁺ 用掉 0.20 mol，铜只出来 51.2 g，还剩 Cu²⁺ 0.20 mol' },
  { id: 'b', text: '改投 67.2 g：铜全部析出，对电子账', note: '铁失 2.40 mol 电子 = Fe³⁺ 得 0.40 mol + Cu²⁺ 得 2.00 mol' },
  { id: 'cl', text: `给再生塔通氯气，把 Fe²⁺ 全部变回 Fe³⁺，对电子账`, note: `通入氯气 ${fix(CL.n)} mol（${fix(CL.v, 1)} L）：Fe²⁺ 失 ${fix(CL.eLost)} mol = Cl₂ 得 ${fix(CL.eGain)} mol` },
]
const DOSE_OPT: { value: Dose; label: string }[] = [{ value: 'a', label: '投 56.0 g' }, { value: 'b', label: '投 67.2 g' }]
/** 槽里溶液的颜色：浅绿（Fe²⁺）里掺着蓝（Cu²⁺）和棕黄（Fe³⁺） */
const liquidOf = (fe3: number, cu2: number) => mixHex(mixHex(SOL.fe2, '#2f86c4', Math.min(1, cu2 / WASTE.cu2) * 0.75), SOL.fe3, Math.min(1, fe3 / WASTE.fe3) * 0.45)

export default function Lesson6() {
  const [dose, setDose] = useState<Dose>('a')
  const [fed, setFed] = useState<Record<Dose, boolean>>({ a: false, b: false })
  const [gas, setGas] = useState(false)
  const [books, setBooks] = useState<('a' | 'b' | 'cl')[]>([])
  const T = useTasks('gewu:redox:6', TASKS)
  const feed = useRun(6.5, () => setFed(f => ({ ...f, [dose]: true })))
  const chlor = useRun(7, () => setGas(true))
  const busy = feed.busy || chlor.busy
  const step: 'a' | 'b' | 'cl' = gas || chlor.busy ? 'cl' : dose
  const ledger = () => { const b = [...books, step]; setBooks(b); T.check(id => b.includes(id as 'a' | 'b' | 'cl')) }
  const resetAll = () => { feed.snap(0); chlor.snap(0); setDose('a'); setFed({ a: false, b: false }); setGas(false); setBooks([]); T.reset() }

  // 此刻槽里的情况：投了多少铁，就按 ironDose 算到哪一步（Fe³⁺ 先反应，用完了才换铜）
  const fk = feed.busy ? seg(feed.t, 0.6, 6.0) : fed[dose] ? 1 : 0
  const st = ironDose(WASTE.fe3, WASTE.cu2, DOSES[dose] * fk, WASTE.fe2)
  const full = ironDose(WASTE.fe3, WASTE.cu2, DOSES[dose], WASTE.fe2)
  const ck = chlor.busy ? seg(chlor.t, 0.5, 6.6) : gas ? 1 : 0
  const fe2Regen = ironDose(WASTE.fe3, WASTE.cu2, DOSES.b, WASTE.fe2).fe2
  const cl = chlorineFor(fe2Regen * ck)
  const show = step === 'cl' ? { fe3: fe2Regen * ck, fe2: fe2Regen * (1 - ck), cu2: 0 } : { fe3: st.fe3Left, fe2: st.fe2, cu2: st.cu2Left }

  const task = T.current
  const { hint, next }: { hint: string; next: 'feed' | 'cl' | 'book' | 'dose' | null } = !task ? { hint: '还原剂失去的电子，一定等于氧化剂得到的电子。几种氧化剂在一起，氧化性强的先反应。', next: null }
    : feed.busy ? { hint: st.fe3Left > 1e-6 ? '铁粉进槽：溶液里的棕黄色先褪掉…' : '棕黄褪尽了，铁才开始换出红色的铜…', next: null }
    : chlor.busy ? { hint: '氯气从塔底进，氯化亚铁溶液从塔顶淋下来…', next: null }
    : task.id === 'a' ? (!fed.a ? { hint: '先只按铜的量，投 56.0 g 铁粉', next: 'feed' } : { hint: '铁粉用完了，溶液还带蓝色。对电子账', next: 'book' })
    : task.id === 'b' ? (dose !== 'b' ? { hint: '铜没出全。改投 67.2 g', next: 'dose' } : !fed.b ? { hint: '投 67.2 g 铁粉', next: 'feed' } : { hint: '蓝色褪尽，铜全部析出。对电子账', next: 'book' })
    : !gas ? { hint: '把氯化亚铁溶液送进再生塔，通氯气', next: 'cl' } : { hint: '塔里的溶液变回了棕黄色。对电子账', next: 'book' }

  const at: SpotKey = !task ? 'l6w' : step === 'cl' ? 'l6t' : 'l6'
  const want = useMemo(() => ({
    tank: { liquid: step === 'cl' ? SOL.fe2 : liquidOf(show.fe3, show.cu2), copper: step === 'cl' ? 0 : Math.min(1, st.cu / WASTE.cu2), stir: feed.busy || step !== 'cl', feed: feed.busy && feed.t > 0.4 && feed.t < 6.0, basket: step === 'cl' ? 1 : 0 },
    tower: { k: step === 'cl' ? ck : 0, gas: chlor.busy },
    flow: chlor.busy ? 0.7 : 0,
    pipes: { fe2: fed.b ? SOL.fe2 : '#9aa3a6', fe3: gas ? SOL.fe3 : '#9aa3a6' },
  }), [step, show.fe3, show.cu2, st.cu, feed.busy, feed.t, ck, chlor.busy, fed.b, gas])   // eslint-disable-line react-hooks/exhaustive-deps

  const labels: Label[] = [
    { id: 'tank', at: [TANK.x - TANK.s / 2 + u(0.2), TANK.base + TANK.h + u(0.9), TANK.z], ax: 0, className: 'scene-tag -translate-y-full', children: <><small>投入铁粉</small>{step === 'cl' ? fix(DOSES.b, 1) : fix(DOSES[dose] * fk, 1)} g</> },
    ...(step !== 'cl' && st.cu > 0.005 ? [{ id: 'cu', at: [TANK.x + u(0.6), TANK.base + u(0.45), TANK.z + TANK.s / 2] as V3, ax: 0.5, className: 'scene-tag key', children: <><small>析出铜</small>{fix(st.mCu, 1)} g</> }] : []),
    ...(step === 'cl' ? [
      { id: 'fl', at: [TOWER.x + u(1.6), u(1.3), TOWER.z + u(0.9)] as V3, ax: 0, className: 'scene-tag key -translate-y-full', children: <><small>通入氯气</small>{fix(cl.v, 1)} L</> },
      { id: 'cyl', at: [CYL.x, u(3.2), CYL.z] as V3, ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '氯气钢瓶' },
    ] : []),
    { id: 'n1', at: [TANK.x + TANK.s / 2 + u(0.75), u(2.4), TANK.z - u(0.4)], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '铁粉料斗' },
    { id: 'n2', at: [TOWER.x, TOWER.skirt + TOWER.h + u(1.2), TOWER.z], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '再生塔' },
  ]
  const Bar = ({ name, n, color }: { name: string; n: number; color: string }) => <div className="flex items-center gap-2">
    <span className="w-12 text-[14px] font-semibold">{name}</span>
    <div className="h-3 flex-1 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full transition-[width] duration-150" style={{ width: `${Math.min(100, n / 4 * 100)}%`, background: color }} /></div>
    <span className="w-16 text-right text-[14px] tabular-nums">{fix(n)} mol</span>
  </div>
  const bookOf = (k: 'a' | 'b' | 'cl') => {
    if (k === 'cl') return { lose: `Fe²⁺ 失 ${fix(CL.eLost)}`, gain: `Cl₂ 得 ${fix(CL.n)} × 2 = ${fix(CL.eGain)}`, a: CL.eLost, b: CL.eGain }
    const d = ironDose(WASTE.fe3, WASTE.cu2, DOSES[k], WASTE.fe2)
    return { lose: `Fe 失 ${fix(d.nFe)} × 2 = ${fix(d.eLost)}`, gain: `Fe³⁺ 得 ${fix(d.eGainFe3)}，Cu²⁺ 得 ${fix(d.eGainCu)}`, a: d.eLost, b: d.eGainFe3 + d.eGainCu }
  }
  const cur = bookOf(step)

  return (
    <LabShell title="氧化还原反应" lessons={LESSONS} current="6" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['6'], VOICE)} actionsLabel="回收站"
      stage={<Place at={at} labels={labels} want={want} />}
      lesson={<LessonBlock no="6" title="得失电子要相等" concept="失去的电子数，等于得到的电子数" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>氧化还原反应中，还原剂失去的电子总数等于氧化剂得到的电子总数。一种还原剂遇到几种氧化剂，氧化性强的先反应。</p>
          <ul className="mt-3 flex flex-col gap-1.5 text-[14px] text-white/80">
            <li>废液：Fe³⁺ 0.40 mol、Fe²⁺ 2.00 mol、Cu²⁺ 1.00 mol（2.40 mol FeCl₃ 蚀掉 1.00 mol 铜后剩下的）</li>
            <li>氧化性 Fe³⁺ &gt; Cu²⁺：铁先和 Fe³⁺ 反应，2Fe³⁺ + Fe = 3Fe²⁺，用掉铁 0.20 mol；再 Cu²⁺ + Fe = Fe²⁺ + Cu</li>
            <li>投 67.2 g（1.20 mol）铁：铁失 2.40 mol 电子，Fe³⁺ 得 0.40 mol、Cu²⁺ 得 2.00 mol</li>
            <li>2Fe²⁺ + Cl₂ = 2Fe³⁺ + 2Cl⁻：3.60 mol Fe²⁺ 要氯气 1.80 mol，标准状况下 40.3 L、127.8 g</li>
            <li>再生出 FeCl₃ 3.60 mol，比开始时多 1.20 mol，就是投进去的铁</li>
          </ul>
          <p className="mt-3 text-[13.5px] text-white/65">废液的量按摩尔给，是一份小样的尺度，不是整槽的真实产量；槽和塔画成工厂的大小。</p>
        </>} />}
      finale={T.finale && <div>
        <p className="text-[17px] leading-snug font-bold">还原剂失去的电子，一定等于氧化剂得到的电子</p>
        <p className="mt-1 text-[14px] leading-relaxed text-white/70">几种氧化剂在一起，氧化性强的先反应：铁先还原 Fe³⁺，再换出铜。一圈下来，蚀刻液变回氯化铁，回到蚀刻机。</p>
      </div>}
      panel={
        <Panel className="px-4 py-4">
          <div className="text-[13px] text-white/60">{step === 'cl' ? '再生塔里的溶液' : '置换槽里的溶液'}</div>
          <div className="mt-2 flex flex-col gap-2">
            <Bar name="Fe³⁺" n={show.fe3} color="#d49a2a" />
            <Bar name="Cu²⁺" n={show.cu2} color="#3f8fd6" />
            <Bar name="Fe²⁺" n={show.fe2} color="#8fc28a" />
          </div>
          {step !== 'cl' && <p className="mt-2 text-[13px] text-white/60 tabular-nums">已投铁 {fix(st.nFe)} mol：还原 Fe³⁺ 用 {fix(st.step1)} mol，换铜用 {fix(st.step2)} mol</p>}
          <h2 className="mt-4 text-[12.5px] text-white/55">电子账（mol）</h2>
          {books.includes(step) ? <div className="mt-1.5 grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-center">
            <div className="rounded-xl bg-white/8 px-2 py-2"><div className="text-[12.5px] text-white/55">失电子</div><div className="text-[24px] font-bold tabular-nums">{fix(cur.a)}</div><div className="text-[12px] text-white/60">{cur.lose}</div></div>
            <div className="text-[26px] font-bold text-[#35c7b3]">=</div>
            <div className="rounded-xl bg-white/8 px-2 py-2"><div className="text-[12.5px] text-white/55">得电子</div><div className="text-[24px] font-bold tabular-nums">{fix(cur.b)}</div><div className="text-[12px] text-white/60">{cur.gain}</div></div>
          </div> : <div className="mt-1.5 rounded-lg bg-white/8 px-3 py-2 text-[14px] text-white/55">{(step === 'cl' ? gas : fed[dose]) ? '按“对电子账”' : '还没投料'}</div>}
          {step !== 'cl' && fed[dose] && <p className="mt-3 text-[14px] leading-relaxed text-white/80">{dose === 'a' ? `铁粉用完了：铜只出来 ${fix(full.mCu, 1)} g，还剩 Cu²⁺ ${fix(full.cu2Left)} mol。` : `铜全部析出 ${fix(full.mCu, 1)} g，溶液里 Fe²⁺ ${fix(full.fe2)} mol。`}</p>}
          {gas && <p className="mt-3 text-[14px] leading-relaxed text-white/80">通入氯气 {fix(CL.n)} mol，标准状况下 {fix(CL.v, 1)} L、{fix(CL.m, 1)} g。再生出的 FeCl₃ {fix(fe2Regen)} mol，比开始时多 {fix(fe2Regen - WASTE.fecl3Start)} mol。</p>}
        </Panel>
      }
      actions={<>
        <LabButton primary={next === 'feed'} pulse={next === 'feed'} onClick={() => feed.run()} disabled={busy || fed[dose] || gas}>投铁粉</LabButton>
        <LabButton primary={next === 'cl'} pulse={next === 'cl'} onClick={() => chlor.run()} disabled={busy || !fed.b || gas || !books.includes('b')}>通氯气</LabButton>
        <LabButton primary={next === 'book'} pulse={next === 'book'} onClick={ledger} disabled={busy || books.includes(step) || !(step === 'cl' ? gas : fed[dose])}>对电子账</LabButton>
      </>}
      extras={
        <Control label="投料">
          <Segmented label="投料" pulse={next === 'dose'} want={next === 'dose' ? 'b' : null} value={dose} disabled={busy || gas} onChange={v => setDose(v as Dose)} options={DOSE_OPT} />
        </Control>
      }
    />
  )
}
