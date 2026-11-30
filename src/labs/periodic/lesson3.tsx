// 元素周期律 · 第 3 课 同一格里的几种原子：墙前的原子核台。
// 给氢、碳的原子核加中子，每次放回墙上看还在不在同一格；最后把氯的两种核素按丰度算出平均值。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useEffect, useState } from 'react'
import { Glass as Panel, Control, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import Scene3, { NUC_TOP, SIDE_AT } from './scene3'
import { LESSONS, goLesson } from './lessons'
import { useRun } from './parts'
import { Fin } from './fin'
import { CL_ISOTOPES, L3_ELEMENTS, averageMass, cname, fix, massNumber, nuclideName, sym, type L3Key } from './physics'
import { cellAt } from './wall'
import type { SpotKey } from './world'

const TASKS: Task[] = [
  { id: 'cell', text: '给氢核加一个中子，放回墙上：还在不在同一格', note: '质子数还是 1，它还落在 1 号那一格：仍然是氢' },
  { id: 'h', text: '再加一个，记下三种核素的 Z、N、A', note: '氕、氘、氚：Z 都是 1，N 是 0、1、2，A 是 1、2、3' },
  { id: 'c', text: '碳-12 加两个中子变成碳-14，放回墙上', note: '碳-14 的质子数 6、中子数 14 − 6 = 8，还在 6 号那一格' },
  { id: 'n14', text: '对一对：碳-14 和氮-14 是不是同位素', note: '质量数都是 14，可质子数一个 6、一个 7，住在相邻的两格：不是同位素' },
  { id: 'cl', text: '算氯的相对原子质量', note: '34.969 × 75.77% + 36.966 × 24.23% ≈ 35.45：周期表上氯的相对原子质量就是这样来的' },
]
/** 两边对照用的另外两种原子核（质子数、中子数） */
const OTHERS: Record<L3Key, [number, number][]> = { h: [[6, 6], [17, 18]], c: [[1, 0], [17, 18]], cl: [[1, 0], [6, 6]] }
const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹', SUB = '₀₁₂₃₄₅₆₇₈₉'
const sup = (n: number) => String(n).split('').map(d => SUP[+d]).join('')
const sub = (n: number) => String(n).split('').map(d => SUB[+d]).join('')
/** 核素符号：左上质量数、左下质子数 */
const nucl = (Z: number, A: number) => `${sup(A)}${sub(Z)}${sym(Z)}`

export default function Lesson3() {
  const [el, setEl] = useState<L3Key>('h')
  const E = L3_ELEMENTS[el]
  const [N, setN] = useState<number>(E.N0)
  const [placed, setPlaced] = useState<Record<string, number[]>>({ h: [1], c: [12], cl: [] })
  const [view, setView] = useState<SpotKey>('l3')
  const [n14, setN14] = useState(false)
  const T = useTasks('gewu:periodic:3', TASKS)
  const avg = useRun(2.4, () => T.check(id => id === 'cl'))
  const A = massNumber(E.Z, N)
  // 墙上停 4.5 秒再飞回来
  useEffect(() => { if (view === 'l3') return; const t = setTimeout(() => setView('l3'), 4500); return () => clearTimeout(t) }, [view])
  const pick = (k: L3Key) => { setEl(k); setN(L3_ELEMENTS[k].N0); avg.snap(0) }
  const addN = () => { if (N < E.max) setN(N + 1) }
  const putBack = () => {
    if (placed[el].includes(A)) return
    const list = [...placed[el], A].sort((a, b) => a - b), nx = { ...placed, [el]: list }; setPlaced(nx)
    setView(el === 'h' ? 'l3h' : 'l3c')
    setTimeout(() => {
      T.check(id => id === 'cell' ? nx.h.length >= 2 : id === 'h' ? nx.h.length >= 3 : id === 'c' ? nx.c.includes(14) : false)
      if (el === 'c' && A === 14) { setN14(true); setTimeout(() => T.check(id => id === 'n14'), 1700) }
    }, 1600)
  }
  const resetAll = () => { pick('h'); setPlaced({ h: [1], c: [12], cl: [] }); setView('l3'); setN14(false); T.reset() }

  const task = T.current
  const want: L3Key | null = !task ? null : task.id === 'cell' || task.id === 'h' ? 'h' : task.id === 'c' || task.id === 'n14' ? 'c' : 'cl'
  const onWall = view !== 'l3'
  const { hint, next }: { hint: string; next: 'el' | 'add' | 'back' | 'avg' | null } = (() => {
    if (!task) return { hint: '质子数相同、中子数不同的原子，是同一种元素的不同核素，互称同位素。', next: null }
    if (onWall) return { hint: '看墙上那一格：它落进了哪里…', next: null }
    if (want && el !== want) return { hint: `选“${cname(L3_ELEMENTS[want].Z)}”`, next: 'el' }
    if (task.id === 'n14') return { hint: '碳-14 旁边那一格是氮-14…', next: null }
    if (task.id === 'cl') return avg.busy ? { hint: '两种核素按丰度求平均…', next: null } : { hint: '氯有两种天然核素。按丰度算出平均值', next: 'avg' }
    if (task.id === 'c') return N < 8 ? { hint: '给碳-12 加两个中子，变成碳-14', next: 'add' } : { hint: '放回墙上，看它落进哪一格', next: 'back' }
    if (!placed.h.includes(A)) return { hint: '放回墙上，看它落进哪一格', next: 'back' }
    return { hint: '给氢核加一个中子', next: 'add' }
  })()

  const plaque = (Z: number, list: number[], id: string) => ({ id, at: [cellAt(Z)[0], cellAt(Z)[1] - 1.35, cellAt(Z)[2] + 0.3] as [number, number, number], ax: 0.5, className: 'scene-tag key !text-[18px]', children: <span className="flex gap-2">{list.map(a => <span key={a} className="tabular-nums">{nucl(Z, a)}</span>)}</span> })
  const labels: Label[] = onWall
    ? [plaque(view === 'l3h' ? 1 : 6, view === 'l3h' ? placed.h : placed.c, 'pl'), ...(view === 'l3c' && n14 ? [plaque(7, [14], 'pn')] : [])]
    : [
      { id: 'sym', at: NUC_TOP, ax: 0.5, className: 'scene-tag key -translate-y-full !text-[22px]', children: <>{nucl(E.Z, A)}<small className="ml-2">{nuclideName(E.Z, A)}</small></> },
      ...OTHERS[el].map(([z, n], i) => ({ id: `o${i}`, at: [SIDE_AT[i][0], SIDE_AT[i][1] - 0.15, SIDE_AT[i][2] + 0.75] as [number, number, number], ax: 0.5, className: 'scene-name !text-[13px]', children: `${nuclideName(z, z + n)} · 对照` })),
      { id: 'nt', at: [NUC_TOP[0] - 1.8, NUC_TOP[1] - 2.6, NUC_TOP[2] + 1.2], ax: 0.5, name: true, className: 'scene-name', children: '中子盘' },
    ]
  const avgMass = averageMass(CL_ISOTOPES), approx = averageMass(CL_ISOTOPES.map(x => ({ mass: x.A, abundance: x.abundance })))
  return (
    <LabShell title="元素周期律" lessons={LESSONS} current="3" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['3'], VOICE)} actionsLabel="原子核模型"
      stage={<Scene3 view={view} Z={E.Z} N={N} cl={el === 'cl'} avgK={avg.k} wallCells={onWall ? (view === 'l3h' ? [1] : n14 ? [6, 7] : [6]) : []} others={OTHERS[el]} labels={labels} />}
      lesson={<LessonBlock no="3" title="同一格里的几种原子" concept="质子数定元素，中子数分核素" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>原子核由质子和中子构成。质量数 A = 质子数 Z + 中子数 N。具有一定数目质子和一定数目中子的一种原子叫做核素；质子数相同而中子数不同的同一元素的不同核素互称同位素。</p>
          <ul className="mt-3 flex flex-col gap-1.5 text-[14px] text-white/80">
            <li>元素由质子数决定：同位素在周期表里占同一格</li>
            <li>元素的相对原子质量，是按各种天然核素所占的比例算出的平均值</li>
            <li>碳-14 用来测定文物的年代；氘和氚是制造氢弹的原料</li>
          </ul>
          <p className="mt-3 text-[13.5px] text-white/65">原子核模型是放大的示意，质子、中子画成小球。</p>
        </>} />}
      finale={T.finale && <Fin tag="三种元素的核素都看过了" big="质子数定元素，中子数分核素">质子数相同、中子数不同的原子，是同一种元素的不同核素，互称同位素，住在周期表的同一格。周期表上的相对原子质量是它们的平均：氯约 35.45。</Fin>}
      panel={
        <Panel className="px-4 py-4">
          <div className="text-center">
            <div className="text-[13px] text-white/55">{nuclideName(E.Z, A)}</div>
            <div className="mt-1 text-[46px] leading-none font-bold tabular-nums">{nucl(E.Z, A)}</div>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2">
            <ParamTile symbol="Z" value={String(E.Z)} unit="质子数" />
            <ParamTile symbol="N" value={String(N)} unit="中子数" />
            <ParamTile symbol="A" value={String(A)} unit="质量数 = Z + N" />
          </div>
          {el === 'cl' && <>
            <h2 className="mt-4 text-[12.5px] text-white/55">氯的两种核素</h2>
            <div className="mt-2 flex flex-col gap-1 text-[14px] tabular-nums">
              {CL_ISOTOPES.map(x => <div key={x.A} className="flex justify-between rounded-lg bg-white/8 px-3 py-1.5"><span>{nucl(17, x.A)} · {x.mass}</span><span>{fix(x.abundance * 100, 2)}%</span></div>)}
            </div>
            {avg.k >= 1 && <p className="mt-3 rounded-xl bg-white/8 px-3 py-2.5 text-[14px] leading-relaxed">34.969 × 75.77% + 36.966 × 24.23% = <b className="text-[#ffcf5c]">{fix(avgMass, 2)}</b><br /><span className="text-white/65">用质量数近似：35 × 75.77% + 37 × 24.23% = {fix(approx, 2)}</span></p>}
          </>}
          {el !== 'cl' && <>
            <h2 className="mt-4 text-[12.5px] text-white/55">放回墙上的核素（{E.Z} 号那一格）</h2>
            <div className="mt-2 flex flex-col gap-1 text-[14px] tabular-nums">
              {placed[el].map(a => <div key={a} className="flex justify-between rounded-lg bg-white/8 px-3 py-1.5"><span>{nucl(E.Z, a)} {nuclideName(E.Z, a)}</span><span>Z {E.Z} · N {a - E.Z} · A {a}</span></div>)}
            </div>
          </>}
        </Panel>
      }
      actions={<>
        <LabButton primary={next === 'add'} pulse={next === 'add'} onClick={addN} disabled={N >= E.max || onWall || el === 'cl'}>加一个中子</LabButton>
        <LabButton pulse={next === 'back'} onClick={putBack} disabled={onWall || el === 'cl' || placed[el].includes(A)}>放回墙上</LabButton>
        <LabButton pulse={next === 'avg'} onClick={() => avg.run()} disabled={el !== 'cl' || avg.busy || avg.k >= 1}>算平均值</LabButton>
      </>}
      extras={
        <Control label="元素">
          <Segmented label="元素" pulse={next === 'el'} want={next === 'el' ? want : null} value={el} onChange={k => pick(k as L3Key)} disabled={onWall || avg.busy} options={(['h', 'c', 'cl'] as L3Key[]).map(k => ({ value: k, label: cname(L3_ELEMENTS[k].Z) }))} />
        </Control>
      }
    />
  )
}
