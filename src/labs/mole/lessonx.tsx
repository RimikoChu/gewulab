// 物质的量和溶液配制 · 拓展 标签和化验单：灌装包装间的检验台。
// 台上三只瓶：生理盐水、5% 葡萄糖注射液、98% 浓硫酸，把瓶签上的浓度换算成 mol/L；
// 夹板上一张生化检验报告单，把血糖 5.0 mmol/L 换成每升多少克。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useEffect, useState } from 'react'
import { RoundedBox } from '@react-three/drei'
import { Control, Glass as Panel, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { IVBottle, LOOK, ReagentBottle } from './gear'
import { reportTex } from './mats'
import { LESSONS, goLesson } from './lessons'
import { Fin, ease, seg, useRun } from './parts'
import { BLOOD, LABELS, bloodGram, fix, type Tag } from './physics'
import { ST, TOP, W, Place, type V3 } from './world'

const TX = ST.table.x, Y = TOP, Z = ST.table.z
type Pick = Tag | 'report'
const POS: Record<Pick, V3> = { saline: [TX - 0.25, Y, Z], glucose: [TX - 0.13, Y, Z], acid: [TX - 0.0, Y, Z - 0.01], report: [TX + 0.18, Y, Z - 0.02] }
const PICKS: { v: Pick; label: string }[] = [{ v: 'saline', label: '生理盐水' }, { v: 'glucose', label: '葡萄糖注射液' }, { v: 'acid', label: '浓硫酸' }, { v: 'report', label: '化验单' }]
const TASKS: Task[] = [
  { id: 'saline', text: '换算生理盐水（0.9%）的物质的量浓度', note: '每升 9.0 g ÷ 58.5 g/mol = 0.154 mol/L' },
  { id: 'glucose', text: '换算 5% 葡萄糖注射液', note: '每升 50 g ÷ 180 g/mol = 0.278 mol/L' },
  { id: 'acid', text: '换算 98% 浓硫酸（密度 1.84 g/cm³）', note: 'c = 1000ρw / M = 18.4 mol/L' },
  { id: 'report', text: '读化验单：血糖 5.0 mmol/L 是每升多少克', note: '5.0×10⁻³ mol/L × 180 g/mol = 0.90 g/L' },
]

export default function LessonX() {
  const T = useTasks('gewu:mole:x', TASKS)
  // 场景状态不存，进页面时把本课进度一起清掉，任务勾和画面才对得上
  useEffect(() => { T.reset() }, [])   // eslint-disable-line react-hooks/exhaustive-deps
  const [pick, setPick] = useState<Pick>('saline')
  const [done, setDone] = useState<Pick[]>([])
  const run = useRun(2.2, () => { setDone(d => [...d, pick]); T.check(id => id === pick) })
  const resetAll = () => { setPick('saline'); setDone([]); run.snap(0); T.reset() }
  const busy = run.busy, k = busy ? run.k : 1
  const task = T.current
  const want = (task?.id ?? null) as Pick | null

  type Next = 'conv' | 'read' | 'pick' | null
  const { hint, next }: { hint: string; next: Next } = (() => {
    if (!task) return { hint: '标签上的百分数、化验单上的 mmol/L，都能换成物质的量浓度。', next: null }
    if (busy) return { hint: '换算中…', next: null }
    if (want && pick !== want) return { hint: `换一样：选“${PICKS.find(p => p.v === want)!.label}”`, next: 'pick' }
    if (pick === 'report') return { hint: '看化验单：血糖一行写着 5.0 mmol/L', next: 'read' }
    return { hint: '把这一瓶瓶签上的浓度换算成 mol/L', next: 'conv' }
  })()
  const lift = (p: Pick) => busy && pick === p ? Math.sin(ease(seg(k, 0, 1)) * Math.PI) * 0.04 : 0

  const labels: Label[] = [
    ...(['saline', 'glucose', 'acid'] as Tag[]).map(t => ({ id: t, at: W(POS[t][0], Y + 0.23 + lift(t), POS[t][2]), ax: 0.5, className: `scene-tag -translate-y-full ${done.includes(t) ? 'key' : ''}`, children: done.includes(t) ? <><small>{LABELS[t].expr}</small>{t === 'acid' ? LABELS[t].c().toFixed(1) : fix(LABELS[t].c())} mol/L</> : <><small>瓶签</small>{t === 'saline' ? '0.9%' : t === 'glucose' ? '5%' : '98%'}</> })),
    { id: 'rep', at: W(POS.report[0], Y + 0.2, POS.report[2]), ax: 0.5, className: `scene-tag -translate-y-full ${done.includes('report') ? 'key' : ''}`, children: done.includes('report') ? <><small>葡萄糖 {BLOOD.mmol} mmol/L</small>{bloodGram().toFixed(2)} g/L</> : <><small>化验单</small>葡萄糖 {BLOOD.mmol.toFixed(1)} mmol/L</> },
  ]
  const cur = pick === 'report' ? null : LABELS[pick]
  return (
    <LabShell title="物质的量和溶液配制" lessons={LESSONS} current="x" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['x'], VOICE)} actionsLabel="检验台"
      stage={<Place at="x" labels={labels}>
        <group position={[POS.saline[0], Y + lift('saline'), POS.saline[2]]}><IVBottle /></group>
        <group position={[POS.glucose[0], Y + lift('glucose'), POS.glucose[2]]}><IVBottle name="葡萄糖注射液" pct="5%" /></group>
        <group position={[POS.acid[0], Y + lift('acid'), POS.acid[2]]}><ReagentBottle text="硫酸" sub="98%  1.84 g/cm³" band="#b3262a" look={LOOK.acid} level={0.09} /></group>
        {/* 化验单夹在夹板上，斜靠在一个小支架上 */}
        <group position={POS.report} rotation-x={-0.55}>
          <RoundedBox args={[0.16, 0.22, 0.006]} radius={0.004} position={[0, 0.11, 0]} castShadow><meshStandardMaterial color="#6b4a2c" roughness={0.6} /></RoundedBox>
          <mesh position={[0, 0.103, 0.0035]}><planeGeometry args={[0.145, 0.19]} /><meshStandardMaterial map={reportTex()} roughness={0.85} /></mesh>
          <RoundedBox args={[0.07, 0.018, 0.012]} radius={0.003} position={[0, 0.21, 0.006]}><meshStandardMaterial color="#b7bcc0" metalness={0.8} roughness={0.3} /></RoundedBox>
        </group>
      </Place>}
      lesson={<LessonBlock no="拓展" title="标签和化验单" concept="质量分数和物质的量浓度可以互相换算" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>已知每升溶液里溶质的质量（g/L），除以摩尔质量就是物质的量浓度。已知质量分数 w 和密度 ρ（g/cm³）时：</p>
          <p className="mt-2 font-formula text-[16px]">c = 1000ρw / M</p>
          <p className="mt-2">医院化验单上的血糖、血钠等常用 mmol/L，1 mmol/L = 10⁻³ mol/L。</p>
          <p className="mt-3 text-[13.5px] text-white/65">注射液瓶签上的 0.9%、5% 按每 100 mL 溶液含溶质的克数算。化验单上只写了一个示例值。</p>
        </>} />}
      finale={T.finale && <Fin tag="拓展做完了" big="标签上的百分数、化验单上的 mmol/L，都能换成物质的量浓度">生理盐水 0.154 mol/L，5% 葡萄糖注射液 0.278 mol/L，98% 浓硫酸 18.4 mol/L；血糖 5.0 mmol/L 即每升 0.90 g。</Fin>}
      panel={
        <Panel className="px-4 py-4">
          <div className="text-center">
            <div className="font-formula text-[18px] italic text-white/65">{pick === 'acid' ? 'c = 1000ρw / M' : pick === 'report' ? 'ρ = c · M' : 'c = (g/L) / M'}</div>
            <div className="mt-1 text-[44px] leading-none font-bold tracking-tight tabular-nums">{!done.includes(pick) ? '—' : pick === 'report' ? bloodGram().toFixed(2) : pick === 'acid' ? LABELS.acid.c().toFixed(1) : fix(LABELS[pick].c())}<span className="ml-1 text-[15px] font-medium text-white/55">{pick === 'report' ? 'g/L' : 'mol/L'}</span></div>
          </div>
          <div className="mt-4 rounded-xl bg-white/8 px-3 py-3 text-[14px] leading-relaxed text-white/85">
            {cur ? <><div className="text-[12.5px] text-white/55">{cur.label}</div><div>{cur.how}</div><div className="mt-1 tabular-nums">{cur.expr}{done.includes(pick) ? ` = ${pick === 'acid' ? cur.c().toFixed(1) : fix(cur.c())} mol/L` : ''}</div></>
              : <><div className="text-[12.5px] text-white/55">生化检验报告单</div><div>葡萄糖 {BLOOD.mmol.toFixed(1)} mmol/L</div><div className="mt-1 tabular-nums">5.0×10⁻³ mol/L × 180 g/mol{done.includes('report') ? ` = ${bloodGram().toFixed(2)} g/L` : ''}</div></>}
          </div>
        </Panel>
      }
      actions={<>
        <LabButton primary={next === 'conv'} pulse={next === 'conv'} onClick={() => run.run()} disabled={busy || pick === 'report' || done.includes(pick)}>换算这一瓶</LabButton>
        <LabButton primary={next === 'read'} pulse={next === 'read'} onClick={() => run.run()} disabled={busy || pick !== 'report' || done.includes('report')}>看化验单</LabButton>
      </>}
      extras={
        <Control label="看哪一样">
          <Segmented label="看哪一样" pulse={next === 'pick'} want={want} value={pick} disabled={busy} onChange={setPick} options={PICKS.map(p => ({ value: p.v, label: p.label }))} />
        </Control>
      }
    />
  )
}
