// 统计和概率分布 · 第 4 课 一盒里有几件次品（n 次独立重复试验；二项分布；均值和方差；超几何分布）
import { useMemo, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import Scene4 from './scene4'
import { useKeys, useMotion } from './hooks'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { argmax, binomCdf, binomMean, binomVar, boxes, CASES, caseDist, comb, fmt, mean, P_BAD, tally, variance, type CaseKey } from './physics'
import { ON_DESK, stackAt, type CheckState } from './checker'
import { Big, Table } from './ui'

const TASKS: Task[] = [
  { id: 'box', text: '抽一盒，数次品；再连抽到 200 盒', note: '200 盒堆成偏向左边的小山，1 号仓最高' },
  { id: 'theory', text: '对上理论值：P(X = 0)、P(X = 1)、P(X = 2)', note: '0.3487、0.3874、0.1937；平均每盒 np = 1 件' },
  { id: 'accept', text: '算出“次品不超过 1 件就收货”的收货概率', note: 'P(X ≤ 1) = 0.3487 + 0.3874 = 0.7361' },
  { id: 'b20', text: '换成一盒 20 件，看最可能的次品数', note: '从 1 件变成 2 件，E(X) = 2' },
  { id: 'h20', text: '换成 20 件里正好 2 件次品，不放回地抽 10 件', note: 'P(X = 0) = 0.2368，不是 0.3487' },
]
const ALL = boxes(200)
const KEYS = Object.keys(CASES) as CaseKey[]
const SHORT: Record<CaseKey, string> = { b10: '一盒 10 件', b20: '一盒 20 件', h20: '20 件里抽 10 件' }
const rodsOf = (c: CaseKey) => caseDist(c).slice(0, 11).map(p => 200 * p)

export default function Lesson4() {
  const [kase, setKase] = useState<CaseKey>('b10')
  const [shown, setShown] = useState<CaseKey[]>([])
  const [sel, setSel] = useState<number | null>(null)
  const D = useMotion(0), N = useMotion(0), H = useMotion(20)
  const T = useTasks('gewu:stats:4', TASKS)
  const busy = D.busy || N.busy || H.busy
  const count = Math.floor(N.v)
  const one = () => { if (busy || count > 0) return; D.jump(0); D.go(3, 0.6, () => N.jump(1)) }
  const many = () => { if (busy || count < 1 || count >= 200) return; N.go(200, 34, () => T.check(id => id === 'box')) }
  const theory = () => {
    if (busy || shown.includes(kase) || (kase === 'b10' && count < 200)) return
    const fin = () => { setShown(s => [...s, kase]); T.check(id => (kase === 'b10' && (id === 'theory' || id === 'accept')) || id === kase) }
    if (kase === 'h20') { H.jump(20); H.go(10, 6, fin) } else fin()
  }
  const choose = (k: CaseKey) => { if (busy) return; setKase(k); setSel(null); H.jump(20) }
  const resetAll = () => { setKase('b10'); setShown([]); setSel(null); D.jump(0); N.jump(0); H.jump(20); T.reset() }
  useKeys(['ArrowLeft', 'ArrowRight'], k => { if (busy) return; setSel(x => Math.min(10, Math.max(0, (x ?? (k === 'ArrowLeft' ? 1 : -1)) + (k === 'ArrowLeft' ? -1 : 1)))) })

  const task = T.current
  const want: CaseKey = task?.id === 'b20' ? 'b20' : task?.id === 'h20' ? 'h20' : task ? 'b10' : kase
  const { hint, next }: { hint: string; next: 'one' | 'many' | 'theory' | 'case' | null } = (() => {
    if (D.busy) return { hint: '10 件依次过通止规，过不去的涂上红圈…', next: null }
    if (N.busy) return { hint: '一盒一盒抽下去…', next: null }
    if (H.busy) return { hint: '从浅盘里一件件拿走，不放回…', next: null }
    if (!task) return { hint: '点一只仓，看它的概率怎么算（←→ 换仓）', next: null }
    if (kase !== want) return { hint: `在“情形”里选“${SHORT[want]}”`, next: 'case' }
    if (task.id === 'box') return count < 1 ? { hint: '抽一盒：10 件逐件过通止规，数次品', next: 'one' } : { hint: '抽到 200 盒：看料盒堆成什么样', next: 'many' }
    if (task.id === 'theory' || task.id === 'accept') return { hint: '对上理论值：每只仓旁边升起 200 × P(X = k)', next: 'theory' }
    if (task.id === 'b20') return { hint: '对上理论值：一盒 20 件，次品数会怎样分布？', next: 'theory' }
    return { hint: '对上理论值：20 件里只有 2 件次品，抽走的不放回', next: 'theory' }
  })()

  const drawn = useMemo(() => ALL.slice(0, count).map(b => b.bad), [count])
  const stacks = kase === 'b10' ? tally(drawn, 10) : Array(11).fill(0) as number[]
  // 台上那一盒：抽第一盒时有动画；连抽时显示最近的一盒
  const cur = D.busy ? ALL[0] : count > 0 && count < 200 && N.busy ? ALL[count] : count > 0 ? ALL[count - 1] : ALL[0]
  let at: [number, number, number] | null = ON_DESK
  if (D.busy && D.v < 0.5) at = [ON_DESK[0] - 1.6 * (1 - D.v / 0.5), ON_DESK[1] - 0.04, ON_DESK[2]]
  else if (D.busy && D.v >= 2) { const t = D.v - 2, to = stackAt(ALL[0].bad, 0); at = [ON_DESK[0] + (to[0] - ON_DESK[0]) * t, ON_DESK[1] + (to[1] - ON_DESK[1]) * t + Math.sin(t * Math.PI) * 0.5, ON_DESK[2] + (to[2] - ON_DESK[2]) * t] }
  const checked = D.busy ? Math.max(0, Math.min(10, Math.floor((D.v - 0.5) / 1.5 * 10))) : count > 0 ? 10 : 0
  const st: CheckState = {
    stacks,
    desk: kase === 'h20' ? null : { bad: kase === 'b20' ? [...ALL[0].each, ...ALL[1].each] : cur.each, checked: kase === 'b20' ? 0 : checked, at: kase === 'b10' ? at : ON_DESK, n: kase === 'b20' ? 20 : 10 },
    rods: shown.includes(kase) ? rodsOf(kase) : null,
    ghost: kase !== 'b10' && shown.includes('b10') ? rodsOf('b10') : null,
    tray: kase === 'h20' ? Math.round(H.v) : null,
    sel, onSel: busy ? undefined : k => setSel(x => (x === k ? null : k)),
  }
  const C = CASES[kase], dist = caseDist(kase), n = C.n
  const formula = (k: number) => C.kind === 'binom'
    ? <>C({n}, {k}) × 0.1<sup>{k}</sup> × 0.9<sup>{n - k}</sup> = {fmt(dist[k], 4)}</>
    : <>C(2, {k}) × C(18, {10 - k}) ÷ C(20, 10) = {fmt(dist[k] ?? 0, 4)}</>
  const freq = tally(drawn, 5)
  const lastBad = count > 0 ? cur.bad : D.busy && D.v > 2 ? ALL[0].bad : null

  return (
    <LabShell title="统计和概率分布" lessons={LESSONS} current="4" narration={voiced(NARRATION['4'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="抽检"
      stage={<Scene4 s={st} kase={kase} count={kase === 'b10' ? count : 0} near={kase === 'h20'} desk={kase === 'b10' && count === 0 && (!D.busy || D.v < 2)} />}
      lesson={<LessonBlock no="4" title="一盒里有几件次品" concept="每件互不影响，次品数服从二项分布" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>一条老生产线，长期的次品率是 0.1。一盒 10 件，每件是不是次品互不影响，就是 10 次<b className="text-white">独立重复试验</b>。盒里的次品数 X 服从<b className="text-white">二项分布</b> X ~ B(10, 0.1)：</p>
          <p className="mt-2 font-formula italic text-white">P(X = k) = C(10, k) · 0.1<sup>k</sup> · 0.9<sup>10 − k</sup></p>
          <p className="mt-2">10 件里挑 k 件是次品，有 C(10, k) 种挑法；这 k 件是次品，其余都合格，概率是 0.1<sup>k</sup> × 0.9<sup>10 − k</sup>。均值 E(X) = np = 1，方差 D(X) = np(1 − p) = 0.9。</p>
          <p className="mt-2">如果总共只有 20 件、其中 2 件次品，不放回地抽 10 件，前面抽到什么会影响后面，次品数服从<b className="text-white">超几何分布</b>：P(X = k) = C(2, k) · C(18, 10 − k) ÷ C(20, 10)。</p>
        </>} />}
      finale={T.finale && (
        <Glass className="px-5 py-4">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">三种情形都对过了</p>
          <p className="mt-1.5 text-[19px] leading-snug font-bold">每件是不是次品互不影响，10 件里的次品数服从二项分布 B(10, 0.1)，平均每盒 1 件。总数很少又不放回时，前面抽到什么会影响后面，要用超几何分布。</p>
        </Glass>
      )}
      panel={
        <Glass className="px-4 py-4">
          {kase === 'b10'
            ? <Big cap={count >= 200 ? '200 盒平均每盒的次品数' : '这一盒的次品数'} value={count >= 200 ? fmt(mean(drawn), 3) : lastBad !== null ? String(lastBad) : '—'} unit="件" color="#ffb547" />
            : <Big cap={kase === 'b20' ? '最可能的次品数' : '一件次品都没抽到'} value={shown.includes(kase) ? (kase === 'b20' ? String(argmax(dist)) : fmt(dist[0], 4)) : '—'} unit={kase === 'b20' && shown.includes(kase) ? '件' : undefined} color="#3fd6e6" />}
          <div className="mt-4 grid grid-cols-3 gap-2">
            <ParamTile symbol="n" value={String(kase === 'b20' ? 20 : 10)} unit="件 · 每盒" />
            <ParamTile symbol="p" value={kase === 'h20' ? '2/20' : String(P_BAD)} unit="次品率" />
            <ParamTile symbol="盒" value={kase === 'b10' ? String(count) : '—'} unit="已抽的盒数" />
          </div>
          {kase === 'b10' && count > 0 && <Table title="次品数的分布" head={['k', '盒数', '频率', '概率']} hi={sel ?? undefined}
            rows={[0, 1, 2, 3, 4].map(k => [String(k), String(freq[k]), fmt(freq[k] / count, 3), shown.includes('b10') ? fmt(dist[k], 4) : ''])} />}
          {kase !== 'b10' && shown.includes(kase) && <Table title={kase === 'b20' ? 'B(20, 0.1) 的概率' : '不放回抽 10 件的概率'} head={['k', '概率', 'B(10, 0.1)']} hi={sel ?? undefined}
            rows={(kase === 'h20' ? [0, 1, 2] : [0, 1, 2, 3, 4]).map(k => [String(k), fmt(dist[k], 4), fmt(caseDist('b10')[k], 4)])} />}
          {shown.includes('b10') && kase === 'b10' && <div className="row-in mt-3 space-y-1 text-[13.5px] text-white/80">
            <p>E(X) = np = {fmt(binomMean(10, P_BAD), 0)}，D(X) = np(1 − p) = {fmt(binomVar(10, P_BAD), 1)}；200 盒：平均 {fmt(mean(drawn), 3)}，方差 {fmt(variance(drawn), 3)}</p>
            <p>次品不超过 1 件就收货：P(X ≤ 1) = <b className="text-white">{fmt(binomCdf(10, P_BAD, 1), 4)}</b>（次品率 0.02 时是 {fmt(binomCdf(10, 0.02, 1), 4)}）</p>
          </div>}
          {kase === 'b20' && shown.includes('b20') && <p className="row-in mt-3 text-[13.5px] text-white/80">E(X) = 20 × 0.1 = {fmt(binomMean(20, P_BAD), 0)}，D(X) = {fmt(binomVar(20, P_BAD), 1)}</p>}
          {sel !== null && (kase !== 'h20' || sel <= 2) && <p className="row-in mt-3 rounded-lg bg-white/8 px-3 py-2 text-[14px] text-white/90">{sel} 号仓：{kase === 'b10' && count > 0 ? `${stacks[sel]} 盒，频率 ${fmt(stacks[sel] / count, 3)}；` : ''}P(X = {sel}) = {formula(sel)}</p>}
          {kase === 'h20' && <p className="mt-3 text-[13px] text-white/60">C(18, 10) ÷ C(20, 10) = {comb(18, 10)} ÷ {comb(20, 10)}</p>}
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'one'} pulse={next === 'one'} onClick={one} disabled={busy || count > 0 || kase !== 'b10'}>抽一盒</LabButton>
        <LabButton primary={next === 'many'} pulse={next === 'many'} onClick={many} disabled={busy || count < 1 || count >= 200 || kase !== 'b10'}>抽到 200 盒</LabButton>
        <LabButton primary={next === 'theory'} pulse={next === 'theory'} onClick={theory} disabled={busy || shown.includes(kase) || (kase === 'b10' && count < 200)}>对上理论值</LabButton>
      </>}
      extras={
        <Control label="情形">
          <Segmented label="情形" pulse={next === 'case'} want={want} value={kase} disabled={busy} onChange={v => choose(v as CaseKey)} options={KEYS.map(k => ({ value: k, label: SHORT[k] }))} />
        </Control>
      }
    />
  )
}
