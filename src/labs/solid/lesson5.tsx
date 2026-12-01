// 立体几何 · 第 5 课 扶正一根中柱（线面垂直的定义和判定；面面垂直的判定）
import { useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import Scene5 from './scene5'
import { useKeys, useMotion } from './hooks'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { BEAMS, degText, fx, POST_TILT, postAngle, SWEEP, type BeamKey } from './physics'
import { Big, F, Step, Table } from './ui'

const TASKS: Task[] = [
  { id: 'ns', text: '角尺沿南北向的梁量', note: '90°：可是柱顶偏了 0.26 m' },
  { id: 'ew', text: '角尺沿东西向的梁量', note: '85°：只和一条直线垂直，不够' },
  { id: 'fix', text: '扶正，两个方向再各量一次', note: '都是 90°' },
  { id: 'sweep', text: '转着量一圈', note: '30°、60°、135° 方向都是 90°：和楼板里的每一条直线都垂直' },
]
const KEYS = Object.keys(BEAMS) as BeamKey[]

export default function Lesson5() {
  const [beam, setBeam] = useState<BeamKey>('ns')
  const [tx, setTx] = useState(POST_TILT)        // 向东歪了几度
  const [tn, setTn] = useState(0)                // 向北歪了几度
  const [measured, setMeasured] = useState(false)
  const [log, setLog] = useState<{ beam: BeamKey; tilt: number; angle: number }[]>([])
  const F0 = useMotion(0), R = useMotion(-1)     // 扶正的进度；转一圈的方位角（−1 是没转）
  const T = useTasks('gewu:solid:5', TASKS)
  const busy = F0.busy || R.busy
  const k = F0.busy ? 1 - F0.v : 1
  const tilt = Math.hypot(tx, tn) * k, tiltAz = Math.atan2(tn, tx) * 180 / Math.PI
  const ang = postAngle(tilt, BEAMS[beam].az - tiltAz).angle

  const choose = (b: BeamKey) => { if (busy) return; setBeam(b); setMeasured(false) }
  const measure = () => {
    if (busy || measured) return
    setMeasured(true)
    const nl = [...log, { beam, tilt, angle: ang }]; setLog(nl)
    T.check(id => (id === 'ns' && beam === 'ns' && tilt > 1) || (id === 'ew' && beam === 'ew' && tilt > 1) || (id === 'fix' && tilt < 1e-6 && (['ns', 'ew'] as BeamKey[]).every(b => nl.some(r => r.beam === b && r.tilt < 1e-6))))
  }
  const straighten = () => { if (busy || tilt < 1e-6) return; setMeasured(false); F0.jump(0); F0.go(1, 0.45, () => { setTx(0); setTn(0); F0.jump(0) }) }
  const sweep = () => { if (busy || tilt > 1e-6) return; R.jump(0); R.go(360, 72, () => T.check(id => id === 'sweep')) }
  const resetAll = () => { F0.jump(0); R.jump(-1); setBeam('ns'); setTx(POST_TILT); setTn(0); setMeasured(false); setLog([]); T.reset() }
  useKeys(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'], key => {
    if (busy) return
    setMeasured(false); R.jump(-1)
    if (key === 'ArrowLeft') setTx(v => Math.max(-10, v - 1)); if (key === 'ArrowRight') setTx(v => Math.min(10, v + 1))
    if (key === 'ArrowUp') setTn(v => Math.min(10, v + 1)); if (key === 'ArrowDown') setTn(v => Math.max(-10, v - 1))
  })

  const task = T.current
  const wantBeam: BeamKey = task?.id === 'ew' ? 'ew' : task?.id === 'fix' ? (log.some(r => r.beam === 'ew' && r.tilt < 1e-6) ? 'ns' : 'ew') : 'ns'
  const { hint, next }: { hint: string; next: 'beam' | 'measure' | 'fix' | 'sweep' | null } = (() => {
    if (!task) return { hint: '和楼板里两条相交的直线都垂直，中柱就和楼板垂直。', next: null }
    if (F0.busy) return { hint: '把柱顶往西推，扶正…', next: null }
    if (R.busy) return { hint: '角尺绕着柱脚转一圈…', next: null }
    if (task.id === 'fix' && tilt > 1e-6) return { hint: '扶正：把柱顶推回去，直到两个方向都是 90°', next: 'fix' }
    if (task.id === 'sweep') return tilt > 1e-6 ? { hint: '扶正：把柱顶推回去，直到两个方向都是 90°', next: 'fix' } : { hint: '转着量一圈：角尺绕柱脚转，每停一处读一次', next: 'sweep' }
    if (beam !== wantBeam) return { hint: `在“角尺沿哪根梁”里选“${BEAMS[wantBeam].name}”`, next: 'beam' }
    if (!measured) return { hint: beam === 'ns' ? '量夹角：角尺沿南北向的梁贴上去' : '量夹角：角尺换到东西向的梁', next: 'measure' }
    return { hint: '拖柱顶，把它扳歪再看两个读数（←→ ↑↓）', next: null }
  })()

  const view = T.finale ? 'postFar' : R.v >= 0 ? 'postTop' : beam === 'ns' ? 'postW' : 'postS'
  return (
    <LabShell title="立体几何" lessons={LESSONS} current="5" narration={voiced(NARRATION['5'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="角尺"
      stage={<Scene5 st={{ tilt, tiltAz, ruler: BEAMS[beam].az, measured, sweep: R.v >= 0 ? R.v : null, pushing: F0.busy, done: !!T.finale, view }} />}
      lesson={<LessonBlock no="5" title="扶正一根中柱" concept="和面里两条相交的线都垂直，才算垂直" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p><b className="text-white">直线与平面垂直的定义</b>：如果直线 <F>l</F> 与平面 α 内的任意一条直线都垂直，就说直线 <F>l</F> 与平面 α 互相垂直。</p>
          <p className="mt-2"><b className="text-white">判定定理</b>：如果一条直线与一个平面内的两条相交直线都垂直，那么该直线与此平面垂直。</p>
          <p className="mt-2"><b className="text-white">平面与平面垂直的判定定理</b>：如果一个平面过另一个平面的垂线，那么这两个平面垂直。</p>
          <p className="mt-2">中柱向东歪的时候，它和南北向的梁仍然垂直；只看这一个方向，看不出它歪了。</p>
        </>} />}
      finale={T.finale && (
        <Glass className="px-5 py-4">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">中柱扶正了</p>
          <p className="mt-1.5 text-[19px] leading-snug font-bold">只和楼板里的一条直线垂直，中柱还可能歪。和两条相交的直线都垂直，它就和楼板垂直，也就和楼板里的每一条直线都垂直。</p>
        </Glass>
      )}
      panel={
        <Glass className="px-4 py-4">
          <Big cap="中柱和这根梁的夹角" value={measured || R.v >= 0 ? degText(R.v >= 0 ? postAngle(tilt, R.v - tiltAz).angle : ang) : '—'} color="#ffb877" />
          <div className="mt-4 grid grid-cols-2 gap-2">
            <ParamTile symbol="歪" value={degText(tilt)} unit="中柱歪了几度" />
            <ParamTile symbol="偏" value={fx(postAngle(tilt, 0).offset)} unit="m · 柱顶偏了多远" />
          </div>
          {R.v >= 0 && SWEEP.map(a => <Step key={a} k={`沿 ${a}° 方向`} on={R.v >= a}>{degText(postAngle(tilt, a - tiltAz).angle)}</Step>)}
          <Table title="记录" head={['角尺沿', '中柱歪', '夹角']} rows={log.map(r => [BEAMS[r.beam].name, degText(r.tilt), degText(r.angle)])} />
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'measure'} pulse={next === 'measure'} onClick={measure} disabled={busy || measured}>量夹角</LabButton>
        <LabButton primary={next === 'fix'} pulse={next === 'fix'} onClick={straighten} disabled={busy || tilt < 1e-6}>扶正</LabButton>
        <LabButton primary={next === 'sweep'} pulse={next === 'sweep'} onClick={sweep} disabled={busy || tilt > 1e-6}>转着量一圈</LabButton>
      </>}
      extras={
        <Control label="角尺沿哪根梁">
          <Segmented label="角尺沿哪根梁" pulse={next === 'beam'} want={wantBeam} value={beam} disabled={busy} onChange={v => choose(v as BeamKey)} options={KEYS.map(b => ({ value: b, label: BEAMS[b].name }))} />
        </Control>
      }
    />
  )
}
