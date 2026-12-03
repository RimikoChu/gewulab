// 激素调节和稳态 · 第 1 课 细胞生活在哪里：跟着一个水分子在三种液体之间走一圈；把六样物质分一分；把血浆蛋白调少，看组织水肿。
import { useEffect, useState } from 'react'
import { Glass, LabButton, LabShell, LessonBlock, type Task } from '@/components/lab/lab-shell'
import { cn } from '@/lib/utils'
import { useTasks } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { useStory } from './kit'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { ARROWS, FLUIDS, THINGS, TRIP, inMilieu } from './physics'
import Scene1 from './scene1'
import { Finale, H, Row } from './ui'
import { VOICE } from './voice'

const TASKS: Task[] = [
  { id: 'valve', text: '让水分子渗出血管、进淋巴管，再试着往回走', note: '淋巴管的瓣只朝里开：淋巴液退不回组织液' },
  { id: 'trip', text: '走完一圈，再走一次“组织液 → 血浆”', note: `${ARROWS} 条箭头都走通了：只有血浆和组织液之间是双向的` },
  { id: 'sort', text: '把六样物质分一分：哪些在内环境里', note: '细胞里面的、消化道里的，都不算内环境的成分' },
  { id: 'swell', text: '把血浆蛋白调少，看组织液怎样变', note: '水留在细胞之间回不去，组织液增多：组织水肿' },
]
const MS = 2.3       // 一步走几秒

export default function Lesson1() {
  const T = useTasks('gewu:hormone:1', TASKS)
  const story = useStory(), back = useStory()
  const [step, setStep] = useState(0)                  // 已经走了几步（0–4）
  const [tried, setTried] = useState(false)
  const [sel, setSel] = useState<string | null>(null)
  const [placed, setPlaced] = useState<string[]>([])
  const [wrong, setWrong] = useState<string | null>(null)
  const [low, setLow] = useState(false)
  const [lowSeen, setLowSeen] = useState(false)
  const busy = story.busy || back.busy
  const arrived = story.busy ? step - 1 : step          // 走到位的步数
  const go = () => { if (busy || step >= 4) return; setStep(step + 1); back.reset(); story.play(step + 1, 1 / MS) }
  const tryBack = () => { if (busy) return; if (step !== 2) { setWrong('要先进到毛细淋巴管里，才能试往回走'); return } back.reset(); back.play(1, 0.45) }
  useEffect(() => { if (back.now >= 1 && !tried) { setTried(true); T.check(i => i === 'valve') } }, [back.now])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (arrived >= 4) T.check(i => i === 'trip') }, [arrived])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (placed.length === THINGS.length) T.check(i => i === 'sort') }, [placed.length])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!low) return; const t = setTimeout(() => { setLowSeen(true); T.check(i => i === 'swell') }, 3200); return () => clearTimeout(t) }, [low])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!wrong) return; const t = setTimeout(() => setWrong(null), 3800); return () => clearTimeout(t) }, [wrong])
  const left = THINGS.filter(t => !placed.includes(t.id))
  const put = (inside: boolean) => {
    const t = THINGS.find(x => x.id === sel); if (!t) { setWrong('先点一样物质'); return }
    if (inMilieu(t) !== inside) { setWrong(`${t.name}${t.why}`); return }
    const next = [...placed, t.id]; setPlaced(next); setSel(THINGS.find(x => !next.includes(x.id))?.id ?? null); setWrong(null)
  }
  const reset = () => { story.reset(); back.reset(); setStep(0); setTried(false); setSel(null); setPlaced([]); setWrong(null); setLow(false); setLowSeen(false); T.reset() }
  const sorting = step >= 4 && !busy && left.length > 0
  const auto = () => {
    if (!sorting) return false
    if (!sel) { setSel(left[0].id); return true }
    put(inMilieu(THINGS.find(t => t.id === sel)!)); return true
  }
  useEffect(() => {
    const on = (e: KeyboardEvent) => { if (e.key === 'ArrowLeft') put(true); else if (e.key === 'ArrowRight') put(false); else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { if (left.length) { const i = left.findIndex(t => t.id === sel); setSel(left[(i + (e.key === 'ArrowDown' ? 1 : left.length - 1)) % left.length].id) } } else if (e.key === ' ') go(); else return; e.preventDefault() }
    window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on)
  })

  const pos = back.busy ? '淋巴液' : arrived < 1 ? (busy ? '血浆，正在渗出' : '血浆') : FLUIDS[arrived === 4 ? 'plasma' : TRIP[arrived - 1][1]]
  const next: 'go' | 'back' | 'low' | null = busy ? null : step < 2 ? 'go' : step === 2 && !tried ? 'back' : step < 4 ? 'go' : left.length ? null : !low ? 'low' : null
  const hint = wrong ?? (T.finale || !T.current ? '三种液体构成内环境，细胞通过它和外界交换物质。'
    : busy ? (back.busy ? '它往回走，碰到了瓣…' : '水分子在走…')
    : step === 0 ? '水分子在血管里。让它从血浆渗出去' : step === 1 ? '它到了组织液。再往前走' : step === 2 && !tried ? '进了毛细淋巴管。它还能退回组织液吗？试一试'
    : step === 2 ? '瓣只朝里开，退不回去。继续往前走' : step === 3 ? '淋巴液汇入了血浆。再渗出去一次，看它能不能直接回来'
    : left.length ? '把六样物质分一分：哪些在内环境里？' : !low ? '血浆蛋白少了，会怎么样？' : '细胞之间的液体正在变多…')

  return <LabShell title={TITLE} lessons={LESSONS} current="1" narration={voiced(NARRATION['1'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={reset} hint={hint} actionsLabel="水分子和血浆蛋白" autoStep={auto}
    stage={<Scene1 story={story} back={back} swell={low ? 1 : 0} passed={[arrived >= 1, arrived >= 2, arrived >= 3, arrived >= 4]} placed={placed} pos={pos} />}
    lesson={<LessonBlock no="1" title="细胞生活在哪里" concept="细胞通过内环境与外界进行物质交换" tasks={TASKS} done={T.done} current={T.current?.id}
      theory={<>
        <p>体液包括细胞内液（约占 2/3）和细胞外液（约占 1/3）。细胞外液主要是血浆、组织液和淋巴液，它们构成的液体环境叫<b>内环境</b>。</p>
        <p className="mt-2">血浆和组织液可以互相渗透；组织液进入毛细淋巴管，成为淋巴液；淋巴液最后汇入血浆。</p>
        <p className="mt-2">内环境的理化性质主要有三样：渗透压、酸碱度和温度。血浆蛋白能把水留在血管里，它少了，水就留在组织液里，人会浮肿。</p>
      </>} />}
    finale={T.finale && <Finale kicker="四项任务都完成了" title="血浆、组织液、淋巴液构成内环境" text="血浆和组织液互相渗透，组织液进入淋巴管成为淋巴液，淋巴液再汇入血浆。细胞通过内环境与外界进行物质交换。" notes="模型放大了很多倍，大小比例是示意。" />}
    panel={<Glass className="px-4 py-4">
      <div className="grid grid-cols-2 gap-2 text-center">
        <div><div className="text-[13px] text-white/60">走通的箭头</div><div className="mt-1 text-[34px] leading-none font-bold tabular-nums">{arrived}<span className="ml-1 text-[15px] font-medium text-white/55">/ {ARROWS}</span></div></div>
        <div><div className="text-[13px] text-white/60">分对的物质</div><div className="mt-1 text-[34px] leading-none font-bold tabular-nums">{placed.length}<span className="ml-1 text-[15px] font-medium text-white/55">/ {THINGS.length}</span></div></div>
      </div>
      <H>六样物质：点一样，再点它该去哪边</H>
      <div className={cn('grid grid-cols-3 gap-1.5 rounded-xl', sorting && !sel && 'lab-pulse')}>{THINGS.map(t => { const ok = placed.includes(t.id); return <button key={t.id} disabled={ok} aria-pressed={sel === t.id} onClick={() => setSel(t.id)}
        className={cn('h-11 rounded-xl text-[13.5px] font-medium transition-colors', ok ? (inMilieu(t) ? 'bg-[#35c7b3]/25 text-[#7fe3d4]' : 'bg-white/5 text-white/40') : sel === t.id ? 'bg-white text-[#10151a]' : 'bg-white/10 text-white/85 hover:bg-white/18')}>{t.name}</button> })}</div>
      <div className="mt-2 grid grid-cols-2 gap-1.5">
        <LabButton className="px-2 text-[14px]" pulse={sorting && !!sel} disabled={!sel} onClick={() => put(true)}>内环境里有</LabButton>
        <LabButton className="px-2 text-[14px]" pulse={sorting && !!sel} disabled={!sel} onClick={() => put(false)}>内环境里没有</LabButton>
      </div>
      <H>内环境的成分和性质</H>
      <div className="flex flex-col gap-1.5">
        <Row name="血浆" text="大部分是水，还有蛋白质、无机盐、葡萄糖等" />
        <Row name="酸碱度" text="血浆 pH 7.35–7.45" />
        <Row name="渗透压" text="主要和无机盐、蛋白质的含量有关" />
        <Row name="组织液" text={lowSeen ? '增多：组织水肿' : low ? '正在增多' : '正常'} on={low} />
      </div>
    </Glass>}
    actions={<>
      <LabButton primary={next !== 'back' && next !== 'low'} pulse={next === 'go'} disabled={busy || step >= 4} onClick={go}>走下一步</LabButton>
      <LabButton primary={next === 'back'} pulse={next === 'back'} disabled={busy || step !== 2} onClick={tryBack}>试着往回走</LabButton>
      <LabButton primary={next === 'low'} pulse={next === 'low'} disabled={busy} onClick={() => setLow(v => !v)}>{low ? '血浆蛋白恢复' : '调少血浆蛋白'}</LabButton>
    </>}
    extras={null}
  />
}
