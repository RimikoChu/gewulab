// 三角函数 · 第 3 课 座舱在哪儿（用单位圆定义正弦、余弦、正切；各象限的符号；sin²α + cos²α = 1）
import { useEffect, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import Scene3 from './scene3'
import { useArrows, useMotion } from './hooks'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { degText, groundHeight, LESSON3_ANGLES, m2, normalize, piText, pos, toRad, trigOf, tv, WHEELS, type WheelKey } from './physics'
import { Big, F, Table } from './ui'

const TASKS: Task[] = [
  { id: 'm30', text: '把 1 号舱转到 30°，量一量', note: 'y = 25.00 m，x = 43.30 m：sin 30° = 0.5，cos 30° ≈ 0.866' },
  { id: 'signs', text: '再到 150°、210°、330° 各量一次，看哪个读数变了正负号', note: '第二象限 cos 为负，第三象限都为负，第四象限 sin 为负' },
  { id: 'small', text: '换小轮，转到 30° 再量', note: 'y = 12.50 m，x = 21.65 m：三角形小了一半，比值不变' },
  { id: 'm90', text: '回大轮转到 90°', note: 'x = 0，tan 90° 不存在' },
]
type Ang = typeof LESSON3_ANGLES[number]
const SPEED = 45

export default function Lesson3() {
  const [wheel, setWheel] = useState<WheelKey>('big')
  const [pick, setPick] = useState<Ang>(30)
  const [measured, setMeasured] = useState(false)
  const [rows, setRows] = useState<{ w: WheelKey; a: number }[]>([])
  const [pending, setPending] = useState(false)      // 拖完松手：量一次
  const big = useMotion(0), small = useMotion(0)
  const M = wheel === 'big' ? big : small
  const T = useTasks('gewu:trig:3', TASKS)
  const ang = normalize(M.v).pos
  const at = !M.busy && Math.abs(ang - pick) < 1e-6
  const has = (w: WheelKey, a: number) => rows.some(r => r.w === w && r.a === a)

  const turn = () => { if (M.busy) return; setMeasured(false); let d = pick - ang; d -= Math.round(d / 360) * 360; if (Math.abs(d) < 1e-6) return; M.go(M.v + d, SPEED) }
  const measure = () => {
    if (M.busy || measured) return
    setMeasured(true)
    const a = Math.round(ang * 1e6) / 1e6, next = rows.some(r => r.w === wheel && r.a === a) ? rows : [...rows, { w: wheel, a }]; setRows(next)
    const h = (w: WheelKey, x: number) => next.some(r => r.w === w && r.a === x)
    T.check(id => (id === 'm30' && h('big', 30)) || (id === 'signs' && h('big', 150) && h('big', 210) && h('big', 330)) || (id === 'small' && h('small', 30)) || (id === 'm90' && h('big', 90)))
  }
  useEffect(() => { if (pending) { setPending(false); measure() } }, [pending])   // eslint-disable-line react-hooks/exhaustive-deps
  const swap = () => { if (M.busy) return; setMeasured(false); setWheel(w => (w === 'big' ? 'small' : 'big')) }
  const resetAll = () => { big.jump(0); small.jump(0); setWheel('big'); setPick(30); setMeasured(false); setRows([]); T.reset() }
  useArrows(d => { if (M.busy) return; setMeasured(false); M.go(M.v + d * 15, SPEED) })

  const task = T.current
  const wantWheel: WheelKey = task?.id === 'small' ? 'small' : 'big'
  const wantAng: Ang = task?.id === 'signs' ? ([150, 210, 330] as const).find(a => !has('big', a)) ?? 150 : task?.id === 'm90' ? 90 : 30
  const { hint, next }: { hint: string; next: 'wheel' | 'pick' | 'turn' | 'measure' | null } = (() => {
    if (!task) return { hint: '纵坐标除以半径是正弦，横坐标除以半径是余弦。', next: null }
    if (M.busy) return { hint: '1 号舱在转过去…', next: null }
    if (wheel !== wantWheel) return { hint: wantWheel === 'small' ? '按“换小轮”：同一个角，在半径 25 m 的轮上再量' : '按“换大轮”：回到大摩天轮', next: 'wheel' }
    if (pick !== wantAng) return { hint: `在“角”里选 ${wantAng}°`, next: 'pick' }
    if (!at) return { hint: `按“转到这里”：把 1 号舱转到 ${wantAng}°`, next: 'turn' }
    if (!measured) return { hint: `1 号舱到了 ${wantAng}°：按“量一量”`, next: 'measure' }
    return { hint: '量好了', next: null }
  })()

  const R = WHEELS[wheel].r, a = toRad(ang), p = pos(a, R), t = trigOf(a)
  const ex = (v: string | undefined, n: number) => (v && !/^−?\d+$/.test(v) ? `${v} ≈ ${tv(n)}` : tv(n))
  return (
    <LabShell title="三角函数" lessons={LESSONS} current="3" narration={voiced(NARRATION['3'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="1 号舱"
      stage={<Scene3 wheel={wheel} angle={M.v} measured={measured}
        onDrag={d => { if (M.busy) return; setMeasured(false); M.jump(d) }} onDragEnd={() => { M.jump(Math.round(M.v / 15) * 15); setPending(true) }} />}
      lesson={<LessonBlock no="3" title="座舱在哪儿" concept="纵坐标是正弦，横坐标是余弦" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>以轴心为原点、两条基准线为坐标轴。把半径当作 1，这个圆就是<b className="text-white">单位圆</b>。角 α 的终边和单位圆交于点 <F>P(x, y)</F>，规定</p>
          <p className="mt-2 text-center"><F className="text-[17px]">sin α = y，cos α = x，tan α = y / x（x ≠ 0）</F></p>
          <p className="mt-2">半径不是 1 时，把座舱到两条基准线的有向距离各除以半径 <F>r</F>：<F>sin α = y / r</F>，<F>cos α = x / r</F>。比值和半径无关。</p>
          <p className="mt-2">正负号看座舱在哪个象限：在水平基准线上方 y 为正，在竖直基准线右方 x 为正。</p>
          <p className="mt-2">半径、竖线、横线围成直角三角形，由勾股定理 <F>x² + y² = r²</F>，所以 <F>sin²α + cos²α = 1</F>。</p>
        </>} />}
      finale={T.finale && (
        <Glass className="px-5 py-4">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">四个象限都量过了</p>
          <p className="mt-1.5 text-[19px] leading-snug font-bold">座舱到水平基准线的有向距离除以半径是 sin α，到竖直基准线的有向距离除以半径是 cos α。正负号看座舱在第几象限。</p>
        </Glass>
      )}
      panel={
        <Glass className="px-4 py-4">
          <Big cap={<>α = {degText(ang)}{ang % 15 === 0 ? ` = ${piText(a)}` : ''}</>} value={measured ? tv(t.sin) : '—'} color="#7fe6f5" unit="sin α" />
          <div className="mt-4 grid grid-cols-2 gap-2">
            <ParamTile symbol="y" value={measured ? m2(p.y) : '—'} unit="m · 到水平基准线" />
            <ParamTile symbol="x" value={measured ? m2(p.x) : '—'} unit="m · 到竖直基准线" />
            <ParamTile symbol="sin α = y/r" value={measured ? ex(t.sinExact, t.sin) : '—'} unit="正弦" />
            <ParamTile symbol="cos α = x/r" value={measured ? ex(t.cosExact, t.cos) : '—'} unit="余弦" />
            <ParamTile symbol="tan α = y/x" value={measured ? (t.tan === null ? '不存在' : ex(t.tanExact, t.tan)) : '—'} unit={measured && t.tan === null ? 'x = 0' : '正切'} />
            <ParamTile symbol="h" value={measured ? m2(groundHeight(a, wheel)) : '—'} unit={`m · 离地（${WHEELS[wheel].hub} + ${R} sin α）`} />
          </div>
          {measured && <p className="mt-3 text-center text-[14px] text-white/85"><F>sin²α + cos²α</F> = {tv(t.sin)}² + {tv(t.cos)}² = 1</p>}
          <Table title="记录" head={['轮', 'α', 'sin', 'cos', 'tan']} rows={rows.map(r => { const q = trigOf(toRad(r.a)); return [WHEELS[r.w].name, degText(r.a), tv(q.sin), tv(q.cos), q.tan === null ? '不存在' : tv(q.tan)] })} />
          {rows.length === 0 && <p className="mt-3 text-[13px] text-white/55">拖着 1 号舱到别的位置试试，或者按键盘 ↑↓，每次 15°。</p>}
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'turn'} pulse={next === 'turn'} onClick={turn} disabled={M.busy || at}>转到这里</LabButton>
        <LabButton primary={next === 'measure'} pulse={next === 'measure'} onClick={measure} disabled={M.busy || measured}>量一量</LabButton>
        <LabButton pulse={next === 'wheel'} onClick={swap} disabled={M.busy}>{wheel === 'big' ? '换小轮' : '换大轮'}</LabButton>
      </>}
      extras={
        <Control label="角">
          <Segmented label="角" pulse={next === 'pick'} want={String(wantAng) as `${Ang}`} value={String(pick) as `${Ang}`} disabled={M.busy} onChange={v => { setPick(Number(v) as Ang); setMeasured(false) }} options={LESSON3_ANGLES.map(a => ({ value: String(a) as `${Ang}`, label: `${a}°` }))} />
        </Control>
      }
    />
  )
}
