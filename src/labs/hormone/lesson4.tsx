// 激素调节和稳态 · 第 4 课 一杯糖水以后：喝葡萄糖水测四次血糖；空腹运动；换成胰岛 B 细胞受损再喝一次；在回路图上连成一圈。
import { useEffect, useState } from 'react'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from 'lucide-react'
import { Control, Glass, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { cn } from '@/lib/utils'
import { useTasks } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { useStory } from './kit'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { NORMAL, TESTS_DRINK, TESTS_RUN, fasting, glucagon, glucose, glycogen, insulin, peakOf, sugarAt, type Case, type Trial } from './physics'
import Scene4 from './scene4'
import { Finale, H, Legend, Chart } from './ui'
import { VOICE } from './voice'

const f1 = (x: number) => x.toFixed(1)
const TASKS: Task[] = [
  { id: 'healthy', text: '喝葡萄糖水，在 0、30、60、120 min 测血糖', note: `${TESTS_DRINK.map(t => f1(glucose(t, 'healthy'))).join('、')}：升上去又落回来` },
  { id: 'run', text: '空腹运动，看血糖和肝糖原怎样变', note: `降到 ${f1(fasting(30))} 又回升：胰岛 A 细胞亮了，肝糖原少了` },
  { id: 'damaged', text: '换成胰岛 B 细胞受损，再喝一次', note: `峰值 ${f1(peakOf('damaged').g)}，2 h 还有 ${f1(glucose(120, 'damaged'))}` },
  { id: 'loop', text: '在回路图上按顺序点四个箭头，连成一圈', note: '血糖的变化反过来调节胰岛素：这是反馈调节' },
]
type Key = 'healthy' | 'run' | 'damaged'
const keyOf = (t: Trial, c: Case): Key => t === 'run' ? 'run' : c
const NODES = ['血糖升高', '胰岛素增多', '血糖降低', '胰岛素减少']

export default function Lesson4() {
  const T = useTasks('gewu:hormone:4', TASKS)
  const [who, setWho] = useState<Case>('healthy')
  const [trial, setTrial] = useState<Trial | null>(null)
  const [idx, setIdx] = useState(0)                       // 已经测了几次
  const [rows, setRows] = useState<Record<Key, number[]>>({ healthy: [], run: [], damaged: [] })
  const [loop, setLoop] = useState(0)
  const [tip, setTip] = useState<string | null>(null)
  const drink = useStory(), clock = useStory()
  const tests = trial === 'run' ? TESTS_RUN : TESTS_DRINK
  const busy = drink.busy || clock.busy, ready = !!trial && !busy
  const t = trial ? clock.now : 0, g = trial ? sugarAt(trial, t, who) : sugarAt('drink', 0, who), ins = insulin(g, who), glu = glucagon(g)
  const begin = (k: Trial) => { if (busy) return; if (k === 'run' && who === 'damaged') { setTip('这一项让健康的受检者做：先把情形换成健康'); return } setTrial(k); setIdx(0); clock.reset(); drink.reset(); setRows(r => ({ ...r, [keyOf(k, who)]: [] })); drink.play(1, k === 'drink' ? 0.3 : 0.6) }
  const [pend, setPend] = useState<number | null>(null)
  const test = () => {
    if (!ready || idx >= tests.length) return
    const to = tests[idx]; setPend(to)
    if (to > clock.now) clock.play(to, (to - clock.now) / 2.6)
  }
  useEffect(() => {
    if (pend === null || clock.busy || clock.now < pend || !trial) return
    const k = keyOf(trial, who), n = [...rows[k], pend]; setRows({ ...rows, [k]: n }); setIdx(idx + 1); setPend(null)
    if (idx + 1 === tests.length) T.check(i => i === k)
  }, [pend, clock.busy, clock.now])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!tip) return; const x = setTimeout(() => setTip(null), 3600); return () => clearTimeout(x) }, [tip])
  const change = (c: Case) => { if (busy) return; setWho(c); setTrial(null); setIdx(0); clock.reset(); drink.reset() }
  const tap = (i: number) => { if (i !== loop) { setTip(i < loop ? '这一个已经连上了' : '从“血糖升高”开始，顺着箭头一个一个点'); return } setLoop(i + 1); if (i === 3) T.check(x => x === 'loop') }
  const reset = () => { setWho('healthy'); setTrial(null); setIdx(0); setRows({ healthy: [], run: [], damaged: [] }); setLoop(0); setTip(null); setPend(null); drink.reset(); clock.reset(); T.reset() }
  useEffect(() => { const on = (e: KeyboardEvent) => { if ('1234'.includes(e.key)) tap(+e.key - 1); else if (e.key === ' ') { if (ready && idx < tests.length) test(); else return } else return; e.preventDefault() }; window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on) })

  const todo = T.current?.id as Key | 'loop' | undefined
  const want: Case | null = todo === 'damaged' ? 'damaged' : todo === 'healthy' || todo === 'run' ? 'healthy' : null
  const wantTrial: Trial | null = todo === 'run' ? 'run' : todo === 'healthy' || todo === 'damaged' ? 'drink' : null
  const going = trial === wantTrial && idx < tests.length
  const next: 'who' | 'drink' | 'run' | 'test' | null = busy || pend !== null || !want ? null : who !== want ? 'who' : going && trial ? 'test' : wantTrial
  const auto = () => { if (todo === 'loop' && !busy) { tap(loop); return true } return false }
  const hint = tip ?? (T.finale || !todo ? '血糖变了，激素跟着变；激素又把血糖拉回来。'
    : drink.busy ? (trial === 'run' ? '开始运动，骨骼肌消耗葡萄糖…' : '正在喝葡萄糖水…') : clock.busy ? (trial === 'run' ? '看胰岛 A 细胞和肝糖原…' : who === 'damaged' ? '胰岛 B 细胞几乎不分泌了，看血糖…' : '看胰岛 B 细胞和肝糖原…')
    : todo === 'loop' ? '在右边的回路图上，从“血糖升高”开始点四个箭头'
    : next === 'who' ? (want === 'damaged' ? '把情形换成胰岛 B 细胞受损' : '把情形换回健康') : next === 'drink' ? (who === 'damaged' ? '同样喝一杯葡萄糖水' : '空腹的受检者，先喝一杯葡萄糖水') : next === 'run' ? '要是不吃东西去运动呢？'
    : idx === 0 && trial === 'drink' ? (who === 'damaged' ? '先测一次：空腹的血糖就偏高' : '刚喝完，先测一次') : trial === 'run' ? (idx ? '再过一会儿，再测一次' : '运动 30 min，测一次') : idx === 1 ? (who === 'damaged' ? '30 min 再测一次，看它升到多少' : '过 30 min 再测一次') : idx === 2 ? (who === 'damaged' ? '到 60 min 了，看它开始落没有' : '到 60 min 再测一次') : who === 'damaged' ? '2 h 了，看它下来没有' : '2 h 测最后一次，看它回来没有')
  const curve = (k: Key, color: string, faint: boolean) => { const full = rows[k]; const cur = trial && keyOf(trial, who) === k; const end = cur ? clock.now : full.at(-1) ?? -1; return end < 0 || (!cur && !full.length) ? null : { color, faint, pts: Array.from({ length: 49 }, (_, i) => { const x = end * i / 48; return [x, k === 'run' ? fasting(x) : glucose(x, k)] as [number, number] }) } }
  const now = trial ? keyOf(trial, who) : null
  const series = ([['healthy', '#7fe3d4'], ['run', '#ffd86b'], ['damaged', '#ff8d7a']] as [Key, string][]).map(([k, c]) => curve(k, c, now !== null && now !== k)).filter(s => s !== null)
  const read = pend === null && trial && idx > 0 && !clock.busy ? f1(sugarAt(trial, tests[idx - 1], who)) : '--'
  const Arr = ({ i, children, className }: { i: number; children: React.ReactNode; className?: string }) => <button aria-label={`第 ${i + 1} 个箭头`} onClick={() => tap(i)} className={cn('grid h-11 w-11 place-items-center rounded-xl', i < loop ? 'bg-[#35c7b3] text-[#06231f]' : 'bg-white/10 text-white/70 hover:bg-white/20', todo === 'loop' && i === loop && 'lab-pulse', className)}>{children}</button>
  const Node = ({ i }: { i: number }) => <div className={cn('grid h-11 flex-1 place-items-center rounded-xl text-[13.5px] font-semibold', i <= loop && loop > 0 ? 'bg-[#35c7b3]/25 text-[#9ff0e3]' : 'bg-white/8 text-white/80')}>{NODES[i]}</div>

  return <LabShell title={TITLE} lessons={LESSONS} current="4" narration={voiced(NARRATION['4'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={reset} hint={hint} actionsLabel="受检者" autoStep={auto}
    stage={<Scene4 g={g} ins={ins} glu={glu} store={glycogen(ins, glu)} flow={ins > 130 ? 1 : glu > 130 ? -1 : 0} hurt={who === 'damaged'} raise={trial === 'drink' && drink.busy ? (drink.now > 0.04 && drink.now < 0.82 ? 1 : 0) : 0} cup={trial === 'drink' ? Math.max(0, 1 - Math.max(0, drink.now - 0.28) / 0.45) : 1} run={trial === 'run'} read={read}
      tag={!trial ? null : ins > 130 && who === 'healthy' ? '胰岛素增多' : glu > 130 ? '胰高血糖素增多' : null} />}
    lesson={<LessonBlock no="4" title="一杯糖水以后" concept="胰岛素降血糖，胰高血糖素升血糖" tasks={TASKS} done={T.done} current={T.current?.id}
      theory={<>
        <p>血糖的来源：食物中糖类的消化吸收、肝糖原分解、非糖物质转化。去向：氧化分解、合成糖原、转变成甘油三酯等。</p>
        <p className="mt-2">胰岛素是唯一能降低血糖的激素。胰高血糖素主要作用于肝，促进肝糖原分解和非糖物质转化，使血糖回升。两者作用相抗衡。</p>
        <p className="mt-2">血糖调节的结果又反过来影响这两种激素的分泌，这是<b>反馈调节</b>。</p>
      </>} />}
    finale={T.finale && <Finale kicker="三条曲线和回路图都完成了" title="激素调节血糖，血糖又反过来调节激素" text="血糖升高，胰岛 B 细胞分泌的胰岛素增多，血糖回落；血糖降低，胰岛 A 细胞分泌的胰高血糖素增多，血糖回升。" notes="曲线来自示意模型；胰岛和肝细胞放大了很多倍，不能用来判断某个人是否患病。" />}
    panel={<Glass className="px-4 py-4">
      <div className="grid grid-cols-3 gap-1 text-center">
        {([['血糖', f1(g), 'mmol/L'], ['胰岛素', ins.toFixed(0), '相对值'], ['胰高血糖素', glu.toFixed(0), '相对值']] as const).map(([n, v, u]) => <div key={n}><div className="text-[12.5px] text-white/60">{n}</div><div className="mt-1 text-[28px] leading-none font-bold tabular-nums">{v}</div><div className="mt-1 text-[11.5px] text-white/50">{u}</div></div>)}
      </div>
      <H>血糖随时间的变化（模型）· {t.toFixed(0)} min</H>
      <Chart x={[0, 120]} y={[0, 20]} yTicks={[0, 5, 10, 15, 20]} xTicks={[0, 30, 60, 90, 120]} xLabel="min" yLabel="血糖 / (mmol/L)" band={{ from: NORMAL[0], to: NORMAL[1], label: `正常空腹 ${NORMAL[0]}–${NORMAL[1]}` }} series={series} dots={[[t, g]]} h={160} />
      <Legend items={[['#7fe3d4', '健康，喝糖水'], ['#ffd86b', '空腹运动'], ['#ff8d7a', 'B 细胞受损']]} />
      <H>回路图{loop >= 4 ? '：连成了一圈' : '（键盘 1–4 也可以点）'}</H>
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center gap-1.5"><Node i={0} /><Arr i={0}><ArrowRight className="size-5" /></Arr><Node i={1} /></div>
        <div className="flex justify-between px-9"><Arr i={3}><ArrowUp className="size-5" /></Arr><Arr i={1}><ArrowDown className="size-5" /></Arr></div>
        <div className="flex items-center gap-1.5"><Node i={3} /><Arr i={2}><ArrowLeft className="size-5" /></Arr><Node i={2} /></div>
      </div>
    </Glass>}
    actions={<>
      <LabButton primary={next === 'drink'} pulse={next === 'drink'} disabled={busy} onClick={() => begin('drink')}>喝葡萄糖水</LabButton>
      <LabButton primary={next === 'run'} pulse={next === 'run'} disabled={busy} onClick={() => begin('run')}>空腹运动</LabButton>
      <LabButton primary={next === 'test'} pulse={next === 'test'} disabled={!ready || pend !== null || idx >= tests.length} onClick={test}>测一次</LabButton>
    </>}
    extras={<Control label="情形">
      <Segmented label="情形" pulse={next === 'who'} want={want} value={who} disabled={busy} onChange={c => change(c as Case)} options={[{ value: 'healthy', label: '健康' }, { value: 'damaged', label: 'B 细胞受损' }]} />
    </Control>}
  />
}
