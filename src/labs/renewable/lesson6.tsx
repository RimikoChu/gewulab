// 新能源和电网 · 第 6 课 中午多的，晚上用。落到储能电站，集控楼前的大屏上一边是基地一天能发的电，一边是城市要这条线送的电。
// 过一天对账：中午多、早晚缺。用储能把中午多的存起来、晚上放出去；换成抽水蓄能再来一次；算算要多大才够。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useEffect, useMemo, useState } from 'react'
import { Control, Glass as Panel, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { LESSONS, goLesson } from './lessons'
import { SCREEN, UPPER } from './layout'
import { OPEN } from './grid'
import { STORE, balance, cumulative, f, hm, pumpedWater, socAt, storage, type Store } from './physics'
import { useRun } from './kit'
import { drawScreen, makeScreen } from './screen'
import { Heat, PumpFlow } from './scene6'
import { Place } from './world'

const B = balance(), SB = storage('battery', B.diff), SP = storage('pumped', B.diff)
const need = B.deficit / STORE.battery.eff
const TASKS: Task[] = [
  { id: 'none', text: '不用储能，过一天', note: `中午多出 ${f(B.surplus, 2)} GW·h 送不出去，早晚一共缺 ${f(B.deficit, 2)} GW·h` },
  { id: 'bat', text: '用电池储能，中午充、晚上放', note: `充进 ${f(SB.inE, 2)}，放出 ${f(SB.outE, 2)} GW·h；还剩弃电 ${f(SB.curtail, 2)}、缺口 ${f(SB.gap, 2)} GW·h` },
  { id: 'pump', text: '换成抽水蓄能，再来一次', note: `放出只有 ${f(SP.outE, 2)} GW·h，缺口 ${f(SP.gap, 2)}；要把约 ${f(Math.round(pumpedWater(12) / 100) * 100)} 万 m³ 水抬高 400 m` },
  { id: 'size', text: '算一算储能要多大才够', note: `补上 ${f(B.deficit, 2)} 的缺口要充进 ${f(need, 2)} GW·h，可中午一共才多出 ${f(B.surplus, 2)}：再大也补不满` },
  { id: 'lost', text: '换回电池，看亏掉的去了哪儿', note: `充进 ${f(SB.inE, 2)}、放出 ${f(SB.outE, 2)}，差的 ${f(SB.lost, 2)} GW·h 变成了电池里的热：储能不是电源` },
]
const DAY_S = 9

export default function Lesson6() {
  const T = useTasks('gewu:renewable:6', TASKS)
  const [kind, setKind] = useState<Store>('battery')
  const [mode, setMode] = useState<'none' | 'store'>('none')
  const [t, setT] = useState(0)
  const [upto, setUpto] = useState(0)
  const [ran, setRan] = useState<Record<string, boolean>>({})
  const [sized, setSized] = useState(false)
  const runKey = mode === 'none' ? 'none' : kind
  const day = useRun(DAY_S, () => setRan(r => ({ ...r, [runKey]: true })))
  useEffect(() => { if (day.busy) { setT(day.k * 24); setUpto(day.k * 24) } }, [day.k, day.busy])
  const resetAll = () => { day.snap(0); setKind('battery'); setMode('none'); setT(0); setUpto(0); setRan({}); setSized(false); T.reset() }
  useEffect(() => { T.check(id => id === T.current?.id && ((id === 'none' && ran.none) || (id === 'bat' && ran.battery) || (id === 'pump' && ran.pumped))) }, [ran])   // eslint-disable-line react-hooks/exhaustive-deps
  const go = (m: 'none' | 'store') => { setMode(m); setUpto(0); day.run() }
  const pickKind = (k: Store) => { setKind(k); if (mode === 'store') { setUpto(0); setT(0) } if (k === 'battery' && sized) T.check(id => id === 'lost') }
  // 键盘 ←→ 一次走 1 小时
  useEffect(() => { const on = (e: KeyboardEvent) => { if (day.busy) return; if (e.key === 'ArrowLeft') setT(v => Math.max(0, Math.round(v) - 1)); if (e.key === 'ArrowRight') setT(v => Math.min(24, Math.round(v) + 1)) }; window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on) })

  const S = mode === 'store' ? (kind === 'battery' ? SB : SP) : null
  // 大屏
  const scr = useMemo(() => makeScreen(), [])
  useEffect(() => {
    drawScreen(scr.canvas, { pv: B.pv, wind: B.wind, hydro: B.hydro, load: B.load, charge: S?.charge ?? null, out: S?.out ?? null, upto, t, kind, title: S ? `用${STORE[kind].name}：中午充、晚上放` : '基地一天的发电和送电计划' })
    scr.tex.needsUpdate = true
  }, [scr, upto, t, kind, mode, S])
  const h = Math.min(23, Math.floor(t)), soc = S ? socAt(S.charge, S.out, STORE[kind].eff, t) : 0
  const charging = !!S && day.busy && S.charge[h] > 0, discharging = !!S && day.busy && S.out[h] > 0
  const surplusNow = cumulative(B.diff.map(d => Math.max(0, d)), upto), deficitNow = cumulative(B.diff.map(d => Math.max(0, -d)), upto)

  const task = T.current?.id
  type Next = 'none' | 'store' | 'size' | 'kind' | null
  let next: Next = null, hint = '', want: Store | null = null
  if (!task) hint = '储能不发电，只把电挪个时间。'
  else if (day.busy) hint = mode === 'none' ? '基地在过一天，看哪几个小时多、哪几个小时缺…' : charging ? '中午多出来的电装进储能…' : discharging ? '晚上把存的电放出去…' : '基地在过一天…'
  else if (task === 'none') { next = 'none'; hint = '不用储能，让基地过一天' }
  else if (task === 'bat') { next = 'store'; hint = '用电池储能，中午充、晚上放' }
  else if (task === 'pump') { if (kind !== 'pumped') { next = 'kind'; want = 'pumped'; hint = '把储能换成抽水蓄能' } else { next = 'store'; hint = '抽水蓄能，中午充、晚上放' } }
  else if (task === 'size') { next = 'size'; hint = '算一算储能要多大才够' }
  else if (task === 'lost') { next = 'kind'; want = 'battery'; hint = '换回电池，看亏掉的去了哪儿' }

  const pumped = kind === 'pumped' && mode === 'store'
  const labels: Label[] = pumped ? [
    { id: 'up', at: [UPPER.x, UPPER.y + 30, UPPER.z], ax: 0.5, className: 'scene-tag key -translate-y-full', children: <><small>上水库</small>{f(soc, 2)} GW·h</> },
    { id: 'w', at: [UPPER.x + 60, UPPER.y - 120, UPPER.z + 80], ax: 0, className: 'scene-tag -translate-y-1/2', children: <><small>{S && S.charge[h] > 0 ? '抽水：电能 → 势能' : S && S.out[h] > 0 ? '放水发电：势能 → 电能' : '高差 400 m'}</small></> },
  ] : [
    { id: 'c', at: [OPEN.x + 7, 3.6, OPEN.z + 2.6], ax: 0, className: 'scene-tag -translate-y-1/2', style: { opacity: charging || discharging ? 1 : 0 }, children: <><small>电池</small>{charging ? '电能 → 化学能' : '化学能 → 电能'}</> },
    { id: 'heat', at: [OPEN.x - 3, 10, OPEN.z], ax: 1, className: 'scene-tag -translate-y-1/2', style: { opacity: discharging ? 1 : 0, color: '#b4501a' }, children: <><small>来回亏掉的</small>变成热</> },
    { id: 'scr', at: [SCREEN.x, SCREEN.y0 + SCREEN.h + 1.5, SCREEN.z], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '集控中心的大屏' },
    { id: 'bess', at: [OPEN.x, 4.5, OPEN.z - 6], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '储能预制舱' },
  ]
  return (
    <LabShell title="新能源和电网" lessons={LESSONS} current="6" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['6'], VOICE)} actionsLabel="对账"
      stage={<Place at={pumped ? 'l6p' : 'l6'} labels={labels} hide="screen" soc={kind === 'battery' && S ? soc / STORE.cap : 0.25} bess={charging ? 1 : discharging ? -1 : 0} upper={pumped ? 0.15 + 0.85 * soc / STORE.cap : 0.5} curtail={mode === 'none' && day.busy && B.diff[h] > 0 ? 0.35 : 0}>
        <mesh position={[SCREEN.x, SCREEN.y0 + SCREEN.h / 2, SCREEN.z - 0.18]}><planeGeometry args={[SCREEN.w, SCREEN.h]} /><meshBasicMaterial map={scr.tex} toneMapped={false} /></mesh>
        <Heat on={discharging && kind === 'battery' ? 1 : 0} />
        {pumped && day.busy && <PumpFlow dir={S && S.charge[h] > 0 ? 1 : S && S.out[h] > 0 ? -1 : 0} />}
      </Place>}
      lesson={<LessonBlock no="6" title="中午多的，晚上用" concept="储能不发电，只把电挪个时间" tasks={TASKS} done={T.done} current={task}
        theory={<>
          <p>物理：能量守恒。一天的电量是功率—时间图下的面积。储能本身不产生电能，充进去再放出来要损失一部分，放出的和充进的之比叫来回效率（电池取 85%，抽水蓄能取 75%）。抽水蓄能把电能变成水的重力势能，E = mgh：12 GW·h 要把约 1.1 × 10¹⁰ kg（约 1100 万 m³）的水抬高 400 m。</p>
          <p className="mt-3">化学：电池储能充电时相当于电解池，把电能变成化学能；放电时相当于原电池，把化学能变成电能；来回有一部分变成了热。</p>
          <p className="mt-3">地理：城市用电一天里有低谷和高峰，和人们的作息有关：夜里最低，上午、傍晚两个高峰，晚高峰最高。新能源的出力和用电的时间对不上，要靠储能和水电调峰。送电计划的形状是设定的。早上 0–9 时的缺口储能晚上已经放空，要靠水电多放水或受端的电厂。</p>
        </>} />}
      finale={T.finale && <>
        <p className="text-[18px] leading-snug font-bold">储能不发电，只把电挪个时间</p>
        <p className="mt-1.5 text-[14px] leading-relaxed text-white/70">基地中午多出 17.47 吉瓦时，早晚缺 15.87 吉瓦时。储能把中午多的存起来、晚上放出去，就是削峰填谷。电池充进 12、放出 10.2，抽水蓄能只放出 9。储能不发电，还要亏一些，所以中午多的全存下来也补不满，剩下的要靠水电调峰。</p>
      </>}
      panel={<Panel className="px-4 py-4">
        <div className="text-[13px] text-white/60">北京时间 {hm(t)} · {S ? STORE[kind].name : '不用储能'}</div>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <ParamTile symbol="P" value={f(B.gen[h], 2)} unit="GW 发电合计" />
          <ParamTile symbol="P" value={f(B.load[h], 2)} unit="GW 送电计划" />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 text-[13px]">
          <div className="rounded-xl bg-[#ffe9a0]/15 px-3 py-2"><div className="text-white/60">多出来</div><div className="text-[20px] font-semibold tabular-nums">{f(surplusNow, 2)} <span className="text-[12px] text-white/50">GW·h</span></div></div>
          <div className="rounded-xl bg-[#ff6a3d]/20 px-3 py-2"><div className="text-white/60">缺</div><div className="text-[20px] font-semibold tabular-nums">{f(deficitNow, 2)} <span className="text-[12px] text-white/50">GW·h</span></div></div>
        </div>
        <h2 className="mt-4 text-[12.5px] text-white/55">储能的账（GW·h，一天）</h2>
        <table className="mt-2 w-full border-separate border-spacing-y-1 text-[12.5px]">
          <thead><tr className="text-left text-[11.5px] text-white/50"><th className="pl-2 font-normal"></th><th className="text-right font-normal">充进</th><th className="text-right font-normal">放出</th><th className="text-right font-normal">亏掉</th><th className="text-right font-normal">弃电</th><th className="pr-2 text-right font-normal">缺口</th></tr></thead>
          <tbody>{([['none', '不用', null], ['battery', '电池', SB], ['pumped', '抽水', SP]] as const).map(([k, name, s]) => { const ok = ran[k]; return <tr key={k} className={runKey === k ? 'bg-[#a67cff]/25' : 'bg-white/[0.04]'}>
            <td className="rounded-l-lg px-2 py-1.5">{name}</td>
            <td className="text-right tabular-nums">{ok ? f(s?.inE ?? 0, 2) : '—'}</td><td className="text-right tabular-nums">{ok ? f(s?.outE ?? 0, 2) : '—'}</td><td className="text-right tabular-nums">{ok ? f(s?.lost ?? 0, 2) : '—'}</td>
            <td className="text-right tabular-nums">{ok ? f(s?.curtail ?? B.surplus, 2) : '—'}</td><td className="rounded-r-lg pr-2 text-right tabular-nums">{ok ? f(s?.gap ?? B.deficit, 2) : '—'}</td></tr> })}</tbody>
        </table>
        {pumped && <p className="mt-2 text-[12.5px] text-white/65">12 GW·h 要把约 {f(Math.round(pumpedWater(12) / 100) * 100)} 万 m³ 水抬高 400 m（E = mgh）</p>}
        {sized && <p className="hint-in mt-2 rounded-xl bg-white/[0.07] px-3 py-2 text-[13px] leading-relaxed text-white/80">补满 {f(B.deficit, 2)} 的缺口，要充进 {f(B.deficit, 2)} ÷ 0.85 = <b>{f(need, 2)}</b> GW·h；中午一共才多出 <b>{f(B.surplus, 2)}</b>，全存下也只能放出 {f(B.surplus * 0.85, 2)}。</p>}
      </Panel>}
      actions={<>
        <LabButton pulse={next === 'none'} disabled={day.busy} onClick={() => go('none')}>过一天</LabButton>
        <LabButton primary={next === 'store'} pulse={next === 'store'} disabled={day.busy} onClick={() => go('store')}>中午充晚上放</LabButton>
        <LabButton pulse={next === 'size'} disabled={day.busy || !ran.battery} onClick={() => { setSized(true); T.check(id => id === 'size') }}>算要多大</LabButton>
      </>}
      extras={
        <Control label="储能">
          <Segmented label="储能" pulse={next === 'kind'} want={next === 'kind' ? want : null} disabled={day.busy} value={kind} onChange={v => pickKind(v as Store)} options={(['battery', 'pumped'] as Store[]).map(k => ({ value: k, label: STORE[k].name }))} />
        </Control>
      }
    />
  )
}
