// 物质进出细胞 · 第 7 课 大分子怎样进出：胞吞一次、胞吐三次，数细胞膜面积的变化；看一个蛋白质分泌出去穿过了几层膜；加呼吸抑制剂，囊泡不动了。
import { useEffect, useState } from 'react'
import { Glass, LabButton, LabShell, LessonBlock, ParamTile, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { useRun, type V3 } from './kit'
import { LESSONS, TITLE, goLesson } from './lessons'
import { GOLGI, VES, live, resetLive } from './mem'
import { NARRATION } from './narration'
import { AREA0, area, layers, lipidLayers, needsEnergy } from './physics'
import { BUD, Scene7, type Act } from './scene7'
import { Finale, H, Row } from './ui'
import { VOICE } from './voice'
import { MEM, Place } from './world'

const TASKS: Task[] = [
  { id: 'endo', text: '胞吞一次，看膜面积从 100 变成多少', note: '变成 99：一小块细胞膜变成了囊泡膜' },
  { id: 'exo', text: '胞吐两次，把两批蛋白质送出去', note: '每胞吐一次，膜面积加 1：囊泡膜并进了细胞膜' },
  { id: 'layers', text: '再胞吐一次，跟着一个蛋白质数它穿过了几层膜', note: '0 层：它一直在囊泡里，囊泡和细胞膜融合后直接到了外面。膜面积到了 102' },
  { id: 'block', text: '加呼吸抑制剂，再胞吐一次', note: '囊泡不动了：胞吞、胞吐要消耗能量' },
]
const P = (x: number, y: number, z = 0): V3 => [MEM[0] + x, MEM[1] + y, MEM[2] + z]

export default function Lesson7() {
  const [act, setAct] = useState<Act>({ kind: 'none' })
  const [endos, setEndos] = useState(0)
  const [exos, setExos] = useState(0)
  const [holding, setHolding] = useState(false)
  const [blocked, setBlocked] = useState(false)
  const [stuck, setStuck] = useState(false)
  const T = useTasks('gewu:membrane:7', TASKS)
  const run = useRun(act.kind === 'stuck' ? 2200 : 5600, () => {
    if (act.kind === 'endo') { setEndos(n => n + 1); setHolding(true); T.check(id => id === 'endo') }
    if (act.kind === 'exo') setExos(n => { const m = n + 1; T.check(id => (id === 'exo' && m >= 2) || (id === 'layers' && m >= 3)); return m })
    if (act.kind === 'stuck') { setStuck(true); T.check(id => id === 'block') }
    setAct({ kind: 'none' })
  })
  useEffect(() => () => resetLive(), [])
  useEffect(() => { live.mito = blocked ? 0.03 : 0.6 }, [blocked])
  const go = (kind: 'endo' | 'exo') => {
    if (blocked) { setAct({ kind: 'stuck' }); setTimeout(() => run.start(), 20); return }
    if (kind === 'exo') setHolding(false)
    setAct({ kind }); setTimeout(() => run.start(), 20)
  }
  const resetAll = () => { run.stop(); setAct({ kind: 'none' }); setEndos(0); setExos(0); setHolding(false); setBlocked(false); setStuck(false); T.reset(); resetLive() }

  const task = T.current, busy = run.busy
  const a = area(AREA0, endos, exos), tracing = exos >= 2
  const { hint, next }: { hint: string; next: 'endo' | 'exo' | 'block' | null } = (() => {
    if (!task) return { hint: '大分子靠囊泡进出，不穿过膜。', next: null }
    if (busy) return { hint: act.kind === 'endo' ? '颗粒贴上了膜，膜向里凹，把它包了进去…' : act.kind === 'exo' ? (tracing ? '跟着中间那个蛋白质的轨迹线看…' : '囊泡从高尔基体出发，贴上细胞膜…') : '囊泡抖了抖…', next: null }
    if (task.id === 'endo') return { hint: '膜外有一个大颗粒，哪种转运蛋白都运不动它。让细胞胞吞一次', next: 'endo' }
    if (task.id === 'exo') return { hint: exos === 0 ? '高尔基体送来了一个装着蛋白质的囊泡。胞吐一次' : `已经胞吐 ${exos} 次。再胞吐一次`, next: 'exo' }
    if (task.id === 'layers') return { hint: '再胞吐一次，跟着一个蛋白质看它穿过几层膜', next: 'exo' }
    return !blocked ? { hint: '加呼吸抑制剂，细胞呼吸停了', next: 'block' } : { hint: '加了呼吸抑制剂。再胞吐一次', next: 'exo' }
  })()

  const labels: Label[] = [
    { id: 'out', at: P(11.5, 4.2), ax: 0, className: 'scene-name', children: '细胞外' },
    { id: 'in', at: P(11.5, -10.6), ax: 0, className: 'scene-name', children: '细胞质' },
    { id: 'go', at: P(GOLGI[0] + 2.8, GOLGI[1] + 0.8, GOLGI[2] + 1), ax: 0, name: true, className: 'scene-name translate-x-2', children: '高尔基体' },
    { id: 'bud', at: P(BUD[0] + 2.4, BUD[1], BUD[2]), ax: 0, name: true, className: 'scene-name translate-x-2', children: '囊泡' },
    { id: 'a', at: P(VES.x + 5.5, 3.2, 0.4), ax: 0.5, className: 'scene-tag key -translate-y-full', children: <><small>细胞膜面积</small>{a}<small className="ml-1">相对值</small></> },
    ...(T.done.layers ? [{ id: 'z', at: P(VES.x + 2.2, 1.6, 1) as V3, ax: 0, className: 'scene-tag translate-x-2', children: '穿过 0 层膜' }] : []),
    ...(stuck ? [{ id: 'st', at: P(BUD[0] - 2.4, BUD[1] + 0.4, BUD[2]) as V3, ax: 1, className: 'scene-tag -translate-x-2', children: '没有能量，囊泡不动了' }] : []),
  ]
  return (
    <LabShell title={TITLE} lessons={LESSONS} current="7" narration={voiced(NARRATION['7'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="膜的右端"
      stage={<Place at="memE" labels={labels}><group position={MEM}><Scene7 act={act} p={run.p} endos={endos} exos={exos} holding={holding} trace={tracing && (act.kind === 'exo' || T.done.layers)} /></group></Place>}
      lesson={<LessonBlock no="7" title="大分子怎样进出" concept="大分子靠囊泡进出，不穿过膜" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p><b className="text-white">胞吞</b>：大分子与膜上的蛋白质结合，这部分细胞膜内陷形成小囊，小囊从细胞膜上分离下来形成囊泡，进入细胞内部。</p>
          <p className="mt-2"><b className="text-white">胞吐</b>：细胞内形成囊泡，囊泡移动到细胞膜处，与细胞膜融合，把大分子排出细胞。</p>
          <p className="mt-2">胞吞、胞吐都要消耗细胞呼吸所释放的能量，依赖膜的流动性。大分子一直待在囊泡里，没有穿过磷脂双分子层，所以穿过的膜是 0 层。</p>
        </>} />}
      finale={T.finale && <Finale kicker="吞进来、吐出去都看过了" title="大分子和颗粒靠胞吞、胞吐进出细胞：要消耗能量，依赖膜的流动性，穿过 0 层膜" text={`细胞膜面积 100 → ${area(AREA0, 1, 0)} → ${area(AREA0, 1, 3)}：胞吞时膜变成囊泡，胞吐时囊泡并回细胞膜。`} notes="膜面积是相对值，一个囊泡记 1；画面里分子和囊泡的大小是示意。" />}
      panel={
        <Glass className="px-4 py-4">
          <div className="text-center">
            <div className="text-[13px] text-white/60">细胞膜面积（相对值）</div>
            <div className="mt-1 text-[44px] leading-none font-bold tracking-tight tabular-nums">{a}</div>
            <div className="mt-1 text-[12px] text-white/50">原来 {AREA0} − 胞吞 {endos} 次 + 胞吐 {exos} 次</div>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <ParamTile symbol="胞吞" value={`${endos} 次`} unit="膜面积 −1 / 次" />
            <ParamTile symbol="胞吐" value={`${exos} 次`} unit="膜面积 +1 / 次" />
          </div>
          <H>大分子进出</H>
          <div className="flex flex-col gap-1.5">
            <Row name="穿过的膜" text={T.done.layers ? `${layers('exo')} 层（${lipidLayers('exo')} 层磷脂分子）` : '—'} on={T.done.layers} />
            <Row name="消耗能量" text={needsEnergy('exo') ? (stuck ? '要：没有能量就停了' : '要') : '不要'} on={stuck} />
            <Row name="依赖" text="膜的流动性" />
          </div>
        </Glass>
      }
      actions={<>
        <LabButton primary pulse={next === 'endo'} disabled={busy} onClick={() => go('endo')}>胞吞一次</LabButton>
        <LabButton pulse={next === 'exo'} disabled={busy} onClick={() => go('exo')}>胞吐一次</LabButton>
        <LabButton pulse={next === 'block'} disabled={busy || blocked || exos < 3} onClick={() => setBlocked(true)}>加呼吸抑制剂</LabButton>
      </>}
      extras={null}
    />
  )
}
