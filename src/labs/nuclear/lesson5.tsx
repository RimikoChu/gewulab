// 原子核和核能 · 第 5 课 质量亏损和结合能：把四种核拆成核子，比较两边的质量，算质量亏损、结合能、比结合能，标到曲线上。
import { useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { cn } from '@/lib/utils'
import { at } from './layout'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { NUCS, REFS, U_MEV, bindingEnergy, massDefect, partsMass, type NucKey } from './physics'
import Scene5, { MS, SIDE, SPLIT_AT, coreR, sheetH } from './scene5'
import { Fin, H, Line, useSpace } from './ui'
import { VOICE } from './voice'
import { InRoom, Place } from './world'

const KEYS: NucKey[] = ['d', 'he', 'fe', 'u']
const be = (k: NucKey) => { const b = bindingEnergy(NUCS[k]); return { E: b.E.toFixed(1), per: b.per.toFixed(2), dm: massDefect(NUCS[k]).toFixed(6) } }
const TASKS: Task[] = [
  { id: 'd', text: '氘核：拆成核子，算质量亏损和结合能', note: `少了 ${be('d').dm} u，结合能 ${be('d').E} MeV` },
  { id: 'he', text: '氦-4：算比结合能，标到曲线上', note: `${be('he').E} ÷ 4 = ${be('he').per} MeV` },
  { id: 'fe', text: '铁-56：再算一次', note: `比结合能 ${be('fe').per} MeV，在最高处附近` },
  { id: 'u', text: '铀-235：和铁-56 比，谁更稳定', note: `结合能最大，比结合能只有 ${be('u').per} MeV，没有铁稳定` },
]

export default function Lesson5() {
  const [k, setK] = useState<NucKey>('d'), [open, setOpen] = useState(false), [calc, setCalc] = useState(false), [marks, setMarks] = useState<NucKey[]>([]), [sel, setSel] = useState<string | null>(null)
  const T = useTasks('gewu:nuclear:5', TASKS)
  const n = NUCS[k], b = be(k), marked = marks.includes(k), all = KEYS.every(x => marks.includes(x))
  const pick = (x: NucKey) => { setK(x); setOpen(false); setCalc(false); setSel(null) }
  const mark = () => { if (!calc || marked) return; const m = [...marks, k]; setMarks(m); setSel(null); T.check(id => m.includes(id as NucKey)) }
  const resetAll = () => { setK('d'); setOpen(false); setCalc(false); setMarks([]); setSel(null); T.reset() }
  const task = T.current
  const { hint, next }: { hint: string; next: 'k' | 'open' | 'calc' | 'mark' | null } = (() => {
    if (!task) return { hint: '可以点曲线上的任意一个点，看它的结合能和比结合能。', next: null }
    if (k !== task.id) return { hint: `换成${NUCS[task.id as NucKey].name}`, next: 'k' }
    if (!open) return { hint: `把${n.name}的核拆成一个个质子和中子`, next: 'open' }
    if (!calc) return { hint: k === 'd' ? '拆开后的总质量变大了：算一算差多少' : `算${n.name}的质量亏损和结合能`, next: 'calc' }
    return { hint: k === 'd' ? '再除以核子数 2，就是比结合能：标到曲线上' : `把${n.name}的比结合能标到曲线上`, next: 'mark' }
  })()
  useSpace(() => { if (next === 'open') setOpen(true); else if (next === 'calc') setCalc(true); else if (next === 'mark') mark() })
  const P = sel ? (sel in NUCS ? NUCS[sel as NucKey] : REFS.find(r => r.name === sel)!) : null, pb = P && bindingEnergy(P)
  const [cx, cy, cz] = SPLIT_AT
  const labels: Label[] = [
    { id: 'm0', at: at('l5', cx, cy + (open ? sheetH(k) / 2 + 0.05 : coreR(k) + 0.04), cz), ax: 0.5, className: 'scene-tag -translate-y-full', children: open ? <><small>拆开后的总质量</small>{partsMass(n).toFixed(6)} u</> : <><small>{n.name}的质量</small>{n.m.toFixed(6)} u</> },
    { id: 'np', at: at('l5', cx - SIDE, cy - sheetH(k) / 2 - 0.05, cz + 0.1), ax: 0.5, className: 'scene-tag transition-opacity', style: { opacity: open ? 1 : 0, background: '#e8573c', color: '#fff' }, children: `${n.z} 个质子` },
    { id: 'nn', at: at('l5', cx + SIDE, cy - sheetH(k) / 2 - 0.05, cz + 0.1), ax: 0.5, className: 'scene-tag transition-opacity', style: { opacity: open ? 1 : 0, background: '#8e9dad', color: '#10151a' }, children: `${n.a - n.z} 个中子` },
    { id: 'ms', at: at('l5', MS[0] + 0.12, 0.8, MS[2] + 0.3), ax: 0.5, name: true, className: 'scene-name max-lg:hidden', children: '质谱仪：测原子的质量' },
    { id: 'sk', at: at('l5', cx, 0.87, cz + 0.42), ax: 0.5, className: 'scene-name', children: '核子放大了画（示意）' },
  ]
  return (
    <LabShell title={TITLE} lessons={LESSONS} current="5" narration={voiced(NARRATION['5'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel={n.name}
      stage={<Place spot="l5" labels={labels} light={{ key: 1, fill: 0.95, wash: 1.1, rim: 1.3 }} bloom={0.3}><InRoom room="l5"><Scene5 b={{ k, open, calc, marks, all, sel }} onPoint={setSel} /></InRoom></Place>}
      lesson={<LessonBlock no="5" title="质量亏损和结合能" concept="比结合能越大，原子核越稳定" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>核子靠<b className="text-white">核力</b>结合成原子核。要把原子核拆成一个个核子，得花能量，这个能量叫<b className="text-white">结合能</b>。核子结合成原子核时，放出同样多的能量。</p>
          <p className="mt-3">原子核的质量比组成它的核子的总质量小，这叫<b className="text-white">质量亏损</b>。两者的关系是 ΔE = Δmc²，1 u 相当于 {U_MEV} MeV。</p>
          <p className="mt-3">结合能除以核子数，叫<b className="text-white">比结合能</b>。比结合能越大，原子核越稳定。中等大小的核比结合能最大。</p>
          <p className="mt-3 text-[13.5px] text-white/65">这里用原子的质量来算，拆开后的质子也按氢原子的质量算，电子的质量两边抵消。</p>
        </>} />}
      finale={T.finale && <Fin top="四种核都标到曲线上了" big="比结合能越大，原子核越稳定" again="点曲线上的点看看" onAgain={() => T.setFinale(false)}>核子结合成原子核，质量减少，放出能量：ΔE = Δmc²。铀-235 的结合能最大，但平均到每个核子只有 {be('u').per} MeV，比铁-56 的 {be('fe').per} MeV 小。曲线中间高、两头低：重核裂开、轻核合并，都会放出能量。</Fin>}
      panel={
        <Glass className="px-4 py-4">
          <div className="text-center"><div className="font-formula text-[19px] italic text-white/65">ΔE = Δm c²</div>
            <div className="mt-1 text-[42px] leading-none font-bold tracking-tight tabular-nums">{calc ? b.per : '—'}<span className="ml-1 text-[15px] font-medium text-white/55">MeV / 核子</span></div></div>
          <H>{n.name}</H>
          <div className="grid grid-cols-2 gap-2">
            <ParamTile symbol="A" value={String(n.a)} unit={`个核子 · ${n.z} 个质子`} />
            <ParamTile symbol="ΔE" value={calc ? b.E : '—'} unit="MeV · 结合能" />
          </div>
          {calc && <Line key={k} className="mt-2">{partsMass(n).toFixed(6)} − {n.m.toFixed(6)} = <b>{b.dm}</b> u<br />{b.dm} × {U_MEV} = <b>{b.E}</b> MeV<br />{b.E} ÷ {n.a} = <b className="text-[#7fe3d4]">{b.per}</b> MeV</Line>}
          {P && pb && <div className="hint-in mt-2 rounded-xl bg-white/12 px-3 py-2.5 text-[14px] tabular-nums"><b>{P.name}</b>：结合能 {pb.E.toFixed(1)} MeV，比结合能 <b className="text-[#7fe3d4]">{pb.per.toFixed(2)}</b> MeV</div>}
          <H>记录表（单位 MeV）</H>
          <table className="w-full text-[14px] tabular-nums">
            <thead><tr className="text-[11.5px] text-white/50"><th className="py-1 text-left font-normal">原子核</th><th className="text-right font-normal">结合能</th><th className="text-right font-normal">比结合能</th></tr></thead>
            <tbody>{KEYS.map(x => { const on = marks.includes(x); return <tr key={x} onClick={() => on && setSel(x)} className={cn('border-t border-white/12', on && 'cursor-pointer hover:bg-white/8')}><td className="py-1.5">{NUCS[x].name}</td><td className="text-right">{on ? be(x).E : '—'}</td><td className="text-right font-semibold text-[#7fe3d4]">{on ? be(x).per : '—'}</td></tr> })}</tbody>
          </table>
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'open'} pulse={next === 'open'} onClick={() => setOpen(o => !o)} disabled={calc}>{open ? '合回原子核' : '拆成核子'}</LabButton>
        <LabButton primary={next === 'calc'} pulse={next === 'calc'} onClick={() => setCalc(true)} disabled={!open || calc}>算质量亏损</LabButton>
        <LabButton primary={next === 'mark'} pulse={next === 'mark'} onClick={mark} disabled={!calc || marked}>标到曲线上</LabButton>
      </>}
      extras={<Control label="原子核"><Segmented label="原子核" pulse={next === 'k'} want={next === 'k' ? (task?.id as NucKey) : null} value={k} onChange={pick} options={KEYS.map(x => ({ value: x, label: NUCS[x].name }))} /></Control>}
    />
  )
}
