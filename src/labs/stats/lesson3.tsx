// 统计和概率分布 · 第 3 课 哪台机床更稳（平均数和中位数；方差和标准差；极端值的影响）
import { useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import Scene3 from './scene3'
import { useKeys, useMotion } from './hooks'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { BLANK, FIRST, fmt, mean, median, sgn, um, variance } from './physics'
import type { InspectState, McKey } from './lathe'
import { Big, Table } from './ui'

const TASKS: Task[] = [
  { id: 'A', text: '机床 A 测 5 件，算平均数、方差、标准差', note: '10.000 mm，40 μm²，6.32 μm' },
  { id: 'C', text: '机床 C 测 5 件，再算一遍', note: '平均数一样，标准差 20 μm，是 A 的三倍多' },
  { id: 'blank', text: '往机床 A 的 5 件里混进一件毛坯（10.200 mm）', note: '平均数变成 10.033 mm，中位数还是 10.000 mm' },
]
const BASE: Record<McKey, number[]> = { A: FIRST.A.map(um), C: FIRST.C.map(um) }
const BLANK_U = um(BLANK)
const NAME: Record<McKey, string> = { A: '机床 A', C: '机床 C' }
const same = (a: number[], b: number[]) => a.every((x, i) => x === b[i])

export default function Lesson3() {
  const [m, setM] = useState<McKey>('A')
  const [vals, setVals] = useState<Record<McKey, number[]>>({ A: [...BASE.A], C: [...BASE.C] })
  const [measured, setMeasured] = useState<Record<McKey, boolean>>({ A: false, C: false })
  const [calc, setCalc] = useState<Record<'A' | 'C' | 'blank', boolean>>({ A: false, C: false, blank: false })
  const [blank, setBlank] = useState(false)
  const [sel, setSel] = useState(4)
  const Mo = useMotion(0), Sq = useMotion(0), Bl = useMotion(0)
  const T = useTasks('gewu:stats:3', TASKS)
  const busy = Mo.busy || Sq.busy || Bl.busy

  const withBlank = blank && m === 'A'
  const arr = withBlank ? [...vals.A, BLANK_U] : vals[m]
  const calcKey: 'A' | 'C' | 'blank' = withBlank ? 'blank' : m
  const choose = (k: McKey) => { if (busy) return; setM(k); Sq.jump(calc[k] && !(k === 'A' && blank) ? 1 : calc.blank && k === 'A' && blank ? 1 : 0) }
  const measure = () => {
    if (busy || (measured[m] && same(vals[m], BASE[m]))) return
    setVals(v => ({ ...v, [m]: [...BASE[m]] })); setCalc(c => ({ ...c, [calcKey]: false })); Sq.jump(0); Mo.jump(0)
    Mo.go(5, 1.15, () => setMeasured(x => ({ ...x, [m]: true })))
  }
  const doCalc = () => {
    if (busy || !measured[m] || calc[calcKey]) return
    Sq.jump(0); Sq.go(1, 0.7, () => {
      setCalc(c => ({ ...c, [calcKey]: true }))
      const orig = same(vals[m], BASE[m])
      if (orig) T.check(id => id === calcKey)
    })
  }
  const toggleBlank = () => {
    if (busy || m !== 'A' || !measured.A) return
    const on = !blank; setBlank(on); setCalc(c => ({ ...c, blank: false })); Sq.jump(on ? 0 : calc.A ? 1 : 0)
    Bl.jump(on ? 0 : 1); Bl.go(on ? 1 : 0, 0.8)
  }
  const resetAll = () => { setM('A'); setVals({ A: [...BASE.A], C: [...BASE.C] }); setMeasured({ A: false, C: false }); setCalc({ A: false, C: false, blank: false }); setBlank(false); setSel(4); Mo.jump(0); Sq.jump(0); Bl.jump(0); T.reset() }
  const nudge = (k: number, u: number) => { if (busy || !measured[m]) return; setVals(v => ({ ...v, [m]: v[m].map((x, i) => (i === k ? Math.max(-40, Math.min(60, u)) : x)) })); setSel(k) }
  useKeys(['ArrowLeft', 'ArrowRight', 'Tab'], key => {
    if (busy || !measured[m]) return
    if (key === 'Tab') { setSel(i => (i + 1) % 5); return }
    nudge(sel, vals[m][sel] + (key === 'ArrowLeft' ? -1 : 1))
  })

  const task = T.current
  const want: McKey = task?.id === 'C' ? 'C' : 'A'
  const { hint, next }: { hint: string; next: 'mc' | 'measure' | 'calc' | 'blank' | null } = (() => {
    if (Mo.busy) return { hint: '零件一只只推到千分表下，表针摆一下…', next: null }
    if (Sq.busy) return { hint: '每只零件到平均数拉一段粉色线，线上立起一块方板…', next: null }
    if (Bl.busy) return { hint: '毛坯放上刻度尺，平均数线跟着挪…', next: null }
    if (!task) return { hint: '拖一只零件，看方差怎么变（Tab 换零件，←→ 每次 0.001 mm）', next: null }
    if (m !== want) return { hint: `在“机床”里选“${NAME[want]}”`, next: 'mc' }
    if (!measured[m] || !same(vals[m], BASE[m])) return { hint: `测 5 件：${NAME[m]}的首件逐只过千分表`, next: 'measure' }
    if (task.id === 'blank' && !blank) return { hint: '混进一件毛坯：没加工到位，直径 10.200 mm', next: 'blank' }
    if (!calc[calcKey]) return task.id === 'blank' ? { hint: '算方差：毛坯把平均数拉走了多少？', next: 'calc' } : { hint: '算方差：每只零件偏差的平方，再求平均', next: 'calc' }
    return { hint: `在“机床”里选“${NAME[want]}”`, next: 'mc' }
  })()

  // 千分表下的零件、已经测到的零件
  const nShown = measured[m] ? 5 : Mo.busy ? Math.floor(Mo.v) : 0
  const under = Mo.busy && Mo.v < 5 ? Math.floor(Mo.v) : null
  const devs: (number | null)[] = vals[m].map((u, k) => (k < nShown || k === under ? u : null))
  if (withBlank || Bl.busy) devs.push(BLANK_U)
  const ready = measured[m] && !Mo.busy
  const mu = mean(arr), base5 = mean(vals[m])
  const shownMean = Bl.busy ? base5 + (mean([...vals.A, BLANK_U]) - base5) * Bl.v : mu
  const v = variance(arr), sd = Math.sqrt(v), med = median(arr)
  const showSq = ready && (calc[calcKey] || Sq.busy)
  const st: InspectState = { devs, under, mean: ready ? shownMean : null, median: ready ? med : null, sq: showSq ? (Sq.busy ? Sq.v : 1) : 0, sd: showSq ? sd : null, blank: withBlank || Bl.busy, sel: ready && task === undefined ? sel : null, onDrag: ready && !busy ? nudge : undefined }
  const mm = (u: number) => fmt(10 + u / 1000, 3)
  const done = calc[calcKey] && ready

  return (
    <LabShell title="统计和概率分布" lessons={LESSONS} current="3" narration={voiced(NARRATION['3'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="首件检验"
      stage={<Scene3 m={m} s={st} wide={withBlank || Bl.busy} />}
      lesson={<LessonBlock no="3" title="哪台机床更稳" concept="平均数一样，还要看散不散" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>一组数 x₁, x₂, …, xₙ 的平均数是 x̄。每个数减去平均数叫<b className="text-white">偏差</b>。按教材的定义，<b className="text-white">方差</b> s² = [(x₁ − x̄)² + (x₂ − x̄)² + … + (xₙ − x̄)²] ÷ n，<b className="text-white">标准差</b> s 是方差的算术平方根。</p>
          <p className="mt-2">画面上每块粉色方板的边长是一个偏差，面积是偏差的平方；方差就是这几块方板的平均面积，标准差是平均方板的边长。</p>
          <p className="mt-2">标准差越小，数据越集中在平均数附近。平均数受极端值影响大，中位数只看排在中间的数，受影响小。</p>
        </>} />}
      finale={T.finale && (
        <Glass className="px-5 py-4">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">两台机床比完了</p>
          <p className="mt-1.5 text-[19px] leading-snug font-bold">两台机床平均直径都是 10.000 mm，可机床 C 的标准差是机床 A 的三倍多，A 更稳。混进一件毛坯，平均数被拉走了，中位数没动。</p>
        </Glass>
      )}
      panel={
        <Glass className="px-4 py-4">
          <Big cap="方差 s²" value={done ? fmt(v, v % 1 ? 2 : 0) : '—'} unit={done ? 'μm²' : undefined} color={done ? '#ff7ab6' : undefined} />
          <div className="mt-4 grid grid-cols-3 gap-2">
            <ParamTile symbol="x̄" value={ready ? mm(mu) : '—'} unit="mm · 平均数" />
            <ParamTile symbol="s" value={done ? fmt(sd, 2) : '—'} unit="μm · 标准差" />
            <ParamTile symbol="中" value={ready ? mm(med) : '—'} unit="mm · 中位数" />
          </div>
          {ready && <Table title={`${NAME[m]}的首件${withBlank ? '（混进一件毛坯）' : ''}`} head={['读数（mm）', '偏差（μm）', '偏差²']} hi={task === undefined ? sel : undefined}
            rows={[...arr.map(u => [mm(u), sgn(u - mu, (u - mu) % 1 ? 1 : 0), done ? fmt((u - mu) ** 2, (u - mu) % 1 ? 1 : 0) : '']), ...(done ? [[<b>平均</b>, '', <b className="text-[#ff7ab6]">{fmt(v, v % 1 ? 2 : 0)}</b>]] : [])]} />}
          {calc.A && calc.C && <p className="row-in mt-3 text-[13.5px] text-white/75">机床 A：s ≈ 6.32 μm；机床 C：s = 20 μm。</p>}
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'measure'} pulse={next === 'measure'} onClick={measure} disabled={busy || (measured[m] && same(vals[m], BASE[m]))}>测 5 件</LabButton>
        <LabButton primary={next === 'calc'} pulse={next === 'calc'} onClick={doCalc} disabled={busy || !ready || calc[calcKey]}>算方差</LabButton>
        <LabButton primary={next === 'blank'} pulse={next === 'blank'} onClick={toggleBlank} disabled={busy || m !== 'A' || !measured.A}>{blank ? '拿走毛坯' : '混进一件毛坯'}</LabButton>
      </>}
      extras={
        <Control label="机床">
          <Segmented label="机床" pulse={next === 'mc'} want={want} value={m} disabled={busy} onChange={x => choose(x as McKey)} options={[{ value: 'A', label: '机床 A' }, { value: 'C', label: '机床 C' }]} />
        </Control>
      }
    />
  )
}
