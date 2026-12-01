// 三角函数 · 第 1 课 转过多少度（任意角：正角、负角；终边相同的角；象限角）
import { useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import Scene1 from './scene1'
import { useArrows, useMotion } from './hooks'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { degText, normalize, num, quadrant, QUAD_NAME, turnMinutes } from './physics'
import { Big, F, Table } from './ui'

const TASKS: Task[] = [
  { id: 'a30', text: '让轮子逆时针转 30°，记录', note: '停在 30°，第一象限' },
  { id: 'a390', text: '回到起点，转 390°，记录', note: '还是停在 30°：390° = 30° + 1 × 360°' },
  { id: 'am330', text: '回到起点，顺时针转 330°，记录', note: '−330° = 30° + (−1) × 360°，还是停在 30°' },
  { id: 'a210', text: '再转 210° 和 −60°，各记录一次', note: '210° 在第三象限；−60° 停在 300°，第四象限' },
]
const ANGLES = [30, 390, -330, 210, -60] as const
type Ang = typeof ANGLES[number]
const SPEED = 30, BACK = 90          // 转动：每秒 30°（一圈 12 s）；回到起点快一些
const lab = (a: number) => (a < 0 ? `−${-a}°` : `${a}°`)

export default function Lesson1() {
  const [pick, setPick] = useState<Ang>(30)
  const [rows, setRows] = useState<number[]>([])
  const [free, setFree] = useState(false)          // 拖过或用键盘转过：停的位置不是选的角
  const m = useMotion(0)
  const T = useTasks('gewu:trig:1', TASKS)
  const ang = m.v, home = Math.abs(ang) < 1e-6, reached = !m.busy && !free && Math.abs(ang - pick) < 1e-6
  const dup = rows.includes(pick)
  const want: Ang = !T.done.a30 ? 30 : !T.done.a390 ? 390 : !T.done.am330 ? -330 : !rows.includes(210) ? 210 : -60

  const turn = () => { if (m.busy || !home) return; setFree(false); m.go(pick, SPEED) }
  const back = () => { if (m.busy || home) return; setFree(false); m.go(0, BACK * Math.max(1, Math.abs(ang) / 360)) }
  const record = () => {
    if (!reached || dup) return
    const next = [...rows, pick]; setRows(next)
    T.check(id => (id === 'a30' && next.includes(30)) || (id === 'a390' && next.includes(390)) || (id === 'am330' && next.includes(-330)) || (id === 'a210' && next.includes(210) && next.includes(-60)))
  }
  const resetAll = () => { m.jump(0); setPick(30); setRows([]); setFree(false); T.reset() }
  useArrows(d => { if (m.busy) return; setFree(true); m.go(ang + d * 15, SPEED) })

  const task = T.current
  const { hint, next }: { hint: string; next: 'pick' | 'turn' | 'record' | 'back' | null } = (() => {
    if (!task) return { hint: '30°、390°、−330° 停在同一个位置：终边相同的角相差整数圈。', next: null }
    if (m.busy) return { hint: home || Math.abs(ang) < Math.abs(pick) ? '轮子在转，看橙色的弧怎么长…' : '轮子在转…', next: null }
    if (!home && (free || rows.includes(pick) || !reached)) return { hint: '按“回到起点”：1 号舱回到 0°，再转下一个角', next: 'back' }
    if (home && pick !== want) return { hint: `在“转多少”里选 ${lab(want)}`, next: 'pick' }
    if (home) return { hint: `按“转过去”：轮子${pick > 0 ? '逆时针' : '顺时针'}转 ${Math.abs(pick)}°`, next: 'turn' }
    return { hint: `转过了 ${lab(pick)}，停在 ${degText(normalize(pick).pos)}：按“记录”`, next: 'record' }
  })()

  const n = normalize(ang), q = quadrant(ang)
  return (
    <LabShell title="三角函数" lessons={LESSONS} current="1" narration={voiced(NARRATION['1'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="大摩天轮"
      stage={<Scene1 angle={ang} past={rows} settled={!m.busy && !home}
        onDrag={d => { if (m.busy) return; setFree(true); m.jump(d) }} onDragEnd={() => m.jump(Math.round(ang / 15) * 15)} />}
      lesson={<LessonBlock no="1" title="转过多少度" concept="终边相同的角，相差整数圈" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>一条射线绕着端点从一个位置转到另一个位置，就形成一个角。开始的位置叫<b className="text-white">始边</b>，转到的位置叫<b className="text-white">终边</b>。按逆时针方向转成的角叫正角，按顺时针方向转成的角叫负角，一点也没有转叫零角。</p>
          <p className="mt-2">转多少圈都可以，所以角可以大于 360°。终边相同的角，相差 360° 的整数倍：</p>
          <p className="mt-2 text-center"><F className="text-[17px]">β = α + k · 360°，k ∈ Z</F></p>
          <p className="mt-2">以轴心为顶点、水平向右为始边，终边落在第几象限，就叫第几象限角；终边落在坐标轴上的角不属于任何一个象限。</p>
        </>} />}
      finale={T.finale && (
        <Glass className="px-5 py-4">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">五个角都转过了</p>
          <p className="mt-1.5 text-[19px] leading-snug font-bold">30°、390°、−330° 停在同一个位置。终边相同的角可以写成 α + k·360°，k 是整数。</p>
        </Glass>
      )}
      panel={
        <Glass className="px-4 py-4">
          <Big cap="转过的角 α" value={degText(ang)} color="#ffb877" />
          <div className="mt-4 grid grid-cols-2 gap-2">
            <ParamTile symbol="θ" value={degText(n.pos)} unit="1 号舱停在" />
            <ParamTile symbol="k" value={num(n.k, 0)} unit="α = θ + k·360°" />
            <ParamTile symbol="象限" value={q ? QUAD_NAME[q].replace('象限', '') : '轴上'} unit={q ? '象限角' : '终边在坐标轴上'} />
            <ParamTile symbol="t" value={num(turnMinutes(ang), 2)} unit="分 · 24 分转一圈" />
          </div>
          <Table title="记录" head={['α', '停在', 'k', '象限', '用时']} rows={rows.map(a => { const z = normalize(a); return [degText(a), degText(z.pos), num(z.k, 0), QUAD_NAME[quadrant(a)].replace('象限', ''), `${num(turnMinutes(a), 2)} 分`] })} />
          {rows.length === 0 && <p className="mt-3 text-[13px] text-white/55">也可以拖着红色的 1 号舱转，或者按键盘 ↑↓，每次 15°。</p>}
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'turn'} pulse={next === 'turn'} onClick={turn} disabled={m.busy || !home}>转过去</LabButton>
        <LabButton pulse={next === 'back'} onClick={back} disabled={m.busy || home}>回到起点</LabButton>
        <LabButton primary={next === 'record'} pulse={next === 'record'} onClick={record} disabled={!reached || dup}>记录</LabButton>
      </>}
      extras={
        <Control label="转多少">
          <Segmented label="转多少" pulse={next === "pick"} want={String(want) as `${Ang}`} value={String(pick) as `${Ang}`} disabled={m.busy || !home} onChange={v => setPick(Number(v) as Ang)} options={ANGLES.map(a => ({ value: String(a) as `${Ang}`, label: lab(a) }))} />
        </Control>
      }
    />
  )
}
