// 统计和概率分布 · 第 7 课 夜班的次品真的多吗（2 × 2 列联表；χ²；独立性检验；样本量的影响）
import { useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import Scene7 from './scene7'
import { useKeys, useMotion } from './hooks'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { chi2, expected, fmt, passed, SHOWN, SIZES, sortOrder, table, type SizeKey } from './physics'
import type { BoardState } from './board'
import { Big, Table } from './ui'

const TASKS: Task[] = [
  { id: 'sort', text: '每班抽 200 件，分拣入格', note: '白班 10 件次品，夜班 26 件：5% 和 13%' },
  { id: 'chi', text: '算 χ²', note: 'χ² = 7.814' },
  { id: 'crit', text: '和临界值比', note: '7.814 > 6.635：在犯错误的概率不超过 0.01 的前提下，认为次品率和班次有关' },
  { id: 'n100', text: '换成每班只抽 100 件，再比一次', note: 'χ² = 3.907，只超过 3.841：同样的比例，样本少，证据就弱' },
  { id: 'n400', text: '换成每班抽 400 件', note: 'χ² = 15.629，超过 10.828' },
]
const KEYS = Object.keys(SIZES) as SizeKey[]
const LBL: Record<SizeKey, string> = { n100: '100 件', n200: '200 件', n400: '400 件' }
const CELL = ['白班合格', '白班次品', '夜班合格', '夜班次品']

export default function Lesson7() {
  const [k, setK] = useState<SizeKey>('n200')
  const [sorted, setSorted] = useState<SizeKey[]>([])
  const [chiDone, setChiDone] = useState<SizeKey[]>([])
  const [cmp, setCmp] = useState<SizeKey[]>([])
  const [sel, setSel] = useState<number | null>(null)
  const S = useMotion(0), C = useMotion(0)
  const T = useTasks('gewu:stats:7', TASKS)
  const busy = S.busy || C.busy
  const n = SIZES[k], t = table(n), x2 = chi2(t.a, t.b, t.c, t.d), e = expected(t)

  const sort = () => { if (busy || sorted.includes(k)) return; S.jump(0); S.go(1, k === 'n200' ? 0.3 : 0.5, () => { setSorted(s => [...s, k]); if (k === 'n200') T.check(id => id === 'sort') }) }
  const calc = () => { if (busy || !sorted.includes(k) || chiDone.includes(k)) return; C.jump(0); C.go(1, 0.8, () => { setChiDone(s => [...s, k]); if (k === 'n200') T.check(id => id === 'chi') }) }
  const compare = () => { if (busy || !chiDone.includes(k) || cmp.includes(k)) return; setCmp(s => [...s, k]); T.check(id => (id === 'crit' && k === 'n200') || id === k) }
  const choose = (x: SizeKey) => { if (busy) return; setK(x); setSel(null); S.jump(sorted.includes(x) ? 1 : 0); C.jump(chiDone.includes(x) ? 1 : 0) }
  const resetAll = () => { setK('n200'); setSorted([]); setChiDone([]); setCmp([]); setSel(null); S.jump(0); C.jump(0); T.reset() }
  useKeys(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'], key => { if (busy || !sorted.includes(k)) return; setSel(s => { const v = s ?? 0; return key === 'ArrowLeft' || key === 'ArrowRight' ? (v ^ 1) : (v ^ 2) }) })

  const task = T.current
  const want: SizeKey = task?.id === 'n100' ? 'n100' : task?.id === 'n400' ? 'n400' : task ? 'n200' : k
  const { hint, next }: { hint: string; next: 'sort' | 'calc' | 'cmp' | 'k' | null } = (() => {
    if (S.busy) return { hint: '两班的零件依次过通止规，落进四只料格…', next: null }
    if (C.busy) return { hint: '每只料格旁边升起“假如无关”时的件数，算式一步步代入…', next: null }
    if (!task) return { hint: '点一只料格，看它比“无关”时多了还是少了（方向键换格）', next: null }
    if (k !== want) return { hint: `在“每班抽多少”里选“${LBL[want]}”`, next: 'k' }
    if (!sorted.includes(k)) return { hint: `分拣入格：每班 ${n} 件，合格的和次品分开`, next: 'sort' }
    if (!chiDone.includes(k)) return { hint: '算 χ²：零件堆和“假如无关”差得越多，χ² 越大', next: 'calc' }
    return { hint: '和临界值比：χ² 越过了哪一道刻线？', next: 'cmp' }
  })()

  // 分拣进度：每班的零件按固定顺序落格（次品均匀地夹在合格品中间）
  const done = sorted.includes(k), p = done ? 1 : S.busy ? S.v : 0
  const m = Math.floor(n * p), day = sortOrder(n, t.b).slice(0, m), night = sortOrder(n, t.d).slice(0, m)
  const counts: [number, number, number, number] = [day.filter(x => !x).length, day.filter(Boolean).length, night.filter(x => !x).length, night.filter(Boolean).length]
  const hasChi = chiDone.includes(k) || C.busy
  const st: BoardState = {
    counts, expect: hasChi ? [e.a, e.b, e.c, e.d] : null, n,
    chi: hasChi ? x2 : null, bead: chiDone.includes(k) ? 1 : C.busy ? C.v : 0,
    marks: KEYS.filter(x => x !== k && cmp.includes(x)).map(x => { const tt = table(SIZES[x]); return chi2(tt.a, tt.b, tt.c, tt.d) }),
    cmp: cmp.includes(k), sel, onSel: done && !busy ? c => setSel(s => (s === c ? null : c)) : undefined,
  }
  const alpha = passed(x2)
  const vals = [t.a, t.b, t.c, t.d], exps = [e.a, e.b, e.c, e.d]
  const verdict = alpha === null ? '一道临界值也没越过：不能认为次品率和班次有关' : `在犯错误的概率不超过 ${alpha} 的前提下，认为次品率和班次有关`

  return (
    <LabShell title="统计和概率分布" lessons={LESSONS} current="7" narration={voiced(NARRATION['7'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="分拣台"
      stage={<Scene7 s={st} verdict={cmp.includes(k) ? (alpha === null ? '没越过' : `α = ${alpha}`) : null} />}
      lesson={<LessonBlock no="7" title="夜班的次品真的多吗" concept="差别够不够大，要和临界值比" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>两个分类变量（班次：白班、夜班；质量：合格、次品）的数据列成 2 × 2 <b className="text-white">列联表</b>，四个数是 a、b、c、d，总数 n = a + b + c + d。</p>
          <p className="mt-2 font-formula italic text-white">χ² = n(ad − bc)² ÷ [(a + b)(c + d)(a + c)(b + d)]</p>
          <p className="mt-2">假如次品率和班次无关，每一格应有的件数是“行合计 × 列合计 ÷ 总数”。实际和它差得越多，χ² 越大。</p>
          <p className="mt-2"><b className="text-white">独立性检验</b>：χ² 不小于临界值 x<sub>α</sub>，就在犯错误的概率不超过 α 的前提下，认为两个变量有关。常用的临界值：α = 0.05 时 3.841，0.01 时 6.635，0.001 时 10.828。</p>
        </>} />}
      finale={T.finale && (
        <Glass className="px-5 py-4">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">三种样本量都比过了</p>
          <p className="mt-1.5 text-[19px] leading-snug font-bold">每班抽 200 件时 χ² = 7.814，超过了 6.635：在犯错误的概率不超过 0.01 的前提下，认为次品率和班次有关。同样的比例，只抽 100 件就下不了这么强的结论。</p>
          <p className="mt-2 text-[13.5px] text-white/70">“有关”不等于“原因就是夜班”，还要去查夜班到底哪里不一样。</p>
        </Glass>
      )}
      panel={
        <Glass className="px-4 py-4">
          <Big cap="χ²" value={chiDone.includes(k) ? fmt(x2, 3) : '—'} color={chiDone.includes(k) ? '#ffb547' : undefined} />
          {cmp.includes(k) && <p className="row-in mt-2 text-center text-[13.5px] leading-relaxed text-white/85">{verdict}</p>}
          <div className="mt-4 grid grid-cols-3 gap-2">
            <ParamTile symbol="n" value={String(2 * n)} unit="件 · 两班合计" />
            <ParamTile symbol="白" value={done ? '5%' : '—'} unit="白班次品率" />
            <ParamTile symbol="夜" value={done ? '13%' : '—'} unit="夜班次品率" />
          </div>
          {done && <Table title="列联表（括号里是假如无关）" head={['', '合格', '次品']} rows={[
            ['白班', <>{t.a}{hasChi && <span className="ml-1 text-white/45">({fmt(e.a, 0)})</span>}</>, <>{t.b}{hasChi && <span className="ml-1 text-white/45">({fmt(e.b, 0)})</span>}</>],
            ['夜班', <>{t.c}{hasChi && <span className="ml-1 text-white/45">({fmt(e.c, 0)})</span>}</>, <>{t.d}{hasChi && <span className="ml-1 text-white/45">({fmt(e.d, 0)})</span>}</>],
          ]} />}
          {chiDone.includes(k) && <p className="row-in mt-3 text-[13px] leading-relaxed text-white/70">{2 * n} × ({t.a} × {t.d} − {t.b} × {t.c})² ÷ ({n} × {n} × {t.a + t.c} × {t.b + t.d}) = {fmt(x2, 3)}</p>}
          {cmp.includes(k) && <Table title="临界值" head={['α', 'x_α', '越过了吗']} rows={SHOWN.map(([a, c]) => [String(a), c.toFixed(3), x2 >= c ? '是' : '否'])} />}
          {sel !== null && done && <p className="row-in mt-3 rounded-lg bg-white/8 px-3 py-2 text-[13.5px] text-white/85">{CELL[sel]}：实际 {vals[sel]} 件{hasChi ? `，假如无关 ${fmt(exps[sel], 0)} 件，${vals[sel] >= exps[sel] ? '多' : '少'} ${fmt(Math.abs(vals[sel] - exps[sel]), 0)} 件` : ''}</p>}
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'sort'} pulse={next === 'sort'} onClick={sort} disabled={busy || done}>分拣入格</LabButton>
        <LabButton primary={next === 'calc'} pulse={next === 'calc'} onClick={calc} disabled={busy || !done || chiDone.includes(k)}>算 χ²</LabButton>
        <LabButton primary={next === 'cmp'} pulse={next === 'cmp'} onClick={compare} disabled={busy || !chiDone.includes(k) || cmp.includes(k)}>和临界值比</LabButton>
      </>}
      extras={
        <Control label="每班抽多少">
          <Segmented label="每班抽多少" pulse={next === 'k'} want={want} value={k} disabled={busy} onChange={v => choose(v as SizeKey)} options={KEYS.map(x => ({ value: x, label: LBL[x] }))} />
        </Control>
      }
    />
  )
}
