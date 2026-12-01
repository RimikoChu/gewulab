// 三角函数 · 第 2 课 一根辐条那么长的弧（弧度制：1 rad 的定义；l = αr；S = ½lr；角度和弧度互化）
import { useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import Scene2, { type Spot2 } from './scene2'
import { useMotion } from './hooks'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { cabinAngle, degText, m2, num, radText, sectorArea, stripAngle, STRIPS, toDeg, toRad, WHEELS, type StripKey, type WheelKey } from './physics'
import { Big, F, Table } from './ui'

const TASKS: Task[] = [
  { id: 'one', text: '贴 1 根灯带（50 m），量它对的圆心角', note: '57.30°：这就是 1 弧度' },
  { id: 'full', text: '贴满一圈，数用了几根', note: '6.28 根：360° = 2π rad，180° = π rad' },
  { id: 'small', text: '换小轮，贴 1 根 25 m 的灯带，再量', note: '还是 57.30°：弧度只看弧长和半径的比' },
  { id: 'cab', text: '回到大轮，只贴 1 号舱到 3 号舱这一段', note: '30° = π/6，弧长 26.18 m = π/6 × 50' },
]
const KEYS = Object.keys(STRIPS) as StripKey[]
const SPEED = 30            // 小车每秒爬 30 m（大轮）；小轮按比例慢一半

export default function Lesson2() {
  const [wheel, setWheel] = useState<WheelKey>('big')
  const [pick, setPick] = useState<StripKey>('one')
  const [cab, setCab] = useState<number | null>(null)       // 点了某只舱：灯带从 0° 贴到它
  const [measured, setMeasured] = useState(false)
  const [rows, setRows] = useState<{ w: WheelKey; len: number }[]>([])
  const [warn, setWarn] = useState(false)
  const L = useMotion(0)
  const T = useTasks('gewu:trig:2', TASKS)
  const R = WHEELS[wheel].r
  const goal = cab ? toRad(cabinAngle(cab)) * R : STRIPS[pick].len(R)
  const laid = !L.busy && L.v > 0 && Math.abs(L.v - goal) < 1e-6

  const lay = () => { if (L.busy) return; setMeasured(false); setWarn(false); L.jump(0); L.go(goal, SPEED * R / 50) }
  const measure = () => {
    if (!laid) { setWarn(true); return }
    if (measured) return
    setMeasured(true)
    const next = [...rows, { w: wheel, len: goal }]; setRows(next)
    T.check(id => (id === 'one' && wheel === 'big' && !cab && pick === 'one') || (id === 'full' && wheel === 'big' && !cab && pick === 'full') ||
      (id === 'small' && wheel === 'small' && !cab && pick === 'one') || (id === 'cab' && wheel === 'big' && (pick === 'cab3' || cab === 3)))
  }
  const swap = () => { if (L.busy) return; L.jump(0); setMeasured(false); setCab(null); setWarn(false); setWheel(w => (w === 'big' ? 'small' : 'big')) }
  const choose = (k: StripKey) => { setPick(k); setCab(null); L.jump(0); setMeasured(false); setWarn(false) }
  const clickCabin = (n: number) => { if (L.busy || n === 1) return; setCab(n); setMeasured(false); setWarn(false); L.jump(0); L.go(toRad(cabinAngle(n)) * R, SPEED * R / 50) }
  const resetAll = () => { L.jump(0); setWheel('big'); setPick('one'); setCab(null); setMeasured(false); setRows([]); setWarn(false); T.reset() }

  const task = T.current
  const wantWheel: WheelKey = task?.id === 'small' ? 'small' : 'big'
  const wantPick: StripKey = task?.id === 'full' ? 'full' : task?.id === 'cab' ? 'cab3' : 'one'
  const { hint, next }: { hint: string; next: 'wheel' | 'pick' | 'lay' | 'measure' | null } = (() => {
    if (!task) return { hint: '弧长等于半径，圆心角就是 1 弧度；一圈是 2π 弧度。', next: null }
    if (L.busy) return { hint: '检修小车沿着轮缘爬，灯带一段段贴上去…', next: null }
    if (warn) return { hint: '先把灯带贴上去，再量它对着的角。', next: 'lay' }
    if (wheel !== wantWheel) return { hint: wantWheel === 'small' ? '按“换小轮”：到半径 25 m 的小摩天轮上再试' : '按“换大轮”：回到大摩天轮', next: 'wheel' }
    if ((pick !== wantPick || cab) && !(measured && laid)) return { hint: `在“贴多长”里选“${STRIPS[wantPick].name}”`, next: 'pick' }
    if (pick !== wantPick || cab) return { hint: `在“贴多长”里选“${STRIPS[wantPick].name}”`, next: 'pick' }
    if (!laid) return { hint: task.id === 'full' ? '按“贴上灯带”：一根接一根，贴满一整圈' : task.id === 'small' ? '按“贴上灯带”：小轮用 25 m 一根的灯带' : task.id === 'cab' ? '按“贴上灯带”：只贴 1 号舱到 3 号舱' : '按“贴上灯带”：这根灯带和辐条一样长，50 m', next: 'lay' }
    if (!measured) return { hint: '按“量圆心角”：轴心到灯带两端各连一根辐条', next: 'measure' }
    return { hint: '量好了', next: null }
  })()

  const a = stripAngle(L.v, R), sticks = L.v / R
  const spot: Spot2 = wheel === 'small' ? 'rimSmall' : cab || pick === 'cab3' ? 'sector' : pick === 'one' ? 'rimNear' : 'wholeBig'
  return (
    <LabShell title="三角函数" lessons={LESSONS} current="2" narration={voiced(NARRATION['2'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="灯带"
      stage={<Scene2 wheel={wheel} len={L.v} measured={measured} spot={spot} showSector={measured && (pick === 'cab3' || !!cab)} onCabin={clickCabin} />}
      lesson={<LessonBlock no="2" title="一根辐条那么长的弧" concept="弧长等于半径，圆心角就是 1 弧度" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>长度等于半径的圆弧所对的圆心角，叫做 <b className="text-white">1 弧度</b>（1 rad）。用弧度做单位来度量角，叫弧度制。</p>
          <p className="mt-2">一段圆弧长 <F>l</F>，半径 <F>r</F>，它所对的圆心角是</p>
          <p className="mt-2 text-center"><F className="text-[17px]">|α| = l / r</F></p>
          <p className="mt-2">整个圆周长 2π<F>r</F>，所以一周是 2π rad：<F>360° = 2π rad</F>，<F>180° = π rad</F>，1 rad = (180/π)° ≈ 57.30°。</p>
          <p className="mt-2">反过来，弧长 <F>l = |α|r</F>，扇形面积 <F>S = ½ l r</F>。这两个式子里的 α 必须用弧度。</p>
        </>} />}
      finale={T.finale && (
        <Glass className="px-5 py-4">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">两只轮都量过了</p>
          <p className="mt-1.5 text-[19px] leading-snug font-bold">弧长等于半径，圆心角就是 1 弧度，约 57.30°。一圈是 2π 弧度。弧长 = 圆心角（弧度）× 半径。</p>
        </Glass>
      )}
      panel={
        <Glass className="px-4 py-4">
          <Big cap="α = l / r" value={measured ? (a >= Math.PI * 2 - 1e-6 ? '2π' : radText(a).split(' ≈ ')[0]) : '—'} unit="rad" color="#ffb877" />
          <div className="mt-4 grid grid-cols-2 gap-2">
            <ParamTile symbol="l" value={m2(L.v)} unit="m · 灯带长" />
            <ParamTile symbol="r" value={m2(R)} unit={`m · ${WHEELS[wheel].name}半径`} />
            <ParamTile symbol="α" value={measured ? degText(toDeg(a)) : '—'} unit="圆心角（度）" />
            <ParamTile symbol="l / r" value={num(sticks, 2, false)} unit="根 · 用了几根" />
          </div>
          {measured && (pick === 'cab3' || cab) && <p className="mt-3 text-[14px] text-white/85">扇形面积 <F>S = ½ l r</F> = ½ × {m2(L.v)} × {num(R, 0)} = <b>{m2(sectorArea(a, R))} m²</b></p>}
          <Table title="记录" head={['轮', '灯带', '圆心角', '弧度']} rows={rows.map(r => { const q = stripAngle(r.len, WHEELS[r.w].r); return [WHEELS[r.w].name, `${m2(r.len)} m`, degText(toDeg(q)), q >= Math.PI * 2 - 1e-6 ? '2π' : radText(q)] })} />
          {rows.length === 0 && <p className="mt-3 text-[13px] text-white/55">点一只座舱，灯带贴到那里。</p>}
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'lay'} pulse={next === 'lay'} onClick={lay} disabled={L.busy}>贴上灯带</LabButton>
        <LabButton primary={next === 'measure'} pulse={next === 'measure'} onClick={measure} disabled={L.busy || measured}>量圆心角</LabButton>
        <LabButton pulse={next === 'wheel'} onClick={swap} disabled={L.busy}>{wheel === 'big' ? '换小轮' : '换大轮'}</LabButton>
      </>}
      extras={
        <Control label="贴多长">
          <Segmented label="贴多长" pulse={next === 'pick'} want={wantPick} value={cab ? ('' as StripKey) : pick} disabled={L.busy} onChange={v => choose(v as StripKey)} options={KEYS.map(k => ({ value: k, label: STRIPS[k].name }))} />
        </Control>
      }
    />
  )
}
