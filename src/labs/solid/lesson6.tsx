// 立体几何 · 第 6 课 屋面有多陡（二面角和它的平面角；直线和平面所成的角）
import { useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import Scene6 from './scene6'
import { useKeys, useMotion } from './hooks'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { degText, EAVE_AT, PITCH, rulerAngle, SKEWS, type SkewKey } from './physics'
import { Big, F, Table } from './ui'

const TASKS: Task[] = [
  { id: 'perp', text: '尺子垂直于檐口，量屋面和楼板的夹角', note: '36.87°，tan θ = 3/4' },
  { id: 'skew', text: '把尺子斜过来，和檐口成 60°、45° 各量一次', note: '31.31°、25.10°：斜着量偏小' },
  { id: 'move', text: '沿檐口换一个点，垂直着再量', note: '还是 36.87°：和点取在哪儿无关' },
  { id: 'ridge', text: '到屋脊，量两坡屋面的夹角', note: '106.26°：36.87° × 2 + 106.26° = 180°' },
]
const KEYS = Object.keys(SKEWS) as SkewKey[]
/** 南端在世界 z = 6；离南端 d 米就是 z = 6 − d */
const zOf = (d: number) => 6 - d
/** 屋脊上量的那一处：第一榀屋架南边，免得被屋架的中柱挡住 */
const RIDGE_Z = 6.1

export default function Lesson6() {
  const [skew, setSkew] = useState(90)
  const [spot, setSpot] = useState(0)              // 在檐口的第几个点
  const [ridge, setRidge] = useState(false)
  const [measured, setMeasured] = useState(false)
  const [rows, setRows] = useState<{ where: string; skew: number; v: number }[]>([])
  const Z = useMotion(zOf(EAVE_AT[0]))
  const T = useTasks('gewu:solid:6', TASKS)
  const busy = Z.busy
  const key = KEYS.find(k => SKEWS[k].v === skew) ?? ('' as SkewKey)
  const v = ridge ? 180 - 2 * PITCH : rulerAngle(PITCH, skew)

  const measure = () => {
    if (busy || measured) return
    setMeasured(true)
    const where = ridge ? '屋脊' : `檐口 ${EAVE_AT[spot]} m 处`
    const nr = [...rows, { where, skew: ridge ? 90 : skew, v }]; setRows(nr)
    T.check(id => (id === 'perp' && !ridge && skew === 90 && spot === 0) || (id === 'skew' && !ridge && [60, 45].every(s => nr.some(r => r.skew === s && r.where !== '屋脊'))) || (id === 'move' && !ridge && skew === 90 && spot === 1) || (id === 'ridge' && ridge))
  }
  const choose = (k: SkewKey) => { if (busy || ridge) return; setSkew(SKEWS[k].v); setMeasured(false) }
  const move = () => { if (busy || ridge) return; const n = 1 - spot; setSpot(n); setMeasured(false); Z.go(zOf(EAVE_AT[n]), 2.4) }
  const toRidge = () => { if (busy) return; setRidge(r => !r); setMeasured(false) }
  const resetAll = () => { setSkew(90); setSpot(0); setRidge(false); setMeasured(false); setRows([]); Z.jump(zOf(EAVE_AT[0])); T.reset() }
  useKeys(['ArrowLeft', 'ArrowRight'], k => { if (busy || ridge) return; setSkew(s => Math.max(15, Math.min(90, s + (k === 'ArrowRight' ? 5 : -5)))); setMeasured(false) })

  const task = T.current
  const wantKey: SkewKey = task?.id === 'skew' ? (rows.some(r => r.skew === 60) ? 's45' : 's60') : 's90'
  const { hint, next }: { hint: string; next: 'skew' | 'measure' | 'move' | 'ridge' | null } = (() => {
    if (!task) return { hint: '量二面角，尺子要垂直于棱。', next: null }
    if (busy) return { hint: '量角器沿檐口滑过去…', next: null }
    if (task.id === 'ridge') return ridge ? (measured ? { hint: '量好了', next: null } : { hint: '量夹角：量角器的两条边各贴一坡', next: 'measure' }) : { hint: '到屋脊去，量两坡屋面的夹角', next: 'ridge' }
    if (ridge) return { hint: '回到檐口', next: 'ridge' }
    if (key !== wantKey) return { hint: `在“尺子和檐口的夹角”里选“${SKEWS[wantKey].name}”`, next: 'skew' }
    if (task.id === 'move' && spot === 0) return { hint: `换一个点：量角器沿檐口滑到离南端 ${EAVE_AT[1]} m 处`, next: 'move' }
    if (!measured) return { hint: skew === 90 ? '量夹角：两条边都垂直于檐口' : `量夹角：贴屋面的那条边和檐口成 ${skew}°`, next: 'measure' }
    return { hint: '在屋面里转这条边（←→），找读数最大的方向', next: null }
  })()

  return (
    <LabShell title="立体几何" lessons={LESSONS} current="6" narration={voiced(NARRATION['6'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="大量角器"
      stage={<Scene6 st={{ skew: ridge ? 90 : skew, zP: ridge ? RIDGE_Z : Z.v, slide: 0, ridge, measured, far: spot === 1 || Z.busy }} />}
      lesson={<LessonBlock no="6" title="屋面有多陡" concept="量二面角，尺子要垂直于棱" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>从一条直线出发的两个半平面所组成的图形叫做<b className="text-white">二面角</b>，这条直线叫做二面角的棱。</p>
          <p className="mt-2">在棱上任取一点，在两个面内分别作垂直于棱的射线，这两条射线所成的角叫做<b className="text-white">二面角的平面角</b>。它的大小和点取在棱上哪里无关。</p>
          <p className="mt-2">平面的一条斜线和它在平面上的射影所成的角，叫做这条直线和平面所成的角。屋面里一条和檐口成 φ 角的直线，和楼板所成的角满足 <F>sin θ = sin 36.87° × sin φ</F>，φ = 90° 时最大。</p>
        </>} />}
      finale={T.finale && (
        <Glass className="px-5 py-4">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">檐口和屋脊都量过了</p>
          <p className="mt-1.5 text-[19px] leading-snug font-bold">量二面角，要在棱上取一点，在两个面里各作一条垂直于棱的线，量它们的夹角。斜着量，量到的是一条直线和平面所成的角，比二面角小。</p>
        </Glass>
      )}
      panel={
        <Glass className="px-4 py-4">
          <Big cap={ridge ? '两坡屋面的夹角' : '量到的角'} value={measured ? degText(v) : '—'} color="#ffb877" />
          <div className="mt-4 grid grid-cols-2 gap-2">
            <ParamTile symbol="φ" value={ridge ? '—' : degText(skew)} unit="尺子和檐口的夹角" />
            <ParamTile symbol="tan" value={!ridge && skew === 90 && measured ? '3/4' : '—'} unit="脊高 3 m ÷ 半跨 4 m" />
          </div>
          <Table title="记录" head={['在哪儿', '尺子和檐口', '量到的角']} rows={rows.map(r => [r.where, r.where === '屋脊' ? '垂直' : degText(r.skew), degText(r.v)])} />
          {!ridge && <p className="mt-3 text-[13px] text-white/55">键盘 ←→ 每次把贴屋面的边转 5°。</p>}
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'measure'} pulse={next === 'measure'} onClick={measure} disabled={busy || measured}>量夹角</LabButton>
        <LabButton primary={next === 'move'} pulse={next === 'move'} onClick={move} disabled={busy || ridge}>换一个点</LabButton>
        <LabButton primary={next === 'ridge'} pulse={next === 'ridge'} onClick={toRidge} disabled={busy}>{ridge ? '回檐口' : '到屋脊量'}</LabButton>
      </>}
      extras={
        <Control label="尺子和檐口的夹角">
          <Segmented label="尺子和檐口的夹角" pulse={next === 'skew'} want={wantKey} value={key} disabled={busy || ridge} onChange={k => choose(k as SkewKey)} options={KEYS.map(k => ({ value: k, label: SKEWS[k].name }))} />
        </Control>
      }
    />
  )
}
