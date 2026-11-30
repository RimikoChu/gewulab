// 化学反应与热能 · 第 7 课 一次点火放多少热：试车台远景。加注 100 kg 液氢和算好的液氧，点火，结算生成的水和放出的热；
// 再把液氧改成 640 kg 点一次：氧气不足，按氧气算，火焰熄得早，剩下氢气。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useEffect, useState } from 'react'
import { Control, Glass as Panel, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { LESSONS, goLesson } from './lessons'
import { ease, seg, useRun } from './parts'
import { FIRE, IGNITE_DH, ignite, o2Need, round, sci, signed, waterHeated } from './physics'
import { BUNKER, STAND, TANK, TRENCH } from './layout'
import { LIVE, resetLive } from './live'
import { Place } from './world'

type O2 = '800' | '640'
const TASKS: Task[] = [
  { id: 'fill', text: '加注 100 kg 液氢，算出恰好完全反应要 800 kg 液氧', note: '氢气 5.00×10⁴ mol，按 2∶1 要氧气 2.50×10⁴ mol，就是 800 kg' },
  { id: 'fire', text: '点火，结算：生成水 900 kg，放热 1.21×10⁷ kJ', note: '5.00×10⁴ ÷ 2 × 483.6 = 1.21×10⁷ kJ；生成水 900 kg' },
  { id: 'boil', text: '把这些热换成“能烧开多少水”（约 36 t）', note: '1.21×10⁷ kJ ÷ (4.18 × 80) ≈ 3.62×10⁴ kg：约 36 t 水从 20 ℃ 烧到 100 ℃' },
  { id: 'lean', text: '把液氧改成 640 kg 再点一次：按谁算，放热多少，剩下什么', note: '氧气只有 2.00×10⁴ mol，不足，按氧气算：放热 9.67×10⁶ kJ，剩下氢气 20 kg' },
]
const BURN = 6.5

export default function Lesson7() {
  const [o2, setO2] = useState<O2>('800')
  const [st, setSt] = useState<Record<O2, number>>({ '800': 0, '640': 0 })   // 0 没加注，1 加注好了，2 烧完了，3 结算了，4 换算成了水
  const T = useTasks('gewu:enthalpy:7', TASKS)
  const s = st[o2], mO2 = +o2, r = ignite(FIRE.h2, mO2)
  const set = (v: number) => setSt(x => ({ ...x, [o2]: v }))
  const fill = useRun(4, () => { set(1); if (o2 === '800') T.check(id => id === 'fill') })
  const burn = useRun(BURN, () => set(2))
  const busy = fill.busy || burn.busy
  const settle = () => {
    if (busy) return
    if (s === 2) { set(3); T.check(id => (id === 'fire' && o2 === '800') || (id === 'lean' && o2 === '640')) }
    else if (s === 3 && o2 === '800') { set(4); T.check(id => id === 'boil') }
  }
  const resetAll = () => { fill.snap(0); burn.snap(0); setO2('800'); setSt({ '800': 0, '640': 0 }); T.reset() }

  // 燃烧进度：氧气不足时按比例提前熄火
  const frac = r.burntH2 / r.nH2                                  // 能烧掉的氢气占多少
  const tEnd = 0.6 + (BURN - 1.4) * frac
  const kb = burn.busy ? seg(burn.t, 0.6, tEnd) : s >= 2 ? 1 : 0
  const firing = burn.busy && burn.t > 0.5 && burn.t < tEnd
  const fk = fill.busy ? ease(fill.k) : s >= 1 ? 1 : 0
  useEffect(() => { resetLive(); return () => resetLive() }, [])
  useEffect(() => {
    LIVE.fire = firing ? Math.min(1, (burn.t - 0.5) / 0.4) : 0
    LIVE.steam = firing ? 1 : burn.busy && burn.t >= tEnd ? Math.max(0, 1 - (burn.t - tEnd) / 1.2) : 0
    LIVE.frost = fill.busy ? fk : s >= 1 && s < 2 ? 1 : burn.busy ? 1 - kb * 0.5 : 0.3 * (s >= 2 ? 1 : 0)
    LIVE.h2 = 0.85 - 0.12 * fk
    LIVE.o2 = 0.85 - 0.12 * fk * (mO2 / 800)
  })
  const Qnow = r.Q * kb, water = r.water * kb

  const task = T.current
  const wantO2: O2 = T.done.boil ? '640' : '800'
  const { hint, next }: { hint: string; next: 'fill' | 'fire' | 'settle' | 'o2' | null } = !task ? { hint: '放出的热和参加反应的物质的量成正比；哪种反应物不够，就按哪种算。', next: null }
    : fill.busy ? { hint: `往试车台加注 100 kg 液氢、${mO2} kg 液氧，输送管外面结了一层霜…`, next: null }
    : burn.busy ? { hint: burn.t < tEnd ? '点火！氢气和氧气在燃烧室里反应，喷出水蒸气…' : '熄火了。', next: null }
    : o2 !== wantO2 ? { hint: '把液氧改成 640 kg，再点一次', next: 'o2' }
    : s === 0 ? { hint: o2 === '800' ? '加注 100 kg 液氢，和恰好够用的液氧' : '加注 100 kg 液氢和 640 kg 液氧', next: 'fill' }
    : s === 1 ? { hint: '加注好了。点火', next: 'fire' }
    : s === 2 ? { hint: '试车结束。结算生成的水和放出的热', next: 'settle' }
    : { hint: '这些热能把多少水从 20 ℃ 烧到 100 ℃？', next: 'settle' }

  const X = STAND.x, Z = STAND.z
  const labels: Label[] = [
    { id: 'q', at: [X - 26, STAND.tower * 0.62, Z], ax: 1, className: 'scene-tag key -translate-y-1/2', children: <><small>放热</small>{s >= 1 || burn.busy ? sci(Qnow) : '0'} kJ</> },
    { id: 'n1', at: [X, STAND.tower + 14, Z], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '试车台' },
    { id: 'n2', at: [TRENCH.x1 - 30, TRENCH.wall + 2, TRENCH.z1 + 3], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '导流槽' },
    { id: 'n3', at: [(BUNKER.x0 + BUNKER.x1) / 2, BUNKER.h + 12, BUNKER.z0 + 10], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '测控间' },
    { id: 'n4', at: [TANK.o2.x, TANK.o2.h + 12, TANK.o2.z], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '液氧罐' },
    ...(s >= 2 && o2 === '640' ? [{ id: 'left', at: [TANK.h2.x + 30, TANK.h2.y + 6, TANK.h2.z + 20] as [number, number, number], ax: 0, className: 'scene-tag -translate-y-1/2', children: <><small>剩下</small>氢气 {round(r.leftH2, 0)} kg</> }] : []),
  ]
  const ratio = (x: number) => sci(x)
  return (
    <LabShell title="化学反应与热能" lessons={LESSONS} current="7" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['7'], VOICE)} actionsLabel={`液氢 100 kg · 液氧 ${mO2} kg`}
      stage={<Place at="l7" labels={labels} />}
      lesson={<LessonBlock no="7" title="一次点火放多少热" concept="热量和物质的量成正比" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>热化学方程式里的 ΔH 对应的是“按方程式进行 1 mol 反应”。实际参加反应的物质多几倍，放出的热就多几倍。</p>
          <ul className="mt-3 flex flex-col gap-1.5 text-[14px] text-white/80">
            <li className="font-formula">2H₂(g) + O₂(g) = 2H₂O(g)　ΔH = −483.6 kJ/mol</li>
            <li>喷出的是水蒸气，所以用生成 H₂O(g) 的 ΔH</li>
            <li>氢气和氧气按物质的量 2∶1（质量 1∶8）恰好完全反应</li>
            <li>反应物不是恰好配比时，按不足的那一种算</li>
          </ul>
          <p className="mt-3 text-[13.5px] text-white/65">这里按氢气、氧气都是气态来算，没有计入液氢、液氧气化要吸收的热；100 kg 液氢是为了好算取的数，试车时间压缩到几秒。</p>
        </>} />}
      finale={T.finale && (
        <Panel className="px-6 py-5">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">两次试车都结算完了</p>
          <p className="mt-2 text-[21px] leading-snug font-bold">放出的热和参加反应的物质的量成正比；哪种反应物不够，就按哪种算</p>
          <p className="mt-2 text-[14px] leading-relaxed text-white/70">800 kg 液氧：1.21×10⁷ kJ；640 kg 液氧：9.67×10⁶ kJ，剩下氢气 20 kg</p>
        </Panel>
      )}
      panel={
        <Panel className="px-4 py-4">
          <div className="text-center">
            <div className="text-[13px] text-white/60">放出的热</div>
            <div className="mt-1 text-[40px] leading-none font-bold tracking-tight tabular-nums">{s >= 1 || burn.busy ? sci(Qnow) : '0'}<span className="ml-1 text-[15px] font-medium text-white/55">kJ</span></div>
            <div className="mt-1 font-formula text-[13px] text-white/60">2H₂(g) + O₂(g) = 2H₂O(g)　ΔH = {signed(IGNITE_DH, 1)} kJ/mol</div>
          </div>
          <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-center tabular-nums">
            <div className="rounded-xl bg-white/8 px-2 py-2"><div className="text-[12px] text-white/55">氢气 {FIRE.h2} kg</div><div className="text-[18px] font-bold">{s >= 1 ? ratio(r.nH2) : '—'}</div><div className="text-[11.5px] text-white/50">mol</div></div>
            <div className="text-[15px] font-bold text-[#ffe9a8]">{s >= 1 ? (r.short === 'none' ? '2∶1' : '>2∶1') : ''}</div>
            <div className="rounded-xl bg-white/8 px-2 py-2"><div className="text-[12px] text-white/55">氧气 {mO2} kg</div><div className="text-[18px] font-bold">{s >= 1 ? ratio(r.nO2) : '—'}</div><div className="text-[11.5px] text-white/50">mol</div></div>
          </div>
          {s >= 1 && <p className="mt-2 text-center text-[13px] text-white/70">{r.short === 'none' ? `恰好完全反应：氧气要 ${ratio(r.nH2 / 2)} mol，即 ${o2Need(FIRE.h2)} kg` : '氧气不足：按氧气算'}</p>}
          <div className="mt-3 grid grid-cols-2 gap-2">
            <ParamTile symbol="生成水" value={s >= 1 || burn.busy ? `${Math.round(water)} kg` : '—'} unit="水蒸气" />
            <ParamTile symbol="剩下" value={s >= 2 ? (r.leftH2 > 0.01 ? `氢气 ${round(r.leftH2, 0)} kg` : '没有剩余') : '—'} unit="反应物" />
          </div>
          {s >= 3 && <div className="hint-in mt-3 rounded-xl bg-white/8 px-3.5 py-3 text-[14px] leading-relaxed tabular-nums">
            <div>{r.short === 'none' ? `${ratio(r.nH2)} ÷ 2 × 483.6` : `${ratio(r.nO2)} × 483.6`} = <b>{sci(r.Q)} kJ</b></div>
            {s >= 4 && <div className="mt-1">能把 {sci(r.Q)} ÷ (4.18 × 80) = {sci(waterHeated(r.Q, FIRE.to - FIRE.from))} kg，<b>约 {Math.round(waterHeated(r.Q, FIRE.to - FIRE.from) / 1000)} t</b> 水从 20 ℃ 烧到 100 ℃</div>}
          </div>}
        </Panel>
      }
      actions={<>
        <LabButton primary={next === 'fill'} pulse={next === 'fill'} onClick={() => { if (!busy && s === 0) fill.run() }} disabled={busy || s !== 0}>加注</LabButton>
        <LabButton primary={next === 'fire'} pulse={next === 'fire'} onClick={() => { if (!busy && s === 1) burn.run() }} disabled={busy || s !== 1}>点火</LabButton>
        <LabButton primary={next === 'settle'} pulse={next === 'settle'} onClick={settle} disabled={busy || !(s === 2 || (s === 3 && o2 === '800'))}>{s === 3 && o2 === '800' ? '能烧开多少水' : '结算'}</LabButton>
      </>}
      extras={
        <Control label="液氧">
          <Segmented label="液氧" pulse={next === 'o2'} want={wantO2} value={o2} disabled={busy} onChange={v => setO2(v as O2)} options={[{ value: '800', label: '液氧 800 kg' }, { value: '640', label: '液氧 640 kg' }]} />
        </Control>
      }
    />
  )
}
