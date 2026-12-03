// 新能源和电网 · 拓展：水光互补、绿电制氢。一组分段选择换两个小专题：
// 水光互补在水电站：中午少开机、晚上多开机，一天放的水不变，把 2.54 GW·h 挪到晚上；再加上电池储能对一次账。
// 绿电制氢在储能电站旁的电解槽：电池装满后还剩的弃电拿去电解水，称出氢气和氧气，算用了多少水。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useEffect, useRef, useState } from 'react'
import { Control, Glass as Panel, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { cn } from '@/lib/utils'
import { LESSONS, goLesson } from './lessons'
import { DAM, ELY, PH } from './layout'
import { FLOW_NORMAL, SHIFT_Q, balance, dayWater, f, hm, hydroPower, hydroShift, hydrogen, storage, storedWater } from './physics'
import { Place } from './world'

type Topic = 'hydro' | 'h2'
const B0 = balance(), B1 = hydroShift(), S1 = storage('battery', B1.diff), S0 = storage('battery', B0.diff)
const H = hydrogen(S0.curtail)
const moved = hydroPower(400, 120) / 1e9 * 6
const TASKS: Task[] = [
  { id: 'shift', text: '水光互补：中午少放、晚上多放，记录', note: `一天放的水都是 ${f(dayWater(SHIFT_Q))} 万 m³；挪了 ${f(moved, 2)} GW·h，弃电 ${f(B1.surplus, 2)}、缺口 ${f(B1.deficit, 2)} GW·h` },
  { id: 'both', text: '再加上电池储能，记录', note: `弃电只剩 ${f(S1.curtail, 2)}、缺口 ${f(S1.gap, 2)} GW·h` },
  { id: 'feed', text: '绿电制氢：把电池装满后剩下的弃电送进电解槽', note: `${f(S0.curtail, 2)} GW·h；每千克氢理论要 ${f(H.ideal, 1)} kW·h，效率 70%，实际 ${f(H.real, 1)} kW·h` },
  { id: 'weigh', text: '称一称氢气和氧气', note: `约 ${f(H.h2, 1)} t 氢气、${f(H.o2)} t 氧气` },
  { id: 'water', text: '算一算用了多少水', note: `2H₂O → 2H₂↑ + O₂↑：36 g 水得 4 g 氢，用掉约 ${f(H.water)} t 水` },
]
const DAY_S = 10

export default function LessonX() {
  const T = useTasks('gewu:renewable:x', TASKS)
  const [topic, setTopic] = useState<Topic>('hydro')
  const [shift, setShift] = useState(false)
  const [bat, setBat] = useState(false)
  const [rows, setRows] = useState<string[]>([])
  const [h2, setH2] = useState(0)            // 0 没开始，1 送进去了（在电解），2 称了，3 算了水
  const [feedK, setFeedK] = useState(0)
  const [t, setT] = useState(12)
  const raf = useRef(0)
  // 水库一天里循环走：12 秒走完 24 小时
  useEffect(() => { let last = performance.now(); const f2 = (now: number) => { setT(v => (v + Math.max(0, now - last) / 1000 * 24 / DAY_S) % 24); last = now; raf.current = requestAnimationFrame(f2) }; raf.current = requestAnimationFrame(f2); return () => cancelAnimationFrame(raf.current) }, [])
  const feedRaf = useRef(0)
  useEffect(() => () => cancelAnimationFrame(feedRaf.current), [])
  const resetAll = () => { cancelAnimationFrame(feedRaf.current); setTopic('hydro'); setShift(false); setBat(false); setRows([]); setH2(0); setFeedK(0); T.reset() }
  const key = shift ? (bat ? 'both' : 'shift') : (bat ? 'bat' : 'normal')
  const record = () => { if (rows.includes(key)) return; const n = [...rows, key]; setRows(n); T.check(id => (id === 'shift' && n.includes('shift')) || (id === 'both' && n.includes('both'))) }
  const feed = () => {
    const t0 = performance.now()
    const step = (now: number) => { const k = Math.min(1, (now - t0) / 3500); setFeedK(k); if (k < 1) feedRaf.current = requestAnimationFrame(step); else { setH2(1); T.check(id => id === 'feed') } }
    feedRaf.current = requestAnimationFrame(step)
  }
  const feeding = feedK > 0 && feedK < 1

  const task = T.current?.id
  type Next = 'shift' | 'bat' | 'rec' | 'topic' | 'feed' | 'weigh' | 'water' | null
  let next: Next = null, hint = '', want: Topic | null = null
  if (!task) hint = '水库能存水，电能存成氢。'
  else if (feeding) hint = '电解槽在工作，氢气、氧气分别进两只罐…'
  else if (task === 'shift') { if (topic !== 'hydro') { next = 'topic'; want = 'hydro'; hint = '换到水光互补' } else if (!shift) { next = 'shift'; hint = '中午少放水、晚上多放水' } else if (bat) { next = 'bat'; hint = '先不加电池' } else { next = 'rec'; hint = '水光互补，记录这一天的账' } }
  else if (task === 'both') { if (!bat) { next = 'bat'; hint = '再加上电池储能' } else { next = 'rec'; hint = '水光互补加电池，记录' } }
  else if (task === 'feed') { if (topic !== 'h2') { next = 'topic'; want = 'h2'; hint = '换到绿电制氢' } else { next = 'feed'; hint = '把剩下的弃电送进电解槽' } }
  else if (task === 'weigh') { next = 'weigh'; hint = '称一称两只罐里的气' }
  else if (task === 'water') { next = 'water'; hint = '算一算用了多少水' }

  // 水库：开着几台机、水位（示意：中午少放，水位涨；晚上多放，水位落）
  const hr = Math.floor(t) % 24, Q = shift ? SHIFT_Q[hr] : FLOW_NORMAL[hr]
  const units = Q >= 1200 ? 7 : Q >= 800 ? 5 : 2
  const extra = shift ? storedWater(t) : 0
  const level = DAM.up + 2.2 * extra / 864
  const Bk = shift ? B1 : B0, Sk = bat ? storage('battery', Bk.diff) : null
  const labels: Label[] = topic === 'hydro' ? [
    { id: 'clk', at: [DAM.x + 40, DAM.crest + 40, DAM.z - 60], ax: 0.5, className: 'scene-tag key -translate-y-full', children: <><small>北京时间</small>{hm(t)} · 开 {Q / 400} 台机</> },
    { id: 'lv', at: [DAM.x - 120, DAM.up + 10, DAM.z - 220], ax: 0.5, className: 'scene-tag -translate-y-full', children: <><small>水库</small>{extra > 1 ? `比平时多存 ${f(extra)} 万 m³` : '和平时一样'}</> },
    { id: 'ph', at: [(PH.x0 + PH.x1) / 2, PH.roof + 10, PH.z1], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '水电站厂房' },
  ] : [
    { id: 'h2', at: [ELY.x + 9, 9, ELY.z - 4], ax: 0.5, className: 'scene-tag -translate-y-full', style: { opacity: h2 >= 2 ? 1 : 0 }, children: <><small>氢气</small>{f(H.h2, 1)} t</> },
    { id: 'o2', at: [ELY.x + 9, 9, ELY.z + 5], ax: 0.5, className: 'scene-tag -translate-y-full', style: { opacity: h2 >= 2 ? 1 : 0 }, children: <><small>氧气</small>{f(H.o2)} t</> },
    { id: 'w', at: [ELY.x - 4, 5.5, ELY.z + 8], ax: 1, className: 'scene-tag -translate-y-1/2', style: { opacity: h2 >= 3 ? 1 : 0 }, children: <><small>用掉的水</small>{f(H.water)} t</> },
    { id: 'e', at: [ELY.x - 8, 4, ELY.z - 6], ax: 1, className: 'scene-tag -translate-y-1/2', style: { opacity: feedK > 0 ? 1 : 0 }, children: <><small>送进的电</small>{f(S0.curtail * feedK, 2)} GW·h</> },
    { id: 'n', at: [ELY.x, 4.6, ELY.z - 8], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '碱性电解槽' },
  ]
  return (
    <LabShell title="新能源和电网" lessons={LESSONS} current="x" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['x'], VOICE)} actionsLabel={topic === 'hydro' ? '水光互补' : '绿电制氢'}
      stage={<Place at={topic === 'hydro' ? 'x1' : 'x2'} labels={labels} levelUp={level} units={units} ely={feeding || h2 >= 1} />}
      lesson={<LessonBlock no="拓展" title="水光互补 · 绿电制氢" concept="水库能存水，电能存成氢" tasks={TASKS} done={T.done} current={task}
        theory={<>
          <p>水光互补：水库就像一只大蓄水池。平时两台机、每秒 800 m³；改成中午 11–17 时只开一台、晚上 18–24 时开三台，一天放的水都是 800 × 86400 = 6912 万 m³，一点不少。中午少放的 400 × 6 × 3600 = 864 万 m³ 留在水库里，晚上放掉，相当于把 0.42 GW × 6 h = 2.54 GW·h 挪到了晚上。水电开停快、调节灵活，又不用把水抬上去，所以和光伏搭配“互补”。</p>
          <p className="mt-3">绿电制氢：电解水 2H₂O → 2H₂↑ + O₂↑，36 g 水得 4 g 氢、32 g 氧。氢的燃烧热 285.8 kJ/mol，1 kg 氢是 500 mol，把它“拆”出来理论上至少要 285.8 × 500 kJ ≈ 39.7 kW·h；电解槽的效率设为 70%，实际每千克 56.7 kW·h。氢可以存起来、运出去，当燃料或化工原料；高原缺水，用的水也要算进去。</p>
        </>} />}
      finale={T.finale && <>
        <p className="text-[18px] leading-snug font-bold">水库能存水，电能存成氢</p>
        <p className="mt-1.5 text-[14px] leading-relaxed text-white/70">水电中午少放、晚上多放，一天的水一样多，却把 2.54 吉瓦时挪到了晚上；再加上电池，弃电和缺口都只剩 3 吉瓦时左右。电池装满后还剩的 5.47 吉瓦时拿去电解水，能得到约 96.5 吨氢气，要用掉约 868 吨水。</p>
      </>}
      panel={<Panel className="px-4 py-4">
        {topic === 'hydro' ? <>
          <div className="text-[13px] text-white/60">一天的账（GW·h）· 北京时间 {hm(t)}</div>
          <div className="mt-2 grid grid-cols-2 gap-2 text-[13px]">
            <div className="rounded-xl bg-[#ffe9a0]/15 px-3 py-2"><div className="text-white/60">弃电</div><div className="text-[22px] font-semibold tabular-nums">{f(Sk ? Sk.curtail : Bk.surplus, 2)}</div></div>
            <div className="rounded-xl bg-[#ff6a3d]/20 px-3 py-2"><div className="text-white/60">缺口</div><div className="text-[22px] font-semibold tabular-nums">{f(Sk ? Sk.gap : Bk.deficit, 2)}</div></div>
          </div>
          <div className="mt-2 text-[12.5px] leading-relaxed text-white/65">这一小时水电 {f(hydroPower(Q, 120) / 1e9, 2)} GW（{Q} m³/s）· 一天放水 {f(dayWater(shift ? SHIFT_Q : FLOW_NORMAL))} 万 m³</div>
          <table className="mt-3 w-full border-separate border-spacing-y-1 text-[12.5px]">
            <thead><tr className="text-left text-[11.5px] text-white/50"><th className="pl-2 font-normal"></th><th className="text-right font-normal">弃电</th><th className="pr-2 text-right font-normal">缺口</th></tr></thead>
            <tbody>{([['normal', '平时', B0.surplus, B0.deficit, true], ['shift', '水光互补', B1.surplus, B1.deficit, rows.includes('shift')], ['both', '再加电池', S1.curtail, S1.gap, rows.includes('both')]] as const).map(([k, name, a, b, ok]) => <tr key={k} className={cn(key === k ? 'bg-[#35c7b3]/20' : 'bg-white/[0.04]')}>
              <td className="rounded-l-lg px-2 py-1.5">{name}</td><td className="text-right tabular-nums">{ok ? f(a, 2) : '—'}</td><td className="rounded-r-lg pr-2 text-right tabular-nums">{ok ? f(b, 2) : '—'}</td></tr>)}</tbody>
          </table>
        </> : <>
          <div className="text-[13px] text-white/60">电解水制氢 · 用电池装满后剩下的弃电</div>
          <div className="mt-1 text-[40px] leading-none font-bold tabular-nums">{h2 >= 2 ? f(H.h2, 1) : '—'}<span className="ml-1 text-[15px] font-medium text-white/55">t 氢气</span></div>
          <div className="mt-2 font-formula text-[15px] text-white/75">2H₂O → 2H₂↑ + O₂↑</div>
          <div className="mt-3 flex flex-col gap-1.5 text-[13px]">
            <div className="flex justify-between rounded-lg bg-white/[0.05] px-3 py-1.5"><span className="text-white/60">送进的电</span><span className="tabular-nums">{feedK > 0 ? `${f(S0.curtail * feedK, 2)} GW·h` : '—'}</span></div>
            <div className="flex justify-between rounded-lg bg-white/[0.05] px-3 py-1.5"><span className="text-white/60">每千克氢（理论 / 实际）</span><span className="tabular-nums">{f(H.ideal, 1)} / {f(H.real, 1)} kW·h</span></div>
            <div className="flex justify-between rounded-lg bg-white/[0.05] px-3 py-1.5"><span className="text-white/60">氧气</span><span className="tabular-nums">{h2 >= 2 ? `${f(H.o2)} t` : '—'}</span></div>
            <div className="flex justify-between rounded-lg bg-white/[0.05] px-3 py-1.5"><span className="text-white/60">用掉的水</span><span className="tabular-nums">{h2 >= 3 ? `${f(H.water)} t` : '—'}</span></div>
          </div>
          {h2 >= 3 && <p className="hint-in mt-2 text-[12.5px] leading-relaxed text-white/70">水 : 氢 : 氧 = 36 : 4 : 32，用的水是氢的 9 倍。</p>}
        </>}
      </Panel>}
      actions={topic === 'hydro' ? <>
        <LabButton pulse={next === 'shift'} onClick={() => setShift(v => !v)}>{shift ? '恢复平时' : '中午少放、晚上多放'}</LabButton>
        <LabButton pulse={next === 'bat'} onClick={() => setBat(v => !v)}>{bat ? '去掉电池储能' : '加上电池储能'}</LabButton>
        <LabButton primary pulse={next === 'rec'} disabled={rows.includes(key)} onClick={record}>记录</LabButton>
      </> : <>
        <LabButton primary={next === 'feed'} pulse={next === 'feed'} disabled={feeding || h2 >= 1} onClick={feed}>送进电解槽</LabButton>
        <LabButton pulse={next === 'weigh'} disabled={h2 < 1 || h2 >= 2} onClick={() => { setH2(2); T.check(id => id === 'weigh') }}>称一称</LabButton>
        <LabButton pulse={next === 'water'} disabled={h2 < 2 || h2 >= 3} onClick={() => { setH2(3); T.check(id => id === 'water') }}>算用水</LabButton>
      </>}
      extras={
        <Control label="专题">
          <Segmented label="专题" pulse={next === 'topic'} want={next === 'topic' ? want : null} disabled={feeding} value={topic} onChange={v => setTopic(v as Topic)} options={[{ value: 'hydro', label: '水光互补' }, { value: 'h2', label: '绿电制氢' }]} />
        </Control>
      }
    />
  )
}
