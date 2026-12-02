// 统计和概率分布 · 第 5 课 2000 件排成一口钟（正态分布；μ 和 σ 的作用；3σ 原则）
import { useMemo, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import Scene5 from './scene5'
import { useKeys, useMotion } from './hooks'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { fmt, lot, lotBins, LOTS, normBetween, passOf, pct, sigmaCounts, within, type LotKey } from './physics'
import type { SorterState } from './sorter'
import { Big, Table } from './ui'

const TASKS: Task[] = [
  { id: 'full', text: '全检 2000 件（正常：μ = 10.000，σ = 0.020）', note: '中间高、两边低，堆成一口钟' },
  { id: 'curve', text: '盖上密度曲线，看最高处在哪里', note: '曲线在 μ = 10.000 处最高，关于它左右对称' },
  { id: 'sigma', text: '数三个范围：μ ± σ、μ ± 2σ、μ ± 3σ', note: '1344、1904、1997 件：67.20%、95.20%、99.85%' },
  { id: 'worn', text: '换成“刀具磨损”（μ = 10.020）再全检', note: '整口钟向右挪，合格率降到 97.35%' },
  { id: 'spread', text: '换成“机床松动”和“新机床”各全检一次', note: '矮胖了合格率 95.20%，瘦高了几乎 100%' },
]
const KEYS = Object.keys(LOTS) as LotKey[]
const SHORT: Record<LotKey, string> = { normal: '正常', worn: '刀具磨损', loose: '机床松动', fresh: '新机床' }
const N = 2000

export default function Lesson5() {
  const [k, setK] = useState<LotKey>('normal')
  const [filled, setFilled] = useState<LotKey[]>([])
  const [curve, setCurve] = useState(false)
  const [bands, setBands] = useState(0)
  const [ab, setAb] = useState<[number, number] | null>(null)
  const [act, setAct] = useState<0 | 1>(0)
  const F = useMotion(0), B = useMotion(0)
  const T = useTasks('gewu:stats:5', TASKS)
  const busy = F.busy || B.busy
  const L = LOTS[k], xs = useMemo(() => lot(L.mu, L.s), [L.mu, L.s])
  const done = filled.includes(k) && !F.busy

  const inspect = () => {
    if (busy || done) return
    F.jump(0); F.go(N, k === 'normal' && !filled.length ? 420 : 900, () => {
      const f = [...filled, k]; setFilled(f)
      T.check(id => (id === 'full' && k === 'normal') || (id === 'worn' && k === 'worn') || (id === 'spread' && f.includes('loose') && f.includes('fresh')))
    })
  }
  const cover = () => { if (busy || !done || curve) return; setCurve(true); T.check(id => id === 'curve') }
  const count = () => { if (busy || !done || !curve || bands >= 3) return; B.jump(0); B.go(3, 1.2, () => { setBands(3); setAb([L.mu - L.s, L.mu + L.s]); T.check(id => id === 'sigma') }) }
  const choose = (x: LotKey) => { if (busy || x === k) return; setK(x); F.jump(0); setAb(a => (a ? [LOTS[x].mu - LOTS[x].s, LOTS[x].mu + LOTS[x].s] : a)) }
  const resetAll = () => { setK('normal'); setFilled([]); setCurve(false); setBands(0); setAb(null); setAct(0); F.jump(0); B.jump(0); T.reset() }
  const move = (i: 0 | 1, d: number) => setAb(a => { if (!a) return a; const v = Math.round(Math.min(10.08, Math.max(9.92, d)) * 1000) / 1000, n: [number, number] = [...a]; n[i] = v; return n })
  useKeys(['ArrowLeft', 'ArrowRight', 'Tab'], key => { if (busy || !ab) return; if (key === 'Tab') { setAct(a => (a ? 0 : 1)); return } move(act, ab[act] + (key === 'ArrowLeft' ? -0.005 : 0.005)) })

  const task = T.current
  const want: LotKey = task?.id === 'worn' ? 'worn' : task?.id === 'spread' ? (filled.includes('loose') ? 'fresh' : 'loose') : task ? 'normal' : k
  const { hint, next }: { hint: string; next: 'full' | 'curve' | 'count' | 'k' | null } = (() => {
    if (F.busy) return { hint: '零件从振动盘里涌出来，过测径头，落进料槽…', next: null }
    if (B.busy) return { hint: 'μ ± σ、μ ± 2σ、μ ± 3σ 三对竖线依次亮起…', next: null }
    if (!task) return { hint: '拖这两条白线，数中间有多少件（Tab 换线，←→ 每次 0.005 mm）', next: null }
    if (k !== want) return { hint: `在“情形”里选“${SHORT[want]}”`, next: 'k' }
    if (!done) return { hint: k === 'normal' ? '全检 2000 件：看它们堆成什么形状' : `全检 2000 件：${SHORT[k]}的这一批`, next: 'full' }
    if (task.id === 'curve') return { hint: '盖上密度曲线：罩板上亮出一条钟形曲线', next: 'curve' }
    if (task.id === 'sigma') return { hint: '数三个范围：每个范围里有多少件？', next: 'count' }
    return { hint: `在“情形”里选“${SHORT[want]}”`, next: 'k' }
  })()

  const fill = F.busy ? F.v : done ? N : 0
  const st: SorterState = {
    xs, fill, curve: curve ? { mu: L.mu, s: L.s } : null, ghost: curve && k !== 'normal' ? { mu: LOTS.normal.mu, s: LOTS.normal.s } : null,
    bands: bands >= 3 ? 3 : B.busy ? Math.floor(B.v) + 1 : 0, last: filled.length ? null : lotBins('normal').count, ab: done && !busy ? ab : null, onDrag: done && !busy && ab ? (i, d) => { setAct(i); move(i, d) } : undefined,
  }
  const sig = sigmaCounts(k), pass = passOf(k)
  const between = ab ? within(xs, Math.min(...ab), Math.max(...ab)) : null

  return (
    <LabShell title="统计和概率分布" lessons={LESSONS} current="5" narration={voiced(NARRATION['5'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="全检线"
      stage={<Scene5 s={st} k={k} done={done} counts={bands >= 3 ? sig.map(x => x.n) : null} between={between} />}
      lesson={<LessonBlock no="5" title="2000 件排成一口钟" concept="μ 定位置，σ 定胖瘦" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>一台机床稳定地加工，直径 X 近似服从<b className="text-white">正态分布</b> N(μ, σ²)。它的密度曲线是一口钟：关于 x = μ 对称，在 μ 处最高；σ 越小，曲线越瘦高，σ 越大越矮胖。曲线下的总面积是 1。</p>
          <p className="mt-2"><b className="text-white">3σ 原则</b>：P(μ − σ ≤ X ≤ μ + σ) ≈ 0.6827，P(μ − 2σ ≤ X ≤ μ + 2σ) ≈ 0.9545，P(μ − 3σ ≤ X ≤ μ + 3σ) ≈ 0.9973。</p>
          <p className="mt-2">图纸要求 10.000 ± 0.060 mm。正常时公差正好是 ±3σ，大约一千件里有三件不合格。四种情形用的是同一串随机数，所以落在 μ ± σ 里的件数四种情形都一样。</p>
        </>} />}
      finale={T.finale && (
        <Glass className="px-5 py-4">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">四批都全检过了</p>
          <p className="mt-1.5 text-[19px] leading-snug font-bold">一批零件的直径排成一口钟：μ 决定钟在哪儿，σ 决定钟的胖瘦。大约 68% 在 μ ± σ 里，95% 在 μ ± 2σ 里，99.7% 在 μ ± 3σ 里。</p>
          <p className="mt-2 text-[13.5px] text-white/70">不管 μ、σ 是多少，落在 μ ± σ 里的总是大约 68%。</p>
        </Glass>
      )}
      panel={
        <Glass className="px-4 py-4">
          <Big cap="合格率（9.940–10.060 mm）" value={done ? (k === 'fresh' ? '100.00%' : pct(pass.p)) : '—'} color={done ? (pass.p > 0.99 ? '#35c7b3' : '#ffb547') : undefined} />
          {done && <p className="mt-1 text-center text-[13px] text-white/65">合格 {pass.n} 件 · 理论值 {k === 'fresh' ? '几乎 100%' : pct(pass.theory)}</p>}
          <div className="mt-4 grid grid-cols-3 gap-2">
            <ParamTile symbol="μ" value={fmt(L.mu, 3)} unit="mm" />
            <ParamTile symbol="σ" value={fmt(L.s, 3)} unit="mm" />
            <ParamTile symbol="n" value={String(Math.floor(fill))} unit="件 · 已全检" />
          </div>
          {bands >= 3 && <Table title="三个范围里的件数" head={['范围', '件数', '比例', '理论']} rows={sig.map(x => [`μ ± ${x.m === 1 ? '' : x.m}σ`, String(x.n), pct(x.p), pct(x.theory)])} />}
          {between && ab && <p className="row-in mt-3 rounded-lg bg-white/8 px-3 py-2 text-[13.5px] text-white/85">两条白线 {fmt(Math.min(...ab), 3)}–{fmt(Math.max(...ab), 3)} mm 之间：<b className="text-white">{between.n} 件</b>，{pct(between.p)}；理论 {pct(normBetween(Math.min(...ab), Math.max(...ab), L.mu, L.s))}</p>}
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'full'} pulse={next === 'full'} onClick={inspect} disabled={busy || done}>全检 2000 件</LabButton>
        <LabButton primary={next === 'curve'} pulse={next === 'curve'} onClick={cover} disabled={busy || !done || curve}>盖上密度曲线</LabButton>
        <LabButton primary={next === 'count'} pulse={next === 'count'} onClick={count} disabled={busy || !done || !curve || bands >= 3}>数三个范围</LabButton>
      </>}
      extras={
        <Control label="情形">
          <Segmented label="情形" pulse={next === 'k'} want={want} value={k} disabled={busy} onChange={v => choose(v as LotKey)} options={KEYS.map(x => ({ value: x, label: SHORT[x] }))} />
        </Control>
      }
    />
  )
}
