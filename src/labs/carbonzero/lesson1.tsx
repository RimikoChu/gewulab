// 碳循环和碳中和 · 第 1 课 多一层大气，地面热多少。展示厅门前的演示台：开太阳灯，等石板（地面）的温度稳定，
// 推入两种“大气片”各做一次，再让冰雪少一点。收到的太阳辐射和放出的长波辐射相等时，温度才不再变。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useEffect, useRef, useState } from 'react'
import { Control, Glass as Panel, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { useRun } from './kit'
import { LESSONS, goLesson } from './lessons'
import { ALBEDO, ATM, SIGMA, absorbed, budget, f, toC, type Atm } from './physics'
import { DemoRig, METERS, S1, at1, type Meter } from './scene1'
import { Place } from './world'

const ICE = 0.29
const TASKS: Task[] = [
  { id: 'none', text: '不放大气片，开灯等到平衡，记录', note: `吸收 ${f(absorbed(ALBEDO))} W/m²，地面 ${f(toC(budget(ALBEDO, 0).T), 1)} ℃` },
  { id: 'now', text: '推入“现在的大气”，等到平衡，记录', note: `地面 ${f(toC(budget(ALBEDO, 0.78).T), 1)} ℃，大气向下的逆辐射 ${f(budget(ALBEDO, 0.78).back)} W/m²` },
  { id: 'sum', text: '核对这笔账：射向太空的长波加起来', note: `透过去的 ${f(budget(ALBEDO, 0.78).through, 1)} 加大气片向上的 ${f(budget(ALBEDO, 0.78).atmUp, 1)}，正好是 ${f(absorbed(ALBEDO))} W/m²，和吸收的相等` },
  { id: 'more', text: '换成“吸收更强的大气”，再记一次', note: `地面 ${f(toC(budget(ALBEDO, 0.8).T), 1)} ℃，比刚才高 ${f(toC(budget(ALBEDO, 0.8).T) - toC(budget(ALBEDO, 0.78).T), 1)} ℃` },
  { id: 'ice', text: '换回现在的大气，让冰雪少一点，再记一次', note: `反照率 0.30 → 0.29：地面 ${f(toC(budget(ICE, 0.78).T), 1)} ℃，又高了 ${f(toC(budget(ICE, 0.78).T) - toC(budget(ALBEDO, 0.78).T), 1)} ℃` },
]
type Key = 'none' | 'now' | 'more' | 'ice'
const ORDER: Meter[] = ['in', 'space', 'back', 'up']

export default function Lesson1() {
  const T = useTasks('gewu:carbonzero:1', TASKS)
  const [atm, setAtm] = useState<Atm>('none')
  const [ice, setIce] = useState(false)
  const [eq, setEq] = useState(false)          // 当前条件下已经平衡
  const [lamp, setLamp] = useState(false)
  const [rows, setRows] = useState<Key[]>([])
  const [pick, setPick] = useState<Meter | null>(null)
  const [tip, setTip] = useState(true)
  const albedo = ice ? ICE : ALBEDO, eps = ATM[atm].eps
  const eqT = budget(albedo, eps).T
  // 温度：开灯以后从上一次的温度慢慢走到新的平衡温度
  const from = useRef(232), [Tk, setTk] = useState(232)
  const run = useRun(5, () => { setTk(eqT); from.current = eqT; setEq(true) })
  useEffect(() => { if (run.busy) { const k = (1 - Math.exp(-4.2 * run.k)) / (1 - Math.exp(-4.2)); setTk(from.current + (eqT - from.current) * k) } }, [run.k, run.busy, eqT])
  const resetAll = () => { setAtm('none'); setIce(false); setEq(false); setLamp(false); setRows([]); setPick(null); setTip(true); run.snap(0); from.current = 232; setTk(232); T.reset() }
  const key: Key = atm === 'now' && ice ? 'ice' : atm === 'none' ? 'none' : atm
  const change = (fn: () => void) => { fn(); setEq(false); from.current = Tk }
  const record = () => { if (!eq || rows.includes(key)) return; const n = [...rows, key]; setRows(n); T.check(id => (id === 'sum' ? n.includes('now') : n.includes(id as Key))) }
  // 键盘 ←→ 换辐射表
  useEffect(() => { const on = (e: KeyboardEvent) => { if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return; setTip(false); setPick(p => ORDER[(ORDER.indexOf(p ?? 'up') + (e.key === 'ArrowRight' ? 1 : ORDER.length - 1)) % ORDER.length]) }; window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on) }, [])

  const task = T.current?.id
  const wantAtm: Atm = task === 'none' ? 'none' : task === 'more' ? 'more' : 'now'
  const needIce = task === 'ice'
  const next: 'seg' | 'ice' | 'lamp' | 'rec' | null = !task || run.busy ? null : atm !== wantAtm ? 'seg' : needIce && !ice ? 'ice' : !needIce && ice ? 'ice' : !eq ? 'lamp' : !rows.includes(key) ? 'rec' : null
  const hint = !task ? '收支要平衡，拦得越多地面越热。'
    : run.busy ? '灯亮着，地面在升温，等收支平衡…'
    : next === 'seg' ? (task === 'ice' ? '换回“现在的大气”' : `把大气换成“${ATM[wantAtm].name}”`)
    : next === 'ice' ? (needIce ? '让冰雪少一点' : '把冰雪恢复')
    : next === 'lamp' ? (atm === 'none' ? '不放大气片，开灯等到平衡' : '开灯等到平衡')
    : '温度不再变了，记录'

  // 当前温度下的各项（灯亮以后才有太阳辐射）
  const b = budget(albedo, eps), on = lamp ? 1 : 0, up = on * SIGMA * Tk ** 4
  const flux = { inc: b.inc * on, refl: b.refl * on, up, caught: eps * up, back: eps * up / 2, through: (1 - eps) * up, atmUp: eps * up / 2 }
  const space = flux.through + flux.atmUp
  const tilt = lamp ? Math.max(-1, Math.min(1, (b.abs - space) / 60)) : 0
  const tC = toC(Tk)
  const val: Record<Meter, number> = { in: flux.inc, space, back: flux.back, up: flux.up }
  const labels: Label[] = [
    ...ORDER.map(m => ({ id: m, at: at1([METERS[m].at[0] + 0.1, METERS[m].at[1], METERS[m].at[2]]), ax: 0, className: `scene-tag ${pick === m ? 'key' : ''} -translate-y-1/2`, children: <><small>{m === 'in' ? '太阳短波' : m === 'space' ? '射向太空' : m === 'back' ? '逆辐射' : '地面向上'}</small>{lamp ? f(val[m]) : '—'} W/m²</> })),
    { id: 't', at: at1([S1.therm[0] - 0.12, 0.5, S1.therm[2]]), ax: 1, className: 'scene-tag key -translate-y-1/2', children: <><small>地面温度</small>{lamp ? `${f(tC, 1)} ℃` : '—'}</> },
    { id: 'pane', at: at1([-0.38, S1.paneY + 0.02, 0.36]), ax: 1, name: true, className: 'scene-name -translate-y-1/2', children: '大气片' },
    { id: 'lamp', at: at1([S1.lamp[0] - 0.2, S1.lamp[1] + 0.05, 0]), ax: 1, name: true, className: 'scene-name -translate-y-1/2', children: '太阳灯' },
    ...(tip ? [{ id: 'tip', at: at1([0.25, -0.1, 0.5]), ax: 0.5, className: 'scene-tag -translate-y-1/2', style: { opacity: 0.9 }, children: <><small>提示</small>点一只辐射表，看它量的是什么</> }] : []),
  ]
  return (
    <LabShell title="碳循环和碳中和" lessons={LESSONS} current="1" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['1'], VOICE)} actionsLabel="演示台"
      stage={<Place at="l1" labels={labels}>
        <DemoRig flux={flux} lamp={on} pane={atm === 'none' ? null : atm} ice={ice ? 0.4 : 1} tC={tC} tilt={tilt} pick={pick} onPick={m => { setPick(m); setTip(false) }} ledT={lamp ? f(tC, 1) : '--.-'} />
      </Place>}
      lesson={<LessonBlock no="1" title="多一层大气，地面热多少" concept="收支要平衡，拦得越多地面越热" tasks={TASKS} done={T.done} current={task}
        theory={<>
          <p>物理：能量守恒。地球从太阳那里吸收多少能量，就要向太空放出多少，温度才不再变。物体温度越高，向外辐射的能量越多：辐射的能量和热力学温度的四次方成正比（E = σT⁴）。</p>
          <p className="mt-3">地理：大气对太阳的短波辐射几乎是透明的，却能吸收地面的长波辐射；大气吸收后自己也向外辐射，向下的那部分叫大气逆辐射，把热还给地面。冰雪把太阳光反射回去的多，冰雪少了，反照率变小，地面吸收的就多。</p>
          <p className="mt-3">这张台子用的是“一层大气”的模型：大气片对太阳光完全透明，吸收地面长波的一部分（吸收率 ε），一半向上、一半向下放出。它不算对流和水汽，只说明道理和量级。</p>
        </>} />}
      finale={T.finale && <>
        <p className="text-[18px] leading-snug font-bold">收支要平衡，拦得越多地面越热</p>
        <p className="mt-1.5 text-[14px] leading-relaxed text-white/70">地球吸收多少太阳辐射，就要向太空放出多少。大气拦下一部分长波辐射再还给地面，地面要更热才能把账做平：没有大气约 −19 ℃，有大气约 15 ℃。大气多吸收一点，地面就再热一点。</p>
      </>}
      panel={<Panel className="px-4 py-4">
        <div className="text-[13px] text-white/60">地面温度 · {ATM[atm].name}{ice ? ' · 冰雪少一点' : ''}</div>
        <div className="mt-1 text-[44px] leading-none font-bold tabular-nums">{lamp ? f(tC, 1) : '—'}<span className="ml-1 text-[15px] font-medium text-white/55">℃</span><span className="ml-3 text-[15px] font-medium text-white/55 tabular-nums">{lamp ? `${f(Tk, 1)} K` : ''}</span></div>
        <div className="mt-3 grid grid-cols-2 gap-2 text-[13px]">
          <div className="rounded-xl bg-white/[0.06] px-3 py-2"><div className="text-white/55">收到（吸收的太阳辐射）</div><div className="text-[18px] font-semibold tabular-nums">{lamp ? f(b.abs) : '—'} <span className="text-[12px] text-white/50">W/m²</span></div></div>
          <div className="rounded-xl bg-white/[0.06] px-3 py-2"><div className="text-white/55">放出（射向太空）</div><div className="text-[18px] font-semibold tabular-nums">{lamp ? f(space) : '—'} <span className="text-[12px] text-white/50">W/m²</span></div></div>
        </div>
        {pick && <div className="hint-in mt-3 rounded-xl bg-[#35c7b3]/15 px-3 py-2.5 text-[13.5px] leading-relaxed"><b>{METERS[pick].name}</b>：量的是{METERS[pick].what}。<span className="tabular-nums">现在 {lamp ? f(val[pick]) : '—'} W/m²</span></div>}
        <div className="mt-4 grid grid-cols-3 gap-2">
          <ParamTile symbol="α" value={albedo.toFixed(2)} unit="反照率" />
          <ParamTile symbol="ε" value={eps.toFixed(2)} unit="大气吸收率" />
          <ParamTile symbol="S" value="340" unit="W/m² 入射" />
        </div>
        <h2 className="mt-4 text-[12.5px] text-white/55">记录</h2>
        <table className="mt-2 w-full border-separate border-spacing-y-1 text-[13px]">
          <thead><tr className="text-left text-[12px] text-white/50"><th className="pl-2.5 font-normal">条件</th><th className="text-right font-normal">逆辐射</th><th className="pr-2 text-right font-normal">地面</th></tr></thead>
          <tbody>{(['none', 'now', 'more', 'ice'] as Key[]).map(k => { const al = k === 'ice' ? ICE : ALBEDO, ep = ATM[k === 'ice' ? 'now' : k].eps, bb = budget(al, ep), ok = rows.includes(k); return <tr key={k} className={k === key ? 'bg-[#35c7b3]/20' : 'bg-white/[0.04]'}><td className="rounded-l-lg px-2.5 py-1.5">{k === 'ice' ? '冰雪少一点' : ATM[k].name}</td><td className="text-right tabular-nums">{ok ? f(bb.back) : '—'}</td><td className="rounded-r-lg pr-2 text-right tabular-nums">{ok ? `${f(toC(bb.T), 1)} ℃` : '—'}</td></tr> })}</tbody>
        </table>
      </Panel>}
      actions={<>
        <LabButton primary={next === 'lamp'} pulse={next === 'lamp'} disabled={run.busy || eq} onClick={() => { setLamp(true); from.current = lamp ? Tk : 232; run.run() }}>开灯等到平衡</LabButton>
        <LabButton pulse={next === 'rec'} disabled={run.busy || !eq || rows.includes(key)} onClick={record}>记录</LabButton>
        <LabButton pulse={next === 'ice'} disabled={run.busy} onClick={() => change(() => setIce(v => !v))}>{ice ? '冰雪恢复' : '让冰雪少一点'}</LabButton>
      </>}
      extras={
        <Control label="大气">
          <Segmented label="大气" pulse={next === 'seg'} want={next === 'seg' ? wantAtm : null} disabled={run.busy} value={atm} onChange={v => change(() => setAtm(v as Atm))} options={(['none', 'now', 'more'] as Atm[]).map(k => ({ value: k, label: ATM[k].name }))} />
        </Control>
      }
    />
  )
}
