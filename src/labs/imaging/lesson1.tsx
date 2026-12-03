// 医学影像 · 第 1 课 X 光为什么能看见骨头：三种材料各曝光几档厚度，读透过率，找出“挡掉一半要多厚”。
import { useEffect, useRef, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { HVL, MAT_NAME, STEPS, halfLayers, pct, transmit, type Tissue } from './physics'
import Scene1 from './scene1'
import { Big, Chart, Finale, H, Legend } from './ui'
import { VOICE } from './voice'

const TASKS: Task[] = [
  { id: 's0', text: '软组织块 3.5 cm，曝光一次，记下透过率', note: '剩 50%：3.5 cm 是软组织的一个半值层' },
  { id: 's12', text: '加厚到 7 cm、14 cm，各曝光一次', note: '每多 3.5 cm 减半一次，不是每翻一倍减半一次' },
  { id: 'b0', text: '换成骨块 1.2 cm，曝光', note: '也是 50%：骨的一个半值层只有 1.2 cm' },
  { id: 'b1', text: '骨块加到 2.4 cm，和同样厚的软组织比一比', note: '骨后面剩 25%，软组织后面还有 62%' },
  { id: 'l0', text: '换成充气的肺块 12 cm，曝光', note: '剩 50%：肺要 12 cm 才挡掉一半' },
]
const PLAN: [Tissue, number, string][] = [['soft', 0, 's0'], ['soft', 1, 's12'], ['soft', 2, 's12'], ['bone', 0, 'b0'], ['bone', 1, 'b1'], ['lung', 0, 'l0']]
const COL: Record<Tissue, string> = { soft: '#ff9f97', bone: '#f3e7c4', lung: '#7cc6ee' }
const key = (m: Tissue, i: number) => `${m}${i}`

export default function Lesson1() {
  const T = useTasks('gewu:imaging:1', TASKS)
  const [mat, setMat] = useState<Tissue>('soft'), [step, setStep] = useState(0)
  const [fire, setFire] = useState(false), [seen, setSeen] = useState(false), [rows, setRows] = useState<string[]>([])
  const timer = useRef(0), d = STEPS[mat][step], tr = transmit([[mat, d]])
  useEffect(() => () => clearTimeout(timer.current), [])
  const clear = () => { clearTimeout(timer.current); setFire(false); setSeen(false) }
  const shoot = () => { if (fire) return; setFire(true); timer.current = window.setTimeout(() => { setFire(false); setSeen(true) }, 1300) }
  const pick = (m: Tissue, i: number) => { if (fire || (m === mat && i === step)) return; clear(); setMat(m); setStep(i) }
  const thicker = () => { if (step < STEPS[mat].length - 1) pick(mat, step + 1) }
  const record = () => { const k = key(mat, step); if (!seen || rows.includes(k)) return; const n = [...rows, k]; setRows(n); T.check(id => PLAN.filter(p => p[2] === id).every(p => n.includes(key(p[0], p[1])))) }
  const reset = () => { clear(); setMat('soft'); setStep(0); setRows([]); T.reset() }
  useEffect(() => {
    const on = (e: KeyboardEvent) => { if (e.key === 'ArrowUp') pick(mat, Math.max(0, step - 1)); else if (e.key === 'ArrowDown') thicker(); else if (e.key === ' ') { if (seen) record(); else shoot() } else return; e.preventDefault() }
    window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on)
  })
  const todo = T.current && PLAN.find(p => !rows.includes(key(p[0], p[1])) && !T.done[p[2]]), got = rows.includes(key(mat, step))
  const next: 'mat' | 'thick' | 'fire' | 'rec' | null = fire || !todo ? null : todo[0] !== mat ? 'mat' : todo[1] > step ? 'thick' : todo[1] < step ? null : !seen ? 'fire' : !got ? 'rec' : null
  const hint = T.finale || !T.current ? '骨的半值层最小，软组织其次，肺最大。' : fire ? '射线穿过去…'
    : next === 'mat' ? `换成${MAT_NAME[todo![0]]}等效块` : next === 'thick' ? (step === 0 ? `${MAT_NAME[mat]}块加厚一档` : '再加厚一档，加了一倍')
    : next === 'fire' ? `${MAT_NAME[mat]} ${d} cm 对准射线，曝光一次` : next === 'rec' ? `${MAT_NAME[mat]} ${d} cm：透过 ${pct(tr)}%，记下来` : '点阶梯模块上的某一档，换到那个厚度'
  const curve = (m: Tissue) => Array.from({ length: 61 }, (_, i) => [i * 0.4, transmit([[m, i * 0.4]]) * 100] as [number, number])
  return <LabShell title={TITLE} lessons={LESSONS} current="1" narration={voiced(NARRATION['1'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={reset} hint={hint} actionsLabel="X 射线机"
    stage={<Scene1 mat={mat} step={step} fire={fire} seen={seen} onPick={pick} />}
    lesson={<LessonBlock no="1" title="X 光为什么能看见骨头" concept="每多一个半值层，X 射线剩一半" tasks={TASKS} done={T.done} current={T.current?.id}
      theory={<>
        <p>X 射线是波长很短的电磁波，能穿透人体。穿过物质时强度按指数规律减弱：每过一个<b>半值层</b>，剩下一半。</p>
        <p className="font-formula mt-2 text-center text-[17px]">I = I₀ × (1/2)<sup>d / 半值层</sup></p>
        <p className="mt-2">骨里的钙（20）、磷（15）原子序数大，又密实，挡得多；软组织主要是水和含碳、氢、氧、氮的有机物，原子序数小；肺里充满空气。</p>
        <p className="mt-2">1895 年伦琴发现 X 射线后拍过一张手的照片：骨头和戒指很清楚，肉只是一圈淡影。</p>
      </>} />}
    finale={T.finale && <Finale kicker="三种材料都量完了" title="每过一个半值层，X 射线剩一半" text="骨的半值层最小，软组织其次，充气的肺最大。同样的厚度，骨后面剩下的最少，所以片子上骨最白。" notes="半值层按单一能量的射线取示意值。" />}
    panel={<Glass className="px-4 py-4">
      <Big label={`透过率 · ${MAT_NAME[mat]} ${d} cm`} value={seen ? pct(tr) : '—'} unit="%" />
      <div className="mt-3 grid grid-cols-2 gap-2">
        <ParamTile symbol="d" value={String(d)} unit="cm · 厚度" />
        <ParamTile symbol="n" value={halfLayers([[mat, d]]).toFixed(0)} unit="个半值层" />
      </div>
      <p className="mt-2 text-center text-[13px] text-white/60 tabular-nums">n = {d} ÷ {HVL[mat]} = {halfLayers([[mat, d]]).toFixed(0)}，剩 (1/2)<sup>{halfLayers([[mat, d]]).toFixed(0)}</sup></p>
      <H>透过率随厚度的变化</H>
      <Chart x={[0, 24]} y={[0, 100]} yTicks={[0, 25, 50, 100]} xTicks={[0, 6, 12, 18, 24]} xLabel="厚度 cm" yLabel="透过率 %" h={158}
        series={(['soft', 'bone', 'lung'] as Tissue[]).map(m => ({ pts: rows.some(r => r.startsWith(m)) ? curve(m) : [], color: COL[m], faint: m !== mat }))}
        dots={rows.map(r => { const m = r.slice(0, 4) as Tissue, q = STEPS[m][+r.slice(4)]; return [q, transmit([[m, q]]) * 100] })} />
      <Legend items={[[COL.soft, '软组织 3.5'], [COL.bone, '骨 1.2'], [COL.lung, '肺 12']]} />
      <p className="mt-1.5 text-center text-[12px] text-white/45">后面的数是半值层（cm，示意）</p>
    </Glass>}
    actions={<>
      <LabButton primary={next !== 'rec'} pulse={next === 'fire'} disabled={fire} onClick={shoot}>曝光</LabButton>
      <LabButton pulse={next === 'thick'} disabled={fire || step >= STEPS[mat].length - 1} onClick={thicker}>加厚一档</LabButton>
      <LabButton primary={next === 'rec'} pulse={next === 'rec'} disabled={!seen || got} onClick={record}>记录</LabButton>
    </>}
    extras={<Control label="材料"><Segmented label="材料" pulse={next === 'mat'} want={todo?.[0] ?? null} disabled={fire} value={mat} onChange={m => pick(m as Tissue, 0)} options={[{ value: 'soft', label: '软组织' }, { value: 'bone', label: '骨' }, { value: 'lung', label: '肺' }]} /></Control>}
  />
}
