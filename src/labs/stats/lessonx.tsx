// 统计和概率分布 · 拓展课：次品是谁做的（全概率公式、贝叶斯公式）· 钉板（二项分布趋近正态分布）。随堂检测不考。
import { useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import SceneX from './scenex'
import { useMotion } from './hooks'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { bayes, binomMean, binomVar, fmt, galton, galtonBalls, galtonTheory, mean, RATES, SHARES, totalProb, variance } from './physics'
import { Big, Table } from './ui'

type Topic = 'trace' | 'galton'
const TASKS: Task[] = [
  { id: 'total', text: '摆出 1000 件，挑出次品，算整批的次品率', note: '0.5 × 0.01 + 0.3 × 0.02 + 0.2 × 0.05 = 0.021' },
  { id: 'bayes', text: '按机床分色：一件次品最可能来自哪台？', note: 'C：0.476。产量最小的那台，反倒最可能' },
  { id: 'balls', text: '钉板：放 1 颗，再放到 1000 颗', note: '中间多、两边少：往右的格数服从 B(10, 0.5)' },
  { id: 'curve', text: '盖上正态曲线', note: '均值 5、方差 2.5：二项分布的样子越来越像正态分布' },
]
const NAME: Record<Topic, string> = { trace: '次品是谁做的', galton: '钉板' }
const FINAL = galton(10, 1000), THEORY = galtonTheory(1000), ALLB = galtonBalls(10, 1000)
const MC = ['A', 'B', 'C']

export default function LessonX() {
  const [topic, setTopic] = useState<Topic>('trace')
  const [step, setStep] = useState(0)           // 追溯：0 没摆，1 摆出，2 挑出，3 分色
  const [curve, setCurve] = useState(false)
  const Sh = useMotion(0), Pk = useMotion(0), Co = useMotion(0), G = useMotion(0)
  const [fly, setFly] = useState(0)
  const T = useTasks('gewu:stats:x', TASKS)
  const busy = Sh.busy || Pk.busy || Co.busy || G.busy

  const show = () => { if (busy || step > 0) return; Sh.jump(0); Sh.go(1, 0.6, () => setStep(1)) }
  const pick = () => { if (busy || step !== 1) return; Pk.go(1, 0.45, () => { setStep(2); T.check(id => id === 'total') }) }
  const color = () => { if (busy || step !== 2) return; Co.go(1, 1.5, () => { setStep(3); T.check(id => id === 'bayes') }) }
  const one = () => { if (busy || G.v >= 1) return; setFly(1); G.jump(0); G.go(1, 0.55, () => setFly(0)) }
  const many = () => { if (busy || G.v < 1 || G.v >= 1000) return; setFly(12); G.go(1000, 190, () => { setFly(0); T.check(id => id === 'balls') }) }
  const cover = () => { if (busy || G.v < 1000 || curve) return; setCurve(true); T.check(id => id === 'curve') }
  const choose = (t: Topic) => { if (busy) return; setTopic(t) }
  const resetAll = () => { setTopic('trace'); setStep(0); setCurve(false); setFly(0); Sh.jump(0); Pk.jump(0); Co.jump(0); G.jump(0); T.reset() }

  const task = T.current
  const want: Topic = task?.id === 'balls' || task?.id === 'curve' ? 'galton' : task ? 'trace' : topic
  const { hint, next }: { hint: string; next: 'a' | 'b' | 'c' | 't' | null } = (() => {
    if (Sh.busy) return { hint: '三台机床的零件一盘盘摆出来…', next: null }
    if (Pk.busy) return { hint: '带红圈的次品一件件挑出来，排成一排…', next: null }
    if (Co.busy) return { hint: '按是哪台机床做的，给次品涂上颜色…', next: null }
    if (G.busy) return { hint: G.v < 1 ? '钢珠碰一排钉子，往左或往右各一半…' : '钢珠一颗颗落下来…', next: null }
    if (!task) return { hint: '换到另一个专题再看一遍，或者按“重做本课”', next: null }
    if (topic !== want) return { hint: `在“专题”里选“${NAME[want]}”`, next: 't' }
    if (task.id === 'total') return step === 0 ? { hint: '摆出 1000 件：A 500 件、B 300 件、C 200 件', next: 'a' } : { hint: '挑出次品：整批里一共有几件？', next: 'b' }
    if (task.id === 'bayes') return { hint: '按机床分色：拿到一件次品，它是哪台机床做的？', next: 'c' }
    if (task.id === 'balls') return G.v < 1 ? { hint: '放 1 颗：看它走过 10 排钉子', next: 'a' } : { hint: '放到 1000 颗：看钢珠堆成什么样', next: 'b' }
    return { hint: '盖上曲线：均值 5、方差 2.5 的正态曲线', next: 'c' }
  })()

  const btns = topic === 'trace'
    ? [{ k: 'a', label: '摆出 1000 件', on: show, dis: busy || step > 0 }, { k: 'b', label: '挑出次品', on: pick, dis: busy || step !== 1 }, { k: 'c', label: '按机床分色', on: color, dis: busy || step !== 2 }]
    : [{ k: 'a', label: '放 1 颗', on: one, dis: busy || G.v >= 1 }, { k: 'b', label: '放到 1000 颗', on: many, dis: busy || G.v < 1 || G.v >= 1000 }, { k: 'c', label: '盖上曲线', on: cover, dis: busy || G.v < 1000 || curve }]
  const nDrop = Math.floor(G.v), drawn = ALLB.slice(0, nDrop)
  const tot = totalProb(SHARES, RATES)

  return (
    <LabShell title="统计和概率分布" lessons={LESSONS} current="x" narration={voiced(NARRATION['x'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel={topic === 'trace' ? '追溯台' : '钉板'}
      stage={<SceneX topic={topic} trace={{ show: step >= 1 ? 1 : Sh.v, pick: step >= 2 ? 1 : Pk.v, color: step >= 3 ? 1 : Co.v }} galtonS={{ dropped: G.v, flying: fly, curve }} counts={nDrop >= 1000 ? FINAL : null} />}
      lesson={<LessonBlock no="拓展" title="次品是谁做的 · 钉板" concept="先算整体，再倒过来追来源" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p><b className="text-white">全概率公式</b>：三台机床的产量占 50%、30%、20%，次品率 1%、2%、5%。随手拿一件是次品的概率 P(B) = Σ P(Aᵢ)P(B | Aᵢ) = 0.021。</p>
          <p className="mt-2"><b className="text-white">贝叶斯公式</b>：已经知道它是次品，它来自 C 的概率 P(C | B) = P(C)P(B | C) ÷ P(B) = 0.010 ÷ 0.021 ≈ 0.476。</p>
          <p className="mt-2"><b className="text-white">钉板</b>：每颗钢珠碰 10 次钉子，每次往左往右各一半，往右的格数 X ~ B(10, 0.5)，均值 5，方差 2.5。颗数多了，各格的颗数排成一口钟，和正态分布 N(5, 2.5) 的曲线很接近。</p>
        </>} />}
      finale={T.finale && (
        <Glass className="px-5 py-4">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">两个专题都做完了</p>
          <p className="mt-1.5 text-[19px] leading-snug font-bold">整批的次品率 0.021 是三台机床按产量加权的结果；拿到一件次品，最可能来自次品率最高的机床 C。钉板上 1000 颗钢珠堆成一口钟：二项分布的样子很像正态分布。</p>
        </Glass>
      )}
      panel={topic === 'trace'
        ? <Glass className="px-4 py-4">
            <Big cap="整批的次品率 P(B)" value={step >= 2 ? fmt(tot, 3) : '—'} color={step >= 2 ? '#ffb547' : undefined} />
            <div className="mt-4 grid grid-cols-3 gap-2">
              {[0, 1, 2].map(i => <ParamTile key={i} symbol={MC[i]} value={`${fmt(SHARES[i] * 100, 0)}%`} unit={`产量 · 次品率 ${fmt(RATES[i] * 100, 0)}%`} />)}
            </div>
            {step >= 2 && <Table title="1000 件里的次品" head={['机床', '件数', '次品', step >= 3 ? 'P(来自它 | 次品)' : '']} rows={[0, 1, 2].map(i => [MC[i], fmt(SHARES[i] * 1000, 0), fmt(SHARES[i] * RATES[i] * 1000, 0), step >= 3 ? fmt(bayes(SHARES, RATES, i), 3) : ''])} />}
            {step >= 2 && <p className="row-in mt-3 text-[13px] leading-relaxed text-white/75">P(B) = 0.5 × 0.01 + 0.3 × 0.02 + 0.2 × 0.05 = 0.005 + 0.006 + 0.010 = 0.021</p>}
            {step >= 3 && <p className="row-in mt-2 text-[13px] leading-relaxed text-white/75">P(C | B) = 0.010 ÷ 0.021 ≈ 0.476：C 的产量最少，次品率却最高</p>}
          </Glass>
        : <Glass className="px-4 py-4">
            <Big cap="已经落下的钢珠" value={String(nDrop)} unit="颗" />
            <div className="mt-4 grid grid-cols-3 gap-2">
              <ParamTile symbol="n" value="10" unit="排钉子" />
              <ParamTile symbol="x̄" value={nDrop >= 1000 ? fmt(mean(drawn), 3) : '—'} unit={`平均 · 理论 ${fmt(binomMean(10, 0.5), 0)}`} />
              <ParamTile symbol="s²" value={nDrop >= 1000 ? fmt(variance(drawn), 3) : '—'} unit={`方差 · 理论 ${fmt(binomVar(10, 0.5), 1)}`} />
            </div>
            {nDrop >= 1000 && <Table title="各格的颗数" head={['格', '颗数', '理论']} rows={FINAL.map((c, k) => [String(k), String(c), fmt(THEORY[k], 1)])} />}
          </Glass>}
      actions={<>{btns.map(b => <LabButton key={b.k} primary={next === b.k} pulse={next === b.k} onClick={b.on} disabled={b.dis}>{b.label}</LabButton>)}</>}
      extras={
        <Control label="专题">
          <Segmented label="专题" pulse={next === 't'} want={want} value={topic} disabled={busy} onChange={v => choose(v as Topic)} options={[{ value: 'trace', label: '次品是谁做的' }, { value: 'galton', label: '钉板' }]} />
        </Control>
      }
    />
  )
}
