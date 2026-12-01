// 立体几何 · 第 4 课 吊一根檩条（线面平行的判定和性质；面面平行的判定）
import { useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import Scene4 from './scene4'
import { useKeys, useMotion } from './hooks'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { BAY, CASES, fx, purlinGaps, PURLIN_H, PURLIN_LIFT, type CaseKey } from './physics'
import { Big, F, Step } from './ui'

const TASKS: Task[] = [
  { id: 'para', text: '把檩条吊到位，量它三处到楼板的距离', note: '1.50 m、1.50 m、1.50 m：檩条和楼板平行' },
  { id: 'cross', text: '看交线：屋面过这根檩条，和楼板交于檐口线', note: '檐口线和檩条平行' },
  { id: 'tilt', text: '换成“一头高”，再量三处', note: '1.50、1.80、2.10 m：延长线在南边 30 m 处穿过楼板的平面' },
  { id: 'truss', text: '看两榀屋架，量三处间距', note: '都是 3.00 m：两条相交直线都和另一榀平行，两榀就平行' },
  { id: 'slope', text: '看两坡屋面：西坡里的檩条和东坡平行，两坡却相交', note: '只有一条直线平行，不够' },
]
const KEYS = Object.keys(CASES) as CaseKey[]
const SHORT: Record<CaseKey, string> = { para: '和边梁平行', tilt: '一头高', truss: '两榀屋架', slope: '两坡屋面' }
const HANG = 4.0           // 吊着时离楼板的高度（m）

export default function Lesson4() {
  const [kase, setKase] = useState<CaseKey>('para')
  const [placed, setPlaced] = useState(false)
  const [measured, setMeasured] = useState(false)
  const [cross, setCross] = useState(false)
  const H = useMotion(0)                          // 吊下去的进度
  const [north, setNorth] = useState<number | null>(null)   // 键盘调过的北端高度
  const T = useTasks('gewu:solid:4', TASKS)
  const busy = H.busy
  const purlinCase = kase === 'para' || kase === 'tilt'
  const goalN = kase === 'tilt' ? PURLIN_H + PURLIN_LIFT : PURLIN_H
  const k = purlinCase ? H.v : 1
  const s = HANG + (PURLIN_H - HANG) * k, n = north ?? HANG + (goalN - HANG) * k
  const g = purlinGaps(s, n)

  const choose = (c: CaseKey) => { if (busy) return; setKase(c); setPlaced(false); setMeasured(false); setCross(false); setNorth(null); H.jump(c === 'para' || c === 'tilt' ? 0 : 1) }
  const place = () => {
    if (busy || placed) return
    if (!purlinCase) { setPlaced(true); return }
    H.jump(0); H.go(1, 0.32, () => setPlaced(true))
  }
  const measure = () => {
    if (busy || !placed || measured) return
    setMeasured(true)
    T.check(id => (id === 'para' && kase === 'para' && g.parallel) || (id === 'tilt' && kase === 'tilt' && Math.abs(g.north - goalN) < 1e-9) || (id === 'truss' && kase === 'truss'))
  }
  const look = () => {
    if (busy || !placed || cross) return
    setCross(true)
    T.check(id => (id === 'cross' && kase === 'para') || (id === 'slope' && kase === 'slope'))
  }
  const resetAll = () => { choose('para'); T.reset() }
  useKeys(['ArrowUp', 'ArrowDown'], key => {
    if (!purlinCase || !placed || busy) return
    let v = Math.round(((north ?? n) + (key === 'ArrowUp' ? 0.1 : -0.1)) * 100) / 100
    v = Math.max(0.6, Math.min(3, v)); if (Math.abs(v - PURLIN_H) < 0.05) v = PURLIN_H
    setNorth(v); setMeasured(m => m)
  })

  const task = T.current
  const want: CaseKey = !task ? 'slope' : task.id === 'cross' ? 'para' : (task.id as CaseKey)
  const { hint, next }: { hint: string; next: 'case' | 'place' | 'measure' | 'look' | null } = (() => {
    if (!task) return { hint: '和面里的一条线平行，就和这个面平行；两个面平行要两条相交直线。', next: null }
    if (busy) return { hint: '汽车吊把檩条慢慢放下去…', next: null }
    if (kase !== want) return { hint: `在“情形”里选“${SHORT[want]}”`, next: 'case' }
    if (!placed) return purlinCase ? { hint: kase === 'tilt' ? '吊到位：这次北端的吊索多收 0.6 m' : '吊到位：把檩条放到西坡第二道檩托上', next: 'place' } : { hint: kase === 'truss' ? '亮出来：第一榀和第二榀屋架' : '亮出来：西坡和东坡两个屋面', next: 'place' }
    if (task.id === 'cross' || task.id === 'slope') return { hint: task.id === 'cross' ? '看交线：过檩条的屋面和楼板交在哪儿？' : '看交线：两坡屋面交在哪儿？', next: 'look' }
    if (!measured) return { hint: kase === 'truss' ? '量距离：两榀之间量三处' : '量距离：从檩条三处向楼板打激光', next: 'measure' }
    return { hint: '拖檩条的这一头（↑↓），把它调平', next: null }
  })()

  return (
    <LabShell title="立体几何" lessons={LESSONS} current="4" narration={voiced(NARRATION['4'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="汽车吊和激光"
      stage={<Scene4 st={{ kase, s, n, placed, measured, cross }} />}
      lesson={<LessonBlock no="4" title="吊一根檩条" concept="和面里的一条线平行，就和这个面平行" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p><b className="text-white">直线与平面平行的判定定理</b>：如果平面外一条直线与此平面内的一条直线平行，那么该直线与此平面平行。</p>
          <p className="mt-2"><b className="text-white">性质定理</b>：一条直线与一个平面平行，如果过该直线的平面与此平面相交，那么该直线与交线平行。</p>
          <p className="mt-2"><b className="text-white">平面与平面平行的判定定理</b>：如果一个平面内的两条相交直线与另一个平面平行，那么这两个平面平行。</p>
          <p className="mt-2">两坡屋面里各有很多直线和对面平行，可它们都平行于屋脊，彼此不相交，所以两坡并不平行。</p>
        </>} />}
      finale={T.finale && (
        <Glass className="px-5 py-4">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">檩条、屋架、屋面都看过了</p>
          <p className="mt-1.5 text-[19px] leading-snug font-bold">檩条和楼板里的边梁平行，它就和整块楼板平行。两个平面要平行，得有两条相交的直线都和另一个面平行，一条不够。</p>
        </Glass>
      )}
      panel={
        <Glass className="px-4 py-4">
          {purlinCase ? <>
            <Big cap="檩条和楼板" value={measured ? (g.parallel ? '平行' : '不平行') : '—'} color={g.parallel ? '#7fe3d4' : '#ffb877'} />
            <Step k="南端到楼板" on={measured}>{fx(g.south)} m</Step>
            <Step k="中点到楼板" on={measured}>{fx(g.mid)} m</Step>
            <Step k="北端到楼板" on={measured}>{fx(g.north)} m</Step>
            {measured && !g.parallel && g.hit !== null && <Step k="延长线穿过楼板">南端以南 {fx(g.hit)} m</Step>}
            <div className="mt-3 grid grid-cols-2 gap-2">
              <ParamTile symbol="h南" value={fx(g.south)} unit="m · 南端高度" />
              <ParamTile symbol="h北" value={fx(g.north)} unit="m · 北端高度" />
            </div>
            <p className="mt-2 text-[13px] text-white/55">吊到位以后，键盘 ↑↓ 每次把北端升降 0.1 m。</p>
          </> : kase === 'truss' ? <>
            <Big cap="两榀屋架的间距" value={measured ? fx(BAY) : '—'} unit="m" color="#c08cff" />
            <Step k="下弦西端" on={measured}>{fx(BAY)} m</Step>
            <Step k="下弦东端" on={measured}>{fx(BAY)} m</Step>
            <Step k="屋脊处" on={measured}>{fx(BAY)} m</Step>
            <p className="mt-3 text-[14px] leading-relaxed text-white/80">第一榀的下弦和西上弦相交于檐口，两条都和第二榀平行。</p>
          </> : <>
            <Big cap="西坡和东坡" value={cross ? '相交' : '—'} color="#ffb877" />
            <p className="mt-3 text-[14px] leading-relaxed text-white/80">西坡里的檩条和屋脊平行，屋脊在东坡里：<F>檩条 ∥ 东坡</F>。可西坡里所有和东坡平行的直线，都互相平行，找不到两条相交的。</p>
          </>}
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'place'} pulse={next === 'place'} onClick={place} disabled={busy || placed}>{purlinCase ? '吊到位' : '亮出来'}</LabButton>
        <LabButton primary={next === 'measure'} pulse={next === 'measure'} onClick={measure} disabled={busy || !placed || measured || kase === 'slope'}>量距离</LabButton>
        <LabButton primary={next === 'look'} pulse={next === 'look'} onClick={look} disabled={busy || !placed || cross || kase === 'truss' || kase === 'tilt'}>看交线</LabButton>
      </>}
      extras={
        <Control label="情形">
          <Segmented label="情形" pulse={next === 'case'} want={want} value={kase} disabled={busy} onChange={v => choose(v as CaseKey)} options={KEYS.map(c => ({ value: c, label: SHORT[c] }))} />
        </Control>
      }
    />
  )
}
