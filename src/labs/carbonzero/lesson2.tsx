// 碳循环和碳中和 · 第 2 课 一度电，多少二氧化碳（样板课）。燃气电厂南侧的燃料对比台：煤、天然气、氢气各发 1 度电，
// 称出排了多少二氧化碳；最后镜头升起看烟囱，算园区电厂一年的排放。背后是剖开一跨的燃机厂房。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useEffect, useMemo, useState } from 'react'
import { Control, Glass as Panel, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { cn } from '@/lib/utils'
import { Flow, GAS } from './flow'
import { useRun, type V3 } from './kit'
import { LESSONS, goLesson } from './lessons'
import { PLANT } from './layout'
import { FUEL, KWH_MJ, PARK_KWH, co2PerMJ, f, perKWh, plantYear, wagons, type Fuel } from './physics'
import { BURNER, Bench, P2, at2 } from './scene2'
import { Place } from './world'

const TASKS: Task[] = [
  { id: 'coal', text: '用煤（按纯碳算）发 1 度电，称出二氧化碳', note: `烧掉 ${f(perKWh('coal').fuel)} g 煤，排出 ${f(perKWh('coal').co2)} g 二氧化碳：比烧掉的煤重得多` },
  { id: 'gas', text: '换天然气发 1 度电，称出二氧化碳', note: `烧掉 ${f(perKWh('gas').fuel)} g 甲烷，二氧化碳 ${f(perKWh('gas').co2)} g` },
  { id: 'why', text: '比一比：燃气为什么排得少', note: `同样放 1 MJ 热，甲烷只排 ${f(co2PerMJ('gas'), 1)} g，碳排 ${f(co2PerMJ('coal'), 1)} g；燃气电厂的效率又高（55% 比 40%）` },
  { id: 'h2', text: '换氢气发 1 度电，称一称', note: `烧掉 ${f(perKWh('h2').fuel)} g 氢气，二氧化碳 0 g，接了 ${f(perKWh('h2').water)} g 水` },
  { id: 'year', text: '算一年：园区电厂烧天然气，一年发 5.0 亿度电', note: `一年排 ${f(plantYear('gas'), 2)} 万吨二氧化碳` },
]
const ORDER: Fuel[] = ['coal', 'gas', 'h2']
const EQ: Record<Fuel, { left: string; right: string }> = {
  coal: { left: '12 g C + 32 g O₂', right: '44 g CO₂' },
  gas: { left: '16 g CH₄ + 64 g O₂', right: '44 g CO₂ + 36 g H₂O' },
  h2: { left: '4 g H₂ + 32 g O₂', right: '36 g H₂O' },
}

export default function Lesson2() {
  const T = useTasks('gewu:carbonzero:2', TASKS)
  const [fuel, setFuel] = useState<Fuel>('coal')
  const [burnt, setBurnt] = useState<Fuel[]>([])
  const [weighed, setWeighed] = useState<Fuel[]>([])
  const [year, setYear] = useState(false)
  const [lost, setLost] = useState(false)
  const burn = useRun(4.5, () => setBurnt(b => (b.includes(fuel) ? b : [...b, fuel])))
  const weigh = useRun(1.4, () => { const w = weighed.includes(fuel) ? weighed : [...weighed, fuel]; setWeighed(w); T.check(id => (id === 'why' ? w.includes('coal') && w.includes('gas') : w.includes(id as Fuel))) })
  const yr = useRun(4, () => { setYear(true); T.check(id => id === 'year') })
  const resetAll = () => { setFuel('coal'); setBurnt([]); setWeighed([]); setYear(false); setLost(false); burn.snap(0); weigh.snap(0); yr.snap(0); T.reset() }
  const busy = burn.busy || weigh.busy || yr.busy
  // 空格：在“变成电 / 散失的热”之间切换高亮
  useEffect(() => { const on = (e: KeyboardEvent) => { if (e.code === 'Space' && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); setLost(v => !v) } }; window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on) }, [])

  const task = T.current?.id
  const want: Fuel = task === 'coal' ? 'coal' : task === 'gas' || task === 'why' || task === 'year' ? 'gas' : 'h2'
  const isBurnt = burnt.includes(fuel), isW = weighed.includes(fuel)
  const next: 'seg' | 'burn' | 'weigh' | 'year' | null = !task || busy ? null : fuel !== want ? 'seg' : task === 'year' ? 'year' : !isBurnt ? 'burn' : !isW ? 'weigh' : null
  const hint = !task ? '12 克碳烧完，变成 44 克二氧化碳。'
    : burn.busy ? '正在发电，电能表一格格往上走…'
    : weigh.busy ? '正在称吸收罐…'
    : yr.busy ? '镜头升起来看烟囱：一年的二氧化碳…'
    : fuel !== want ? (task === 'year' ? '把燃料换回“天然气”' : `把燃料换成“${FUEL[want].name}”`)
    : task === 'year' ? '算一算园区电厂一年排多少'
    : !isBurnt ? `用${FUEL[fuel].name}发 1 度电`
    : '称一称吸收罐里的二氧化碳'

  const d = perKWh(fuel), k = isBurnt ? 1 : burn.busy ? burn.k : 0
  const kw = isW ? 1 : weigh.busy ? weigh.k : 0
  const scale = (x: Fuel) => { const p = perKWh(x), kk = x === fuel ? k : burnt.includes(x) ? 1 : 0; return kk ? `-${(p.fuel * kk).toFixed(0)}` : '0' }
  const readings = { scale: { coal: scale('coal'), gas: scale('gas'), h2: scale('h2') }, can: kw ? `+${(d.co2 * kw).toFixed(0)}` : isBurnt ? '- - -' : '0', kwh: (k).toFixed(3) }
  const yearK = year ? 1 : yr.busy ? yr.k : 0

  const labels: Label[] = yr.busy || year ? [
    { id: 'st', at: [PLANT.stack.x + 4, PLANT.stack.h + 2, PLANT.stack.z], ax: 0, className: 'scene-tag key -translate-y-1/2', style: { borderLeft: `4px solid ${GAS.emit}` }, children: <><small>园区电厂一年排的二氧化碳</small>{f(plantYear('gas') * yearK, 2)} 万吨</> },
    { id: 'n1', at: [-27, 8, PLANT.hall.z1 + 1], ax: 0.5, name: true, className: 'scene-name', children: '燃机厂房（剖开一跨）' },
    { id: 'n2', at: [2, PLANT.hrsg.h + 3, PLANT.hrsg.z1], ax: 0.5, name: true, className: 'scene-name', children: '余热锅炉' },
    { id: 'n3', at: [33, PLANT.cool.h + 4, PLANT.cool.z1], ax: 0.5, name: true, className: 'scene-name', children: '冷却塔' },
  ] : [
    ...ORDER.map(x => ({ id: `b${x}`, at: at2(BURNER[x], 1.12, P2.frontZ), ax: 0.5, className: `scene-tag ${x === fuel ? 'key' : ''} -translate-y-full`, children: <><small>{FUEL[x].name} · 每 MJ</small>{f(co2PerMJ(x), 1)} g</> })),
    { id: 'can', at: at2(P2.canX, 0.62, P2.backZ), ax: 0, className: `scene-tag ${isW ? 'key' : ''} -translate-y-full`, children: <><small>二氧化碳吸收罐</small>{isW ? `${f(d.co2)} g` : '—'}</> },
    { id: 'kwh', at: at2(P2.meterX, 0.8, P2.backZ), ax: 0.5, className: 'scene-tag -translate-y-full', children: <><small>发出的电</small>{k.toFixed(3)} kW·h</> },
    ...(fuel === 'h2' && isBurnt ? [{ id: 'cup', at: at2(P2.cupX + 0.12, 0.2, P2.backZ), ax: 0, className: 'scene-tag key', children: <><small>冷凝水杯</small>{f(d.water)} g 水</> }] : []),
    ...(lost ? [
      { id: 'l1', at: [2, 8, PLANT.hrsg.z1] as V3, ax: 0.5, className: 'scene-tag key', children: <><small>余热锅炉</small>回收一部分热，再推汽轮机</> },
      { id: 'l2', at: [33, 8, PLANT.cool.z1] as V3, ax: 0.5, className: 'scene-tag key', children: <><small>冷却塔</small>剩下的热散到空气里</> },
    ] : []),
  ]
  // 算一年：烟囱口冒出一股橙色的光点
  const plume = useMemo<V3[][]>(() => [0, 1, 2, 3].map(i => [[PLANT.stack.x + (i - 1.5) * 0.6, PLANT.stack.h, PLANT.stack.z], [PLANT.stack.x + 3 + i, PLANT.stack.h + 14, PLANT.stack.z - 2], [PLANT.stack.x + 12 + i * 2, PLANT.stack.h + 26, PLANT.stack.z - 6]]), [])

  const lostMJ = d.lost
  return (
    <LabShell title="碳循环和碳中和" lessons={LESSONS} current="2" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['2'], VOICE)} actionsLabel="燃料对比台"
      stage={<Place at={yr.busy || year ? 'l2y' : 'l2'} labels={labels} spin={burn.busy ? 1.2 : 0.35} smoke={yr.busy || year ? 0.9 : 0.4}>
        <Bench fuel={fuel} burning={burn.busy ? 1 : 0} readings={readings} co2={kw * (fuel === 'h2' ? 0 : fuel === 'coal' ? 0.85 : 0.35)} water={fuel === 'h2' && isBurnt ? 0.8 : fuel === 'gas' && isBurnt ? 0.5 : 0} />
        <Flow paths={plume} density={0.9} speed={6} size={0.55} color={() => GAS.emit} on={yr.busy || year ? 1 : 0} jitter={0.8} />
      </Place>}
      lesson={<LessonBlock no="2" title="一度电，多少二氧化碳" concept="12 克碳烧完，变成 44 克二氧化碳" tasks={TASKS} done={T.done} current={task}
        theory={<>
          <p>化学：碳、甲烷、氢气燃烧的化学方程式是 C + O₂ = CO₂，CH₄ + 2O₂ = CO₂ + 2H₂O，2H₂ + O₂ = 2H₂O。按方程式，12 g 碳和空气里的 32 g 氧结合，生成 44 g 二氧化碳，所以排出的二氧化碳比烧掉的燃料还重。</p>
          <p className="mt-3">燃烧热（教材值）：碳 393.5 kJ/mol，甲烷 890.3 kJ/mol，氢气 285.8 kJ/mol。甲烷里有一部分热来自氢元素燃烧生成水，所以放出同样多的热，它生成的二氧化碳少。</p>
          <p className="mt-3">物理：电厂先把化学能变成内能，再变成电能。发电效率 η = 发出的电能 ÷ 燃料放出的热，1 kW·h = 3.6 MJ。这里燃煤电厂取 40%，燃气—蒸汽联合循环电厂取 55%，煤按纯碳算，所以每度电的数是近似值。</p>
        </>} />}
      finale={T.finale && <>
        <p className="text-[18px] leading-snug font-bold">12 克碳烧完变成 44 克二氧化碳</p>
        <p className="mt-1.5 text-[14px] leading-relaxed text-white/70">发一度电，烧煤排约 1 公斤，烧天然气约 0.32 公斤，烧氢气不排。园区电厂一年排 {f(plantYear('gas'), 2)} 万吨。</p>
      </>}
      panel={<Panel className="px-4 py-4">
        <div className="text-[13px] text-white/60">{FUEL[fuel].name}发 1 度电 · 排出的二氧化碳</div>
        <div className="mt-1 text-[44px] leading-none font-bold tabular-nums">{isW ? f(d.co2) : '—'}<span className="ml-1 text-[15px] font-medium text-white/55">g</span></div>
        <div className="mt-3 rounded-xl bg-white/[0.06] px-3 py-2.5 text-[14px] tabular-nums">
          <span>{EQ[fuel].left}</span><span className="mx-1.5 text-white/50">→</span><b className="text-[#ffb37a]">{EQ[fuel].right}</b>
          <div className="mt-1 text-[12px] text-white/50">氧气从空气里来</div>
        </div>
        <h2 className="mt-4 text-[12.5px] text-white/55">燃料放出的热 {f(d.heat, 2)} MJ · 点一段看热去哪儿</h2>
        <div className="mt-2 flex h-9 overflow-hidden rounded-lg text-[12.5px] font-medium">
          <button onClick={() => setLost(false)} className={cn('flex items-center justify-center bg-[#35c7b3] text-[#06231f]', lost && 'opacity-50')} style={{ width: `${KWH_MJ / d.heat * 100}%` }}>变成电 3.6</button>
          <button onClick={() => setLost(true)} className={cn('flex flex-1 items-center justify-center bg-white/15', lost && 'bg-[#ff8a3d]/70 text-white')}>散失的热 {f(lostMJ, 2)}</button>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2">
          <ParamTile symbol="ΔH" value={String(FUEL[fuel].dH)} unit="kJ/mol" />
          <ParamTile symbol="η" value={`${f(FUEL[fuel].eta * 100)}%`} unit="发电效率" />
          <ParamTile symbol="m/Q" value={f(co2PerMJ(fuel), 1)} unit="g CO₂/MJ" />
        </div>
        <table className="mt-4 w-full border-separate border-spacing-y-1 text-[13px]">
          <thead><tr className="text-left text-[12px] text-white/50"><th className="pl-2.5 font-normal">发 1 度电</th><th className="text-right font-normal">烧掉燃料</th><th className="pr-2 text-right font-normal">二氧化碳</th></tr></thead>
          <tbody>{ORDER.map(x => { const p = perKWh(x), ok = weighed.includes(x); return <tr key={x} className={x === fuel ? 'bg-[#35c7b3]/20' : 'bg-white/[0.04]'}><td className="rounded-l-lg px-2.5 py-1.5">{FUEL[x].name}</td><td className="text-right tabular-nums">{burnt.includes(x) ? `${f(p.fuel)} g` : '—'}</td><td className="rounded-r-lg pr-2 text-right tabular-nums">{ok ? `${f(p.co2)} g` : '—'}</td></tr> })}</tbody>
        </table>
        {(year || yr.busy) && <div className="hint-in mt-3 rounded-xl bg-white/[0.06] px-3 py-2.5 text-[13.5px] leading-relaxed">
          一年 {PARK_KWH / 1e8} 亿度 × {f(perKWh('gas').co2 / 1000, 4)} kg = <b className="text-[#ffb37a]">{f(plantYear('gas'), 2)} 万吨</b>
          <div className="text-white/60">同样的电改烧煤：{f(plantYear('coal'), 2)} 万吨。{f(plantYear('gas'), 2)} 万吨约合 {f(wagons(plantYear('gas')), -2)} 节 60 吨的车皮。</div>
        </div>}
      </Panel>}
      actions={<>
        <LabButton primary={next === 'burn'} pulse={next === 'burn'} disabled={busy || isBurnt || year} onClick={() => burn.run()}>发 1 度电</LabButton>
        <LabButton pulse={next === 'weigh'} disabled={busy || !isBurnt || isW} onClick={() => weigh.run()}>称二氧化碳</LabButton>
        <LabButton pulse={next === 'year'} disabled={busy || year || fuel !== 'gas' || !weighed.includes('gas')} onClick={() => yr.run()}>算一年</LabButton>
      </>}
      extras={
        <Control label="燃料">
          <Segmented label="燃料" pulse={next === 'seg'} want={next === 'seg' ? want : null} disabled={busy} value={fuel} onChange={x => setFuel(x as Fuel)} options={ORDER.map(x => ({ value: x, label: FUEL[x].name }))} />
        </Control>
      }
    />
  )
}
