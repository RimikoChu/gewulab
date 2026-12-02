// 统计和概率分布 · 第 1 课 抽哪 100 件（总体和样本；简单随机抽样；分层随机抽样；样本的代表性）
import { useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import Scene1 from './scene1'
import { useKeys, useMotion } from './hooks'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { allocate, boxMean, countBy, fmt, machineMean, mean, population, sampleOf, sgn, type Method, type Pin } from './physics'
import { Big, Table } from './ui'

const TASKS: Task[] = [
  { id: 'top', text: '只拿最上面一箱的 100 件，测平均直径', note: '10.0029 mm：这一箱全是机床 A 做的' },
  { id: 'simple', text: '简单随机抽 100 件，测平均；再抽一次', note: '两次的平均数不一样：每次抽到的不同' },
  { id: 'strat', text: '分层抽 100 件：A、B、C 各抽 50、30、20 件', note: '三台机床的比例和总体一样' },
  { id: 'full', text: '全检 2000 件，比一比哪种抽法最接近', note: '总体平均 10.0095 mm' },
]
const NAME: Record<Method, string> = { top: '最上面一箱', simple: '简单随机', strat: '分层' }
const BEAD: Record<Method, string> = { top: '#9aa3aa', simple: '#ffb547', strat: '#ff8a1f' }
const POP_MEAN = mean(population().map(p => p.d))
const MEANS: [number, number, number] = [machineMean('A'), machineMean('B'), machineMean('C')]
const QUOTA = allocate([1000, 600, 400], 100) as [number, number, number]
interface Row { m: Method; n: number; c: { A: number; B: number; C: number }; d: number }

export default function Lesson1() {
  const [method, setMethod] = useState<Method>('top')
  const [draws, setDraws] = useState<Record<Method, number>>({ top: 0, simple: 0, strat: 0 })
  const [cur, setCur] = useState<{ m: Method; n: number; s: Pin[] } | null>(null)
  const [measured, setMeasured] = useState(false)
  const [rows, setRows] = useState<Row[]>([])
  const [full, setFull] = useState(false)
  const [sel, setSel] = useState<number | null>(null)
  const S = useMotion(0), M = useMotion(0), F = useMotion(0)
  const T = useTasks('gewu:stats:1', TASKS)
  const busy = S.busy || M.busy || F.busy

  const choose = (m: Method) => { if (busy) return; setMethod(m); setCur(null); setMeasured(false); S.jump(0); M.jump(0) }
  const sample = () => {
    if (busy) return
    const n = method === 'top' ? 1 : draws[method] + 1
    setDraws(d => ({ ...d, [method]: n })); setCur({ m: method, n, s: sampleOf(method, n) }); setMeasured(false); setSel(null)
    S.jump(0); M.jump(0); S.go(1, method === 'top' ? 0.8 : 0.42)
  }
  const measure = () => {
    if (busy || !cur || measured || S.v < 1) return
    M.go(1, 0.75, () => {
      const d = mean(cur.s.map(p => p.d)), next = [...rows, { m: cur.m, n: cur.n, c: countBy(cur.s), d }]
      setRows(next); setMeasured(true)
      const simple = next.filter(r => r.m === 'simple').length
      T.check(id => (id === 'top' && cur.m === 'top') || (id === 'simple' && simple >= 2) || (id === 'strat' && cur.m === 'strat'))
    })
  }
  const inspect = () => { if (busy || full) return; setSel(null); F.go(1, 0.32, () => { setFull(true); T.check(id => id === 'full') }) }
  const resetAll = () => { setMethod('top'); setDraws({ top: 0, simple: 0, strat: 0 }); setCur(null); setMeasured(false); setRows([]); setFull(false); setSel(null); S.jump(0); M.jump(0); F.jump(0); T.reset() }
  useKeys(['ArrowLeft', 'ArrowRight'], k => { if (busy) return; setSel(b => { const v = (b ?? (k === 'ArrowLeft' ? 2 : 0)) + (k === 'ArrowLeft' ? -1 : 1); return Math.min(20, Math.max(1, v)) }) })

  const task = T.current
  const simpleDone = rows.filter(r => r.m === 'simple').length
  const want: Method = task?.id === 'top' || task?.id === 'simple' || task?.id === 'strat' ? (task.id as Method) : method
  const { hint, next }: { hint: string; next: 'm' | 'sample' | 'measure' | 'full' | null } = (() => {
    if (S.busy) return { hint: cur?.m === 'simple' ? '随机数一个个滚出来，对应的那一件亮起…' : '正在取出这 100 件…', next: null }
    if (M.busy) return { hint: '100 件逐件过测径仪…', next: null }
    if (F.busy) return { hint: '2000 件一箱一箱过测径仪…', next: null }
    if (!task) return { hint: '点一只箱子，看看它是哪台机床做的（←→ 换箱）', next: null }
    if (task.id === 'full') return { hint: '全检 2000 件，看总体的平均直径', next: 'full' }
    if (method !== want) return { hint: `在“抽法”里选“${NAME[want]}”`, next: 'm' }
    const sampled = cur && cur.m === method && S.v >= 1
    if (!sampled || (measured && want === 'simple' && simpleDone === 1)) {
      if (want === 'top') return { hint: '抽样：只从最上层最外边的 1 号箱里拿 100 件', next: 'sample' }
      if (want === 'simple') return simpleDone === 1 ? { hint: '再抽一次，看平均数变不变', next: 'sample' } : { hint: '抽样：从 2000 件里随机抽 100 件', next: 'sample' }
      return { hint: '抽样：A、B、C 三层按比例各抽一些', next: 'sample' }
    }
    if (!measured) return { hint: '测量求平均：量这 100 件的直径', next: 'measure' }
    return { hint: `在“抽法”里选“${NAME[want]}”`, next: 'm' }
  })()

  // 料架上每件的颜色：这次抽到的、已经亮起的是琥珀色；全检时正在过测径仪的那一箱是青色
  const order = cur?.s.map(p => p.id) ?? []
  const lit = new Map<number, number>(); order.forEach((id, k) => lit.set(id, k))
  const shown = Math.round(S.v * 100), scan = F.busy ? Math.floor(F.v * 20) + 1 : 0
  const color = (id: number) => (scan && Math.ceil(id / 100) === scan ? 3 : (lit.get(id) ?? 999) < shown ? 1 : 0)
  const beads = rows.map(r => ({ d: r.d, c: BEAD[r.m] }))
  const last = rows.length && measured ? rows[rows.length - 1].d : null
  const cnt = cur ? countBy(cur.s.slice(0, shown)) : null
  const selInfo = sel ? `${sel} 号箱 · 机床 ${sel <= 10 ? 'A' : sel <= 16 ? 'B' : 'C'} · 平均 ${fmt(boxMean(sel), 4)} mm` : null
  const rolling = S.busy && cur?.m === 'simple' && shown > 0 ? String(cur.s[Math.min(99, shown - 1)].id).padStart(4, '0') : null

  return (
    <LabShell title="统计和概率分布" lessons={LESSONS} current="1" narration={voiced(NARRATION['1'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="取样"
      stage={<Scene1 s={{ color, sel, onBox: b => !busy && setSel(b), tray: cur?.s ?? [], trayN: cur ? shown : 0, beads, popLine: full ? POP_MEAN : null }}
        quota={method === 'strat' ? QUOTA : null} means={full ? MEANS : null} last={last} selInfo={selInfo} />}
      lesson={<LessonBlock no="1" title="抽哪 100 件" concept="每一件都要有同样的机会被抽到" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>要考察的对象的全体叫<b className="text-white">总体</b>，这里是这一批 2000 件定位销的直径；从中抽出的一部分叫<b className="text-white">样本</b>，抽出的件数叫样本量。</p>
          <p className="mt-2"><b className="text-white">简单随机抽样</b>：总体里每一件被抽到的机会都一样。可以先给每件编号，再用随机数确定抽哪几号。</p>
          <p className="mt-2"><b className="text-white">分层随机抽样</b>：总体能分成差别明显的几层时，按各层在总体里占的比例分配样本量，在每一层里随机抽。这一批是三台机床做的：100 × 1000 ÷ 2000 = 50，100 × 600 ÷ 2000 = 30，100 × 400 ÷ 2000 = 20。</p>
          <p className="mt-2">只拿最上面一箱，抽到的全是机床 A 的零件，样本没有代表性，估出来就偏了。</p>
        </>} />}
      finale={T.finale && (
        <Glass className="px-5 py-4">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">三种抽法都试过了</p>
          <p className="mt-1.5 text-[19px] leading-snug font-bold">只拿最上面一箱，抽到的全是机床 A 的零件，估出来偏小。简单随机抽样让每一件机会均等；总体里明显分成几层时，按比例分层抽，样本更有代表性。</p>
          <p className="mt-2 text-[13.5px] text-white/70">简单随机抽样每次结果不同，有时离得远一些；分层抽样把三台机床的比例固定住了，结果更稳。</p>
        </Glass>
      )}
      panel={
        <Glass className="px-4 py-4">
          <Big cap="样本平均直径 x̄" value={last !== null ? fmt(last, 4) : rolling ?? '—'} unit={last !== null ? 'mm' : rolling ? '号' : undefined} color={last !== null ? '#ffb547' : undefined} />
          <div className="mt-4 grid grid-cols-3 gap-2">
            <ParamTile symbol="A" value={cnt ? String(cnt.A) : '—'} unit="件 · 机床 A" />
            <ParamTile symbol="B" value={cnt ? String(cnt.B) : '—'} unit="件 · 机床 B" />
            <ParamTile symbol="C" value={cnt ? String(cnt.C) : '—'} unit="件 · 机床 C" />
          </div>
          {full && <p className="mt-3 text-[14px] text-white/85">总体平均 <b className="tabular-nums text-white">{fmt(POP_MEAN, 4)} mm</b>（2000 件全检）</p>}
          {sel && <p className="row-in mt-3 rounded-lg bg-white/8 px-3 py-2 text-[13.5px] text-white/85">{selInfo}</p>}
          <Table title="记录" head={['抽法', 'A/B/C', '平均 mm', full ? '差 μm' : '']} rows={rows.map(r => [`${NAME[r.m]}${r.m === 'top' ? '' : ` ${r.n}`}`, <span className="whitespace-nowrap">{r.c.A}/{r.c.B}/{r.c.C}</span>, fmt(r.d, 4), full ? sgn((r.d - POP_MEAN) * 1000, 1) : ''])} />
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'sample'} pulse={next === 'sample'} onClick={sample} disabled={busy}>抽样</LabButton>
        <LabButton primary={next === 'measure'} pulse={next === 'measure'} onClick={measure} disabled={busy || !cur || measured || S.v < 1}>测量求平均</LabButton>
        <LabButton primary={next === 'full'} pulse={next === 'full'} onClick={inspect} disabled={busy || full}>全检</LabButton>
      </>}
      extras={
        <Control label="抽法">
          <Segmented label="抽法" pulse={next === 'm'} want={want} value={method} disabled={busy} onChange={v => choose(v as Method)} options={(['top', 'simple', 'strat'] as Method[]).map(k => ({ value: k, label: NAME[k] }))} />
        </Control>
      }
    />
  )
}
