// 立体几何 · 第 3 课 一刀切出几边形（三点定面；平面和正方体各面的交线；截面的形状）—— 样板课
import { useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { cn } from '@/lib/utils'
import { useTasks } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import Scene3 from './scene3'
import { useKeys, useMotion } from './hooks'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { cutOf, CUTS, edgePoint, FACES, fx, PENTA_AUX, planeText, type CutKey, type EdgePt } from './physics'
import type { CutState } from './station3'
import { Big, Table } from './ui'

const TASKS: Task[] = [
  { id: 'corner', text: '过 AB、AD、AA₁ 三条棱的中点切一刀', note: '正三角形，边长 2√2 ≈ 2.83 dm' },
  { id: 'diag', text: '过 A、C、C₁ 切一刀', note: '矩形：4 dm × 4√2 ≈ 5.66 dm' },
  { id: 'penta', text: '过 AB 的中点、BC 的中点和 D₁ 切一刀', note: '五边形：底面上的交线要延长才找得到另外两个顶点' },
  { id: 'hexa', text: '过 BC、BB₁、A₁B₁ 三条棱的中点切一刀', note: '正六边形，边长 2√2 ≈ 2.83 dm' },
  { id: 'count', text: '数一数：四种截面的边数都没有超过 6', note: '正方体只有六个面，截面每条边在一个面上' },
]
const KEYS = Object.keys(CUTS) as CutKey[]
const MARK_HINT: Record<CutKey, string> = {
  corner: '标出三点：AB、AD、AA₁ 三条棱的中点',
  diag: '标出三点：A、C、C₁',
  penta: '标出三点：AB 的中点、BC 的中点和 D₁',
  hexa: '标出三点：BC、BB₁、A₁B₁ 三条棱的中点',
}
const SHORT: Record<CutKey, string> = { corner: '一个角', diag: '对角面', penta: '中点和 D₁', hexa: '六条棱中点' }
const same = (a: readonly EdgePt[], b: readonly EdgePt[]) => a.every((p, i) => p.e === b[i].e && Math.abs(p.t - b[i].t) < 1e-9)

export default function Lesson3() {
  const [cut, setCut] = useState<CutKey>('corner')
  const [pts, setPts] = useState<EdgePt[]>(() => CUTS.corner.pts.map(p => ({ ...p })))
  const [marked, setMarked] = useState(false)
  const [sel, setSel] = useState(0)
  const [rows, setRows] = useState<{ k: CutKey; name: string; n: number; area: number }[]>([])
  const M = useMotion(0), K = useMotion(0), L = useMotion(0)
  const T = useTasks('gewu:solid:3', TASKS)
  const busy = M.busy || K.busy || L.busy
  const c = marked ? cutOf(pts) : null
  const lifted = L.v > 0.999, cutDone = K.v > 0.999

  const choose = (k: CutKey) => { if (busy) return; setCut(k); setPts(CUTS[k].pts.map(p => ({ ...p }))); setMarked(false); setSel(0); M.jump(0); K.jump(0); L.jump(0) }
  const mark = () => { if (busy || marked) return; setMarked(true); M.jump(0); M.go(1, cut === 'penta' ? 0.22 : 0.34) }
  const doCut = () => { if (busy || !c || cutDone) return; K.go(1, 0.3) }
  const lift = () => {
    if (busy || !cutDone || lifted || !c) return
    L.go(1, 0.7, () => {
      const preset = same(pts, CUTS[cut].pts)
      setRows(r => [...r.filter(x => x.k !== cut || !preset), { k: cut, name: c.name, n: c.poly.n, area: c.poly.area }])
      if (preset) T.check(id => id === cut || (id === 'count' && KEYS.every(k => k === cut || T.done[k])))
    })
  }
  const resetAll = () => { choose('corner'); setRows([]); T.reset() }
  // 键盘：↑↓ 让选中的点沿棱挪 0.5 dm，Tab 换点（切下去之前）
  useKeys(['ArrowUp', 'ArrowDown', 'Tab'], k => {
    if (!marked || K.v > 0 || busy) return
    if (k === 'Tab') { setSel(i => (i + 1) % 3); return }
    setPts(ps => ps.map((p, i) => (i === sel ? { ...p, t: Math.round(Math.min(1, Math.max(0, p.t + (k === 'ArrowUp' ? 0.125 : -0.125))) * 1000) / 1000 } : p)))
  })

  const task = T.current
  const want: CutKey = (task && task.id !== 'count' ? task.id : 'hexa') as CutKey
  const { hint, next }: { hint: string; next: 'cut' | 'mark' | 'saw' | 'lift' | null } = (() => {
    if (!task) return { hint: '三点定一个平面；截面每条边在一个面上，所以最多六条边。', next: null }
    if (M.busy) return { hint: cut === 'penta' ? '底面上的交线 MN 往两边延长，碰到 AD、CD 的延长线…' : '平面和正方体的面一条一条交出线…', next: null }
    if (K.busy) return { hint: '热丝贴着平面推过去…', next: null }
    if (L.busy) return { hint: '把切下来的一块搬开…', next: null }
    if (cut !== want && !(marked && !lifted)) return { hint: `在“切法”里选“${SHORT[want]}”`, next: 'cut' }
    if (!marked) return { hint: MARK_HINT[cut], next: 'mark' }
    if (!c) return { hint: '三个点在一条直线上，定不出一个平面，挪开一个。', next: null }
    if (!cutDone) return { hint: cut === 'penta' ? '切下去：从延长线的交点连到 D₁，定出另外两个顶点' : '切下去：热丝沿这个平面推过去', next: 'saw' }
    if (!lifted) return { hint: '搬开一半，看断面是几边形', next: 'lift' }
    if (cut !== want) return { hint: `在“切法”里选“${SHORT[want]}”`, next: 'cut' }
    return { hint: '沿着棱挪一个点（↑↓，Tab 换点），看截面怎么变', next: null }
  })()

  const st: CutState = {
    pts: marked ? pts.map(edgePoint) : [], pl: c?.pl ?? null, sec: c?.sec.pts ?? [], faces: c?.sec.faces ?? [],
    mark: M.v, cut: K.v, lift: L.v, aux: cut === 'penta' && marked && same(pts, CUTS.penta.pts) && M.v > 0.3 ? PENTA_AUX : null, sel: marked && K.v === 0 ? sel : undefined,
  }
  const cutFaces = new Set(c?.sec.faces ?? [])
  return (
    <LabShell title="立体几何" lessons={LESSONS} current="3" narration={voiced(NARRATION['3'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="热丝切割机"
      stage={<Scene3 st={st} wide={cut === 'penta' && marked && !cutDone} name={c?.name} />}
      lesson={<LessonBlock no="3" title="一刀切出几边形" concept="三个点定一个面，面和面交出一条线" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p><b className="text-white">基本事实 1</b>：过不在一条直线上的三个点，有且只有一个平面。</p>
          <p className="mt-2"><b className="text-white">基本事实 3</b>：如果两个不重合的平面有一个公共点，那么它们有且只有一条过该点的公共直线。</p>
          <p className="mt-2">截面的每一条边，是截面和正方体某一个面的交线。正方体只有六个面，所以截面最多是六边形。</p>
          <p className="mt-2">两个平面平行，第三个平面和它们相交，两条交线平行：所以截面上落在一对对面上的两条边是平行的。</p>
        </>} />}
      finale={T.finale && (
        <Glass className="px-5 py-4">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">四种截面都切出来了</p>
          <p className="mt-1.5 text-[19px] leading-snug font-bold">三个点定一个平面。截面的每条边是这个平面和正方体一个面的交线，所以最多六条边。平行的两个面上，交线也平行。</p>
        </Glass>
      )}
      panel={
        <Glass className="px-4 py-4">
          <Big cap={c ? planeText(c.pl) : '截面'} value={c && M.v > 0.99 ? c.name : '—'} color="#ffcf7a" />
          <div className="mt-4 grid grid-cols-2 gap-2">
            <ParamTile symbol="n" value={c && M.v > 0.99 ? String(c.poly.n) : '—'} unit="条边" />
            <ParamTile symbol="S" value={c && lifted ? fx(c.poly.area) : '—'} unit="dm² · 截面面积" />
          </div>
          {c && lifted && <p className="mt-2 text-[13.5px] text-white/80">各边长：{c.poly.sides.map(x => fx(x)).join('、')} dm</p>}
          <h2 className="mt-4 text-[12.5px] text-white/55">正方体的六个面：被切到的亮起</h2>
          <div className="mt-1.5 grid grid-cols-6 gap-1.5">
            {FACES.map(f => <div key={f.key} className={cn('rounded-md py-1.5 text-center text-[12px] transition-colors', c && M.v > 0.99 && cutFaces.has(f.key) ? 'bg-[#45d6ee]/80 font-semibold text-[#06231f]' : 'bg-white/8 text-white/55')}>{f.name.replace('底面', '').replace('面', '')}</div>)}
          </div>
          <Table title="记录" head={['切法', '截面', '边数', '面积（dm²）']} rows={rows.map(r => [CUTS[r.k].name, r.name, String(r.n), fx(r.area)])} />
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'mark'} pulse={next === 'mark'} onClick={mark} disabled={busy || marked}>标出三点</LabButton>
        <LabButton primary={next === 'saw'} pulse={next === 'saw'} onClick={doCut} disabled={busy || !c || cutDone || M.v < 1}>切下去</LabButton>
        <LabButton primary={next === 'lift'} pulse={next === 'lift'} onClick={lift} disabled={busy || !cutDone || lifted}>搬开一半</LabButton>
      </>}
      extras={
        <Control label="切法">
          <Segmented label="切法" pulse={next === 'cut'} want={want} value={cut} disabled={busy} onChange={v => choose(v as CutKey)} options={KEYS.map(k => ({ value: k, label: SHORT[k] }))} />
        </Control>
      }
    />
  )
}
