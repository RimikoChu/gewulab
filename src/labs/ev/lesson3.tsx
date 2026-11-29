// 电动汽车 · 第 3 课 串联升电压，并联加容量：装配台上往托盘里放电芯。串联到 100 只，再并上第二组，得到这辆车的电池包；
// 接上 74 kW 的负载读电流，再换成 200 只全并联比一比：同样的能量，电压低了一百倍，电流就大一百倍。
import { useEffect, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useSlide, useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { useSettled } from './anim'
import { ST, ZS } from './layout'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { CELL, LOAD3, PACK, cableR, currentFor, fx, heatPower, pack } from './physics'
import { R3, Rig3, type Wiring } from './scene3'
import { VOICE } from './voice'
import { Place } from './world'

const ALLP = pack(1, PACK.n), S100 = pack(100, 1)
const heatText = (I: number) => { const p = heatPower(I, cableR()); return p >= 1000 ? `${fx(p / 1000)} kW` : `${fx(p)} W` }
const TASKS: Task[] = [
  { id: 's100', text: '把电芯串联到 100 只', note: `${fx(S100.E)} V，${S100.Q} A·h，${fx(S100.kWh)} kW·h：串联升电压，容量不变` },
  { id: 'p2', text: '并上同样的第二组', note: `还是 ${fx(PACK.E)} V，容量 ${PACK.Q} A·h，${fx(PACK.kWh)} kW·h：并联加容量` },
  { id: 'load', text: '接上 74 kW 的负载，读电流', note: `I = P / U = ${fx(currentFor(LOAD3, PACK.E))} A，电缆发热 ${heatText(currentFor(LOAD3, PACK.E))}` },
  { id: 'allp', text: '换成 200 只全并联，再读电流', note: `只有 ${ALLP.E} V，要 ${fx(currentFor(LOAD3, ALLP.E))} A，电缆发热 ${heatText(currentFor(LOAD3, ALLP.E))}` },
]
const COUNT = [10, 100, 200]

export default function Lesson3() {
  const [stage, setStage] = useState(0)
  const [wiring, setWiring] = useState<Wiring>('s2p')
  const [load, setLoad] = useState(false)
  const T = useTasks('gewu:ev:3', TASKS)
  const n = useSlide(COUNT[stage], 42), arrived = n === COUNT[stage], full = stage === 2 && arrived
  const cfg = full ? (wiring === 'allp' ? ALLP : PACK) : pack(Math.min(100, Math.floor(n)), 1)
  const on = load && full, I = on ? currentFor(LOAD3, cfg.E) : 0
  const settled = useSettled(`${wiring}${on}`, 1500)
  const resetAll = () => { setStage(0); setWiring('s2p'); setLoad(false); T.reset() }
  useEffect(() => {
    T.check(id => (id === 's100' && stage >= 1 && n >= 100) || (id === 'p2' && full) || (id === 'load' && on && settled && wiring === 's2p' && !!T.done.p2) || (id === 'allp' && on && settled && wiring === 'allp' && !!T.done.load))
  }, [stage, n, full, on, settled, wiring])   // eslint-disable-line react-hooks/exhaustive-deps

  const task = T.current
  type Next = 's' | 'p' | 'load' | 'seg' | null
  const { hint, next, want }: { hint: string; next: Next; want?: Wiring } = (() => {
    if (!task) return { hint: '串联升电压，并联加容量；能量只看一共多少只。', next: null }
    if (task.id === 's100') return stage === 0 ? { hint: '把电芯一只接一只串联到 100 只', next: 's' } : { hint: '正在放电芯、装铜排：电压一路加上去…', next: null }
    if (task.id === 'p2') return stage < 2 ? { hint: '再并上同样的一组', next: 'p' } : { hint: '第二组放进去了，两组并在一起…', next: null }
    if (task.id === 'load') {
      if (wiring !== 's2p') return { hint: '先把接法换回 100 串 2 并', next: 'seg', want: 's2p' }
      return on ? { hint: '负载接上了，读电流…', next: null } : { hint: '接上 74 kW 的负载，读电流', next: 'load' }
    }
    if (wiring !== 'allp') return { hint: '把接法换成 200 只全并联', next: 'seg', want: 'allp' }
    return on ? { hint: '全并联了，再读电流…', next: null } : { hint: '接上 74 kW 的负载，读电流', next: 'load' }
  })()

  const X = ST.l3, hot = on ? Math.min(1, heatPower(I, cableR()) / 2e5) : 0
  const labels: Label[] = [
    { id: 'n1', at: [X - 1.05, R3.top + 0.14, ZS + 0.74], ax: 1, name: true, className: 'scene-name', children: '电池包托盘' },
    { id: 'n2', at: [X + R3.load, 1.24, ZS - 0.1], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '负载柜' },
    { id: 'e', at: [X - 0.2, R3.top + 0.2, ZS - 0.76], ax: 0.5, className: 'scene-tag key -translate-y-full', children: <><small>{cfg.n} 只 · 电动势</small>{fx(cfg.E, cfg.E < 100 ? 1 : 0)} V</> },
    { id: 'i', at: [X + 1.35, 0.5, ZS + 0.1], ax: 0.5, className: 'scene-tag translate-y-3 transition-opacity', style: { opacity: on ? 1 : 0 }, children: <><small>电缆里的电流</small>{fx(I)} A</> },
  ]
  const row = (name: string, c: typeof PACK, got: boolean) => <tr className={got ? '' : 'text-white/30'}><td className="py-1 text-left">{name}</td><td>{got ? fx(c.E, c.E < 100 ? 1 : 0) : '—'}</td><td>{got ? fx(c.Q) : '—'}</td><td>{got ? fx(c.kWh) : '—'}</td></tr>
  return (
    <LabShell title="电动汽车" lessons={LESSONS} current="3" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['3'], VOICE)} actionsLabel="装配"
      stage={<Place at="l3" labels={labels}><Rig3 n={n} wiring={full ? wiring : 's2p'} load={on} amps={I} hot={hot} /></Place>}
      lesson={<LessonBlock no="3" title="串联升电压，并联加容量" concept="串联升电压，并联加容量" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>一只电芯的电动势由正负极材料决定，只有 {CELL.E} V。把电芯做大，只能增加容量，电压不会变。要得到几百伏，只能<b className="text-white">串联</b>：电动势相加、内阻相加，容量和一只一样。</p>
          <p className="mt-3"><b className="text-white">并联</b>：电动势不变，容量相加，内阻减小。这辆车的电池包是 100 串 2 并，共 {PACK.n} 只：{fx(PACK.E)} V、{PACK.Q} A·h、内阻 {fx(PACK.r, 3)} Ω。</p>
          <p className="mt-3">能量 W = EQ，只看一共有多少只电芯：{PACK.n} 只怎么接都是 {fx(PACK.kWh)} kW·h。但是输出同样的功率，I = P / U，电压低了电流就大，导线上发热 I²R 按平方涨。所以电动汽车都用几百伏的高电压。</p>
          <p className="mt-3 text-white/60">电流按 I = P / E 估算，没有计内阻上的电压降。连接电缆按来回 4 m、截面 35 mm² 的铜线算，电阻约 {fx(cableR() * 1000)} mΩ。</p>
        </>} />}
      finale={T.finale && <div>
        <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">四件事都做完了</p>
        <p className="mt-1 text-[19px] leading-snug font-bold">串联升电压，并联加容量：100 串 2 并得到 {fx(PACK.E)} V、{fx(PACK.kWh)} kW·h</p>
        <p className="mt-1.5 text-[14px] leading-relaxed text-white/70">同样 74 kW：{fx(PACK.E)} V 时只要 {fx(currentFor(LOAD3, PACK.E))} A；全并联只有 {ALLP.E} V，要 {fx(currentFor(LOAD3, ALLP.E))} A，电缆上的发热比负载还大。</p>
      </div>}
      panel={
        <Glass className="px-4 py-4">
          <div className="text-center">
            <div className="text-[13px] text-white/55">{full ? (wiring === 'allp' ? '200 只全并联' : '100 串 2 并') : `${cfg.n} 只串联`} · 电动势</div>
            <div className="mt-1 text-[46px] leading-none font-bold tracking-tight tabular-nums">{fx(cfg.E, cfg.E < 100 ? 1 : 0)}<span className="ml-1 text-[15px] font-medium text-white/55">V</span></div>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2">
            <ParamTile symbol="Q" value={fx(cfg.Q)} unit="A·h" />
            <ParamTile symbol="W" value={fx(cfg.kWh, cfg.kWh < 10 ? 1 : 0)} unit="kW·h" />
            <ParamTile symbol="r" value={fx(cfg.r * 1000, cfg.r < 0.001 ? 4 : 0)} unit="mΩ" />
          </div>
          <h2 className="mt-4 text-[12.5px] text-white/55">三种接法</h2>
          <table className="mt-1 w-full text-center text-[13.5px] tabular-nums">
            <thead><tr className="text-[12px] text-white/55"><th className="text-left font-normal">接法</th><th className="font-normal">E / V</th><th className="font-normal">Q / A·h</th><th className="font-normal">kW·h</th></tr></thead>
            <tbody>{row('100 只串联', S100, !!T.done.s100)}{row('100 串 2 并', PACK, !!T.done.p2)}{row('200 只全并联', ALLP, full && wiring === 'allp' || !!T.done.allp)}</tbody>
          </table>
          <h2 className="mt-4 text-[12.5px] text-white/55">接 74 kW 的负载：I = P / U</h2>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <ParamTile symbol="I" value={on ? fx(I) : '—'} unit="A · 电缆里的电流" />
            <ParamTile symbol="I²R" value={on ? heatText(I).split(' ')[0] : '—'} unit={`${on ? heatText(I).split(' ')[1] : 'W'} · 电缆发热`} />
          </div>
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 's'} pulse={next === 's'} onClick={() => setStage(1)} disabled={stage !== 0}>串联到 100 只</LabButton>
        <LabButton primary={next === 'p'} pulse={next === 'p'} onClick={() => setStage(2)} disabled={stage !== 1 || !arrived}>并上第二组</LabButton>
        <LabButton primary={next === 'load'} pulse={next === 'load'} onClick={() => setLoad(l => !l)} disabled={!full}>{load ? '断开负载' : '接 74 kW 负载'}</LabButton>
      </>}
      extras={<Control label="接法"><Segmented label="接法" pulse={next === 'seg'} want={next === 'seg' ? want ?? null : null} value={wiring} onChange={w => setWiring(w as Wiring)} disabled={!full || !T.done.load} options={[{ value: 's2p', label: '100 串 2 并' }, { value: 'allp', label: '200 只全并联' }]} /></Control>}
    />
  )
}
