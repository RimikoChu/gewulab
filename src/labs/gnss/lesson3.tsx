// 卫星定位 · 第 3 课 三个球面交出一个点：三颗卫星一颗一颗张开球面，交线从一整个球面缩成一个圆、再缩成两个点，选出在地面上的那一个，再用距离公式验算。
import { useState } from 'react'
import { Glass, LabButton, LabShell, LessonBlock, ParamTile, type Task } from '@/components/lab/lab-shell'
import { useTasks } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import Scene3, { SAT_COLORS } from './scene3'
import { useRun, ease } from './anim'
import { LESSONS, goLesson } from './lessons'
import { PHONE, SATS, SAT_SUB, R, delta3, norm3, satRange, sphere2, sphere3, toGeodetic, travelTime } from './physics'
import { km, ms3 } from './fmt'
import { NARRATION } from './narration'
import { VOICE } from './voice'

const TASKS: Task[] = [
  { id: 's1', text: '张开 1 号卫星的球面', note: '距离 22020 km：手机在这个球面上的某处' },
  { id: 's2', text: '张开 2 号：两个球面交出什么', note: '距离 23103 km：两个球面交出一个圆' },
  { id: 's3', text: '张开 3 号：圆上还剩什么', note: '距离 23599 km：圆上只剩两个点' },
  { id: 'pick', text: '读两个点离地心多远，选出在地面上的那个', note: '6371 km 和 39770 km：手机在地面上，取前一个' },
  { id: 'check', text: '把选出的点代进 1 号卫星的方程验算', note: '算出 22020 km，对上了' },
]
const D = [0, 1, 2].map(satRange)

export default function Lesson3() {
  const [open, setOpen] = useState(0)
  const [picked, setPicked] = useState(false)
  const [checked, setChecked] = useState(false)
  const grow = useRun()
  const T = useTasks('gewu:gnss:3', TASKS)
  const busy = grow.busy
  const spread = () => { if (busy || open >= 3) return; const k = open + 1; setOpen(k); grow.run(1.8); T.check(id => (id === 's1' && k >= 1) || (id === 's2' && k >= 2) || (id === 's3' && k >= 3)) }
  const pick = () => { if (open < 3 || busy) return; setPicked(true); T.check(id => id === 'pick') }
  const verify = () => { if (!picked) return; setChecked(true); T.check(id => id === 'check') }
  const resetAll = () => { setOpen(0); setPicked(false); setChecked(false); grow.reset(1); T.reset() }

  const task = T.current
  const { hint, next }: { hint: string; next: 'spread' | 'pick' | 'check' | null } = (() => {
    if (!task) return { hint: '都做完了。拖动画面转着看：三个球面只在地面上的那一点碰到一起。', next: null }
    if (busy) return { hint: '球面在张开…', next: null }
    if (open < 3) return { hint: `张开 ${open + 1} 号卫星的球面`, next: 'spread' }
    if (!picked) return { hint: '两个交点：选出在地面上的那个', next: 'pick' }
    return { hint: '把选出的点代进 1 号卫星的方程，验算一下', next: 'check' }
  })()

  const radii = [0, 1, 2].map(i => i < open ? D[i] * (i === open - 1 ? ease(grow.p) : 1) : 0)
  const circle = open >= 2 && !(open === 2 && busy) ? sphere2(SATS[0], D[0], SATS[1], D[1]) : null
  const points = open >= 3 && !busy ? sphere3(SATS.slice(0, 3), D) : []
  const g = toGeodetic(PHONE), s1 = SATS[0], diff = delta3(PHONE, s1)
  return (
    <LabShell narration={voiced(NARRATION['3'], VOICE)} title="卫星定位" lessons={LESSONS} current="3" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="球面"
      stage={<Scene3 radii={radii} circle={circle} points={points} picked={picked} close={picked} />}
      lesson={<LessonBlock no="3" title="三个球面交出一个点" concept="三个球面交于两点，一个在地面上" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>空间直角坐标系里，两点间的距离 d = √((x − x₁)² + (y − y₁)² + (z − z₁)²)。到一个定点距离等于定值的点，组成一个球面。</p>
          <p className="mt-2">知道到 1 号卫星的距离，手机就在一个球面上；两个球面一般交于一个圆；第三个球面和这个圆交于两个点。</p>
          <p className="mt-2">两个点里一个在地球表面附近，另一个远在太空。手机在地面上，所以取前一个。</p>
          <p className="mt-3 text-[13.5px] text-white/65">坐标原点在地心，z 轴指向北极，x 轴指向本初子午线和赤道的交点，单位 km。三颗卫星的位置是示意的，不是某一时刻的真实位置。</p>
        </>} />}
      finale={T.finale && (
        <Glass className="px-6 py-5">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">位置找到了</p>
          <p className="mt-2 text-[21px] leading-snug font-bold">空间里三个距离把位置缩到两个点，只有一个在地球表面上</p>
          <p className="mt-2 text-[14px] leading-relaxed text-white/70">那个点就是手机：北纬 40°，东经 116°。</p>
        </Glass>
      )}
      panel={
        <Glass className="px-4 py-4">
          <div className="text-center">
            <div className="text-[13px] text-white/60">{open < 3 ? '已经张开的球面' : '三个球面的交点'}</div>
            <div className="mt-1 text-[40px] leading-none font-bold tracking-tight tabular-nums">{open < 3 ? `${open} / 3` : picked ? '北纬 40°' : '2 个'}</div>
            {picked && <div className="mt-1 text-[16px] font-semibold text-white/80">东经 {g.lon.toFixed(0)}°</div>}
          </div>
          <h2 className="mt-5 text-[12.5px] text-white/55">三个距离（km）</h2>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {[0, 1, 2].map(i => <ParamTile key={i} symbol={<span style={{ color: SAT_COLORS[i] }}>r<sub>{i + 1}</sub></span>} value={i < open ? km(D[i], 0) : '—'} unit={i < open ? `${ms3(travelTime(D[i]))} ms` : `${i + 1} 号卫星`} />)}
          </div>
          <h2 className="mt-5 text-[12.5px] text-white/55">卫星的坐标（km，星下点）</h2>
          <table className="mt-1 w-full text-[13px] tabular-nums">
            <tbody>{[0, 1, 2].map(i => <tr key={i} className="border-t border-white/10"><td className="py-1.5 text-white/70">{i + 1} 号</td><td className="text-white/55">北纬 {SAT_SUB[i][0]}°，东经 {SAT_SUB[i][1]}°</td><td className="text-right">({SATS[i].map(v => km(v, 0)).join(', ')})</td></tr>)}</tbody>
          </table>
          {points.length > 0 && <>
            <h2 className="mt-4 text-[12.5px] text-white/55">两个交点离地心</h2>
            <div className="mt-1 grid grid-cols-2 gap-2">
              {points.map((p, i) => <div key={i} className={`rounded-xl px-3 py-2 ${i === 0 && picked ? 'bg-[#35c7b3]/20' : 'bg-white/8'}`}><div className="text-[20px] font-bold tabular-nums">{km(norm3(p), 0)}</div><div className="text-[12px] text-white/55">{i === 0 ? `km · 地球半径 ${km(R, 0)}` : 'km · 远在太空'}</div></div>)}
            </div>
          </>}
          {checked && <div className="hint-in mt-4 rounded-xl bg-white/6 px-3 py-3 font-formula text-[14px] italic leading-relaxed">
            <p className="font-sans text-[12px] not-italic text-white/50">验算：代进 1 号卫星</p>
            <p>√(({km(PHONE[0], 1)} − {km(s1[0], 1)})² + ({km(PHONE[1], 1)} − {km(s1[1], 1)})² + ({km(PHONE[2], 1)} − {km(s1[2], 1)})²)</p>
            <p>= √({diff.map(v => `${km(v, 1)}²`).join(' + ')})</p>
            <p className="text-[#7fe3d4]">= {km(D[0], 1)} km ✓</p>
          </div>}
        </Glass>
      }
      actions={<>
        <LabButton primary pulse={next === 'spread'} onClick={spread} disabled={busy || open >= 3}>张开下一个球面</LabButton>
        <LabButton pulse={next === 'pick'} onClick={pick} disabled={open < 3 || busy || picked}>选地面上的点</LabButton>
        <LabButton pulse={next === 'check'} onClick={verify} disabled={!picked || checked}>验算</LabButton>
      </>}
      extras={null}
    />
  )
}
